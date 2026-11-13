import React, { useState } from 'react';
import {
  Sparkles,
  Send,
  Upload,
  Search,
  ArrowRight,
  FileText,
  HelpCircle,
  FileQuestion,
} from 'lucide-react';
import { Button } from '../components/ui/Button.jsx';

export function DashboardPage({
  onLaunchPrompt,
  onOpenChat,
  onOpenUploadModal,
}) {
  const [queryInput, setQueryInput] = useState('');

  const suggestedQuestions = [
    'Summarize my uploaded college notice.',
    'What are the important deadlines?',
    'Explain this topic in simple words.',
    'Find information from my documents.',
  ];

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const trimmed = queryInput.trim();
    if (!trimmed) return;
    onLaunchPrompt(trimmed);
  };

  return (
    <div className="p-4 sm:p-6 lg:p-10 max-w-5xl mx-auto space-y-8">
      {/* A. Welcome Section */}
      <div className="text-left space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
          Your college life, simplified.
        </h1>
        <p className="text-sm sm:text-base text-slate-500 max-w-2xl leading-relaxed">
          Ask questions, understand college notices, and find information from your documents.
        </p>
      </div>

      {/* B. Main AI Assistant Section (Largest and most prominent) */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 sm:p-8 space-y-6">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shadow-2xs">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
              How can I help you today?
            </h2>
            <p className="text-xs sm:text-sm text-slate-400">
              Powered by local Ollama AI • Answers grounded in your documents
            </p>
          </div>
        </div>

        {/* Clean Message Input & Send Button */}
        <form onSubmit={handleSearchSubmit} className="relative">
          <div className="relative flex items-center">
            <input
              type="text"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Ask anything about your college, studies or documents..."
              className="w-full pl-4 pr-24 py-3.5 sm:py-4 bg-slate-50/70 border border-slate-200 rounded-xl text-sm sm:text-base text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:bg-white transition-all shadow-xs"
            />
            <div className="absolute right-2.5">
              <Button
                type="submit"
                size="sm"
                variant="primary"
                disabled={!queryInput.trim()}
                icon={Send}
                className="rounded-lg text-xs sm:text-sm px-3.5 py-2 font-medium"
              >
                Send
              </Button>
            </div>
          </div>
        </form>

        {/* Suggested Questions Grid */}
        <div className="space-y-3 pt-2">
          <div className="flex items-center space-x-1.5 text-xs font-semibold text-slate-400 uppercase tracking-wider">
            <HelpCircle className="w-3.5 h-3.5 text-slate-400" />
            <span>Suggested Questions</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {suggestedQuestions.map((question, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onLaunchPrompt(question)}
                className="p-3.5 rounded-xl border border-slate-200/80 bg-slate-50/40 hover:bg-indigo-50/50 hover:border-indigo-200 transition-all text-left flex items-center justify-between group cursor-pointer"
              >
                <span className="text-xs sm:text-sm font-medium text-slate-700 group-hover:text-indigo-700 transition-colors">
                  {question}
                </span>
                <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-indigo-600 transition-colors shrink-0 ml-2" />
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* C. Quick Actions (Only 2 Simple Action Cards) */}
      <div className="space-y-3">
        <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
          Quick Actions
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Action 1: Upload Document */}
          <div
            onClick={onOpenUploadModal}
            className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-xs hover:border-indigo-300 hover:shadow-sm transition-all cursor-pointer group flex flex-col justify-between"
          >
            <div>
              <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center mb-3 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                <Upload className="w-5 h-5" />
              </div>
              <h4 className="text-base font-semibold text-slate-900 group-hover:text-indigo-600 transition-colors">
                Upload Document
              </h4>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Add college circulars, exam notices, or course materials in PDF format.
              </p>
            </div>
            <div className="mt-4 flex items-center text-xs font-medium text-indigo-600 group-hover:text-indigo-700">
              <span>Upload PDF now</span>
              <ArrowRight className="w-3.5 h-3.5 ml-1 transition-transform group-hover:translate-x-1" />
            </div>
          </div>

          {/* Action 2: Find Information */}
          <div
            onClick={() => onLaunchPrompt('Find information from my documents.')}
            className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-xs hover:border-indigo-300 hover:shadow-sm transition-all cursor-pointer group flex flex-col justify-between"
          >
            <div>
              <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 border border-purple-100 flex items-center justify-center mb-3 group-hover:bg-purple-600 group-hover:text-white transition-colors">
                <Search className="w-5 h-5" />
              </div>
              <h4 className="text-base font-semibold text-slate-900 group-hover:text-purple-600 transition-colors">
                Find Information
              </h4>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Search for deadlines, exam rules, and course facts grounded in your files.
              </p>
            </div>
            <div className="mt-4 flex items-center text-xs font-medium text-purple-600 group-hover:text-purple-700">
              <span>Search documents with AI</span>
              <ArrowRight className="w-3.5 h-3.5 ml-1 transition-transform group-hover:translate-x-1" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default DashboardPage;
