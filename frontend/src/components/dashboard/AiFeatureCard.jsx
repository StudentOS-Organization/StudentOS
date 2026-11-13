import React, { useState } from 'react';
import { Sparkles, ArrowRight, BookOpen, Send, HelpCircle } from 'lucide-react';
import { Button } from '../ui/Button.jsx';
import { MOCK_SUGGESTED_QUESTIONS } from '../../data/mockData.js';

export function AiFeatureCard({ onLaunchPrompt, onOpenChat }) {
  const [inputVal, setInputVal] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!inputVal.trim()) return;
    onLaunchPrompt(inputVal.trim());
  };

  const handlePromptClick = (question) => {
    onLaunchPrompt(question);
  };

  return (
    <div className="bg-white rounded-xl border border-indigo-100 shadow-xs p-5 sm:p-6 relative overflow-hidden">
      {/* Subtle top indicator bar */}
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-indigo-500 to-indigo-600" />

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
        <div>
          <div className="flex items-center space-x-2">
            <div className="w-7 h-7 rounded-lg bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <h3 className="text-base font-semibold text-slate-900 tracking-tight">
              AI Academic Assistant
            </h3>
            <span className="text-[10px] uppercase font-semibold tracking-wider px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100">
              Primary Tool
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Query coursework, analyze lecture slides, synthesize research papers, or prepare for exams.
          </p>
        </div>

        <Button
          variant="ghost"
          size="sm"
          onClick={() => onOpenChat()}
          icon={ArrowRight}
          iconPosition="right"
          className="self-start md:self-auto text-xs text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50"
        >
          Open Dedicated Chat
        </Button>
      </div>

      {/* Primary Query Input Bar */}
      <form onSubmit={handleSubmit} className="mb-4">
        <div className="relative flex items-center">
          <input
            type="text"
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            placeholder="Ask a question about your courses, research topics, or uploaded documents..."
            className="w-full pl-4 pr-24 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:bg-white transition-all shadow-xs"
          />
          <div className="absolute right-2 flex items-center space-x-1">
            <Button
              type="submit"
              size="sm"
              disabled={!inputVal.trim()}
              icon={Send}
              className="rounded-lg text-xs"
            >
              Ask
            </Button>
          </div>
        </div>
      </form>

      {/* Suggested Academic Inquiries */}
      <div>
        <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider mb-2 flex items-center">
          <HelpCircle className="w-3 h-3 mr-1" />
          Suggested Academic Inquiries
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {MOCK_SUGGESTED_QUESTIONS.map((q) => (
            <button
              key={q.id}
              onClick={() => handlePromptClick(q.question)}
              className="text-left p-2.5 rounded-lg border border-slate-100 bg-slate-50/70 hover:bg-indigo-50/40 hover:border-indigo-200 transition-all text-xs text-slate-700 flex items-start space-x-2 group cursor-pointer"
            >
              <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-white text-slate-500 border border-slate-200 shrink-0 group-hover:border-indigo-200 group-hover:text-indigo-600">
                {q.category}
              </span>
              <span className="line-clamp-1 group-hover:text-slate-900">{q.question}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

