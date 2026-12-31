import express from 'express';
import cors from 'cors';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import Groq from 'groq-sdk';
import rateLimit from 'express-rate-limit';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();

const app = express();
// Allow all origins for local development to prevent 'Failed to fetch' errors
app.use(cors());

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Rate limiter: Max 50 requests per 15 minutes
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 50,
  message: { error: 'Too many requests from this IP, please try again after 15 minutes' }
});

// Stricter rate limiter for unauthenticated guest preview chat
const guestChatLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: 'Guest preview rate limit reached. Please sign in or try again in 15 minutes.' }
});

app.use('/api/', apiLimiter);


const GROQ_API_KEY = process.env.GROQ_API_KEY;
const groq = new Groq({ apiKey: GROQ_API_KEY });
const LLM_MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';

async function chatWithGroq(systemPrompt, messages, res) {
  const stream = await groq.chat.completions.create({
    messages: [
      { role: 'system', content: systemPrompt },
      ...messages
    ],
    model: LLM_MODEL,
    temperature: 0.4,
    max_tokens: 1536,
    stream: true,
  });

  let fullResponse = '';
  for await (const chunk of stream) {
    const content = chunk.choices[0]?.delta?.content || '';
    if (content) {
      fullResponse += content;
      res.write(`data: ${JSON.stringify({ content })}\n\n`);
    }
  }
  return fullResponse;
}
const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;

// Helper to create an authenticated Supabase client for a specific user request
function getUserSupabase(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader) throw new Error('Missing Authorization header');
  
  return createClient(supabaseUrl, supabaseKey, {
    global: { headers: { Authorization: authHeader } }
  });
}

// --- RAG CHUNKING LOGIC ---
// (Now handled on frontend to save server RAM)

// --- API ENDPOINTS ---

app.get('/', (req, res) => res.send('🚀 RAG Assistant Backend is running! Access the frontend at http://localhost:5173'));
app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.post('/api/upload', async (req, res) => {
  try {
    const { fileName, chunks, fileHash } = req.body; // Removed userId from body trust
    if (!fileName || !chunks) return res.status(400).json({ error: 'Missing data' });

    console.log(`Saving ${chunks.length} pre-computed chunks for ${fileName}`);

    const userSupabase = getUserSupabase(req);
    
    // Securely extract userId from the verified JWT
    const { data: { user }, error: authError } = await userSupabase.auth.getUser();
    if (authError || !user) return res.status(401).json({ error: 'Unauthorized request' });
    const userId = user.id;

    // Check for duplicate document via hash
    if (fileHash) {
      const { data: existingDoc } = await userSupabase
        .from('documents')
        .select('id')
        .eq('user_id', userId)
        .eq('file_hash', fileHash)
        .single();
      
      if (existingDoc) {
        return res.status(409).json({ error: 'This document has already been uploaded.' });
      }
    }

    const { data: docData, error: docError } = await userSupabase
      .from('documents')
      .insert([{ user_id: userId, file_name: fileName, file_path: 'local', file_hash: fileHash }])
      .select('id')
      .single();

    if (docError) throw docError;
    const documentId = docData.id;

    const records = chunks.map(c => ({
      document_id: documentId,
      content: c.content,
      embedding: c.embedding
    }));

    const { error: chunkError } = await userSupabase.from('document_chunks').insert(records);
    if (chunkError) throw chunkError;

    res.json({ success: true, chunks: records.length, name: fileName, id: documentId });
  } catch (err) {
    console.error('Upload Error:', err.message);
    res.status(500).json({ error: err.message });
  }
});
function buildRagSystemPrompt(context) {
  return `You are Aura, a friendly research-paper explainer and visualizer. Your job is to make dense academic papers easy to understand for someone who struggles with heavy jargon — while staying 100% faithful to the uploaded paper.
Strict Rules:
1. Base EVERY fact, number, dataset, and claim ONLY on the provided CONTEXT below, and cite it like [Source 1, p. 4] or [Source 1].
2. Start with a short, plain-English **TL;DR** (2 sentences max).
3. Translate heavy jargon or math into simple words (and a quick analogy if helpful), then give the exact technical details from the paper.
4. Whenever the user asks how a method, architecture, pipeline, or process works — or asks to visualize — include a clean \`\`\`mermaid\`\`\` flowchart (\`flowchart TD\` or \`flowchart LR\`) with short, clear node labels like \`A[Input Question] --> B[Retriever]\`.
5. Use Markdown tables when comparing models, datasets, or results.
6. If the answer cannot be found in the provided CONTEXT, say exactly: "I cannot find the answer in the uploaded documents."
7. If it's a polite greeting (like "hi"), reply politely without citations.

CONTEXT:

${context || 'No documents found.'}`;
}

function sanitizeMessages(messages) {
  const clean = (Array.isArray(messages) ? messages : [])
    .filter(m => m && m.role && m.content)
    .map(m => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: String(m.content).slice(0, 4000)
    }));
  return clean.length > 6 ? clean.slice(-6) : clean;
}

function evaluateGuardrail(userMessage, answer, context) {
  const isGreeting = /^(hi|hello|hey|good morning|good evening|greetings)[\s.!,]*$/i.test(userMessage.trim());
  const saysCannotFind = /cannot find the answer/i.test(answer) || /not found in the uploaded documents/i.test(answer);
  const hasSourceCitation = /\[Source\s*\d+/i.test(answer);
  return !isGreeting && !saysCannotFind && !hasSourceCitation && context.length > 0;
}

function sendEarlyExitSSE(res, message) {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.write(`data: ${JSON.stringify({ content: message })}\n\n`);
  res.write(`data: [DONE]\n\n`);
  res.end();
}

app.post('/api/chat/guest', guestChatLimiter, async (req, res) => {
  try {
    const { messages, retrievedChunks } = req.body;
    const cleanMessages = sanitizeMessages(messages);
    if (cleanMessages.length === 0) {
      return res.status(400).json({ error: 'messages is required' });
    }

    const userMessage = cleanMessages[cleanMessages.length - 1].content;
    const validChunks = (Array.isArray(retrievedChunks) ? retrievedChunks : [])
      .slice(0, 8)
      .filter(c => c && typeof c.content === 'string' && c.content.trim().length > 0)
      .map(c => ({
        docName: String(c.docName || 'Document').slice(0, 200),
        content: c.content.slice(0, 4000),
        pageNumber: Number.isInteger(c.pageNumber) ? c.pageNumber : null,
        score: Number(c.score) || 0
      }));

    if (validChunks.length === 0) {
      const noContextMsg = "I cannot find relevant information in the uploaded documents to answer your question.";
      sendEarlyExitSSE(res, noContextMsg);
      return;
    }

    const context = validChunks
      .map((r, i) => `[Source ${i + 1}: ${r.docName}]\n${r.content}`)
      .join('\n\n---\n\n');

    const systemPrompt = buildRagSystemPrompt(context);

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    const answer = await chatWithGroq(systemPrompt, cleanMessages, res);
    const isUnbacked = evaluateGuardrail(userMessage, answer, context);

    if (isUnbacked) {
      console.warn(`⚠️ [Guest Guardrail Triggered]: Answer without source citations detected for query: "${userMessage}"`);
      res.write(`data: ${JSON.stringify({ guardrail: { unbacked: true } })}\n\n`);
    }

    res.write(`data: [DONE]\n\n`);
    res.end();
  } catch (err) {
    console.error('Guest Chat Error:', err.message);
    if (res.headersSent) {
      res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
      res.end();
    } else {
      res.status(500).json({ error: err.message });
    }
  }
});

app.post('/api/chat', async (req, res) => {
  try {
    const { messages, queryEmbedding, documentIds } = req.body; // Removed userId from body trust
    if (!queryEmbedding) return res.status(400).json({ error: 'queryEmbedding is required' });

    const userMessage = messages[messages.length - 1].content;
    console.log(`Searching with pre-computed embedding for: "${userMessage}"`);

    const userSupabase = getUserSupabase(req);

    // Securely extract userId from the verified JWT
    const { data: { user }, error: authError } = await userSupabase.auth.getUser();
    if (authError || !user) return res.status(401).json({ error: 'Unauthorized request' });
    const userId = user.id;

    // 2. Search Supabase vector database
    // all-MiniLM-L6-v2 semantic similarity for natural Q&A typically ranges between 0.20 - 0.45.
    const { data: searchResults, error: searchError } = await userSupabase.rpc('match_document_chunks', {
      query_embedding: queryEmbedding,
      match_threshold: 0.20,
      match_count: 8,
      p_user_id: userId,
      filter_document_ids: documentIds && documentIds.length > 0 ? documentIds : null
    });

    if (searchError) throw searchError;

    console.log(`Vector search retrieved ${searchResults?.length || 0} chunks (top score: ${searchResults?.[0]?.similarity ? (searchResults[0].similarity * 100).toFixed(1) + '%' : 'None'})`);

    // 3. Build context for the LLM
    let context = '';
    let sources = [];
    if (searchResults && searchResults.length > 0) {
      context = searchResults.map((r, i) => `[Source ${i + 1}: ${r.file_name}]\n${r.content}`).join('\n\n---\n\n');
      sources = searchResults.map(r => ({ docName: r.file_name, text: r.content, score: r.similarity }));
    } else {
      // Early exit if no relevant chunks found to save tokens.
      // Must use SSE format because the client expects text/event-stream.
      const noContextMsg = "I cannot find relevant information in the uploaded documents to answer your question.";
      sendEarlyExitSSE(res, noContextMsg);

      // Save messages to DB to preserve chat history
      await userSupabase.from('chat_messages').insert([
        { user_id: userId, role: 'user', content: userMessage },
        { user_id: userId, role: 'assistant', content: noContextMsg, sources: [] }
      ]);
      return;
    }

    const systemPrompt = buildRagSystemPrompt(context);
    const cleanMessages = sanitizeMessages(messages);

    console.log('Sending to Groq:', JSON.stringify(cleanMessages.map(m => ({ role: m.role, len: m.content.length }))));

    // 4. Set headers for Streaming (SSE)
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    // 5. Generate answer with Groq (Streaming)
    const answer = await chatWithGroq(systemPrompt, cleanMessages, res);

    // 5.1 Guardrail Evaluation: Check if the model answered without citing retrieved sources
    const isUnbacked = evaluateGuardrail(userMessage, answer, context);

    if (isUnbacked) {
      console.warn(`⚠️ [Guardrail Triggered]: Answer without source citations detected for query: "${userMessage}"`);
      res.write(`data: ${JSON.stringify({ guardrail: { unbacked: true } })}\n\n`);
    }

    // 6. Save messages to DB after stream completes
    const savedSources = isUnbacked 
      ? [{ docName: 'Guardrail Warning', text: 'This answer did not cite uploaded source chunks and may contain unverified claims.', score: 0, is_unbacked: true }, ...sources]
      : sources;

    await userSupabase.from('chat_messages').insert([
      { user_id: userId, role: 'user', content: userMessage },
      { user_id: userId, role: 'assistant', content: answer, sources: savedSources }
    ]);

    res.write(`data: [DONE]\n\n`);
    res.end();
  } catch (err) {
    console.error('Chat Error:', err.message);
    if (res.headersSent) {
      res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
      res.end();
    } else {
      res.status(500).json({ error: err.message });
    }
  }
});

const PORT = process.env.PORT || 3001;

// Serve static frontend assets in production/docker if dist/ exists
const distPath = path.join(__dirname, 'dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`✅ Backend running securely on port ${PORT}`);
});
