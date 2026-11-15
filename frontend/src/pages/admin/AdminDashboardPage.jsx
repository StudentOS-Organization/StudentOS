import React, { useState } from 'react';
import {
  LayoutDashboard,
  Users,
  Briefcase,
  Building2,
  ShieldCheck,
} from 'lucide-react';
import { AdminOverview } from '../../components/admin/AdminOverview.jsx';
import { StudentsManagement } from '../../components/admin/StudentsManagement.jsx';
import { StaffManagement } from '../../components/admin/StaffManagement.jsx';
import { DepartmentsManagement } from '../../components/admin/DepartmentsManagement.jsx';
import { AuditLogsView } from '../../components/admin/AuditLogsView.jsx';

export function AdminDashboardPage() {
  const [activeTab, setActiveTab] = useState('overview');
  const [initialStudentFilter, setInitialStudentFilter] = useState('');

  const handleNavigateFromOverview = (tab, params = {}) => {
    if (params.approvalStatus) {
      setInitialStudentFilter(params.approvalStatus);
    } else {
      setInitialStudentFilter('');
    }
    setActiveTab(tab);
  };

  const navTabs = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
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
              </button>
            );
          })}
        </div>
      </div>

      {/* Render Active View */}
      {activeTab === 'overview' && <AdminOverview onNavigateTab={handleNavigateFromOverview} />}
      {activeTab === 'students' && <StudentsManagement initialApprovalFilter={initialStudentFilter} />}
      {activeTab === 'staff' && <StaffManagement />}
      {activeTab === 'departments' && <DepartmentsManagement />}
      {activeTab === 'audit' && <AuditLogsView />}
    </div>
  );
}

export default AdminDashboardPage;
