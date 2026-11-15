import React, { useState } from 'react';
import { Eye, EyeOff, LogIn, ArrowRight, AlertCircle, Clock, XCircle } from 'lucide-react';
import { AuthLayout } from '../../components/auth/AuthLayout.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { useAuth } from '../../context/AuthContext.jsx';

export function LoginPage({ onNavigate }) {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [accountStateData, setAccountStateData] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setAccountStateData(null);

    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setErrorMessage('Please provide both your email address and password.');
      return;
    }

    setLoading(true);
    try {
      const user = await login(cleanEmail, password);
      // Route based strictly on the backend-verified role
      if (user.role === 'admin') {
        onNavigate('admin');
      } else if (user.role === 'staff') {
        onNavigate('staff');
      } else {
        onNavigate('dashboard');
      }
    } catch (err) {
      const msg = err.message || 'Login failed. Please check your credentials.';
      setErrorMessage(msg);

      // Inspect structured response for pending or rejected status
      const errDetails = err.details || err.data?.error?.details || {};
      const lowerMsg = msg.toLowerCase();

      if (lowerMsg.includes('verified') || errDetails.code === 'EMAIL_NOT_VERIFIED') {
        setAccountStateData({
          type: 'unverified',
          email: cleanEmail,
        });
      } else if (lowerMsg.includes('awaiting') || errDetails.approvalStatus === 'pending') {
        setAccountStateData({
          type: 'pending',
          email: cleanEmail,
        });
      } else if (lowerMsg.includes('rejected') || errDetails.accountStatus === 'rejected') {
        setAccountStateData({
          type: 'rejected',
          reason: errDetails.reason || msg,
        });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Sign in to StudentOS"
      subtitle="Access departmental resources, notices, and your AI assistant."
      footer={
        <div className="space-y-2">
          <div>
            Don't have a student account?{' '}
            <button
              onClick={() => onNavigate('register')}
              className="font-medium text-indigo-600 hover:text-indigo-500 cursor-pointer"
            >
              Register here
            </button>
          </div>
          <div className="text-[11px] text-slate-400">
            Staff and Admin accounts are provisioned by college administration.
          </div>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMessage && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
            <div className="flex-1">
              <p className="font-medium">{errorMessage}</p>
              {accountStateData?.type === 'unverified' && (
                <button
                  type="button"
                  onClick={() => onNavigate('verify-email', { email: accountStateData.email })}
                  className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:underline cursor-pointer"
                >
                  Enter verification OTP <ArrowRight className="w-3 h-3" />
                </button>
              )}
              {accountStateData?.type === 'pending' && (
                <button
                  type="button"
                  onClick={() => onNavigate('pending-approval', { email: accountStateData.email })}
                  className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-amber-700 hover:underline cursor-pointer"
                >
                  <Clock className="w-3 h-3" /> View approval status
                </button>
              )}
              {accountStateData?.type === 'rejected' && (
                <button
                  type="button"
                  onClick={() => onNavigate('account-status', { reason: accountStateData.reason })}
                  className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-rose-700 hover:underline cursor-pointer"
                >
                  <XCircle className="w-3 h-3" /> View rejection notice
                </button>
              )}
            </div>
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="login-email">
            College Email Address
          </label>
          <input
            id="login-email"
            type="email"
            required
            autoComplete="email"
            placeholder="name@college.edu"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 transition-colors"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="block text-xs font-semibold text-slate-700" htmlFor="login-password">
              Password
            </label>
            <button
              type="button"
              onClick={() => onNavigate('forgot-password')}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-500 cursor-pointer"
            >
              Forgot password?
            </button>
          </div>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              placeholder="••••••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 transition-colors pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={loading}
          icon={LogIn}
          className="w-full justify-center rounded-xl font-medium mt-2"
        >
          {loading ? 'Authenticating...' : 'Sign In'}
        </Button>
      </form>
    </AuthLayout>
  );
}

export default LoginPage;
