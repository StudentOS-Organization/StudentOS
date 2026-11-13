import React from 'react';
import { Clock, Sparkles, FileText, CheckCircle2, Upload, ArrowUpRight } from 'lucide-react';
import { Card, CardHeader, CardContent } from '../ui/Card.jsx';
import { MOCK_ACTIVITIES } from '../../data/mockData.js';

export function RecentActivity({ onOpenChat }) {
  const getActivityIcon = (type) => {
    switch (type) {
      case 'analysis':
        return <Sparkles className="w-3.5 h-3.5 text-indigo-600" />;
      case 'summary':
        return <FileText className="w-3.5 h-3.5 text-sky-600" />;
      case 'practice':
        return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />;
      case 'upload':
        return <Upload className="w-3.5 h-3.5 text-slate-600" />;
      default:
        return <Clock className="w-3.5 h-3.5 text-slate-400" />;
    }
  };

  return (
    <Card>
      <CardHeader
        title="Recent Activity"
        subtitle="Chronological log of academic sessions & document processing"
      />
      <CardContent className="p-0">
        <div className="divide-y divide-slate-100">
          {MOCK_ACTIVITIES.map((act) => (
            <div
              key={act.id}
              className="p-4 hover:bg-slate-50/60 transition-colors flex items-start justify-between gap-3 text-xs"
            >
              <div className="flex items-start space-x-3">
                <div className="p-1.5 rounded-md bg-slate-100 border border-slate-200 mt-0.5 shrink-0">
                  {getActivityIcon(act.type)}
                </div>

                <div>
                  <div className="text-slate-900 font-medium leading-tight">
                    {act.action}
                  </div>
                  <div className="text-slate-500 text-[11px] mt-0.5 line-clamp-1">
                    {act.target}
                  </div>
                  <div className="flex items-center space-x-2 mt-1 text-[10px] text-slate-400">
                    <span className="font-semibold text-slate-600 px-1.5 py-0.2 rounded bg-slate-100 border border-slate-200">
                      {act.course}
                    </span>
                    <span>•</span>
                    <span>{act.time}</span>
                  </div>
                </div>
              </div>

              <button
                onClick={onOpenChat}
                className="text-slate-400 hover:text-indigo-600 p-1 rounded hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
                title="Review session in chat"
              >
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

