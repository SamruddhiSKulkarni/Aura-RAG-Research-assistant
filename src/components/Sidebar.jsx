import DocumentItem from './DocumentItem';

export default function Sidebar({
  documents,
  parsing,
  progress,
  selectedDocuments,
  handleUpload,
  handleDelete,
  toggleDocumentSelection,
  signOut,
  session,
  isGuest,
  guestUploadsUsed,
  freeUploadLimit,
  onOpenAuth,
  fileInputRef
}) {
  const remainingUploads = Math.max(0, freeUploadLimit - guestUploadsUsed);
  const limitReached = isGuest && remainingUploads === 0;
  const usagePercent = Math.min(100, (guestUploadsUsed / freeUploadLimit) * 100);

  const handleDropzoneClick = (e) => {
    if (limitReached) {
      e.preventDefault();
      onOpenAuth('limit_reached');
    }
  };

  return (
    <div style={{
      width: 280,
      background: '#12141a',
      borderRight: '1px solid #2a2d3a',
      display: 'flex',
      flexDirection: 'column',
      padding: '24px 20px',
      boxSizing: 'border-box'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ fontSize: 24 }}>🔬</div>
          <div style={{ fontWeight: 600, fontSize: 18, color: '#e8eaf0', letterSpacing: '-0.02em' }}>Aura</div>
        </div>
        {isGuest && (
          <span style={{
            fontSize: 11,
            fontWeight: 600,
            padding: '3px 8px',
            borderRadius: 999,
            background: 'rgba(79, 142, 247, 0.14)',
            color: '#93c5fd',
            border: '1px solid rgba(79, 142, 247, 0.3)'
          }}>
            Free Preview
          </span>
        )}
      </div>

      <label
        onClick={handleDropzoneClick}
        style={{
          border: limitReached
            ? '1px dashed rgba(245, 158, 11, 0.45)'
            : '1px dashed rgba(255,255,255,0.15)',
          borderRadius: 12,
          padding: '20px 12px',
          textAlign: 'center',
          cursor: parsing ? 'wait' : 'pointer',
          fontSize: 13,
          color: parsing ? '#fbbf24' : '#9ca3af',
          transition: 'all 0.2s',
          background: limitReached ? 'rgba(245, 158, 11, 0.05)' : 'rgba(255,255,255,0.02)'
        }}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".txt,.md,.pdf"
          onChange={handleUpload}
          style={{ display: 'none' }}
          disabled={parsing || limitReached}
        />
        {parsing ? (
          <div style={{ animation: 'pulse 1.5s infinite' }}>
            ⏳ <span style={{ fontWeight: 500 }}>{progress || 'Thinking...'}</span>
            <style>{`@keyframes pulse { 0% { opacity: 0.6; } 50% { opacity: 1; } 100% { opacity: 0.6; } }`}</style>
          </div>
        ) : limitReached ? (
          <>
            <div style={{ fontSize: 20, marginBottom: 4 }}>🔒</div>
            <div style={{ fontWeight: 600, color: '#fbbf24' }}>Free Limit Reached</div>
            <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 2 }}>
              Sign in for unlimited uploads
            </div>
          </>
        ) : (
          <>
            <div style={{ fontSize: 20, marginBottom: 4 }}>📤</div>
            <div style={{ fontWeight: 500, color: '#e5e7eb' }}>Upload Source</div>
            <div style={{ fontSize: 11, color: '#6b7280' }}>PDF, TXT, or Markdown</div>
            {isGuest && (
              <div style={{ fontSize: 11, color: '#93c5fd', marginTop: 6 }}>
                {remainingUploads} of {freeUploadLimit} free uploads left
              </div>
            )}
          </>
        )}
      </label>

      <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
        {documents.map(doc => (
          <DocumentItem
            key={doc.id}
            doc={doc}
            isSelected={selectedDocuments.has(doc.id)}
            onToggle={toggleDocumentSelection}
            onDelete={handleDelete}
          />
        ))}
        {documents.length === 0 && !parsing && (
          <div style={{ fontSize: 12, color: '#4b5563', textAlign: 'center', padding: '20px 0', fontStyle: 'italic' }}>
            No sources uploaded yet
          </div>
        )}
      </div>

      <div style={{ marginTop: 'auto', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: 16 }}>
        {isGuest ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 10, padding: '10px 12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#9ca3af', marginBottom: 6 }}>
                <span>Free Uploads</span>
                <span style={{ color: limitReached ? '#fbbf24' : '#e5e7eb', fontWeight: 600 }}>
                  {guestUploadsUsed} / {freeUploadLimit}
                </span>
              </div>
              <div style={{ height: 5, background: '#1f2430', borderRadius: 999, overflow: 'hidden' }}>
                <div style={{
                  width: `${usagePercent}%`,
                  height: '100%',
                  background: limitReached ? '#f59e0b' : 'linear-gradient(90deg, #4f8ef7, #7c6cf7)',
                  transition: 'width 0.3s ease'
                }} />
              </div>
            </div>
            <button
              onClick={() => onOpenAuth('manual')}
              style={{
                width: '100%',
                padding: '9px 12px',
                background: 'linear-gradient(135deg, #4f8ef7, #7c6cf7)',
                border: 'none',
                color: '#fff',
                borderRadius: 8,
                cursor: 'pointer',
                fontSize: 13,
                fontWeight: 600
              }}
            >
              Sign In / Save Work
            </button>
          </div>
        ) : (
          <>
            <div style={{ fontSize: 12, color: '#9ca3af', marginBottom: 8, overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {session.user.email}
            </div>
            <button
              onClick={signOut}
              style={{ width: '100%', padding: '8px', background: 'transparent', border: '1px solid #374151', color: '#d1d5db', borderRadius: 6, cursor: 'pointer', fontSize: 13, transition: 'background 0.2s' }}
              onMouseEnter={e => e.target.style.background = '#374151'}
              onMouseLeave={e => e.target.style.background = 'transparent'}
            >
              Sign Out
            </button>
          </>
        )}
      </div>
    </div>
  );
}
