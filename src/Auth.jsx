import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from './supabaseClient';

export default function Auth({
  isModal = false,
  onClose,
  reason = 'manual',
  freeUploadLimit = 2
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [authMode, setAuthMode] = useState('signin'); // 'signin', 'signup', 'forgot_password'
  const [error, setError] = useState(null);
  const [msg, setMsg] = useState(null);
  const navigate = useNavigate();

  const handleAuth = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMsg(null);

    try {
      if (authMode === 'signup') {
        const { data, error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        if (data?.session && isModal && onClose) {
          onClose();
        } else {
          setMsg('Success! Check your email for the confirmation link.');
        }
      } else if (authMode === 'forgot_password') {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setMsg('Password reset instructions sent to your email.');
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        if (isModal && onClose) {
          onClose();
        }
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const s = {
    root: isModal
      ? {
          position: 'fixed',
          inset: 0,
          zIndex: 100,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'rgba(6, 8, 12, 0.78)',
          backdropFilter: 'blur(8px)',
          padding: 16,
          fontFamily: 'system-ui, sans-serif'
        }
      : {
          display: 'flex',
          height: '100vh',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#0a0c10',
          padding: 16,
          fontFamily: 'system-ui, sans-serif'
        },
    card: {
      width: '100%',
      maxWidth: 380,
      background: '#1a1d24',
      border: '1px solid #2a2d3a',
      borderRadius: 16,
      padding: '32px 28px',
      boxShadow: '0 20px 40px rgba(0,0,0,0.45)',
      display: 'flex',
      flexDirection: 'column',
      gap: 20,
      position: 'relative'
    },
    closeBtn: {
      position: 'absolute',
      top: 14,
      right: 14,
      background: 'transparent',
      border: 'none',
      color: '#9ca3af',
      fontSize: 18,
      cursor: 'pointer',
      padding: '4px 8px',
      borderRadius: 6
    },
    limitBanner: {
      padding: '10px 12px',
      borderRadius: 8,
      fontSize: 13,
      lineHeight: 1.5,
      background: 'rgba(79, 142, 247, 0.12)',
      border: '1px solid rgba(79, 142, 247, 0.35)',
      color: '#bfdbfe'
    },
    title: { fontSize: 22, fontWeight: 600, color: '#e8eaf0', textAlign: 'center', margin: 0 },
    subtitle: { fontSize: 13, color: '#8b90a0', textAlign: 'center', marginTop: -12 },
    input: { width: '100%', padding: '12px 14px', background: '#12141a', border: '1px solid #2a2d3a', borderRadius: 8, color: '#e8eaf0', fontSize: 14, outline: 'none', transition: 'border-color 0.2s', boxSizing: 'border-box' },
    button: { width: '100%', padding: '12px', background: 'linear-gradient(135deg, #4f8ef7, #7c6cf7)', color: '#fff', border: 'none', borderRadius: 8, fontSize: 15, fontWeight: 600, cursor: 'pointer', transition: 'opacity 0.2s', opacity: loading ? 0.7 : 1 },
    toggle: { background: 'none', border: 'none', color: '#4f8ef7', fontSize: 13, cursor: 'pointer', textAlign: 'center', marginTop: 4 },
    backBtn: { background: 'none', border: 'none', color: '#9ca3af', fontSize: 13, cursor: 'pointer', textAlign: 'center', marginTop: 4 },
    alert: { padding: '10px 12px', borderRadius: 6, fontSize: 13, background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444', border: '1px solid rgba(239, 68, 68, 0.2)' },
    success: { padding: '10px 12px', borderRadius: 6, fontSize: 13, background: 'rgba(34, 197, 94, 0.1)', color: '#22c55e', border: '1px solid rgba(34, 197, 94, 0.2)' }
  };

  return (
    <div style={s.root} onClick={isModal && onClose ? onClose : undefined}>
      <div style={s.card} onClick={(e) => e.stopPropagation()}>
        {isModal && onClose && (
          <button
            type="button"
            aria-label="Close sign in dialog"
            onClick={onClose}
            style={s.closeBtn}
          >
            ✕
          </button>
        )}

        <div style={{ textAlign: 'center', fontSize: 42, marginBottom: -8 }}>🔬</div>
        <h2 style={s.title}>
          {authMode === 'signup'
            ? 'Create an Account'
            : authMode === 'forgot_password'
              ? 'Reset Password'
              : 'Sign In to Aura'}
        </h2>
        <p style={s.subtitle}>Save your documents & unlock unlimited uploads</p>

        {reason === 'limit_reached' && (
          <div style={s.limitBanner}>
            <strong>Free guest limit reached ({freeUploadLimit}/{freeUploadLimit} uploads).</strong>{' '}
            Sign in or create a free account to keep your workspace and upload unlimited documents.
          </div>
        )}

        <form onSubmit={handleAuth} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {error && <div style={s.alert}>{error}</div>}
          {msg && <div style={s.success}>{msg}</div>}

          <input
            type="email"
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={s.input}
            required
          />
          {authMode !== 'forgot_password' && (
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              style={s.input}
              required
            />
          )}

          <button type="submit" style={s.button} disabled={loading}>
            {loading ? 'Processing...' : (authMode === 'signup' ? 'Sign Up' : authMode === 'forgot_password' ? 'Send Reset Link' : 'Sign In')}
          </button>
        </form>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {authMode === 'signin' ? (
            <>
              <button type="button" onClick={() => setAuthMode('signup')} style={s.toggle}>
                Don&apos;t have an account? Sign up
              </button>
              <button type="button" onClick={() => setAuthMode('forgot_password')} style={s.toggle}>
                Forgot password?
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setAuthMode('signin')} style={s.toggle}>
              Back to sign in
            </button>
          )}

          {!isModal && (
            <button type="button" onClick={() => navigate('/')} style={s.backBtn}>
              ← Back to Workspace (Free Preview)
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
