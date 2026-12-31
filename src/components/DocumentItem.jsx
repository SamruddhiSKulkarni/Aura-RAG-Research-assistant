export default function DocumentItem({ doc, isSelected, onToggle, onDelete }) {
  return (
    <div 
      style={{ 
        background: isSelected ? 'rgba(134, 57, 110, 0.22)' : 'rgba(29, 53, 109, 0.16)', 
        border: isSelected ? '1px solid rgba(194, 62, 115, 0.55)' : '1px solid rgba(82, 54, 111, 0.3)',
        borderRadius: 10, 
        padding: '10px 12px', 
        fontSize: 13, 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center',
        transition: 'transform 0.2s, border-color 0.2s, background 0.2s',
        cursor: 'pointer'
      }}
      onClick={() => onToggle(doc.id)}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, overflow: 'hidden' }}>
        <input 
          type="checkbox" 
          checked={isSelected} 
          readOnly 
          style={{ accentColor: 'rgb(194, 62, 115)', width: 14, height: 14, cursor: 'pointer' }}
        />
        <div style={{ overflow: 'hidden' }}>
          <div style={{ fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: '#f3f4f6' }}>
            {doc.name.endsWith('.pdf') ? '📕' : '📄'} {doc.name}
          </div>
          <div style={{ color: '#6b7280', fontSize: 11, marginTop: 2 }}>
            {doc.chunkCount} vector segments
          </div>
        </div>
      </div>
      <button 
        onClick={(e) => onDelete(doc.id, e)}
        style={{ 
          background: 'transparent', 
          border: 'none', 
          color: '#9ca3af', 
          cursor: 'pointer', 
          padding: 4, 
          opacity: 0.6, 
          transition: 'color 0.2s' 
        }}
        onMouseEnter={e => e.target.style.color = '#ef4444'}
        onMouseLeave={e => e.target.style.color = '#9ca3af'}
      >
        ✕
      </button>
    </div>
  );
}
