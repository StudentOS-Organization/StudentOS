import React, { useState, useEffect, useCallback } from 'react';
import {
  Clock,
  Check,
  X,
  Search,
  RotateCw,
  AlertCircle,
  Eye,
  ShieldCheck,
  UserCheck,
  Building2,
  Calendar,
  Mail,
  GraduationCap,
} from 'lucide-react';
import { Button } from '../ui/Button.jsx';
import {
  fetchPendingStudents,
  approveStudent,
  rejectStudent,
} from '../../services/api.js';

export function PendingStudentsApproval({ onStudentProcessed }) {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, pages: 1 });

  // Modals state
  const [rejectModal, setRejectModal] = useState({ open: false, student: null, reason: '' });
  const [detailsModal, setDetailsModal] = useState({ open: false, student: null });
  const [actionLoading, setActionLoading] = useState(false);
  const [feedback, setFeedback] = useState({ message: '', isError: false });

  const loadPendingStudents = useCallback(async () => {
    setLoading(true);
    setFeedback({ message: '', isError: false });
    try {
      const res = await fetchPendingStudents({
        search,
        page,
        limit: 15,
      });

      setStudents(res?.data?.students || []);
      setPagination(res?.data?.pagination || { total: 0, pages: 1 });
    } catch (err) {
      setFeedback({ message: err.message || 'Failed to fetch pending students.', isError: true });
    } finally {
      setLoading(false);
    }
  }, [search, page]);

  useEffect(() => {
    loadPendingStudents();
  }, [loadPendingStudents]);

  const handleApprove = async (student) => {
    if (!student.isEmailVerified) {
      alert('Cannot approve a student whose email address is unverified.');
      return;
    }

    setActionLoading(true);
    try {
      await approveStudent(student._id);
      setFeedback({
        message: `Student "${student.name}" (${student.email}) has been approved with manual_verified status. An email confirmation has been dispatched.`,
        isError: false,
      });
      loadPendingStudents();
      if (onStudentProcessed) onStudentProcessed();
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
    try {
      await rejectStudent(rejectModal.student._id, rejectModal.reason.trim());
      setFeedback({
        message: `Student "${rejectModal.student.name}" registration was rejected. A status update has been emailed to ${rejectModal.student.email}.`,
        isError: false,
      });
      setRejectModal({ open: false, student: null, reason: '' });
      loadPendingStudents();
      if (onStudentProcessed) onStudentProcessed();
    } catch (err) {
      setFeedback({ message: err.message || 'Rejection failed.', isError: true });
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Card */}
      <div className="p-5 rounded-2xl bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent border border-amber-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="p-2.5 rounded-xl bg-amber-500 text-white shadow-xs shrink-0 mt-0.5">
            <Clock className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-slate-900 tracking-tight">Student Approval Queue</h3>
              <span className="text-[11px] font-semibold bg-amber-100 text-amber-800 border border-amber-200 px-2 py-0.5 rounded-full">
                {pagination.total} Awaiting Approval
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
              Review and authorize student registrations after Gmail OTP confirmation. Approved students receive immediate portal & AI access.
            </p>
          </div>
        </div>

        {/* Quick Search & Refresh */}
        <div className="flex items-center gap-2 w-full md:w-auto">
          <div className="relative w-full md:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by name, Gmail, PRN..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600"
            />
          </div>
          <button
            onClick={loadPendingStudents}
            disabled={loading}
            className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer disabled:opacity-50 shrink-0 shadow-2xs"
            title="Refresh queue"
          >
            <RotateCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Feedback Alert */}
      {feedback.message && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center justify-between ${
            feedback.isError
              ? 'bg-rose-50 border-rose-200 text-rose-700'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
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

      {/* Queue Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-3.5 px-4">Student Name</th>
                <th className="py-3.5 px-4">Gmail Address</th>
                <th className="py-3.5 px-4">Department / Academic Branch</th>
                <th className="py-3.5 px-4">Registration Date</th>
                <th className="py-3.5 px-3">Email Verified</th>
                <th className="py-3.5 px-4 text-right">Approval Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-14 text-center text-slate-400">
                    <RotateCw className="w-5 h-5 animate-spin mx-auto mb-2 text-indigo-600" />
                    Loading pending student registrations...
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-14 text-center text-slate-400">
                    <UserCheck className="w-8 h-8 mx-auto mb-2 text-emerald-500/70" />
                    <p className="font-semibold text-slate-700 text-sm">All caught up!</p>
                    <p className="text-xs text-slate-400 mt-1">There are no pending student registrations awaiting review.</p>
                  </td>
                </tr>
              ) : (
                students.map((student) => {
                  const regDate = student.createdAt
                    ? new Date(student.createdAt).toLocaleString(undefined, {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : 'N/A';
                  const branch =
                    student.academicBranch ||
                    student.studentProfile?.academicBranch ||
                    student.department?.name ||
                    'General Engineering';

                  return (
                    <tr key={student._id} className="hover:bg-amber-50/40 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900 text-sm">{student.name}</div>
                        <div className="text-[11px] text-slate-400 flex items-center gap-2 mt-0.5">
                          {student.studentProfile?.prn && (
                            <span className="font-mono bg-slate-100 px-1.5 py-0.5 rounded text-[10px] text-slate-600">
                              PRN: {student.studentProfile.prn}
                            </span>
                          )}
                          <span>{student.studentProfile?.academicYear || '1st Year'}</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5 text-slate-700 font-medium">
                          <Mail className="w-3.5 h-3.5 text-slate-400" />
                          <span>{student.email}</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5 font-medium text-slate-800">
                          <GraduationCap className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                          <span>{branch}</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-slate-600">
                        <div className="flex items-center gap-1.5 text-[11px]">
                          <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>{regDate}</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-3">
                        {student.isEmailVerified ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                            <Check className="w-3 h-3" /> Verified (Brevo)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200">
                            <Clock className="w-3 h-3" /> Awaiting OTP
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => setDetailsModal({ open: true, student })}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                            title="View student credentials"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          <button
                            onClick={() => handleApprove(student)}
                            disabled={actionLoading || !student.isEmailVerified}
                            className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer disabled:opacity-40 transition-colors inline-flex items-center gap-1.5 shadow-xs"
                            title={
                              student.isEmailVerified
                                ? 'Approve registration and enable login'
                                : 'Cannot approve unverified student'
                            }
                          >
                            <Check className="w-3.5 h-3.5" /> Approve
                          </button>

                          <button
                            onClick={() => setRejectModal({ open: true, student, reason: '' })}
                            disabled={actionLoading}
                            className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 cursor-pointer disabled:opacity-40 transition-colors inline-flex items-center gap-1.5 shadow-2xs"
                            title="Reject student registration"
                          >
                            <X className="w-3.5 h-3.5" /> Reject
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        {pagination.pages > 1 && (
          <div className="p-3.5 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
            <span>
              Showing Page {pagination.page} of {pagination.pages} ({pagination.total} pending registrations)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40 cursor-pointer hover:bg-slate-50"
              >
                Previous
              </button>
              <button
                disabled={page >= pagination.pages}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40 cursor-pointer hover:bg-slate-50"
              >
                Next
              </button>
            </div>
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
            <p className="text-xs text-slate-600">
              Rejecting application for <strong>{rejectModal.student?.name}</strong> ({rejectModal.student?.email}).
              An automated notification will be emailed to this Gmail address specifying the reason.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="pending-rejection-reason">
                Rejection Reason <span className="text-rose-500">*</span>
              </label>
              <textarea
                id="pending-rejection-reason"
                required
                rows={3}
                placeholder="e.g. PRN not registered with University Admissions, department mismatch, invalid documentation..."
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

      {/* Details Modal */}
      {detailsModal.open && detailsModal.student && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-semibold text-slate-900">Student Registration Dossier</h3>
              <button
                onClick={() => setDetailsModal({ open: false, student: null })}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                <span className="text-slate-400 block text-[10px] uppercase font-semibold">Full Name</span>
                <span className="font-semibold text-slate-900">{detailsModal.student.name}</span>
              </div>
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                <span className="text-slate-400 block text-[10px] uppercase font-semibold">Gmail Address</span>
                <span className="font-medium text-slate-900">{detailsModal.student.email}</span>
              </div>
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                <span className="text-slate-400 block text-[10px] uppercase font-semibold">PRN</span>
                <span className="font-mono text-slate-900">{detailsModal.student.studentProfile?.prn || 'Not Provided'}</span>
              </div>
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                <span className="text-slate-400 block text-[10px] uppercase font-semibold">Academic Year</span>
                <span className="font-medium text-slate-900">{detailsModal.student.studentProfile?.academicYear || '1st Year'}</span>
              </div>
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                <span className="text-slate-400 block text-[10px] uppercase font-semibold">Academic Branch / Dept</span>
                <span className="font-medium text-slate-900">
                  {detailsModal.student.academicBranch || detailsModal.student.studentProfile?.academicBranch || 'General'}
                </span>
              </div>
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                <span className="text-slate-400 block text-[10px] uppercase font-semibold">Roll Number & Division</span>
                <span className="font-medium text-slate-900">
                  {detailsModal.student.studentProfile?.rollNumber || 'N/A'} - Div {detailsModal.student.studentProfile?.division || 'N/A'}
                </span>
              </div>
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                <span className="text-slate-400 block text-[10px] uppercase font-semibold">Email Verification</span>
                <span className="font-medium text-slate-900">
                  {detailsModal.student.isEmailVerified ? 'Verified via Brevo OTP' : 'Unverified'}
                </span>
              </div>
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                <span className="text-slate-400 block text-[10px] uppercase font-semibold">Submission Date</span>
                <span className="font-medium text-slate-900">
                  {new Date(detailsModal.student.createdAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setDetailsModal({ open: false, student: null })}
              >
                Close
              </Button>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  onClick={() => {
                    const st = detailsModal.student;
                    setDetailsModal({ open: false, student: null });
                    setRejectModal({ open: true, student: st, reason: '' });
                  }}
                >
                  Reject
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={!detailsModal.student.isEmailVerified}
                  onClick={() => {
                    const st = detailsModal.student;
                    setDetailsModal({ open: false, student: null });
                    handleApprove(st);
                  }}
                >
                  Approve Application
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default PendingStudentsApproval;
