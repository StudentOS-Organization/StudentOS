import React, { useState, useEffect } from 'react';
import { Eye, EyeOff, UserPlus, AlertCircle } from 'lucide-react';
import { AuthLayout } from '../../components/auth/AuthLayout.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { registerStudent, fetchAcademicBranches } from '../../services/api.js';
import { DEFAULT_ACADEMIC_BRANCHES } from '../../config/academicBranches.js';

export function RegisterPage({ onNavigate }) {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    academicBranch: '',
    academicYear: '1st Year',
    prn: '',
    rollNumber: '',
    division: '',
  });

  const [branches, setBranches] = useState(DEFAULT_ACADEMIC_BRANCHES);
  const [loadingBranches, setLoadingBranches] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Dynamically load configurable academic branches from backend
  useEffect(() => {
    let isMounted = true;
    fetchAcademicBranches()
      .then((loadedBranches) => {
        if (isMounted && Array.isArray(loadedBranches) && loadedBranches.length > 0) {
          setBranches(loadedBranches);
          setFormData((prev) => ({
            ...prev,
            academicBranch: prev.academicBranch || loadedBranches[0].name,
          }));
        }
      })
      .catch((err) => {
        console.warn('Could not load academic branches dynamically, using config fallback:', err);
      })
      .finally(() => {
        if (isMounted) setLoadingBranches(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  // Live password strength calculation
  const getPasswordStrength = (pwd) => {
    if (!pwd) return { score: 0, label: '', color: 'bg-slate-200' };
    let score = 0;
    if (pwd.length >= 8) score++;
    if (pwd.length >= 10) score++;
    if (/[a-z]/.test(pwd) && /[A-Z]/.test(pwd)) score++;
    if (/[0-9]/.test(pwd)) score++;
    if (/[^a-zA-Z0-9]/.test(pwd)) score++;

    if (score <= 2) return { score: 1, label: 'Weak', color: 'bg-rose-500', text: 'text-rose-600' };
    if (score <= 3) return { score: 2, label: 'Fair', color: 'bg-amber-500', text: 'text-amber-600' };
    return { score: 3, label: 'Strong', color: 'bg-emerald-500', text: 'text-emerald-600' };
  };

  const strength = getPasswordStrength(formData.password);
  const passwordsMatch = formData.confirmPassword
    ? formData.password === formData.confirmPassword
    : true;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    // Client-side validations
    const cleanName = formData.name.trim();
    const cleanEmail = formData.email.trim().toLowerCase();
    const cleanBranch = formData.academicBranch.trim();

    if (!cleanName || cleanName.length < 2) {
      setErrorMessage('Full name is required (minimum 2 characters).');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMessage('Please provide a valid email address.');
      return;
    }
    if (!cleanBranch) {
      setErrorMessage('Please select your Academic Branch.');
      return;
    }
    if (!formData.academicYear) {
      setErrorMessage('Please select your Academic Year.');
      return;
    }
    if (formData.password.length < 8) {
      setErrorMessage('Password must be at least 8 characters long.');
      return;
    }
    if (!/[a-zA-Z]/.test(formData.password) || !/[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(formData.password)) {
      setErrorMessage('Password must contain at least one letter and at least one number or special character.');
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      setErrorMessage('Passwords do not match. Please re-check.');
      return;
    }

    setLoading(true);
    try {
      await registerStudent({
        fullName: cleanName,
        name: cleanName,
        email: cleanEmail,
        password: formData.password,
        confirmPassword: formData.confirmPassword,
        academicBranch: cleanBranch,
        academicYear: formData.academicYear,
        prn: formData.prn.trim() || undefined,
        rollNumber: formData.rollNumber.trim() || undefined,
        division: formData.division.trim() || undefined,
      });

      // Persist pending email so page reloads or returns don't lose the address
      if (typeof localStorage !== 'undefined') {
        try {
          localStorage.setItem('studentos_pending_email', cleanEmail);
        } catch (e) {
          // ignore storage error
        }
      }

      // Guide student directly to the separate OTP verification page
      onNavigate('verify-email', { email: cleanEmail });
    } catch (err) {
      setErrorMessage(err.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Create Student Account"
      subtitle="Join StudentOS to access authorized college circulars and AI study assistance."
      badge="Student Portal"
      footer={
        <div>
          Already have an account?{' '}
          <button
            onClick={() => onNavigate('login')}
            className="font-medium text-indigo-600 hover:text-indigo-500 cursor-pointer"
          >
            Sign in
          </button>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        {errorMessage && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
            <p className="font-medium">{errorMessage}</p>
          </div>
        )}

        {/* 1. Full Name (Required) */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="reg-name">
            Full Name <span className="text-rose-500">*</span>
          </label>
          <input
            id="reg-name"
            name="name"
            type="text"
            required
            placeholder="e.g. Rahul Verma"
            value={formData.name}
            onChange={handleChange}
            className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
          />
        </div>

        {/* 2. Email Address (Required) */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="reg-email">
            Email Address <span className="text-rose-500">*</span>
          </label>
          <input
            id="reg-email"
            name="email"
            type="email"
            required
            placeholder="student@gmail.com"
            value={formData.email}
            onChange={handleChange}
            className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
          />
          <p className="text-[10px] text-slate-400 mt-1">A six-digit verification OTP will be delivered to your Gmail address.</p>
        </div>

        {/* 3. Academic Branch & Academic Year (Required) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="reg-branch">
              Academic Branch <span className="text-rose-500">*</span>
            </label>
            <select
              id="reg-branch"
              name="academicBranch"
              required
              value={formData.academicBranch}
              onChange={handleChange}
              disabled={loadingBranches}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 bg-white"
            >
              {loadingBranches ? (
                <option value="">Loading branches...</option>
              ) : branches.length === 0 ? (
                <option value="">No branches configured</option>
              ) : (
                branches.map((b) => (
                  <option key={b.code || b.name} value={b.name}>
                    {b.name}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="reg-year">
              Academic Year <span className="text-rose-500">*</span>
            </label>
            <select
              id="reg-year"
              name="academicYear"
              required
              value={formData.academicYear}
              onChange={handleChange}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 bg-white"
            >
              <option value="1st Year">1st Year</option>
              <option value="2nd Year">2nd Year</option>
              <option value="3rd Year">3rd Year</option>
              <option value="4th Year">4th Year</option>
            </select>
          </div>
        </div>

        {/* 4. Optional Academic Details: PRN, Roll Number, Division (Commented out temporarily as official student records are not yet issued during registration) */}
        {/*
        <div className="p-3 bg-slate-50/75 rounded-xl border border-slate-200/80 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-600">Academic Records</span>
            <span className="text-[10px] text-slate-400 font-medium">Optional (can be updated later)</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1" htmlFor="reg-prn">
                PRN <span className="text-slate-400 font-normal">(Optional)</span>
              </label>
              <input
                id="reg-prn"
                name="prn"
                type="text"
                placeholder="e.g. PRN2026CS089"
                value={formData.prn}
                onChange={handleChange}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 uppercase bg-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1" htmlFor="reg-roll">
                Roll Number <span className="text-slate-400 font-normal">(Optional)</span>
              </label>
              <input
                id="reg-roll"
                name="rollNumber"
                type="text"
                placeholder="e.g. 42"
                value={formData.rollNumber}
                onChange={handleChange}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 uppercase bg-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1" htmlFor="reg-div">
                Division <span className="text-slate-400 font-normal">(Optional)</span>
              </label>
              <input
                id="reg-div"
                name="division"
                type="text"
                placeholder="e.g. A"
                value={formData.division}
                onChange={handleChange}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 uppercase bg-white"
              />
            </div>
          </div>
        </div>
        */}

        {/* 5. Password & Confirm Password (Required with Show/Hide & Strength Meter) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="reg-pwd">
              Password <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <input
                id="reg-pwd"
                name="password"
                type={showPassword ? 'text' : 'password'}
                required
                placeholder="Min 8 characters"
                value={formData.password}
                onChange={handleChange}
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 pr-9"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
            {/* Live Password Strength Meter */}
            {formData.password && (
              <div className="mt-1.5 space-y-1">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-slate-500">Strength:</span>
                  <span className={`font-semibold ${strength.text}`}>{strength.label}</span>
                </div>
                <div className="h-1 w-full bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${strength.color} transition-all duration-300`}
                    style={{ width: `${(strength.score / 3) * 100}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="reg-cpwd">
              Confirm Password <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <input
                id="reg-cpwd"
                name="confirmPassword"
                type={showConfirmPassword ? 'text' : 'password'}
                required
                placeholder="Re-type password"
                value={formData.confirmPassword}
                onChange={handleChange}
                className={`w-full px-3.5 py-2 text-sm rounded-lg border ${
                  !passwordsMatch ? 'border-rose-400 focus:border-rose-500' : 'border-slate-300 focus:border-indigo-600'
                } focus:outline-none focus:ring-2 focus:ring-indigo-500/20 pr-9`}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
              >
                {showConfirmPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
            {formData.confirmPassword && (
              <p className={`text-[10px] mt-1 ${passwordsMatch ? 'text-emerald-600' : 'text-rose-600'}`}>
                {passwordsMatch ? '✓ Passwords match' : '✗ Passwords do not match'}
              </p>
            )}
          </div>
        </div>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={loading}
          disabled={loading || !passwordsMatch}
          icon={UserPlus}
          className="w-full justify-center rounded-xl font-medium mt-3"
        >
          {loading ? 'Creating Student Account...' : 'Continue to Email Verification'}
        </Button>
      </form>
    </AuthLayout>
  );
}

export default RegisterPage;
