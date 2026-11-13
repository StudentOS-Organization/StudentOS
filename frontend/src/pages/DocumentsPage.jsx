import React, { useState, useEffect } from 'react';
import {
  FileText,
  Upload,
  Trash2,
  Eye,
  Sparkles,
  CheckCircle2,
  Clock,
  AlertCircle,
} from 'lucide-react';
import { Button } from '../components/ui/Button.jsx';
import { fetchDocuments, deleteDocument } from '../services/api.js';
import { UploadDocumentModal } from '../components/documents/UploadDocumentModal.jsx';
import { ExtractedTextViewerModal } from '../components/documents/ExtractedTextViewerModal.jsx';

export function DocumentsPage({ onChatWithDoc, isUploadModalOpenInitially = false }) {
  const [documents, setDocuments] = useState([]);
  const [isUploadOpen, setIsUploadOpen] = useState(isUploadModalOpenInitially);
  const [viewingDoc, setViewingDoc] = useState(null);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState(null);

  const loadDocuments = () => {
    setLoading(true);
    fetchDocuments()
      .then((res) => {
        if (res.documents && Array.isArray(res.documents)) {
          setDocuments(res.documents);
        }
      })
      .catch((err) => {
        console.error('Failed to load documents:', err);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadDocuments();
  }, []);

  useEffect(() => {
    if (isUploadModalOpenInitially) {
      setIsUploadOpen(true);
    }
  }, [isUploadModalOpenInitially]);

  const handleDelete = async (docId, title) => {
    if (!window.confirm(`Are you sure you want to delete "${title}"?`)) {
      return;
    }

    setDeletingId(docId);
    try {
      await deleteDocument(docId);
      setDocuments((prev) => prev.filter((d) => d.id !== docId));
    } catch (err) {
      alert(`Delete failed: ${err.message}`);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-10 max-w-5xl mx-auto space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            My Documents
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Upload and manage your college notices and academic PDFs.
          </p>
        </div>

        <div>
          <Button
            size="sm"
            variant="primary"
            icon={Upload}
            onClick={() => setIsUploadOpen(true)}
            className="text-xs sm:text-sm font-medium"
          >
            Upload PDF
          </Button>
        </div>
      </div>

      {/* Document List */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-400 text-sm">
            <div className="w-6 h-6 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            Loading your documents...
          </div>
        ) : documents.length === 0 ? (
          /* Empty State */
          <div className="py-16 px-4 text-center max-w-md mx-auto">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 mx-auto mb-4">
              <FileText className="w-6 h-6" />
            </div>
            <h3 className="text-base font-semibold text-slate-900">
              No documents uploaded yet
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 mt-1 mb-6 leading-relaxed">
              Upload a college notice or PDF to ask questions, verify deadlines, and extract information with AI.
            </p>
            <Button
              size="sm"
              variant="primary"
              icon={Upload}
              onClick={() => setIsUploadOpen(true)}
              className="text-xs sm:text-sm"
            >
              Upload Your First PDF
            </Button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {documents.map((doc) => (
              <div
                key={doc.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors group"
              >
                {/* Left: Document details */}
                <div className="flex items-start space-x-3.5 min-w-0">
                  <div className="p-2.5 rounded-xl bg-slate-100 text-slate-600 border border-slate-200 shrink-0 mt-0.5">
                    <FileText className="w-5 h-5 text-indigo-600" />
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                      <span className="text-sm font-semibold text-slate-900 group-hover:text-indigo-600 transition-colors line-clamp-1">
                        {doc.title || doc.originalFilename}
                      </span>
                    </div>

                    <div className="flex items-center space-x-2 mt-1 text-xs text-slate-400 flex-wrap">
                      <span className="font-medium text-slate-600">
                        {doc.originalFilename || `${doc.title}.pdf`}
                      </span>
                      <span>•</span>
                      <span>{doc.size || '1.0 MB'}</span>
                      {doc.pages && (
                        <>
                          <span>•</span>
                          <span>{doc.pages} {doc.pages === 1 ? 'page' : 'pages'}</span>
                        </>
                      )}
                      <span>•</span>
                      {/* Status indicator */}
                      <span className="inline-flex items-center text-[11px] text-emerald-700 bg-emerald-50 px-2 py-0.2 rounded-full border border-emerald-200 font-medium">
                        <CheckCircle2 className="w-3 h-3 mr-1 text-emerald-600" />
                        Ready
                      </span>
                    </div>
                  </div>
                </div>

                {/* Right: Actions */}
                <div className="flex items-center space-x-2 self-end sm:self-center shrink-0">
                  {/* Ask AI / Chat button */}
                  <Button
                    size="xs"
                    variant="outline"
                    icon={Sparkles}
                    onClick={() => onChatWithDoc(doc)}
                    className="text-xs text-indigo-600 hover:bg-indigo-50 border-indigo-200"
                  >
                    Ask AI
                  </Button>

                  {/* View Text */}
                  <button
                    onClick={() => setViewingDoc(doc)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                    title="View extracted document text"
                  >
                    <Eye className="w-4 h-4" />
                  </button>

                  {/* Delete Button */}
                  <button
                    onClick={() => handleDelete(doc.id, doc.title)}
                    disabled={deletingId === doc.id}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer disabled:opacity-50"
                    title="Delete document"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Upload Document Modal */}
      <UploadDocumentModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        onUploadSuccess={(newDoc) => {
          setDocuments((prev) => [newDoc, ...prev]);
        }}
      />

      {/* Extracted Text Inspector Modal */}
      <ExtractedTextViewerModal
        isOpen={Boolean(viewingDoc)}
        onClose={() => setViewingDoc(null)}
        document={viewingDoc}
      />
    </div>
  );
}

export default DocumentsPage;
