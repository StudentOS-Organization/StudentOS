import React, { useEffect, useState } from 'react';
import { X, FileText, Check, Paperclip, AlertCircle } from 'lucide-react';
import { Button } from '../ui/Button.jsx';
import { fetchDocuments } from '../../services/api.js';

export function DocumentAttachmentModal({
  isOpen,
  onClose,
  onSelectDocument,
  selectedDocId,
}) {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return undefined;

    let isMounted = true;
    setLoading(true);
    setError('');
    fetchDocuments()
      .then((result) => {
        if (isMounted) setDocuments(Array.isArray(result.documents) ? result.documents : []);
      })
      .catch((fetchError) => {
        if (isMounted) setError(fetchError.message || 'Could not load your documents.');
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
      <div role="dialog" aria-modal="true" aria-labelledby="attach-document-title" className="w-full max-w-lg overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <div className="rounded-md border border-indigo-100 bg-indigo-50 p-1.5 text-indigo-600">
              <Paperclip className="h-4 w-4" />
            </div>
            <div>
              <h3 id="attach-document-title" className="text-sm font-semibold text-slate-900">Choose a document</h3>
              <p className="text-xs text-slate-500">Use a PDF from your library as context</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close document picker"
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-80 space-y-2 overflow-y-auto p-4">
          {loading ? (
            <div className="py-10 text-center text-xs text-slate-500">
              <span className="mx-auto mb-3 block h-5 w-5 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
              Loading your documents…
            </div>
          ) : error ? (
            <div role="alert" className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : documents.length === 0 ? (
            <div className="py-10 text-center">
              <FileText className="mx-auto mb-2 h-6 w-6 text-slate-300" />
              <p className="text-sm font-medium text-slate-700">No documents yet</p>
              <p className="mt-1 text-xs text-slate-500">Upload a PDF to attach it to your question.</p>
            </div>
          ) : documents.map((doc) => {
            const isSelected = selectedDocId === doc.id;
            return (
              <button
                key={doc.id}
                type="button"
                onClick={() => {
                  onSelectDocument(isSelected ? null : doc);
                  onClose();
                }}
                className={`flex w-full cursor-pointer items-center justify-between rounded-lg border p-3 text-left transition-colors ${
                  isSelected
                    ? 'border-indigo-500 bg-indigo-50/50'
                    : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <span className="flex min-w-0 items-start gap-3">
                  <span className="shrink-0 rounded border border-slate-200 bg-slate-100 p-2 text-slate-600">
                    <FileText className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-semibold text-slate-900">
                      {doc.title || doc.originalFilename}
                    </span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[10px] text-slate-400">
                      <span className="font-medium text-slate-600">{doc.course || 'General'}</span>
                      <span>·</span>
                      <span>{doc.type || 'PDF'}</span>
                      {doc.size && <><span>·</span><span>{doc.size}</span></>}
                      {doc.pages && <><span>·</span><span>{doc.pages} {doc.pages === 1 ? 'page' : 'pages'}</span></>}
                    </span>
                  </span>
                </span>
                <span className="ml-3 shrink-0">
                  {isSelected ? (
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-white">
                      <Check className="h-3 w-3" />
                    </span>
                  ) : (
                    <span className="block h-5 w-5 rounded-full border border-slate-300" />
                  )}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-5 py-3 text-xs text-slate-500">
          <span>{documents.length} {documents.length === 1 ? 'document' : 'documents'} in your library</span>
          <Button variant="outline" size="xs" onClick={onClose}>Cancel</Button>
        </div>
      </div>
    </div>
  );
}

export default DocumentAttachmentModal;
