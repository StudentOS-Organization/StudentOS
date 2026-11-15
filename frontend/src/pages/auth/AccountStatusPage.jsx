import React from 'react';
import { XCircle, AlertTriangle, ArrowLeft, Building2 } from 'lucide-react';
import { AuthLayout } from '../../components/auth/AuthLayout.jsx';
import { Button } from '../../components/ui/Button.jsx';

export function AccountStatusPage({
  status = 'rejected',
  reason = 'Registration information could not be verified by college administration.',
  onNavigate,
}) {
  const isRejected = status === 'rejected';

  return (
    <AuthLayout
      title={isRejected ? 'Registration Not Approved' : 'Account Unavailable'}
      subtitle="Institutional status notice regarding your StudentOS account."
      badge={isRejected ? 'Application Rejected' : 'Account Suspended'}
    >
      <div className="space-y-6 text-center py-2">
        <div className="mx-auto w-16 h-16 rounded-2xl bg-rose-50 border border-rose-200/80 flex items-center justify-center text-rose-600 shadow-sm">
          {isRejected ? <XCircle className="w-8 h-8" /> : <AlertTriangle className="w-8 h-8" />}
        </div>

        <div>
          <h3 className="text-base font-semibold text-slate-900">
            {isRejected ? 'Review Completed: Rejected' : 'Account Suspended'}
          </h3>
          <p className="mt-1 text-xs text-slate-500 leading-relaxed max-w-sm mx-auto">
            {isRejected
              ? 'Your student registration was reviewed by the administration and could not be approved at this time.'
              : 'Your account access has been temporarily suspended by an administrator.'}
          </p>
        </div>

        <div className="p-4 rounded-xl bg-rose-50/70 border border-rose-200 text-left text-xs space-y-2">
          <span className="font-semibold text-rose-900 block">Reason Provided:</span>
          <p className="text-rose-800 leading-relaxed font-mono text-[11px] bg-white p-2.5 rounded-lg border border-rose-200/80">
            {reason}
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-left text-xs space-y-1.5 text-slate-600">
          <div className="flex items-center gap-2 text-slate-800 font-semibold">
            <Building2 className="w-4 h-4 text-slate-500" />
            <span>Next Steps</span>
          </div>
          <p className="text-[11px] text-slate-500 leading-relaxed">
            If you believe this determination was made in error or wish to provide additional verification documents, please contact the college administrative office with your student ID.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="lg"
          icon={ArrowLeft}
          onClick={() => onNavigate('login')}
          className="w-full justify-center rounded-xl"
        >
          Return to Sign In
        </Button>
      </div>
    </AuthLayout>
  );
}

export default AccountStatusPage;
