import React, { useState, useEffect } from 'react';
import {
  Users,
  UserCheck,
  Briefcase,
  Building2,
  ShieldCheck,
  AlertCircle,
  Clock,
  ArrowRight,
  TrendingUp,
} from 'lucide-react';
import { fetchAdminStudents, fetchAdminStaff, fetchDepartments, fetchAuditLogs } from '../../services/api.js';

export function AdminOverview({ onNavigateTab }) {
  const [stats, setStats] = useState({
    totalStudents: 0,
    pendingApprovals: 0,
    totalStaff: 0,
    activeDepartments: 0,
  });
  const [recentLogs, setRecentLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    async function loadData() {
      try {
        const [studentsRes, staffRes, deptsRes, logsRes] = await Promise.allSettled([
          fetchAdminStudents({ limit: 1 }),
          fetchAdminStaff(),
          fetchDepartments(),
          fetchAuditLogs({ limit: 6 }),
        ]);

        if (isMounted) {
          const pendingRes = await fetchAdminStudents({ approvalStatus: 'pending', limit: 1 }).catch(() => ({}));

          setStats({
            totalStudents: studentsRes.status === 'fulfilled' ? studentsRes.value?.data?.pagination?.total || 0 : 0,
            pendingApprovals: pendingRes?.data?.pagination?.total || 0,
            totalStaff: staffRes.status === 'fulfilled' ? staffRes.value?.data?.staff?.length || 0 : 0,
            activeDepartments: deptsRes.status === 'fulfilled' ? deptsRes.value?.data?.departments?.length || 0 : 0,
          });

          if (logsRes.status === 'fulfilled') {
            setRecentLogs(logsRes.value?.data?.logs || []);
          }
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadData();
    return () => {
      isMounted = false;
    };
  }, []);

  const statCards = [
    {
      title: 'Pending Approvals',
      value: stats.pendingApprovals,
      icon: Clock,
      color: 'text-amber-600 bg-amber-50 border-amber-200',
      action: () => onNavigateTab('students', { approvalStatus: 'pending' }),
      highlight: stats.pendingApprovals > 0,
    },
    {
      title: 'Registered Students',
      value: stats.totalStudents,
      icon: Users,
      color: 'text-indigo-600 bg-indigo-50 border-indigo-200',
      action: () => onNavigateTab('students'),
    },
    {
      title: 'Department Staff',
      value: stats.totalStaff,
      icon: Briefcase,
      color: 'text-emerald-600 bg-emerald-50 border-emerald-200',
      action: () => onNavigateTab('staff'),
    },
    {
      title: 'Active Departments',
      value: stats.activeDepartments,
      icon: Building2,
      color: 'text-purple-600 bg-purple-50 border-purple-200',
      action: () => onNavigateTab('departments'),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.title}
              onClick={card.action}
              className={`p-5 rounded-2xl bg-white border cursor-pointer transition-all hover:shadow-md ${
                card.highlight ? 'border-amber-300 ring-2 ring-amber-400/20 shadow-sm' : 'border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{card.title}</span>
                <div className={`p-2 rounded-xl border ${card.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3 flex items-baseline justify-between">
                <span className="text-2xl font-bold text-slate-900">{loading ? '...' : card.value}</span>
                <span className="text-xs text-indigo-600 font-medium inline-flex items-center gap-1 group-hover:underline">
                  Manage <ArrowRight className="w-3 h-3" />
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Pending Approvals Callout */}
      {stats.pendingApprovals > 0 && (
        <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-sm">
              <Clock className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h4 className="text-sm font-semibold text-amber-950">
                {stats.pendingApprovals} student {stats.pendingApprovals === 1 ? 'registration awaits' : 'registrations await'} approval
              </h4>
              <p className="text-xs text-amber-800">
                Email verification confirmed. Review academic credentials to grant access.
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigateTab('students', { approvalStatus: 'pending' })}
            className="px-4 py-2 text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white rounded-xl shadow-xs transition-colors cursor-pointer shrink-0"
          >
            Review Queue
          </button>
        </div>
      )}

      {/* Recent Security & Audit Events */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-indigo-600" />
            <h3 className="text-sm font-semibold text-slate-900">Recent Institutional Audit Events</h3>
          </div>
          <button
            onClick={() => onNavigateTab('audit')}
            className="text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
          >
            View all logs
          </button>
        </div>

        {loading ? (
          <div className="py-8 text-center text-xs text-slate-400">Loading audit activity...</div>
        ) : recentLogs.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">No recent audit logs found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-100">
                <tr>
                  <th className="py-2.5 px-3">Timestamp</th>
                  <th className="py-2.5 px-3">Actor</th>
                  <th className="py-2.5 px-3">Action</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentLogs.map((log) => (
                  <tr key={log._id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2.5 px-3 font-mono text-slate-500 text-[11px]">
                      {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-800">{log.userEmail || 'System'}</td>
                    <td className="py-2.5 px-3 font-mono font-medium text-indigo-700">{log.action}</td>
                    <td className="py-2.5 px-3">
                      <span className="capitalize bg-slate-100 text-slate-600 px-2 py-0.5 rounded text-[10px]">
                        {log.category}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="inline-flex items-center gap-1 text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded text-[10px] font-semibold">
                        {log.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default AdminOverview;
