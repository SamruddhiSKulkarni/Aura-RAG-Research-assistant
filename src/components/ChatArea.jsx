import MarkdownMessage from '../MarkdownMessage';
import { SAMPLE_DOC_NAME, SAMPLE_STARTER_QUESTIONS } from '../utils/sampleDocument';

const GENERIC_STARTER_QUESTIONS = [
  'Summarize the key points from my uploaded documents.',
  'What are the main conclusions or recommendations?'
];

export default function ChatArea({
  messages,
  loading,
  parsing,
  documents,
  inputRef,
  sendQuery,
  isGuest,
  guestUploadsUsed,
  freeUploadLimit,
  onOpenAuth,
  onLoadSample,
  onTriggerUpload
}) {
  const hasSampleDoc = documents.some(d => d.name === SAMPLE_DOC_NAME);
  const starterQuestions = hasSampleDoc ? SAMPLE_STARTER_QUESTIONS : GENERIC_STARTER_QUESTIONS;
  const remainingUploads = Math.max(0, freeUploadLimit - guestUploadsUsed);

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: '#0a0c10', position: 'relative' }}>
      {/* Header */}
      <div style={{ padding: '16px 32px', borderBottom: '1px solid #1a1d24', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(10, 12, 16, 0.8)', backdropFilter: 'blur(12px)', position: 'sticky', top: 0, zIndex: 10 }}>
        <div>
          <div style={{ fontWeight: 600, color: '#e8eaf0', fontSize: 15 }}>Aura Research Assistant</div>
          <div style={{ fontSize: 12, color: '#6b7280' }}>In-browser Web Worker embeddings · Cosine vector search · Citation guardrails</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#10b981' }}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#10b981', boxShadow: '0 0 8px #10b981' }}></div>
            System Online
          </div>
          {isGuest && (
            <button
              onClick={() => onOpenAuth('manual')}
              style={{
                padding: '6px 12px',
                background: 'rgba(79, 142, 247, 0.14)',
                border: '1px solid rgba(79, 142, 247, 0.35)',
                color: '#93c5fd',
                borderRadius: 8,
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              Sign In
            </button>
          )}
        </div>
      </div>

      {/* Messages */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '32px', display: 'flex', flexDirection: 'column', gap: 24, scrollBehavior: 'smooth' }}>
        {messages.length === 0 ? (
          <div style={{ margin: 'auto', textAlign: 'center', color: '#9ca3af', maxWidth: 560, padding: '16px 0' }}>
            <div style={{ fontSize: 44, marginBottom: 12 }}>🔬</div>
            <h2 style={{ color: '#f3f4f6', margin: '0 0 10px 0', fontSize: 22, fontWeight: 600 }}>
              {documents.length === 0 ? 'Test the RAG Pipeline Instantly — No Sign-Up Required' : 'Sources Indexed & Ready'}
            </h2>
            <p style={{ fontSize: 14, lineHeight: 1.65, color: '#9ca3af', margin: '0 0 20px 0' }}>
              {documents.length === 0
                ? `Load the built-in sample architecture doc or upload up to ${freeUploadLimit} of your own PDF, TXT, or Markdown files (${remainingUploads} free remaining). Sign in only when you want unlimited cloud storage.`
                : 'Ask anything below or pick a starter prompt. Answers stream live with [Source N] citations and post-stream grounding checks.'}
            </p>

            <div style={{ display: 'flex', justifyContent: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 24 }}>
              <span style={{ fontSize: 11, padding: '4px 10px', borderRadius: 999, background: '#12141a', border: '1px solid #2a2d3a', color: '#cbd5e1' }}>
                ⚡ all-MiniLM-L6-v2 (Web Worker)
              </span>
              <span style={{ fontSize: 11, padding: '4px 10px', borderRadius: 999, background: '#12141a', border: '1px solid #2a2d3a', color: '#cbd5e1' }}>
                🔍 384-dim Vector Search
              </span>
              <span style={{ fontSize: 11, padding: '4px 10px', borderRadius: 999, background: '#12141a', border: '1px solid #2a2d3a', color: '#cbd5e1' }}>
                🛡️ Citation Guardrails
              </span>
            </div>

            {documents.length === 0 ? (
              <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
                <button
                  onClick={onLoadSample}
                  disabled={parsing}
                  style={{
                    padding: '10px 18px',
                    background: 'linear-gradient(135deg, #4f8ef7, #7c6cf7)',
                    color: '#fff',
                    border: 'none',
                    borderRadius: 10,
                    fontSize: 14,
                    fontWeight: 600,
                    cursor: parsing ? 'wait' : 'pointer',
                    opacity: parsing ? 0.7 : 1
                  }}
                >
                  {parsing ? 'Indexing Sample...' : '⚡ Try Sample Document'}
                </button>
                <button
                  onClick={onTriggerUpload}
                  disabled={parsing}
                  style={{
                    padding: '10px 18px',
                    background: '#1a1d24',
                    color: '#e5e7eb',
                    border: '1px solid #2a2d3a',
                    borderRadius: 10,
                    fontSize: 14,
                    fontWeight: 500,
                    cursor: parsing ? 'wait' : 'pointer'
                  }}
                >
                  📤 Upload Your Own File
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center' }}>
                {starterQuestions.map((q, idx) => (
                  <button
                    key={idx}
                    onClick={() => sendQuery(q)}
                    disabled={loading}
                    style={{
                      background: '#12141a',
                      border: '1px solid #2a2d3a',
                      color: '#e5e7eb',
                      padding: '10px 16px',
                      borderRadius: 10,
                      fontSize: 13,
                      cursor: loading ? 'not-allowed' : 'pointer',
                      maxWidth: 460,
                      width: '100%',
                      textAlign: 'left',
                      transition: 'border-color 0.2s'
                    }}
                  >
                    💬 {q}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          messages.map((msg, i) => (
            <div key={i} style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: msg.role === 'user' ? 'flex-end' : 'flex-start',
              animation: 'fadeIn 0.3s ease-out'
            }}>
              <div style={{
                maxWidth: '80%',
                padding: '16px 20px',
                borderRadius: 16,
                background: msg.role === 'user' ? 'linear-gradient(135deg, #4f8ef7, #7c6cf7)' : '#1a1d24',
                color: msg.role === 'user' ? '#fff' : '#e8eaf0',
                border: msg.role === 'user' ? 'none' : '1px solid #2a2d3a',
                borderBottomRightRadius: msg.role === 'user' ? 4 : 16,
                borderBottomLeftRadius: msg.role === 'user' ? 16 : 4,
                boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
              }}>
                {msg.role === 'user' ? (
                  <div style={{ lineHeight: 1.6, fontSize: 15 }}>{msg.content}</div>
                ) : (
                  <MarkdownMessage content={msg.content} />
                )}
              </div>

              {msg.unbacked && (
                <div style={{
                  marginTop: 8,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: 12,
                  background: 'rgba(245, 158, 11, 0.12)',
                  border: '1px solid rgba(245, 158, 11, 0.35)',
                  color: '#fbbf24',
                  padding: '6px 12px',
                  borderRadius: 8,
                  maxWidth: '80%'
                }}>
                  <span>⚠️</span>
                  <span><strong>Guardrail Alert:</strong> This answer was generated without direct grounding citations in your uploaded sources and may be unverified.</span>
                </div>
              )}

              {msg.sources && msg.sources.length > 0 && (
                <div style={{ marginTop: 8, display: 'flex', gap: 6, flexWrap: 'wrap', maxWidth: '80%' }}>
                  {msg.sources.map((s, idx) => (
                    <div key={idx} style={{ fontSize: 11, background: '#12141a', border: '1px solid #2a2d3a', padding: '4px 8px', borderRadius: 4, color: '#9ca3af' }}>
                      📄 {s.docName} ({(s.score * 100).toFixed(0)}%)
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
        {loading && (
          <div style={{ display: 'flex', gap: 8, padding: '16px 20px', background: '#1a1d24', borderRadius: 16, width: 'fit-content', border: '1px solid #2a2d3a', borderBottomLeftRadius: 4 }}>
            <div className="dot-typing"></div>
          </div>
        )}
      </div>

      {/* Input */}
      <div style={{ padding: '24px 32px', background: 'linear-gradient(to top, #0a0c10 80%, transparent)' }}>
        <div style={{
          display: 'flex',
          background: '#12141a',
          border: '1px solid #2a2d3a',
          borderRadius: 12,
          padding: '8px 16px',
          boxShadow: '0 8px 24px rgba(0,0,0,0.2)',
          transition: 'border-color 0.2s'
        }}>
          <input
            ref={inputRef}
            type="text"
            placeholder="Ask a question about your documents..."
            onKeyDown={e => e.key === 'Enter' && sendQuery()}
            disabled={loading}
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              color: '#e8eaf0',
              outline: 'none',
              fontSize: 15,
              padding: '8px 0'
            }}
          />
          <button
            onClick={() => sendQuery()}
            disabled={loading}
            style={{
              background: loading ? '#374151' : 'linear-gradient(135deg, #4f8ef7, #7c6cf7)',
              color: '#fff',
              border: 'none',
              borderRadius: 8,
              padding: '8px 16px',
              fontWeight: 600,
              cursor: loading ? 'not-allowed' : 'pointer',
              marginLeft: 12,
              transition: 'opacity 0.2s',
              opacity: loading ? 0.7 : 1
            }}
          >
            {loading ? 'Thinking...' : 'Send'}
          </button>
        </div>
      </div>

      <style>{`
        .dot-typing {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background-color: #6b7280;
          box-shadow: 12px 0 0 0 #6b7280, 24px 0 0 0 #6b7280;
          animation: dot-typing 1.5s infinite linear;
          margin-right: 24px;
        }
        @keyframes dot-typing {
          0% { box-shadow: 12px 0 0 0 #6b7280, 24px 0 0 0 #6b7280; }
          16.667% { background-color: #e5e7eb; box-shadow: 12px 0 0 0 #6b7280, 24px 0 0 0 #6b7280; }
          33.333% { background-color: #6b7280; box-shadow: 12px 0 0 0 #e5e7eb, 24px 0 0 0 #6b7280; }
          50% { background-color: #6b7280; box-shadow: 12px 0 0 0 #6b7280, 24px 0 0 0 #e5e7eb; }
          66.667% { background-color: #6b7280; box-shadow: 12px 0 0 0 #6b7280, 24px 0 0 0 #6b7280; }
          100% { box-shadow: 12px 0 0 0 #6b7280, 24px 0 0 0 #6b7280; }
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
