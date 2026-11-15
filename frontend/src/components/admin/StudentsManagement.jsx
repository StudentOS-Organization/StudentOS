import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  Check,
  X,
  AlertCircle,
  Clock,
  ShieldCheck,
  Power,
  RotateCw,
  Eye,
} from 'lucide-react';
import { Button } from '../ui/Button.jsx';
import {
  fetchAdminStudents,
  approveStudent,
  rejectStudent,
  updateStudentAccountStatus,
} from '../../services/api.js';

export function StudentsManagement({ initialApprovalFilter = '' }) {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [approvalStatus, setApprovalStatus] = useState(initialApprovalFilter);
  const [accountStatus, setAccountStatus] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, pages: 1 });

  // Modals state
  const [rejectModal, setRejectModal] = useState({ open: false, student: null, reason: '' });
  const [detailsModal, setDetailsModal] = useState({ open: false, student: null });
  const [actionLoading, setActionLoading] = useState(false);
  const [feedback, setFeedback] = useState({ message: '', isError: false });

  const loadStudents = useCallback(async () => {
    setLoading(true);
    setFeedback({ message: '', isError: false });
    try {
      const res = await fetchAdminStudents({
        search,
        approvalStatus: approvalStatus || undefined,
        accountStatus: accountStatus || undefined,
        page,
        limit: 15,
      });

      setStudents(res?.data?.students || []);
      setPagination(res?.data?.pagination || { total: 0, pages: 1 });
    } catch (err) {
      setFeedback({ message: err.message || 'Failed to fetch students.', isError: true });
    } finally {
      setLoading(false);
    }
  }, [search, approvalStatus, accountStatus, page]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  const handleApprove = async (student) => {
    if (!student.isEmailVerified) {
      alert('Cannot approve a student whose email address is unverified.');
      return;
    }

    setActionLoading(true);
    try {
      await approveStudent(student._id);
      setFeedback({ message: `Student "${student.name}" has been approved with manual_verified status.`, isError: false });
      loadStudents();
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
      setFeedback({ message: `Student "${rejectModal.student.name}" registration was rejected.`, isError: false });
      setRejectModal({ open: false, student: null, reason: '' });
      loadStudents();
    } catch (err) {
      setFeedback({ message: err.message || 'Rejection failed.', isError: true });
    } finally {
      setActionLoading(false);
    }
  };

  const handleToggleStatus = async (student) => {
    const newStatus = student.accountStatus === 'active' ? 'suspended' : 'active';
    const actionLabel = newStatus === 'active' ? 'reactivate' : 'suspend';
    if (!window.confirm(`Are you sure you want to ${actionLabel} account for "${student.name}"?`)) {
      return;
    }

    setActionLoading(true);
    try {
      await updateStudentAccountStatus(student._id, newStatus);
      setFeedback({ message: `Account status for "${student.name}" updated to "${newStatus}".`, isError: false });
      loadStudents();
    } catch (err) {
      setFeedback({ message: err.message || 'Status update failed.', isError: true });
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Search and Filters Bar */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col md:flex-row items-center gap-3 justify-between">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search student by name, email, PRN..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <select
            value={approvalStatus}
            onChange={(e) => {
              setApprovalStatus(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white text-slate-700 focus:outline-none focus:border-indigo-600 cursor-pointer"
          >
            <option value="">All Approval Statuses</option>
            <option value="pending">Pending Approval</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>

          <select
            value={accountStatus}
            onChange={(e) => {
              setAccountStatus(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white text-slate-700 focus:outline-none focus:border-indigo-600 cursor-pointer"
          >
            <option value="">All Account Statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </select>

          <button
            onClick={loadStudents}
            disabled={loading}
            className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer disabled:opacity-50"
            title="Refresh list"
          >
            <RotateCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {feedback.message && (
        <div
          className={`p-3 rounded-xl border text-xs flex items-center justify-between ${
            feedback.isError ? 'bg-rose-50 border-rose-200 text-rose-700' : 'bg-emerald-50 border-emerald-200 text-emerald-700'
          }`}
        >
          <span>{feedback.message}</span>
          <button onClick={() => setFeedback({ message: '', isError: false })} className="cursor-pointer font-bold ml-2">
            ×
          </button>
        </div>
      )}

      {/* Students Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-3">PRN / Batch</th>
                <th className="py-3 px-3">Academic Branch</th>
                <th className="py-3 px-3">Email Verified</th>
                <th className="py-3 px-3">Approval</th>
                <th className="py-3 px-3">Account Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    Loading student records...
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    No matching student records found.
                  </td>
                </tr>
              ) : (
                students.map((student) => (
                  <tr key={student._id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{student.name}</div>
                      <div className="text-[11px] text-slate-400">{student.email}</div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-mono text-[11px] text-slate-700">{student.studentProfile?.prn || 'None'}</div>
                      <div className="text-[10px] text-slate-400">{student.studentProfile?.academicYear || 'N/A'}</div>
                    </td>
                    <td className="py-3 px-3 font-medium text-slate-700">
                      {student.academicBranch || student.studentProfile?.academicBranch || student.department?.name || 'General'}
                    </td>
                    <td className="py-3 px-3">
                      {student.isEmailVerified ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          <Check className="w-3 h-3" /> Verified
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
                          <X className="w-3 h-3" /> Unverified
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      {student.approvalStatus === 'approved' || (student.isApproved && student.accountStatus === 'active') ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          Approved ({student.verificationType || 'manual'})
                        </span>
                      ) : student.approvalStatus === 'rejected' || student.accountStatus === 'rejected' ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
                          Rejected
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                          <Clock className="w-3 h-3" /> Pending Review
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full capitalize ${
                          student.accountStatus === 'active'
                            ? 'text-emerald-700 bg-emerald-50'
                            : student.accountStatus === 'rejected'
                            ? 'text-rose-700 bg-rose-50'
                            : 'text-amber-700 bg-amber-50'
                        }`}
                      >
                        {student.accountStatus}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setDetailsModal({ open: true, student })}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                          title="View student details"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>

                        {/* Approval buttons for pending students */}
                        {(student.approvalStatus === 'pending' || (!student.isApproved && student.accountStatus !== 'rejected')) && (
                          <>
                            <button
                              onClick={() => handleApprove(student)}
                              disabled={actionLoading || !student.isEmailVerified}
                              className="px-2 py-1 text-[11px] font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer disabled:opacity-40 transition-colors inline-flex items-center gap-1 shadow-xs"
                              title={student.isEmailVerified ? 'Approve registration' : 'Cannot approve unverified student'}
                            >
                              <Check className="w-3 h-3" /> Approve
                            </button>
                            <button
                              onClick={() => setRejectModal({ open: true, student, reason: '' })}
                              disabled={actionLoading}
                              className="px-2 py-1 text-[11px] font-semibold rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 cursor-pointer disabled:opacity-40 transition-colors inline-flex items-center gap-1"
                              title="Reject registration"
                            >
                              <X className="w-3 h-3" /> Reject
                            </button>
                          </>
                        )}

                        {/* Account status toggle for approved students */}
                        {(student.approvalStatus === 'approved' || (student.isApproved && student.accountStatus === 'active')) && (
                          <button
                            onClick={() => handleToggleStatus(student)}
                            disabled={actionLoading}
                            className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                              student.accountStatus === 'active'
                                ? 'text-amber-600 hover:bg-amber-50'
                                : 'text-emerald-600 hover:bg-emerald-50'
                            }`}
                            title={student.accountStatus === 'active' ? 'Suspend Account' : 'Reactivate Account'}
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        {pagination.pages > 1 && (
          <div className="p-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
            <span>
              Showing Page {pagination.page} of {pagination.pages} ({pagination.total} students)
            </span>
            <div className="flex items-center gap-1">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1 rounded-lg border border-slate-200 disabled:opacity-40 cursor-pointer"
              >
                Previous
              </button>
              <button
                disabled={page >= pagination.pages}
                onClick={() => setPage((p) => p + 1)}
                className="px-2.5 py-1 rounded-lg border border-slate-200 disabled:opacity-40 cursor-pointer"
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
            <p className="text-xs text-slate-500">
              Rejecting <strong>{rejectModal.student?.name}</strong> ({rejectModal.student?.email}).
              A notification will be sent stating why the registration was rejected.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="rejection-reason">
                Rejection Reason <span className="text-rose-500">*</span>
              </label>
              <textarea
                id="rejection-reason"
                required
                rows={3}
                placeholder="e.g. PRN not found in university registrar roster, invalid department..."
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
              <h3 className="text-sm font-semibold text-slate-900">Student Profile Information</h3>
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
                <span className="text-slate-400 block text-[10px] uppercase font-semibold">Email</span>
                <span className="font-medium text-slate-900">{detailsModal.student.email}</span>
              </div>
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                <span className="text-slate-400 block text-[10px] uppercase font-semibold">PRN</span>
                <span className="font-mono text-slate-900">{detailsModal.student.studentProfile?.prn || 'Not Provided'}</span>
              </div>
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                <span className="text-slate-400 block text-[10px] uppercase font-semibold">Academic Year</span>
                <span className="font-medium text-slate-900">{detailsModal.student.studentProfile?.academicYear || 'N/A'}</span>
              </div>
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                <span className="text-slate-400 block text-[10px] uppercase font-semibold">Academic Branch</span>
                <span className="font-medium text-slate-900">
                  {detailsModal.student.academicBranch || detailsModal.student.studentProfile?.academicBranch || detailsModal.student.department?.name || 'General'}
                </span>
              </div>
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                <span className="text-slate-400 block text-[10px] uppercase font-semibold">Roll Number</span>
                <span className="font-medium text-slate-900">
                  {detailsModal.student.studentProfile?.rollNumber || 'Not Provided'}
                </span>
              </div>
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                <span className="text-slate-400 block text-[10px] uppercase font-semibold">Division</span>
                <span className="font-medium text-slate-900">
                  {detailsModal.student.studentProfile?.division || 'Not Provided'}
                </span>
              </div>
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                <span className="text-slate-400 block text-[10px] uppercase font-semibold">Email Verification</span>
                <span className="font-medium text-slate-900">
                  {detailsModal.student.isEmailVerified ? 'Verified (Brevo SMTP)' : 'Unverified'}
                </span>
              </div>
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                <span className="text-slate-400 block text-[10px] uppercase font-semibold">Verification Level</span>
                <span className="font-medium text-slate-900">{detailsModal.student.verificationType || 'none'}</span>
              </div>
            </div>

            {detailsModal.student.rejectionReason && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800">
                <span className="font-semibold block mb-0.5">Rejection Reason:</span>
                {detailsModal.student.rejectionReason}
              </div>
            )}

            <div className="pt-2 text-right">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setDetailsModal({ open: false, student: null })}
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default StudentsManagement;
