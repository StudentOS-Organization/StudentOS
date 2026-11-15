import React, { useState } from 'react';
import {
  Sparkles,
  User,
  FileText,
  Check,
  Copy,
  AlertCircle,
  Info,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  Layers,
} from 'lucide-react';

export function MessageBubble({ message }) {
  const [copied, setCopied] = useState(false);
  const [showSources, setShowSources] = useState(false);

  const isUser = message.sender === 'user';
  const isSystem = message.sender === 'system';
  const isError = Boolean(message.isError);
  const hasSources = message.sources && message.sources.length > 0;
  const isGrounded = Boolean(message.isGrounded || hasSources);
  const isRag = Boolean(message.mode === 'rag');

  const handleCopy = () => {
    if (!message.text) return;
    navigator.clipboard.writeText(message.text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={`flex w-full ${isUser ? 'justify-end' : 'justify-start'} mb-4`}>
      <div
        className={`flex items-start max-w-[85%] sm:max-w-2xl space-x-2.5 ${isUser ? 'flex-row-reverse space-x-reverse' : 'flex-row'
          }`}
      >
        {/* Avatar */}
        <div
          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 text-xs font-medium border ${isUser
            ? 'bg-slate-900 text-white border-slate-800'
            : isError
              ? 'bg-rose-50 text-rose-700 border-rose-200'
              : isSystem
                ? 'bg-amber-50 text-amber-700 border-amber-200'
                : isGrounded
                  ? 'bg-emerald-600 text-white border-emerald-700'
                  : 'bg-indigo-600 text-white border-indigo-700'
            }`}
        >
          {isUser ? (
            <User className="w-4 h-4" />
          ) : isError ? (
            <AlertCircle className="w-4 h-4 text-rose-600" />
          ) : isSystem ? (
            <Info className="w-4 h-4" />
          ) : isRag ? (
            <ShieldCheck className="w-4 h-4" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
        </div>

        {/* Message Container */}
        <div className="min-w-0 flex-1">
          {/* Header and time */}
          <div
            className={`flex flex-wrap items-center gap-1.5 mb-1 text-[11px] text-slate-400 ${isUser ? 'justify-end' : 'justify-start'
              }`}
          >
            <span className="font-semibold text-slate-700">
              {isUser ? 'You' : isError ? 'Error' : isSystem ? 'System Notice' : 'StudentOS Assistant'}
            </span>

            {!isUser && !isError && !isSystem && isGrounded && (
              <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700">
                <ShieldCheck className="h-3 w-3" />
                Based on your PDF
              </span>
            )}

            <span>•</span>
            <span>{message.timestamp}</span>
          </div>

          {/* Attached Document Pill (if present on user message) */}
          {message.attachedDoc && (
            <div className={`mb-1.5 flex ${isUser ? 'justify-end' : 'justify-start'}`}>
              <div className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-md bg-slate-100 border border-slate-200 text-slate-700 text-[11px]">
                <FileText className="w-3.5 h-3.5 text-slate-500" />
                  <span className="font-medium truncate max-w-[240px]">
                  {message.attachedDoc.title || message.attachedDoc.originalFilename}
                </span>
                {message.attachedDoc.course && <span className="text-[10px] text-slate-400">({message.attachedDoc.course})</span>}
              </div>
            </div>
          )}

          {/* Message Text Bubble */}
          <div
            className={`group relative p-3.5 rounded-xl text-xs sm:text-sm leading-relaxed whitespace-pre-wrap break-words ${isUser
              ? 'bg-indigo-600 text-white rounded-tr-xs shadow-xs'
              : isError
                ? 'bg-rose-50 border border-rose-200 text-rose-900 rounded-tl-xs'
                : isSystem
                  ? 'bg-amber-50/70 border border-amber-200 text-amber-900 rounded-tl-xs'
                  : 'bg-white border border-slate-200/90 text-slate-800 rounded-tl-xs shadow-xs'
              }`}
          >
            {message.text}

            {/* Copy Button for Assistant responses */}
            {!isUser && !isError && (
              <button
                onClick={handleCopy}
                className="absolute top-2 right-2 p-1 rounded bg-slate-50/90 hover:bg-slate-100 text-slate-400 hover:text-slate-600 opacity-0 group-hover:opacity-100 transition-opacity border border-slate-200 cursor-pointer"
                title="Copy response"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            )}
          </div>

          {/* Document sources */}
          {!isUser && hasSources && (
            <div className="mt-2 text-xs">
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/90">
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center space-x-1.5 text-slate-700 font-medium">
                    <FileText className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Sources from your PDF ({message.sources.length})</span>
                  </div>
                  {message.retrievedChunks && message.retrievedChunks.length > 0 && (
                    <button
                      onClick={() => setShowSources(!showSources)}
                      className="inline-flex items-center space-x-1 text-[11px] text-indigo-600 hover:text-indigo-800 cursor-pointer"
                    >
                      <span>{showSources ? 'Hide passages' : 'View passages'}</span>
                      {showSources ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                    </button>
                  )}
                </div>

                {/* Source Badges */}
                <div className="flex flex-wrap gap-1.5">
                  {message.sources.map((src, idx) => (
                    <div
                      key={idx}
                      className="inline-flex items-center space-x-1.5 px-2 py-1 rounded bg-white border border-slate-200 text-slate-700 text-[11px] shadow-2xs"
                    >
                      <FileText className="w-3 h-3 text-slate-400 shrink-0" />
                      <span className="font-medium text-slate-800 truncate max-w-[200px]" title={src.sourceFilename || src.documentTitle}>
                        {src.sourceFilename || src.documentTitle}
                      </span>
                      {src.course && (
                        <span className="px-1 py-0.2 rounded bg-slate-100 text-[10px] text-slate-500 font-mono">
                          {src.course}
                        </span>
                      )}
                    </div>
                  ))}
                </div>

                {/* Expandable Excerpts Preview */}
                {showSources && message.retrievedChunks && (
                  <div className="mt-2.5 pt-2 border-t border-slate-200 space-y-2">
                    <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider flex items-center">
                      <Layers className="w-3 h-3 mr-1" />
                      Passages used in this answer
                    </div>
                    {message.retrievedChunks.map((chunk, cIdx) => (
                      <div
                        key={cIdx}
                        className="p-2 rounded bg-white border border-slate-200 text-[11px] text-slate-600 leading-relaxed font-mono whitespace-pre-wrap max-h-40 overflow-y-auto"
                      >
                        <div className="text-[10px] text-slate-400 mb-1 font-sans flex items-center justify-between">
                          <span>
                            Section {chunk.chunkIndex} from <strong>{chunk.sourceFilename}</strong>
                          </span>
                        </div>
                        {chunk.text}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Ungrounded Notice (if RAG executed but no sources matched) */}
          {!isUser && isRag && !hasSources && (
            <div className="mt-1.5 flex items-center space-x-1.5 text-[11px] text-amber-700 bg-amber-50 px-2.5 py-1 rounded border border-amber-200">
              <Info className="w-3.5 h-3.5 shrink-0" />
              <span>I couldn't find a matching passage in this PDF. Try rephrasing or asking about another section.</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default MessageBubble;
