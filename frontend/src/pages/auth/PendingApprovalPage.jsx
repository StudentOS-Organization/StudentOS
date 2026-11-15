import React, { useState } from 'react';
import { Clock, CheckCircle2, ArrowRight, ShieldCheck, RefreshCw } from 'lucide-react';
import { AuthLayout } from '../../components/auth/AuthLayout.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { useAuth } from '../../context/AuthContext.jsx';

export function PendingApprovalPage({ email = '', onNavigate }) {
  const { refreshUser } = useAuth();
  const [checking, setChecking] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  const handleCheckStatus = async () => {
    setChecking(true);
    setStatusMessage('');
    try {
      await refreshUser();
      // Try navigating to login so user can re-authenticate if approved
      onNavigate('login');
    } catch (e) {
      setStatusMessage('Registration is still pending administrative review.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <AuthLayout
      title="Awaiting Admin Approval"
      subtitle="Your email address has been successfully confirmed."
      badge="Under Review"
    >
      <div className="space-y-6 text-center py-2">
        <div className="relative mx-auto w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200/80 flex items-center justify-center text-amber-600 shadow-sm">
          <Clock className="w-8 h-8 animate-pulse" />
          <div className="absolute -bottom-1 -right-1 bg-emerald-500 rounded-full p-1 text-white shadow-xs">
            <CheckCircle2 className="w-3.5 h-3.5" />
          </div>
        </div>

        <div>
          <h3 className="text-base font-semibold text-slate-900">Application Submitted</h3>
          <p className="mt-1 text-xs text-slate-500 leading-relaxed max-w-sm mx-auto">
            {email ? (
              <>
                Registration for <strong className="text-slate-700">{email}</strong> has passed automated email verification.
              </>
            ) : (
              'Your email verification succeeded.'
            )}
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-left text-xs space-y-2 text-slate-600">
          <div className="flex items-center gap-2 text-slate-800 font-semibold">
            <ShieldCheck className="w-4 h-4 text-indigo-600 shrink-0" />
            <span>Institutional Verification Policy</span>
          </div>
          <p className="text-[11px] text-slate-500 leading-relaxed">
            Per campus security policy, all new student accounts require manual administrator authorization before gaining access to departmental circulars and the AI assistant.
          </p>
          <div className="pt-1 flex items-center justify-between text-[11px] text-slate-500 border-t border-slate-200/60 font-medium">
            <span>Review Policy:</span>
            <span className="font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">Manual Verification</span>
          </div>
        </div>

        {statusMessage && (
          <p className="text-xs font-medium text-amber-700 bg-amber-50 p-2.5 rounded-lg border border-amber-200">
            {statusMessage}
          </p>
        )}

        <div className="space-y-2 pt-2">
          <Button
            type="button"
            variant="primary"
            size="lg"
            loading={checking}
            icon={RefreshCw}
            onClick={handleCheckStatus}
            className="w-full justify-center rounded-xl font-medium"
          >
            Check Status / Sign In
          </Button>

          <Button
            type="button"
            variant="outline"
            size="md"
            icon={ArrowRight}
            onClick={() => onNavigate('login')}
            className="w-full justify-center rounded-xl"
          >
            Return to Login Page
          </Button>
        </div>
      </div>
    </AuthLayout>
  );
}

export default PendingApprovalPage;
