import React, { useState, useRef } from 'react';
import {
  X,
  Upload,
  FileText,
  CheckCircle2,
  AlertCircle,
  Clock,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import { Button } from '../ui/Button.jsx';
import { uploadDocument } from '../../services/api.js';

export function UploadDocumentModal({ isOpen, onClose, onUploadSuccess }) {
  const [selectedFile, setSelectedFile] = useState(null);
  const [title, setTitle] = useState('');
  const [status, setStatus] = useState('idle'); // 'idle' | 'uploading' | 'processing' | 'success' | 'error'
  const [statusMessage, setStatusMessage] = useState('');
  const [errorDetails, setErrorDetails] = useState(null);
  const [uploadedResult, setUploadedResult] = useState(null);
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef(null);

  if (!isOpen) return null;

  const handleFileChange = (file) => {
    setErrorDetails(null);

    if (!file) return;

    // Validate file type
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      setErrorDetails('Invalid file type. Only PDF documents (.pdf) are supported.');
      setSelectedFile(null);
      return;
    }

    // Validate file size (max 25MB)
    const maxBytes = 25 * 1024 * 1024;
    if (file.size > maxBytes) {
      setErrorDetails(
        `File exceeds maximum upload size of 25MB (Current: ${(file.size / (1024 * 1024)).toFixed(1)}MB).`
      );
      setSelectedFile(null);
      return;
    }

    // Validate 0 bytes
    if (file.size === 0) {
      setErrorDetails('The selected file is completely empty (0 bytes). Please select a valid PDF.');
      setSelectedFile(null);
      return;
    }

    setSelectedFile(file);

    // Auto-populate title if empty
    if (!title) {
      const cleanName = file.name.replace(/\.pdf$/i, '').replace(/[_-]/g, ' ');
      setTitle(cleanName);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileChange(e.dataTransfer.files[0]);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!selectedFile) {
      setErrorDetails('Please select a PDF document to upload.');
      return;
    }

    setStatus('uploading');
    setStatusMessage('Uploading PDF...');
    setErrorDetails(null);

    const formData = new FormData();
    formData.append('file', selectedFile);
    formData.append('title', title.trim() || selectedFile.name);
    formData.append('course', 'General');
    formData.append('category', 'College Document');

    try {
      setTimeout(() => {
        setStatus('processing');
        setStatusMessage('Extracting text and generating RAG embeddings...');
      }, 500);

      const response = await uploadDocument(formData);

      setStatus('success');
      setStatusMessage('PDF uploaded and indexed successfully!');
      setUploadedResult(response.document);

      if (onUploadSuccess) {
        onUploadSuccess(response.document);
      }
    } catch (err) {
      setStatus('error');
      setErrorDetails(err.message || 'Failed to upload and parse PDF document.');
    }
  };

  const handleReset = () => {
    setSelectedFile(null);
    setTitle('');
    setStatus('idle');
    setStatusMessage('');
    setErrorDetails(null);
    setUploadedResult(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center">
              <Upload className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Upload PDF Document</h3>
              <p className="text-xs text-slate-500">Text extraction & automatic AI embedding</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5">
          {/* Success State */}
          {status === 'success' && uploadedResult ? (
            <div className="text-center py-4 space-y-4">
              <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>

              <div>
                <h4 className="text-sm font-semibold text-slate-900">Upload Complete</h4>
                <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                  "{uploadedResult.title || uploadedResult.originalFilename}" is ready for AI questions.
                </p>
              </div>

              {/* Extraction Metrics Badge */}
              <div className="grid grid-cols-3 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200 text-left">
                <div>
                  <span className="text-[10px] text-slate-400 font-medium uppercase">Pages</span>
                  <p className="text-xs font-bold text-slate-800">{uploadedResult.pages}</p>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-medium uppercase">Words</span>
                  <p className="text-xs font-bold text-slate-800">{uploadedResult.wordCount}</p>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-medium uppercase">RAG Chunks</span>
                  <p className="text-xs font-bold text-indigo-600">{uploadedResult.ragChunksCount}</p>
                </div>
              </div>

              <div className="pt-2 flex justify-center space-x-2">
                <Button size="sm" variant="outline" onClick={handleReset} className="text-xs">
                  Upload Another
                </Button>
                <Button size="sm" variant="primary" onClick={onClose} className="text-xs">
                  Done
                </Button>
              </div>
            </div>
          ) : (
            /* Upload Form */
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Error Notice */}
              {errorDetails && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-start space-x-2 text-xs text-rose-800">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{errorDetails}</span>
                </div>
              )}

              {/* Dropzone Area */}
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all ${
                  isDragging
                    ? 'border-indigo-500 bg-indigo-50/50'
                    : selectedFile
                    ? 'border-indigo-300 bg-indigo-50/20'
                    : 'border-slate-300 hover:border-slate-400 bg-slate-50/50'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={(e) => handleFileChange(e.target.files[0])}
                  className="hidden"
                />

                {selectedFile ? (
                  <div className="flex items-center justify-center space-x-3 text-left">
                    <div className="p-2.5 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 shrink-0">
                      <FileText className="w-6 h-6" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 truncate max-w-[260px]">
                        {selectedFile.name}
                      </p>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB • Ready to upload
                      </p>
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-2">
                      <Upload className="w-5 h-5" />
                    </div>
                    <p className="text-xs font-medium text-slate-700">
                      Click to choose or drag and drop your PDF notice here
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Supports PDF documents up to 25MB
                    </p>
                  </div>
                )}
              </div>

              {/* Document Title (Optional / Auto-filled) */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Document Title (Optional)
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. End Semester Exam Schedule Notice"
                  disabled={status === 'uploading' || status === 'processing'}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:bg-white"
                />
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex items-center justify-end space-x-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={onClose}
                  disabled={status === 'uploading' || status === 'processing'}
                  className="text-xs"
                >
                  Cancel
                </Button>

                <Button
                  type="submit"
                  size="sm"
                  variant="primary"
                  disabled={!selectedFile || status === 'uploading' || status === 'processing'}
                  loading={status === 'uploading' || status === 'processing'}
                  icon={Upload}
                  className="text-xs"
                >
                  {status === 'processing'
                    ? 'Processing & Embedding...'
                    : status === 'uploading'
                    ? 'Uploading...'
                    : 'Upload & Index'}
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export default UploadDocumentModal;
