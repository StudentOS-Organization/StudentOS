import React, { useState, useEffect } from 'react';
import { User, ShieldCheck, Lock, CheckCircle2 } from 'lucide-react';
import { Button } from '../ui/Button.jsx';
import { fetchStudentProfile, updateStudentProfile } from '../../services/api.js';

export function StudentProfileView() {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [rollNumber, setRollNumber] = useState('');
  const [division, setDivision] = useState('');
  const [feedback, setFeedback] = useState({ message: '', isError: false });

  useEffect(() => {
    let isMounted = true;
    fetchStudentProfile()
      .then((res) => {
        if (isMounted) {
          const p = res?.data?.profile || null;
          setProfile(p);
          if (p?.studentProfile) {
            setRollNumber(p.studentProfile.rollNumber || '');
            setDivision(p.studentProfile.division || '');
          }
        }
      })
      .catch((err) => {
        console.warn('Could not load profile:', err);
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFeedback({ message: '', isError: false });
    try {
      await updateStudentProfile({
        studentProfile: {
          rollNumber: rollNumber.trim(),
          division: division.trim(),
        },
      });
      setFeedback({ message: 'Academic details updated successfully.', isError: false });
    } catch (err) {
      setFeedback({ message: err.message || 'Failed to update profile.', isError: true });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="py-12 text-center text-xs text-slate-400">Loading student profile...</div>;
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs max-w-xl mx-auto space-y-6">
      <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
        <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center font-bold text-lg">
          {profile?.name?.charAt(0) || 'S'}
        </div>
        <div>
          <h3 className="text-base font-bold text-slate-900">{profile?.name}</h3>
          <p className="text-xs text-slate-400">{profile?.email}</p>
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

      {/* Verified Institutional Badges */}
      <div className="grid grid-cols-2 gap-3 text-xs">
        <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl space-y-1">
          <span className="text-[10px] uppercase font-semibold text-slate-400 block">PRN Number</span>
          <span className="font-mono font-semibold text-slate-800">{profile?.studentProfile?.prn || 'Pending Assignment'}</span>
        </div>

        <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl space-y-1">
          <span className="text-[10px] uppercase font-semibold text-slate-400 block">Verification Status</span>
          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 text-[10px]">
            <CheckCircle2 className="w-3 h-3" /> {profile?.verificationType || 'manual_verified'}
          </span>
        </div>

        <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl space-y-1">
          <span className="text-[10px] uppercase font-semibold text-slate-400 block">Academic Branch</span>
          <span className="font-semibold text-slate-800">
            {profile?.academicBranch || profile?.studentProfile?.academicBranch || profile?.department?.name || 'General Engineering'}
          </span>
        </div>

        <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl space-y-1">
          <span className="text-[10px] uppercase font-semibold text-slate-400 block">Academic Year</span>
          <span className="font-semibold text-slate-800">{profile?.studentProfile?.academicYear || '1st Year'}</span>
        </div>
      </div>

      {/* Permitted Profile Edit */}
      <form onSubmit={handleSave} className="space-y-4 pt-2 text-xs">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="stud-roll">
              Class Roll Number
            </label>
            <input
              id="stud-roll"
              type="text"
              value={rollNumber}
              onChange={(e) => setRollNumber(e.target.value)}
              placeholder="e.g. 42"
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="stud-div">
              Division / Section
            </label>
            <input
              id="stud-div"
              type="text"
              value={division}
              onChange={(e) => setDivision(e.target.value)}
              placeholder="e.g. Div A"
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
            />
          </div>
        </div>

        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1 text-slate-500">
          <div className="flex items-center gap-1.5 text-slate-700 font-semibold text-[11px]">
            <Lock className="w-3.5 h-3.5 text-slate-400" />
            <span>Immutable Institutional Attributes</span>
          </div>
          <p className="text-[11px] leading-relaxed">
            Your PRN, registered department, and administrative approval state are managed exclusively by the college registrar.
          </p>
        </div>

        <Button
          type="submit"
          variant="primary"
          size="md"
          loading={saving}
          className="w-full justify-center rounded-xl font-medium"
        >
          Save Academic Information
        </Button>
      </form>
    </div>
  );
}

export default StudentProfileView;
