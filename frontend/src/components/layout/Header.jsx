import React from 'react';
import { Menu, Sparkles, Plus, Upload } from 'lucide-react';
import { Button } from '../ui/Button.jsx';

export function Header({
  activeTab,
  onOpenSidebar,
  onOpenChat,
  onOpenDocUpload,
}) {
  const getTabTitle = () => {
    switch (activeTab) {
      case 'dashboard':
        return 'Dashboard';
      case 'chat':
        return 'AI Assistant';
      case 'documents':
        return 'My Documents';
      default:
        return 'StudentOS';
    }
  };

  return (
    <header className="h-16 bg-white border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30">
      {/* Left: Mobile Menu & Current Page Title */}
      <div className="flex items-center space-x-3">
        <button
          onClick={onOpenSidebar}
          className="p-2 -ml-2 rounded-lg text-slate-500 hover:text-slate-700 hover:bg-slate-100 lg:hidden cursor-pointer"
          aria-label="Toggle navigation"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div>
          <h1 className="text-base sm:text-lg font-semibold text-slate-900 tracking-tight">
            {getTabTitle()}
          </h1>
        </div>
      </div>

      {/* Right: Quick Action Buttons */}
      <div className="flex items-center space-x-2.5">
        {activeTab !== 'chat' && (
          <Button
            size="sm"
            variant="outline"
            icon={Sparkles}
            onClick={onOpenChat}
            className="text-xs"
          >
            Ask Assistant
          </Button>
        )}

        {activeTab !== 'documents' && onOpenDocUpload && (
          <Button
            size="sm"
            variant="primary"
            icon={Upload}
            onClick={onOpenDocUpload}
            className="text-xs"
          >
            Upload PDF
          </Button>
        )}
      </div>
    </header>
  );
}

export default Header;
