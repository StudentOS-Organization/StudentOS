import React from 'react';
import { Sparkles, ArrowRight } from 'lucide-react';

export function EmptyChatState({ onSelectQuestion }) {
  const suggestedQuestions = [
    'Explain a difficult topic step by step',
    'Help me plan a focused study session',
    'Break an assignment into smaller steps',
    'Make a quick revision plan for an exam',
  ];

  return (
    <div className="max-w-xl mx-auto py-12 px-4 text-center">
      {/* Icon badge */}
      <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-600 mb-4 shadow-2xs">
        <Sparkles className="w-6 h-6" />
      </div>

      <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
        How can I help?
      </h2>
      <p className="text-xs sm:text-sm text-slate-500 mt-1.5 max-w-md mx-auto leading-relaxed">
        Ask a question or attach one of your PDFs to get an answer based on its contents.
      </p>

      {/* Suggested Questions Grid */}
      <div className="mt-8 text-left">
        <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2.5">
          Suggested Questions
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {suggestedQuestions.map((question, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => onSelectQuestion(question)}
              className="p-3.5 rounded-xl border border-slate-200/80 bg-white hover:border-indigo-300 hover:shadow-xs transition-all text-left flex items-center justify-between group cursor-pointer"
            >
              <p className="text-xs sm:text-sm font-medium text-slate-700 group-hover:text-indigo-600 transition-colors">
                {question}
              </p>
              <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-indigo-600 transition-colors shrink-0 ml-2" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default EmptyChatState;
