# 🔬 Aura — Research Paper Explainer & Visualizer

**Aura** turns dense academic PDFs into **plain-English explanations, analogies, and visual flowcharts** — strictly grounded in the uploaded paper.

Built for readers who struggle with heavy academic jargon, and engineered to run on free 512 MB RAM servers by computing vector embeddings inside the browser instead of on Node.js.

---

## What It Does

- **Plain-English Explainer:** Starts answers with a 2-sentence TL;DR, translates jargon into simple words, and cites `[Source N, p. X]`.
- **Visual Flowcharts:** Renders `mermaid` pipeline/architecture blocks into interactive dark-theme SVG diagrams ([`MermaidDiagram.jsx`](src/components/MermaidDiagram.jsx)) with zero extra npm dependencies.
- **1-Click Paper Actions:** Quick buttons for *Explain Simply*, *Visualize Pipeline*, *Break Down Jargon*, and *Results & Limits*, plus a collapsible sidebar.
- **Academic-Safe PDF Parsing:** Reads PDFs page-by-page (`pdfjs-dist`), prefixes chunks with `[p. X]`, avoids splitting on `et al.` / `Fig.` / `Eq.`, stops at `References`, and chunks to 160 words for `all-MiniLM-L6-v2`.
- **In-Browser Embeddings:** Runs quantized `Xenova/all-MiniLM-L6-v2` (384-dim) in a Web Worker so the Express server stays lightweight.
- **Guest Mode + Cloud Sync:** Try up to 2 PDFs immediately in browser IndexedDB, or sign in to save papers and chat history in Supabase (`pgvector` HNSW).

---

## Architecture

```
Browser (React 19 + Web Worker)
  PDF/TXT/MD ──► Page-aware 160-word chunks ──► all-MiniLM-L6-v2 (384-dim)
        │
        ├── Guest: IndexedDB + local cosine search ──► POST /api/chat/guest
        └── Signed-in: POST /api/upload ──► Supabase (pgvector HNSW) ──► POST /api/chat
                                                                              │
                                                                     Groq SSE Stream
                                                                              ▼
                                                          TL;DR + Citations + SVG Flowchart
```

---

## Stack

- **Frontend:** React 19, Vite, `pdfjs-dist`, `@xenova/transformers`, custom SVG `MermaidDiagram`
- **Backend:** Node.js, Express 5, Groq SDK (`openai/gpt-oss-120b`), `express-rate-limit`
- **Database & Auth:** Supabase PostgreSQL + `pgvector` (HNSW index + RLS)

---

## Quick Start

1. **Install & configure**
   ```bash
   npm install
   cp .env.example .env
   ```
   Fill in `GROQ_API_KEY`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_ANON_KEY` in `.env`.

2. **Database setup**
   Run [`setup.sql`](setup.sql) in your Supabase SQL Editor.

3. **Run**
   ```bash
   npm run dev:full   # Frontend (5173) + Backend (3001)
   npm run eval       # Run LLM evaluation suite
   ```

---

## Evaluation

Edit [`eval/dataset.json`](eval/dataset.json) to add paper Q&A test cases, then run `npm run eval` to score faithfulness, relevance, citation compliance, and out-of-domain refusals in [`eval/eval_report.md`](eval/eval_report.md).
