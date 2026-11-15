import React, { useState, useEffect, useCallback } from 'react';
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
  Check,
  X,
  Mail,
  GraduationCap,
  Calendar,
  RotateCw,
} from 'lucide-react';
import { Button } from '../ui/Button.jsx';
import {
  fetchAdminStudents,
  fetchPendingStudents,
  fetchAdminStaff,
  fetchDepartments,
  fetchAuditLogs,
  approveStudent,
  rejectStudent,
} from '../../services/api.js';

export function AdminOverview({ onNavigateTab }) {
  const [stats, setStats] = useState({
    totalStudents: 0,
    pendingApprovals: 0,
    totalStaff: 0,
    activeDepartments: 0,
  });
  const [pendingStudents, setPendingStudents] = useState([]);
  const [recentLogs, setRecentLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [rejectModal, setRejectModal] = useState({ open: false, student: null, reason: '' });
  const [feedback, setFeedback] = useState({ message: '', isError: false });

  const loadData = useCallback(async () => {
    try {
      const [studentsRes, staffRes, deptsRes, logsRes, pendingRes] = await Promise.allSettled([
        fetchAdminStudents({ limit: 1 }),
        fetchAdminStaff(),
        fetchDepartments(),
        fetchAuditLogs({ limit: 6 }),
        fetchPendingStudents({ limit: 6 }),
      ]);

      const pendingList = pendingRes.status === 'fulfilled' ? pendingRes.value?.data?.students || [] : [];
      const pendingTotal = pendingRes.status === 'fulfilled' ? pendingRes.value?.data?.pagination?.total || pendingList.length : 0;

      setStats({
        totalStudents: studentsRes.status === 'fulfilled' ? studentsRes.value?.data?.pagination?.total || 0 : 0,
        pendingApprovals: pendingTotal,
        totalStaff: staffRes.status === 'fulfilled' ? staffRes.value?.data?.staff?.length || 0 : 0,
        activeDepartments: deptsRes.status === 'fulfilled' ? deptsRes.value?.data?.departments?.length || 0 : 0,
      });

      setPendingStudents(pendingList);

      if (logsRes.status === 'fulfilled') {
        setRecentLogs(logsRes.value?.data?.logs || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleApprove = async (student) => {
    if (!student.isEmailVerified) {
      alert('Cannot approve a student whose email address is unverified.');
      return;
    }

    setActionLoading(true);
    setFeedback({ message: '', isError: false });
    try {
      await approveStudent(student._id);
      setFeedback({
        message: `Student "${student.name}" (${student.email}) approved successfully.`,
        isError: false,
      });
      loadData();
    } catch (err) {
      setFeedback({ message: err.message || 'Approval failed.', isError: true });
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectModal.student || !rejectModal.reason.trim()) {
      alert('Please provide a reason for rejection.');
      return;
    }

    setActionLoading(true);
    setFeedback({ message: '', isError: false });
    try {
      await rejectStudent(rejectModal.student._id, rejectModal.reason.trim());
      setFeedback({
        message: `Student "${rejectModal.student.name}" registration was rejected.`,
        isError: false,
      });
      setRejectModal({ open: false, student: null, reason: '' });
      loadData();
    } catch (err) {
      setFeedback({ message: err.message || 'Rejection failed.', isError: true });
    } finally {
      setActionLoading(false);
    }
  };

  const statCards = [
    {
      title: 'Pending Approvals',
      value: stats.pendingApprovals,
      icon: Clock,
      color: 'text-amber-600 bg-amber-50 border-amber-200',
      action: () => onNavigateTab('pending'),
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

      {/* Feedback banner */}
      {feedback.message && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center justify-between ${
            feedback.isError ? 'bg-rose-50 border-rose-200 text-rose-700' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.isError ? <AlertCircle className="w-4 h-4 shrink-0" /> : <Check className="w-4 h-4 shrink-0" />}
            <span>{feedback.message}</span>
          </div>
          <button
            onClick={() => setFeedback({ message: '', isError: false })}
            className="cursor-pointer font-bold ml-2 text-slate-400 hover:text-slate-600"
          >
            ×
          </button>
        </div>
      )}

      {/* Pending Student Registrations Section (Requirement 2 & 4 & 5) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-50 text-amber-600 border border-amber-200">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Student Approvals / Pending Registrations</h3>
              <p className="text-[11px] text-slate-500">
                Verified Gmail student accounts awaiting administrative clearance.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={loadData}
              disabled={loading || actionLoading}
              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-500 cursor-pointer disabled:opacity-50"
              title="Refresh approvals"
            >
              <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={() => onNavigateTab('pending')}
              className="text-xs font-semibold text-indigo-600 hover:underline cursor-pointer inline-flex items-center gap-1"
            >
              View Full Queue ({stats.pendingApprovals}) <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-8 text-center text-xs text-slate-400">Loading pending students...</div>
        ) : pendingStudents.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400 flex flex-col items-center">
            <UserCheck className="w-7 h-7 text-emerald-500/70 mb-1" />
            <span className="font-medium text-slate-600">No pending student registrations.</span>
            <span className="text-[11px] text-slate-400 mt-0.5">All verified students have been processed.</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-100 bg-slate-50/50">
                <tr>
                  <th className="py-2.5 px-3">Student Name</th>
                  <th className="py-2.5 px-3">Gmail Address</th>
                  <th className="py-2.5 px-3">Department / Branch</th>
                  <th className="py-2.5 px-3">Registration Date</th>
                  <th className="py-2.5 px-3">Email Status</th>
                  <th className="py-2.5 px-3 text-right">Approval Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pendingStudents.map((student) => {
                  const regDate = student.createdAt
                    ? new Date(student.createdAt).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : 'N/A';
                  const branch =
                    student.academicBranch ||
                    student.studentProfile?.academicBranch ||
                    student.department?.name ||
                    'General';

                  return (
                    <tr key={student._id} className="hover:bg-amber-50/30 transition-colors">
                      <td className="py-3 px-3">
                        <div className="font-semibold text-slate-900">{student.name}</div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          {student.studentProfile?.prn ? `PRN: ${student.studentProfile.prn}` : 'No PRN'}
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1 text-slate-700 font-medium">
                          <Mail className="w-3 h-3 text-slate-400" />
                          <span>{student.email}</span>
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1 text-slate-800">
                          <GraduationCap className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                          <span className="font-medium">{branch}</span>
                        </div>
                      </td>

                      <td className="py-3 px-3 text-slate-500 text-[11px]">
                        <div className="flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
                          <span>{regDate}</span>
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        {student.isEmailVerified ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                            <Check className="w-3 h-3" /> Verified
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                            <Clock className="w-3 h-3" /> Awaiting OTP
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleApprove(student)}
                            disabled={actionLoading || !student.isEmailVerified}
                            className="px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer disabled:opacity-40 transition-colors inline-flex items-center gap-1 shadow-xs"
                            title={
                              student.isEmailVerified
                                ? 'Approve and activate account'
                                : 'Cannot approve unverified student'
                            }
                          >
                            <Check className="w-3 h-3" /> Approve
                          </button>

                          <button
                            onClick={() => setRejectModal({ open: true, student, reason: '' })}
                            disabled={actionLoading}
                            className="px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 cursor-pointer disabled:opacity-40 transition-colors inline-flex items-center gap-1"
                            title="Reject registration"
                          >
                            <X className="w-3 h-3" /> Reject
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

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

      {/* Reject Modal */}
      {rejectModal.open && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center gap-2.5 text-rose-600">
              <AlertCircle className="w-5 h-5" />
              <h3 className="text-base font-semibold text-slate-900">Reject Student Registration</h3>
            </div>
            <p className="text-xs text-slate-500">
              Rejecting application for <strong>{rejectModal.student?.name}</strong> ({rejectModal.student?.email}).
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="overview-rejection-reason">
                Rejection Reason <span className="text-rose-500">*</span>
              </label>
              <textarea
                id="overview-rejection-reason"
                required
                rows={3}
                placeholder="Specify the reason for rejection..."
                value={rejectModal.reason}
                onChange={(e) => setRejectModal((prev) => ({ ...prev, reason: e.target.value }))}
                className="w-full p-2.5 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-600"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRejectModal({ open: false, student: null, reason: '' })}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                loading={actionLoading}
                disabled={!rejectModal.reason.trim()}
                onClick={handleConfirmReject}
              >
                Confirm Rejection
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminOverview;
