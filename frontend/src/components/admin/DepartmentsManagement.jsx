import React, { useState, useEffect, useCallback } from 'react';
import {
  Building2,
  Plus,
  Edit2,
  Power,
  RotateCw,
  X,
  MapPin,
  Mail,
  Phone,
  CheckCircle2,
} from 'lucide-react';
import { Button } from '../ui/Button.jsx';
import {
  fetchDepartments,
  createDepartment,
  updateDepartment,
  toggleDepartmentStatus,
} from '../../services/api.js';

export function DepartmentsManagement() {
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState({ message: '', isError: false });

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    description: '',
    location: '',
    contactEmail: '',
    contactPhone: '',
  });
  const [saving, setSaving] = useState(false);

  const loadDepartments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchDepartments();
      setDepartments(res?.data?.departments || res?.departments || []);
    } catch (err) {
      setFeedback({ message: err.message || 'Could not load departments.', isError: true });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDepartments();
  }, [loadDepartments]);

  const handleOpenCreate = () => {
    setEditingDept(null);
    setFormData({
      name: '',
      code: '',
      description: '',
      location: '',
      contactEmail: '',
      contactPhone: '',
    });
    setModalOpen(true);
  };

  const handleOpenEdit = (dept) => {
    setEditingDept(dept);
    setFormData({
      name: dept.name,
      code: dept.code,
      description: dept.description || '',
      location: dept.location || '',
      contactEmail: dept.contactEmail || '',
      contactPhone: dept.contactPhone || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback({ message: '', isError: false });

    if (!formData.name.trim() || (!editingDept && !formData.code.trim())) {
      alert('Department name and code are required.');
      return;
    }

    setSaving(true);
    try {
      if (editingDept) {
        await updateDepartment(editingDept._id, formData);
        setFeedback({ message: `Department "${formData.name}" updated successfully.`, isError: false });
      } else {
        await createDepartment({
          name: formData.name.trim(),
          code: formData.code.trim().toUpperCase(),
          description: formData.description.trim(),
          location: formData.location.trim(),
          contactEmail: formData.contactEmail.trim().toLowerCase(),
          contactPhone: formData.contactPhone.trim(),
        });
        setFeedback({ message: `Department "${formData.name}" created successfully.`, isError: false });
      }
      setModalOpen(false);
      loadDepartments();
    } catch (err) {
      alert(err.message || 'Department operation failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (dept) => {
    const newActive = !dept.isActive;
    const actionLabel = newActive ? 'activate' : 'deactivate';
    if (
      !window.confirm(
        `Are you sure you want to ${actionLabel} "${dept.name}"? Existing documents and staff members will be safely preserved.`
      )
    ) {
      return;
    }

    try {
      await toggleDepartmentStatus(dept._id, newActive);
      setFeedback({
        message: `Department "${dept.name}" status updated to ${newActive ? 'Active' : 'Inactive'}.`,
        isError: false,
      });
      loadDepartments();
    } catch (err) {
      setFeedback({ message: err.message || 'Failed to update department status.', isError: true });
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Header */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Academic & Administrative Departments</h3>
          <p className="text-xs text-slate-500">
            Database-driven departments managing authorization, documents, and student inquiries.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={loadDepartments}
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
            icon={Plus}
            onClick={handleOpenCreate}
            className="rounded-xl shadow-xs"
          >
            Add Department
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

      {/* Departments Grid */}
      {loading ? (
        <div className="py-12 text-center text-xs text-slate-400">Loading departments...</div>
      ) : departments.length === 0 ? (
        <div className="py-12 text-center text-xs text-slate-400">No departments found.</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {departments.map((dept) => (
            <div
              key={dept._id}
              className={`p-5 rounded-2xl bg-white border transition-all ${
                dept.isActive ? 'border-slate-200 hover:shadow-md' : 'border-slate-200 bg-slate-50/50 opacity-75'
              }`}
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-200/80 text-indigo-700 flex items-center justify-center font-bold text-xs">
                    {dept.code?.slice(0, 3)}
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-slate-900">{dept.name}</h4>
                    <span className="font-mono text-[10px] text-slate-400">{dept.code}</span>
                  </div>
                </div>

                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                    dept.isActive ? 'text-emerald-700 bg-emerald-50' : 'text-slate-500 bg-slate-100'
                  }`}
                >
                  {dept.isActive ? 'Active' : 'Inactive'}
                </span>
              </div>

              <p className="text-xs text-slate-500 line-clamp-2 mb-4 leading-relaxed">
                {dept.description || 'No description provided.'}
              </p>

              <div className="space-y-1.5 pt-3 border-t border-slate-100 text-[11px] text-slate-600 mb-4">
                {dept.location && (
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{dept.location}</span>
                  </div>
                )}
                {dept.contactEmail && (
                  <div className="flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{dept.contactEmail}</span>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-1.5 border-t border-slate-100 pt-3">
                <button
                  onClick={() => handleOpenEdit(dept)}
                  className="px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1"
                >
                  <Edit2 className="w-3 h-3" /> Edit
                </button>
                <button
                  onClick={() => handleToggleStatus(dept)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1 ${
                    dept.isActive
                      ? 'text-amber-700 hover:bg-amber-50'
                      : 'text-emerald-700 hover:bg-emerald-50'
                  }`}
                >
                  <Power className="w-3 h-3" />
                  {dept.isActive ? 'Deactivate' : 'Activate'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-indigo-600" />
                <h3 className="text-sm font-semibold text-slate-900">
                  {editingDept ? `Edit "${editingDept.name}"` : 'Create New Department'}
                </h3>
              </div>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="dept-name">
                  Department Name <span className="text-rose-500">*</span>
                </label>
                <input
                  id="dept-name"
                  type="text"
                  required
                  placeholder="e.g. Hostels & Accommodation"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                />
              </div>

              {!editingDept && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="dept-code">
                    Department Code <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="dept-code"
                    type="text"
                    required
                    placeholder="e.g. HOSTEL"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 font-mono uppercase"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">Unique institutional uppercase identifier.</p>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="dept-desc">
                  Description
                </label>
                <textarea
                  id="dept-desc"
                  rows={2}
                  placeholder="Brief description of department scope..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full p-2.5 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="dept-loc">
                  Campus Location / Office
                </label>
                <input
                  id="dept-loc"
                  type="text"
                  placeholder="e.g. Administrative Block B, Room 204"
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="dept-email">
                    Contact Email
                  </label>
                  <input
                    id="dept-email"
                    type="email"
                    placeholder="department@gmail.com"
                    value={formData.contactEmail}
                    onChange={(e) => setFormData({ ...formData, contactEmail: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="dept-phone">
                    Phone / Extension
                  </label>
                  <input
                    id="dept-phone"
                    type="text"
                    placeholder="Ext 4210"
                    value={formData.contactPhone}
                    onChange={(e) => setFormData({ ...formData, contactPhone: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  loading={saving}
                  icon={CheckCircle2}
                >
                  {editingDept ? 'Save Changes' : 'Create Department'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default DepartmentsManagement;
