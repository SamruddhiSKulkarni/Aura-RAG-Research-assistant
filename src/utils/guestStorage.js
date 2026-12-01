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

export function searchGuestChunks(
  queryEmbedding,
  guestDocs,
  selectedDocumentIds,
  matchThreshold = 0.20,
  matchCount = 5
) {
  const filterSet = selectedDocumentIds && selectedDocumentIds.size > 0 ? selectedDocumentIds : null;
  const matches = [];

  for (const doc of guestDocs) {
    if (filterSet && !filterSet.has(doc.id)) continue;
    for (const chunk of doc.chunks || []) {
      const similarity = cosineSimilarity(queryEmbedding, chunk.embedding);
      if (similarity > matchThreshold) {
        matches.push({
          docName: doc.name,
          content: chunk.content,
          score: similarity,
        });
      }
    }
  }

  matches.sort((a, b) => b.score - a.score);
  return matches.slice(0, matchCount);
}
