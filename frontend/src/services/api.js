/**
 * Real backend API service client.
 * Connects to the Express backend running on VITE_API_URL.
 */

const API_BASE_URL =
  (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_URL) ||
  'http://localhost:5000/api';

/**
 * Checks the health status of the backend API service.
 * @returns {Promise<{ connected: boolean, data?: object, error?: string }>}
 */
export async function checkBackendHealth() {
  try {
    const response = await fetch(`${API_BASE_URL}/health`, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`HTTP error ${response.status}: ${response.statusText}`);
    }

    const data = await response.json();
    return {
      connected: true,
      data,
    };
  } catch (error) {
    return {
      connected: false,
      error: error.message || 'Unable to reach backend service',
    };
  }
}

/**
 * Sends a chat message to the backend conversation service.
 * Supports both direct LLM chat and RAG mode (when useRag is true or documentId is provided).
 *
 * @param {{
 *   message: string,
 *   conversationId?: string,
 *   documentId?: string,
 *   useRag?: boolean,
 *   course?: string
 * }} payload
 */
export async function sendChatMessage(payload) {
  const response = await fetch(`${API_BASE_URL}/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errBody = await response.json().catch(() => ({}));
    throw new Error(errBody?.error?.message || `Chat request failed: ${response.statusText}`);
  }

  return response.json();
}

/**
 * Executes a dedicated Genuine RAG query directly.
 *
 * @param {{
 *   question: string,
 *   documentId?: string,
 *   course?: string,
 *   topK?: number,
 *   threshold?: number
 * }} payload
 */
export async function queryRag(payload) {
  const response = await fetch(`${API_BASE_URL}/rag/query`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errBody = await response.json().catch(() => ({}));
    throw new Error(errBody?.error?.message || `RAG query failed: ${response.statusText}`);
  }

  return response.json();
}

/**
 * Fetches RAG readiness status (embedding model installed, vector count, etc.).
 */
export async function fetchRagStatus() {
  const response = await fetch(`${API_BASE_URL}/rag/status`, {
    method: 'GET',
    headers: { 'Accept': 'application/json' },
  });

  if (!response.ok) {
    const errBody = await response.json().catch(() => ({}));
    throw new Error(errBody?.error?.message || 'Failed to fetch RAG status');
  }

  return response.json();
}

/**
 * Triggers re-indexing of a single document into vector storage.
 * @param {string} documentId
 */
export async function reindexRagDocument(documentId) {
  const response = await fetch(`${API_BASE_URL}/rag/index/${encodeURIComponent(documentId)}`, {
    method: 'POST',
    headers: { 'Accept': 'application/json' },
  });

  if (!response.ok) {
    const errBody = await response.json().catch(() => ({}));
    throw new Error(errBody?.error?.message || 'Failed to reindex document');
  }

  return response.json();
}

/**
 * Triggers re-indexing of all stored documents into vector storage.
 */
export async function reindexAllRagDocuments() {
  const response = await fetch(`${API_BASE_URL}/rag/index-all`, {
    method: 'POST',
    headers: { 'Accept': 'application/json' },
  });

  if (!response.ok) {
    const errBody = await response.json().catch(() => ({}));
    throw new Error(errBody?.error?.message || 'Failed to reindex all documents');
  }

  return response.json();
}

/**
 * Fetches documents from the library with optional filtering.
 * @param {{ course?: string, search?: string }} [filters]
 */
export async function fetchDocuments(filters = {}) {
  const params = new URLSearchParams();
  if (filters.course && filters.course !== 'ALL') params.set('course', filters.course);
  if (filters.search) params.set('search', filters.search);

  const url = `${API_BASE_URL}/documents${params.toString() ? `?${params.toString()}` : ''}`;
  const response = await fetch(url, {
    method: 'GET',
    headers: { 'Accept': 'application/json' },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch documents: ${response.statusText}`);
  }

  return response.json();
}

/**
 * Uploads a document via multipart or JSON.
 * @param {FormData|object} data
 */
export async function uploadDocument(data) {
  const isFormData = typeof FormData !== 'undefined' && data instanceof FormData;
  const headers = isFormData ? {} : { 'Content-Type': 'application/json' };
  const body = isFormData ? data : JSON.stringify(data);

  const response = await fetch(`${API_BASE_URL}/documents/upload`, {
    method: 'POST',
    headers,
    body,
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err?.error?.message || 'Document upload failed');
  }

  return response.json();
}

/**
 * Fetches extracted text and prepared RAG chunks for a document.
 * @param {string} id
 */
export async function fetchDocumentText(id) {
  const response = await fetch(`${API_BASE_URL}/documents/${encodeURIComponent(id)}/text`, {
    method: 'GET',
    headers: { 'Accept': 'application/json' },
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err?.error?.message || 'Failed to fetch document text');
  }

  return response.json();
}

/**
 * Deletes a document by ID.
 * @param {string} id
 */
export async function deleteDocument(id) {
  const response = await fetch(`${API_BASE_URL}/documents/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { 'Accept': 'application/json' },
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err?.error?.message || 'Failed to delete document');
  }

  return response.json();
}

export { API_BASE_URL };
