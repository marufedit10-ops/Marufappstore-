import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { MarufLogoMark } from '../components/brand/MarufLogoMark';

export function AuthPage() {
  const { signIn, signUp, signInWithGoogle, projectId } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleGoogle = async () => {
    setError(null);
    setSubmitting(true);
    const res = await signInWithGoogle();
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || 'Google Sign-In failed.');
      return;
    }
    notify('Signed in with Google.', 'success');
    navigate('/');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const result =
      mode === 'signin'
        ? await signIn(email, password)
        : await signUp(name, email, password);
    setSubmitting(false);
    if (!result.ok) {
      setError(result.error || 'Authentication failed.');
      return;
    }
    notify(
      mode === 'signin'
        ? 'Signed in successfully.'
        : 'Account created. Check your inbox to verify your email.',
      'success',
    );
    navigate('/');
  };

  return (
    <div className="max-w-[480px] mx-auto px-4 sm:px-6 pt-12 sm:pt-16 space-y-6">
      <div className="glass-panel rounded-3xl p-7 sm:p-9 space-y-6">
        <div className="flex flex-col items-center text-center gap-3">
          <MarufLogoMark size={44} />
          <div>
            <h1 className="text-2xl font-semibold text-[#F5F5F7]">
              {mode === 'signin' ? 'Sign in to MARUF APP STORE' : 'Create your account'}
            </h1>
            <p className="text-xs text-[#A1A1AA] mt-1">
              Connected to Firebase project <span className="font-mono text-[#DFC27D]">{projectId}</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={submitting}
          onClick={handleGoogle}
          className="gold-button w-full py-3 rounded-xl text-sm font-semibold"
        >
          Continue with Google
        </button>

        <div className="flex items-center gap-3 text-[11px] text-[#71717A]">
          <span className="h-px flex-1 bg-white/10" />
          <span>or use email</span>
          <span className="h-px flex-1 bg-white/10" />
        </div>

        <div className="grid grid-cols-2 p-1 rounded-xl bg-black/40 border border-white/[0.08]">
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setError(null);
            }}
            className={`py-2 text-xs font-semibold rounded-lg transition-colors ${
              mode === 'signin' ? 'bg-white/10 text-[#F5F5F7]' : 'text-[#A1A1AA] hover:text-white'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError(null);
            }}
            className={`py-2 text-xs font-semibold rounded-lg transition-colors ${
              mode === 'signup' ? 'bg-white/10 text-[#F5F5F7]' : 'text-[#A1A1AA] hover:text-white'
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && (
            <div className="space-y-1.5">
              <label htmlFor="auth-name" className="block text-xs font-medium text-[#A1A1AA]">
                Full name
              </label>
              <input
                id="auth-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="glass-input w-full rounded-xl px-4 py-2.5 text-sm"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="auth-email" className="block text-xs font-medium text-[#A1A1AA]">
              Email address
            </label>
            <input
              id="auth-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="glass-input w-full rounded-xl px-4 py-2.5 text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="auth-password" className="block text-xs font-medium text-[#A1A1AA]">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="glass-input w-full rounded-xl px-4 py-2.5 text-sm"
            />
          </div>

          {error && <p role="alert" className="text-xs text-rose-400">{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-xl border border-white/15 bg-white/[0.04] text-xs font-semibold text-[#F5F5F7] hover:border-white/30 transition-colors"
          >
            {submitting
              ? 'Please wait...'
              : mode === 'signin'
                ? 'Sign In with Email'
                : 'Create Email Account'}
          </button>
        </form>

        <p className="text-[11px] text-[#71717A] text-center leading-relaxed pt-1">
          By continuing, you agree to our{' '}
          <Link to="/policy#terms" className="text-[#F4CF6A] hover:underline">
            Terms &amp; Conditions
          </Link>{' '}
          and acknowledge our{' '}
          <Link to="/policy#privacy" className="text-[#F4CF6A] hover:underline">
            Privacy Policy
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
