import React, { useEffect, useRef, useState } from 'react';
import { Phone, Mail, Lock, Eye, EyeOff, ArrowLeft, CheckCircle2, AlertCircle } from 'lucide-react';
import type { ConfirmationResult, RecaptchaVerifier, User } from 'firebase/auth';
import { SilkBackdrop, VidMateLogo } from '../components/VidMateBrand';
import { ScreenId } from '../types';
import {
  createPhoneRecaptcha,
  getFirebaseAuthErrorMessage,
  getRememberMePreference,
  loginWithEmailFirebase,
  registerWithEmailFirebase,
  requestPhoneOtpFirebase,
  saveRememberMePreference,
  sendPasswordResetFirebase,
  sendVerificationEmailFirebase,
  signInWithFacebookFirebase,
  signInWithGoogleFirebase,
} from '../services/firebaseClient';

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
  onAuthenticated: (displayName?: string, firebaseUser?: User) => void;
  onLaunchSandboxTest?: (sandboxTestId: string) => Promise<void> | void;
}

export const RegisterScreen: React.FC<AuthProps> = ({ onNavigate, onAuthenticated }) => {
  const [mode, setMode] = useState<'choices' | 'email' | 'phone'>('choices');
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [rememberMe, setRememberMe] = useState<boolean>(() => getRememberMePreference());
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);

  useEffect(() => {
    return () => {
      try {
        recaptchaRef.current?.clear();
      } catch {
        // ignore cleanup error
      }
    };
  }, []);

  const handleToggleRememberMe = (checked: boolean) => {
    setRememberMe(checked);
    saveRememberMePreference(checked);
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      const fbUser = await signInWithGoogleFirebase(rememberMe);
      onAuthenticated(fbUser.displayName || undefined, fbUser);
    } catch (err) {
      setErrorMsg(getFirebaseAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleFacebookSignIn = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      const fbUser = await signInWithFacebookFirebase(rememberMe);
      onAuthenticated(fbUser.displayName || undefined, fbUser);
    } catch (err) {
      setErrorMsg(getFirebaseAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      const { user, verificationSent } = await registerWithEmailFirebase(
        contact,
        password,
        name.trim() || 'Alpha Party Creator',
        rememberMe
      );
      if (verificationSent) {
        setInfoMsg(`Verification email sent to ${contact}. Proceeding to your studio.`);
      }
      onAuthenticated(user.displayName || name.trim() || undefined, user);
    } catch (err) {
      setErrorMsg(getFirebaseAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handlePhoneSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      if (!confirmationResult) {
        if (!recaptchaRef.current) {
          recaptchaRef.current = createPhoneRecaptcha('vm-register-recaptcha');
        }
        const res = await requestPhoneOtpFirebase(contact, recaptchaRef.current, rememberMe);
        setConfirmationResult(res);
        setInfoMsg('OTP verification code sent via SMS.');
      } else {
        const cred = await confirmationResult.confirm(otpCode.trim());
        onAuthenticated(name.trim() || cred.user.phoneNumber || undefined, cred.user);
      }
    } catch (err) {
      setErrorMsg(getFirebaseAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex-1 flex flex-col justify-between px-6 py-7 overflow-y-auto no-scrollbar">
      <SilkBackdrop variant="auth" />
      <div id="vm-register-recaptcha" />

      <div className="relative z-10 flex flex-col items-center pt-3">
        <VidMateLogo size="md" showLiveBadge />
        <h1 className="mt-4 text-[22px] font-display font-bold text-white tracking-tight text-center">
          Create Your Account
        </h1>
        <p className="mt-1 text-xs text-zinc-400 text-center">
          Join the Alpha Party Live community
        </p>
      </div>

      <div className="relative z-10 my-auto py-4 space-y-3">
        {errorMsg && (
          <div className="rounded-2xl bg-red-950/80 border border-red-500/60 px-3.5 py-2.5 flex items-start gap-2 text-[11px] text-red-200">
            <AlertCircle className="w-4 h-4 text-[#FF4657] shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}
        {infoMsg && (
          <div className="rounded-2xl bg-emerald-950/80 border border-emerald-500/60 px-3.5 py-2.5 flex items-start gap-2 text-[11px] text-emerald-200">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>{infoMsg}</span>
          </div>
        )}

        {mode === 'choices' ? (
          <div className="flex flex-col gap-3">
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleGoogleSignIn()}
              className="w-full h-11 rounded-full vm-gloss-silver flex items-center justify-center gap-3 px-5 font-semibold text-sm transition-transform hover:brightness-105 disabled:opacity-60"
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0">
                <path fill="#EA4335" d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.8-5.4 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.8 9.1-9.2 0-.6-.1-1.1-.2-1.6H12z" />
              </svg>
              <span>{loading ? 'Connecting...' : 'Continue with Google'}</span>
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={() => void handleFacebookSignIn()}
              className="w-full h-11 rounded-full vm-gloss-silver flex items-center justify-center gap-3 px-5 font-semibold text-sm transition-transform hover:brightness-105 disabled:opacity-60"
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
              disabled={loading}
              onClick={() => {
                setErrorMsg(null);
                setInfoMsg(null);
                setConfirmationResult(null);
                setMode('phone');
              }}
              className="w-full h-11 rounded-full vm-gloss-silver flex items-center justify-center gap-3 px-5 font-semibold text-sm transition-transform hover:brightness-105"
            >
              <Phone className="w-4 h-4 text-zinc-900 shrink-0" />
              <span>Continue with Phone</span>
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={() => {
                setErrorMsg(null);
                setInfoMsg(null);
                setMode('email');
              }}
              className="w-full h-11 rounded-full vm-gloss-silver flex items-center justify-center gap-3 px-5 font-semibold text-sm transition-transform hover:brightness-105"
            >
              <Mail className="w-4 h-4 text-zinc-900 shrink-0" />
              <span>Create with Email</span>
            </button>

            <label className="flex items-center justify-center gap-2 pt-1 text-[11px] text-zinc-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => handleToggleRememberMe(e.target.checked)}
                className="w-3.5 h-3.5 rounded accent-[#E50914] cursor-pointer"
              />
              <span>Keep me signed in</span>
            </label>
          </div>
        ) : mode === 'phone' ? (
          <form onSubmit={handlePhoneSubmit} className="flex flex-col gap-3">
            <button
              type="button"
              onClick={() => {
                setMode('choices');
                setConfirmationResult(null);
                setErrorMsg(null);
              }}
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
              placeholder="Enter display name"
              className="w-full h-11 rounded-full vm-input px-4 text-sm text-white placeholder:text-zinc-500"
            />
            <input
              type="tel"
              required
              disabled={Boolean(confirmationResult)}
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="+923001234567"
              className="w-full h-11 rounded-full vm-input px-4 text-sm text-white placeholder:text-zinc-500 disabled:opacity-60"
            />
            {confirmationResult && (
              <input
                type="text"
                required
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                placeholder="Enter 6-digit SMS OTP"
                className="w-full h-11 rounded-full vm-input px-4 text-sm text-white placeholder:text-zinc-500 font-mono-num"
              />
            )}
            <label className="flex items-center gap-2 px-1 text-[11px] text-zinc-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => handleToggleRememberMe(e.target.checked)}
                className="w-3.5 h-3.5 rounded accent-[#E50914] cursor-pointer"
              />
              <span>Keep me signed in</span>
            </label>
            <button
              type="submit"
              disabled={loading}
              className="mt-1 w-full h-11 rounded-full vm-gloss-red font-bold text-sm text-white tracking-wide disabled:opacity-60"
            >
              {loading
                ? 'Please wait...'
                : confirmationResult
                ? 'Verify OTP & Continue'
                : 'Send Phone OTP'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleEmailSubmit} className="flex flex-col gap-3">
            <button
              type="button"
              onClick={() => {
                setMode('choices');
                setErrorMsg(null);
              }}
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
              placeholder="Enter display name"
              className="w-full h-11 rounded-full vm-input px-4 text-sm text-white placeholder:text-zinc-500"
            />
            <input
              type="email"
              required
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="email@alphapartylive.com"
              className="w-full h-11 rounded-full vm-input px-4 text-sm text-white placeholder:text-zinc-500"
            />
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create password (6+ chars)"
              className="w-full h-11 rounded-full vm-input px-4 text-sm text-white placeholder:text-zinc-500"
            />
            <label className="flex items-center gap-2 px-1 text-[11px] text-zinc-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => handleToggleRememberMe(e.target.checked)}
                className="w-3.5 h-3.5 rounded accent-[#E50914] cursor-pointer"
              />
              <span>Keep me signed in</span>
            </label>
            <button
              type="submit"
              disabled={loading}
              className="mt-1 w-full h-11 rounded-full vm-gloss-red font-bold text-sm text-white tracking-wide disabled:opacity-60"
            >
              {loading ? 'Creating Account...' : 'Create Account'}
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

export const LoginScreen: React.FC<AuthProps> = ({
  onNavigate,
  onAuthenticated,
  onLaunchSandboxTest,
}) => {
  const [authMode, setAuthMode] = useState<'email' | 'phone'>('email');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
  const [rememberMe, setRememberMe] = useState<boolean>(() => getRememberMePreference());
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [needsVerificationUser, setNeedsVerificationUser] = useState<User | null>(null);
  const [sandboxOpen, setSandboxOpen] = useState(false);
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);

  useEffect(() => {
    return () => {
      try {
        recaptchaRef.current?.clear();
      } catch {
        // ignore cleanup error
      }
    };
  }, []);

  const handleToggleRememberMe = (checked: boolean) => {
    setRememberMe(checked);
    saveRememberMePreference(checked);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      const fbUser = await loginWithEmailFirebase(identifier, password, rememberMe);
      if (!fbUser.emailVerified) {
        setNeedsVerificationUser(fbUser);
        setInfoMsg('Signed in. Please verify your email address for full creator privileges.');
      }
      onAuthenticated(fbUser.displayName || undefined, fbUser);
    } catch (err) {
      setErrorMsg(getFirebaseAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handlePhoneLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      if (!confirmationResult) {
        if (!recaptchaRef.current) {
          recaptchaRef.current = createPhoneRecaptcha('vm-login-recaptcha');
        }
        const res = await requestPhoneOtpFirebase(phoneInput, recaptchaRef.current, rememberMe);
        setConfirmationResult(res);
        setInfoMsg('OTP verification code sent via SMS.');
      } else {
        const cred = await confirmationResult.confirm(otpCode.trim());
        onAuthenticated(cred.user.displayName || cred.user.phoneNumber || undefined, cred.user);
      }
    } catch (err) {
      setErrorMsg(getFirebaseAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    if (!identifier.trim()) {
      setErrorMsg('Enter your account email above to receive a password reset link.');
      return;
    }
    setLoading(true);
    try {
      await sendPasswordResetFirebase(identifier);
      setInfoMsg(`Password reset email sent to ${identifier.trim()}.`);
    } catch (err) {
      setErrorMsg(getFirebaseAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      const fbUser = await signInWithGoogleFirebase(rememberMe);
      onAuthenticated(fbUser.displayName || undefined, fbUser);
    } catch (err) {
      setErrorMsg(getFirebaseAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleFacebookLogin = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      const fbUser = await signInWithFacebookFirebase(rememberMe);
      onAuthenticated(fbUser.displayName || undefined, fbUser);
    } catch (err) {
      setErrorMsg(getFirebaseAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    setErrorMsg(null);
    try {
      const sent = await sendVerificationEmailFirebase();
      if (sent) setInfoMsg('Verification email resent.');
    } catch (err) {
      setErrorMsg(getFirebaseAuthErrorMessage(err));
    }
  };

  return (
    <div className="relative flex-1 flex flex-col justify-between px-6 py-7 overflow-y-auto no-scrollbar">
      <SilkBackdrop variant="auth" />
      <div id="vm-login-recaptcha" />

      <div className="relative z-10 flex flex-col items-center pt-3">
        <VidMateLogo size="md" showLiveBadge />
        <h1 className="mt-4 text-[22px] font-display font-bold text-white tracking-tight">
          Welcome Back
        </h1>
        <p className="mt-1 text-xs text-zinc-400">
          Sign in to go live &amp; watch creators
        </p>
      </div>

      {authMode === 'phone' ? (
        <form onSubmit={handlePhoneLoginSubmit} className="relative z-10 flex flex-col gap-3.5 my-auto py-4">
          <button
            type="button"
            onClick={() => {
              setAuthMode('email');
              setConfirmationResult(null);
              setErrorMsg(null);
            }}
            className="self-start inline-flex items-center gap-1.5 text-xs text-zinc-300 hover:text-white"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Email Login</span>
          </button>

          {errorMsg && (
            <div className="rounded-2xl bg-red-950/80 border border-red-500/60 px-3.5 py-2 flex items-start gap-2 text-[11px] text-red-200">
              <AlertCircle className="w-4 h-4 text-[#FF4657] shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}
          {infoMsg && (
            <div className="rounded-2xl bg-emerald-950/80 border border-emerald-500/60 px-3.5 py-2 flex items-start gap-2 text-[11px] text-emerald-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{infoMsg}</span>
            </div>
          )}

          <div className="relative">
            <Phone className="w-4 h-4 text-[#FF4657] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="tel"
              required
              disabled={Boolean(confirmationResult)}
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value)}
              placeholder="+923001234567"
              className="w-full h-11 rounded-full vm-input pl-11 pr-4 text-sm text-white placeholder:text-zinc-500 disabled:opacity-60"
            />
          </div>

          {confirmationResult && (
            <input
              type="text"
              required
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value)}
              placeholder="Enter 6-digit SMS OTP"
              className="w-full h-11 rounded-full vm-input px-4 text-sm text-white placeholder:text-zinc-500 font-mono-num"
            />
          )}

          <label className="flex items-center gap-2 px-1 text-[11px] text-zinc-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => handleToggleRememberMe(e.target.checked)}
              className="w-3.5 h-3.5 rounded accent-[#E50914] cursor-pointer"
            />
            <span>Keep me signed in</span>
          </label>

          <button
            type="submit"
            disabled={loading}
            className="mt-1 w-full h-11 rounded-full vm-gloss-red font-bold text-sm text-white tracking-wide disabled:opacity-60"
          >
            {loading
              ? 'Please wait...'
              : confirmationResult
              ? 'Verify OTP & Login'
              : 'Send Phone OTP'}
          </button>
        </form>
      ) : (
        <form onSubmit={handleLogin} className="relative z-10 flex flex-col gap-3 my-auto py-4">
          {errorMsg && (
            <div className="rounded-2xl bg-red-950/80 border border-red-500/60 px-3.5 py-2 flex items-start gap-2 text-[11px] text-red-200">
              <AlertCircle className="w-4 h-4 text-[#FF4657] shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}
          {infoMsg && (
            <div className="rounded-2xl bg-emerald-950/80 border border-emerald-500/60 px-3.5 py-2 flex items-start gap-2 text-[11px] text-emerald-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div className="flex-1">
                <span>{infoMsg}</span>
                {needsVerificationUser && (
                  <button
                    type="button"
                    onClick={() => void handleResendVerification()}
                    className="ml-2 underline font-bold text-[#FFE07D]"
                  >
                    Resend verification
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="relative">
            <Mail className="w-4 h-4 text-[#FF4657] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="Email address"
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
            <label className="inline-flex items-center gap-2 text-zinc-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => handleToggleRememberMe(e.target.checked)}
                className="w-3.5 h-3.5 rounded accent-[#E50914] cursor-pointer"
              />
              <span>Keep me signed in</span>
            </label>
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleForgotPassword()}
              className="text-[#F5B82E] hover:underline font-medium"
            >
              Forgot password?
            </button>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-1 w-full h-11 rounded-full vm-gloss-red font-bold text-sm text-white tracking-wide disabled:opacity-60"
          >
            {loading ? 'Signing In...' : 'Login'}
          </button>

          <div className="flex items-center gap-3 my-0.5">
            <div className="h-px flex-1 bg-white/15" />
            <span className="text-[11px] text-zinc-400">or</span>
            <div className="h-px flex-1 bg-white/15" />
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => void handleGoogleLogin()}
            className="w-full h-10 rounded-full vm-gloss-silver flex items-center justify-center gap-2.5 text-xs font-semibold disabled:opacity-60"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0">
              <path fill="#EA4335" d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.8-5.4 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.8 9.1-9.2 0-.6-.1-1.1-.2-1.6H12z" />
            </svg>
            <span>Continue with Google</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleFacebookLogin()}
              className="h-9 rounded-full vm-gloss-silver flex items-center justify-center gap-1.5 text-[11px] font-semibold disabled:opacity-60"
            >
              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 shrink-0">
                <circle cx="12" cy="12" r="10" fill="#1877F2" />
                <path
                  fill="#FFFFFF"
                  d="M13.5 19v-6.2h2.1l.3-2.4h-2.4V8.9c0-.7.2-1.2 1.2-1.2h1.3V5.5c-.2 0-1-.1-1.9-.1-1.9 0-3.2 1.1-3.2 3.3v1.7H8.8v2.4h2.1V19h2.6z"
                />
              </svg>
              <span>Facebook</span>
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={() => {
                setErrorMsg(null);
                setInfoMsg(null);
                setConfirmationResult(null);
                setAuthMode('phone');
              }}
              className="h-9 rounded-full vm-gloss-silver flex items-center justify-center gap-1.5 text-[11px] font-semibold disabled:opacity-60"
            >
              <Phone className="w-3.5 h-3.5 text-zinc-900 shrink-0" />
              <span>Phone OTP</span>
            </button>
          </div>
        </form>
      )}

      <div className="relative z-10 text-center text-xs text-zinc-400 pb-2 space-y-2">
        <div>
          Don&apos;t have an account?{' '}
          <button
            type="button"
            onClick={() => onNavigate('register')}
            className="text-[#FF2E40] font-semibold hover:underline"
          >
            Create Account
          </button>
        </div>

        {onLaunchSandboxTest && (
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setSandboxOpen((v) => !v)}
              className="text-[10px] text-zinc-500 hover:text-[#FFE07D] underline"
            >
              {sandboxOpen ? 'Hide Dev Test IDs' : 'Dev / QA Sandbox Test IDs'}
            </button>
            {sandboxOpen && (
              <div className="mt-2 p-2.5 rounded-2xl bg-black/75 border border-white/10 grid grid-cols-2 gap-1.5 text-left">
                {[
                  { id: 'test_host_01', label: 'Test Host (01)' },
                  { id: 'test_cohost_02', label: 'Test Co-Host (02)' },
                  { id: 'test_speaker_03', label: 'Test Speaker (03)' },
                  { id: 'test_viewer_04', label: 'Test Viewer (04)' },
                ].map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    disabled={loading}
                    onClick={async () => {
                      setLoading(true);
                      try {
                        await onLaunchSandboxTest(acc.id);
                      } finally {
                        setLoading(false);
                      }
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] font-semibold text-zinc-200 truncate"
                  >
                    {acc.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
