import React, { useState, useEffect } from 'react';
import { Sidebar } from './components/layout/Sidebar.jsx';
import { Header } from './components/layout/Header.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { ChatPage } from './components/chat/ChatPage.jsx';
import { DocumentsPage } from './pages/DocumentsPage.jsx';
import { UploadDocumentModal } from './components/documents/UploadDocumentModal.jsx';
import { checkBackendHealth } from './services/api.js';

export function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [backendConnected, setBackendConnected] = useState(null);
  const [aiStatus, setAiStatus] = useState(null);
  const [isGlobalUploadOpen, setIsGlobalUploadOpen] = useState(false);

  // States for cross-page navigation to Chat
  const [pendingPrompt, setPendingPrompt] = useState('');
  const [pendingDoc, setPendingDoc] = useState(null);

  // Verify real backend health check on mount
  useEffect(() => {
    let isMounted = true;
    checkBackendHealth().then((res) => {
      if (isMounted) {
        setBackendConnected(res.connected);
        if (res.data?.ai) {
          setAiStatus(res.data.ai);
        }
      }
    });

    const interval = setInterval(() => {
      checkBackendHealth().then((res) => {
        if (isMounted) {
          setBackendConnected(res.connected);
          if (res.data?.ai) {
            setAiStatus(res.data.ai);
          }
        }
      });
    }, 15000);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  // Handlers for switching views and forwarding intent
  const handleLaunchPrompt = (prompt) => {
    setPendingPrompt(prompt);
    setActiveTab('chat');
  };

  const handleChatWithDoc = (doc) => {
    setPendingDoc(doc);
    setPendingPrompt(`Summarize the key information and deadlines from "${doc.title || doc.originalFilename}".`);
    setActiveTab('chat');
  };

  const renderActiveView = () => {
    switch (activeTab) {
      case 'dashboard':
        return (
          <DashboardPage
            onLaunchPrompt={handleLaunchPrompt}
            onOpenChat={() => setActiveTab('chat')}
            onOpenUploadModal={() => setIsGlobalUploadOpen(true)}
          />
        );
      case 'chat':
        return (
          <ChatPage
            initialPrompt={pendingPrompt}
            initialDoc={pendingDoc}
            onClearInitialPrompt={() => {
              setPendingPrompt('');
              setPendingDoc(null);
            }}
          />
        );
      case 'documents':
        return (
          <DocumentsPage
            onChatWithDoc={handleChatWithDoc}
            isUploadModalOpenInitially={false}
          />
        );
      default:
        return (
          <DashboardPage
            onLaunchPrompt={handleLaunchPrompt}
            onOpenChat={() => setActiveTab('chat')}
            onOpenUploadModal={() => setIsGlobalUploadOpen(true)}
          />
        );
    }
  };

  return (
    <div className="flex h-screen bg-[#f8fafc] text-slate-900 font-sans antialiased overflow-hidden">
      {/* Left Sidebar (Only Dashboard, AI Assistant, My Documents) */}
      <Sidebar
        activeTab={activeTab}
        onSelectTab={(tab) => setActiveTab(tab)}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        backendConnected={backendConnected}
        aiStatus={aiStatus}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Header */}
        <Header
          activeTab={activeTab}
          onOpenSidebar={() => setIsSidebarOpen(true)}
          onOpenChat={() => setActiveTab('chat')}
          onOpenDocUpload={() => setIsGlobalUploadOpen(true)}
        />

        {/* Scrollable View Content */}
        <main className="flex-1 overflow-y-auto">
          {renderActiveView()}
        </main>
      </div>

      {/* Global Upload Modal triggered from Dashboard Quick Action or Header */}
      <UploadDocumentModal
        isOpen={isGlobalUploadOpen}
        onClose={() => setIsGlobalUploadOpen(false)}
        onUploadSuccess={(newDoc) => {
          setActiveTab('documents');
        }}
      />
    </div>
  );
}

export default App;
