import React, { useState } from 'react';
import {
  Wrench,
  Sparkles,
  FileText,
  BookmarkCheck,
  CalendarClock,
  Layers,
  ListTree,
  Sigma,
  ArrowRight,
} from 'lucide-react';
import { Button } from '../components/ui/Button.jsx';
import { MOCK_UTILITIES } from '../data/mockData.js';

export function UtilitiesPage({ onLaunchUtility }) {
  const [activeCategory, setActiveCategory] = useState('ALL');

  const categories = ['ALL', 'Comprehension', 'Writing', 'Planning', 'Problem Solving'];

  const filtered = MOCK_UTILITIES.filter(
    (u) => activeCategory === 'ALL' || u.category === activeCategory
  );

  const getIcon = (iconName) => {
    switch (iconName) {
      case 'FileText':
        return <FileText className="w-5 h-5 text-indigo-600" />;
      case 'BookmarkCheck':
        return <BookmarkCheck className="w-5 h-5 text-emerald-600" />;
      case 'CalendarClock':
        return <CalendarClock className="w-5 h-5 text-amber-600" />;
      case 'Sigma':
        return <Sigma className="w-5 h-5 text-sky-600" />;
      case 'ListTree':
        return <ListTree className="w-5 h-5 text-purple-600" />;
      case 'Layers':
        return <Layers className="w-5 h-5 text-rose-600" />;
      default:
        return <Wrench className="w-5 h-5 text-indigo-600" />;
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Top Header */}
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
          Academic Utilities
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Specialized study and composition utilities tailored for undergraduate & graduate curricula.
        </p>
      </div>

      {/* Category Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
              activeCategory === cat
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Utilities Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.map((util) => (
          <div
            key={util.id}
            className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-xs hover:border-indigo-200 transition-all flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center">
                  {getIcon(util.iconName)}
                </div>
                <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                  {util.category}
                </span>
              </div>

              <h3 className="text-sm font-semibold text-slate-900 mb-1.5">
                {util.title}
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                {util.description}
              </p>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
              <span className="text-[11px] text-slate-400 font-medium">Ready</span>
              <Button
                size="xs"
                variant="primary"
                icon={ArrowRight}
                iconPosition="right"
                onClick={() => onLaunchUtility(util)}
              >
                Launch in AI
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

