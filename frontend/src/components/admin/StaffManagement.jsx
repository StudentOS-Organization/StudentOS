import React, { useState, useEffect, useCallback } from 'react';
import {
  UserPlus,
  Briefcase,
  Search,
  Power,
  RotateCw,
  X,
  AlertCircle,
  Eye,
  EyeOff,
} from 'lucide-react';
import { Button } from '../ui/Button.jsx';
import {
  fetchAdminStaff,
  createAdminStaff,
  updateAdminStaffStatus,
  fetchDepartments,
} from '../../services/api.js';

export function StaffManagement() {
  const [staffList, setStaffList] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [feedback, setFeedback] = useState({ message: '', isError: false });

  // Create Staff Modal State
  const [createModal, setCreateModal] = useState(false);
  const [createData, setCreateData] = useState({
    name: '',
    email: '',
    departmentId: '',
    initialPassword: '',
    designation: 'Department Staff',
    employeeId: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [creating, setCreating] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [staffRes, deptsRes] = await Promise.all([
        fetchAdminStaff({ search, departmentId: departmentFilter || undefined }),
        fetchDepartments(),
      ]);

      setStaffList(staffRes?.data?.staff || []);
      const depts = deptsRes?.data?.departments || deptsRes?.departments || [];
      setDepartments(depts.filter((d) => d.isActive !== false));
      if (depts.length > 0 && !createData.departmentId) {
        setCreateData((prev) => ({ ...prev, departmentId: depts[0]._id }));
      }
    } catch (err) {
      setFeedback({ message: err.message || 'Could not fetch staff accounts.', isError: true });
    } finally {
      setLoading(false);
    }
  }, [search, departmentFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateStaff = async (e) => {
    e.preventDefault();
    setFeedback({ message: '', isError: false });

    if (!createData.name.trim() || !createData.email.trim() || !createData.departmentId) {
      alert('Please fill in all mandatory fields.');
      return;
    }
    if (createData.initialPassword.length < 8) {
      alert('Initial password must be at least 8 characters long.');
      return;
    }

    setCreating(true);
    try {
      await createAdminStaff({
        name: createData.name.trim(),
        email: createData.email.trim().toLowerCase(),
        departmentId: createData.departmentId,
        initialPassword: createData.initialPassword,
        designation: createData.designation.trim(),
        employeeId: createData.employeeId.trim(),
      });

      setFeedback({ message: `Staff member "${createData.name}" created successfully.`, isError: false });
      setCreateModal(false);
      setCreateData({
        name: '',
        email: '',
        departmentId: departments[0]?._id || '',
        initialPassword: '',
        designation: 'Department Staff',
        employeeId: '',
      });
      loadData();
    } catch (err) {
      alert(err.message || 'Failed to create staff account.');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleStatus = async (staff) => {
    const newStatus = staff.accountStatus === 'active' ? 'suspended' : 'active';
    const action = newStatus === 'active' ? 'reactivate' : 'suspend';
    if (!window.confirm(`Are you sure you want to ${action} staff account for "${staff.name}"?`)) {
      return;
    }

    try {
      await updateAdminStaffStatus(staff._id, newStatus);
      setFeedback({ message: `Staff status for "${staff.name}" set to "${newStatus}".`, isError: false });
      loadData();
    } catch (err) {
      setFeedback({ message: err.message || 'Failed to update staff status.', isError: true });
    }
  };

  return (
    <div className="space-y-4">
      {/* Controls Bar */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col md:flex-row items-center gap-3 justify-between">
        <div className="flex items-center gap-2 w-full md:w-auto">
          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search staff by name or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
            />
          </div>

          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white text-slate-700 focus:outline-none focus:border-indigo-600 cursor-pointer"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d._id} value={d._id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto justify-end">
          <button
            onClick={loadData}
            disabled={loading}
            className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
            title="Refresh list"
          >
            <RotateCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <Button
            type="button"
            variant="primary"
            size="sm"
            icon={UserPlus}
            onClick={() => setCreateModal(true)}
            className="rounded-xl shadow-xs"
          >
            Add New Staff
          </Button>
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

      {/* Staff Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Staff Member</th>
                <th className="py-3 px-3">Department</th>
                <th className="py-3 px-3">Designation</th>
                <th className="py-3 px-3">Employee ID</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    Loading staff members...
                  </td>
                </tr>
              ) : staffList.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    No staff accounts found. Click "Add New Staff" to create one.
                  </td>
                </tr>
              ) : (
                staffList.map((staff) => (
                  <tr key={staff._id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{staff.name}</div>
                      <div className="text-[11px] text-slate-400">{staff.email}</div>
                    </td>
                    <td className="py-3 px-3">
                      <span className="font-medium text-indigo-700 bg-indigo-50 border border-indigo-200/80 px-2 py-0.5 rounded-md text-[11px]">
                        {staff.department?.name || 'Unassigned'}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-slate-700">
                      {staff.staffProfile?.designation || 'Staff'}
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-500 text-[11px]">
                      {staff.staffProfile?.employeeId || '—'}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full capitalize ${
                          staff.accountStatus === 'active'
                            ? 'text-emerald-700 bg-emerald-50'
                            : 'text-rose-700 bg-rose-50'
                        }`}
                      >
                        {staff.accountStatus}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => handleToggleStatus(staff)}
                        className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                          staff.accountStatus === 'active'
                            ? 'text-amber-600 hover:bg-amber-50'
                            : 'text-emerald-600 hover:bg-emerald-50'
                        }`}
                        title={staff.accountStatus === 'active' ? 'Suspend Staff' : 'Reactivate Staff'}
                      >
                        <Power className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Staff Modal */}
      {createModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-indigo-600" />
                <h3 className="text-sm font-semibold text-slate-900">Create Department Staff Account</h3>
              </div>
              <button
                onClick={() => setCreateModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateStaff} className="space-y-3 text-xs">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="staff-name">
                  Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  id="staff-name"
                  type="text"
                  required
                  placeholder="e.g. Prof. Anita Sharma"
                  value={createData.name}
                  onChange={(e) => setCreateData({ ...createData, name: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="staff-email">
                  Staff Email Address <span className="text-rose-500">*</span>
                </label>
                <input
                  id="staff-email"
                  type="email"
                  required
                  placeholder="staff@college.edu"
                  value={createData.email}
                  onChange={(e) => setCreateData({ ...createData, email: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="staff-dept">
                  Assigned Department <span className="text-rose-500">*</span>
                </label>
                <select
                  id="staff-dept"
                  required
                  value={createData.departmentId}
                  onChange={(e) => setCreateData({ ...createData, departmentId: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 bg-white"
                >
                  {departments.map((dept) => (
                    <option key={dept._id} value={dept._id}>
                      {dept.name} ({dept.code})
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-slate-400 mt-1">Staff will strictly manage documents for this department only.</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="staff-desig">
                    Designation
                  </label>
                  <input
                    id="staff-desig"
                    type="text"
                    placeholder="e.g. Scholarship Officer"
                    value={createData.designation}
                    onChange={(e) => setCreateData({ ...createData, designation: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="staff-empid">
                    Employee ID
                  </label>
                  <input
                    id="staff-empid"
                    type="text"
                    placeholder="e.g. EMP-2026-08"
                    value={createData.employeeId}
                    onChange={(e) => setCreateData({ ...createData, employeeId: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="staff-pwd">
                  Initial Secure Password <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    id="staff-pwd"
                    type={showPassword ? 'text' : 'password'}
                    required
                    placeholder="Min 8 characters"
                    value={createData.initialPassword}
                    onChange={(e) => setCreateData({ ...createData, initialPassword: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 pr-9"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setCreateModal(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  loading={creating}
                  icon={UserPlus}
                >
                  Create Staff Account
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default StaffManagement;
