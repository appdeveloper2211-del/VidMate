import React, { useEffect, useState } from 'react';
import { Phone, Mail, Lock, Eye, EyeOff, ArrowLeft } from 'lucide-react';
import { SilkBackdrop, VidMateLogo } from '../components/VidMateBrand';
import { ScreenId } from '../types';

export const SplashScreen: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const [progress, setProgress] = useState(18);

  useEffect(() => {
    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(timer);
          return 100;
        }
        return prev + 8;
      });
    }, 110);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (progress >= 100) {
      const doneTimer = setTimeout(onDone, 320);
      return () => clearTimeout(doneTimer);
    }
  }, [progress, onDone]);

  return (
    <div
      onClick={onDone}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && onDone()}
      className="relative flex-1 flex flex-col items-center justify-between py-16 px-8 cursor-pointer select-none overflow-hidden"
    >
      <SilkBackdrop variant="splash" />

      <div className="h-12" />

      <div className="relative z-10 flex flex-col items-center animate-vm-glow">
        <VidMateLogo size="lg" showLiveBadge />
      </div>

      <div className="relative z-10 w-full max-w-[230px] flex flex-col items-center gap-2.5 mb-4">
        <div className="w-full h-2.5 rounded-full bg-black/80 border border-white/30 p-[2px] shadow-[0_0_16px_rgba(229,9,20,0.45)] overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#ff4c5b] via-[#E50914] to-[#ffd166] transition-all duration-150"
            style={{ width: `${progress}%` }}
          />
        </div>
        <span className="text-xs font-medium tracking-wide text-zinc-300">Loading...</span>
      </div>
    </div>
  );
};

interface AuthProps {
  onNavigate: (screen: ScreenId) => void;
  onAuthenticated: (displayName?: string) => void;
}

export const RegisterScreen: React.FC<AuthProps> = ({ onNavigate, onAuthenticated }) => {
  const [mode, setMode] = useState<'choices' | 'email' | 'phone'>('choices');
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onAuthenticated(name.trim() || undefined);
  };

  return (
    <div className="relative flex-1 flex flex-col justify-between px-6 py-7 overflow-y-auto no-scrollbar">
      <SilkBackdrop variant="auth" />

      <div className="relative z-10 flex flex-col items-center pt-3">
        <VidMateLogo size="md" showLiveBadge />
        <h1 className="mt-4 text-[22px] font-display font-bold text-white tracking-tight text-center">
          Create Your Account
        </h1>
        <p className="mt-1 text-xs text-zinc-400 text-center">
          Join the VidMate community
        </p>
      </div>

      <div className="relative z-10 my-auto py-4">
        {mode === 'choices' ? (
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={() => onAuthenticated()}
              className="w-full h-11 rounded-full vm-gloss-silver flex items-center justify-center gap-3 px-5 font-semibold text-sm transition-transform hover:brightness-105"
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0">
                <path fill="#EA4335" d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.8-5.4 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.8 9.1-9.2 0-.6-.1-1.1-.2-1.6H12z" />
              </svg>
              <span>Continue with Google</span>
            </button>

            <button
              type="button"
              onClick={() => onAuthenticated()}
              className="w-full h-11 rounded-full vm-gloss-silver flex items-center justify-center gap-3 px-5 font-semibold text-sm transition-transform hover:brightness-105"
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0">
                <circle cx="12" cy="12" r="10" fill="#1877F2" />
                <path
                  fill="#FFFFFF"
                  d="M13.5 19v-6.2h2.1l.3-2.4h-2.4V8.9c0-.7.2-1.2 1.2-1.2h1.3V5.5c-.2 0-1-.1-1.9-.1-1.9 0-3.2 1.1-3.2 3.3v1.7H8.8v2.4h2.1V19h2.6z"
                />
              </svg>
              <span>Continue with Facebook</span>
            </button>

            <button
              type="button"
              onClick={() => setMode('phone')}
              className="w-full h-11 rounded-full vm-gloss-silver flex items-center justify-center gap-3 px-5 font-semibold text-sm transition-transform hover:brightness-105"
            >
              <Phone className="w-4 h-4 text-zinc-900 shrink-0" />
              <span>Continue with Phone</span>
            </button>

            <button
              type="button"
              onClick={() => setMode('email')}
              className="w-full h-11 rounded-full vm-gloss-silver flex items-center justify-center gap-3 px-5 font-semibold text-sm transition-transform hover:brightness-105"
            >
              <Mail className="w-4 h-4 text-zinc-900 shrink-0" />
              <span>Create with Email</span>
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            <button
              type="button"
              onClick={() => setMode('choices')}
              className="self-start inline-flex items-center gap-1.5 text-xs text-zinc-300 hover:text-white mb-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to options</span>
            </button>

            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Username (e.g. Sania Khan)"
              className="w-full h-11 rounded-full vm-input px-4 text-sm text-white placeholder:text-zinc-500"
            />
            <input
              type={mode === 'phone' ? 'tel' : 'email'}
              required
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder={mode === 'phone' ? '+92 300 1234567' : 'email@vidmatelive.com'}
              className="w-full h-11 rounded-full vm-input px-4 text-sm text-white placeholder:text-zinc-500"
            />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create password"
              className="w-full h-11 rounded-full vm-input px-4 text-sm text-white placeholder:text-zinc-500"
            />
            <button
              type="submit"
              className="mt-1 w-full h-11 rounded-full vm-gloss-red font-bold text-sm text-white tracking-wide"
            >
              Create Account
            </button>
          </form>
        )}
      </div>

      <div className="relative z-10 text-center text-xs text-zinc-400 pb-2">
        Already have an account?{' '}
        <button
          type="button"
          onClick={() => onNavigate('login')}
          className="text-[#FF2E40] font-semibold hover:underline"
        >
          Login
        </button>
      </div>
    </div>
  );
};

export const LoginScreen: React.FC<AuthProps> = ({ onNavigate, onAuthenticated }) => {
  const [identifier, setIdentifier] = useState('sania.khan@vidmatelive.com');
  const [password, setPassword] = useState('••••••••');
  const [showPass, setShowPass] = useState(false);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    onAuthenticated();
  };

  return (
    <div className="relative flex-1 flex flex-col justify-between px-6 py-7 overflow-y-auto no-scrollbar">
      <SilkBackdrop variant="auth" />

      <div className="relative z-10 flex flex-col items-center pt-3">
        <VidMateLogo size="md" showLiveBadge />
        <h1 className="mt-4 text-[22px] font-display font-bold text-white tracking-tight">
          Welcome Back
        </h1>
        <p className="mt-1 text-xs text-zinc-400">
          Sign in to go live & watch creators
        </p>
      </div>

      <form onSubmit={handleLogin} className="relative z-10 flex flex-col gap-3.5 my-auto py-4">
        <div className="relative">
          <Mail className="w-4 h-4 text-[#FF4657] absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="Phone number or email"
            required
            className="w-full h-11 rounded-full vm-input pl-11 pr-4 text-sm text-white placeholder:text-zinc-500"
          />
        </div>

        <div className="relative">
          <Lock className="w-4 h-4 text-[#FF4657] absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type={showPass ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            required
            className="w-full h-11 rounded-full vm-input pl-11 pr-11 text-sm text-white placeholder:text-zinc-500"
          />
          <button
            type="button"
            onClick={() => setShowPass(!showPass)}
            aria-label={showPass ? 'Hide password' : 'Show password'}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
          >
            {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>

        <div className="flex items-center justify-between text-[11px] px-1">
          <span className="text-zinc-400">VIP Quick Sign-In Active</span>
          <button
            type="button"
            onClick={() => onAuthenticated()}
            className="text-[#F5B82E] hover:underline font-medium"
          >
            Forgot password?
          </button>
        </div>

        <button
          type="submit"
          className="mt-1 w-full h-11 rounded-full vm-gloss-red font-bold text-sm text-white tracking-wide"
        >
          Login
        </button>

        <div className="flex items-center gap-3 my-1">
          <div className="h-px flex-1 bg-white/15" />
          <span className="text-[11px] text-zinc-400">or</span>
          <div className="h-px flex-1 bg-white/15" />
        </div>

        <button
          type="button"
          onClick={() => onAuthenticated()}
          className="w-full h-10 rounded-full vm-gloss-silver flex items-center justify-center gap-2.5 text-xs font-semibold"
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0">
            <path fill="#EA4335" d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.8-5.4 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.8 9.1-9.2 0-.6-.1-1.1-.2-1.6H12z" />
          </svg>
          <span>Continue with Google</span>
        </button>
      </form>

      <div className="relative z-10 text-center text-xs text-zinc-400 pb-2">
        Don&apos;t have an account?{' '}
        <button
          type="button"
          onClick={() => onNavigate('register')}
          className="text-[#FF2E40] font-semibold hover:underline"
        >
          Create Account
        </button>
      </div>
    </div>
  );
};
