import React, { useState, useEffect } from 'react';
import {
  FileText,
  Sparkles,
  Search,
  Filter,
  Trash2,
  Upload,
  Eye,
  CheckCircle2,
  BookOpen,
} from 'lucide-react';
import { Card, CardHeader, CardContent } from '../ui/Card.jsx';
import { Button } from '../ui/Button.jsx';
import { fetchDocuments, deleteDocument } from '../../services/api.js';
import { UploadDocumentModal } from '../documents/UploadDocumentModal.jsx';
import { ExtractedTextViewerModal } from '../documents/ExtractedTextViewerModal.jsx';
import { MOCK_DOCUMENTS } from '../../data/mockData.js';

export function DocumentLibrary({ onChatWithDoc, onOpenAllDocs, searchQuery = '' }) {
  const [documents, setDocuments] = useState(MOCK_DOCUMENTS);
  const [selectedCourse, setSelectedCourse] = useState('ALL');
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [viewingDoc, setViewingDoc] = useState(null);
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const courses = ['ALL', 'CS 401', 'COG 320', 'MATH 240', 'PHIL 215', 'MUT 2026'];

  const loadDocuments = () => {
    setLoading(true);
    fetchDocuments()
      .then((res) => {
        if (res.documents && Array.isArray(res.documents)) {
          setDocuments(res.documents);
        }
      })
      .catch(() => {
        // Fallback to initial starter documents if offline
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadDocuments();
  }, []);

  const handleDelete = async (e, docId) => {
    e.stopPropagation();
    if (!window.confirm('Are you sure you want to delete this document from the library?')) {
      return;
    }

    setDeletingId(docId);
    try {
      await deleteDocument(docId);
      setDocuments((prev) => prev.filter((d) => d.id !== docId));
    } catch (err) {
      alert(`Failed to delete document: ${err.message}`);
    } finally {
      setDeletingId(null);
    }
  };

  const filteredDocs = documents.filter((doc) => {
    const matchesCourse = selectedCourse === 'ALL' || doc.course === selectedCourse;
    const matchesSearch =
      !searchQuery ||
      doc.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      doc.course.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (doc.category && doc.category.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCourse && matchesSearch;
  });

  const getFormatBadge = (type) => {
    switch (type) {
      case 'PDF':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      case 'DOCX':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'MD':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  return (
    <>
      <Card>
        <CardHeader
          title="Document Library"
          subtitle="Manage course materials, college notices, and lecture notes"
          action={
            <div className="flex items-center space-x-2">
              <Button
                variant="primary"
                size="xs"
                icon={Upload}
                onClick={() => setIsUploadOpen(true)}
              >
                Upload PDF
              </Button>
            </div>
          }
        />

        {/* Filter Tabs */}
        <div className="px-5 py-2.5 border-b border-slate-100 bg-slate-50/50 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider mr-1">
              Course:
            </span>
            {courses.map((c) => (
              <button
                key={c}
                onClick={() => setSelectedCourse(c)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
                  selectedCourse === c
                    ? 'bg-white text-indigo-700 border border-slate-200 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/60'
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          <span className="text-[11px] text-slate-400">
            {filteredDocs.length} {filteredDocs.length === 1 ? 'document' : 'documents'}
          </span>
        </div>

        <CardContent className="p-0">
          <div className="divide-y divide-slate-100">
            {filteredDocs.length === 0 ? (
              <div className="py-12 text-center">
                <FileText className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="text-xs font-medium text-slate-700">No documents found</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Upload a PDF document or adjust your course filters.
                </p>
                <Button
                  size="xs"
                  variant="outline"
                  icon={Upload}
                  onClick={() => setIsUploadOpen(true)}
                  className="mt-3 text-xs"
                >
                  Upload First PDF
                </Button>
              </div>
            ) : (
              filteredDocs.map((doc) => (
                <div
                  key={doc.id}
                  className="p-4 hover:bg-slate-50/80 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 group"
                >
                  {/* Left: Document details */}
                  <div className="flex items-start space-x-3 min-w-0">
                    <div className="mt-0.5 p-2 rounded-lg bg-slate-100 text-slate-600 border border-slate-200 shrink-0">
                      <FileText className="w-4 h-4" />
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                        <span className="text-xs font-semibold text-slate-900 group-hover:text-indigo-600 transition-colors line-clamp-1">
                          {doc.title}
                        </span>
                        {doc.category && (
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 border border-slate-200">
                            {doc.category}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center space-x-2 mt-1 text-[11px] text-slate-400">
                        <span className={`px-1.5 py-0.2 rounded font-medium border text-[10px] ${getFormatBadge(doc.type || 'PDF')}`}>
                          {doc.type || 'PDF'}
                        </span>
                        <span>•</span>
                        <span className="font-medium text-slate-600">{doc.course}</span>
                        <span>•</span>
                        <span>{doc.pages || 1} pages</span>
                        <span>•</span>
                        <span>{doc.size || '1.0 MB'}</span>
                        {doc.wordCount && (
                          <>
                            <span>•</span>
                            <span>{doc.wordCount} words</span>
                          </>
                        )}
                        <span>•</span>
                        <span className="text-emerald-600 font-medium">Ready</span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Actions */}
                  <div className="flex items-center space-x-1.5 self-end sm:self-center shrink-0">
                    {/* View Extracted Text */}
                    <button
                      onClick={() => setViewingDoc(doc)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                      title="Inspect extracted text & RAG chunks"
                    >
                      <Eye className="w-4 h-4" />
                    </button>

                    {/* Chat with Document */}
                    <Button
                      size="xs"
                      variant="outline"
                      icon={Sparkles}
                      onClick={() => onChatWithDoc(doc)}
                      className="text-indigo-600 hover:bg-indigo-50 border-indigo-200/80"
                    >
                      Chat
                    </Button>

                    {/* Delete Document */}
                    <button
                      onClick={(e) => handleDelete(e, doc.id)}
                      disabled={deletingId === doc.id}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      title="Delete document"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      {/* Upload Modal */}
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
    </>
  );
}

export default DocumentLibrary;
