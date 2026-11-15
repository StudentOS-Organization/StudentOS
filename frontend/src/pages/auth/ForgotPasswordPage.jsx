import React, { useState } from 'react';
import { KeyRound, ArrowRight, ArrowLeft, AlertCircle } from 'lucide-react';
import { AuthLayout } from '../../components/auth/AuthLayout.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { forgotPassword } from '../../services/api.js';

export function ForgotPasswordPage({ onNavigate }) {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setErrorMessage('Please enter your account email address.');
      return;
    }

    setLoading(true);
    try {
      // Backend returns a generic message to prevent account enumeration
      await forgotPassword(cleanEmail);
      // Advance to OTP verification page
      onNavigate('verify-reset-otp', { email: cleanEmail });
    } catch (err) {
      setErrorMessage(err.message || 'Unable to process request. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Reset Your Password"
      subtitle="Enter the email associated with your Admin, Staff, or Student account."
      badge="Password Recovery"
      footer={
        <button
          onClick={() => onNavigate('login')}
          className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
        </button>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMessage && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
            <p className="font-medium">{errorMessage}</p>
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="forgot-email">
            Account Email Address
          </label>
          <input
            id="forgot-email"
            type="email"
            required
            autoComplete="email"
            placeholder="name@college.edu"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
          />
          <p className="text-[11px] text-slate-400 mt-1.5">
            If an eligible account is registered with this address, a six-digit reset code will be dispatched.
          </p>
        </div>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={loading}
          icon={KeyRound}
          className="w-full justify-center rounded-xl font-medium mt-1"
        >
          {loading ? 'Sending Code...' : 'Send Password Reset Code'}
        </Button>
      </form>
    </AuthLayout>
  );
}

export default ForgotPasswordPage;
