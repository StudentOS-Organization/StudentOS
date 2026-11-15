import React from 'react';
import { GraduationCap, ShieldCheck } from 'lucide-react';

export function AuthLayout({
  title,
  subtitle,
  children,
  badge = 'Official Portal',
  footer = null,
}) {
  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col justify-center py-10 sm:px-6 lg:px-8 relative overflow-hidden">
      {/* Background subtle decorative blobs */}
      <div className="pointer-events-none absolute -top-40 -right-40 w-96 h-96 bg-indigo-100 rounded-full blur-3xl opacity-60" />
      <div className="pointer-events-none absolute -bottom-40 -left-40 w-96 h-96 bg-violet-100 rounded-full blur-3xl opacity-60" />

      {/* Brand Header */}
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center relative z-10">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-indigo-600 text-white shadow-md shadow-indigo-600/20 mb-3">
          <GraduationCap className="w-6 h-6" />
        </div>
        <div className="flex items-center justify-center gap-1.5 mb-1">
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">StudentOS</h1>
          <span className="text-[10px] font-semibold uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-200/80 px-2 py-0.5 rounded-full">
            {badge}
          </span>
        </div>
        <p className="text-xs text-slate-500 font-medium">AI-Powered College Knowledge and Action Assistant</p>
      </div>

      {/* Main Form Card */}
      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md relative z-10 px-4 sm:px-0">
        <div className="bg-white py-8 px-6 shadow-sm border border-slate-200/90 rounded-2xl sm:px-10">
          <div className="mb-6">
            <h2 className="text-lg font-semibold text-slate-900 tracking-tight">{title}</h2>
            {subtitle && <p className="mt-1 text-xs text-slate-500 leading-relaxed">{subtitle}</p>}
          </div>

          {children}
        </div>

        {footer && <div className="mt-4 text-center text-xs text-slate-500">{footer}</div>}

        <div className="mt-6 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
          <span>Secured with JWT and Department Role-Based Isolation</span>
        </div>
      </div>
    </div>
  );
}

export default AuthLayout;
