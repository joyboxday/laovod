import React, { useEffect, useState } from 'react';
import { X, LogIn, UserPlus, LogOut, Database } from 'lucide-react';
import { ZH } from '../i18n/zhCN';
import type { UserProfile } from '../types/vod';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile | null;
  initialBanner?: string | null;
  onAuthSuccess: (user: UserProfile, token: string) => void;
  onSignOut: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  user,
  initialBanner,
  onAuthSuccess,
  onSignOut,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsSubmitting(true);

    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload =
        mode === 'login'
          ? { identifier, password }
          : { username, email, password };

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as {
        user?: UserProfile;
        token?: string;
        error?: string;
      };

      if (!response.ok || !data.user || !data.token) {
        setErrorMsg(data.error || ZH.auth.genericError);
        return;
      }

      onAuthSuccess(data.user, data.token);
      setPassword('');
      onClose();
    } catch {
      setErrorMsg(ZH.auth.genericError);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-md"
    >
      <div className="glass-panel relative w-full max-w-md rounded-2xl p-6 text-slate-100 shadow-[0_0_54px_rgba(255,24,96,0.38)]">
        <button
          type="button"
          onClick={onClose}
          aria-label="关闭"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-rose-200 transition-all duration-150 hover:scale-110 hover:bg-[#FF246A]/30 hover:text-white cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        {user ? (
          <div>
            <h2 id="auth-modal-title" className="font-display text-xl font-bold text-white">
              {ZH.auth.accountTitle}
            </h2>

            <div className="mt-5 space-y-3 rounded-xl border border-white/15 bg-white/[0.05] p-4 text-sm backdrop-blur-md">
              <div>
                <p className="text-xs text-slate-400">{ZH.auth.usernameLabel}</p>
                <p className="mt-0.5 font-semibold text-white">{user.username}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">{ZH.auth.emailLabel}</p>
                <p className="mt-0.5 text-slate-200">{user.email}</p>
              </div>
              <div className="flex items-center gap-2 border-t border-white/12 pt-3 text-xs text-slate-200">
                <Database className="h-3.5 w-3.5 text-[#FF4D88]" aria-hidden="true" />
                <span>{ZH.auth.sqliteSyncedNote}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                onSignOut();
                onClose();
              }}
              className="neon-btn-secondary mt-6 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold cursor-pointer"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              {ZH.auth.signOut}
            </button>
          </div>
        ) : (
          <div>
            <h2 id="auth-modal-title" className="font-display text-xl font-bold text-white">
              {mode === 'login' ? ZH.auth.signIn : ZH.auth.signUp}
            </h2>

            {initialBanner && (
              <p className="mt-2 text-xs leading-relaxed text-[#FF94BA]">
                {initialBanner}
              </p>
            )}

            <div className="mt-4 flex gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setErrorMsg(null);
                }}
                className={`flex-1 rounded-lg py-1.5 text-xs font-semibold transition-all duration-150 cursor-pointer ${
                  mode === 'login' ? 'neon-btn-primary' : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {ZH.auth.signIn}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setErrorMsg(null);
                }}
                className={`flex-1 rounded-lg py-1.5 text-xs font-semibold transition-all duration-150 cursor-pointer ${
                  mode === 'register' ? 'neon-btn-primary' : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {ZH.auth.signUp}
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {mode === 'register' && (
                <>
                  <div>
                    <label
                      htmlFor="auth-username"
                      className="block text-xs font-medium text-slate-200"
                    >
                      {ZH.auth.usernameLabel}
                    </label>
                    <input
                      id="auth-username"
                      type="text"
                      required
                      minLength={2}
                      maxLength={32}
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder={ZH.auth.usernamePlaceholder}
                      className="mt-1.5 h-10 w-full rounded-xl border border-white/18 bg-white/[0.06] px-3 text-sm text-white placeholder:text-slate-400 focus:border-white/45 focus:bg-white/[0.1] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="auth-email"
                      className="block text-xs font-medium text-slate-200"
                    >
                      {ZH.auth.emailLabel}
                    </label>
                    <input
                      id="auth-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={ZH.auth.emailPlaceholder}
                      className="mt-1.5 h-10 w-full rounded-xl border border-white/18 bg-white/[0.06] px-3 text-sm text-white placeholder:text-slate-400 focus:border-white/45 focus:bg-white/[0.1] focus:outline-none"
                    />
                  </div>
                </>
              )}

              {mode === 'login' && (
                <div>
                  <label
                    htmlFor="auth-identifier"
                    className="block text-xs font-medium text-slate-200"
                  >
                    {ZH.auth.identifierLabel}
                  </label>
                  <input
                    id="auth-identifier"
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder={ZH.auth.identifierPlaceholder}
                    className="mt-1.5 h-10 w-full rounded-xl border border-white/18 bg-white/[0.06] px-3 text-sm text-white placeholder:text-slate-400 focus:border-white/45 focus:bg-white/[0.1] focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-medium text-slate-200"
                >
                  {ZH.auth.passwordLabel}
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  maxLength={128}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={ZH.auth.passwordPlaceholder}
                  className="mt-1.5 h-10 w-full rounded-xl border border-white/18 bg-white/[0.06] px-3 text-sm text-white placeholder:text-slate-400 focus:border-white/45 focus:bg-white/[0.1] focus:outline-none"
                />
              </div>

              {errorMsg && (
                <p role="alert" className="text-xs font-medium text-rose-300">
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="neon-btn-primary inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold disabled:opacity-60 cursor-pointer"
              >
                {mode === 'login' ? (
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                )}
                {isSubmitting
                  ? ZH.auth.submitting
                  : mode === 'login'
                  ? ZH.auth.submitSignIn
                  : ZH.auth.submitSignUp}
              </button>
            </form>

            <button
              type="button"
              onClick={() => {
                setMode(mode === 'login' ? 'register' : 'login');
                setErrorMsg(null);
              }}
              className="mt-4 w-full text-center text-xs text-rose-200/80 transition-all duration-150 hover:scale-[1.02] hover:text-[#FF85B3] cursor-pointer"
            >
              {mode === 'login' ? ZH.auth.switchToSignUp : ZH.auth.switchToSignIn}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
