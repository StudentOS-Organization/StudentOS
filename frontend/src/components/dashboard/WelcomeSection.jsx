import React from 'react';
import { Sparkles, Calendar, BookOpen, Clock, AlertTriangle } from 'lucide-react';
import { MOCK_STUDENT_PROFILE } from '../../data/mockData.js';

export function WelcomeSection({ onOpenChat }) {
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  };

  const { stats } = MOCK_STUDENT_PROFILE;

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 p-5 sm:p-6 shadow-xs">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 mb-1.5">
            <span className="inline-flex items-center text-xs font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
              <Calendar className="w-3 h-3 mr-1 text-slate-500" />
              {MOCK_STUDENT_PROFILE.semester} • {MOCK_STUDENT_PROFILE.termWeek}
            </span>
            <span className="text-xs text-slate-400">•</span>
            <span className="text-xs text-slate-500 font-medium">
              {MOCK_STUDENT_PROFILE.major}
            </span>
          </div>

          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            {getGreeting()}, {MOCK_STUDENT_PROFILE.name}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-xl">
            Here is your daily academic overview. Your AI Assistant and course documents are synced and ready.
          </p>
        </div>

        {/* Quick Academic Metric Pills */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 md:gap-2">
          <div className="bg-slate-50 border border-slate-100 rounded-lg p-3 text-left">
            <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">Courses</div>
            <div className="text-lg font-bold text-slate-900 mt-0.5">{stats.activeCourses}</div>
            <div className="text-[10px] text-slate-400">Enrolled</div>
          </div>

          <div className="bg-slate-50 border border-slate-100 rounded-lg p-3 text-left">
            <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">Docs</div>
            <div className="text-lg font-bold text-slate-900 mt-0.5">{stats.savedDocuments}</div>
            <div className="text-[10px] text-slate-400">In Library</div>
          </div>

          <div className="bg-slate-50 border border-slate-100 rounded-lg p-3 text-left">
            <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">Study Time</div>
            <div className="text-lg font-bold text-slate-900 mt-0.5">{stats.studyHoursThisWeek}h</div>
            <div className="text-[10px] text-slate-400">This Week</div>
          </div>

          <div className="bg-slate-50 border border-slate-100 rounded-lg p-3 text-left">
            <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">Deadlines</div>
            <div className="text-lg font-bold text-amber-600 mt-0.5">{stats.pendingDeadlines}</div>
            <div className="text-[10px] text-slate-400">Next 7 days</div>
          </div>
        </div>
      </div>
    </div>
  );
}

