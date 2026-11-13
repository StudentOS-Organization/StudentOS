import React, { useState, useRef, useEffect } from 'react';
import {
  Sparkles,
  Send,
  Paperclip,
  RotateCcw,
  X,
  FileText,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '../ui/Button.jsx';
import { MessageBubble } from './MessageBubble.jsx';
import { EmptyChatState } from './EmptyChatState.jsx';
import { DocumentAttachmentModal } from './DocumentAttachmentModal.jsx';
import { sendChatMessage } from '../../services/api.js';

export function ChatPage({ initialPrompt = '', initialDoc = null, onClearInitialPrompt }) {
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [attachedDoc, setAttachedDoc] = useState(initialDoc);
  const [isLoading, setIsLoading] = useState(false);
  const [conversationId, setConversationId] = useState(null);
  const [isAttachModalOpen, setIsAttachModalOpen] = useState(false);
  const [errorBanner, setErrorBanner] = useState(null);

  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);

  // Auto-scroll when new messages arrive or loading state changes
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  // Handle incoming prompt forwarded from Dashboard
  useEffect(() => {
    if (initialPrompt) {
      setInputText(initialPrompt);
      if (onClearInitialPrompt) onClearInitialPrompt();
      textareaRef.current?.focus();
    }
  }, [initialPrompt]);

  // Handle incoming attached doc forwarded from Dashboard
  useEffect(() => {
    if (initialDoc) {
      setAttachedDoc(initialDoc);
    }
  }, [initialDoc]);

  const handleSendMessage = async (textToSend = inputText) => {
    const trimmed = textToSend.trim();
    if (!trimmed || isLoading) return;

    setErrorBanner(null);
    const timeString = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const currentDoc = attachedDoc;

    // 1. Add User Message to History immediately
    const userMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: trimmed,
      timestamp: timeString,
      attachedDoc: currentDoc ? { ...currentDoc } : null,
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputText('');
    setAttachedDoc(null);
    setIsLoading(true);

    try {
      // Use document grounding only when a document is attached. General questions
      // should skip the embedding search and use the faster conversational path.
      const result = await sendChatMessage({
        message: trimmed,
        conversationId: conversationId || undefined,
        documentId: currentDoc?.id || undefined,
        useRag: Boolean(currentDoc),
      });

      if (result.conversationId) {
        setConversationId(result.conversationId);
      }

      // 3. Append real assistant response with grounded citations and sources
      if (result.message) {
        setMessages((prev) => [
          ...prev,
          {
            id: result.message.id || `ai-${Date.now()}`,
            sender: 'assistant',
            text: result.message.text,
            timestamp:
              result.message.timestamp ||
              new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            model: result.message.model || 'qwen3:4b',
            embeddingModel: result.message.embeddingModel,
            isGrounded: Boolean(result.message.isGrounded),
            sources: result.message.sources || [],
            retrievedChunks: result.message.retrievedChunks || [],
            mode: result.message.mode || 'rag',
          },
        ]);
      }
    } catch (err) {
      const errorMessage = err.message || 'Unable to connect to AI service via Express backend.';
      setErrorBanner(errorMessage);

      // Append structured error message into message flow
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          sender: 'system',
          isError: true,
          text: `Inquiry failed: ${errorMessage}\n\nPlease ensure the backend is running on port 5000 and Ollama is active with "qwen3:4b" and "nomic-embed-text".`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleClearConversation = () => {
    setMessages([]);
    setInputText('');
    setAttachedDoc(null);
    setConversationId(null);
    setErrorBanner(null);
    setIsLoading(false);
  };

  const handleSelectSuggestedQuestion = (question) => {
    handleSendMessage(question);
  };

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] bg-slate-50">
      {/* Top Header of Chat */}
      <div className="bg-white border-b border-slate-200/80 px-4 sm:px-6 py-3 flex items-center justify-between shrink-0">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shadow-2xs">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">StudentOS Assistant</h2>
            <p className="text-[11px] text-slate-400">
              Ollama (qwen3:4b) • Grounded in your uploaded documents
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center space-x-2">
          {messages.length > 0 && (
            <Button
              size="sm"
              variant="outline"
              icon={RotateCcw}
              onClick={handleClearConversation}
              className="text-xs text-slate-600 hover:text-slate-900"
            >
              Clear Conversation
            </Button>
          )}
        </div>
      </div>

      {/* Global Error Banner */}
      {errorBanner && (
        <div className="bg-rose-50 border-b border-rose-200 px-4 py-2 flex items-center justify-between text-xs text-rose-800">
          <div className="flex items-center space-x-2 min-w-0">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="truncate">{errorBanner}</span>
          </div>
          <button
            onClick={() => setErrorBanner(null)}
            className="text-rose-600 hover:text-rose-900 p-1 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Messages Scroll Area */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
        {messages.length === 0 ? (
          <EmptyChatState onSelectQuestion={handleSelectSuggestedQuestion} />
        ) : (
          <div className="max-w-3xl mx-auto space-y-4">
            {messages.map((msg) => (
              <MessageBubble key={msg.id} message={msg} />
            ))}

            {/* Loading Indicator */}
            {isLoading && (
              <div className="flex items-start space-x-2.5 mb-4">
                <div className="w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div className="bg-white border border-slate-200/90 rounded-xl rounded-tl-xs p-3.5 shadow-xs flex items-center space-x-2">
                  <div className="flex space-x-1">
                    <span className="w-2 h-2 rounded-full bg-indigo-500 animate-bounce [animation-delay:-0.3s]" />
                    <span className="w-2 h-2 rounded-full bg-indigo-500 animate-bounce [animation-delay:-0.15s]" />
                    <span className="w-2 h-2 rounded-full bg-indigo-500 animate-bounce" />
                  </div>
                  <span className="text-xs text-slate-600 font-medium ml-2">
                    Preparing your answer...
                  </span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Bottom Composer Area */}
      <div className="bg-white border-t border-slate-200/80 p-3 sm:p-4 shrink-0">
        <div className="max-w-3xl mx-auto">
          {/* Active Document Attachment Chip */}
          {attachedDoc && (
            <div className="mb-2 flex items-center">
              <div className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-md bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs shadow-2xs">
                <Paperclip className="w-3.5 h-3.5 text-indigo-600" />
                <span className="font-medium truncate max-w-[280px]">
                  Attached: {attachedDoc.title || attachedDoc.originalFilename}
                </span>
                <button
                  onClick={() => setAttachedDoc(null)}
                  className="p-0.5 ml-1 text-indigo-500 hover:text-indigo-800 rounded hover:bg-indigo-100/60 cursor-pointer"
                  title="Remove attachment"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Text Area Input */}
          <div className="relative border border-slate-200 rounded-xl bg-slate-50/50 focus-within:bg-white focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/20 transition-all shadow-xs">
            <textarea
              ref={textareaRef}
              rows={2}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isLoading}
              placeholder={
                isLoading
                  ? 'Generating response...'
                  : 'Ask anything about your college, studies or documents... (Enter to send, Shift+Enter for newline)'
              }
              className="w-full px-4 pt-3 pb-11 bg-transparent text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:outline-none resize-none leading-relaxed disabled:opacity-60"
            />

            {/* Bottom Toolbar inside the box */}
            <div className="absolute left-2.5 bottom-2 right-2.5 flex items-center justify-between">
              {/* Optional PDF Attachment Button */}
              <div className="flex items-center space-x-1">
                <button
                  type="button"
                  onClick={() => setIsAttachModalOpen(true)}
                  disabled={isLoading}
                  className={`inline-flex items-center px-2 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                    attachedDoc
                      ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                      : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/60'
                  }`}
                  title="Attach document from library"
                >
                  <Paperclip className="w-3.5 h-3.5 mr-1" />
                  <span>{attachedDoc ? 'Attached' : 'Attach PDF'}</span>
                </button>
              </div>

              {/* Send Button */}
              <div className="flex items-center space-x-2">
                <Button
                  size="sm"
                  variant="primary"
                  icon={Send}
                  onClick={() => handleSendMessage()}
                  disabled={!inputText.trim() || isLoading}
                  loading={isLoading}
                  className="rounded-lg text-xs"
                >
                  Send
                </Button>
              </div>
            </div>
          </div>

        </div>
      </div>

      {/* Document Attachment Picker Modal */}
      <DocumentAttachmentModal
        isOpen={isAttachModalOpen}
        onClose={() => setIsAttachModalOpen(false)}
        onSelectDocument={(doc) => setAttachedDoc(doc)}
        selectedDocId={attachedDoc?.id}
      />
    </div>
  );
}

export default ChatPage;
