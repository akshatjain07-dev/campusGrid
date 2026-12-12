import React, { useState } from 'react';
import { LogIn, Mail, Lock, UserPlus, AlertCircle, Database } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { ModalDialog } from './ModalDialog';

export function AuthForm({ onAuthenticated, onUseDemo }) {
  const [mode, setMode] = useState('signin'); // 'signin' | 'signup'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    if (!supabase) return;
    setError('');
    setMessage('');
    setLoading(true);
    try {
      if (mode === 'signin') {
        const { data, error: err } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (err) throw err;
        if (data?.user) onAuthenticated?.(data.user);
      } else {
        const { data, error: err } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });
        if (err) throw err;
        if (data?.session?.user) {
          onAuthenticated?.(data.session.user);
        } else {
          setMessage('Check your email inbox for the confirmation link.');
        }
      }
    } catch (err) {
      setError(err?.message || 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleSignIn() {
    if (!supabase) return;
    setError('');
    setLoading(true);
    try {
      const { error: err } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
        },
      });
      if (err) throw err;
    } catch (err) {
      setError(err?.message || 'Google sign-in failed.');
      setLoading(false);
    }
  }

  if (!isSupabaseConfigured) {
    return (
      <div className="space-y-3 text-sm">
        <div className="flex items-start gap-2.5 rounded-md border border-[#E5E7EB] bg-zinc-50 p-3 dark:border-[#22262E] dark:bg-[#09090B]">
          <Database className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" strokeWidth={1.5} />
          <div className="space-y-1">
            <p className="font-medium text-[#18181B] dark:text-[#F4F4F5]">
              Running in Local Demo Mode
            </p>
            <p className="text-xs text-[#71717A] dark:text-[#A1A1AA]">
              Supabase environment variables (<code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
              <code className="font-mono">VITE_SUPABASE_ANON_KEY</code>) are not configured. Data is persisted locally in browser storage.
            </p>
          </div>
        </div>
        {onUseDemo ? (
          <button
            type="button"
            onClick={onUseDemo}
            className="ui-transition w-full rounded-md bg-emerald-600 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-500"
          >
            Continue in Demo Mode
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 rounded-md border border-[#E5E7EB] p-0.5 dark:border-[#22262E]">
        <button
          type="button"
          onClick={() => {
            setMode('signin');
            setError('');
            setMessage('');
          }}
          className={`ui-transition rounded px-3 py-1.5 text-xs font-medium ${
            mode === 'signin'
              ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
              : 'text-[#71717A] hover:text-[#18181B] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]'
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('signup');
            setError('');
            setMessage('');
          }}
          className={`ui-transition rounded px-3 py-1.5 text-xs font-medium ${
            mode === 'signup'
              ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
              : 'text-[#71717A] hover:text-[#18181B] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]'
          }`}
        >
          Create Account
        </button>
      </div>

      {error ? (
        <div className="flex items-start gap-2 rounded-md border border-red-500/30 bg-red-500/10 p-2.5 text-xs text-red-600 dark:text-red-400">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
          <span>{error}</span>
        </div>
      ) : null}

      {message ? (
        <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-xs text-emerald-700 dark:text-emerald-400">
          {message}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-[#71717A] dark:text-[#A1A1AA]">
            University or Personal Email
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#71717A]" strokeWidth={1.5} />
            <input
              type="email"
              required
              autoFocus
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="alex.chen@university.edu"
              className="w-full rounded-md border border-[#E5E7EB] bg-white py-1.5 pl-8 pr-3 text-sm text-[#18181B] outline-none focus:border-emerald-600 dark:border-[#22262E] dark:bg-[#09090B] dark:text-[#F4F4F5] dark:focus:border-emerald-500"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-[#71717A] dark:text-[#A1A1AA]">
            Password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#71717A]" strokeWidth={1.5} />
            <input
              type="password"
              required
              minLength={6}
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full rounded-md border border-[#E5E7EB] bg-white py-1.5 pl-8 pr-3 text-sm text-[#18181B] outline-none focus:border-emerald-600 dark:border-[#22262E] dark:bg-[#09090B] dark:text-[#F4F4F5] dark:focus:border-emerald-500"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="ui-transition flex w-full items-center justify-center gap-2 rounded-md bg-emerald-600 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
        >
          {mode === 'signin' ? (
            <>
              <LogIn className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>{loading ? 'Signing in...' : 'Sign In with Email'}</span>
            </>
          ) : (
            <>
              <UserPlus className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>{loading ? 'Creating account...' : 'Create Account'}</span>
            </>
          )}
        </button>
      </form>

      <div className="relative flex items-center py-1">
        <div className="flex-grow border-t border-[#E5E7EB] dark:border-[#22262E]" />
        <span className="mx-2 text-[11px] uppercase tracking-wider text-[#71717A] dark:text-[#A1A1AA]">
          or
        </span>
        <div className="flex-grow border-t border-[#E5E7EB] dark:border-[#22262E]" />
      </div>

      <button
        type="button"
        disabled={loading}
        onClick={handleGoogleSignIn}
        className="ui-transition flex w-full items-center justify-center gap-2 rounded-md border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-medium text-[#18181B] hover:bg-zinc-50 dark:border-[#22262E] dark:bg-[#09090B] dark:text-[#F4F4F5] dark:hover:bg-zinc-900"
      >
        <span>Continue with Google OAuth</span>
      </button>

      {onUseDemo ? (
        <button
          type="button"
          onClick={onUseDemo}
          className="ui-transition w-full rounded-md border border-dashed border-[#E5E7EB] px-3 py-1.5 text-xs text-[#71717A] hover:border-zinc-400 hover:text-[#18181B] dark:border-[#22262E] dark:text-[#A1A1AA] dark:hover:border-zinc-600 dark:hover:text-[#F4F4F5]"
        >
          Explore Local Demo Mode
        </button>
      ) : null}
    </div>
  );
}

export function AuthModal({ open, onClose, onAuthenticated, onUseDemo }) {
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Account & Cloud Sync"
      subtitle="Authenticate with Supabase for multi-device RLS persistence."
      maxWidthClass="max-w-md"
    >
      <AuthForm
        onAuthenticated={(user) => {
          onAuthenticated?.(user);
          onClose?.();
        }}
        onUseDemo={() => {
          onUseDemo?.();
          onClose?.();
        }}
      />
    </ModalDialog>
  );
}
