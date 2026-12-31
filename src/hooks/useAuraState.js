import { useState, useRef, useEffect, useCallback } from 'react';
import { supabase } from '../supabaseClient';
import * as pdfjs from 'pdfjs-dist';
import {
  FREE_GUEST_UPLOAD_LIMIT,
  getGuestUploadCount,
  setGuestUploadCount,
  loadGuestDocuments,
  saveGuestDocument,
  deleteGuestDocument,
  loadGuestMessages,
  saveGuestMessages,
  clearGuestWorkspace,
  searchGuestChunks
} from '../utils/guestStorage';
import { SAMPLE_DOC_NAME, SAMPLE_DOC_CONTENT } from '../utils/sampleDocument';

// Set up PDF worker locally from installed pdfjs-dist (no unpkg.com dependency)
pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

const CHAT_API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api/chat';
const UPLOAD_API_URL = CHAT_API_URL.replace(/\/chat\/?$/, '/upload');
const GUEST_CHAT_API_URL = CHAT_API_URL.replace(/\/chat\/?$/, '/chat/guest');

export function useAuraState(session) {
  const [documents, setDocuments] = useState([]);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [progress, setProgress] = useState('');
  const [selectedDocuments, setSelectedDocuments] = useState(new Set());
  const [guestUploadsUsed, setGuestUploadsUsed] = useState(() => getGuestUploadCount());
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalReason, setAuthModalReason] = useState('manual'); // 'manual' | 'limit_reached'

  const workerRef = useRef(null);
  const inputRef = useRef(null);
  const guestDocsRef = useRef([]);
  const migratingRef = useRef(false);

  const isGuest = !session;

  const openAuthModal = useCallback((reason = 'manual') => {
    setAuthModalReason(reason);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
  }, []);

  // Initialize Worker
  useEffect(() => {
    workerRef.current = new Worker(new URL('../worker.js', import.meta.url), { type: 'module' });
    return () => workerRef.current?.terminate();
  }, []);

  const fetchMessages = useCallback(async () => {
    if (!session?.user?.id) return;
    try {
      const { data, error } = await supabase
        .from('chat_messages')
        .select('*')
        .eq('user_id', session.user.id)
        .order('created_at', { ascending: true });

      if (error) throw error;
      const formatted = (data || []).map(m => ({
        ...m,
        unbacked: m.sources?.some(s => s.is_unbacked) || false
      }));
      setMessages(formatted);
    } catch (err) {
      console.error('Error fetching messages:', err);
    }
  }, [session?.user?.id]);

  const fetchDocuments = useCallback(async () => {
    if (!session?.user?.id) return;
    try {
      const { data, error } = await supabase
        .from('documents')
        .select(`
          id, 
          file_name,
          document_chunks(count)
        `)
        .eq('user_id', session.user.id);

      if (error) throw error;

      const formatted = (data || []).map(d => ({
        id: d.id,
        name: d.file_name,
        chunkCount: d.document_chunks[0]?.count || 0
      }));

      setDocuments(formatted);
    } catch (err) {
      console.error('Error fetching documents:', err);
    }
  }, [session?.user?.id]);

  // Load either authenticated workspace (migrating any guest uploads) or guest workspace
  useEffect(() => {
    let cancelled = false;

    async function syncWorkspace() {
      if (session?.user?.id) {
        setAuthModalOpen(false);

        if (!migratingRef.current) {
          migratingRef.current = true;
          try {
            const pendingGuestDocs = await loadGuestDocuments();
            const customDocs = pendingGuestDocs.filter(d => !d.isSample && Array.isArray(d.chunks) && d.chunks.length > 0);
            for (const doc of customDocs) {
              try {
                await fetch(UPLOAD_API_URL, {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${session.access_token}`
                  },
                  body: JSON.stringify({
                    fileName: doc.name,
                    chunks: doc.chunks,
                    fileHash: doc.fileHash
                  })
                });
              } catch (migrationErr) {
                console.warn('Guest document migration skipped:', migrationErr.message);
              }
            }
            if (pendingGuestDocs.length > 0) {
              await clearGuestWorkspace();
              guestDocsRef.current = [];
            }
          } finally {
            migratingRef.current = false;
          }
        }

        if (!cancelled) {
          setSelectedDocuments(new Set());
          await Promise.all([fetchDocuments(), fetchMessages()]);
        }
      } else {
        const [storedDocs, storedMsgs] = await Promise.all([
          loadGuestDocuments(),
          loadGuestMessages()
        ]);
        if (!cancelled) {
          guestDocsRef.current = storedDocs;
          setDocuments(storedDocs.map(d => ({
            id: d.id,
            name: d.name,
            chunkCount: d.chunks?.length || 0,
            isSample: Boolean(d.isSample)
          })));
          setMessages(storedMsgs);
          setSelectedDocuments(new Set());
        }
      }
    }

    syncWorkspace();
    return () => {
      cancelled = true;
    };
  }, [session?.user?.id, session?.access_token, fetchDocuments, fetchMessages]);

    function splitIntoSentences(text) {
    // Protect common research abbreviations so we don't split mid-sentence
    const protectedText = text
      .replace(/\b(et al|Fig|Eq|Table|i\.e|e\.g|vs|Dr|Prof|pp|p)\./gi, '$1<DOT>');

    const rawSentences = protectedText.match(/[^.!?]+[.!?]+/g) || [protectedText];
    return rawSentences.map(s => s.replaceAll('<DOT>', '.').trim()).filter(Boolean);
  }

  function chunkPages(pages) {
    const CHUNK_SIZE = 160; // Fits safely inside all-MiniLM-L6-v2's 256-token window
    const result = [];

    for (const page of pages) {
      // Stop if we hit a standalone References / Bibliography section
      if (/^\s*(references|bibliography)\s*$/im.test(page.text)) {
        const beforeRefs = page.text.split(/^\s*(references|bibliography)\s*$/im)[0];
        if (!beforeRefs.trim()) break;
        page.text = beforeRefs;
      }

      const sentences = splitIntoSentences(page.text);
      let currentChunk = '';
      let lastSentence = '';

      const pagePrefix = page.pageNumber ? `[p. ${page.pageNumber}] ` : '';

      for (const sentence of sentences) {
        const sentenceWords = sentence.split(/\s+/).length;
        const currentWords = currentChunk.split(/\s+/).filter(Boolean).length;

        if (currentWords + sentenceWords > CHUNK_SIZE && currentWords > 20) {
          result.push(pagePrefix + currentChunk.trim());
          currentChunk = (lastSentence ? lastSentence + ' ' : '') + sentence + ' ';
        } else {
          currentChunk += sentence + ' ';
        }
        lastSentence = sentence;
      }

      if (currentChunk.trim().length > 20) {
        result.push(pagePrefix + currentChunk.trim());
      }
    }

    return result;
  }

  function reconstructPageText(items, pageWidth) {
    const spans = items
      .filter(item => item && typeof item.str === 'string' && item.str.trim().length > 0)
      .map(item => ({
        str: item.str,
        x: item.transform?.[4] ?? 0,
        y: item.transform?.[5] ?? 0
      }));

    if (spans.length === 0) return '';

    const midX = (pageWidth || 600) / 2;
    const left = spans.filter(s => s.x < midX - 20);
    const right = spans.filter(s => s.x >= midX - 20);

    // Detect 2-column layout: both halves have meaningful content with overlapping Y spans
    const isTwoColumn = left.length >= 12 && right.length >= 12;

    const sortReadingOrder = (arr) =>
      arr.sort((a, b) => {
        if (Math.abs(b.y - a.y) > 4) return b.y - a.y;
        return a.x - b.x;
      });

    const ordered = isTwoColumn
      ? [...sortReadingOrder(left), ...sortReadingOrder(right)]
      : sortReadingOrder(spans);

    return ordered.map(s => s.str).join(' ').replace(/\s+/g, ' ').trim();
  }

  async function extractText(file) {
    if (file.name.toLowerCase().endsWith('.pdf')) {
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise;
      const pages = [];
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: 1 });
        const content = await page.getTextContent();
        const pageText = reconstructPageText(content.items, viewport.width);
        if (pageText) {
          pages.push({ pageNumber: i, text: pageText });
        }
      }
      return pages;
    }

    const text = await file.text();
    return text.trim() ? [{ pageNumber: null, text }] : [];
  }

  async function calculateHashFromBuffer(buffer) {
    const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }

  async function calculateHash(file) {
    const arrayBuffer = await file.arrayBuffer();
    return calculateHashFromBuffer(arrayBuffer);
  }

  function embedChunksInWorker(chunks) {
    return new Promise((resolve, reject) => {
      workerRef.current.onmessage = (e) => {
        if (e.data.type === 'progress') {
          setProgress(`Embedding: ${e.data.current}/${e.data.total}`);
        } else if (e.data.type === 'done') {
          resolve(e.data.chunks);
        } else if (e.data.type === 'status') {
          setProgress(e.data.message);
        } else if (e.data.type === 'error') {
          reject(new Error(e.data.error));
        }
      };
      workerRef.current.postMessage({ type: 'embed_chunks', chunks });
    });
  }

  async function loadSampleDocument() {
    if (parsing) return;
    const alreadyLoaded = documents.some(d => d.name === SAMPLE_DOC_NAME);
    if (alreadyLoaded) return;

    setParsing(true);
    setProgress('Embedding sample document...');

    try {
      const chunks = chunkPages([{ pageNumber: null, text: SAMPLE_DOC_CONTENT }]);
      const processedChunks = await embedChunksInWorker(chunks);
      const encoded = new TextEncoder().encode(SAMPLE_DOC_CONTENT);
      const fileHash = await calculateHashFromBuffer(encoded.buffer);

      if (isGuest) {
        const guestDoc = {
          id: `sample-${Date.now()}`,
          name: SAMPLE_DOC_NAME,
          fileHash,
          chunks: processedChunks,
          isSample: true,
          createdAt: Date.now()
        };
        guestDocsRef.current = [...guestDocsRef.current, guestDoc];
        await saveGuestDocument(guestDoc);
        setDocuments(prev => [...prev, {
          id: guestDoc.id,
          name: guestDoc.name,
          chunkCount: processedChunks.length,
          isSample: true
        }]);
      } else {
        setProgress('Saving sample to cloud...');
        const res = await fetch(UPLOAD_API_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.access_token}`
          },
          body: JSON.stringify({
            fileName: SAMPLE_DOC_NAME,
            chunks: processedChunks,
            fileHash
          })
        });
        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error || 'Upload failed');
        }
        const data = await res.json();
        setDocuments(prev => [...prev, { id: data.id, name: data.name, chunkCount: data.chunks }]);
      }
    } catch (err) {
      console.error(err);
      alert(`❌ Error loading sample document: ${err.message}`);
    } finally {
      setParsing(false);
      setProgress('');
    }
  }

  async function handleUpload(e) {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    if (isGuest && guestUploadsUsed >= FREE_GUEST_UPLOAD_LIMIT) {
      e.target.value = '';
      openAuthModal('limit_reached');
      return;
    }

    setParsing(true);
    setProgress('Preparing files...');

    let currentGuestCount = guestUploadsUsed;
    let hitLimitMidBatch = false;

    try {
      for (const file of files) {
        if (isGuest && currentGuestCount >= FREE_GUEST_UPLOAD_LIMIT) {
          hitLimitMidBatch = true;
          break;
        }

        if (file.size > 20 * 1024 * 1024) {
          alert(`❌ Error: ${file.name} is larger than 20MB.`);
          continue;
        }

        setProgress(`Hashing ${file.name}...`);
        const fileHash = await calculateHash(file);

        if (isGuest && guestDocsRef.current.some(d => d.fileHash === fileHash)) {
          alert(`ℹ️ ${file.name} has already been uploaded.`);
          continue;
        }

        const pages = await extractText(file);
        if (pages.length === 0) continue;

        const chunks = chunkPages(pages);
        if (chunks.length > 800) {
          alert(`⚠️ ${file.name} is very large (${chunks.length} chunks). Only the first 800 chunks will be indexed to stay within upload limits.`);
          chunks.length = 800;
        }
        const processedChunks = await embedChunksInWorker(chunks);

        if (isGuest) {
          const guestDoc = {
            id: `guest-${crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2)}`,
            name: file.name,
            fileHash,
            chunks: processedChunks,
            isSample: false,
            createdAt: Date.now()
          };
          guestDocsRef.current = [...guestDocsRef.current, guestDoc];
          await saveGuestDocument(guestDoc);

          currentGuestCount += 1;
          setGuestUploadCount(currentGuestCount);
          setGuestUploadsUsed(currentGuestCount);

          setDocuments(prev => [...prev, {
            id: guestDoc.id,
            name: guestDoc.name,
            chunkCount: processedChunks.length,
            isSample: false
          }]);
        } else {
          setProgress('Saving to cloud...');
          const res = await fetch(UPLOAD_API_URL, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${session.access_token}`
            },
            body: JSON.stringify({
              fileName: file.name,
              chunks: processedChunks,
              fileHash
            }),
          });

          if (!res.ok) {
            const err = await res.json();
            throw new Error(err.error || 'Upload failed');
          }

          const data = await res.json();
          setDocuments(prev => [...prev, { id: data.id, name: data.name, chunkCount: data.chunks }]);
        }
      }
    } catch (err) {
      console.error(err);
      alert(`❌ Error processing files: ${err.message}`);
    }

    setParsing(false);
    setProgress('');
    e.target.value = '';

    if (hitLimitMidBatch) {
      openAuthModal('limit_reached');
    }
  }

  async function handleDelete(docId, e) {
    e.stopPropagation();
    if (!window.confirm('Are you sure you want to delete this document?')) return;

    try {
      if (isGuest) {
        guestDocsRef.current = guestDocsRef.current.filter(d => d.id !== docId);
        await deleteGuestDocument(docId);
      } else {
        const { error } = await supabase
          .from('documents')
          .delete()
          .eq('id', docId);

        if (error) throw error;
      }

      setDocuments(prev => prev.filter(d => d.id !== docId));
      setSelectedDocuments(prev => {
        const next = new Set(prev);
        next.delete(docId);
        return next;
      });
    } catch (err) {
      alert(`❌ Failed to delete document: ${err.message}`);
    }
  }

  function toggleDocumentSelection(docId) {
    setSelectedDocuments(prev => {
      const next = new Set(prev);
      if (next.has(docId)) next.delete(docId);
      else next.add(docId);
      return next;
    });
  }

  async function sendQuery(overrideQuery) {
    const rawQuery = typeof overrideQuery === 'string'
      ? overrideQuery
      : inputRef.current?.value;
    const query = rawQuery?.trim();
    if (!query || loading) return;

    if (typeof overrideQuery !== 'string' && inputRef.current) {
      inputRef.current.value = '';
    }
    setLoading(true);

    const userMsg = { role: 'user', content: query };
    const history = [...messages, userMsg];
    setMessages(history);

    try {
      const queryEmbedding = await new Promise((resolve, reject) => {
        workerRef.current.onmessage = (e) => {
          if (e.data.type === 'query_done') resolve(e.data.embedding);
          else if (e.data.type === 'error') reject(new Error(e.data.error));
        };
        workerRef.current.postMessage({ type: 'embed_query', text: query });
      });

      let response;
      let guestSources = [];

      if (isGuest) {
        const matchedChunks = searchGuestChunks(
          queryEmbedding,
          guestDocsRef.current,
          selectedDocuments,
          0.20,
          8,
          query
        );
        guestSources = matchedChunks.map(c => ({
          docName: c.docName,
          text: c.content,
          score: c.score
        }));

        if (matchedChunks.length === 0) {
          const noContextMsg = 'I cannot find relevant information in the uploaded documents to answer your question.';
          const updated = [...history, { role: 'assistant', content: noContextMsg, sources: [] }];
          setMessages(updated);
          await saveGuestMessages(updated);
          setLoading(false);
          return;
        }

        response = await fetch(GUEST_CHAT_API_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: history,
            retrievedChunks: matchedChunks
          })
        });
      } else {
        response = await fetch(CHAT_API_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.access_token}`
          },
          body: JSON.stringify({
            messages: history,
            queryEmbedding,
            documentIds: selectedDocuments.size > 0 ? Array.from(selectedDocuments) : undefined
          }),
        });
      }

      if (!response.ok) {
        const errPayload = await response.json().catch(() => ({}));
        throw new Error(errPayload.error || 'Server error');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let assistantContent = '';
      let isUnbacked = false;

      setMessages(prev => [...prev, { role: 'assistant', content: '', sources: guestSources }]);

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const dataStr = line.replace('data: ', '');
            if (dataStr === '[DONE]') continue;

            try {
              const data = JSON.parse(dataStr);
              if (data.error) {
                throw new Error(data.error);
              }
              if (data.content) {
                assistantContent += data.content;
                setMessages(prev => {
                  const last = prev[prev.length - 1];
                  return [...prev.slice(0, -1), { ...last, content: assistantContent }];
                });
              }
              if (data.guardrail?.unbacked) {
                isUnbacked = true;
                setMessages(prev => {
                  const last = prev[prev.length - 1];
                  return [...prev.slice(0, -1), { ...last, unbacked: true }];
                });
              }
            } catch (parseErr) {
              if (parseErr instanceof SyntaxError) {
                /* partial chunk */
              } else {
                throw parseErr;
              }
            }
          }
        }
      }

      if (isGuest) {
        const finalMessages = [
          ...history,
          {
            role: 'assistant',
            content: assistantContent,
            sources: guestSources,
            unbacked: isUnbacked
          }
        ];
        await saveGuestMessages(finalMessages);
      }
    } catch (err) {
      setMessages(prev => [...prev, { role: 'assistant', content: `❌ Error: ${err.message}` }]);
    }

    setLoading(false);
  }

  return {
    documents,
    messages,
    loading,
    parsing,
    progress,
    selectedDocuments,
    inputRef,
    isGuest,
    guestUploadsUsed,
    freeUploadLimit: FREE_GUEST_UPLOAD_LIMIT,
    authModalOpen,
    authModalReason,
    openAuthModal,
    closeAuthModal,
    loadSampleDocument,
    handleUpload,
    handleDelete,
    sendQuery,
    toggleDocumentSelection,
    signOut: () => supabase.auth.signOut()
  };
}
