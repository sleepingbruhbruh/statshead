import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import useAuth from '../hooks/useAuth.jsx';
import Page, { Card } from '../components/layout/Page.jsx';

const input = 'w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-brand-500';

export default function AuthPage() {
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ email: '', password: '', name: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const isRegister = mode === 'register';

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (isRegister) await register(form.email, form.password, form.name);
      else await login(form.email, form.password);
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page
      title={isRegister ? 'Create an account' : 'Sign in'}
      subtitle="An account keeps your chat history across devices. Chats you started as a guest move to your account."
    >
      <div className="max-w-md">
        <Card>
          <form onSubmit={submit} className="space-y-4">
            {isRegister && (
              <label className="block space-y-1 text-sm">
                <span className="text-slate-400">Name (optional)</span>
                <input className={input} value={form.name} onChange={set('name')} maxLength={80} autoComplete="name" />
              </label>
            )}
            <label className="block space-y-1 text-sm">
              <span className="text-slate-400">Email</span>
              <input className={input} type="email" required value={form.email} onChange={set('email')} autoComplete="email" />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="text-slate-400">Password{isRegister && ' (at least 8 characters)'}</span>
              <input
                className={input} type="password" required minLength={isRegister ? 8 : 1} maxLength={128}
                value={form.password} onChange={set('password')}
                autoComplete={isRegister ? 'new-password' : 'current-password'}
              />
            </label>
            {error && <p className="text-sm text-red-400">⚠ {error}</p>}
            <button
              disabled={busy}
              className="w-full rounded-lg bg-brand-500 py-2 text-sm font-semibold text-white hover:bg-brand-600 disabled:opacity-50"
            >
              {busy ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}
            </button>
          </form>
          <p className="mt-4 text-center text-sm text-slate-400">
            {isRegister ? 'Already have an account?' : 'New to StatsHead?'}{' '}
            <button
              onClick={() => { setMode(isRegister ? 'login' : 'register'); setError(null); }}
              className="text-brand-400 hover:underline"
            >
              {isRegister ? 'Sign in' : 'Create one'}
            </button>
          </p>
        </Card>
      </div>
    </Page>
  );
}
