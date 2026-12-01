export const SAMPLE_DOC_NAME = 'Aura_Architecture_Overview.md';

export const SAMPLE_DOC_CONTENT = `# Aura: Document RAG Research Assistant — Architecture & Design

## Overview
Aura is a full-stack Retrieval-Augmented Generation (RAG) assistant engineered for constrained-cost cloud environments (such as 512 MB RAM free hosting tiers) without relying on paid third-party embedding APIs.

## Why In-Browser Embeddings?
Most RAG applications load an embedding model inside the backend server or call paid APIs like OpenAI Embeddings. On 512 MB RAM instances, loading a PyTorch or ONNX transformer model in Node.js causes immediate out-of-memory (OOM) crashes under concurrent traffic.

Aura solves this by moving embedding inference to the client browser:
1. On first use, a dedicated Web Worker downloads the quantized Xenova/all-MiniLM-L6-v2 model (~23 MB) once and caches it locally.
2. Document text is extracted client-side (using pdfjs-dist for PDFs) and split into 300-word sliding-window chunks with sentence-boundary overlap.
3. The Web Worker computes 384-dimensional L2-normalized dense embeddings directly on the user's device, keeping the Express backend lightweight (~40 MB RAM).

## Retrieval & Vector Search
For authenticated users, embeddings are stored in Supabase PostgreSQL with pgvector and indexed using an HNSW cosine-distance index. Queries retrieve up to 5 chunks exceeding a 0.20 cosine similarity threshold.
For guest preview sessions, Aura runs the exact same 384-dimensional cosine similarity search directly in-browser over local chunks so visitors can evaluate the full RAG pipeline immediately before signing in.

## Citation Guardrails & Token Protection
- Early-Exit Token Protection: If no retrieved chunk exceeds the 0.20 similarity threshold, Aura skips LLM inference entirely and informs the user that no relevant information was found.
- Strict Citation Enforcement: The system prompt requires [Source N] attribution for every factual claim.
- Post-Stream Guardrail Auditor: After Groq finishes streaming via Server-Sent Events (SSE), a regex evaluator checks whether the response includes [Source N] citations and flags unverified answers with a visible Guardrail Alert.

## Evaluation Benchmarks (5 Test Cases)
- Faithfulness: 5.0 / 5.0 (target >= 4.5)
- Relevance: 5.0 / 5.0 (target >= 4.5)
- Citation Compliance: 100% (target >= 90%)
- Out-of-Domain Refusal: 100%
- Average Streaming Latency: 1,332 ms
`;

export const SAMPLE_STARTER_QUESTIONS = [
  'How does Aura avoid out-of-memory crashes on 512 MB RAM servers?',
  'Explain Aura’s citation guardrails and early-exit token protection.',
  'What are Aura’s latest evaluation benchmark results?'
];
