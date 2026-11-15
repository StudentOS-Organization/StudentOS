import React, { useEffect, useMemo, useState } from 'react';
import {
  FileText,
  Upload,
  Trash2,
  Eye,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Search,
  X,
  RefreshCw,
} from 'lucide-react';
import { Button } from '../components/ui/Button.jsx';
import { fetchDocuments, deleteDocument } from '../services/api.js';
import { UploadDocumentModal } from '../components/documents/UploadDocumentModal.jsx';
import { ExtractedTextViewerModal } from '../components/documents/ExtractedTextViewerModal.jsx';

export function DocumentsPage({ onChatWithDoc }) {
  const [documents, setDocuments] = useState([]);
  const [query, setQuery] = useState('');
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [viewingDoc, setViewingDoc] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [deletingId, setDeletingId] = useState(null);

  const loadDocuments = () => {
    setLoading(true);
    setLoadError('');
    fetchDocuments()
      .then((result) => setDocuments(Array.isArray(result.documents) ? result.documents : []))
      .catch((error) => setLoadError(error.message || 'Could not load your documents.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadDocuments();
  }, []);

  const filteredDocuments = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return documents;
    return documents.filter((doc) => [doc.title, doc.originalFilename, doc.course, doc.category]
      .filter(Boolean)
      .some((value) => value.toLowerCase().includes(normalizedQuery)));
  }, [documents, query]);

  const handleDelete = async (doc) => {
    const title = doc.title || doc.originalFilename || 'this document';
    if (!window.confirm(`Delete “${title}” from your library?`)) return;

    setDeletingId(doc.id);
    setActionError('');
    try {
      await deleteDocument(doc.id);
      setDocuments((current) => current.filter((item) => item.id !== doc.id));
    } catch (error) {
      setActionError(error.message || 'Could not delete this document.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-7 lg:p-9">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-slate-500">Your notices and study materials, ready when you need them.</p>
          {!loading && !loadError && (
            <p className="mt-2 text-xs font-medium text-slate-400">
              {documents.length} {documents.length === 1 ? 'document' : 'documents'} in your library
            </p>
          )}
        </div>
        <Button size="sm" variant="primary" icon={Upload} onClick={() => setIsUploadOpen(true)}>
          Upload PDF
        </Button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-slate-900/[0.02]">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <FileText className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Document library</h2>
              <p className="text-xs text-slate-500">Search by title, course, or file name.</p>
            </div>
          </div>
          <label className="relative block w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <span className="sr-only">Search documents</span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search your documents"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-9 text-xs text-slate-800 outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-500/10"
            />
            {query && (
              <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </label>
        </div>

        {actionError && (
          <div role="alert" className="flex items-center gap-2 border-b border-rose-200 bg-rose-50 px-5 py-3 text-xs text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {actionError}
          </div>
        )}

        {loading ? (
          <div className="space-y-3 p-5" aria-label="Loading documents">
            {[1, 2, 3].map((item) => (
              <div key={item} className="flex animate-pulse items-center gap-3 py-2">
                <div className="h-10 w-10 rounded-xl bg-slate-100" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-1/3 rounded bg-slate-100" />
                  <div className="h-2.5 w-1/2 rounded bg-slate-100" />
                </div>
              </div>
            ))}
          </div>
        ) : loadError ? (
          <div className="px-5 py-14 text-center">
            <span className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <AlertCircle className="h-5 w-5" />
            </span>
            <p className="text-sm font-semibold text-slate-800">Couldn’t load your library</p>
            <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-slate-500">{loadError}</p>
            <Button size="sm" variant="outline" icon={RefreshCw} onClick={loadDocuments} className="mt-4">Try again</Button>
          </div>
        ) : documents.length === 0 ? (
          <div className="px-5 py-14 text-center">
            <span className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <FileText className="h-5 w-5" />
            </span>
            <p className="text-sm font-semibold text-slate-800">Your library is ready for its first PDF</p>
            <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-slate-500">Add a notice or course handout to keep it together and ask questions about its contents.</p>
            <Button size="sm" variant="primary" icon={Upload} onClick={() => setIsUploadOpen(true)} className="mt-4">Upload a PDF</Button>
          </div>
        ) : filteredDocuments.length === 0 ? (
          <div className="px-5 py-14 text-center">
            <Search className="mx-auto mb-3 h-5 w-5 text-slate-300" />
            <p className="text-sm font-semibold text-slate-800">No matching documents</p>
            <p className="mt-1 text-xs text-slate-500">Try another title, course, or file name.</p>
            <button type="button" onClick={() => setQuery('')} className="mt-3 text-xs font-medium text-indigo-600 hover:text-indigo-800">Clear search</button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredDocuments.map((doc) => (
              <article key={doc.id} className="group flex flex-col gap-3 px-4 py-4 transition-colors hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-100 bg-rose-50 text-rose-600">
                    <FileText className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold text-slate-900">{doc.title || doc.originalFilename || 'Untitled PDF'}</h3>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-400">
                      <span className="max-w-56 truncate text-slate-500">{doc.originalFilename || 'PDF document'}</span>
                      {doc.course && <><span>·</span><span className="font-medium text-slate-600">{doc.course}</span></>}
                      {doc.size && <><span>·</span><span>{doc.size}</span></>}
                      {doc.pages && <><span>·</span><span>{doc.pages} {doc.pages === 1 ? 'page' : 'pages'}</span></>}
                      {doc.status === 'ready' && <><span>·</span><span className="inline-flex items-center gap-1 font-medium text-emerald-700"><CheckCircle2 className="h-3 w-3" /> Ready</span></>}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1 self-end sm:self-center">
                  <Button size="xs" variant="outline" icon={Sparkles} onClick={() => onChatWithDoc(doc)} className="border-indigo-200 text-indigo-700 hover:bg-indigo-50">Ask AI</Button>
                  <button type="button" onClick={() => setViewingDoc(doc)} aria-label={`View extracted text for ${doc.title || doc.originalFilename}`} title="View extracted text" className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700">
                    <Eye className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => handleDelete(doc)} disabled={deletingId === doc.id} aria-label={`Delete ${doc.title || doc.originalFilename}`} title="Delete document" className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 disabled:cursor-wait disabled:opacity-50">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <UploadDocumentModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        onUploadSuccess={(newDoc) => setDocuments((current) => [newDoc, ...current])}
      />
      <ExtractedTextViewerModal
        isOpen={Boolean(viewingDoc)}
        onClose={() => setViewingDoc(null)}
        document={viewingDoc}
      />
    </div>
  );
}

export default DocumentsPage;
