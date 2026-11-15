import React, { useState, useEffect, useCallback } from 'react';
import {
  LayoutDashboard,
  Building2,
  FileText,
  Upload,
  User,
  Search,
  Plus,
  Trash2,
  Edit2,
  CheckCircle2,
  AlertCircle,
  FileUp,
  MapPin,
  Mail,
  Phone,
  RotateCw,
  X,
  Lock,
} from 'lucide-react';
import { Button } from '../../components/ui/Button.jsx';
import {
  fetchStaffDashboard,
  fetchStaffDepartment,
  fetchStaffDocuments,
  uploadStaffDocument,
  updateStaffDocument,
  deleteStaffDocument,
  fetchStaffProfile,
  updateStaffProfile,
} from '../../services/api.js';

export function StaffDashboardPage() {
  const [activeTab, setActiveTab] = useState('overview');
  const [dashboardData, setDashboardData] = useState(null);
  const [departmentData, setDepartmentData] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState({ message: '', isError: false });

  // Filters for Documents tab
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [visibility, setVisibility] = useState('');

  // Upload Form State
  const [uploadFile, setUploadFile] = useState(null);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadCategory, setUploadCategory] = useState('Notice');
  const [uploadVisibility, setUploadVisibility] = useState('student');
  const [uploadCourse, setUploadCourse] = useState('GENERAL');
  const [uploading, setUploading] = useState(false);

  // Edit Document Modal State
  const [editModal, setEditModal] = useState({ open: false, doc: null, title: '', category: '', visibility: 'student' });
  const [savingEdit, setSavingEdit] = useState(false);

  // Profile Edit State
  const [profileName, setProfileName] = useState('');
  const [profileDesignation, setProfileDesignation] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [dashRes, deptRes, docsRes, profRes] = await Promise.all([
        fetchStaffDashboard(),
        fetchStaffDepartment(),
        fetchStaffDocuments({ search, category, visibility }),
        fetchStaffProfile(),
      ]);

      setDashboardData(dashRes?.data || null);
      setDepartmentData(deptRes?.data || null);
      setDocuments(docsRes?.data?.documents || []);
      const prof = profRes?.data?.profile || null;
      setProfile(prof);
      if (prof) {
        setProfileName(prof.name || '');
        setProfileDesignation(prof.staffProfile?.designation || '');
      }
    } catch (err) {
      setFeedback({ message: err.message || 'Failed to load staff portal data.', isError: true });
    } finally {
      setLoading(false);
    }
  }, [search, category, visibility]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    setFeedback({ message: '', isError: false });

    if (!uploadFile) {
      alert('Please select a PDF document to upload.');
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', uploadFile);
      formData.append('title', uploadTitle.trim() || uploadFile.name.replace(/\.pdf$/i, ''));
      formData.append('category', uploadCategory);
      formData.append('visibility', uploadVisibility);
      formData.append('course', uploadCourse);

      await uploadStaffDocument(formData);
      setFeedback({ message: `Document "${uploadTitle || uploadFile.name}" uploaded and indexed successfully.`, isError: false });
      setUploadFile(null);
      setUploadTitle('');
      setActiveTab('documents');
      loadAll();
    } catch (err) {
      alert(err.message || 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!editModal.doc || !editModal.title.trim()) {
      alert('Document title is required.');
      return;
    }

    setSavingEdit(true);
    try {
      await updateStaffDocument(editModal.doc._id, {
        title: editModal.title.trim(),
        category: editModal.category,
        visibility: editModal.visibility,
      });

      setFeedback({ message: `Document "${editModal.title}" updated successfully.`, isError: false });
      setEditModal({ open: false, doc: null, title: '', category: '', visibility: 'student' });
      loadAll();
    } catch (err) {
      alert(err.message || 'Failed to update document.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteDoc = async (doc) => {
    if (!window.confirm(`Are you sure you want to delete "${doc.title}"? This document will be soft-deleted and removed from student access according to college retention policy.`)) {
      return;
    }

    try {
      await deleteStaffDocument(doc._id);
      setFeedback({ message: `Document "${doc.title}" removed under retention policy.`, isError: false });
      loadAll();
    } catch (err) {
      alert(err.message || 'Failed to delete document.');
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateStaffProfile({
        name: profileName.trim(),
        staffProfile: { designation: profileDesignation.trim() },
      });
      setFeedback({ message: 'Profile updated successfully.', isError: false });
      loadAll();
    } catch (err) {
      alert(err.message || 'Failed to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const navTabs = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'department', label: 'My Department', icon: Building2 },
    { id: 'documents', label: 'Department Documents', icon: FileText },
    { id: 'upload', label: 'Upload Document', icon: Upload },
    { id: 'profile', label: 'Staff Profile', icon: User },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-7 lg:p-8">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200/80 pb-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">Staff Portal</h2>
            {dashboardData?.department?.name && (
              <span className="text-[10px] font-semibold uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-200 px-2 py-0.5 rounded-full">
                {dashboardData.department.name} Department
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500">
            Authorized management for {dashboardData?.department?.name || 'assigned'} department notices, circulars, and institutional documents.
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

      {/* VIEW 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Documents</span>
              <div className="mt-2 text-2xl font-bold text-slate-900">
                {loading ? '...' : dashboardData?.metrics?.totalDocuments || 0}
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Managed under your department</p>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Student-Visible Circulars</span>
              <div className="mt-2 text-2xl font-bold text-emerald-700">
                {loading ? '...' : dashboardData?.metrics?.studentFacingDocuments || 0}
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Available in Student Portal & AI Search</p>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Internal Department Memos</span>
              <div className="mt-2 text-2xl font-bold text-indigo-700">
                {loading ? '...' : dashboardData?.metrics?.internalDepartmentDocuments || 0}
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Restricted from student viewing</p>
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Recent Department Uploads</h3>
              <Button
                type="button"
                variant="primary"
                size="sm"
                icon={Plus}
                onClick={() => setActiveTab('upload')}
              >
                Upload New Notice
              </Button>
            </div>

            {dashboardData?.recentDocuments?.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">No documents uploaded yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {(dashboardData?.recentDocuments || []).map((doc) => (
                  <div key={doc._id} className="py-3 flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-semibold text-slate-900">{doc.title}</h4>
                      <div className="flex items-center gap-2 mt-0.5 text-[10px] text-slate-400">
                        <span>{doc.category}</span>
                        <span>•</span>
                        <span>{doc.sizeFormatted}</span>
                        <span>•</span>
                        <span>{new Date(doc.createdAt).toLocaleDateString()}</span>
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full uppercase ${
                        doc.visibility === 'student'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                      }`}
                    >
                      {doc.visibility}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* VIEW 2: MY DEPARTMENT */}
      {activeTab === 'department' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-6">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center font-bold text-base">
              {departmentData?.department?.code?.slice(0, 3) || 'DEP'}
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">{departmentData?.department?.name} Department</h3>
              <span className="font-mono text-xs text-indigo-700">Code: {departmentData?.department?.code}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
              <span className="text-[10px] font-semibold uppercase text-slate-400">Campus Location</span>
              <p className="font-medium text-slate-800 flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-slate-400" />
                {departmentData?.department?.location || 'Main Administrative Campus'}
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
              <span className="text-[10px] font-semibold uppercase text-slate-400">Department Status</span>
              <p className="font-semibold text-emerald-700">
                {departmentData?.department?.isActive ? 'Active Official Department' : 'Inactive'}
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
              <span className="text-[10px] font-semibold uppercase text-slate-400">Contact Email</span>
              <p className="font-medium text-slate-800 flex items-center gap-1.5">
                <Mail className="w-4 h-4 text-slate-400" />
                {departmentData?.department?.contactEmail || 'Not specified'}
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
              <span className="text-[10px] font-semibold uppercase text-slate-400">Contact Phone</span>
              <p className="font-medium text-slate-800 flex items-center gap-1.5">
                <Phone className="w-4 h-4 text-slate-400" />
                {departmentData?.department?.contactPhone || 'Not specified'}
              </p>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-[10px] font-semibold uppercase text-slate-400 block mb-1">Department Scope & Description</span>
            <p className="text-xs text-slate-600 leading-relaxed">
              {departmentData?.department?.description || 'No formal description filed.'}
            </p>
          </div>
        </div>
      )}

      {/* VIEW 3: DOCUMENTS */}
      {activeTab === 'documents' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col md:flex-row items-center gap-3 justify-between">
            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search department documents..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
              />
            </div>

            <div className="flex items-center gap-2 w-full md:w-auto">
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value)}
                className="px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white text-slate-700 focus:outline-none focus:border-indigo-600 cursor-pointer"
              >
                <option value="">All Visibility</option>
                <option value="student">Student Facing (Public)</option>
                <option value="department">Internal Department Only</option>
                <option value="staff">Staff Only</option>
              </select>

              <button
                onClick={loadAll}
                disabled={loading}
                className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
                title="Refresh documents"
              >
                <RotateCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>

              <Button
                type="button"
                variant="primary"
                size="sm"
                icon={Plus}
                onClick={() => setActiveTab('upload')}
                className="rounded-xl shadow-xs"
              >
                Upload Document
              </Button>
            </div>
          </div>

          {/* Documents Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 text-[11px] font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Title</th>
                    <th className="py-3 px-3">Category</th>
                    <th className="py-3 px-3">Visibility</th>
                    <th className="py-3 px-3">Size / Pages</th>
                    <th className="py-3 px-3">Uploaded</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-400">
                        Loading documents...
                      </td>
                    </tr>
                  ) : documents.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-400">
                        No documents found for this department.
                      </td>
                    </tr>
                  ) : (
                    documents.map((doc) => (
                      <tr key={doc._id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900">{doc.title}</div>
                          <div className="text-[11px] font-mono text-slate-400">{doc.originalFilename}</div>
                        </td>
                        <td className="py-3 px-3 font-medium text-slate-700">{doc.category}</td>
                        <td className="py-3 px-3">
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full uppercase ${
                              doc.visibility === 'student'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                            }`}
                          >
                            {doc.visibility}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-slate-600">
                          {doc.sizeFormatted || '0 MB'} • {doc.pages || 1} pgs
                        </td>
                        <td className="py-3 px-3 text-slate-500">
                          {new Date(doc.createdAt).toLocaleDateString()}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() =>
                                setEditModal({
                                  open: true,
                                  doc,
                                  title: doc.title,
                                  category: doc.category,
                                  visibility: doc.visibility,
                                })
                              }
                              className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-slate-100 cursor-pointer"
                              title="Edit metadata"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteDoc(doc)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                              title="Delete under retention policy"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 4: UPLOAD DOCUMENT */}
      {activeTab === 'upload' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs max-w-2xl mx-auto space-y-5">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Upload className="w-5 h-5 text-indigo-600" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Upload Department Document</h3>
              <p className="text-xs text-slate-500">
                PDF text will be extracted and indexed into the vector store with your department assignment.
              </p>
            </div>
          </div>

          <form onSubmit={handleUploadSubmit} className="space-y-4 text-xs">
            {/* File dropzone / picker */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="staff-pdf-file">
                Select PDF File <span className="text-rose-500">*</span>
              </label>
              <input
                id="staff-pdf-file"
                type="file"
                accept=".pdf,application/pdf"
                required
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  setUploadFile(file || null);
                  if (file && !uploadTitle) {
                    setUploadTitle(file.name.replace(/\.pdf$/i, ''));
                  }
                }}
                className="w-full p-2.5 rounded-xl border border-dashed border-slate-300 text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 cursor-pointer"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="upload-title">
                Document Title <span className="text-rose-500">*</span>
              </label>
              <input
                id="upload-title"
                type="text"
                required
                placeholder="e.g. Scholarship Eligibility Guidelines 2026"
                value={uploadTitle}
                onChange={(e) => setUploadTitle(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="upload-category">
                  Category
                </label>
                <select
                  id="upload-category"
                  value={uploadCategory}
                  onChange={(e) => setUploadCategory(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 bg-white"
                >
                  <option value="Notice">Notice</option>
                  <option value="Circular">Circular</option>
                  <option value="Guidelines">Guidelines</option>
                  <option value="Scholarship">Scholarship Form</option>
                  <option value="Exam Schedule">Exam Schedule</option>
                  <option value="Internal Memo">Internal Memo</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="upload-visibility">
                  Visibility Level <span className="text-rose-500">*</span>
                </label>
                <select
                  id="upload-visibility"
                  value={uploadVisibility}
                  onChange={(e) => setUploadVisibility(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 bg-white"
                >
                  <option value="student">Student Facing (Public to students)</option>
                  <option value="department">Internal (Department members only)</option>
                  <option value="staff">Staff Only (All staff members)</option>
                </select>
              </div>
            </div>

            {/* Mandatory department derivation reminder */}
            <div className="p-3 bg-indigo-50/70 border border-indigo-200/80 rounded-xl text-[11px] text-indigo-900 flex items-center justify-between">
              <span>Assigned Department:</span>
              <strong className="font-semibold text-indigo-700 bg-white px-2.5 py-0.5 rounded-lg border border-indigo-200">
                {departmentData?.department?.name || 'Your Assigned Department'}
              </strong>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={uploading}
              icon={FileUp}
              className="w-full justify-center rounded-xl font-medium mt-2"
            >
              {uploading ? 'Processing PDF & Extracting Vectors...' : 'Upload & Index Document'}
            </Button>
          </form>
        </div>
      )}

      {/* VIEW 5: STAFF PROFILE */}
      {activeTab === 'profile' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs max-w-xl mx-auto space-y-5">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <User className="w-5 h-5 text-indigo-600" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Staff Member Profile</h3>
              <p className="text-xs text-slate-500">Update permitted personal display attributes.</p>
            </div>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4 text-xs">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="prof-name">
                Full Name
              </label>
              <input
                id="prof-name"
                type="text"
                required
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="prof-email">
                Email Address
              </label>
              <input
                id="prof-email"
                type="email"
                disabled
                value={profile?.email || ''}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 text-slate-500 cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="prof-desig">
                Designation
              </label>
              <input
                id="prof-desig"
                type="text"
                value={profileDesignation}
                onChange={(e) => setProfileDesignation(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
              />
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
              <div className="flex items-center gap-1.5 text-slate-600 font-semibold">
                <Lock className="w-3.5 h-3.5 text-slate-400" />
                <span>Protected Role & Department Scope</span>
              </div>
              <p className="text-[11px] text-slate-400">
                Department staff accounts cannot modify their own institutional role or department assignment. Contact the Main Admin for re-assignment.
              </p>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="md"
              loading={savingProfile}
              className="w-full justify-center rounded-xl font-medium"
            >
              Save Profile Changes
            </Button>
          </form>
        </div>
      )}

      {/* Edit Document Modal */}
      {editModal.open && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-semibold text-slate-900">Edit Document Metadata</h3>
              <button
                onClick={() => setEditModal({ open: false, doc: null, title: '', category: '', visibility: 'student' })}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="edit-title">
                  Document Title
                </label>
                <input
                  id="edit-title"
                  type="text"
                  required
                  value={editModal.title}
                  onChange={(e) => setEditModal({ ...editModal, title: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="edit-category">
                  Category
                </label>
                <input
                  id="edit-category"
                  type="text"
                  value={editModal.category}
                  onChange={(e) => setEditModal({ ...editModal, category: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="edit-visibility">
                  Visibility
                </label>
                <select
                  id="edit-visibility"
                  value={editModal.visibility}
                  onChange={(e) => setEditModal({ ...editModal, visibility: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 bg-white"
                >
                  <option value="student">Student Facing (Public to students)</option>
                  <option value="department">Internal (Department only)</option>
                  <option value="staff">Staff Only</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setEditModal({ open: false, doc: null, title: '', category: '', visibility: 'student' })}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  loading={savingEdit}
                  onClick={handleSaveEdit}
                >
                  Save Changes
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default StaffDashboardPage;
