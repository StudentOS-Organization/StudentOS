import React from 'react';
import { X, FileText, Check, Plus, Paperclip } from 'lucide-react';
import { Button } from '../ui/Button.jsx';
import { MOCK_DOCUMENTS } from '../../data/mockData.js';

export function DocumentAttachmentModal({
  isOpen,
  onClose,
  onSelectDocument,
  selectedDocId,
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
      <div className="bg-white rounded-xl border border-slate-200 shadow-xl max-w-lg w-full overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="p-1.5 rounded-md bg-indigo-50 text-indigo-600 border border-indigo-100">
              <Paperclip className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Attach Document to Chat</h3>
              <p className="text-xs text-slate-500">Provide document context for AI synthesis</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Document Selection List */}
        <div className="max-h-80 overflow-y-auto p-4 space-y-2">
          {MOCK_DOCUMENTS.map((doc) => {
            const isSelected = selectedDocId === doc.id;
            return (
              <div
                key={doc.id}
                onClick={() => {
                  onSelectDocument(isSelected ? null : doc);
                  onClose();
                }}
                className={`p-3 rounded-lg border text-left cursor-pointer transition-all flex items-center justify-between ${
                  isSelected
                    ? 'border-indigo-500 bg-indigo-50/50'
                    : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-start space-x-3 min-w-0">
                  <div className="p-2 rounded bg-slate-100 text-slate-600 border border-slate-200 shrink-0">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 truncate">
                      {doc.title}
                    </div>
                    <div className="flex items-center space-x-2 text-[10px] text-slate-400 mt-0.5">
                      <span className="font-medium text-slate-600">{doc.course}</span>
                      <span>•</span>
                      <span>{doc.type}</span>
                      <span>•</span>
                      <span>{doc.size}</span>
                      <span>•</span>
                      <span>{doc.pages} pages</span>
                    </div>
                  </div>
                </div>

                <div className="ml-3 shrink-0">
                  {isSelected ? (
                    <div className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center">
                      <Check className="w-3 h-3" />
                    </div>
                  ) : (
                    <div className="w-5 h-5 rounded-full border border-slate-300" />
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between text-xs text-slate-500">
          <span>From Library ({MOCK_DOCUMENTS.length} available)</span>
          <Button variant="outline" size="xs" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </div>
    </div>
  );
}

