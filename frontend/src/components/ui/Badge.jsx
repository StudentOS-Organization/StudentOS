import React from 'react';

const VARIANT_STYLES = {
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  primary: 'bg-indigo-50 text-indigo-700 border-indigo-200/60',
  success: 'bg-emerald-50 text-emerald-700 border-emerald-200/60',
  warning: 'bg-amber-50 text-amber-700 border-amber-200/60',
  info: 'bg-sky-50 text-sky-700 border-sky-200/60',
};

export function Badge({ children, variant = 'neutral', className = '' }) {
  const variantClass = VARIANT_STYLES[variant] || VARIANT_STYLES.neutral;
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border ${variantClass} ${className}`}
    >
      {children}
    </span>
  );
}

