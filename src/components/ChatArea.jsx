import MarkdownMessage from '../MarkdownMessage';
import { SAMPLE_DOC_NAME, SAMPLE_STARTER_QUESTIONS } from '../utils/sampleDocument';

const GENERIC_STARTER_QUESTIONS = [
  'Explain this paper simply (TL;DR + main idea).',
  'Visualize the method or pipeline as a diagram.',
  'Break down the key jargon, results, and limitations.'
];

const QUICK_PAPER_ACTIONS = [
  { label: '✨ Explain Simply', prompt: 'Explain this paper in simple plain English with a TL;DR and an analogy.' },
  { label: '🗺️ Visualize Pipeline', prompt: 'Visualize the architecture or methodology of this paper as a step-by-step Mermaid flowchart and explain each step simply.' },
  { label: '📖 Break Down Jargon', prompt: 'List the hardest technical terms or concepts in this paper and explain each one in simple words.' },
  { label: '📊 Results & Limits', prompt: 'Summarize the key results in a table and list the main limitations or failure modes.' }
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
  onTriggerUpload,
  sidebarOpen = true,
  onToggleSidebar
}) {
  const hasSampleDoc = documents.some(d => d.name === SAMPLE_DOC_NAME);
  const starterQuestions = hasSampleDoc ? SAMPLE_STARTER_QUESTIONS : GENERIC_STARTER_QUESTIONS;
  const remainingUploads = Math.max(0, freeUploadLimit - guestUploadsUsed);

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: 'transparent', position: 'relative' }}>
      {/* Header */}
      <div style={{ padding: '16px 32px', borderBottom: '1px solid rgba(82, 54, 111, 0.32)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(14, 18, 34, 0.78)', backdropFilter: 'blur(14px)', position: 'sticky', top: 0, zIndex: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {onToggleSidebar && (
            <button
              onClick={onToggleSidebar}
              title={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
              aria-label="Toggle sidebar"
              style={{
                background: 'rgba(29, 53, 109, 0.35)',
                border: '1px solid rgba(134, 57, 110, 0.45)',
                color: '#f3e8ff',
                borderRadius: 8,
                width: 34,
                height: 34,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                fontSize: 16,
                flexShrink: 0
              }}
            >
              {sidebarOpen ? '◧' : '☰'}
            </button>
          )}
          <div>
            <div style={{ fontWeight: 600, color: '#f3f4f6', fontSize: 15 }}>Aura Research Assistant</div>
            <div style={{ fontSize: 12, color: '#9ca3af' }}>In-browser Web Worker embeddings · Page-aware RAG · Visual flowcharts</div>
          </div>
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
                background: 'rgba(134, 57, 110, 0.25)',
                border: '1px solid rgba(194, 62, 115, 0.5)',
                color: '#f3b8d0',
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
              {documents.length === 0 ? 'Understand Any Research Paper — Simply & Visually' : 'Paper Indexed & Ready'}
            </h2>
            <p style={{ fontSize: 14, lineHeight: 1.65, color: '#9ca3af', margin: '0 0 20px 0' }}>
              {documents.length === 0
                ? `Load the built-in sample paper or upload up to ${freeUploadLimit} of your own PDFs (${remainingUploads} free remaining) to get plain-English explanations and visual flowcharts.`
                : 'Pick a starter prompt or use the quick explainer buttons below. Every explanation stays grounded in your paper with [Source N] citations.'}
            </p>

            <div style={{ display: 'flex', justifyContent: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 24 }}>
              <span style={{ fontSize: 11, padding: '4px 10px', borderRadius: 999, background: 'rgba(29, 53, 109, 0.35)', border: '1px solid rgba(82, 54, 111, 0.5)', color: '#e2e8f0' }}>
                ⚡ all-MiniLM-L6-v2 (Web Worker)
              </span>
              <span style={{ fontSize: 11, padding: '4px 10px', borderRadius: 999, background: 'rgba(82, 54, 111, 0.3)', border: '1px solid rgba(134, 57, 110, 0.5)', color: '#e2e8f0' }}>
                🔍 384-dim Vector Search
              </span>
              <span style={{ fontSize: 11, padding: '4px 10px', borderRadius: 999, background: 'rgba(134, 57, 110, 0.25)', border: '1px solid rgba(194, 62, 115, 0.5)', color: '#f3b8d0' }}>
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
                    background: 'linear-gradient(135deg, rgb(29, 53, 109), rgb(82, 54, 111), rgb(134, 57, 110), rgb(194, 62, 115))',
                    color: '#fff',
                    border: 'none',
                    borderRadius: 10,
                    fontSize: 14,
                    fontWeight: 600,
                    cursor: parsing ? 'wait' : 'pointer',
                    opacity: parsing ? 0.7 : 1,
                    boxShadow: '0 6px 20px rgba(194, 62, 115, 0.28)'
                  }}
                >
                  {parsing ? 'Indexing Sample...' : '⚡ Try Sample Document'}
                </button>
                <button
                  onClick={onTriggerUpload}
                  disabled={parsing}
                  style={{
                    padding: '10px 18px',
                    background: 'rgba(29, 53, 109, 0.25)',
                    color: '#e5e7eb',
                    border: '1px solid rgba(134, 57, 110, 0.45)',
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
                      background: 'rgba(29, 53, 109, 0.22)',
                      border: '1px solid rgba(134, 57, 110, 0.4)',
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
                background: msg.role === 'user'
                  ? 'linear-gradient(135deg, rgb(29, 53, 109), rgb(82, 54, 111), rgb(134, 57, 110), rgb(194, 62, 115))'
                  : 'rgba(20, 23, 43, 0.92)',
                color: msg.role === 'user' ? '#fff' : '#e8eaf0',
                border: msg.role === 'user' ? 'none' : '1px solid rgba(82, 54, 111, 0.4)',
                borderBottomRightRadius: msg.role === 'user' ? 4 : 16,
                borderBottomLeftRadius: msg.role === 'user' ? 16 : 4,
                boxShadow: msg.role === 'user' ? '0 6px 18px rgba(194, 62, 115, 0.22)' : '0 4px 12px rgba(0,0,0,0.18)'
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
      <div style={{ padding: '16px 32px 24px', background: 'linear-gradient(to top, #090b16 80%, transparent)' }}>
        {documents.length > 0 && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
            {QUICK_PAPER_ACTIONS.map((action, idx) => (
              <button
                key={idx}
                onClick={() => sendQuery(action.prompt)}
                disabled={loading}
                style={{
                  background: 'rgba(29, 53, 109, 0.25)',
                  border: '1px solid rgba(134, 57, 110, 0.45)',
                  color: '#e2e8f0',
                  padding: '6px 12px',
                  borderRadius: 999,
                  fontSize: 12,
                  cursor: loading ? 'not-allowed' : 'pointer',
                  opacity: loading ? 0.6 : 1,
                  transition: 'border-color 0.2s, color 0.2s'
                }}
              >
                {action.label}
              </button>
            ))}
          </div>
        )}
        <div style={{
          display: 'flex',
          background: 'rgba(14, 18, 34, 0.9)',
          border: '1px solid rgba(134, 57, 110, 0.45)',
          borderRadius: 12,
          padding: '8px 16px',
          boxShadow: '0 8px 24px rgba(0,0,0,0.28)',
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
              background: loading ? '#374151' : 'linear-gradient(135deg, rgb(29, 53, 109), rgb(82, 54, 111), rgb(134, 57, 110), rgb(194, 62, 115))',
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
