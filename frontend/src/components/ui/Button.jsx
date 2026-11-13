import React from 'react';

const VARIANTS = {
  primary: 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs border border-transparent disabled:bg-indigo-400',
  secondary: 'bg-slate-100 hover:bg-slate-200 text-slate-800 border border-transparent disabled:bg-slate-50 disabled:text-slate-400',
  outline: 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 disabled:bg-slate-50 disabled:text-slate-400',
  ghost: 'bg-transparent hover:bg-slate-100 text-slate-700 border border-transparent disabled:text-slate-300',
  danger: 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200',
};

const SIZES = {
  xs: 'px-2 py-1 text-xs rounded-md font-medium',
  sm: 'px-2.5 py-1.5 text-xs rounded-lg font-medium',
  md: 'px-3.5 py-2 text-sm rounded-lg font-medium',
  lg: 'px-4 py-2.5 text-sm rounded-lg font-medium',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  disabled = false,
  loading = false,
  icon: Icon,
  iconPosition = 'left',
  ...props
}) {
  const variantClasses = VARIANTS[variant] || VARIANTS.primary;
  const sizeClasses = SIZES[size] || SIZES.md;

  return (
    <button
      className={`inline-flex items-center justify-center transition-colors duration-150 cursor-pointer disabled:cursor-not-allowed select-none ${variantClasses} ${sizeClasses} ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? (
        <span className="inline-block w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin mr-2" />
      ) : (
        Icon && iconPosition === 'left' && <Icon className="w-4 h-4 mr-1.5 shrink-0" />
      )}
      {children}
      {!loading && Icon && iconPosition === 'right' && <Icon className="w-4 h-4 ml-1.5 shrink-0" />}
    </button>
  );
}

