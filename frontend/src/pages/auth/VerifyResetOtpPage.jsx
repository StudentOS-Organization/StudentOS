import React, { useState, useEffect } from 'react';
import { KeyRound, CheckCircle2, AlertCircle, RefreshCw, ArrowLeft } from 'lucide-react';
import { AuthLayout } from '../../components/auth/AuthLayout.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { verifyResetOtp, resendOtp } from '../../services/api.js';

export function VerifyResetOtpPage({ email: initialEmail = '', onNavigate }) {
  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(60);
  const [errorMessage, setErrorMessage] = useState('');
  const [infoMessage, setInfoMessage] = useState('Enter the 6-digit password reset code sent to your email.');

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const handleOtpChange = (e) => {
    const val = e.target.value.replace(/\D/g, '').slice(0, 6);
    setOtp(val);
    if (errorMessage) setErrorMessage('');
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    if (otp.length !== 6) {
      setErrorMessage('Please enter the full 6-digit OTP code.');
      return;
    }

    setLoading(true);
    try {
      const res = await verifyResetOtp(email.trim().toLowerCase(), otp);
      const resetToken = res?.data?.resetToken;
      if (!resetToken) {
        throw new Error('Reset token missing from server response.');
      }

      onNavigate('reset-password', { resetToken, email: email.trim().toLowerCase() });
    } catch (err) {
      setErrorMessage(err.message || 'Verification failed. The code may be invalid or expired.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (resendCooldown > 0 || resending) return;
    setErrorMessage('');
    setResending(true);
    try {
      await resendOtp(email.trim().toLowerCase(), 'password_reset');
      setInfoMessage('A fresh password reset code has been dispatched.');
      setResendCooldown(60);
      setOtp('');
    } catch (err) {
      setErrorMessage(err.message || 'Could not resend reset code.');
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthLayout
      title="Verify Reset Code"
      subtitle={`Enter the code sent to ${email || 'your email'}.`}
      badge="Password Recovery"
      footer={
        <button
          onClick={() => onNavigate('login')}
          className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Cancel & Return to Sign In
        </button>
      }
    >
      <form onSubmit={handleVerify} className="space-y-4">
        {infoMessage && !errorMessage && (
          <div className="p-3 rounded-xl bg-indigo-50/80 border border-indigo-200/80 text-xs text-indigo-700 flex items-start gap-2.5">
            <KeyRound className="w-4 h-4 shrink-0 text-indigo-600 mt-0.5" />
            <p className="font-medium">{infoMessage}</p>
          </div>
        )}

        {errorMessage && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
            <p className="font-medium">{errorMessage}</p>
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="reset-email">
            Account Email
          </label>
          <input
            id="reset-email"
            type="email"
            required
            placeholder="name@gmail.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5 text-center" htmlFor="reset-otp-input">
            6-Digit Reset Code
          </label>
          <input
            id="reset-otp-input"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="• • • • • •"
            value={otp}
            onChange={handleOtpChange}
            className="w-full tracking-[0.4em] font-mono text-center text-2xl font-bold py-3 rounded-xl border-2 border-indigo-200 focus:border-indigo-600 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 text-slate-900 placeholder:text-slate-300"
          />
        </div>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={loading}
          icon={CheckCircle2}
          disabled={otp.length !== 6}
          className="w-full justify-center rounded-xl font-medium mt-1"
        >
          {loading ? 'Verifying Code...' : 'Proceed to New Password'}
        </Button>

        <div className="pt-2 text-center">
          <button
            type="button"
            onClick={handleResend}
            disabled={resendCooldown > 0 || resending}
            className="text-xs font-medium text-indigo-600 hover:text-indigo-800 disabled:text-slate-400 disabled:cursor-not-allowed cursor-pointer inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
            {resendCooldown > 0 ? `Resend code in ${resendCooldown}s` : 'Resend reset code'}
          </button>
        </div>
      </form>
    </AuthLayout>
  );
}

export default VerifyResetOtpPage;
