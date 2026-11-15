import React, { useState } from 'react';
import {
  Sparkles,
  Send,
  Upload,
  ArrowRight,
  BookOpen,
} from 'lucide-react';
import { Button } from '../components/ui/Button.jsx';

const suggestedQuestions = [
  'Help me plan a focused study session',
  'Explain a difficult concept in simple terms',
  'How should I prepare for an upcoming exam?',
  'Break a big assignment into smaller steps',
];

export function DashboardPage({
  onLaunchPrompt,
  onOpenUploadModal,
  onOpenDocuments,
}) {
  const [queryInput, setQueryInput] = useState('');

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    const prompt = queryInput.trim();
    if (!prompt) return;
    onLaunchPrompt(prompt);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-7 p-4 sm:p-7 lg:p-9">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-700 via-indigo-700 to-violet-800 px-6 py-8 text-white shadow-lg shadow-indigo-900/10 sm:px-9 sm:py-10">
        <div aria-hidden="true" className="pointer-events-none absolute -right-14 -top-24 h-72 w-72 rounded-full border border-white/10" />
        <div aria-hidden="true" className="pointer-events-none absolute -right-2 -top-12 h-48 w-48 rounded-full border border-white/10" />
        <div className="relative max-w-3xl">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-indigo-100">
            <Sparkles className="h-3.5 w-3.5" />
            Your study space
          </div>
          <h2 className="max-w-2xl text-2xl font-semibold tracking-tight sm:text-3xl lg:text-4xl">
            Focus on your studies, not the busywork.
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-indigo-100 sm:text-base">
            Ask a question, work through a tough topic, or attach a PDF for answers based on your course materials.
          </p>

          <form onSubmit={handleSearchSubmit} className="mt-6 rounded-2xl bg-white p-1.5 shadow-xl shadow-indigo-950/15 sm:flex sm:items-center">
            <label className="sr-only" htmlFor="dashboard-question">Ask your assistant</label>
            <input
              id="dashboard-question"
              type="text"
              value={queryInput}
              onChange={(event) => setQueryInput(event.target.value)}
              placeholder="What are you working on today?"
              className="w-full rounded-xl bg-transparent px-4 py-3 text-sm text-slate-900 outline-none placeholder:text-slate-400 sm:py-3.5"
            />
            <Button
              type="submit"
              size="md"
              disabled={!queryInput.trim()}
              icon={Send}
              className="mt-1.5 w-full justify-center rounded-xl sm:mt-0 sm:w-auto"
            >
              Ask assistant
            </Button>
          </form>
          <p className="mt-2.5 text-[11px] text-indigo-200">For answers based on a PDF, attach it in chat.</p>
        </div>
      </section>

      <section aria-labelledby="suggestions-heading" className="space-y-3">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h3 id="suggestions-heading" className="text-sm font-semibold text-slate-900">A place to start</h3>
            <p className="mt-0.5 text-xs text-slate-500">Pick a prompt or ask your own question.</p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {suggestedQuestions.map((question) => (
            <button
              key={question}
              type="button"
              onClick={() => onLaunchPrompt(question)}
              className="group flex min-h-14 items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-left transition-all hover:border-indigo-200 hover:bg-indigo-50/40 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <span className="text-sm font-medium text-slate-700 group-hover:text-indigo-700">{question}</span>
              <ArrowRight className="h-4 w-4 shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-indigo-600" />
            </button>
          ))}
        </div>
      </section>

      <section aria-label="Quick actions" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={onOpenUploadModal}
          className="group flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-left transition-all hover:border-indigo-200 hover:shadow-sm sm:p-5"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 transition-colors group-hover:bg-indigo-600 group-hover:text-white">
            <Upload className="h-5 w-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-slate-900">Add a course PDF</span>
            <span className="mt-0.5 block text-xs leading-relaxed text-slate-500">Keep notices and study materials in one place.</span>
          </span>
          <ArrowRight className="h-4 w-4 shrink-0 text-slate-300 group-hover:text-indigo-600" />
        </button>

        <button
          type="button"
          onClick={onOpenDocuments}
          className="group flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-left transition-all hover:border-indigo-200 hover:shadow-sm sm:p-5"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 transition-colors group-hover:bg-emerald-600 group-hover:text-white">
            <BookOpen className="h-5 w-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-slate-900">Browse your documents</span>
            <span className="mt-0.5 block text-xs leading-relaxed text-slate-500">Open, review, or ask a question about a PDF.</span>
          </span>
          <ArrowRight className="h-4 w-4 shrink-0 text-slate-300 group-hover:text-emerald-700" />
        </button>
      </section>
    </div>
  );
}

export default DashboardPage;
