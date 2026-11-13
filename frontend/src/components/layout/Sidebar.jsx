import React from 'react';
import {
  GraduationCap,
  LayoutDashboard,
  Sparkles,
  FileText,
  CheckCircle2,
  AlertCircle,
  X,
} from 'lucide-react';

export function Sidebar({
  activeTab,
  onSelectTab,
  isOpen,
  onClose,
  backendConnected,
  aiStatus,
}) {
  const navItems = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: LayoutDashboard,
    },
    {
      id: 'chat',
      label: 'AI Assistant',
      icon: Sparkles,
    },
    {
      id: 'documents',
      label: 'My Documents',
      icon: FileText,
    },
  ];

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
              <p className="text-[11px] text-slate-400 font-normal">AI Student Assistant</p>
            </div>
          </div>

          {/* Close button on mobile */}
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 lg:hidden cursor-pointer"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Simplified Navigation */}
        <div className="flex-1 px-3 py-4 space-y-1">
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
                    ? 'bg-indigo-50 text-indigo-700 font-semibold'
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

        {/* AI & Backend Connection Status */}
        <div className="p-3 border-t border-slate-100 bg-slate-50/70">
          <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-xs space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-600 font-medium">Local AI</span>
              {aiStatus?.connected ? (
                <span className="inline-flex items-center text-[10px] text-emerald-700 font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mr-1 animate-pulse" />
                  qwen3:4b
                </span>
              ) : backendConnected ? (
                <span className="text-[10px] text-amber-600 font-medium">Connecting...</span>
              ) : (
                <span className="inline-flex items-center text-[10px] text-slate-400 font-medium">
                  <AlertCircle className="w-3 h-3 mr-1 text-slate-400" />
                  Offline
                </span>
              )}
            </div>

            <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-100">
              <span>RAG Engine</span>
              <span className="text-slate-500 font-medium">nomic-embed</span>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;
