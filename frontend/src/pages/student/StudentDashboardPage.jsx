import React, { useState } from 'react';
import {
  LayoutDashboard,
  Sparkles,
  FileText,
  User,
} from 'lucide-react';
import { StudentOverview } from '../../components/student/StudentOverview.jsx';
import { StudentProfileView } from '../../components/student/StudentProfileView.jsx';
import { ChatPage } from '../../components/chat/ChatPage.jsx';
import { DocumentsPage } from '../DocumentsPage.jsx';

export function StudentDashboardPage({
  initialTab = 'overview',
  initialPrompt = '',
  initialDoc = null,
  onClearPrompt = () => {},
}) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [chatPrompt, setChatPrompt] = useState(initialPrompt);
  const [chatDoc, setChatDoc] = useState(initialDoc);

  const handleLaunchPrompt = (prompt) => {
    setChatPrompt(prompt);
    setActiveTab('chat');
  };

  const handleChatWithDoc = (doc) => {
    setChatDoc(doc);
    setChatPrompt(`Summarize key requirements and deadlines from "${doc.title || doc.originalFilename}".`);
    setActiveTab('chat');
  };

  const navTabs = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'chat', label: 'AI Study Assistant', icon: Sparkles },
    { id: 'resources', label: 'College Notices & Documents', icon: FileText },
    { id: 'profile', label: 'Student Profile', icon: User },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-7 lg:p-8">
      {/* Tab Switcher Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200/80 pb-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">Student Workspace</h2>
          <p className="text-xs text-slate-500">
            Official department notices, academic resources, and your AI assistant.
          </p>
        </div>

        <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200/90 shadow-2xs overflow-x-auto">
          {navTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Render Active View */}
      {activeTab === 'overview' && (
        <StudentOverview
          onLaunchPrompt={handleLaunchPrompt}
          onOpenResources={() => setActiveTab('resources')}
        />
      )}

      {activeTab === 'chat' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 sm:p-6 min-h-[600px]">
          <ChatPage
            initialPrompt={chatPrompt}
            initialDoc={chatDoc}
            onClearInitialPrompt={() => {
              setChatPrompt('');
              setChatDoc(null);
              onClearPrompt();
            }}
          />
        </div>
      )}

      {activeTab === 'resources' && (
        <DocumentsPage onChatWithDoc={handleChatWithDoc} />
      )}

      {activeTab === 'profile' && <StudentProfileView />}
    </div>
  );
}

export default StudentDashboardPage;
