import React from 'react';
import {
  GraduationCap,
  LayoutDashboard,
  Sparkles,
  FileText,
  Users,
  Briefcase,
  Building2,
  ShieldCheck,
  Upload,
  User,
  LogOut,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';

export function Sidebar({
  activeTab,
  onSelectTab,
  isOpen,
  onClose,
  backendConnected,
  aiStatus,
}) {
  const { user, logout } = useAuth();
  const role = user?.role || 'student';

  const getNavItems = () => {
    if (role === 'admin') {
      return [
        { id: 'admin', label: 'Admin Portal', icon: ShieldCheck },
      ];
    }
    if (role === 'staff') {
      return [
        { id: 'staff', label: 'Staff Workspace', icon: Briefcase },
      ];
    }
    return [
      { id: 'dashboard', label: 'Student Workspace', icon: LayoutDashboard },
    ];
  };

  const navItems = getNavItems();
  const checkingStatus = backendConnected === null;
  const assistantReady = Boolean(backendConnected && aiStatus?.connected);
  const documentSearchReady = Boolean(backendConnected && aiStatus?.ragReady);

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-40 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 ease-in-out lg:translate-x-0 lg:static lg:z-auto ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="h-16 px-5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white shadow-xs">
              <GraduationCap className="w-4 h-4" />
            </div>
            <div>
              <span className="font-semibold text-slate-900 tracking-tight text-base">StudentOS</span>
              <p className="text-[10px] text-slate-400 font-normal">AI College Assistant</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 lg:hidden cursor-pointer"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav aria-label="Main navigation" className="flex-1 px-3 py-6">
          <p className="px-3.5 mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">
            {role === 'admin' ? 'Administration' : role === 'staff' ? 'Department Staff' : 'Student Portal'}
          </p>
          <div className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    onSelectTab(item.id);
                    if (onClose) onClose();
                  }}
                  className={`w-full flex items-center px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-indigo-50 text-indigo-700 font-semibold shadow-[inset_2px_0_0_#4f46e5]'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 mr-3 shrink-0 ${
                      isActive ? 'text-indigo-600' : 'text-slate-400'
                    }`}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* User Badge & Telemetry Footer */}
        <div className="border-t border-slate-100 bg-slate-50/70 p-3.5 space-y-3">
          {/* AI Telemetry */}
          <div className="rounded-xl border border-slate-200 bg-white p-3 text-[10px]">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-700">AI Assistant (qwen3:4b)</span>
              <span className={`inline-flex items-center gap-1 font-medium ${checkingStatus ? 'text-slate-400' : assistantReady ? 'text-emerald-700' : 'text-rose-600'}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${checkingStatus ? 'bg-slate-300' : assistantReady ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                {checkingStatus ? 'Checking' : assistantReady ? 'Ready' : 'Offline'}
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-slate-100 pt-1.5 text-slate-500">
              <span>Vector Search</span>
              <span className={`font-medium ${checkingStatus ? 'text-slate-400' : documentSearchReady ? 'text-emerald-700' : 'text-slate-500'}`}>
                {checkingStatus ? 'Checking' : !backendConnected ? 'Offline' : documentSearchReady ? 'Ready' : 'Unavailable'}
              </span>
            </div>
          </div>

          {/* User Sign Out */}
          {user && (
            <button
              onClick={logout}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-slate-600 hover:text-rose-600 hover:bg-rose-50 rounded-xl border border-slate-200 bg-white transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          )}
        </div>
      </aside>
    </>
  );
}

export default Sidebar;
