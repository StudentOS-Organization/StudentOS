import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Send,
  Building2,
  FileText,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  BookOpen,
} from 'lucide-react';
import { Button } from '../ui/Button.jsx';
import { fetchStudentDashboard } from '../../services/api.js';

export function StudentOverview({ onLaunchPrompt, onOpenResources }) {
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [queryInput, setQueryInput] = useState('');

  useEffect(() => {
    let isMounted = true;
    fetchStudentDashboard()
      .then((res) => {
        if (isMounted) {
          setDashboardData(res?.data || null);
        }
      })
      .catch((err) => {
        console.warn('Could not load student dashboard:', err);
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const prompt = queryInput.trim();
    if (!prompt) return;
    onLaunchPrompt(prompt);
  };

  return (
    <div className="space-y-6">
      {/* Student Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-700 via-indigo-700 to-violet-800 px-6 py-8 text-white shadow-lg shadow-indigo-900/10 sm:px-9 sm:py-10">
        <div className="relative max-w-3xl">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-indigo-100">
            <Sparkles className="h-3.5 w-3.5" />
            Verified Student Portal
          </div>
          <h2 className="max-w-2xl text-2xl font-semibold tracking-tight sm:text-3xl">
            Welcome back{dashboardData?.student?.name ? `, ${dashboardData.student.name.split(' ')[0]}` : ''}!
          </h2>
          <p className="mt-2 max-w-xl text-xs sm:text-sm leading-relaxed text-indigo-100">
            Ask any question about scholarships, exam schedules, transport, or syllabus, grounded in verified college circulars.
          </p>

          <form onSubmit={handleSearchSubmit} className="mt-6 rounded-2xl bg-white p-1.5 shadow-xl sm:flex sm:items-center">
            <input
              type="text"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Ask your assistant about scholarships, exams, or bus routes..."
              className="w-full rounded-xl bg-transparent px-4 py-2.5 text-xs sm:text-sm text-slate-900 outline-none placeholder:text-slate-400"
            />
            <Button
              type="submit"
              size="sm"
              disabled={!queryInput.trim()}
              icon={Send}
              className="mt-1.5 w-full justify-center rounded-xl sm:mt-0 sm:w-auto"
            >
              Ask AI
            </Button>
          </form>
        </div>
      </section>

      {/* Quick College Services & Prompts */}
      <div className="space-y-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Recommended College Inquiries</h3>
          <p className="text-xs text-slate-500">Instant answers grounded in institutional documents.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {(dashboardData?.quickServices || []).map((service) => (
            <button
              key={service.name}
              type="button"
              onClick={() => onLaunchPrompt(service.query)}
              className="p-4 rounded-2xl bg-white border border-slate-200 text-left transition-all hover:border-indigo-300 hover:shadow-xs group cursor-pointer flex flex-col justify-between"
            >
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-indigo-700 bg-indigo-50 border border-indigo-200/80 px-2 py-0.5 rounded-full inline-block mb-2">
                  {service.name}
                </span>
                <p className="text-xs font-medium text-slate-700 group-hover:text-indigo-700 leading-snug">
                  {service.query}
                </p>
              </div>
              <div className="mt-3 flex items-center justify-end text-[11px] font-semibold text-slate-400 group-hover:text-indigo-600 transition-colors">
                <span>Ask</span>
                <ArrowRight className="w-3.5 h-3.5 ml-1 transition-transform group-hover:translate-x-1" />
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Active College Departments */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Campus Departments</h3>
            <p className="text-xs text-slate-500">Official college bodies publishing circulars on StudentOS.</p>
          </div>
          <button
            onClick={onOpenResources}
            className="text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
          >
            View all documents
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {(dashboardData?.departments || []).map((dept) => (
            <div
              key={dept._id}
              className="p-3.5 rounded-xl bg-white border border-slate-200 shadow-2xs text-center space-y-1 hover:border-indigo-200 transition-colors"
            >
              <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center font-bold text-xs mx-auto">
                {dept.code?.slice(0, 3)}
              </div>
              <h4 className="text-xs font-semibold text-slate-800 truncate">{dept.name}</h4>
              <span className="font-mono text-[10px] text-slate-400 block">{dept.code}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Student Circulars */}
      {dashboardData?.recentNotices?.length > 0 && (
        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-indigo-600" />
              <h3 className="text-sm font-semibold text-slate-900">Recent Official Circulars</h3>
            </div>
            <button
              onClick={onOpenResources}
              className="text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
            >
              Browse all
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {dashboardData.recentNotices.map((notice) => (
              <div key={notice._id} className="py-2.5 flex items-center justify-between text-xs">
                <div>
                  <h4 className="font-medium text-slate-900 hover:text-indigo-600 cursor-pointer" onClick={() => onLaunchPrompt(`Explain the notice: "${notice.title}"`)}>
                    {notice.title}
                  </h4>
                  <div className="flex items-center gap-2 mt-0.5 text-[10px] text-slate-400">
                    <span className="font-semibold text-indigo-700">{notice.department?.name || 'College'}</span>
                    <span>•</span>
                    <span>{notice.category}</span>
                    <span>•</span>
                    <span>{new Date(notice.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>
                <button
                  onClick={() => onLaunchPrompt(`Summarize key requirements and deadlines from "${notice.title}".`)}
                  className="px-2.5 py-1 text-[11px] font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors cursor-pointer"
                >
                  Ask AI
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default StudentOverview;
