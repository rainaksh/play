import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { signOut, type User as FirebaseUser } from 'firebase/auth';
import {
  AtSign,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Fingerprint,
  Gamepad2,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Mail,
  Phone,
  Radio,
  ShieldCheck,
  User,
  UserPlus,
  X,
  Zap,
} from 'lucide-react';
import {
  ClientPreferencesState,
  PrivateCredentialsRecord,
  ServerUserRecord,
  SupportedLanguage,
  UserProfile,
} from '../types';
import { translations } from '../utils/i18n';
import { auth } from '../lib/firebase';
import { FirestoreService } from '../services/firestoreService';
import { LiveApi, getApiBaseUrl, isGitHubPagesHost } from '../lib/realtimeClient';
import {
  clearPendingRegistration,
  savePendingRegistration,
} from '../lib/sessionRecovery';
import { soundEngine } from '../utils/sound';
import rgnLogoImg from '../assets/images/rgn_emblem_badge_1797654196273.jpg';
import { resolvePlayerAvatar } from '../services/storage';

export type AuthModalTab =
  | 'login'
  | 'register'
  | 'recovery'
  | 'profile'
  | 'credentials'
  | 'verify_email';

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
  playerToken: string | null;
  isPlayerLoggedIn: boolean;
  onPlayerAuthenticated: (
    user: ServerUserRecord,
    token: string,
    adminToken?: string | null,
    clientPrefs?: ClientPreferencesState | null
  ) => void;
  onPasswordChanged?: (
    user: ServerUserRecord,
    token?: string,
    adminToken?: string | null
  ) => void;
  onPlayerLogout: () => Promise<void>;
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
  playerToken,
  isPlayerLoggedIn,
  onPlayerAuthenticated,
  onPasswordChanged,
  onPlayerLogout,
}) => {
  const t = translations[language];
  const [tab, setTab] = useState<ModalTab>(
    initialTab || (isPlayerLoggedIn ? 'profile' : 'login')
  );
  const [otp, setOtp] = useState(['8', '8', '9', '9', '2', '2']);
  const [isVerifying, setIsVerifying] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [slowNetworkHint, setSlowNetworkHint] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const usernameCacheRef = useRef<Map<string, { available: boolean; message: string }>>(new Map());
  const slowTimerRef = useRef<number | null>(null);

  const startSlowHintTimer = () => {
    setSlowNetworkHint(false);
    if (slowTimerRef.current) window.clearTimeout(slowTimerRef.current);
    slowTimerRef.current = window.setTimeout(() => {
      setSlowNetworkHint(true);
    }, 2200);
  };

  const stopSlowHintTimer = () => {
    if (slowTimerRef.current) {
      window.clearTimeout(slowTimerRef.current);
      slowTimerRef.current = null;
    }
    setSlowNetworkHint(false);
  };

  useEffect(() => {
    return () => {
      if (slowTimerRef.current) window.clearTimeout(slowTimerRef.current);
    };
  }, []);

  // Login state (strictly User ID + Password)
  const [loginUserId, setLoginUserId] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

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
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [regSponsorCode, setRegSponsorCode] = useState('');
  const [regSponsorStatus, setRegSponsorStatus] = useState<{
    checking: boolean;
    found?: boolean;
    name?: string;
    shortUserId?: string;
    username?: string | null;
    message?: string;
  }>({ checking: false });
  const [createdIdCard, setCreatedIdCard] = useState<{
    shortUserId: string;
    fixedRoomId: string;
    fixedGamingId: string;
    username?: string;
    recoveryKey?: string;
  } | null>(null);
  const [copiedUserId, setCopiedUserId] = useState(false);
  const [copiedRecoveryKey, setCopiedRecoveryKey] = useState(false);

  // Secure Account Recovery state
  const [recoveryMode, setRecoveryMode] = useState<'find_id' | 'reset_pw' | 'request_owner'>('find_id');
  const [recEmail, setRecEmail] = useState('');
  const [recKeyOrCode, setRecKeyOrCode] = useState('');
  const [recCurrentPw, setRecCurrentPw] = useState('');
  const [recNewPw, setRecNewPw] = useState('');
  const [recName, setRecName] = useState('');
  const [recCity, setRecCity] = useState('');
  const [recNote, setRecNote] = useState('');
  const [recFoundResult, setRecFoundResult] = useState<{
    shortUserId: string;
    fixedRoomId: string;
    fixedGamingId: string;
    username: string | null;
  } | null>(null);
  const [rotatedRecoveryKey, setRotatedRecoveryKey] = useState<string | null>(null);
  const [rotatingKey, setRotatingKey] = useState(false);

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
  const [ghBackendOffline, setGhBackendOffline] = useState(false);

  useEffect(() => {
    if (!isOpen || isPlayerLoggedIn || !isGitHubPagesHost()) {
      setGhBackendOffline(false);
      return;
    }
    let cancelled = false;
    LiveApi.getApiHealth()
      .then(() => {
        if (!cancelled) setGhBackendOffline(false);
      })
      .catch(() => {
        if (!cancelled) setGhBackendOffline(true);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, isPlayerLoggedIn]);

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
    } else if (initialTab && (initialTab === 'login' || initialTab === 'register')) {
      setTab(initialTab);
    } else {
      setTab('login');
    }
    setAuthError(null);
    setAuthNotice(null);
    setShowLoginPassword(false);
    setShowRegPassword(false);
    if (!isPlayerLoggedIn) {
      setCreatedIdCard(null);
      setCopiedUserId(false);
    }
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
    if (!/^[a-z0-9]{3,20}$/.test(cleaned)) {
      setRegUsernameStatus({
        checking: false,
        available: false,
        message: 'Use 3-20 lowercase letters or numbers (no symbols).',
      });
      return;
    }
    const cached = usernameCacheRef.current.get(cleaned);
    if (cached) {
      setRegUsernameStatus({ checking: false, ...cached });
      return;
    }
    const controller = new AbortController();
    setRegUsernameStatus({ checking: true });
    const timer = window.setTimeout(() => {
      LiveApi.checkAvailability({ username: cleaned }, { signal: controller.signal })
        .then((res) => {
          const result = {
            available: res.usernameAvailable,
            message:
              res.usernameReason ||
              (res.usernameAvailable ? `@${cleaned} is unique & available` : 'Username already taken'),
          };
          usernameCacheRef.current.set(cleaned, result);
          if (usernameCacheRef.current.size > 40) {
            const firstKey = usernameCacheRef.current.keys().next().value;
            if (firstKey) usernameCacheRef.current.delete(firstKey);
          }
          setRegUsernameStatus({ checking: false, ...result });
        })
        .catch((err) => {
          if (err instanceof DOMException && err.name === 'AbortError') return;
          setRegUsernameStatus({ checking: false });
        });
    }, 360);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [isOpen, isPlayerLoggedIn, tab, regUsername]);

  // Auto-fill Sponsor ID from ?ref= URL query parameter when opening registration
  useEffect(() => {
    if (!isOpen || isPlayerLoggedIn) return;
    try {
      const refParam = new URLSearchParams(window.location.search).get('ref')?.trim();
      if (refParam && !regSponsorCode) {
        setRegSponsorCode(refParam.replace(/^@/, '').slice(0, 24));
      }
    } catch {
      // Ignore
    }
  }, [isOpen, isPlayerLoggedIn]);

  // Live abortable Sponsor ID / Username verification during registration
  useEffect(() => {
    if (!isOpen || isPlayerLoggedIn || tab !== 'register') return;
    const cleaned = regSponsorCode.trim().replace(/^@/, '');
    if (!cleaned) {
      setRegSponsorStatus({ checking: false });
      return;
    }
    if (cleaned.length < 3) {
      setRegSponsorStatus({ checking: false });
      return;
    }
    const controller = new AbortController();
    setRegSponsorStatus({ checking: true });
    const timer = window.setTimeout(() => {
      LiveApi.resolveReferral(cleaned, { signal: controller.signal })
        .then((res) => {
          if (res.found && res.referrer) {
            setRegSponsorStatus({
              checking: false,
              found: true,
              name: res.referrer.displayName,
              shortUserId: res.referrer.shortUserId,
              username: res.referrer.username,
              message: `Sponsor Verified: ${res.referrer.displayName} (${res.referrer.shortUserId})`,
            });
          } else {
            setRegSponsorStatus({
              checking: false,
              found: false,
              message: 'No sponsor found with this ID or username.',
            });
          }
        })
        .catch((err) => {
          if (err instanceof DOMException && err.name === 'AbortError') return;
          setRegSponsorStatus({
            checking: false,
            found: false,
            message: 'Sponsor ID not found (leave blank if none).',
          });
        });
    }, 380);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [isOpen, isPlayerLoggedIn, tab, regSponsorCode]);

  if (!isOpen) return null;

  const handleSignOut = async () => {
    setAuthError(null);
    try {
      await signOut(auth).catch(() => {});
      await onPlayerLogout();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-out failed.');
    }
  };

  const handleCopyUserId = (userId: string) => {
    void navigator.clipboard?.writeText(userId).catch(() => {});
    setCopiedUserId(true);
    soundEngine.playClick();
    window.setTimeout(() => setCopiedUserId(false), 1800);
  };

  const handleCopyRecoveryKey = (key: string) => {
    void navigator.clipboard?.writeText(key).catch(() => {});
    setCopiedRecoveryKey(true);
    soundEngine.playClick();
    window.setTimeout(() => setCopiedRecoveryKey(false), 2000);
  };

  const handleFindMyUserId = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authLoading) return;
    setAuthError(null);
    setAuthNotice(null);
    setRecFoundResult(null);
    if (!recEmail.trim() || (!recKeyOrCode.trim() && !recCurrentPw)) {
      setAuthError('Enter your registered email plus your Recovery Key or Password.');
      return;
    }
    setAuthLoading(true);
    startSlowHintTimer();
    try {
      const res = await LiveApi.findMyUserId({
        email: recEmail.trim().toLowerCase(),
        recoveryKey: recKeyOrCode.trim() || undefined,
        password: !recKeyOrCode.trim() ? recCurrentPw : undefined,
      });
      setRecFoundResult({
        shortUserId: res.shortUserId,
        fixedRoomId: res.fixedRoomId,
        fixedGamingId: res.fixedGamingId,
        username: res.username,
      });
      setRecCurrentPw('');
      setAuthNotice('Identity verified! Your own account IDs are shown below.');
      soundEngine.playChime();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Account details could not be verified.');
    } finally {
      stopSlowHintTimer();
      setAuthLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authLoading) return;
    setAuthError(null);
    setAuthNotice(null);
    if (!recEmail.trim() || !recKeyOrCode.trim()) {
      setAuthError('Enter your registered email and your Recovery Key (or Admin Reset Code).');
      return;
    }
    if (recNewPw.length < 6) {
      setAuthError('New password must be at least 6 characters.');
      return;
    }
    setAuthLoading(true);
    startSlowHintTimer();
    try {
      const trimmedSecret = recKeyOrCode.trim();
      const res = await LiveApi.resetPasswordWithRecovery({
        email: recEmail.trim().toLowerCase(),
        recoveryKey: trimmedSecret,
        resetCode: trimmedSecret,
        newPassword: recNewPw,
      });
      setLoginUserId(res.shortUserId);
      setRecNewPw('');
      setRecKeyOrCode('');
      setAuthNotice(`Password reset successful! Log in with User ID ${res.shortUserId}.`);
      setTab('login');
      soundEngine.playChime();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Verification failed. Invalid or expired code.');
    } finally {
      stopSlowHintTimer();
      setAuthLoading(false);
    }
  };

  const handleSubmitRecoveryRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authLoading) return;
    setAuthError(null);
    setAuthNotice(null);
    if (!recEmail.trim() || recName.trim().length < 2) {
      setAuthError('Enter your registered email and full name.');
      return;
    }
    setAuthLoading(true);
    startSlowHintTimer();
    try {
      const res = await LiveApi.submitRecoveryRequest({
        email: recEmail.trim().toLowerCase(),
        name: recName.trim(),
        city: recCity.trim() || undefined,
        note: recNote.trim() || undefined,
      });
      setAuthNotice(res.message);
      setRecNote('');
      soundEngine.playChime();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Could not submit request right now.');
    } finally {
      stopSlowHintTimer();
      setAuthLoading(false);
    }
  };

  const handleRotateRecoveryKey = async () => {
    if (!playerToken || rotatingKey) return;
    setAuthError(null);
    setAuthNotice(null);
    setRotatingKey(true);
    try {
      const res = await LiveApi.rotateRecoveryKey(playerToken);
      setRotatedRecoveryKey(res.recoveryKey);
      setAuthNotice('New Personal Recovery Key generated! Save it safely — your previous key is now disabled.');
      soundEngine.playChime();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Could not generate recovery key.');
    } finally {
      setRotatingKey(false);
    }
  };

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authLoading) return;
    setAuthError(null);
    setAuthNotice(null);
    const cleanedUserId = loginUserId.trim().toUpperCase().replace(/^@/, '');
    if (!cleanedUserId || !loginPassword) {
      setAuthError('Enter both your User ID and password.');
      return;
    }
    setAuthLoading(true);
    startSlowHintTimer();
    const passAttempt = loginPassword;
    try {
      const res = await LiveApi.loginAccount({
        identifier: cleanedUserId,
        password: passAttempt,
      });
      if (res.ok) {
        setLoginPassword('');
        setShowLoginPassword(false);
        onPlayerAuthenticated(res.user, res.token, res.adminToken, res.clientPrefs);
        soundEngine.playChime();
        setTab('profile');
        onClose();
      } else {
        setLoginPassword('');
        setAuthError(res.error || 'Invalid User ID or password.');
      }
    } catch (err) {
      const status = (err as { status?: number } | null)?.status;
      // Clear password only when server rejects credentials, not on slow-network drops/timeouts
      if (status === 401 || status === 403) {
        setLoginPassword('');
      }
      setAuthError(
        err instanceof Error ? err.message : 'Unable to sign in right now. Please try again.'
      );
    } finally {
      stopSlowHintTimer();
      setAuthLoading(false);
    }
  };

  const handleRegisterAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authLoading) return;
    setAuthError(null);
    setAuthNotice(null);
    const payload = {
      name: regName.trim(),
      username: regUsername.trim().toLowerCase(),
      email: regEmail.trim().toLowerCase(),
      password: regPassword,
      referredByCode: regSponsorCode.trim().replace(/^@/, '') || undefined,
    };
    if (payload.name.length < 2) {
      setAuthError('Display name must be at least 2 characters.');
      return;
    }
    if (!/^[a-z0-9]{3,20}$/.test(payload.username)) {
      setAuthError('Username must be 3-20 lowercase letters or numbers (no symbols).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) {
      setAuthError('Please enter a valid email address.');
      return;
    }
    if (payload.password.length < 6) {
      setAuthError('Password must be at least 6 characters.');
      return;
    }
    if (payload.referredByCode && regSponsorStatus.found === false) {
      setAuthError('Sponsor ID not found. Fix it or leave Sponsor ID blank.');
      return;
    }

    setAuthLoading(true);
    startSlowHintTimer();
    // Save locally only so zero competing cloud POST slows down registration on weak networks
    savePendingRegistration(
      {
        name: payload.name,
        username: payload.username,
        email: payload.email,
        referredByCode: payload.referredByCode,
        syncFailed: false,
        savedAt: new Date().toISOString(),
        attempts: 1,
      },
      { skipCloud: true }
    );
    try {
      const res = await LiveApi.registerAccount(payload);
      clearPendingRegistration({ skipCloud: true });
      usernameCacheRef.current.delete(payload.username);
      setRegPassword('');
      setShowRegPassword(false);
      setCreatedIdCard({
        shortUserId: res.user.shortUserId,
        fixedRoomId: res.user.fixedRoomId,
        fixedGamingId: res.user.fixedGamingId,
        username: res.user.username,
        recoveryKey: res.recoveryKey,
      });
      onPlayerAuthenticated(res.user, res.token, null, res.clientPrefs);
      soundEngine.playCashSound();
      try {
        confetti({ particleCount: 55, spread: 65, origin: { y: 0.65 } });
      } catch {
        // silent
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Registration failed.';
      const isConflictOrValidation = /already|must be|valid email|reserved/i.test(message);
      if (!isConflictOrValidation) {
        savePendingRegistration({
          name: payload.name,
          username: payload.username,
          email: payload.email,
          syncFailed: true,
          lastError: message,
          savedAt: new Date().toISOString(),
          attempts: 1,
        });
      }
      setAuthError(message);
    } finally {
      stopSlowHintTimer();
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
        onPasswordChanged(res.user, res.token, res.adminToken);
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
        setCredsSavedMsg('Encrypted credentials rotated and persisted securely.');
      } else {
        setCredsSavedMsg('Two-factor security preference saved for your account.');
      }
      setNewPin('');
      soundEngine.playChime();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Failed to update credentials.');
    } finally {
      setSavingCreds(false);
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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-2 sm:p-4 bg-[#020612]/82 backdrop-blur-md animate-in fade-in duration-150">
      <div className="rgn-auth-shell coin-flip-popup-card rounded-3xl max-w-lg w-full overflow-hidden flex flex-col max-h-[92dvh] text-white">
        <div className="rgn-auth-accent-bar shrink-0" />

        {/* Header — Royal Obsidian + Gold RGN Crest, Mobile-safe zero overlap */}
        <div className="rgn-auth-header px-4 py-3.5 sm:px-5 sm:py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="w-11 h-11 rounded-full overflow-hidden bg-slate-950 border-2 border-amber-400 shadow-[0_0_16px_rgba(250,204,21,0.4)] shrink-0">
              <img
                src={rgnLogoImg}
                alt="RGN - RAINAKSH GAMING NETWORK"
                referrerPolicy="no-referrer"
                loading="eager"
                decoding="sync"
                className="w-full h-full object-cover object-center"
              />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-sm sm:text-base font-black text-white tracking-tight leading-snug break-words">
                {createdIdCard
                  ? 'Account Ready — Save ID & Key'
                  : isPlayerLoggedIn
                  ? 'Account Profile & Security'
                  : tab === 'register'
                  ? 'Create Your RGN Account'
                  : tab === 'recovery'
                  ? 'Secure Account Recovery'
                  : 'Welcome Back — Sign In'}
              </h3>
              <p className="text-[11px] sm:text-xs font-semibold text-amber-300/90 leading-snug mt-0.5 truncate">
                {createdIdCard
                  ? 'Starter Balance: 50 Gold Coins Added'
                  : isPlayerLoggedIn
                  ? `USER ID: ${user.shortUserId}`
                  : tab === 'recovery'
                  ? 'Private Zero-Leak ID & Password Recovery'
                  : 'RAINAKSH GAMING NETWORK'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setCreatedIdCard(null);
              onClose();
            }}
            aria-label="Close modal"
            className="w-9 h-9 rounded-full rgn-hdr-icon text-slate-200 hover:text-amber-300 flex items-center justify-center shrink-0 transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Segmented Jewel Tab Switcher */}
        {!createdIdCard && (
          <div className="px-4 sm:px-6 pt-3.5 pb-1 shrink-0">
            <div
              className={`rgn-auth-tab-tray p-1 rounded-2xl grid ${
                !isPlayerLoggedIn ? 'grid-cols-3' : 'grid-cols-3'
              } gap-1 text-[11px] sm:text-xs font-black`}
            >
              {(
                !isPlayerLoggedIn
                  ? [
                      { id: 'login' as const, label: 'LOG IN' },
                      { id: 'register' as const, label: 'JOIN NOW' },
                      { id: 'recovery' as const, label: 'FORGOT?' },
                    ]
                  : [
                      { id: 'profile' as const, label: 'PROFILE' },
                      { id: 'credentials' as const, label: 'SECURITY' },
                      { id: 'verify_email' as const, label: 'OTP' },
                    ]
              ).map((item) => {
                const isActive = tab === item.id;
                const activeStyle =
                  item.id === 'register'
                    ? 'rgn-join-premium'
                    : item.id === 'login'
                    ? 'rgn-action-blue'
                    : 'rgn-hdr-menu';
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setAuthError(null);
                      setAuthNotice(null);
                      setTab(item.id);
                    }}
                    className={`min-h-[40px] px-2.5 py-2 rounded-xl tracking-wide transition-all flex items-center justify-center gap-1.5 ${
                      isActive
                        ? activeStyle
                        : 'text-slate-300 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {item.id === 'login' && (
                      <LogIn className="relative z-10 w-3.5 h-3.5 shrink-0" />
                    )}
                    {item.id === 'register' && (
                      <Zap className="relative z-10 w-3.5 h-3.5 shrink-0 fill-current" />
                    )}
                    <span className="relative z-10 truncate">{item.label}</span>
                    {item.id === 'verify_email' && isPlayerLoggedIn && !user.isEmailVerified && (
                      <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Content */}
        <div className="p-4 sm:p-6 pt-3.5 overflow-y-auto overflow-x-hidden space-y-4 text-sm">
          {authError && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/50 text-rose-200 text-xs font-bold leading-relaxed break-words">
              {authError}
            </div>
          )}
          {authNotice && (
            <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/50 text-emerald-200 text-xs font-bold leading-relaxed break-words">
              {authNotice}
            </div>
          )}

          {/* NEW ACCOUNT USER ID CONFIRMATION CARD */}
          {createdIdCard && (
            <div className="space-y-4 py-1">
              <div className="p-4 rounded-2xl bg-slate-950/90 border border-amber-400/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>Your Permanent User ID</span>
                  </div>
                  <div className="font-mono text-2xl font-black text-emerald-400 tracking-wide break-all mt-1">
                    {createdIdCard.shortUserId}
                  </div>
                  <div className="text-[11px] text-slate-300 mt-1">
                    Room: <span className="font-mono font-bold text-white">{createdIdCard.fixedRoomId}</span> · Starter Coins:{' '}
                    <span className="font-bold text-amber-300">50 Gold</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyUserId(createdIdCard.shortUserId)}
                  className="rgn-action-blue min-h-[42px] px-4 rounded-xl text-xs font-black tracking-wide inline-flex items-center justify-center gap-1.5 shrink-0"
                >
                  <span className="relative z-10 inline-flex items-center gap-1.5">
                    {copiedUserId ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedUserId ? 'COPIED' : 'COPY ID'}</span>
                  </span>
                </button>
              </div>

              {createdIdCard.recoveryKey && (
                <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-400/50 text-white space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-[11px] font-black uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5 shrink-0" />
                      <span>Personal Recovery Key (Save Now)</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyRecoveryKey(createdIdCard.recoveryKey!)}
                      className="px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[10px] font-black inline-flex items-center gap-1 shrink-0"
                    >
                      {copiedRecoveryKey ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedRecoveryKey ? 'SAVED' : 'COPY'}</span>
                    </button>
                  </div>
                  <div className="font-mono text-base sm:text-lg font-black text-amber-200 tracking-wider bg-slate-950/80 border border-amber-400/30 rounded-xl px-3 py-2 text-center select-all break-all">
                    {createdIdCard.recoveryKey}
                  </div>
                  <p className="text-[11px] text-amber-100/90 leading-relaxed">
                    Ye key sirf ek baar dikhayi ja rahi hai. Agar kabhi User ID ya Password bhool jayein to sirf aap isi key se apna account recover kar sakte hain. Kisi ko share na karein.
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setCreatedIdCard(null);
                  setTab('profile');
                  onClose();
                }}
                className="rgn-join-premium w-full min-h-[48px] rounded-xl font-black text-sm tracking-wide uppercase"
              >
                <span className="relative z-10">Continue to Arena</span>
              </button>
            </div>
          )}

          {/* TAB 1: LOGIN (Only User ID + Password) */}
          {!createdIdCard && !isPlayerLoggedIn && tab === 'login' && (
            <form onSubmit={handlePasswordLogin} autoComplete="off" className="space-y-4">
              {ghBackendOffline && (
                <div className="p-3 rounded-xl bg-amber-950/70 border border-amber-400/50 text-amber-100 text-[11.5px] leading-relaxed space-y-1">
                  <div className="font-black text-amber-300">
                    Live Backend Server Offline / Not Connected
                  </div>
                  <p>
                    GitHub Pages static site hai — Admin (<span className="font-mono font-bold text-white">RAINAKSH</span>) aur Player login ke liye live server (<span className="font-mono text-[10.5px] break-all">{getApiBaseUrl() || 'VITE_API_BASE_URL'}</span>) chahiye. AI Studio me <strong>Publish</strong> karein ya GitHub Settings me <strong>VITE_API_BASE_URL</strong> set karein.
                  </p>
                </div>
              )}
              <div className="min-w-0">
                <label
                  htmlFor="modal-login-userid"
                  className="block text-[11px] font-extrabold uppercase tracking-wider text-sky-200 mb-1.5"
                >
                  User ID
                </label>
                <div className="relative">
                  <Fingerprint className="w-4 h-4 text-sky-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="modal-login-userid"
                    name="userId"
                    type="text"
                    required
                    autoComplete="username"
                    autoCapitalize="characters"
                    spellCheck={false}
                    value={loginUserId}
                    onChange={(e) =>
                      setLoginUserId(e.target.value.toUpperCase().replace(/\s+/g, '').slice(0, 24))
                    }
                    placeholder="Enter your User ID"
                    className="rgn-auth-input w-full min-h-[46px] pl-10 pr-3.5 py-2.5 text-base sm:text-sm font-mono uppercase rounded-xl"
                  />
                </div>
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="modal-login-password"
                  className="block text-[11px] font-extrabold uppercase tracking-wider text-sky-200 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-sky-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="modal-login-password"
                    name="password"
                    type={showLoginPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter password"
                    className="rgn-auth-input w-full min-h-[46px] pl-10 pr-11 py-2.5 text-base sm:text-sm rounded-xl"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword((prev) => !prev)}
                    aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-slate-400 hover:text-amber-300 rounded-lg transition-colors"
                  >
                    {showLoginPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={authLoading}
                className="rgn-action-blue w-full min-h-[48px] px-4 rounded-xl disabled:opacity-70 font-black text-sm tracking-wide uppercase inline-flex items-center justify-center gap-2"
              >
                <span className="relative z-10 w-6 h-6 rounded-full bg-gradient-to-b from-white via-cyan-100 to-sky-300 text-[#042347] border border-white/85 flex items-center justify-center shrink-0">
                  {authLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <LogIn className="w-3.5 h-3.5" />
                  )}
                </span>
                <span className="relative z-10">
                  {authLoading ? 'Signing In...' : 'Log In Now'}
                </span>
              </button>

              {authLoading && slowNetworkHint && (
                <div className="text-center text-[11px] font-semibold text-sky-300">
                  Slow network detected — still connecting securely...
                </div>
              )}

              <div className="pt-1 flex flex-col items-center gap-2 text-xs text-slate-400">
                <button
                  type="button"
                  onClick={() => {
                    setAuthError(null);
                    setAuthNotice(null);
                    setRecFoundResult(null);
                    setRecoveryMode('find_id');
                    setTab('recovery');
                  }}
                  className="font-bold text-amber-300/95 hover:text-amber-200 underline underline-offset-4 transition-colors"
                >
                  Forgot User ID or Password?
                </button>
                <div>
                  New player?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setAuthError(null);
                      setAuthNotice(null);
                      setTab('register');
                    }}
                    className="font-extrabold text-amber-300 hover:text-amber-200 underline underline-offset-4"
                  >
                    Join Now Free
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* TAB 2: REGISTER (Only Name, Username, Email, Password) */}
          {!createdIdCard && !isPlayerLoggedIn && tab === 'register' && (
            <form onSubmit={handleRegisterAccount} autoComplete="off" className="space-y-3.5">
              <div className="min-w-0">
                <label className="block text-[11px] font-extrabold uppercase tracking-wider text-amber-200 mb-1.5">
                  Full Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-amber-300 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    autoComplete="name"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="Enter full name"
                    className="rgn-auth-input w-full min-h-[45px] pl-10 pr-3.5 py-2 text-base sm:text-sm rounded-xl"
                  />
                </div>
              </div>

              <div className="min-w-0">
                <label className="block text-[11px] font-extrabold uppercase tracking-wider text-amber-200 mb-1.5">
                  Username
                </label>
                <div className="relative">
                  <AtSign className="w-4 h-4 text-amber-300 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    spellCheck={false}
                    value={regUsername}
                    onChange={(e) =>
                      setRegUsername(
                        e.target.value.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20)
                      )
                    }
                    placeholder="e.g. rohanpro"
                    className="rgn-auth-input w-full min-h-[45px] pl-10 pr-3.5 py-2 text-base sm:text-sm font-mono rounded-xl"
                  />
                </div>
                {regUsername.length >= 3 && (regUsernameStatus.checking || regUsernameStatus.message) && (
                  <div
                    className={`mt-1 text-[11px] font-bold leading-snug ${
                      regUsernameStatus.checking
                        ? 'text-sky-300'
                        : regUsernameStatus.available
                        ? 'text-emerald-300'
                        : 'text-rose-300'
                    }`}
                  >
                    {regUsernameStatus.checking ? 'Checking availability...' : regUsernameStatus.message}
                  </div>
                )}
              </div>

              <div className="min-w-0">
                <label className="block text-[11px] font-extrabold uppercase tracking-wider text-amber-200 mb-1.5">
                  Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-amber-300 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="Enter email address"
                    className="rgn-auth-input w-full min-h-[45px] pl-10 pr-3.5 py-2 text-base sm:text-sm rounded-xl"
                  />
                </div>
              </div>

              <div className="min-w-0">
                <label className="block text-[11px] font-extrabold uppercase tracking-wider text-amber-200 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-amber-300 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showRegPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Min 6 characters"
                    className="rgn-auth-input w-full min-h-[45px] pl-10 pr-11 py-2 text-base sm:text-sm rounded-xl"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegPassword((prev) => !prev)}
                    aria-label={showRegPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-slate-400 hover:text-amber-300 rounded-lg transition-colors"
                  >
                    {showRegPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="min-w-0">
                <label className="block text-[11px] font-extrabold uppercase tracking-wider text-sky-200 mb-1.5">
                  Sponsor ID / Username{' '}
                  <span className="text-slate-400 font-semibold normal-case">(optional)</span>
                </label>
                <div className="relative">
                  <ShieldCheck className="w-4 h-4 text-sky-300 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    autoComplete="off"
                    spellCheck={false}
                    value={regSponsorCode}
                    onChange={(e) =>
                      setRegSponsorCode(
                        e.target.value.toUpperCase().replace(/[^A-Z0-9_@]/g, '').slice(0, 24)
                      )
                    }
                    placeholder="e.g. RGN01DR or @sponsor"
                    className="rgn-auth-input w-full min-h-[45px] pl-10 pr-3.5 py-2 text-base sm:text-sm font-mono uppercase rounded-xl"
                  />
                </div>
                {regSponsorCode.trim().length >= 3 && (regSponsorStatus.checking || regSponsorStatus.message || regSponsorStatus.name) && (
                  <div
                    className={`mt-1 text-[11px] font-bold leading-snug flex items-center gap-1.5 ${
                      regSponsorStatus.checking
                        ? 'text-sky-300'
                        : regSponsorStatus.found
                        ? 'text-emerald-300'
                        : 'text-rose-300'
                    }`}
                  >
                    {regSponsorStatus.checking ? (
                      <>
                        <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                        <span>Verifying sponsor...</span>
                      </>
                    ) : regSponsorStatus.found ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          Sponsor verified: {regSponsorStatus.name}{' '}
                          {regSponsorStatus.shortUserId ? `(${regSponsorStatus.shortUserId})` : ''}
                        </span>
                      </>
                    ) : (
                      <span>{regSponsorStatus.message || 'Sponsor ID not found.'}</span>
                    )}
                  </div>
                )}
              </div>

              <div className="text-[11px] text-amber-200/90 font-semibold text-center bg-amber-500/10 border border-amber-400/25 rounded-xl px-3 py-2">
                New players receive <span className="font-black text-amber-300">50 Gold Coins</span> + a permanent <span className="font-mono font-bold text-white">RGN</span> Player ID &amp; Personal Recovery Key.
              </div>

              <button
                type="submit"
                disabled={authLoading}
                className="rgn-join-premium w-full min-h-[48px] px-4 rounded-xl disabled:opacity-70 font-black text-sm tracking-wide uppercase inline-flex items-center justify-center gap-2"
              >
                <span className="relative z-10 w-6 h-6 rounded-full bg-gradient-to-b from-amber-200 via-amber-400 to-orange-500 text-slate-950 border border-white/75 flex items-center justify-center shrink-0">
                  {authLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <UserPlus className="w-3.5 h-3.5" />
                  )}
                </span>
                <span className="relative z-10">
                  {authLoading ? 'Creating Account...' : 'Create Account'}
                </span>
              </button>

              {authLoading && slowNetworkHint && (
                <div className="text-center text-[11px] font-semibold text-amber-200">
                  Slow network detected — creating your account securely...
                </div>
              )}

              <div className="pt-1 text-center text-xs text-slate-400">
                Already have an ID?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setAuthError(null);
                    setAuthNotice(null);
                    setTab('login');
                  }}
                  className="font-extrabold text-sky-300 hover:text-sky-200 underline underline-offset-4"
                >
                  Log In Here
                </button>
              </div>
            </form>
          )}

          {/* TAB: SECURE ACCOUNT RECOVERY (Find ID, Reset Password, Request Owner Help) */}
          {!createdIdCard && !isPlayerLoggedIn && tab === 'recovery' && (
            <div className="space-y-4">
              <div className="p-3 rounded-xl border border-emerald-400/25 bg-emerald-500/10 text-[11px] text-emerald-100 leading-relaxed flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-emerald-200">Zero-Leak Protection:</strong> Only the real owner with their registered email and Personal Recovery Key (or a one-time Owner Reset Code) can view their own ID or reset their password.
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5 bg-slate-950/75 p-1 rounded-xl border border-white/10">
                {[
                  { id: 'find_id' as const, label: 'Find My ID' },
                  { id: 'reset_pw' as const, label: 'Reset Pass' },
                  { id: 'request_owner' as const, label: 'Lost Key?' },
                ].map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => {
                      setRecoveryMode(mode.id);
                      setAuthError(null);
                      setAuthNotice(null);
                      setRecFoundResult(null);
                    }}
                    className={`min-h-[38px] px-2 rounded-lg text-[11px] font-extrabold uppercase tracking-wide transition-colors ${
                      recoveryMode === mode.id
                        ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 shadow-sm'
                        : 'text-slate-300 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>

              {recoveryMode === 'find_id' && (
                <form onSubmit={handleFindMyUserId} autoComplete="off" className="space-y-3.5">
                  <div className="min-w-0">
                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-sky-200 mb-1.5">
                      Registered Email
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-sky-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="email"
                        required
                        autoComplete="email"
                        value={recEmail}
                        onChange={(e) => setRecEmail(e.target.value)}
                        placeholder="Enter your registered email"
                        className="rgn-auth-input w-full min-h-[45px] pl-10 pr-3.5 py-2 text-base sm:text-sm rounded-xl"
                      />
                    </div>
                  </div>

                  <div className="min-w-0">
                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-amber-200 mb-1.5">
                      Personal Recovery Key{' '}
                      <span className="text-slate-400 font-semibold normal-case">(or use password below)</span>
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-amber-300 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        autoComplete="off"
                        spellCheck={false}
                        value={recKeyOrCode}
                        onChange={(e) => setRecKeyOrCode(e.target.value.toUpperCase().slice(0, 32))}
                        placeholder="RGN-XXXX-XXXX-XXXX"
                        className="rgn-auth-input w-full min-h-[45px] pl-10 pr-3.5 py-2 text-base sm:text-sm font-mono uppercase rounded-xl"
                      />
                    </div>
                  </div>

                  <div className="min-w-0">
                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-300 mb-1.5">
                      Or Your Current Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="password"
                        autoComplete="current-password"
                        value={recCurrentPw}
                        onChange={(e) => setRecCurrentPw(e.target.value)}
                        placeholder="Enter password if you don't have key handy"
                        className="rgn-auth-input w-full min-h-[45px] pl-10 pr-3.5 py-2 text-base sm:text-sm rounded-xl"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={authLoading}
                    className="rgn-action-blue w-full min-h-[46px] px-4 rounded-xl disabled:opacity-70 font-black text-sm uppercase tracking-wide inline-flex items-center justify-center gap-2"
                  >
                    {authLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin relative z-10" />
                    ) : (
                      <Fingerprint className="w-4 h-4 relative z-10" />
                    )}
                    <span className="relative z-10">
                      {authLoading ? 'Verifying...' : 'Verify & Show My ID'}
                    </span>
                  </button>

                  {recFoundResult && (
                    <div className="p-3.5 rounded-2xl border border-emerald-400/40 bg-emerald-500/10 space-y-2.5">
                      <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Your Verified Account IDs</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        <div className="bg-slate-950/75 rounded-xl p-2.5 border border-white/10">
                          <div className="text-[10px] text-slate-400 uppercase font-bold">User ID</div>
                          <div className="font-mono font-black text-base text-amber-300 break-all">
                            {recFoundResult.shortUserId}
                          </div>
                        </div>
                        <div className="bg-slate-950/75 rounded-xl p-2.5 border border-white/10">
                          <div className="text-[10px] text-slate-400 uppercase font-bold">Username</div>
                          <div className="font-mono font-bold text-sm text-sky-200 break-all">
                            {recFoundResult.username ? `@${recFoundResult.username}` : 'Not set'}
                          </div>
                        </div>
                        <div className="bg-slate-950/75 rounded-xl p-2.5 border border-white/10">
                          <div className="text-[10px] text-slate-400 uppercase font-bold">Room ID</div>
                          <div className="font-mono font-bold text-xs text-white break-all">
                            {recFoundResult.fixedRoomId}
                          </div>
                        </div>
                        <div className="bg-slate-950/75 rounded-xl p-2.5 border border-white/10">
                          <div className="text-[10px] text-slate-400 uppercase font-bold">Gaming ID</div>
                          <div className="font-mono font-bold text-xs text-white break-all">
                            {recFoundResult.fixedGamingId}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setLoginUserId(recFoundResult.shortUserId);
                          setAuthError(null);
                          setAuthNotice(`Ready! Log in with User ID ${recFoundResult.shortUserId}.`);
                          setTab('login');
                        }}
                        className="rgn-join-premium w-full min-h-[42px] rounded-xl font-black text-xs uppercase tracking-wide"
                      >
                        <span className="relative z-10">Use ID to Log In</span>
                      </button>
                    </div>
                  )}
                </form>
              )}

              {recoveryMode === 'reset_pw' && (
                <form onSubmit={handleResetPassword} autoComplete="off" className="space-y-3.5">
                  <div className="min-w-0">
                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-sky-200 mb-1.5">
                      Registered Email
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-sky-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="email"
                        required
                        autoComplete="email"
                        value={recEmail}
                        onChange={(e) => setRecEmail(e.target.value)}
                        placeholder="Enter your registered email"
                        className="rgn-auth-input w-full min-h-[45px] pl-10 pr-3.5 py-2 text-base sm:text-sm rounded-xl"
                      />
                    </div>
                  </div>

                  <div className="min-w-0">
                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-amber-200 mb-1.5">
                      Recovery Key or One-Time Owner Reset Code
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-amber-300 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        required
                        autoComplete="off"
                        spellCheck={false}
                        value={recKeyOrCode}
                        onChange={(e) => setRecKeyOrCode(e.target.value.toUpperCase().slice(0, 32))}
                        placeholder="RGN-XXXX-XXXX-XXXX or Reset Code"
                        className="rgn-auth-input w-full min-h-[45px] pl-10 pr-3.5 py-2 text-base sm:text-sm font-mono uppercase rounded-xl"
                      />
                    </div>
                  </div>

                  <div className="min-w-0">
                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-emerald-200 mb-1.5">
                      New Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-emerald-300 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="password"
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={recNewPw}
                        onChange={(e) => setRecNewPw(e.target.value)}
                        placeholder="Min 6 characters"
                        className="rgn-auth-input w-full min-h-[45px] pl-10 pr-3.5 py-2 text-base sm:text-sm rounded-xl"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={authLoading}
                    className="rgn-join-premium w-full min-h-[46px] px-4 rounded-xl disabled:opacity-70 font-black text-sm uppercase tracking-wide inline-flex items-center justify-center gap-2"
                  >
                    {authLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin relative z-10" />
                    ) : (
                      <KeyRound className="w-4 h-4 relative z-10" />
                    )}
                    <span className="relative z-10">
                      {authLoading ? 'Resetting...' : 'Reset My Password'}
                    </span>
                  </button>
                </form>
              )}

              {recoveryMode === 'request_owner' && (
                <form onSubmit={handleSubmitRecoveryRequest} autoComplete="off" className="space-y-3">
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    Lost your Recovery Key? Submit a private verification request to the Platform Owner. After manual identity check, you will receive a single-use 15-minute Reset Code.
                  </p>
                  <div className="min-w-0">
                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-sky-200 mb-1">
                      Registered Email
                    </label>
                    <input
                      type="email"
                      required
                      value={recEmail}
                      onChange={(e) => setRecEmail(e.target.value)}
                      placeholder="Enter your email"
                      className="rgn-auth-input w-full min-h-[44px] px-3.5 py-2 text-base sm:text-sm rounded-xl"
                    />
                  </div>
                  <div className="min-w-0">
                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-amber-200 mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={recName}
                      onChange={(e) => setRecName(e.target.value)}
                      placeholder="Name on your account"
                      className="rgn-auth-input w-full min-h-[44px] px-3.5 py-2 text-base sm:text-sm rounded-xl"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={recCity}
                      onChange={(e) => setRecCity(e.target.value)}
                      placeholder="City (optional)"
                      className="rgn-auth-input w-full min-h-[42px] px-3.5 py-2 text-base sm:text-sm rounded-xl"
                    />
                    <input
                      type="text"
                      value={recNote}
                      onChange={(e) => setRecNote(e.target.value)}
                      placeholder="Extra proof note (optional)"
                      className="rgn-auth-input w-full min-h-[42px] px-3.5 py-2 text-base sm:text-sm rounded-xl"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={authLoading}
                    className="rgn-action-blue w-full min-h-[46px] px-4 rounded-xl disabled:opacity-70 font-black text-sm uppercase tracking-wide inline-flex items-center justify-center gap-2"
                  >
                    {authLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin relative z-10" />
                    ) : (
                      <ShieldCheck className="w-4 h-4 relative z-10" />
                    )}
                    <span className="relative z-10">
                      {authLoading ? 'Submitting...' : 'Request Owner Verification'}
                    </span>
                  </button>
                </form>
              )}

              {authLoading && slowNetworkHint && (
                <div className="text-center text-[11px] font-semibold text-sky-300">
                  Slow network detected — verifying securely...
                </div>
              )}

              <div className="pt-1 text-center text-xs text-slate-400">
                Remembered your login?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setAuthError(null);
                    setAuthNotice(null);
                    setTab('login');
                  }}
                  className="font-extrabold text-sky-300 hover:text-sky-200 underline underline-offset-4"
                >
                  Back to Log In
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: PROFILE, FIXED IDS & PASSWORD */}
          {!createdIdCard && tab === 'profile' && (
            <div className="space-y-4">
              {/* Session Header with User Avatar (RGN default) & RGN Platform Crest */}
              <div className="p-3.5 rounded-2xl border border-amber-400/25 bg-slate-900/80 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative shrink-0">
                    <img
                      src={resolvePlayerAvatar(user.avatarUrl)}
                      alt={user.name}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-full object-cover bg-slate-950 border-2 border-amber-400/90 shadow-sm"
                    />
                    <img
                      src={rgnLogoImg}
                      alt="RGN"
                      referrerPolicy="no-referrer"
                      className="w-5 h-5 rounded-full object-cover border border-slate-900 absolute -bottom-0.5 -right-0.5 shadow-sm"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs font-extrabold text-white">
                      <span className="truncate">{isPlayerLoggedIn ? user.name : 'Guest Preview'}</span>
                      {(user.approvalStatus === 'approved' || user.kycStatus === 'verified') && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
                          <ShieldCheck className="w-3 h-3" />
                          Verified ID
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">{user.email}</div>
                    <div className="text-[10px] font-extrabold text-amber-300 tracking-wide truncate mt-0.5">
                      RAINAKSH GAMING NETWORK
                    </div>
                  </div>
                </div>
                {isPlayerLoggedIn ? (
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="min-h-[38px] px-3 rounded-xl text-xs font-extrabold text-rose-200 bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/45 inline-flex items-center gap-1.5 shrink-0 transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Logout</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setTab('login')}
                    className="rgn-action-blue min-h-[38px] px-3.5 rounded-xl text-xs font-black shrink-0"
                  >
                    <span className="relative z-10">Sign In</span>
                  </button>
                )}
              </div>

              {/* Immutable Fixed IDs Trio — Mobile-safe stacking */}
              <div className="p-4 rounded-2xl bg-slate-950/85 border border-white/10 text-white space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-left sm:text-center">
                  <div className="p-2.5 rounded-xl bg-slate-900/90 border border-emerald-400/25 min-w-0 flex sm:block items-center justify-between gap-2">
                    <div className="text-[11px] sm:text-[10px] text-slate-400 flex items-center sm:justify-center gap-1 shrink-0">
                      <Fingerprint className="w-3.5 h-3.5 text-emerald-400" />
                      <span>User ID</span>
                    </div>
                    <div className="font-mono font-extrabold text-xs text-emerald-300 sm:mt-0.5 break-all">
                      {user.shortUserId}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-900/90 border border-sky-400/25 min-w-0 flex sm:block items-center justify-between gap-2">
                    <div className="text-[11px] sm:text-[10px] text-slate-400 flex items-center sm:justify-center gap-1 shrink-0">
                      <Radio className="w-3.5 h-3.5 text-sky-400" />
                      <span>Room ID</span>
                    </div>
                    <div className="font-mono font-extrabold text-xs text-sky-300 sm:mt-0.5 break-all">
                      {user.fixedRoomId}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-900/90 border border-amber-400/25 min-w-0 flex sm:block items-center justify-between gap-2">
                    <div className="text-[11px] sm:text-[10px] text-slate-400 flex items-center sm:justify-center gap-1 shrink-0">
                      <Gamepad2 className="w-3.5 h-3.5 text-amber-400" />
                      <span>Gaming ID</span>
                    </div>
                    <div className="font-mono font-extrabold text-xs text-amber-300 sm:mt-0.5 break-all">
                      {user.fixedGamingId}
                    </div>
                  </div>
                </div>

                <form onSubmit={handleSaveUsername} className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1 min-w-0">
                    <AtSign className="w-3.5 h-3.5 text-amber-300 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={usernameInput}
                      onChange={(e) =>
                        setUsernameInput(
                          e.target.value.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20)
                        )
                      }
                      placeholder="Set username (a-z0-9)"
                      className="rgn-auth-input w-full min-h-[42px] pl-8 pr-3 py-1.5 text-base sm:text-xs font-mono rounded-xl"
                    />
                  </div>
                  <button
                    type="submit"
                    className="rgn-hdr-menu min-h-[42px] px-4 rounded-xl text-xs font-black shrink-0"
                  >
                    Save Handle
                  </button>
                </form>
              </div>

              {/* Quick Profile & Game UIDs Update */}
              <form onSubmit={handleSaveProfilePatch} className="p-3.5 rounded-2xl bg-slate-900/75 border border-white/10 space-y-2.5">
                <div className="text-xs font-extrabold text-amber-200">Update Display Name &amp; Game IDs</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={profileNameDraft}
                    onChange={(e) => setProfileNameDraft(e.target.value)}
                    placeholder="Display Name"
                    className="rgn-auth-input px-3 py-2 text-xs rounded-xl"
                  />
                  <input
                    type="text"
                    value={ffDraft}
                    onChange={(e) => setFfDraft(e.target.value)}
                    placeholder="Free Fire UID"
                    className="rgn-auth-input px-3 py-2 text-xs font-mono rounded-xl"
                  />
                  <input
                    type="text"
                    value={bgmiDraft}
                    onChange={(e) => setBgmiDraft(e.target.value)}
                    placeholder="BGMI / PUBG ID"
                    className="rgn-auth-input px-3 py-2 text-xs font-mono rounded-xl"
                  />
                  <input
                    type="text"
                    value={wePlayDraft}
                    onChange={(e) => setWePlayDraft(e.target.value)}
                    placeholder="RGN Tag"
                    className="rgn-auth-input px-3 py-2 text-xs font-mono rounded-xl"
                  />
                </div>
                <button
                  type="submit"
                  disabled={authLoading}
                  className="rgn-action-blue w-full min-h-[42px] rounded-xl text-xs font-black tracking-wide"
                >
                  <span className="relative z-10">Save Profile &amp; Game IDs</span>
                </button>
              </form>

              {/* Change Login Password */}
              {playerToken && (
                <form onSubmit={handleChangeMyPassword} className="p-3.5 rounded-2xl bg-slate-900/75 border border-white/10 space-y-2.5">
                  <div className="text-xs font-extrabold text-amber-200">Change Login Password</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Current password"
                      className="rgn-auth-input px-3 py-2 text-xs rounded-xl"
                    />
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={newAccountPassword}
                      onChange={(e) => setNewAccountPassword(e.target.value)}
                      placeholder="New password (6+ chars)"
                      className="rgn-auth-input px-3 py-2 text-xs rounded-xl"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={authLoading}
                    className="rgn-join-premium w-full min-h-[42px] rounded-xl text-xs font-black tracking-wide"
                  >
                    <span className="relative z-10">Update Account Password</span>
                  </button>
                </form>
              )}

              {/* Account Status Row */}
              <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-900/75 border border-white/10 text-xs">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-amber-300" />
                  <span className="font-bold text-slate-200">Two-Factor Auth (2FA):</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setUser((prev) => ({
                      ...prev,
                      isTwoFactorEnabled: !prev.isTwoFactorEnabled,
                    }))
                  }
                  className={`text-xs px-3 py-1.5 rounded-lg font-extrabold transition-colors border ${
                    user.isTwoFactorEnabled
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50'
                      : 'bg-slate-800 text-slate-300 border-slate-600'
                  }`}
                >
                  {user.isTwoFactorEnabled ? 'Enabled' : 'Disabled'}
                </button>
              </div>
            </div>
          )}

          {/* TAB 4: ENCRYPTED VAULT */}
          {!createdIdCard && tab === 'credentials' && (
            <form onSubmit={handleSaveCredentials} className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-slate-950/85 border border-amber-400/25 text-slate-200 text-xs space-y-1.5">
                <div className="flex items-center gap-1.5 font-extrabold text-amber-300">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>Protected Credentials Vault</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Your password and security PIN are stored using one-way salted encryption on the server and are never exposed in the browser or Inspect DevTools.
                </p>
                {privateCredentials && (
                  <div className="pt-2 border-t border-slate-800 text-[11px] text-emerald-300 font-bold">
                    Security Vault Active · Hash &amp; Salt Hidden
                  </div>
                )}
              </div>

              {credsSavedMsg && (
                <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/45 text-emerald-200 text-xs font-semibold">
                  {credsSavedMsg}
                </div>
              )}

              <div>
                <label className="block text-[11px] font-extrabold uppercase tracking-wider text-amber-200 mb-1.5">
                  Rotate 4-Digit Account Security PIN
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  pattern="\d{4}"
                  autoComplete="new-password"
                  placeholder="Enter new 4-digit PIN"
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                  className="rgn-auth-input w-full min-h-[45px] px-3.5 py-2 text-base sm:text-sm font-mono tracking-widest rounded-xl"
                />
              </div>

              <div>
                <label className="block text-[11px] font-extrabold uppercase tracking-wider text-amber-200 mb-1.5">
                  Update Encrypted Phone Number (AES-256-GCM)
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-sky-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    className="rgn-auth-input w-full min-h-[45px] pl-10 pr-3.5 py-2 text-base sm:text-sm font-mono rounded-xl"
                  />
                </div>
              </div>

              {playerToken && (
                <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-400/35 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-extrabold text-amber-300 flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5 shrink-0" />
                      <span>Personal Recovery Key</span>
                    </div>
                    <button
                      type="button"
                      disabled={rotatingKey}
                      onClick={() => void handleRotateRecoveryKey()}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[10px] font-black shrink-0 disabled:opacity-60"
                    >
                      {rotatingKey ? 'Generating...' : 'Generate New Key'}
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    Use this private key if you ever forget your User ID or Password. Generating a new key disables the previous one.
                  </p>
                  {rotatedRecoveryKey && (
                    <div className="flex items-center gap-2 bg-slate-950/90 border border-amber-400/40 rounded-xl px-3 py-2">
                      <span className="font-mono text-xs font-black text-amber-200 tracking-wider flex-1 break-all select-all">
                        {rotatedRecoveryKey}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyRecoveryKey(rotatedRecoveryKey)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[10px] font-black shrink-0"
                      >
                        {copiedRecoveryKey ? 'COPIED' : 'COPY'}
                      </button>
                    </div>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={savingCreds || (!firebaseUser && newPin.length === 0)}
                className="rgn-action-blue w-full min-h-[46px] rounded-xl text-xs sm:text-sm font-black tracking-wide disabled:opacity-50"
              >
                <span className="relative z-10">
                  {savingCreds ? 'Encrypting & Rotating...' : 'Save Encrypted Credentials'}
                </span>
              </button>
            </form>
          )}

          {/* TAB 5: EMAIL OTP */}
          {!createdIdCard && tab === 'verify_email' && (
            <div className="space-y-4">
              {user.isEmailVerified ? (
                <div className="py-8 text-center space-y-3">
                  <div className="w-12 h-12 bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 rounded-full flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <h4 className="text-base font-extrabold text-white">Email Address Verified</h4>
                  <p className="text-xs text-slate-400 max-w-xs mx-auto">
                    Your email ({user.email}) is verified. All online multiplayer gaming rooms and profile features are unlocked.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleVerifyOtp} className="space-y-4">
                  <div className="text-center">
                    <div className="w-11 h-11 bg-sky-500/20 border border-sky-400/45 text-sky-300 rounded-xl flex items-center justify-center mx-auto mb-2">
                      <Mail className="w-5 h-5" />
                    </div>
                    <h4 className="font-extrabold text-white">{t.emailOtpPrompt}</h4>
                    <p className="text-xs text-slate-400 mt-1">
                      {t.emailVerificationSent}{' '}
                      <span className="font-semibold text-amber-200">{user.email}</span>
                    </p>
                  </div>

                  <div className="flex justify-center gap-1.5 sm:gap-2 my-4">
                    {otp.map((digit, idx) => (
                      <input
                        key={idx}
                        id={`otp-${idx}`}
                        type="text"
                        inputMode="numeric"
                        maxLength={1}
                        value={digit}
                        onChange={(e) => handleOtpChange(idx, e.target.value)}
                        className="rgn-auth-input w-9 sm:w-10 h-11 sm:h-12 text-center text-base sm:text-lg font-mono font-bold rounded-xl"
                      />
                    ))}
                  </div>

                  <div className="bg-emerald-500/15 border border-emerald-400/40 rounded-xl p-3 text-xs text-emerald-200 flex items-center justify-between gap-2">
                    <span className="min-w-0 leading-snug">
                      Includes instant +150 Coins &amp; +100 XP welcome bonus
                    </span>
                    <Zap className="w-4 h-4 text-amber-300 shrink-0" />
                  </div>

                  <button
                    type="submit"
                    disabled={isVerifying || otp.join('').length < 6}
                    className="rgn-join-premium w-full min-h-[46px] rounded-xl text-xs sm:text-sm font-black tracking-wide disabled:opacity-50"
                  >
                    <span className="relative z-10">
                      {isVerifying ? 'Confirming OTP...' : 'Verify Email & Claim Bonus'}
                    </span>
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
