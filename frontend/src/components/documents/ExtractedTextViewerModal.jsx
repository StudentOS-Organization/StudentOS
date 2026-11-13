import React, { useState, useEffect } from 'react';
import {
  X,
  FileText,
  Copy,
  Check,
  Layers,
  BookOpen,
  Info,
  Download,
} from 'lucide-react';
import { Button } from '../ui/Button.jsx';
import { fetchDocumentText } from '../../services/api.js';

export function ExtractedTextViewerModal({ isOpen, onClose, document }) {
  const [activeTab, setActiveTab] = useState('text'); // 'text' | 'rag'
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen || !document) return;

    setLoading(true);
    setError(null);

    fetchDocumentText(document.id)
      .then((res) => {
        setData(res);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message || 'Failed to load document text');
        setLoading(false);
      });
  }, [isOpen, document]);

  if (!isOpen || !document) return null;

  const handleCopyText = () => {
    if (!data?.extractedText) return;
    navigator.clipboard.writeText(data.extractedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xl max-w-3xl w-full h-[85vh] flex flex-col overflow-hidden">
        {/* Top Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-3 min-w-0">
            <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600 border border-indigo-100 shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-slate-900 truncate">
                {document.title}
              </h3>
              <div className="flex items-center space-x-2 text-[10px] text-slate-400 mt-0.5">
                <span className="font-semibold text-slate-700 px-1.5 py-0.2 rounded bg-slate-100 border border-slate-200">
                  {document.course}
                </span>
                <span>•</span>
                <span>{document.pages || data?.pageCount || 1} pages</span>
                <span>•</span>
                <span>{document.wordCount || data?.wordCount || 'N/A'} words</span>
                <span>•</span>
                <span className="text-indigo-600 font-medium">RAG Prepared</span>
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-2 shrink-0">
            <Button
              size="xs"
              variant="outline"
              icon={copied ? Check : Copy}
              onClick={handleCopyText}
              disabled={loading || !data?.extractedText}
            >
              {copied ? 'Copied' : 'Copy Text'}
            </Button>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="px-5 py-2 border-b border-slate-100 bg-slate-50/60 flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-1">
            <button
              onClick={() => setActiveTab('text')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                activeTab === 'text'
                  ? 'bg-white text-indigo-700 border border-slate-200 shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Full Extracted Text
            </button>
            <button
              onClick={() => setActiveTab('rag')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                activeTab === 'rag'
                  ? 'bg-white text-indigo-700 border border-slate-200 shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Prepared RAG Chunks ({data?.preparedChunks?.length || 0})
            </button>
          </div>

          <span className="text-[10px] text-slate-400 hidden sm:inline">
            Phase 5 Document Parser
          </span>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {loading ? (
            <div className="py-20 text-center space-y-3">
              <div className="w-6 h-6 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-xs text-slate-500">Loading extracted document text...</p>
            </div>
          ) : error ? (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
              <p className="font-semibold">Unable to load document text</p>
              <p className="mt-1">{error}</p>
            </div>
          ) : activeTab === 'text' ? (
            <div className="bg-slate-50 rounded-xl p-4 border border-slate-200/80">
              <pre className="text-xs text-slate-800 font-mono whitespace-pre-wrap leading-relaxed select-text">
                {data?.extractedText || 'No extractable text found in document.'}
              </pre>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="p-3 bg-indigo-50/70 border border-indigo-100 rounded-lg text-xs text-indigo-800">
                <span className="font-semibold block mb-0.5">RAG Ingestion Ready:</span>
                Text is pre-chunked into semantic windows with overlap. In Phase 6, each chunk will receive a vector embedding.
              </div>

              {(!data?.preparedChunks || data.preparedChunks.length === 0) ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  No text chunks prepared for this document.
                </div>
              ) : (
                data.preparedChunks.map((chunk) => (
                  <div
                    key={chunk.chunkIndex}
                    className="p-3.5 bg-white border border-slate-200/90 rounded-xl shadow-2xs space-y-2"
                  >
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span className="font-bold text-slate-700">Chunk #{chunk.chunkIndex}</span>
                      <span>{chunk.wordCount} words • {chunk.charCount} characters</span>
                    </div>
                    <p className="text-xs text-slate-700 font-mono bg-slate-50 p-2.5 rounded-lg leading-relaxed whitespace-pre-wrap">
                      {chunk.text}
                    </p>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/80 flex items-center justify-between text-xs text-slate-500 shrink-0">
          <span>StudentOS Local Document Store</span>
          <Button variant="outline" size="xs" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}

export default ExtractedTextViewerModal;

