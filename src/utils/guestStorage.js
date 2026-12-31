export const FREE_GUEST_UPLOAD_LIMIT = 2;

const UPLOAD_COUNT_KEY = 'aura_guest_upload_count';
const DB_NAME = 'aura_guest_db';
const DB_VERSION = 1;
const DOCS_STORE = 'guest_documents';
const MESSAGES_STORE = 'guest_messages';

export function getGuestUploadCount() {
  try {
    const raw = localStorage.getItem(UPLOAD_COUNT_KEY);
    const parsed = Number.parseInt(raw || '0', 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function setGuestUploadCount(count) {
  try {
    localStorage.setItem(UPLOAD_COUNT_KEY, String(Math.max(0, count)));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function openGuestDB() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(DOCS_STORE)) {
        db.createObjectStore(DOCS_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(MESSAGES_STORE)) {
        db.createObjectStore(MESSAGES_STORE, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function loadGuestDocuments() {
  try {
    const db = await openGuestDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(DOCS_STORE, 'readonly');
      const store = tx.objectStore(DOCS_STORE);
      const req = store.getAll();
      req.onsuccess = () => {
        const docs = (req.result || []).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
        resolve(docs);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveGuestDocument(doc) {
  try {
    const db = await openGuestDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(DOCS_STORE, 'readwrite');
      tx.objectStore(DOCS_STORE).put(doc);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Fallback gracefully to in-memory state
  }
}

export async function deleteGuestDocument(docId) {
  try {
    const db = await openGuestDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(DOCS_STORE, 'readwrite');
      tx.objectStore(DOCS_STORE).delete(docId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore
  }
}

export async function loadGuestMessages() {
  try {
    const db = await openGuestDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(MESSAGES_STORE, 'readonly');
      const req = tx.objectStore(MESSAGES_STORE).get('history');
      req.onsuccess = () => resolve(req.result?.messages || []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveGuestMessages(messages) {
  try {
    const db = await openGuestDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(MESSAGES_STORE, 'readwrite');
      tx.objectStore(MESSAGES_STORE).put({ id: 'history', messages });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore
  }
}

export async function clearGuestWorkspace() {
  try {
    const db = await openGuestDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction([DOCS_STORE, MESSAGES_STORE], 'readwrite');
      tx.objectStore(DOCS_STORE).clear();
      tx.objectStore(MESSAGES_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore
  }
}

export function cosineSimilarity(vecA, vecB) {
  if (!vecA || !vecB || vecA.length !== vecB.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    const a = vecA[i];
    const b = vecB[i];
    dot += a * b;
    normA += a * a;
    normB += b * b;
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'what', 'how', 'why',
  'when', 'where', 'which', 'are', 'was', 'were', 'been', 'have', 'has', 'had',
  'does', 'did', 'can', 'could', 'would', 'should', 'about', 'into', 'paper',
  'explain', 'simply', 'visualize', 'pipeline', 'break', 'down'
]);

function extractKeywords(queryText) {
  if (!queryText) return [];
  return Array.from(
    new Set(
      String(queryText)
        .toLowerCase()
        .split(/[^a-z0-9.+-]+/)
        .filter(t => t.length >= 2 && !STOPWORDS.has(t))
    )
  );
}

function keywordOverlapBoost(content, keywords) {
  if (keywords.length === 0) return 0;
  const lower = content.toLowerCase();
  let hits = 0;
  for (const kw of keywords) {
    if (lower.includes(kw)) hits += 1;
  }
  // Up to +0.15 boost for exact term matches (acronyms, author names, metrics)
  return Math.min(0.15, (hits / keywords.length) * 0.15);
}

export function searchGuestChunks(
  queryEmbedding,
  guestDocs,
  selectedDocumentIds,
  matchThreshold = 0.20,
  matchCount = 8,
  queryText = ''
) {
  const filterSet = selectedDocumentIds && selectedDocumentIds.size > 0 ? selectedDocumentIds : null;
  const keywords = extractKeywords(queryText);
  const perDocMatches = new Map();

  for (const doc of guestDocs) {
    if (filterSet && !filterSet.has(doc.id)) continue;
    const docMatches = [];
    for (const chunk of doc.chunks || []) {
      const cosine = cosineSimilarity(queryEmbedding, chunk.embedding);
      if (cosine > matchThreshold) {
        const boost = keywordOverlapBoost(chunk.content, keywords);
        docMatches.push({
          docId: doc.id,
          docName: doc.name,
          content: chunk.content,
          score: Math.min(1, cosine + boost),
        });
      }
    }
    if (docMatches.length > 0) {
      docMatches.sort((a, b) => b.score - a.score);
      perDocMatches.set(doc.id, docMatches);
    }
  }

  if (perDocMatches.size === 0) return [];

  // Balance top-K across papers so one paper doesn't crowd out others
  const selected = [];
  const used = new Set();
  const perDocQuota = Math.max(2, Math.floor(matchCount / perDocMatches.size));

  for (const docMatches of perDocMatches.values()) {
    for (const item of docMatches.slice(0, perDocQuota)) {
      selected.push(item);
      used.add(item);
    }
  }

  if (selected.length < matchCount) {
    const remaining = [];
    for (const docMatches of perDocMatches.values()) {
      for (const item of docMatches) {
        if (!used.has(item)) remaining.push(item);
      }
    }
    remaining.sort((a, b) => b.score - a.score);
    for (const item of remaining) {
      if (selected.length >= matchCount) break;
      selected.push(item);
    }
  }

  selected.sort((a, b) => b.score - a.score);
  return selected.slice(0, matchCount).map(({ docName, content, score }) => ({ docName, content, score }));
}
