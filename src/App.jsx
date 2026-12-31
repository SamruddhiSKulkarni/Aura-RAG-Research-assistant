import { useRef, useState } from 'react';
import { useAuraState } from './hooks/useAuraState';
import Sidebar from './components/Sidebar';
import ChatArea from './components/ChatArea';
import Auth from './Auth';

export default function App({ session }) {
  const auraState = useAuraState(session);
  const fileInputRef = useRef(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const handleTriggerUpload = () => {
    if (auraState.isGuest && auraState.guestUploadsUsed >= auraState.freeUploadLimit) {
      auraState.openAuthModal('limit_reached');
      return;
    }
    fileInputRef.current?.click();
  };

  return (
    <div style={{
      display: 'flex',
      height: '100vh',
      background: 'radial-gradient(circle at 85% 15%, rgba(194, 62, 115, 0.12), transparent 45%), radial-gradient(circle at 15% 85%, rgba(29, 53, 109, 0.25), transparent 50%), #090b16',
      fontFamily: 'system-ui, sans-serif'
    }}>
      <Sidebar
        documents={auraState.documents}
        parsing={auraState.parsing}
        progress={auraState.progress}
        selectedDocuments={auraState.selectedDocuments}
        handleUpload={auraState.handleUpload}
        handleDelete={auraState.handleDelete}
        toggleDocumentSelection={auraState.toggleDocumentSelection}
        signOut={auraState.signOut}
        session={session}
        isGuest={auraState.isGuest}
        guestUploadsUsed={auraState.guestUploadsUsed}
        freeUploadLimit={auraState.freeUploadLimit}
        onOpenAuth={auraState.openAuthModal}
        fileInputRef={fileInputRef}
        isOpen={sidebarOpen}
      />
      <ChatArea
        messages={auraState.messages}
        loading={auraState.loading}
        parsing={auraState.parsing}
        documents={auraState.documents}
        inputRef={auraState.inputRef}
        sendQuery={auraState.sendQuery}
        isGuest={auraState.isGuest}
        guestUploadsUsed={auraState.guestUploadsUsed}
        freeUploadLimit={auraState.freeUploadLimit}
        onOpenAuth={auraState.openAuthModal}
        onLoadSample={auraState.loadSampleDocument}
        onTriggerUpload={handleTriggerUpload}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen(prev => !prev)}
      />
      {auraState.authModalOpen && (
        <Auth
          isModal
          onClose={auraState.closeAuthModal}
          reason={auraState.authModalReason}
          freeUploadLimit={auraState.freeUploadLimit}
        />
      )}
    </div>
  );
}
