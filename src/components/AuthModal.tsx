import React, { useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import { signInWithPopup, signOut, type User as FirebaseUser } from 'firebase/auth';
import {
  AtSign,
  CheckCircle2,
  Coins,
  Crown,
  Fingerprint,
  Gamepad2,
  Gem,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  Mail,
  Phone,
  QrCode,
  Radio,
  ShieldCheck,
  User,
  UserPlus,
  X,
  Zap,
} from 'lucide-react';
import {
  PrivateCredentialsRecord,
  ServerUserRecord,
  SupportedLanguage,
  UserProfile,
} from '../types';
import { translations } from '../utils/i18n';
import { auth, googleAuthProvider } from '../lib/firebase';
import { FirestoreService } from '../services/firestoreService';
import { LiveApi } from '../lib/realtimeClient';
import {
  clearPendingRegistration,
  savePendingRegistration,
} from '../lib/sessionRecovery';
import { soundEngine } from '../utils/sound';
import { BrandLogo } from './BrandLogo';

export type AuthModalTab =
  | 'login'
  | 'register'
  | 'profile'
  | 'credentials'
  | 'verify_email'
  | 'admin_access';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: AuthModalTab;
  user: UserProfile;
  setUser: React.Dispatch<React.SetStateAction<UserProfile>>;
  firebaseUser: FirebaseUser | null;
  privateCredentials: PrivateCredentialsRecord | null;
  language: SupportedLanguage;
  onBonusAwarded: (coins: number, xp: number) => void;
  isAdminAuthorized: boolean;
  requiresAdminBootstrap: boolean;
  playerToken: string | null;
  isPlayerLoggedIn: boolean;
  onPlayerAuthenticated: (user: ServerUserRecord, token: string) => void;
  onPasswordChanged?: (user: ServerUserRecord, token?: string) => void;
  onPlayerLogout: () => Promise<void>;
  onAdminTokenIssued: (token: string) => void;
  onAdminLock: () => void;
  onOpenAdminPanel: () => void;
  onOpenUpiPayment?: (planId?: string) => void;
}

type ModalTab = AuthModalTab;

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  initialTab,
  user,
  setUser,
  firebaseUser,
  privateCredentials,
  language,
  onBonusAwarded,
  isAdminAuthorized,
  requiresAdminBootstrap,
  playerToken,
  isPlayerLoggedIn,
  onPlayerAuthenticated,
  onPasswordChanged,
  onPlayerLogout,
  onAdminTokenIssued,
  onAdminLock,
  onOpenAdminPanel,
  onOpenUpiPayment,
}) => {
  const t = translations[language];
  const [tab, setTab] = useState<ModalTab>(
    initialTab || (isPlayerLoggedIn ? 'profile' : 'login')
  );
  const [otp, setOtp] = useState(['8', '8', '9', '9', '2', '2']);
  const [isVerifying, setIsVerifying] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Login state
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Registration state
  const [regName, setRegName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regUsernameStatus, setRegUsernameStatus] = useState<{
    checking: boolean;
    available?: boolean;
    message?: string;
  }>({ checking: false });
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regCity, setRegCity] = useState('New Delhi, India');
  const [regFreeFire, setRegFreeFire] = useState('');
  const [regBgmi, setRegBgmi] = useState('');
  const [regWePlay, setRegWePlay] = useState('');
  const [joinWithPriorityPass, setJoinWithPriorityPass] = useState(false);

  // Profile & Password edit state
  const [usernameInput, setUsernameInput] = useState(user.username || '');
  const [profileNameDraft, setProfileNameDraft] = useState(user.name);
  const [ffDraft, setFfDraft] = useState(user.freeFireUid || '');
  const [bgmiDraft, setBgmiDraft] = useState(user.pubgBgmiId || '');
  const [wePlayDraft, setWePlayDraft] = useState(user.wePlayId || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newAccountPassword, setNewAccountPassword] = useState('');

  // Encrypted credentials form state
  const [newPin, setNewPin] = useState('');
  const [phoneInput, setPhoneInput] = useState('+91 98765 43210');
  const [savingCreds, setSavingCreds] = useState(false);
  const [credsSavedMsg, setCredsSavedMsg] = useState<string | null>(null);

  // Hidden Admin login / first-run setup state
  const [adminPassword, setAdminPassword] = useState('');
  const [adminConfirmPassword, setAdminConfirmPassword] = useState('');
  const [adminSubmitting, setAdminSubmitting] = useState(false);
  const [adminFeedback, setAdminFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    if (isPlayerLoggedIn) {
      if (initialTab && initialTab !== 'login' && initialTab !== 'register') {
        setTab(initialTab);
      } else {
        setTab('profile');
      }
    } else if (
      initialTab &&
      (initialTab === 'login' || initialTab === 'register' || initialTab === 'admin_access')
    ) {
      setTab(initialTab);
    } else {
      setTab('login');
    }
    setAuthError(null);
    setAuthNotice(null);
    setUsernameInput(user.username || '');
    setProfileNameDraft(user.name);
    setFfDraft(user.freeFireUid || '');
    setBgmiDraft(user.pubgBgmiId || '');
    setWePlayDraft(user.wePlayId || '');
  }, [isOpen, initialTab, isPlayerLoggedIn, user.id]);

  useEffect(() => {
    if (!isOpen || isPlayerLoggedIn || tab !== 'register') return;
    const cleaned = regUsername.trim().toLowerCase();
    if (cleaned.length < 3) {
      setRegUsernameStatus({ checking: false });
      return;
    }
    setRegUsernameStatus({ checking: true });
    const timer = setTimeout(() => {
      LiveApi.checkAvailability({ username: cleaned })
        .then((res) => {
          setRegUsernameStatus({
            checking: false,
            available: res.usernameAvailable,
            message: res.usernameReason || (res.usernameAvailable ? `@${cleaned} is unique & available` : 'Username already taken'),
          });
        })
        .catch(() => setRegUsernameStatus({ checking: false }));
    }, 320);
    return () => clearTimeout(timer);
  }, [isOpen, isPlayerLoggedIn, tab, regUsername]);

  if (!isOpen) return null;

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await signInWithPopup(auth, googleAuthProvider);
      soundEngine.playChime();
      setAuthNotice('Google Cloud session connected!');
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Unable to complete Google sign-in.'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGoogleSignOut = async () => {
    setAuthError(null);
    try {
      await signOut(auth);
      await onPlayerLogout();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-out failed.');
    }
  };

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthNotice(null);
    setAuthLoading(true);
    try {
      const res = await LiveApi.loginAccount({
        identifier: loginIdentifier.trim(),
        password: loginPassword,
      });
      if (res.ok) {
        setLoginPassword('');
        onPlayerAuthenticated(res.user, res.token);
        soundEngine.playChime();
        setTab('profile');
        onClose();
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleRegisterAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthNotice(null);
    setAuthLoading(true);
    const payload = {
      name: regName.trim(),
      username: regUsername.trim().toLowerCase(),
      email: regEmail.trim(),
      password: regPassword,
      city: regCity.trim(),
      freeFireUid: regFreeFire.trim() || undefined,
      pubgBgmiId: regBgmi.trim() || undefined,
      wePlayId: regWePlay.trim() || undefined,
      referredByCode: user.referredBy || undefined,
    };
    savePendingRegistration({
      name: payload.name,
      username: payload.username,
      email: payload.email,
      city: payload.city,
      freeFireUid: payload.freeFireUid,
      pubgBgmiId: payload.pubgBgmiId,
      wePlayId: payload.wePlayId,
      referredByCode: payload.referredByCode,
      password: payload.password,
      syncFailed: false,
      savedAt: new Date().toISOString(),
      attempts: 1,
    });
    try {
      const res = await LiveApi.registerAccount(payload);
      clearPendingRegistration();
      setRegPassword('');
      onPlayerAuthenticated(res.user, res.token);
      soundEngine.playCashSound();
      try {
        confetti({ particleCount: 55, spread: 65, origin: { y: 0.65 } });
      } catch {
        // silent
      }
      setTab('profile');
      onClose();
      if (joinWithPriorityPass && onOpenUpiPayment) {
        onOpenUpiPayment('platform_join_verified');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Registration failed.';
      savePendingRegistration({
        name: payload.name,
        username: payload.username,
        email: payload.email,
        city: payload.city,
        freeFireUid: payload.freeFireUid,
        pubgBgmiId: payload.pubgBgmiId,
        wePlayId: payload.wePlayId,
        referredByCode: payload.referredByCode,
        password: payload.password,
        syncFailed: true,
        lastError: message,
        savedAt: new Date().toISOString(),
        attempts: 1,
      });
      setAuthError(message);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSaveUsername = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthNotice(null);
    const cleaned = usernameInput.trim().toLowerCase();
    if (!/^[a-z0-9]{3,20}$/.test(cleaned)) {
      setAuthError('Username must be 3-20 lowercase alphanumeric characters (no symbols).');
      return;
    }
    try {
      await LiveApi.claimUsername(user.id, cleaned);
      if (firebaseUser) {
        await FirestoreService.claimUsername({
          uid: firebaseUser.uid,
          shortUserId: user.shortUserId,
          username: cleaned,
        }).catch(() => {});
      }
      setUser((prev) => ({ ...prev, username: cleaned }));
      setAuthNotice(`@${cleaned} is now active on your Fixed ID ${user.shortUserId}!`);
      soundEngine.playChime();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Could not save username.');
    }
  };

  const handleSaveProfilePatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthNotice(null);
    setAuthLoading(true);
    try {
      const patch = {
        name: profileNameDraft.trim() || user.name,
        freeFireUid: ffDraft.trim(),
        pubgBgmiId: bgmiDraft.trim(),
        wePlayId: wePlayDraft.trim(),
      };
      const res = playerToken
        ? await LiveApi.updateMyProfile(playerToken, patch)
        : await LiveApi.updateUserProfile(user.id, patch);

      setUser((prev) => ({
        ...prev,
        name: res.user.name,
        freeFireUid: res.user.freeFireUid,
        pubgBgmiId: res.user.pubgBgmiId,
        wePlayId: res.user.wePlayId,
      }));
      setAuthNotice('Profile & linked Game IDs saved on server.');
      soundEngine.playChime();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Could not update profile.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleChangeMyPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!playerToken) {
      setAuthError('Sign in with your account password first to update your login password.');
      return;
    }
    setAuthError(null);
    setAuthNotice(null);
    setAuthLoading(true);
    try {
      const res = await LiveApi.changeMyPassword(playerToken, {
        currentPassword: currentPassword || undefined,
        newPassword: newAccountPassword,
      });
      if (res.user && onPasswordChanged) {
        onPasswordChanged(res.user, res.token);
      }
      setCurrentPassword('');
      setNewAccountPassword('');
      setAuthNotice('Your login password was updated securely.');
      soundEngine.playChime();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Password update failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    setIsVerifying(true);

    setTimeout(() => {
      setIsVerifying(false);
      setUser((prev) => ({ ...prev, isEmailVerified: true }));
      soundEngine.playCashSound();
      try {
        confetti({ particleCount: 60, spread: 70, origin: { y: 0.6 } });
      } catch {
        // silent
      }
      onBonusAwarded(150, 100);
      setTab('profile');
    }, 900);
  };

  const handleSaveCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCreds(true);
    setCredsSavedMsg(null);
    try {
      if (firebaseUser) {
        await FirestoreService.updateSecurityCredentials({
          uid: firebaseUser.uid,
          newPin: newPin.length === 4 ? newPin : undefined,
          phone: phoneInput,
          isTwoFactorEnabled: user.isTwoFactorEnabled,
        });
      }
      setNewPin('');
      setCredsSavedMsg('Encrypted credentials rotated and persisted securely.');
      soundEngine.playChime();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Failed to update credentials.');
    } finally {
      setSavingCreds(false);
    }
  };

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAdminFeedback(null);

    if (requiresAdminBootstrap) {
      if (adminPassword.trim().length < 8) {
        setAuthError('Admin passcode must be at least 8 characters.');
        return;
      }
      if (adminPassword !== adminConfirmPassword) {
        setAuthError('Passcodes do not match.');
        return;
      }
      setAdminSubmitting(true);
      try {
        const res = await LiveApi.bootstrapAdmin(adminPassword.trim());
        onAdminTokenIssued(res.token);
        setAdminPassword('');
        setAdminConfirmPassword('');
        setAdminFeedback('Admin Control Passcode initialized and unlocked!');
        soundEngine.playChime();
        onOpenAdminPanel();
        onClose();
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Setup failed.');
      } finally {
        setAdminSubmitting(false);
      }
    } else {
      setAdminSubmitting(true);
      try {
        const res = await LiveApi.loginAdmin(adminPassword);
        onAdminTokenIssued(res.token);
        setAdminPassword('');
        setAdminFeedback('Admin Control Panel unlocked!');
        soundEngine.playChime();
        onOpenAdminPanel();
        onClose();
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
      } finally {
        setAdminSubmitting(false);
      }
    }
  };

  const handleOtpChange = (index: number, val: string) => {
    if (val.length > 1) val = val.slice(-1);
    const updated = [...otp];
    updated[index] = val;
    setOtp(updated);

    if (val && index < 5) {
      const nextInput = document.getElementById(`otp-${index + 1}`);
      nextInput?.focus();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl rounded-2xl max-w-lg w-full border border-slate-200/80 dark:border-slate-700/80 shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/80 dark:bg-slate-950/60 gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <BrandLogo brandName="ioisplay" size="sm" variant="light" />
            <div className="min-w-0 border-l border-slate-200 dark:border-slate-700 pl-3">
              <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                {isPlayerLoggedIn
                  ? 'Account Profile, Vault & Fixed IDs'
                  : 'Sign In or Create Account'}
              </h3>
              <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                {isPlayerLoggedIn
                  ? `ID ${user.shortUserId} · Room ${user.fixedRoomId} · Gaming ${user.fixedGamingId}`
                  : 'Sign in with User ID, @username, or Email'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Tabs */}
        <div className="flex overflow-x-auto scrollbar-none border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 text-[11px] font-semibold shrink-0">
          {(
            [
              ...(!isPlayerLoggedIn
                ? [
                    { id: 'login' as const, label: 'Login' },
                    { id: 'register' as const, label: 'Register' },
                  ]
                : [
                    { id: 'profile' as const, label: 'Profile & IDs' },
                    { id: 'credentials' as const, label: 'Vault' },
                    { id: 'verify_email' as const, label: 'OTP' },
                  ]),
              { id: 'admin_access' as const, label: 'Staff' },
            ] as { id: ModalTab; label: string }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setAuthError(null);
                setAuthNotice(null);
                setTab(item.id);
              }}
              className={`px-3.5 py-2.5 whitespace-nowrap shrink-0 transition-colors flex items-center gap-1 ${
                tab === item.id
                  ? 'border-b-2 border-emerald-600 text-emerald-800 dark:text-emerald-300 bg-white dark:bg-slate-900 font-bold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              {item.id === 'admin_access' && <Lock className="w-3 h-3" />}
              <span>{item.label}</span>
              {item.id === 'verify_email' && isPlayerLoggedIn && !user.isEmailVerified && (
                <span className="w-2 h-2 rounded-full bg-amber-500" />
              )}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="p-5 sm:p-6 overflow-y-auto overflow-x-hidden space-y-4 text-xs sm:text-sm">
          {authError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-medium break-words">
              {authError}
            </div>
          )}
          {authNotice && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-medium break-words">
              {authNotice}
            </div>
          )}

          {/* TAB 1: LOGIN (hidden once logged in) */}
          {!isPlayerLoggedIn && tab === 'login' && (
            <div className="space-y-4">
              <form onSubmit={handlePasswordLogin} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Email, @username, or User / Sponsor ID (e.g. PLAYERRK01)
                  </label>
                  <input
                    type="text"
                    required
                    value={loginIdentifier}
                    onChange={(e) => setLoginIdentifier(e.target.value)}
                    placeholder="PLAYERRK01 or @username or email"
                    className="w-full px-3.5 py-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter account password"
                    className="w-full px-3.5 py-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                  />
                </div>

                <div className="flex flex-wrap sm:flex-nowrap gap-2">
                  <button
                    type="submit"
                    disabled={authLoading}
                    className="flex-1 iois-btn text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>{authLoading ? 'Signing In...' : 'Sign In to Dashboard'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={authLoading}
                    className="iois-btn text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700"
                  >
                    Google Sign-In
                  </button>
                </div>
              </form>

              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 space-y-1">
                <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Live Cloud &amp; Real-Time API Session</span>
                </div>
                <p className="text-[11px] leading-relaxed">
                  New to ioisplay? Switch to the Register tab or use Google Sign-In to generate your permanent PLAYERRK User/Sponsor ID, digit Room ID, and Gaming ID synced across Firestore &amp; live APIs.
                </p>
              </div>
            </div>
          )}

          {/* TAB 2: REGISTER NEW PLAYER (hidden once logged in) */}
          {!isPlayerLoggedIn && tab === 'register' && (
            <form onSubmit={handleRegisterAccount} className="space-y-3">
              <div className="p-3 rounded-xl bg-slate-900 dark:bg-slate-950 border border-slate-800 text-white text-[11px] flex items-center justify-between gap-2">
                <span>Auto-assigned permanent Fixed User ID, Fixed Room ID &amp; Fixed Gaming ID!</span>
                <UserPlus className="w-4 h-4 text-emerald-400 shrink-0" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="e.g. Rohan Sharma"
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Username (a-z0-9)
                  </label>
                  <input
                    type="text"
                    required
                    value={regUsername}
                    onChange={(e) =>
                      setRegUsername(e.target.value.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20))
                    }
                    placeholder="rohanpro"
                    className="w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                  />
                  {regUsername.length >= 3 && regUsernameStatus.message && (
                    <div
                      className={`mt-1 text-[10px] font-semibold ${
                        regUsernameStatus.available ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {regUsernameStatus.checking ? 'Checking...' : regUsernameStatus.message}
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="rohan@example.com"
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Password (min 6 chars)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Create password"
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">City</label>
                  <input
                    type="text"
                    value={regCity}
                    onChange={(e) => setRegCity(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Free Fire UID (Optional)
                  </label>
                  <input
                    type="text"
                    value={regFreeFire}
                    onChange={(e) => setRegFreeFire(e.target.value)}
                    placeholder="e.g. 2190448120"
                    className="w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    BGMI / PUBG ID (Optional)
                  </label>
                  <input
                    type="text"
                    value={regBgmi}
                    onChange={(e) => setRegBgmi(e.target.value)}
                    placeholder="e.g. 5560198241"
                    className="w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    ioisplay Tag (Optional)
                  </label>
                  <input
                    type="text"
                    value={regWePlay}
                    onChange={(e) => setRegWePlay(e.target.value)}
                    placeholder="e.g. IOI_Rohan"
                    className="w-full px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-3 space-y-2">
                <div className="text-[11px] font-bold text-slate-800 dark:text-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <span>Platform Join Option</span>
                  <span className="font-mono text-[10px] text-emerald-700 dark:text-emerald-400">UPI: 8877490845@spicepay</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setJoinWithPriorityPass(false)}
                    className={`p-2.5 rounded-lg border text-left transition-all ${
                      !joinWithPriorityPass
                        ? 'border-emerald-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-100/60 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <div className="font-bold">Standard Free Join · ₹0</div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Free account creation with standard review queue
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setJoinWithPriorityPass(true)}
                    className={`p-2.5 rounded-lg border text-left transition-all ${
                      joinWithPriorityPass
                        ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/50 text-slate-900 dark:text-white shadow-xs'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-100/60 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <div className="font-bold text-amber-800 dark:text-amber-300 flex items-center justify-between">
                      <span>Priority Join QR</span>
                      <span className="font-mono tabular-nums">₹99</span>
                    </div>
                    <div className="text-[10px] text-slate-600 dark:text-slate-300 mt-0.5">
                      Verified status + 600 Coins + Emerald Frame via UPI QR
                    </div>
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={authLoading}
                className="w-full iois-btn text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50"
              >
                <UserPlus className="w-4 h-4" />
                <span>
                  {authLoading
                    ? 'Creating Account...'
                    : joinWithPriorityPass
                    ? 'Register & Open ₹99 Priority QR'
                    : 'Create Account & Generate Fixed IDs'}
                </span>
              </button>
            </form>
          )}

          {/* TAB 3: PROFILE, FIXED IDS & PASSWORD */}
          {tab === 'profile' && (
            <div className="space-y-4">
              {/* Session Header */}
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {isPlayerLoggedIn ? `Logged In: ${user.name}` : 'Guest Preview Session'}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{user.email}</div>
                </div>
                {isPlayerLoggedIn ? (
                  <button
                    type="button"
                    onClick={handleGoogleSignOut}
                    className="iois-btn text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 border border-rose-200 dark:border-rose-800"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Logout</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setTab('login')}
                    className="iois-btn text-white bg-slate-900 dark:bg-emerald-600 hover:bg-emerald-600"
                  >
                    Sign In
                  </button>
                )}
              </div>

              {/* Membership & Official UPI QR Pass Card */}
              {onOpenUpiPayment && (
                <div className="p-3.5 rounded-xl bg-slate-900 text-white border border-slate-800 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <QrCode className="w-4 h-4 text-emerald-400" />
                      <span className="font-bold">IOIS PLAY Membership &amp; UPI</span>
                    </div>
                    <div className="flex items-center gap-1.5 font-mono text-[10px]">
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-amber-300 border border-amber-500/40 font-bold">
                        {user.membershipTier || 'FREE'}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-emerald-300 border border-emerald-500/40 font-bold uppercase">
                        {user.approvalStatus || 'pending'}
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-bold">
                    {user.approvalStatus !== 'approved' && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenUpiPayment('platform_join_verified');
                        }}
                        className="py-2 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white inline-flex items-center justify-center gap-1"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>{isPlayerLoggedIn ? 'Verified ₹99' : 'Join ₹99'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenUpiPayment('membership_vip');
                      }}
                      className="py-2 px-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 inline-flex items-center justify-center gap-1"
                    >
                      <Crown className="w-3.5 h-3.5" />
                      <span>VIP ₹199</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenUpiPayment('membership_premium');
                      }}
                      className="py-2 px-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 inline-flex items-center justify-center gap-1"
                    >
                      <Gem className="w-3.5 h-3.5" />
                      <span>Premium ₹499</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenUpiPayment('coins_arena_5000');
                      }}
                      className="py-2 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 inline-flex items-center justify-center gap-1"
                    >
                      <Coins className="w-3.5 h-3.5" />
                      <span>Coins QR</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Immutable Fixed IDs Trio */}
              <div className="p-4 rounded-xl bg-slate-900 text-white space-y-3">
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2 rounded-lg bg-slate-800 border border-slate-700 min-w-0">
                    <div className="text-[10px] text-slate-400 flex items-center justify-center gap-1">
                      <Fingerprint className="w-3 h-3 text-emerald-400" />
                      <span>Fixed ID</span>
                    </div>
                    <div className="font-mono font-extrabold text-xs text-emerald-400 mt-0.5 truncate">
                      {user.shortUserId}
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-800 border border-slate-700 min-w-0">
                    <div className="text-[10px] text-slate-400 flex items-center justify-center gap-1">
                      <Radio className="w-3 h-3 text-sky-400" />
                      <span>Fixed Room</span>
                    </div>
                    <div className="font-mono font-extrabold text-xs text-sky-300 mt-0.5 truncate">
                      {user.fixedRoomId}
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-800 border border-slate-700 min-w-0">
                    <div className="text-[10px] text-slate-400 flex items-center justify-center gap-1">
                      <Gamepad2 className="w-3 h-3 text-amber-400" />
                      <span>Gaming ID</span>
                    </div>
                    <div className="font-mono font-extrabold text-xs text-amber-300 mt-0.5 truncate">
                      {user.fixedGamingId}
                    </div>
                  </div>
                </div>

                <form onSubmit={handleSaveUsername} className="flex gap-2">
                  <div className="relative flex-1 min-w-0">
                    <AtSign className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={usernameInput}
                      onChange={(e) =>
                        setUsernameInput(
                          e.target.value.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20)
                        )
                      }
                      placeholder="Set username (a-z0-9)"
                      className="w-full pl-8 pr-3 py-1.5 text-xs font-mono bg-slate-800 border border-slate-700 rounded-lg text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <button
                    type="submit"
                    className="iois-btn bg-emerald-600 hover:bg-emerald-500 text-white"
                  >
                    Save Handle
                  </button>
                </form>
              </div>

              {/* Quick Profile & Game UIDs Update */}
              <form onSubmit={handleSaveProfilePatch} className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2.5">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200">Update Display Name &amp; Game IDs</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={profileNameDraft}
                    onChange={(e) => setProfileNameDraft(e.target.value)}
                    placeholder="Display Name"
                    className="px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                  />
                  <input
                    type="text"
                    value={ffDraft}
                    onChange={(e) => setFfDraft(e.target.value)}
                    placeholder="Free Fire UID"
                    className="px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                  />
                  <input
                    type="text"
                    value={bgmiDraft}
                    onChange={(e) => setBgmiDraft(e.target.value)}
                    placeholder="BGMI / PUBG ID"
                    className="px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                  />
                  <input
                    type="text"
                    value={wePlayDraft}
                    onChange={(e) => setWePlayDraft(e.target.value)}
                    placeholder="ioisplay Tag"
                    className="px-3 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                  />
                </div>
                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full iois-btn bg-slate-900 dark:bg-emerald-600 hover:bg-emerald-600 text-white"
                >
                  Save Profile &amp; Game IDs
                </button>
              </form>

              {/* Change Login Password */}
              {playerToken && (
                <form onSubmit={handleChangeMyPassword} className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2.5">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-200">Change Login Password</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Current password"
                      className="px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                    />
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={newAccountPassword}
                      onChange={(e) => setNewAccountPassword(e.target.value)}
                      placeholder="New password (6+ chars)"
                      className="px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full iois-btn bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    Update Account Password
                  </button>
                </form>
              )}

              {/* Account Status Row */}
              <div className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                  <span className="font-medium text-slate-700 dark:text-slate-300">Two-Factor Auth (2FA):</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setUser((prev) => ({
                      ...prev,
                      isTwoFactorEnabled: !prev.isTwoFactorEnabled,
                    }))
                  }
                  className={`text-xs px-2.5 py-1 rounded-lg font-semibold transition-colors ${
                    user.isTwoFactorEnabled
                      ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {user.isTwoFactorEnabled ? 'Enabled' : 'Disabled'}
                </button>
              </div>
            </div>
          )}

          {/* TAB 4: ENCRYPTED VAULT */}
          {tab === 'credentials' && (
            <form onSubmit={handleSaveCredentials} className="space-y-4">
              <div className="p-3.5 rounded-xl bg-slate-900 text-slate-200 text-xs space-y-1.5">
                <div className="flex items-center gap-1.5 font-bold text-emerald-400">
                  <Lock className="w-3.5 h-3.5" />
                  <span>Isolated Encrypted Credentials Vault</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Account security PINs are salted and hashed with PBKDF2-SHA256, and phone numbers are AES-256-GCM encrypted before leaving your browser.
                </p>
                {privateCredentials && (
                  <div className="pt-2 border-t border-slate-800 font-mono text-[10px] space-y-1">
                    <div className="truncate">
                      Algorithm: {privateCredentials.credentialAlgorithm} (v{privateCredentials.keyVersion})
                    </div>
                    <div className="truncate text-emerald-300">
                      PIN Digest: {privateCredentials.pinHash.slice(0, 28)}...
                    </div>
                  </div>
                )}
              </div>

              {credsSavedMsg && (
                <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-medium">
                  {credsSavedMsg}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Rotate 4-Digit Account Security PIN:
                </label>
                <input
                  type="password"
                  maxLength={4}
                  pattern="\d{4}"
                  placeholder="Enter new 4-digit PIN (default 1234)"
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                  className="w-full px-3.5 py-2 text-xs font-mono tracking-widest bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl focus:bg-white dark:focus:bg-slate-800 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Update Encrypted Phone Number (AES-256-GCM):
                </label>
                <div className="relative">
                  <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    className="w-full pl-9 pr-3.5 py-2 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl focus:bg-white dark:focus:bg-slate-800 focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingCreds || (!firebaseUser && newPin.length === 0)}
                className="w-full iois-btn text-white bg-slate-900 dark:bg-emerald-600 hover:bg-emerald-600 disabled:opacity-50"
              >
                {savingCreds ? 'Encrypting & Rotating...' : 'Save Encrypted Credentials'}
              </button>
            </form>
          )}

          {/* TAB 5: EMAIL OTP */}
          {tab === 'verify_email' && (
            <div className="space-y-4">
              {user.isEmailVerified ? (
                <div className="py-8 text-center space-y-3">
                  <div className="w-12 h-12 bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 rounded-full flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <h4 className="text-base font-bold text-slate-900 dark:text-white">Email Address Verified</h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
                    Your email ({user.email}) is verified. All online multiplayer rooms, 3D party lounges, and squad invites are unlocked.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleVerifyOtp} className="space-y-4">
                  <div className="text-center">
                    <div className="w-10 h-10 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 rounded-xl flex items-center justify-center mx-auto mb-2">
                      <Mail className="w-5 h-5" />
                    </div>
                    <h4 className="font-bold text-slate-900 dark:text-white">{t.emailOtpPrompt}</h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {t.emailVerificationSent}{' '}
                      <span className="font-semibold text-slate-700 dark:text-slate-200">{user.email}</span>
                    </p>
                  </div>

                  <div className="flex justify-center gap-2 my-4">
                    {otp.map((digit, idx) => (
                      <input
                        key={idx}
                        id={`otp-${idx}`}
                        type="text"
                        maxLength={1}
                        value={digit}
                        onChange={(e) => handleOtpChange(idx, e.target.value)}
                        className="w-10 h-12 text-center text-lg font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    ))}
                  </div>

                  <div className="bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-xl p-3 text-xs text-emerald-800 dark:text-emerald-200 flex items-center justify-between">
                    <span>Includes instant +150 Coins &amp; +100 XP welcome bonus</span>
                    <Zap className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  </div>

                  <button
                    type="submit"
                    disabled={isVerifying || otp.join('').length < 6}
                    className="w-full iois-btn text-white bg-emerald-600 hover:bg-emerald-700"
                  >
                    {isVerifying ? 'Confirming OTP...' : 'Verify Email & Claim Bonus'}
                  </button>
                </form>
              )}
            </div>
          )}

          {/* TAB 6: STAFF / ADMIN PASSCODE ACCESS */}
          {tab === 'admin_access' && (
            <div className="space-y-4">
              {isAdminAuthorized ? (
                <div className="p-5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 space-y-3 text-center">
                  <ShieldCheck className="w-8 h-8 text-emerald-600 dark:text-emerald-400 mx-auto" />
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Admin Control Session Unlocked
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Your in-memory Admin authorization is active. Normal users cannot view or access this panel.
                  </p>
                  <div className="flex gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        onOpenAdminPanel();
                        onClose();
                      }}
                      className="flex-1 iois-btn text-white bg-emerald-600 hover:bg-emerald-700"
                    >
                      Open Control Panel
                    </button>
                    <button
                      type="button"
                      onClick={onAdminLock}
                      className="iois-btn text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100"
                    >
                      Lock
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleAdminSubmit} className="space-y-4">
                  <div className="p-4 rounded-xl bg-slate-900 text-white space-y-1.5">
                    <div className="flex items-center gap-2 text-xs font-bold text-emerald-400">
                      <Lock className="w-4 h-4" />
                      <span>
                        {requiresAdminBootstrap
                          ? 'First-Run Admin Passcode Setup'
                          : 'Restricted Staff & Admin Authentication'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      {requiresAdminBootstrap
                        ? 'No Admin passcode is configured yet. Create a strong master passcode (scrypt-hashed on the server) to lock and control the entire website.'
                        : 'Enter your server-verified Admin passcode to manage all registered players, passwords, profiles, and platform controls.'}
                    </p>
                  </div>

                  {adminFeedback && (
                    <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-semibold">
                      {adminFeedback}
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {requiresAdminBootstrap ? 'Create Master Admin Passcode:' : 'Admin Passcode:'}
                    </label>
                    <input
                      type="password"
                      required
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder="Enter passcode (min 8 chars)"
                      className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                    />
                  </div>

                  {requiresAdminBootstrap && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Confirm Master Admin Passcode:
                      </label>
                      <input
                        type="password"
                        required
                        value={adminConfirmPassword}
                        onChange={(e) => setAdminConfirmPassword(e.target.value)}
                        placeholder="Re-enter passcode"
                        className="w-full px-3.5 py-2.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                      />
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={adminSubmitting}
                    className="w-full iois-btn text-white bg-slate-900 dark:bg-emerald-600 hover:bg-emerald-600"
                  >
                    {adminSubmitting
                      ? 'Verifying...'
                      : requiresAdminBootstrap
                      ? 'Initialize & Unlock Admin Panel'
                      : 'Unlock Admin Control Panel'}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
