import React, { useState, useEffect } from 'react';
import { Eye, EyeOff, UserPlus, AlertCircle, ArrowLeft } from 'lucide-react';
import { AuthLayout } from '../../components/auth/AuthLayout.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { registerStudent, fetchDepartments } from '../../services/api.js';

export function RegisterPage({ onNavigate }) {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    prn: '',
    departmentId: '',
    rollNumber: '',
    academicYear: '1st Year',
    division: '',
  });

  const [departments, setDepartments] = useState([]);
  const [loadingDepartments, setLoadingDepartments] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Load departments dynamically from backend database
  useEffect(() => {
    let isMounted = true;
    fetchDepartments()
      .then((res) => {
        if (isMounted) {
          const depts = res?.data?.departments || res?.departments || [];
          setDepartments(depts.filter((d) => d.isActive !== false));
          if (depts.length > 0 && !formData.departmentId) {
            setFormData((prev) => ({ ...prev, departmentId: depts[0]._id }));
          }
        }
      })
      .catch((err) => {
        console.warn('Could not load departments:', err);
      })
      .finally(() => {
        if (isMounted) setLoadingDepartments(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    // Client-side validations
    if (!formData.name.trim()) {
      setErrorMessage('Full name is required.');
      return;
    }
    if (!formData.email.trim() || !/^\S+@\S+\.\S+$/.test(formData.email.trim())) {
      setErrorMessage('Please provide a valid email address.');
      return;
    }
    if (formData.password.length < 8) {
      setErrorMessage('Password must be at least 8 characters long.');
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      setErrorMessage('Passwords do not match. Please re-check.');
      return;
    }
    if (!formData.departmentId) {
      setErrorMessage('Please select your academic department/branch.');
      return;
    }

    setLoading(true);
    try {
      await registerStudent({
        name: formData.name.trim(),
        email: formData.email.trim().toLowerCase(),
        password: formData.password,
        departmentId: formData.departmentId,
        rollNumber: formData.rollNumber.trim() || 'N/A',
        academicYear: formData.academicYear,
        division: formData.division.trim(),
        prn: formData.prn.trim() || undefined,
      });

      // Guide student directly to OTP verification
      onNavigate('verify-email', { email: formData.email.trim().toLowerCase() });
    } catch (err) {
      setErrorMessage(err.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Create Student Account"
      subtitle="Join StudentOS to access authorized department circulars and AI study assistance."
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

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="reg-email">
            College Email Address <span className="text-rose-500">*</span>
          </label>
          <input
            id="reg-email"
            name="email"
            type="email"
            required
            placeholder="student@college.edu"
            value={formData.email}
            onChange={handleChange}
            className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
          />
          <p className="text-[10px] text-slate-400 mt-1">A six-digit verification OTP will be delivered to this address.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="reg-dept">
              Department / Branch <span className="text-rose-500">*</span>
            </label>
            <select
              id="reg-dept"
              name="departmentId"
              required
              value={formData.departmentId}
              onChange={handleChange}
              disabled={loadingDepartments}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 bg-white"
            >
              {loadingDepartments ? (
                <option value="">Loading departments...</option>
              ) : departments.length === 0 ? (
                <option value="">No departments available</option>
              ) : (
                departments.map((dept) => (
                  <option key={dept._id} value={dept._id}>
                    {dept.name} ({dept.code})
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="reg-prn">
              PRN Number <span className="text-slate-400 font-normal">(Optional)</span>
            </label>
            <input
              id="reg-prn"
              name="prn"
              type="text"
              placeholder="e.g. PRN2026CS089"
              value={formData.prn}
              onChange={handleChange}
              className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 uppercase"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="reg-roll">
              Roll No / Division <span className="text-slate-400 font-normal">(Optional)</span>
            </label>
            <input
              id="reg-roll"
              name="rollNumber"
              type="text"
              placeholder="e.g. 42 / Div A"
              value={formData.rollNumber}
              onChange={handleChange}
              className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
            />
          </div>
        </div>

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
              >
                {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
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
                className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 pr-9"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                {showConfirmPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </div>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={loading}
          icon={UserPlus}
          className="w-full justify-center rounded-xl font-medium mt-3"
        >
          {loading ? 'Creating Account...' : 'Continue to Email Verification'}
        </Button>
      </form>
    </AuthLayout>
  );
}

export default RegisterPage;
