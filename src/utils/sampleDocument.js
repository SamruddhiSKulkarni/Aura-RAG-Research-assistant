export const SAMPLE_DOC_NAME = 'Lewis_et_al_2020_RAG_Paper_Excerpt.md';

export const SAMPLE_DOC_CONTENT = `# Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks (Lewis et al., 2020)

## Abstract
Large pre-trained language models store factual knowledge in their parameters, but their ability to access and precisely manipulate knowledge is limited, and their knowledge cannot be easily updated. We explore Retrieval-Augmented Generation (RAG), a general-purpose fine-tuning recipe combining pre-trained parametric memory (BART-large) with non-parametric memory (a dense vector index of Wikipedia accessed via a pre-trained neural retriever, DPR). RAG sets a new state of the art on three open-domain QA tasks, generating more specific, diverse, and factual language than parametric-only baselines.

## Methodology
RAG models combine two components trained end-to-end:
1. Retriever (DPR): A bi-encoder based on BERT-base that maps the input query and Wikipedia passages (split into 100-word chunks, ~21M passages) into 768-dimensional vectors and retrieves the top-K documents via Maximum Inner Product Search (MIPS) using FAISS.
2. Generator (BART-large): A 400M-parameter seq2seq transformer that conditions on both the input query and retrieved passages.

Two formulations are compared:
- RAG-Sequence: Uses the same retrieved document to generate the entire output sequence, marginalizing over top-K documents at the sequence level.
- RAG-Token: Can condition on a different retrieved document for each generated token, allowing information from multiple passages to be combined in a single answer.

## Results
Evaluated across open-domain QA benchmarks (Natural Questions, TriviaQA, WebQuestions, CuratedTrec) and fact verification (FEVER):
- Natural Questions (Exact Match): RAG-Sequence achieved 44.5 EM, outperforming T5-11B (34.5 EM) and REALM (40.4 EM).
- TriviaQA (Exact Match): RAG-Sequence achieved 56.8 EM (68.0 EM on the TQA-Wiki split).
- FEVER (3-way classification accuracy): RAG achieved 72.5% accuracy, within 4.3% of pipeline systems supervised with gold evidence passages.
- Generation diversity: On Jeopardy question generation, human annotators rated RAG more factual than BART in 42.7% of cases (vs. 7.1% for BART) and more specific in 37.4% of cases (vs. 16.8%).

## Limitations & Failure Modes
- Index staleness vs. parametric updates: While the non-parametric Wikipedia index can be hot-swapped to update world knowledge without retraining, the retriever and generator parameters remain fixed.
- Hallucination risk: RAG can still hallucinate when retrieved passages are noisy or off-topic, though at a lower rate than purely parametric models.
- Latency and memory footprint: Storing ~21M 768-dim dense vectors in FAISS requires substantial RAM (~100 GB uncompressed, or ~36 GB with HNSW+PQ compression).
`;

export const SAMPLE_STARTER_QUESTIONS = [
  'How does RAG-Sequence differ from RAG-Token in the methodology?',
  'What Exact Match scores did RAG achieve on Natural Questions and TriviaQA?',
  'What limitations and failure modes do the authors report?'
];
