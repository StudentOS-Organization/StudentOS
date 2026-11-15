import React, { useState, useEffect, useCallback } from 'react';
import {
  LayoutDashboard,
  Users,
  Briefcase,
  Building2,
  ShieldCheck,
  Clock,
} from 'lucide-react';
import { AdminOverview } from '../../components/admin/AdminOverview.jsx';
import { PendingStudentsApproval } from '../../components/admin/PendingStudentsApproval.jsx';
import { StudentsManagement } from '../../components/admin/StudentsManagement.jsx';
import { StaffManagement } from '../../components/admin/StaffManagement.jsx';
import { DepartmentsManagement } from '../../components/admin/DepartmentsManagement.jsx';
import { AuditLogsView } from '../../components/admin/AuditLogsView.jsx';
import { fetchPendingStudents } from '../../services/api.js';

export function AdminDashboardPage() {
  const [activeTab, setActiveTab] = useState('overview');
  const [initialStudentFilter, setInitialStudentFilter] = useState('');
  const [pendingCount, setPendingCount] = useState(0);

  const refreshPendingCount = useCallback(async () => {
    try {
      const res = await fetchPendingStudents({ limit: 1 });
      setPendingCount(res?.data?.pagination?.total || res?.data?.students?.length || 0);
    } catch (e) {
      // Ignored
    }
  }, []);

  useEffect(() => {
    refreshPendingCount();
  }, [refreshPendingCount]);

  const handleNavigateFromOverview = (tab, params = {}) => {
    if (tab === 'pending') {
      setActiveTab('pending');
      return;
    }
    if (params.approvalStatus) {
      setInitialStudentFilter(params.approvalStatus);
    } else {
      setInitialStudentFilter('');
    }
    setActiveTab(tab);
  };

  const navTabs = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    {
      id: 'pending',
      label: 'Student Approvals',
      icon: Clock,
      badge: pendingCount > 0 ? pendingCount : null,
    },
    { id: 'students', label: 'Students', icon: Users },
    { id: 'staff', label: 'Staff Accounts', icon: Briefcase },
    { id: 'departments', label: 'Departments', icon: Building2 },
    { id: 'audit', label: 'Audit Trail', icon: ShieldCheck },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-7 lg:p-8">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200/80 pb-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">Main Administrator Portal</h2>
            <span className="text-[10px] font-semibold uppercase tracking-wider bg-rose-50 text-rose-700 border border-rose-200 px-2 py-0.5 rounded-full">
              Full Access
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Institutional governance: student approvals, staff accounts, dynamic department management, and security audit.
          </p>
        </div>

        {/* Tab Switcher Pills */}
        <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200/90 shadow-2xs overflow-x-auto">
          {navTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                {tab.badge !== null && tab.badge !== undefined && (
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold leading-none ${
                      isActive ? 'bg-white text-indigo-700' : 'bg-amber-100 text-amber-800 border border-amber-200'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Render Active View */}
      {activeTab === 'overview' && <AdminOverview onNavigateTab={handleNavigateFromOverview} />}
      {activeTab === 'pending' && <PendingStudentsApproval onStudentProcessed={refreshPendingCount} />}
      {activeTab === 'students' && <StudentsManagement initialApprovalFilter={initialStudentFilter} />}
      {activeTab === 'staff' && <StaffManagement />}
      {activeTab === 'departments' && <DepartmentsManagement />}
      {activeTab === 'audit' && <AuditLogsView />}
    </div>
  );
}

export default AdminDashboardPage;
