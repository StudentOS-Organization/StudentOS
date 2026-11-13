import React from 'react';
import {
  FileText,
  BookmarkCheck,
  CalendarClock,
  Layers,
  ArrowRight,
  ListTree,
  Sigma,
} from 'lucide-react';
import { Card } from '../ui/Card.jsx';
import { Badge } from '../ui/Badge.jsx';
import { MOCK_UTILITIES } from '../../data/mockData.js';

export function QuickAccessGrid({ onLaunchUtility }) {
  const getIcon = (iconName) => {
    switch (iconName) {
      case 'FileText':
        return <FileText className="w-4 h-4 text-indigo-600" />;
      case 'BookmarkCheck':
        return <BookmarkCheck className="w-4 h-4 text-emerald-600" />;
      case 'CalendarClock':
        return <CalendarClock className="w-4 h-4 text-amber-600" />;
      case 'Sigma':
        return <Sigma className="w-4 h-4 text-sky-600" />;
      case 'ListTree':
        return <ListTree className="w-4 h-4 text-purple-600" />;
      case 'Layers':
        return <Layers className="w-4 h-4 text-rose-600" />;
      default:
        return <FileText className="w-4 h-4 text-indigo-600" />;
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 tracking-tight">
            Academic Utilities
          </h3>
          <p className="text-xs text-slate-500">
            Specialized productivity modules tailored for STEM and humanities coursework
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {MOCK_UTILITIES.map((util) => (
          <div
            key={util.id}
            onClick={() => onLaunchUtility(util)}
            className="group bg-white rounded-xl border border-slate-200/80 p-4 hover:border-indigo-200 hover:shadow-xs transition-all duration-150 cursor-pointer flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <div className="w-8 h-8 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-center group-hover:bg-indigo-50/60 group-hover:border-indigo-100 transition-colors">
                  {getIcon(util.iconName)}
                </div>

                <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                  {util.category}
                </span>
              </div>

              <h4 className="text-xs font-semibold text-slate-900 group-hover:text-indigo-600 transition-colors">
                {util.title}
              </h4>
              <p className="text-[11px] text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                {util.description}
              </p>
            </div>

            <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400 group-hover:text-indigo-600 font-medium">
              <span>Launch Module</span>
              <ArrowRight className="w-3.5 h-3.5 transform group-hover:translate-x-0.5 transition-transform" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

