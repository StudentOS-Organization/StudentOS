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
  const isRag = Boolean(message.mode === 'rag' || message.isGrounded || (message.sources && message.sources.length > 0));
  const hasSources = message.sources && message.sources.length > 0;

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
                : isRag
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
          {/* Header (Sender, Badges & Time) */}
          <div
            className={`flex flex-wrap items-center gap-1.5 mb-1 text-[11px] text-slate-400 ${isUser ? 'justify-end' : 'justify-start'
              }`}
          >
            <span className="font-semibold text-slate-700">
              {isUser ? 'You' : isError ? 'Error' : isSystem ? 'System Notice' : 'StudentOS Assistant'}
            </span>

            {/* Mode & Model Badges for Assistant */}
            {!isUser && !isError && !isSystem && (
              <>
                {isRag ? (
                  <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium">
                    <ShieldCheck className="w-3 h-3 mr-1" />
                    RAG Grounded
                  </span>
                ) : (
                  <span className="px-1.5 py-0.2 rounded text-[10px] bg-slate-100 text-slate-600 border border-slate-200 font-medium">
                    Direct AI
                  </span>
                )}

                {message.model && (
                  <span className="px-1.5 py-0.2 rounded text-[10px] bg-slate-100 text-slate-600 border border-slate-200 font-mono">
                    {message.model}
                  </span>
                )}

                {message.embeddingModel && isRag && (
                  <span className="hidden sm:inline-block px-1.5 py-0.2 rounded text-[10px] bg-indigo-50 text-indigo-700 border border-indigo-200 font-mono">
                    emb: {message.embeddingModel}
                  </span>
                )}
              </>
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
                  {message.attachedDoc.title}
                </span>
                <span className="text-[10px] text-slate-400">({message.attachedDoc.course})</span>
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

          {/* Source Document Citations Section (RAG Requirement) */}
          {!isUser && hasSources && (
            <div className="mt-2 text-xs">
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/90">
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center space-x-1.5 text-slate-700 font-medium">
                    <FileText className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Verified Academic Sources ({message.sources.length})</span>
                  </div>
                  {message.retrievedChunks && message.retrievedChunks.length > 0 && (
                    <button
                      onClick={() => setShowSources(!showSources)}
                      className="inline-flex items-center space-x-1 text-[11px] text-indigo-600 hover:text-indigo-800 cursor-pointer"
                    >
                      <span>{showSources ? 'Hide Excerpts' : 'View Excerpts'}</span>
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
                      {src.similarity && (
                        <span className="text-[10px] text-emerald-600 font-semibold">
                          {(src.similarity * 100).toFixed(0)}% match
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
                      Retrieved Context Chunks (Passed to LLM)
                    </div>
                    {message.retrievedChunks.map((chunk, cIdx) => (
                      <div
                        key={cIdx}
                        className="p-2 rounded bg-white border border-slate-200 text-[11px] text-slate-600 leading-relaxed font-mono whitespace-pre-wrap max-h-40 overflow-y-auto"
                      >
                        <div className="text-[10px] text-slate-400 mb-1 font-sans flex items-center justify-between">
                          <span>
                            Chunk #{chunk.chunkIndex} from <strong>{chunk.sourceFilename}</strong>
                          </span>
                          <span className="text-emerald-600 font-medium">
                            {(chunk.similarity * 100).toFixed(1)}% similarity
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
              <span>No document matches above threshold in local library. No facts hallucinated.</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default MessageBubble;
