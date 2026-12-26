import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Activity,
  ArrowUpDown,
  Ban,
  BarChart3,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Copy,
  CreditCard,
  Crown,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Gamepad2,
  Image as ImageIcon,
  KeyRound,
  Lock,
  Megaphone,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
  UserPlus,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  ServerUserRecord,
  SiteConfig,
  SupportedLanguage,
  UpiPaymentOrder,
  UserActivityLog,
} from '../types';
import {
  RGN_LOGO_URL,
  computePlayerLevel,
  computePlayerTier,
  resolveAssetUrl,
  resolvePlayerAvatar,
} from '../services/storage';
import { LiveApi, realtimeHub } from '../lib/realtimeClient';
import { soundEngine } from '../utils/sound';

const AdminAnalyticsCharts = lazy(() =>
  import('./AdminAnalyticsCharts').then((m) => ({ default: m.AdminAnalyticsCharts }))
);

interface AdminPanelProps {
  language: SupportedLanguage;
  onResetData: () => void;
  isAdminAuthorized: boolean;
  adminToken: string | null;
  siteConfig: SiteConfig;
  onSiteConfigUpdated: (next: SiteConfig) => void;
  onPreviewSlider?: () => void;
  isMasterOwner?: boolean;
}

interface EditUserDraft {
  name: string;
  username: string;
  email: string;
  city: string;
  bio: string;
  avatarUrl: string;
  freeFireUid: string;
  pubgBgmiId: string;
  wePlayId: string;
  payoutUpiId: string;
  tier: 'Bronze' | 'Silver' | 'Gold' | 'Platinum';
  membershipTier: 'FREE' | 'VIP' | 'PREMIUM';
  approvalStatus: 'pending' | 'approved' | 'rejected';
  kycStatus: 'unverified' | 'pending' | 'verified';
  role: 'user' | 'admin';
  coinsBalance: number;
  xp: number;
  charmPoints: number;
  activeness: number;
  gamesPlayed: number;
  gamesWon: number;
  winStreak: number;
  equippedTitle: string;
  equippedBadge: string;
  privacyPrefs: {
    showCity: boolean;
    showBio: boolean;
    showRoomId: boolean;
    showGamingStats: boolean;
  };
  newPassword: string;
  canAccessControl: boolean;
  controlPassword: string;
  clearControlPassword: boolean;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  onResetData,
  isAdminAuthorized,
  adminToken,
  siteConfig,
  onSiteConfigUpdated,
  onPreviewSlider,
  isMasterOwner = false,
}) => {
  const [activeTab, setActiveTab] = useState<
    'slider_gaming' | 'analytics' | 'users' | 'payments_desk' | 'recovery_requests' | 'activity'
  >('slider_gaming');
  const tabContentRef = useRef<HTMLDivElement | null>(null);

  const openAdminTab = (
    tab: 'slider_gaming' | 'analytics' | 'users' | 'payments_desk' | 'recovery_requests' | 'activity'
  ) => {
    setActiveTab(tab);
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        window.requestAnimationFrame(() => {
          tabContentRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      }, 60);
    }
  };

  const renderInPortal = (node: React.ReactNode) =>
    typeof document !== 'undefined' ? createPortal(node, document.body) : node;

  // Server-backed admin telemetry
  const [serverUsers, setServerUsers] = useState<ServerUserRecord[]>([]);
  const [activityLogs, setActivityLogs] = useState<UserActivityLog[]>([]);
  const [loadingDash, setLoadingDash] = useState(false);
  const [dashError, setDashError] = useState<string | null>(null);

  // Site Config local draft
  const [configDraft, setConfigDraft] = useState<SiteConfig>(siteConfig);
  const [savingConfig, setSavingConfig] = useState(false);
  const [configSavedMsg, setConfigSavedMsg] = useState<string | null>(null);

  // 7-Photo Slider State
  const [sliderImageUrl, setSliderImageUrl] = useState('');
  const [sliderTitle, setSliderTitle] = useState('');
  const [sliderLinkUrl, setSliderLinkUrl] = useState('');
  const [sliderNaturalW, setSliderNaturalW] = useState<number | undefined>(undefined);
  const [sliderNaturalH, setSliderNaturalH] = useState<number | undefined>(undefined);
  const [sliderBusy, setSliderBusy] = useState(false);
  const [sliderMsg, setSliderMsg] = useState<string | null>(null);
  const [sliderErr, setSliderErr] = useState<string | null>(null);

  // Player Search, Sorting, Moderation, Popups & Profile/Password Editor
  const [summaryPopup, setSummaryPopup] = useState<
    null | 'players' | 'kyc' | 'coin_requests' | 'slider' | 'activity'
  >(null);
  const [userSortOrder, setUserSortOrder] = useState<'oldest' | 'newest'>('oldest');
  const [selectedUserUids, setSelectedUserUids] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkBonusAmount, setBulkBonusAmount] = useState<number>(100);
  const [bulkProgressText, setBulkProgressText] = useState<string | null>(null);
  const [inspectUser, setInspectUser] = useState<ServerUserRecord | null>(null);
  const [userSearch, setUserSearch] = useState('');
  const [userFilter, setUserFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [userNotice, setUserNotice] = useState<string | null>(null);
  const [userError, setUserError] = useState<string | null>(null);
  const [editingUser, setEditingUser] = useState<ServerUserRecord | null>(null);
  const [editDraft, setEditDraft] = useState<EditUserDraft | null>(null);
  const [savingUser, setSavingUser] = useState(false);
  const [rejectTarget, setRejectTarget] = useState<ServerUserRecord | null>(null);
  const [rejectReasonInput, setRejectReasonInput] = useState('');
  const [moderatingUid, setModeratingUid] = useState<string | null>(null);

  // Create Player Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creatingUser, setCreatingUser] = useState(false);
  const [createDraft, setCreateDraft] = useState({
    name: '',
    username: '',
    email: '',
    password: '',
    city: 'New Delhi, India',
    bio: 'Verified Gaming Player',
    freeFireUid: '',
    pubgBgmiId: '',
    wePlayId: '',
    coinsBalance: 50,
    xp: 0,
    charmPoints: 0,
  });

  // Payments Verification & Direct Coin Transfer Desk
  const [paymentOrders, setPaymentOrders] = useState<UpiPaymentOrder[]>([]);
  const [paymentSummary, setPaymentSummary] = useState({
    totalOrders: 0,
    pendingVerification: 0,
    approvedCount: 0,
    rejectedCount: 0,
    totalApprovedInr: 0,
  });
  const [paymentFilter, setPaymentFilter] = useState<
    'all' | 'utr_submitted' | 'approved' | 'rejected'
  >('all');
  const [verifyingOrderId, setVerifyingOrderId] = useState<string | null>(null);
  const [rejectOrderTarget, setRejectOrderTarget] = useState<UpiPaymentOrder | null>(null);
  const [rejectOrderReason, setRejectOrderReason] = useState('');
  const [transferTarget, setTransferTarget] = useState('');
  const [transferAction, setTransferAction] = useState<'credit' | 'deduct'>('credit');
  const [transferAmount, setTransferAmount] = useState<number>(600);
  const [transferInr, setTransferInr] = useState<string>('99');
  const [transferNote, setTransferNote] = useState('');
  const [grantFirstRecharge, setGrantFirstRecharge] = useState(true);
  const [transferBusy, setTransferBusy] = useState(false);
  const [transferResult, setTransferResult] = useState<string | null>(null);
  const [transferError, setTransferError] = useState<string | null>(null);

  // Master-Owner-Only Account Recovery Queue
  const [recoveryRequests, setRecoveryRequests] = useState<
    Array<{
      id: string;
      uid?: string;
      matchedShortUserId?: string;
      submittedEmail: string;
      submittedName: string;
      submittedCity?: string;
      note?: string;
      status: 'pending' | 'approved' | 'rejected';
      createdAt: string;
      resolvedAt?: string;
      resolvedBy?: string;
    }>
  >([]);
  const [recoveryBusyId, setRecoveryBusyId] = useState<string | null>(null);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  const [issuedResetCode, setIssuedResetCode] = useState<{
    requestId: string;
    shortUserId: string;
    resetCode: string;
    expiresAt: number;
  } | null>(null);
  const [copiedResetCode, setCopiedResetCode] = useState(false);

  // Activity Log Filter
  const [activitySearch, setActivitySearch] = useState('');
  const [activityModuleFilter, setActivityModuleFilter] = useState('all');

  useEffect(() => {
    setConfigDraft(siteConfig);
  }, [siteConfig]);

  const loadAdminDashboard = async () => {
    if (!adminToken) return;
    setLoadingDash(true);
    setDashError(null);
    try {
      const [data, payData, recData] = await Promise.all([
        LiveApi.getAdminDashboard(adminToken),
        LiveApi.getAdminPaymentOrders(adminToken).catch(() => null),
        isMasterOwner
          ? LiveApi.getAdminRecoveryRequests(adminToken).catch(() => null)
          : Promise.resolve(null),
      ]);
      setServerUsers(data.users || []);
      setActivityLogs(data.activityLogs || []);
      onSiteConfigUpdated(data.siteConfig);
      if (payData) {
        setPaymentOrders(payData.orders || []);
        if (payData.summary) setPaymentSummary(payData.summary);
      }
      if (recData) {
        setRecoveryRequests(recData.requests || []);
      }
    } catch (err) {
      setDashError(
        err instanceof Error
          ? `Live sync error: ${err.message}`
          : 'Could not sync player list from live server. Tap Refresh Live Sync.'
      );
    } finally {
      setLoadingDash(false);
    }
  };

  const handleApproveRecoveryRequest = async (id: string) => {
    if (!adminToken || !isMasterOwner || recoveryBusyId) return;
    setRecoveryError(null);
    setIssuedResetCode(null);
    setRecoveryBusyId(id);
    try {
      const res = await LiveApi.approveAdminRecoveryRequest(adminToken, id);
      setIssuedResetCode({
        requestId: id,
        shortUserId: res.shortUserId,
        resetCode: res.resetCode,
        expiresAt: res.expiresAt,
      });
      setCopiedResetCode(false);
      soundEngine.playChime();
      const recData = await LiveApi.getAdminRecoveryRequests(adminToken).catch(() => null);
      if (recData) setRecoveryRequests(recData.requests || []);
    } catch (err) {
      setRecoveryError(err instanceof Error ? err.message : 'Could not issue reset code.');
    } finally {
      setRecoveryBusyId(null);
    }
  };

  const handleRejectRecoveryRequest = async (id: string) => {
    if (!adminToken || !isMasterOwner || recoveryBusyId) return;
    setRecoveryError(null);
    setRecoveryBusyId(id);
    try {
      await LiveApi.rejectAdminRecoveryRequest(adminToken, id);
      const recData = await LiveApi.getAdminRecoveryRequests(adminToken).catch(() => null);
      if (recData) setRecoveryRequests(recData.requests || []);
    } catch (err) {
      setRecoveryError(err instanceof Error ? err.message : 'Could not reject request.');
    } finally {
      setRecoveryBusyId(null);
    }
  };

  useEffect(() => {
    if (!isAdminAuthorized || !adminToken) return;
    void loadAdminDashboard();
  }, [isAdminAuthorized, adminToken]);

  const hasOpenModal = Boolean(
    summaryPopup ||
      (editingUser && editDraft) ||
      inspectUser ||
      rejectOrderTarget ||
      rejectTarget ||
      showCreateModal
  );

  useEffect(() => {
    if (!hasOpenModal || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [hasOpenModal]);

  useEffect(() => {
    if (!isAdminAuthorized || !adminToken) return;
    let syncTimer: number | null = null;
    const unsub = realtimeHub.subscribe((msg) => {
      if (
        msg.type === 'players:update' ||
        msg.type === 'payments:update' ||
        msg.type === 'activity:update'
      ) {
        if (syncTimer) window.clearTimeout(syncTimer);
        syncTimer = window.setTimeout(() => {
          void LiveApi.getAdminDashboard(adminToken)
            .then((data) => {
              setServerUsers(data.users || []);
              setActivityLogs(data.activityLogs || []);
              onSiteConfigUpdated(data.siteConfig);
              setDashError(null);
            })
            .catch(() => {});
          void LiveApi.getAdminPaymentOrders(adminToken)
            .then((payData) => {
              setPaymentOrders(payData.orders || []);
              if (payData.summary) setPaymentSummary(payData.summary);
            })
            .catch(() => {});
        }, 250);
      }
      if (msg.type === 'recovery:update' && isMasterOwner) {
        void LiveApi.getAdminRecoveryRequests(adminToken)
          .then((recData) => {
            setRecoveryRequests(recData.requests || []);
          })
          .catch(() => {});
      }
    });
    return () => {
      if (syncTimer) window.clearTimeout(syncTimer);
      unsub();
    };
  }, [isAdminAuthorized, adminToken, isMasterOwner]);

  if (!isAdminAuthorized || !adminToken) {
    return (
      <div className="iois-card p-8 sm:p-12 text-center space-y-4 max-w-lg mx-auto my-8">
        <div className="w-12 h-12 rounded-2xl bg-slate-900 text-emerald-400 flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          Access Restricted
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          This control section is available exclusively to the verified Admin account.
        </p>
      </div>
    );
  }

  const sliderPhotos = configDraft.homeSliderPhotos || [];
  const approvedCount = serverUsers.filter((u) => u.approvalStatus === 'approved').length;
  const pendingCount = serverUsers.filter((u) => u.approvalStatus === 'pending').length;
  const verifiedKycCount = serverUsers.filter((u) => u.kycStatus === 'verified').length;

  const handleSliderFileSelect = (file: File) => {
    setSliderErr(null);
    if (!file.type.startsWith('image/')) {
      setSliderErr('Please select a valid image file (PNG, JPG, WebP).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        const w = img.naturalWidth || 1280;
        const h = img.naturalHeight || 720;
        setSliderNaturalW(w);
        setSliderNaturalH(h);

        if (file.size <= 950_000) {
          setSliderImageUrl(dataUrl);
          return;
        }
        // Resize smoothly onto canvas so high-res photos upload fast on mobile/GitHub
        const maxDim = 1440;
        const scale = Math.min(1, maxDim / Math.max(w, h));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(w * scale));
        canvas.height = Math.max(1, Math.round(h * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setSliderErr('Unable to process large image. Try an image under 1.2 MB.');
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL('image/jpeg', 0.84);
        setSliderImageUrl(compressed);
      };
      img.onerror = () => {
        if (file.size > 1_200_000) {
          setSliderErr('Image must be under 1.2 MB.');
        } else {
          setSliderImageUrl(dataUrl);
        }
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleAddSliderPhoto = async () => {
    if (!sliderImageUrl.trim()) {
      setSliderErr('Upload a photo or paste an HTTPS image URL first.');
      return;
    }
    if (sliderPhotos.length >= 7) {
      setSliderErr('Maximum 7 photos allowed in the Slider. Delete one first.');
      return;
    }
    setSliderBusy(true);
    setSliderErr(null);
    setSliderMsg(null);
    try {
      const res = await LiveApi.addHomeSliderPhoto(adminToken!, {
        imageUrl: sliderImageUrl.trim(),
        title: sliderTitle.trim() || undefined,
        linkUrl: sliderLinkUrl.trim() || undefined,
        naturalWidth: sliderNaturalW,
        naturalHeight: sliderNaturalH,
      });
      const nextConfig: SiteConfig = {
        ...configDraft,
        homeSliderPhotos: res.photos,
      };
      setConfigDraft(nextConfig);
      onSiteConfigUpdated(nextConfig);
      setSliderImageUrl('');
      setSliderTitle('');
      setSliderLinkUrl('');
      setSliderNaturalW(undefined);
      setSliderNaturalH(undefined);
      setSliderMsg(`Added photo to Home Slider (${res.photos.length}/7 active).`);
      soundEngine.playCashSound();
    } catch (err) {
      setSliderErr(err instanceof Error ? err.message : 'Unable to upload slider photo.');
    } finally {
      setSliderBusy(false);
    }
  };

  const handleDeleteSliderPhoto = async (photoId: string) => {
    setSliderBusy(true);
    setSliderErr(null);
    setSliderMsg(null);
    try {
      const res = await LiveApi.deleteHomeSliderPhoto(adminToken!, photoId);
      const nextConfig: SiteConfig = {
        ...configDraft,
        homeSliderPhotos: res.photos,
      };
      setConfigDraft(nextConfig);
      onSiteConfigUpdated(nextConfig);
      setSliderMsg(`Deleted slider photo (${res.photos.length}/7 remaining).`);
      soundEngine.playClick();
    } catch (err) {
      setSliderErr(err instanceof Error ? err.message : 'Unable to delete slider photo.');
    } finally {
      setSliderBusy(false);
    }
  };

  const handleSaveSiteConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    setConfigSavedMsg(null);
    try {
      const res = await LiveApi.updateSiteConfig(adminToken!, {
        announcementBanner: configDraft.announcementBanner,
        maintenanceMode: configDraft.maintenanceMode,
        xpMultiplier: configDraft.xpMultiplier,
        arenaGamingEnabled: configDraft.arenaGamingEnabled,
      });
      onSiteConfigUpdated(res.siteConfig);
      soundEngine.playChime();
      setConfigSavedMsg('Gaming Arena controls saved & broadcast live!');
    } catch (err) {
      setConfigSavedMsg(err instanceof Error ? err.message : 'Failed to save config.');
    } finally {
      setSavingConfig(false);
    }
  };

  const openEditModal = (rec: ServerUserRecord) => {
    setUserError(null);
    setUserNotice(null);
    setEditingUser(rec);
    setEditDraft({
      name: rec.name,
      username: rec.username || '',
      email: rec.email,
      city: rec.city || '',
      bio: rec.bio || '',
      avatarUrl: rec.avatarUrl || '',
      freeFireUid: rec.freeFireUid || '',
      pubgBgmiId: rec.pubgBgmiId || '',
      wePlayId: rec.wePlayId || '',
      payoutUpiId: rec.payoutUpiId || '',
      tier: rec.tier,
      membershipTier: rec.membershipTier || 'FREE',
      approvalStatus: rec.approvalStatus || 'pending',
      kycStatus: rec.kycStatus,
      role: rec.role,
      coinsBalance: rec.coinsBalance,
      xp: rec.xp,
      charmPoints: rec.charmPoints,
      activeness: rec.activeness ?? 0,
      gamesPlayed: rec.gamesPlayed ?? 0,
      gamesWon: rec.gamesWon ?? 0,
      winStreak: rec.winStreak ?? 0,
      equippedTitle: rec.equippedTitle || '',
      equippedBadge: rec.equippedBadge || '',
      privacyPrefs: {
        showCity: Boolean(rec.privacyPrefs?.showCity),
        showBio: Boolean(rec.privacyPrefs?.showBio),
        showRoomId: Boolean(rec.privacyPrefs?.showRoomId),
        showGamingStats: Boolean(rec.privacyPrefs?.showGamingStats),
      },
      newPassword: '',
      canAccessControl: Boolean(rec.canAccessControl),
      controlPassword: '',
      clearControlPassword: false,
    });
  };

  const handleSaveUserEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser || !editDraft) return;
    setSavingUser(true);
    setUserError(null);
    setUserNotice(null);
    try {
      const payload: Record<string, unknown> = {
        name: editDraft.name.trim(),
        username: editDraft.username.trim().toLowerCase(),
        email: editDraft.email.trim(),
        city: editDraft.city.trim(),
        bio: editDraft.bio.trim(),
        freeFireUid: editDraft.freeFireUid.trim(),
        pubgBgmiId: editDraft.pubgBgmiId.trim(),
        wePlayId: editDraft.wePlayId.trim(),
        payoutUpiId: editDraft.payoutUpiId.trim(),
        tier: editDraft.tier,
        membershipTier: editDraft.membershipTier,
        kycStatus: editDraft.kycStatus,
        role: editDraft.role,
        coinsBalance: Number(editDraft.coinsBalance),
        xp: Number(editDraft.xp),
        charmPoints: Number(editDraft.charmPoints),
        activeness: Number(editDraft.activeness),
        gamesPlayed: Number(editDraft.gamesPlayed),
        gamesWon: Number(editDraft.gamesWon),
        winStreak: Number(editDraft.winStreak),
        equippedTitle: editDraft.equippedTitle.trim(),
        equippedBadge: editDraft.equippedBadge.trim(),
        privacyPrefs: editDraft.privacyPrefs,
      };
      if (editingUser.uid !== 'admin_rainaksh') {
        payload.approvalStatus = editDraft.approvalStatus;
      }
      if (editDraft.newPassword.trim()) {
        payload.newPassword = editDraft.newPassword.trim();
      }
      if (isMasterOwner && editingUser.uid !== 'admin_rainaksh') {
        payload.canAccessControl = Boolean(editDraft.canAccessControl);
        if (editDraft.clearControlPassword) {
          payload.clearControlPassword = true;
        } else if (editDraft.controlPassword.trim()) {
          payload.controlPassword = editDraft.controlPassword.trim();
        }
      }
      const res = await LiveApi.adminUpdateUser(adminToken!, editingUser.uid, payload);
      setServerUsers((prev) => prev.map((u) => (u.uid === res.user.uid ? res.user : u)));
      setInspectUser((prev) => (prev && prev.uid === res.user.uid ? res.user : prev));
      const didResetPw = Boolean(editDraft.newPassword.trim());
      const didSetControlKey = Boolean(
        isMasterOwner &&
          editingUser.uid !== 'admin_rainaksh' &&
          !editDraft.clearControlPassword &&
          editDraft.controlPassword.trim()
      );
      const didClearControlKey = Boolean(
        isMasterOwner && editingUser.uid !== 'admin_rainaksh' && editDraft.clearControlPassword
      );
      setEditingUser(null);
      setEditDraft(null);
      soundEngine.playChime();
      const notes = [
        `VIP: ${res.user.membershipTier || 'FREE'}`,
        `LVL ${res.user.level}`,
        `${res.user.charmPoints} Charm`,
        didResetPw ? 'password reset' : null,
        didSetControlKey ? 'control key updated' : null,
        didClearControlKey ? 'control key removed' : null,
      ].filter(Boolean);
      setUserNotice(
        `Synced live for ${res.user.name} (${res.user.shortUserId}) — ${notes.join(', ')}.`
      );
    } catch (err) {
      setUserError(err instanceof Error ? err.message : 'Unable to update player.');
    } finally {
      setSavingUser(false);
    }
  };

  const handleModeratePlayer = async (
    rec: ServerUserRecord,
    status: 'pending' | 'approved' | 'rejected',
    reason?: string
  ) => {
    setModeratingUid(rec.uid);
    setUserError(null);
    setUserNotice(null);
    try {
      const res = await LiveApi.moderateUser(adminToken!, rec.uid, status, reason);
      setServerUsers((prev) => prev.map((u) => (u.uid === res.user.uid ? res.user : u)));
      setRejectTarget(null);
      setRejectReasonInput('');
      soundEngine.playChime();
      setUserNotice(`${res.user.name} (${res.user.shortUserId}) marked ${status.toUpperCase()}.`);
    } catch (err) {
      setUserError(err instanceof Error ? err.message : 'Moderation update failed.');
    } finally {
      setModeratingUid(null);
    }
  };

  const handleCreatePlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingUser(true);
    setUserError(null);
    setUserNotice(null);
    try {
      const res = await LiveApi.adminCreateUser(adminToken, {
        ...createDraft,
        username: createDraft.username.trim().toLowerCase(),
        email: createDraft.email.trim(),
      });
      setServerUsers((prev) => [res.user, ...prev]);
      setShowCreateModal(false);
      setCreateDraft({
        name: '',
        username: '',
        email: '',
        password: '',
        city: 'New Delhi, India',
        bio: 'Verified Gaming Player',
        freeFireUid: '',
        pubgBgmiId: '',
        wePlayId: '',
        coinsBalance: 1500,
        xp: 0,
        charmPoints: 0,
      });
      soundEngine.playCashSound();
      setUserNotice(`Created player ${res.user.name} (${res.user.shortUserId})!`);
    } catch (err) {
      setUserError(err instanceof Error ? err.message : 'Unable to create player.');
    } finally {
      setCreatingUser(false);
    }
  };

  const handleExportJson = async () => {
    let payload: Record<string, unknown> = {
      platform: 'RAINAKSH GAMING NETWORK (RGN)',
      exportedAt: new Date().toISOString(),
      totalPlayers: serverUsers.length,
      players: serverUsers,
      siteConfig,
    };
    if (isMasterOwner && adminToken) {
      try {
        payload = await LiveApi.exportAdminBackup(adminToken);
      } catch {
        // Fallback to currently loaded roster snapshot
      }
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rgn-admin-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const csvCell = (val: unknown): string => {
    let s = val === null || val === undefined ? '' : String(val);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  };

  const downloadCsv = (filename: string, headers: string[], rows: unknown[][]) => {
    const lines = [headers.map(csvCell).join(','), ...rows.map((r) => r.map(csvCell).join(','))];
    const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    soundEngine.playClick();
  };

  const handleExportUsersCsv = () => {
    downloadCsv(
      `rgn-players-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Short ID',
        'Name',
        'Username',
        'Email',
        'Room ID',
        'Gaming ID',
        'Role',
        'Tier',
        'Membership',
        'Approval',
        'KYC',
        'Gold Coins',
        'XP',
        'Level',
        'Charm',
        'Games Played',
        'Games Won',
        'Referred By',
        'Joined Date',
        'Last Active',
      ],
      serverUsers.map((u) => [
        u.shortUserId,
        u.name,
        u.username || '',
        u.email,
        u.fixedRoomId,
        u.fixedGamingId,
        u.role,
        u.tier,
        u.membershipTier || 'FREE',
        u.approvalStatus || 'pending',
        u.kycStatus,
        u.coinsBalance,
        u.xp,
        u.level,
        u.charmPoints,
        u.gamesPlayed,
        u.gamesWon,
        u.referredBy || '',
        u.joinedDate,
        u.lastActiveAt,
      ])
    );
  };

  const handleExportOrdersCsv = () => {
    downloadCsv(
      `rgn-upi-orders-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Order ID',
        'Player Name',
        'Short ID',
        'Email',
        'Plan Title',
        'Category',
        'Amount (INR)',
        'Status',
        'UTR Number',
        'UPI App',
        'Created At',
        'Verified At',
        'Admin Note',
      ],
      filteredPaymentOrders.map((o) => [
        o.orderId,
        o.playerName,
        o.shortUserId,
        o.playerEmail,
        o.planTitle,
        o.category,
        o.amountInr,
        o.status,
        o.utrNumber || '',
        o.payerUpiApp || '',
        o.createdAt,
        o.verifiedAt || '',
        o.adminNote || o.rejectionReason || '',
      ])
    );
  };

  const formatJoinDate = (iso?: string) => {
    if (!iso) return 'N/A';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const getPrivacyBadge = (rec: ServerUserRecord) => {
    const p = rec.privacyPrefs;
    const vals = [
      Boolean(p?.showCity),
      Boolean(p?.showBio),
      Boolean(p?.showRoomId),
      Boolean(p?.showGamingStats),
    ];
    const openCount = vals.filter(Boolean).length;
    if (openCount === 4) {
      return { label: 'PUBLIC', cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300', isPublic: true };
    }
    if (openCount === 0) {
      return { label: 'PRIVATE', cls: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300', isPublic: false };
    }
    return { label: `CUSTOM ${openCount}/4`, cls: 'bg-sky-100 text-sky-800 dark:bg-sky-950/80 dark:text-sky-300', isPublic: true };
  };

  const getMembershipBadge = (tier?: string) => {
    if (tier === 'PREMIUM') {
      return { label: 'PREMIUM', cls: 'bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950' };
    }
    if (tier === 'VIP') {
      return { label: 'VIP', cls: 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white' };
    }
    return { label: 'FREE', cls: 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300' };
  };

  const sortedByJoinDate = [...serverUsers].sort((a, b) => {
    const ta = new Date(a.joinedDate || 0).getTime() || 0;
    const tb = new Date(b.joinedDate || 0).getTime() || 0;
    return ta - tb;
  });
  const joinRankMap = new Map<string, number>();
  sortedByJoinDate.forEach((u, idx) => {
    joinRankMap.set(u.uid, idx + 1);
  });

  const filteredUsers = serverUsers
    .filter((u) => {
      if (userFilter !== 'all' && u.approvalStatus !== userFilter) return false;
      const q = userSearch.trim().toLowerCase();
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.shortUserId.toLowerCase().includes(q) ||
        u.fixedGamingId.toLowerCase().includes(q) ||
        (u.username || '').toLowerCase().includes(q) ||
        (u.referredBy || '').toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      const ta = new Date(a.joinedDate || 0).getTime() || 0;
      const tb = new Date(b.joinedDate || 0).getTime() || 0;
      return userSortOrder === 'oldest' ? ta - tb : tb - ta;
    });

  const sortedPopupOrders = [...paymentOrders].sort((a, b) => {
    const rank = (s: string) => (s === 'utr_submitted' ? 0 : s === 'pending_payment' ? 1 : s === 'approved' ? 2 : 3);
    const diff = rank(a.status) - rank(b.status);
    if (diff !== 0) return diff;
    return (new Date(b.createdAt || 0).getTime() || 0) - (new Date(a.createdAt || 0).getTime() || 0);
  });

  const matchedTransferPlayer = (() => {
    const q = transferTarget.trim().replace(/^@/, '').toLowerCase();
    if (!q) return null;
    return (
      serverUsers.find(
        (u) =>
          u.shortUserId.toLowerCase() === q ||
          (u.username || '').toLowerCase() === q ||
          u.uid.toLowerCase() === q ||
          u.fixedGamingId.toLowerCase() === q ||
          u.email.toLowerCase() === q
      ) || null
    );
  })();

  const handleVerifyPaymentOrder = async (
    order: UpiPaymentOrder,
    decision: 'approved' | 'rejected',
    rejectionReason?: string
  ) => {
    if (!adminToken) return;
    setVerifyingOrderId(order.orderId);
    setTransferError(null);
    setTransferResult(null);
    try {
      const res = await LiveApi.verifyAdminPaymentOrder(adminToken, order.orderId, {
        decision,
        rejectionReason,
      });
      setPaymentOrders((prev) =>
        prev.map((o) => (o.orderId === order.orderId ? res.order : o))
      );
      setServerUsers((prev) =>
        prev.map((u) => (u.uid === res.user.uid ? res.user : u))
      );
      setRejectOrderTarget(null);
      setRejectOrderReason('');
      soundEngine.playCashSound();
      setTransferResult(
        decision === 'approved'
          ? `Verified ${order.orderId}! Credited ${res.order.fulfilledRewardsSummary || 'Gold Coins'} to ${res.user.name} (${res.user.shortUserId}).`
          : `Rejected order ${order.orderId}. Zero coins credited.`
      );
      void loadAdminDashboard();
    } catch (err) {
      setTransferError(err instanceof Error ? err.message : 'Unable to verify payment order.');
    } finally {
      setVerifyingOrderId(null);
    }
  };

  const toggleSelectUser = (uid: string) => {
    setSelectedUserUids((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const toggleSelectAllVisible = () => {
    const visibleIds = filteredUsers.map((u) => u.uid);
    const allSelected =
      visibleIds.length > 0 && visibleIds.every((id) => selectedUserUids.includes(id));
    if (allSelected) {
      setSelectedUserUids((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedUserUids((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const handleBulkApproveSelected = async () => {
    if (!adminToken || selectedUserUids.length === 0 || bulkBusy) return;
    const targets = serverUsers.filter(
      (u) => selectedUserUids.includes(u.uid) && u.approvalStatus !== 'approved'
    );
    if (targets.length === 0) {
      setUserNotice('All selected players are already approved.');
      return;
    }
    setBulkBusy(true);
    setUserError(null);
    setUserNotice(null);
    let done = 0;
    let failed = 0;
    for (const target of targets) {
      setBulkProgressText(`Approving ${done + 1}/${targets.length}...`);
      try {
        const res = await LiveApi.moderateUser(adminToken, target.uid, 'approved');
        setServerUsers((prev) =>
          prev.map((item) => (item.uid === target.uid ? res.user : item))
        );
        done += 1;
      } catch {
        failed += 1;
      }
    }
    setBulkProgressText(null);
    setBulkBusy(false);
    setSelectedUserUids([]);
    soundEngine.playCashSound();
    setUserNotice(
      `Bulk approved ${done} player${done === 1 ? '' : 's'}${
        failed > 0 ? ` (${failed} failed)` : ''
      }!`
    );
  };

  const handleBulkBonusDrop = async () => {
    if (!adminToken || selectedUserUids.length === 0 || bulkBusy) return;
    const amount = Math.max(0, Math.floor(Number(bulkBonusAmount) || 0));
    if (amount <= 0) {
      setUserError('Enter a valid bonus coin amount greater than 0.');
      return;
    }
    const targets = serverUsers.filter((u) => selectedUserUids.includes(u.uid));
    if (targets.length === 0) return;
    setBulkBusy(true);
    setUserError(null);
    setUserNotice(null);
    let done = 0;
    let failed = 0;
    for (const target of targets) {
      setBulkProgressText(`Sending +${amount} coins (${done + 1}/${targets.length})...`);
      try {
        const res = await LiveApi.adminTransferCoins(adminToken, {
          targetIdentifier: target.uid,
          amountCoins: amount,
          action: 'credit',
          inrReceived: 0,
          note: 'Admin Bulk Bonus Drop',
          grantFirstRechargeBonus: false,
        });
        if (res?.user) {
          setServerUsers((prev) =>
            prev.map((item) => (item.uid === target.uid ? res.user : item))
          );
        }
        done += 1;
      } catch {
        failed += 1;
      }
    }
    setBulkProgressText(null);
    setBulkBusy(false);
    setSelectedUserUids([]);
    soundEngine.playCashSound();
    setUserNotice(
      `Bonus drop complete: +${amount} Gold Coins sent to ${done} player${
        done === 1 ? '' : 's'
      }${failed > 0 ? ` (${failed} failed)` : ''}!`
    );
  };

  const handleDirectCoinTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setTransferError(null);
    setTransferResult(null);
    if (!transferTarget.trim()) {
      setTransferError('Enter a Player ID (e.g. RGN01DR), @username, or UID.');
      return;
    }
    if (!transferAmount || transferAmount <= 0) {
      setTransferError('Enter a valid coin amount above 0.');
      return;
    }
    setTransferBusy(true);
    try {
      const res = await LiveApi.adminTransferCoins(adminToken, {
        targetIdentifier: transferTarget.trim(),
        amountCoins: transferAmount,
        action: transferAction,
        inrReceived:
          transferAction === 'credit' && transferInr.trim()
            ? Number(transferInr.trim()) || 0
            : 0,
        note: transferNote.trim() || undefined,
        grantFirstRechargeBonus:
          transferAction === 'credit' && grantFirstRecharge && transferAmount >= 600,
      });
      setServerUsers((prev) =>
        prev.map((u) => (u.uid === res.user.uid ? res.user : u))
      );
      soundEngine.playCashSound();
      setTransferResult(
        res.action === 'deduct'
          ? `Deducted ${res.creditedCoins.toLocaleString()} Gold from ${res.user.name} (${res.user.shortUserId}). Live Balance: ${res.user.coinsBalance.toLocaleString()} Gold.`
          : `Credited +${res.creditedCoins.toLocaleString()} Gold${
              res.bonusCoins > 0 ? ` (+${res.bonusCoins} First Recharge Bonus)` : ''
            } to ${res.user.name} (${res.user.shortUserId})! Live Balance: ${res.user.coinsBalance.toLocaleString()} Gold.`
      );
      setTransferNote('');
      void loadAdminDashboard();
    } catch (err) {
      setTransferError(err instanceof Error ? err.message : 'Coin transfer failed.');
    } finally {
      setTransferBusy(false);
    }
  };

  const filteredPaymentOrders = paymentOrders.filter((o) =>
    paymentFilter === 'all' ? true : o.status === paymentFilter
  );

  const activityModules = Array.from(new Set(activityLogs.map((l) => l.module))).sort();
  const filteredLogs = activityLogs.filter((l) => {
    if (activityModuleFilter !== 'all' && l.module !== activityModuleFilter) return false;
    const q = activitySearch.trim().toLowerCase();
    if (!q) return true;
    return (
      l.userName.toLowerCase().includes(q) ||
      l.shortUserId.toLowerCase().includes(q) ||
      l.action.toLowerCase().includes(q) ||
      l.details.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6 pb-8">
      {/* Executive Header */}
      <div className="iois-hero-bar p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Verified Admin ID · Full Gaming &amp; Slider Control</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
            Admin Control Panel
          </h1>
          <p className="text-xs text-slate-300">
            Private executive hub for managing the 7-Photo Slider, Gaming Arena controls, and player verification across all devices.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadAdminDashboard()}
            disabled={loadingDash}
            className="iois-btn bg-slate-800 hover:bg-slate-700 text-white border border-slate-700"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingDash ? 'animate-spin' : ''}`} />
            <span>{loadingDash ? 'Syncing...' : 'Refresh Live Sync'}</span>
          </button>
          <button
            type="button"
            onClick={handleExportUsersCsv}
            className="iois-btn bg-cyan-600 hover:bg-cyan-500 text-white"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => void handleExportJson()}
            className="iois-btn bg-emerald-600 hover:bg-emerald-500 text-white"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isMasterOwner ? 'Backup JSON' : 'Export JSON'}</span>
          </button>
        </div>
      </div>

      {dashError && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-semibold text-rose-700 dark:text-rose-200 flex items-center justify-between gap-3">
          <span>{dashError}</span>
          <button
            type="button"
            onClick={() => void loadAdminDashboard()}
            className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* 5 Clickable Summary Metric Buttons (Open Direct Centered Popups) */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        <button
          type="button"
          onClick={() => setSummaryPopup('players')}
          className="iois-card p-4 text-left cursor-pointer transition-all hover:border-emerald-500 hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 focus:outline-none focus:ring-2 focus:ring-emerald-500 group"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Total Registered Players
            </span>
            <Users className="w-4 h-4 text-emerald-500 shrink-0 group-hover:scale-110 transition-transform" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1 font-mono">
            {serverUsers.length}
          </div>
          <div className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 mt-0.5 flex items-center justify-between gap-1">
            <span>{pendingCount} pending review</span>
            <span className="text-[10px] text-slate-400 group-hover:text-emerald-500">Open →</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSummaryPopup('kyc')}
          className="iois-card p-4 text-left cursor-pointer transition-all hover:border-emerald-500 hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 focus:outline-none focus:ring-2 focus:ring-emerald-500 group"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Approved &amp; Verified KYC
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 group-hover:scale-110 transition-transform" />
          </div>
          <div className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1 font-mono">
            {approvedCount} / {verifiedKycCount}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center justify-between gap-1">
            <span>Active verified accounts</span>
            <span className="text-[10px] text-slate-400 group-hover:text-emerald-500">Open →</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSummaryPopup('coin_requests')}
          className={`iois-card p-4 text-left cursor-pointer transition-all hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 focus:outline-none focus:ring-2 focus:ring-amber-500 group ${
            paymentSummary.pendingVerification > 0
              ? 'border-amber-400/80 dark:border-amber-500/70 bg-amber-50/40 dark:bg-amber-950/20'
              : 'hover:border-amber-500'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Coin Buy Requests
            </span>
            <Coins className="w-4 h-4 text-amber-500 shrink-0 group-hover:scale-110 transition-transform" />
          </div>
          <div className="text-2xl font-extrabold text-amber-600 dark:text-amber-400 mt-1 font-mono">
            {paymentSummary.pendingVerification}
            <span className="text-xs font-bold text-slate-400 ml-1">
              / {paymentOrders.length}
            </span>
          </div>
          <div className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 mt-0.5 flex items-center justify-between gap-1">
            <span>
              {paymentSummary.pendingVerification > 0
                ? 'Pending approval!'
                : '₹' + paymentSummary.totalApprovedInr + ' approved'}
            </span>
            <span className="text-[10px] text-slate-400 group-hover:text-amber-500">Open →</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSummaryPopup('slider')}
          className="iois-card p-4 text-left cursor-pointer transition-all hover:border-emerald-500 hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 focus:outline-none focus:ring-2 focus:ring-emerald-500 group"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              7-Photo Home Slider
            </span>
            <ImageIcon className="w-4 h-4 text-sky-500 shrink-0 group-hover:scale-110 transition-transform" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1 font-mono">
            {sliderPhotos.length} / 7
          </div>
          <div className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-0.5 flex items-center justify-between gap-1">
            <span>Synced to Home &amp; Popup</span>
            <span className="text-[10px] text-slate-400 group-hover:text-emerald-500">Open →</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSummaryPopup('activity')}
          className="iois-card p-4 text-left cursor-pointer transition-all hover:border-emerald-500 hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 focus:outline-none focus:ring-2 focus:ring-emerald-500 group col-span-2 md:col-span-1"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Gaming Activity Logs
            </span>
            <Activity className="w-4 h-4 text-violet-500 shrink-0 group-hover:scale-110 transition-transform" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1 font-mono">
            {activityLogs.length}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center justify-between gap-1">
            <span>Live server telemetry</span>
            <span className="text-[10px] text-slate-400 group-hover:text-emerald-500">Open →</span>
          </div>
        </button>
      </div>

      {/* 4 Clean Tab Buttons */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'slider_gaming', label: 'Slider & Gaming Controls', icon: ImageIcon },
          { id: 'analytics', label: 'Live Analytics Charts', icon: BarChart3 },
          { id: 'users', label: `Players, Verify & Profiles (${serverUsers.length})`, icon: Users },
          {
            id: 'payments_desk',
            label: `Payments & Coin Desk (${paymentSummary.pendingVerification} pending)`,
            icon: CreditCard,
          },
          ...(isMasterOwner
            ? [
                {
                  id: 'recovery_requests',
                  label: `Recovery Queue (${recoveryRequests.filter((r) => r.status === 'pending').length} pending)`,
                  icon: KeyRound,
                },
              ]
            : []),
          { id: 'activity', label: `Gaming Activity Logs (${activityLogs.length})`, icon: Activity },
        ].map((tabItem) => {
          const Icon = tabItem.icon;
          const active = activeTab === tabItem.id;
          return (
            <button
              key={tabItem.id}
              type="button"
              onClick={() => openAdminTab(tabItem.id as typeof activeTab)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-colors border ${
                active
                  ? 'bg-slate-900 dark:bg-emerald-600 text-white border-slate-900 dark:border-emerald-500 shadow-sm'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tabItem.label}</span>
            </button>
          );
        })}
      </div>

      <div ref={tabContentRef} className="scroll-mt-24 space-y-6">
      {/* TAB 1: 7-Photo Home Slider + Gaming Arena Controls */}
      {activeTab === 'slider_gaming' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: 7-Photo Home Slider Manager */}
          <div className="lg:col-span-7 iois-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="min-w-0">
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <ImageIcon className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>7-Photo Highlight Slider Manager</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Admin-only 7-slide system — other players cannot open or use the slider.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {onPreviewSlider && sliderPhotos.length > 0 && (
                  <button
                    type="button"
                    onClick={onPreviewSlider}
                    className="iois-btn bg-sky-600 hover:bg-sky-500 text-white"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Preview Slider</span>
                  </button>
                )}
                <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                  {sliderPhotos.length}/7
                </span>
              </div>
            </div>

            {sliderErr && (
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-medium">
                {sliderErr}
              </div>
            )}
            {sliderMsg && (
              <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300 font-medium">
                {sliderMsg}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2 flex flex-col sm:flex-row gap-2">
                <label className="iois-btn bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white cursor-pointer justify-center shrink-0">
                  <UploadCloud className="w-4 h-4" />
                  <span>Choose Photo File</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleSliderFileSelect(f);
                    }}
                  />
                </label>
                <input
                  type="url"
                  value={sliderImageUrl}
                  onChange={(e) => {
                    setSliderImageUrl(e.target.value);
                    setSliderNaturalW(undefined);
                    setSliderNaturalH(undefined);
                  }}
                  placeholder="Or paste HTTPS image URL..."
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Slide Title (optional)
                </label>
                <input
                  type="text"
                  value={sliderTitle}
                  onChange={(e) => setSliderTitle(e.target.value)}
                  placeholder="e.g. Weekend Custom Room Cup"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Action Link URL (optional)
                </label>
                <input
                  type="url"
                  value={sliderLinkUrl}
                  onChange={(e) => setSliderLinkUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>
            </div>

            {sliderImageUrl && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-2 bg-slate-950/90 flex items-center justify-between gap-3">
                <img
                  src={sliderImageUrl}
                  alt="Slider preview"
                  className="h-20 w-36 object-contain rounded-lg bg-slate-900"
                />
                <div className="flex-1 min-w-0 text-xs text-slate-300">
                  <div className="font-bold text-white truncate">
                    {sliderTitle || 'Ready to publish'}
                  </div>
                  {sliderNaturalW && sliderNaturalH && (
                    <div className="font-mono text-[11px] text-emerald-400">
                      {sliderNaturalW} × {sliderNaturalH} px
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setSliderImageUrl('')}
                  className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                  aria-label="Clear preview"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            <button
              type="button"
              disabled={sliderBusy || !sliderImageUrl.trim() || sliderPhotos.length >= 7}
              onClick={() => void handleAddSliderPhoto()}
              className="iois-btn w-full bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              <span>
                {sliderBusy
                  ? 'Publishing Slide...'
                  : sliderPhotos.length >= 7
                  ? 'Slider Full (7/7 Photos)'
                  : `Add to 7-Photo Slider (${sliderPhotos.length}/7)`}
              </span>
            </button>

            <div className="space-y-2 pt-2">
              <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Active Slides ({sliderPhotos.length}/7)
              </div>
              {sliderPhotos.length === 0 ? (
                <div className="p-6 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center text-xs text-slate-500">
                  No slider photos uploaded yet. Upload your first banner above!
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {sliderPhotos.map((photo, idx) => (
                    <div
                      key={photo.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 overflow-hidden flex flex-col"
                    >
                      <div className="relative h-28 bg-slate-950 flex items-center justify-center">
                        <img
                          src={resolveAssetUrl(photo.imageUrl)}
                          alt={photo.title || `Slide ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          loading="eager"
                          decoding="sync"
                          onError={(e) => {
                            e.currentTarget.src = RGN_LOGO_URL;
                          }}
                          className="w-full h-full object-contain"
                        />
                        <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md bg-slate-950/80 text-white text-[10px] font-mono font-bold">
                          #{idx + 1}
                        </span>
                        <button
                          type="button"
                          disabled={sliderBusy}
                          onClick={() => void handleDeleteSliderPhoto(photo.id)}
                          className="absolute top-1.5 right-1.5 p-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white shadow"
                          aria-label={`Delete slide ${idx + 1}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="p-2.5 text-xs flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-900 dark:text-white truncate">
                          {photo.title || `Slide ${idx + 1}`}
                        </span>
                        {photo.linkUrl && (
                          <a
                            href={photo.linkUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-emerald-600 dark:text-emerald-400 shrink-0"
                            aria-label="Open slide link"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: Live Gaming Site Controls */}
          <form onSubmit={handleSaveSiteConfig} className="lg:col-span-5 iois-card p-5 space-y-4 h-fit">
            <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Settings className="w-4 h-4 text-emerald-600" />
                <span>Gaming Arena Live Controls</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Broadcast global announcements, XP multipliers, and Arena availability in real time.
              </p>
            </div>

            {configSavedMsg && (
              <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300 font-medium">
                {configSavedMsg}
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Megaphone className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Live Broadcast Banner (All Players)</span>
                  </label>
                  {configDraft.announcementBanner && (
                    <button
                      type="button"
                      onClick={() =>
                        setConfigDraft((prev) => ({ ...prev, announcementBanner: '' }))
                      }
                      className="text-[11px] font-bold text-rose-500 hover:underline"
                    >
                      Clear Banner
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={configDraft.announcementBanner}
                  onChange={(e) =>
                    setConfigDraft((prev) => ({ ...prev, announcementBanner: e.target.value }))
                  }
                  placeholder="Optional live broadcast message for all players..."
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
                <div className="flex flex-wrap gap-1.5">
                  {[
                    {
                      label: '2x XP Event',
                      text: '🔥 Double XP Weekend is LIVE! Play Arena matches now to level up 2x faster.',
                    },
                    {
                      label: 'Invite Bonus',
                      text: '🎁 Invite friends using your Refer & Earn link & unlock up to +850 Bonus Gold Coins!',
                    },
                    {
                      label: 'UPI Instant',
                      text: '⚡ Instant Gold Shop UPI verification active — recharge & claim First Recharge Bonus!',
                    },
                  ].map((tpl) => (
                    <button
                      key={tpl.label}
                      type="button"
                      onClick={() =>
                        setConfigDraft((prev) => ({ ...prev, announcementBanner: tpl.text }))
                      }
                      className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-emerald-500/20 border border-slate-200 dark:border-slate-700 text-[10px] font-bold text-slate-700 dark:text-slate-300 transition-colors"
                    >
                      + {tpl.label}
                    </button>
                  ))}
                </div>
                {configDraft.announcementBanner.trim() && (
                  <div className="rounded-xl bg-slate-900 text-emerald-300 px-3 py-2 text-[11px] font-medium flex items-center gap-2 border border-emerald-500/30">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                    <span className="truncate">{configDraft.announcementBanner}</span>
                  </div>
                )}
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Global Arena XP Multiplier
                </label>
                <select
                  value={configDraft.xpMultiplier}
                  onChange={(e) =>
                    setConfigDraft((prev) => ({
                      ...prev,
                      xpMultiplier: Number(e.target.value) || 1,
                    }))
                  }
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-bold"
                >
                  <option value={1}>1x Standard XP</option>
                  <option value={1.5}>1.5x Weekend Boost</option>
                  <option value={2}>2x Double XP Event</option>
                  <option value={3}>3x Championship Rush</option>
                </select>
              </div>

              <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 cursor-pointer">
                <div className="flex items-center gap-2.5">
                  <Gamepad2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white">
                      Gaming Arena &amp; Tournaments
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Enable live multiplayer &amp; custom tournament rooms
                    </div>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={configDraft.arenaGamingEnabled}
                  onChange={(e) =>
                    setConfigDraft((prev) => ({
                      ...prev,
                      arenaGamingEnabled: e.target.checked,
                    }))
                  }
                  className="w-4 h-4 accent-emerald-600"
                />
              </label>

              <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 cursor-pointer">
                <div className="flex items-center gap-2.5">
                  <Lock className="w-4 h-4 text-amber-600 shrink-0" />
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white">
                      Maintenance Lock Mode
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Pause public gaming while only Admin retains full access
                    </div>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={configDraft.maintenanceMode}
                  onChange={(e) =>
                    setConfigDraft((prev) => ({
                      ...prev,
                      maintenanceMode: e.target.checked,
                    }))
                  }
                  className="w-4 h-4 accent-amber-600"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={savingConfig}
              className="iois-btn w-full bg-slate-900 dark:bg-emerald-600 hover:bg-emerald-600 text-white"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{savingConfig ? 'Broadcasting...' : 'Save & Broadcast Gaming Controls'}</span>
            </button>
          </form>
        </div>
      )}

      {/* TAB 2: Players, Verification & Profiles */}
      {activeTab === 'users' && (
        <div className="iois-card p-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              {(['all', 'pending', 'approved', 'rejected'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setUserFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize border ${
                    userFilter === st
                      ? 'bg-slate-900 dark:bg-emerald-600 text-white border-slate-900 dark:border-emerald-500'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setUserSortOrder((prev) => (prev === 'oldest' ? 'newest' : 'oldest'))
                }
                className="px-3 py-1.5 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 hover:border-emerald-500"
              >
                <ArrowUpDown className="w-3.5 h-3.5 text-emerald-500" />
                <span>
                  {userSortOrder === 'oldest'
                    ? 'Join Order: #1 First'
                    : 'Join Order: Newest First'}
                </span>
              </button>
              <div className="relative flex-1 sm:w-60">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search ID, @handle, sponsor, email..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                />
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(true)}
                className="iois-btn bg-emerald-600 hover:bg-emerald-500 text-white"
              >
                <UserPlus className="w-4 h-4" />
                <span>Create Player</span>
              </button>
            </div>
          </div>

          {userNotice && (
            <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300 font-medium">
              {userNotice}
            </div>
          )}
          {userError && (
            <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-medium">
              {userError}
            </div>
          )}

          {filteredUsers.length > 0 && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/70 p-2.5 sm:p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 text-xs">
              <label className="inline-flex items-center gap-2 font-bold text-slate-700 dark:text-slate-200 cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={
                    filteredUsers.length > 0 &&
                    filteredUsers.every((u) => selectedUserUids.includes(u.uid))
                  }
                  onChange={toggleSelectAllVisible}
                  className="w-4 h-4 accent-emerald-600 rounded"
                />
                <span>
                  Select All Visible ({filteredUsers.length})
                  {selectedUserUids.length > 0 && (
                    <span className="ml-1.5 text-emerald-600 dark:text-emerald-400">
                      · {selectedUserUids.length} selected
                    </span>
                  )}
                </span>
              </label>

              {selectedUserUids.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  {bulkProgressText && (
                    <span className="text-[11px] font-bold text-amber-600 dark:text-amber-300 animate-pulse">
                      {bulkProgressText}
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={bulkBusy}
                    onClick={() => void handleBulkApproveSelected()}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold inline-flex items-center gap-1 disabled:opacity-60"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Bulk Approve</span>
                  </button>
                  <div className="inline-flex items-center gap-1 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 pl-2">
                    <Coins className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <input
                      type="number"
                      min={1}
                      max={100000}
                      value={bulkBonusAmount}
                      onChange={(e) => setBulkBonusAmount(Number(e.target.value) || 0)}
                      aria-label="Bulk bonus coin amount"
                      className="w-16 bg-transparent text-xs font-mono font-bold text-slate-900 dark:text-white focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={() => void handleBulkBonusDrop()}
                      className="px-2.5 py-1 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-[11px] disabled:opacity-60"
                    >
                      Drop Bonus
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={bulkBusy}
                    onClick={() => setSelectedUserUids([])}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold"
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="space-y-2.5">
            {filteredUsers.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                No matching player accounts found.
              </div>
            ) : (
              filteredUsers.map((rec) => {
                const rank = joinRankMap.get(rec.uid) || 1;
                const vip = getMembershipBadge(rec.membershipTier);
                const priv = getPrivacyBadge(rec);
                const isSelected = selectedUserUids.includes(rec.uid);
                return (
                <div
                  key={rec.uid}
                  className={`p-3.5 rounded-xl border flex flex-col lg:flex-row lg:items-center justify-between gap-3 transition-colors ${
                    isSelected
                      ? 'border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/20'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelectUser(rec.uid)}
                      aria-label={`Select ${rec.name}`}
                      className="w-4 h-4 mt-1 accent-emerald-600 rounded shrink-0 cursor-pointer"
                    />
                    <div className="flex flex-col items-center gap-1 shrink-0">
                      <img
                        src={resolvePlayerAvatar(rec.avatarUrl)}
                        alt={rec.name}
                        referrerPolicy="no-referrer"
                        decoding="sync"
                        onError={(e) => {
                          e.currentTarget.src = RGN_LOGO_URL;
                        }}
                        className={`w-12 h-12 rounded-xl object-cover object-center bg-slate-950 border-2 ${
                          rec.membershipTier === 'PREMIUM'
                            ? 'border-amber-400'
                            : rec.membershipTier === 'VIP'
                            ? 'border-violet-500'
                            : 'border-slate-300 dark:border-slate-700'
                        }`}
                      />
                      <span className="text-[10px] font-mono font-extrabold px-1.5 py-0.5 rounded bg-slate-900 text-amber-300 dark:bg-slate-950">
                        #{String(rank).padStart(2, '0')}
                      </span>
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-extrabold text-sm text-slate-900 dark:text-white truncate">
                          {rec.name}
                        </span>
                        <span
                          className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md inline-flex items-center gap-1 ${vip.cls}`}
                        >
                          {rec.membershipTier && rec.membershipTier !== 'FREE' && (
                            <Crown className="w-3 h-3" />
                          )}
                          <span>{vip.label}</span>
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                            rec.role === 'admin'
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {rec.role.toUpperCase()}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                            rec.approvalStatus === 'approved'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300'
                              : rec.approvalStatus === 'rejected'
                              ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300'
                          }`}
                        >
                          {rec.approvalStatus}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-md inline-flex items-center gap-1 ${priv.cls}`}
                        >
                          {priv.isPublic ? (
                            <Eye className="w-3 h-3" />
                          ) : (
                            <EyeOff className="w-3 h-3" />
                          )}
                          <span>{priv.label}</span>
                        </span>
                        {rec.kycStatus === 'verified' && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-teal-100 text-teal-800 dark:bg-teal-950/80 dark:text-teal-300 inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>KYC</span>
                          </span>
                        )}
                        {(rec.isMasterOwner || rec.uid === 'admin_rainaksh') && (
                          <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 inline-flex items-center gap-1">
                            <ShieldCheck className="w-3 h-3" />
                            <span>OWNER</span>
                          </span>
                        )}
                        {rec.uid !== 'admin_rainaksh' && rec.canAccessControl && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-cyan-100 text-cyan-800 dark:bg-cyan-950/80 dark:text-cyan-300 inline-flex items-center gap-1">
                            <ShieldCheck className="w-3 h-3" />
                            <span>CTRL</span>
                          </span>
                        )}
                      </div>

                      <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 flex flex-wrap gap-x-3 gap-y-0.5">
                        <span className="font-bold text-slate-700 dark:text-slate-200">
                          ID: {rec.shortUserId}
                        </span>
                        {rec.username && <span>@{rec.username}</span>}
                        <span>Room: {rec.fixedRoomId}</span>
                        <span>Gaming: {rec.fixedGamingId}</span>
                        <span>{rec.email}</span>
                        {rec.referredBy && (
                          <span className="text-amber-600 dark:text-amber-400">
                            Sponsor: {rec.referredBy}
                          </span>
                        )}
                      </div>

                      <div className="text-[11px] text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                        <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                          <Calendar className="w-3 h-3" />
                          <span>Joined {formatJoinDate(rec.joinedDate)}</span>
                        </span>
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">
                          LVL {computePlayerLevel(rec.xp || 0)} · {rec.tier}
                        </span>
                        <span className="font-bold text-amber-600 dark:text-amber-400">
                          {rec.coinsBalance} Coins
                        </span>
                        <span className="font-bold text-pink-600 dark:text-pink-400 inline-flex items-center gap-0.5">
                          <Sparkles className="w-3 h-3" />
                          <span>{rec.charmPoints || 0} Charm</span>
                        </span>
                        <span>{rec.xp || 0} XP</span>
                        <span>W/P: {rec.gamesWon}/{rec.gamesPlayed}</span>
                        <span>Active: {rec.activeness ?? 0}%</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setInspectUser(rec)}
                      className="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-bold inline-flex items-center gap-1"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Full Profile</span>
                    </button>
                    <button
                      type="button"
                      disabled={moderatingUid === rec.uid || rec.approvalStatus === 'approved'}
                      onClick={() => void handleModeratePlayer(rec, 'approved')}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold inline-flex items-center gap-1 disabled:opacity-40"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Approve</span>
                    </button>
                    {rec.uid !== 'admin_rainaksh' && (
                      <button
                        type="button"
                        disabled={moderatingUid === rec.uid}
                        onClick={() => {
                          setRejectTarget(rec);
                          setRejectReasonInput(rec.rejectionReason || '');
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold inline-flex items-center gap-1 disabled:opacity-40"
                      >
                        <Ban className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openEditModal(rec)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-700 hover:bg-slate-700 text-white text-[11px] font-bold inline-flex items-center gap-1"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit All / VIP / Privacy</span>
                    </button>
                  </div>
                </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Payments Verification & Direct Coin Transfer / Selling Desk */}
      {activeTab === 'payments_desk' && (
        <div className="space-y-6">
          {/* Official UPI Header + Revenue Metrics */}
          <div className="iois-card p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  <Coins className="w-3.5 h-3.5" />
                  <span>Official UPI Payment Address · Zero Credit Until Verified</span>
                </div>
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
                  8877490845@spicepay · Vikas Kumar
                </h2>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <div className="px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 font-bold text-amber-800 dark:text-amber-200">
                  Pending UTR: <span className="font-mono">{paymentSummary.pendingVerification}</span>
                </div>
                <div className="px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 font-bold text-emerald-800 dark:text-emerald-200">
                  Verified INR: <span className="font-mono">₹{paymentSummary.totalApprovedInr.toLocaleString()}</span>
                </div>
                <div className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold text-slate-700 dark:text-slate-200">
                  Approved Orders: <span className="font-mono">{paymentSummary.approvedCount}</span>
                </div>
              </div>
            </div>

            {transferError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-xs font-bold text-rose-700 dark:text-rose-200">
                {transferError}
              </div>
            )}
            {transferResult && (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-700 dark:text-emerald-200">
                {transferResult}
              </div>
            )}
          </div>

          {/* Direct Coin Transfer / Selling Desk by User ID */}
          <form onSubmit={handleDirectCoinTransfer} className="iois-card p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <Send className="w-4 h-4 text-emerald-500" />
                  <span>Sell / Transfer Gold Coins Directly via User ID</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Enter any Player User ID (e.g. RGN01DR), @username, or UID to credit or deduct Gold Coins with instant live profile auto-sync.
                </p>
              </div>
              <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 text-xs font-bold shrink-0">
                <button
                  type="button"
                  onClick={() => setTransferAction('credit')}
                  className={`px-3 py-1.5 rounded-lg transition-colors ${
                    transferAction === 'credit'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  + Credit / Sell Gold
                </button>
                <button
                  type="button"
                  onClick={() => setTransferAction('deduct')}
                  className={`px-3 py-1.5 rounded-lg transition-colors ${
                    transferAction === 'deduct'
                      ? 'bg-rose-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  - Deduct Gold
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-bold mb-1">Target Player ID / @username / UID</label>
                <input
                  type="text"
                  value={transferTarget}
                  onChange={(e) => setTransferTarget(e.target.value)}
                  placeholder="RGN01DR or @username"
                  list="admin-player-id-list"
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono font-bold text-slate-900 dark:text-white"
                />
                <datalist id="admin-player-id-list">
                  {serverUsers.map((u) => (
                    <option key={u.uid} value={u.shortUserId}>
                      {u.name} ({u.coinsBalance} Gold)
                    </option>
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block font-bold mb-1">Gold Coins Amount</label>
                <input
                  type="number"
                  min={1}
                  max={1000000}
                  value={transferAmount}
                  onChange={(e) => setTransferAmount(Math.max(1, Number(e.target.value) || 0))}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono font-bold text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-bold mb-1">
                  {transferAction === 'credit' ? 'INR Payment Received (₹ optional)' : 'Adjustment Reason'}
                </label>
                {transferAction === 'credit' ? (
                  <input
                    type="number"
                    min={0}
                    value={transferInr}
                    onChange={(e) => setTransferInr(e.target.value)}
                    placeholder="e.g. 99"
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono font-bold text-slate-900 dark:text-white"
                  />
                ) : (
                  <input
                    type="text"
                    value={transferNote}
                    onChange={(e) => setTransferNote(e.target.value)}
                    placeholder="Reason for deduction"
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                )}
              </div>
            </div>

            {/* Quick Pack Selectors matching Gold Shop */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold text-slate-500 mr-1">Quick Shop Packs:</span>
              {[
                { gold: 300, inr: '49' },
                { gold: 600, inr: '99' },
                { gold: 1800, inr: '299' },
                { gold: 3000, inr: '499' },
                { gold: 10000, inr: '1299' },
                { gold: 50000, inr: '5999' },
              ].map((preset) => (
                <button
                  key={preset.gold}
                  type="button"
                  onClick={() => {
                    setTransferAmount(preset.gold);
                    setTransferInr(preset.inr);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                    transferAmount === preset.gold
                      ? 'bg-[#FF5E3A] text-white border-[#FF5E3A]'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {preset.gold.toLocaleString()} Gold (₹{preset.inr})
                </button>
              ))}
            </div>

            {matchedTransferPlayer && (
              <div className="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-extrabold text-slate-900 dark:text-white">
                    {matchedTransferPlayer.name}
                  </span>{' '}
                  <span className="font-mono text-sky-700 dark:text-sky-300">
                    ({matchedTransferPlayer.shortUserId} · @{matchedTransferPlayer.username || 'player'})
                  </span>
                </div>
                <div className="font-mono font-extrabold text-amber-600 dark:text-amber-300">
                  Current Balance: {matchedTransferPlayer.coinsBalance.toLocaleString()} Gold
                  {matchedTransferPlayer.firstRechargeClaimed ? ' · First Recharge Claimed' : ' · First Recharge Eligible'}
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              {transferAction === 'credit' ? (
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <label className="inline-flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={grantFirstRecharge}
                      onChange={(e) => setGrantFirstRecharge(e.target.checked)}
                      className="rounded border-slate-300 text-emerald-600"
                    />
                    <span>Auto-include First Recharge Benefits (+600 Bonus Gold if ≥600 &amp; unclaimed)</span>
                  </label>
                  <input
                    type="text"
                    value={transferNote}
                    onChange={(e) => setTransferNote(e.target.value)}
                    placeholder="Admin transfer note (optional)"
                    className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                  />
                </div>
              ) : (
                <div />
              )}

              <button
                type="submit"
                disabled={transferBusy}
                className={`iois-btn shrink-0 text-white ${
                  transferAction === 'deduct'
                    ? 'bg-rose-600 hover:bg-rose-500'
                    : 'bg-emerald-600 hover:bg-emerald-500'
                }`}
              >
                <Coins className="w-4 h-4" />
                <span>
                  {transferBusy
                    ? 'Processing...'
                    : transferAction === 'deduct'
                    ? 'Deduct Coins & Sync'
                    : 'Transfer & Auto-Credit Coins'}
                </span>
              </button>
            </div>
          </form>

          {/* UPI Payment Orders Verification Queue */}
          <div className="iois-card p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  UPI Payment Verification Queue ({filteredPaymentOrders.length})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Match UTR in SpicePay (8877490845@spicepay · Vikas Kumar), then click Verify &amp; Auto-Credit.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'utr_submitted', label: 'Pending UTR' },
                    { id: 'approved', label: 'Approved' },
                    { id: 'rejected', label: 'Rejected' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setPaymentFilter(f.id)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border ${
                      paymentFilter === f.id
                        ? 'bg-slate-900 dark:bg-emerald-600 text-white border-slate-900 dark:border-emerald-500'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={handleExportOrdersCsv}
                  className="px-3 py-1.5 rounded-xl text-[11px] font-bold border border-cyan-500/40 bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-700 dark:text-cyan-300 inline-flex items-center gap-1"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Orders CSV</span>
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {filteredPaymentOrders.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  No UPI payment orders in this filter yet.
                </div>
              ) : (
                filteredPaymentOrders.map((ord) => (
                  <div
                    key={ord.orderId}
                    className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/60 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                          {ord.planTitle}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs font-black text-[#FF5E3A]">
                          ₹{ord.amountInr}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                            ord.status === 'approved'
                              ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                              : ord.status === 'rejected'
                              ? 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300'
                              : ord.status === 'utr_submitted'
                              ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-200'
                              : 'bg-sky-100 dark:bg-sky-950 text-sky-700 dark:text-sky-200'
                          }`}
                        >
                          {ord.status}
                        </span>
                      </div>

                      <div className="text-xs text-slate-600 dark:text-slate-300">
                        Player: <strong>{ord.playerName}</strong> ({ord.shortUserId}) · Order{' '}
                        <span className="font-mono">{ord.orderId}</span>
                      </div>

                      <div className="text-xs font-mono text-slate-700 dark:text-slate-200">
                        UTR: <strong>{ord.utrNumber || 'Not Submitted Yet'}</strong>
                        {ord.payerUpiApp ? ` · ${ord.payerUpiApp}` : ''} ·{' '}
                        {new Date(ord.createdAt).toLocaleString()}
                      </div>

                      {ord.fulfilledRewardsSummary && (
                        <div className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                          Fulfilled: {ord.fulfilledRewardsSummary}
                        </div>
                      )}
                      {ord.rejectionReason && (
                        <div className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                          Rejection Reason: {ord.rejectionReason}
                        </div>
                      )}
                    </div>

                    {ord.status !== 'approved' && (
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={verifyingOrderId === ord.orderId}
                          onClick={() => void handleVerifyPaymentOrder(ord, 'approved')}
                          className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-60"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>
                            {verifyingOrderId === ord.orderId
                              ? 'Verifying...'
                              : 'Verify & Auto-Credit'}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={verifyingOrderId === ord.orderId}
                          onClick={() => {
                            setRejectOrderTarget(ord);
                            setRejectOrderReason('UTR did not match SpicePay statement.');
                          }}
                          className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB: Master-Owner-Only Secure Recovery Queue */}
      {isMasterOwner && activeTab === 'recovery_requests' && (
        <div className="iois-card p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-amber-500" />
                <span>Private Account Recovery Queue (Owner Only)</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Verify identity manually before issuing a one-time 15-minute Reset Code. Codes are stored hashed and never shown again after closing.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadAdminDashboard()}
              className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 self-start sm:self-auto"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
          </div>

          {recoveryError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-semibold text-rose-600 dark:text-rose-300">
              {recoveryError}
            </div>
          )}

          {issuedResetCode && (
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/40 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  One-Time Reset Code Issued for {issuedResetCode.shortUserId} (Save/Share Now!)
                </div>
                <button
                  type="button"
                  onClick={() => setIssuedResetCode(null)}
                  className="text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-white"
                >
                  Dismiss
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <code className="px-3 py-2 rounded-xl bg-slate-950 text-amber-300 font-mono text-sm font-black tracking-wider border border-amber-400/40 select-all">
                  {issuedResetCode.resetCode}
                </code>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(issuedResetCode.resetCode).catch(() => {});
                    setCopiedResetCode(true);
                    window.setTimeout(() => setCopiedResetCode(false), 2000);
                  }}
                  className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black inline-flex items-center gap-1.5"
                >
                  {copiedResetCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedResetCode ? 'Copied' : 'Copy Code'}</span>
                </button>
              </div>
              <p className="text-[11px] text-amber-800 dark:text-amber-200/90 font-semibold">
                Expires at {new Date(issuedResetCode.expiresAt).toLocaleTimeString()} · Single-use only. Old sessions sign out automatically after reset.
              </p>
            </div>
          )}

          {recoveryRequests.length === 0 ? (
            <div className="py-10 text-center text-xs font-semibold text-slate-500 dark:text-slate-400">
              No recovery requests submitted yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {recoveryRequests.map((req) => (
                <div
                  key={req.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/70 flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                        {req.submittedName}
                      </span>
                      <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                        {req.matchedShortUserId ? `Matched: ${req.matchedShortUserId}` : 'No Account Match'}
                      </span>
                      <span
                        className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md ${
                          req.status === 'approved'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : req.status === 'rejected'
                            ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                            : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {req.status}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-300 break-all">
                      Email: <span className="font-mono">{req.submittedEmail}</span>
                      {req.submittedCity ? ` · City: ${req.submittedCity}` : ''}
                    </div>
                    {req.note && (
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Note: {req.note}
                      </div>
                    )}
                    <div className="text-[10px] text-slate-400">
                      Submitted: {new Date(req.createdAt).toLocaleString()}
                    </div>
                  </div>
                  {req.status === 'pending' && (
                    <div className="flex flex-wrap gap-2 shrink-0">
                      {req.matchedShortUserId && (
                        <button
                          type="button"
                          disabled={recoveryBusyId === req.id}
                          onClick={() => void handleApproveRecoveryRequest(req.id)}
                          className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Issue 15-Min Reset Code</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={recoveryBusyId === req.id}
                        onClick={() => void handleRejectRecoveryRequest(req.id)}
                        className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: Gaming Activity Logs */}
      {activeTab === 'activity' && (
        <div className="iois-card p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative flex-1 sm:max-w-xs">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={activitySearch}
                  onChange={(e) => setActivitySearch(e.target.value)}
                  placeholder="Search player, action or details..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                />
              </div>
              <select
                value={activityModuleFilter}
                onChange={(e) => setActivityModuleFilter(e.target.value)}
                className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                <option value="all">All Modules</option>
                {activityModules.map((mod) => (
                  <option key={mod} value={mod}>
                    {mod}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={onResetData}
              className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-xs font-bold text-slate-700 dark:text-slate-300"
            >
              Reset Local Preview Cache
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[540px] overflow-y-auto">
            {filteredLogs.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                No matching activity records found.
              </div>
            ) : (
              filteredLogs.slice(0, 120).map((log) => (
                <div
                  key={log.id}
                  className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-bold text-slate-900 dark:text-white">
                      {log.userName}
                    </span>{' '}
                    <span className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
                      ({log.shortUserId})
                    </span>{' '}
                    <span className="text-slate-500">· {log.module} ·</span>{' '}
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {log.action}
                    </span>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {log.details}
                    </div>
                  </div>
                  <div className="text-[10px] font-mono text-slate-400 shrink-0">
                    {new Date(log.timestamp).toLocaleString()}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB: Live Analytics Charts (Lazy-loaded Recharts Bundle) */}
      {activeTab === 'analytics' && (
        <Suspense
          fallback={
            <div className="iois-card p-8 text-center text-xs font-semibold text-slate-500 animate-pulse">
              Loading live revenue, signup &amp; coin charts...
            </div>
          }
        >
          <AdminAnalyticsCharts
            serverUsers={serverUsers}
            paymentOrders={paymentOrders}
          />
        </Suspense>
      )}
      </div>

      {/* Edit Player Full Profile, VIP, Stats, Privacy & Password Modal */}
      {editingUser && editDraft && renderInPortal(
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto overscroll-contain">
          <form
            onSubmit={handleSaveUserEdit}
            className="iois-card w-full max-w-2xl max-h-[92dvh] overflow-y-auto p-5 sm:p-6 space-y-4 my-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <span>Edit Complete Profile · {editingUser.shortUserId}</span>
                  <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md ${getMembershipBadge(editDraft.membershipTier).cls}`}>
                    {editDraft.membershipTier}
                  </span>
                </h3>
                <p className="text-[11px] font-mono text-slate-500">
                  Join #{String(joinRankMap.get(editingUser.uid) || 1).padStart(2, '0')} ({formatJoinDate(editingUser.joinedDate)}) · Room {editingUser.fixedRoomId} · Gaming {editingUser.fixedGamingId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingUser(null);
                  setEditDraft(null);
                }}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {userError && (
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-medium">
                {userError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Display Name</label>
                <input
                  type="text"
                  required
                  value={editDraft.name}
                  onChange={(e) => setEditDraft({ ...editDraft, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Username (@handle)</label>
                <input
                  type="text"
                  value={editDraft.username}
                  onChange={(e) => setEditDraft({ ...editDraft, username: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={editDraft.email}
                  onChange={(e) => setEditDraft({ ...editDraft, email: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">City</label>
                <input
                  type="text"
                  value={editDraft.city}
                  onChange={(e) => setEditDraft({ ...editDraft, city: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold mb-1">Bio</label>
                <input
                  type="text"
                  value={editDraft.bio}
                  onChange={(e) => setEditDraft({ ...editDraft, bio: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Equipped Title (Optional)</label>
                <input
                  type="text"
                  value={editDraft.equippedTitle}
                  onChange={(e) => setEditDraft({ ...editDraft, equippedTitle: e.target.value })}
                  placeholder="e.g. Legend, Star Player"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Equipped Badge (Optional)</label>
                <input
                  type="text"
                  value={editDraft.equippedBadge}
                  onChange={(e) => setEditDraft({ ...editDraft, equippedBadge: e.target.value })}
                  placeholder="e.g. Verified Pro"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>

              {/* VIP Identity & Progression Section */}
              <div className="sm:col-span-2 p-3.5 rounded-2xl border border-emerald-500/30 bg-emerald-50/50 dark:bg-emerald-950/20 space-y-3">
                <div className="font-extrabold text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                  <Crown className="w-4 h-4 text-amber-500" />
                  <span>VIP Identity, Level, Charm &amp; Status</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block font-semibold mb-1">VIP Identity</label>
                    <select
                      value={editDraft.membershipTier}
                      onChange={(e) =>
                        setEditDraft({
                          ...editDraft,
                          membershipTier: e.target.value as EditUserDraft['membershipTier'],
                        })
                      }
                      className="w-full px-2.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-bold"
                    >
                      <option value="FREE">FREE Member</option>
                      <option value="VIP">VIP Crest</option>
                      <option value="PREMIUM">PREMIUM Crown</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Account Status</label>
                    <select
                      disabled={editingUser.uid === 'admin_rainaksh'}
                      value={editDraft.approvalStatus}
                      onChange={(e) =>
                        setEditDraft({
                          ...editDraft,
                          approvalStatus: e.target.value as EditUserDraft['approvalStatus'],
                        })
                      }
                      className="w-full px-2.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-bold disabled:opacity-50"
                    >
                      <option value="approved">Approved</option>
                      <option value="pending">Pending</option>
                      <option value="rejected">Rejected</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">KYC Verification</label>
                    <select
                      value={editDraft.kycStatus}
                      onChange={(e) =>
                        setEditDraft({
                          ...editDraft,
                          kycStatus: e.target.value as EditUserDraft['kycStatus'],
                        })
                      }
                      className="w-full px-2.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-bold"
                    >
                      <option value="verified">Verified</option>
                      <option value="pending">Pending</option>
                      <option value="unverified">Unverified</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Rank Tier</label>
                    <select
                      value={editDraft.tier}
                      onChange={(e) =>
                        setEditDraft({
                          ...editDraft,
                          tier: e.target.value as EditUserDraft['tier'],
                        })
                      }
                      className="w-full px-2.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-bold"
                    >
                      <option value="Bronze">Bronze</option>
                      <option value="Silver">Silver</option>
                      <option value="Gold">Gold</option>
                      <option value="Platinum">Platinum</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Coins Balance</label>
                    <input
                      type="number"
                      min={0}
                      value={editDraft.coinsBalance}
                      onChange={(e) =>
                        setEditDraft({ ...editDraft, coinsBalance: Number(e.target.value) || 0 })
                      }
                      className="w-full px-2.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Charm Points</label>
                    <input
                      type="number"
                      min={0}
                      value={editDraft.charmPoints}
                      onChange={(e) =>
                        setEditDraft({ ...editDraft, charmPoints: Number(e.target.value) || 0 })
                      }
                      className="w-full px-2.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">
                      XP (LVL {computePlayerLevel(editDraft.xp)} · {computePlayerTier(computePlayerLevel(editDraft.xp))})
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={editDraft.xp}
                      onChange={(e) => setEditDraft({ ...editDraft, xp: Number(e.target.value) || 0 })}
                      className="w-full px-2.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Activeness (0–100)</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={editDraft.activeness}
                      onChange={(e) =>
                        setEditDraft({ ...editDraft, activeness: Number(e.target.value) || 0 })
                      }
                      className="w-full px-2.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Win Streak</label>
                    <input
                      type="number"
                      min={0}
                      value={editDraft.winStreak}
                      onChange={(e) =>
                        setEditDraft({ ...editDraft, winStreak: Number(e.target.value) || 0 })
                      }
                      className="w-full px-2.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Games Played</label>
                    <input
                      type="number"
                      min={0}
                      value={editDraft.gamesPlayed}
                      onChange={(e) =>
                        setEditDraft({ ...editDraft, gamesPlayed: Number(e.target.value) || 0 })
                      }
                      className="w-full px-2.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Games Won</label>
                    <input
                      type="number"
                      min={0}
                      value={editDraft.gamesWon}
                      onChange={(e) =>
                        setEditDraft({ ...editDraft, gamesWon: Number(e.target.value) || 0 })
                      }
                      className="w-full px-2.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Game IDs & Payout UPI */}
              <div>
                <label className="block font-semibold mb-1">Free Fire UID</label>
                <input
                  type="text"
                  value={editDraft.freeFireUid}
                  onChange={(e) => setEditDraft({ ...editDraft, freeFireUid: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">BGMI / PUBG ID</label>
                <input
                  type="text"
                  value={editDraft.pubgBgmiId}
                  onChange={(e) => setEditDraft({ ...editDraft, pubgBgmiId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">WePlay ID</label>
                <input
                  type="text"
                  value={editDraft.wePlayId}
                  onChange={(e) => setEditDraft({ ...editDraft, wePlayId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Payout UPI ID</label>
                <input
                  type="text"
                  value={editDraft.payoutUpiId}
                  onChange={(e) => setEditDraft({ ...editDraft, payoutUpiId: e.target.value })}
                  placeholder="name@upi"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono"
                />
              </div>

              {/* Public / Private Profile Privacy Controls */}
              <div className="sm:col-span-2 p-3.5 rounded-2xl border border-sky-500/30 bg-sky-50/50 dark:bg-sky-950/20 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-extrabold text-xs text-sky-800 dark:text-sky-300 flex items-center gap-1.5">
                    <Eye className="w-4 h-4" />
                    <span>Profile Privacy Controls (Public / Private)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setEditDraft({
                          ...editDraft,
                          privacyPrefs: {
                            showCity: true,
                            showBio: true,
                            showRoomId: true,
                            showGamingStats: true,
                          },
                        })
                      }
                      className="px-2 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-bold"
                    >
                      All Public
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setEditDraft({
                          ...editDraft,
                          privacyPrefs: {
                            showCity: false,
                            showBio: false,
                            showRoomId: false,
                            showGamingStats: false,
                          },
                        })
                      }
                      className="px-2 py-1 rounded-lg bg-slate-700 text-white text-[10px] font-bold"
                    >
                      All Private
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      { key: 'showCity', label: 'City' },
                      { key: 'showBio', label: 'Bio' },
                      { key: 'showRoomId', label: 'Room ID' },
                      { key: 'showGamingStats', label: 'Gaming Stats' },
                    ] as const
                  ).map((item) => {
                    const isPub = editDraft.privacyPrefs[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() =>
                          setEditDraft({
                            ...editDraft,
                            privacyPrefs: {
                              ...editDraft.privacyPrefs,
                              [item.key]: !isPub,
                            },
                          })
                        }
                        className={`p-2 rounded-xl border text-left transition-colors ${
                          isPub
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-400 text-emerald-800 dark:text-emerald-200'
                            : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        <div className="font-bold text-[11px]">{item.label}</div>
                        <div className="text-[10px] font-extrabold mt-0.5 inline-flex items-center gap-1">
                          {isPub ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                          <span>{isPub ? 'PUBLIC' : 'PRIVATE'}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block font-semibold mb-1 flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Reset Password (leave blank to keep unchanged)</span>
                </label>
                <input
                  type="password"
                  minLength={6}
                  value={editDraft.newPassword}
                  onChange={(e) => setEditDraft({ ...editDraft, newPassword: e.target.value })}
                  placeholder="Optional new password (min 6 chars — forces re-login)"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>

              {isMasterOwner && editingUser.uid !== 'admin_rainaksh' && (
                <div className="sm:col-span-2 p-3.5 rounded-2xl border border-amber-400/40 bg-amber-50/70 dark:bg-amber-950/25 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-extrabold text-xs text-amber-800 dark:text-amber-300">
                      <ShieldCheck className="w-4 h-4 shrink-0" />
                      <span>Control Button &amp; Per-User Security Key (Owner Only)</span>
                    </div>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                        editDraft.canAccessControl
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {editDraft.canAccessControl ? 'CONTROL VISIBLE' : 'HIDDEN'}
                    </span>
                  </div>

                  <label className="flex items-start gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={editDraft.canAccessControl}
                      onChange={(e) =>
                        setEditDraft({ ...editDraft, canAccessControl: e.target.checked })
                      }
                      className="mt-0.5 w-4 h-4 rounded accent-emerald-600"
                    />
                    <span className="text-[11px] leading-snug text-slate-700 dark:text-slate-200">
                      <strong className="block">Show Control Button to this user</strong>
                      <span>
                        Turn off anytime to hide the Control button and immediately revoke active Control Panel sessions.
                      </span>
                    </span>
                  </label>

                  <div>
                    <label className="block text-[11px] font-bold mb-1 text-slate-700 dark:text-slate-200">
                      Set Individual Control Password{' '}
                      <span className="font-normal text-slate-500 dark:text-slate-400">
                        ({editingUser.hasControlPassword ? 'Active key saved on server — enter new to replace' : 'Not set yet'})
                      </span>
                    </label>
                    <input
                      type="password"
                      autoComplete="new-password"
                      minLength={4}
                      disabled={editDraft.clearControlPassword}
                      value={editDraft.controlPassword}
                      onChange={(e) =>
                        setEditDraft({ ...editDraft, controlPassword: e.target.value })
                      }
                      placeholder="New Control Password (min 4 chars, never shown after save)"
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-amber-300/60 dark:border-amber-500/40 disabled:opacity-50"
                    />
                  </div>

                  {editingUser.hasControlPassword && (
                    <label className="flex items-center gap-2 cursor-pointer select-none text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                      <input
                        type="checkbox"
                        checked={editDraft.clearControlPassword}
                        onChange={(e) =>
                          setEditDraft({
                            ...editDraft,
                            clearControlPassword: e.target.checked,
                            controlPassword: e.target.checked ? '' : editDraft.controlPassword,
                          })
                        }
                        className="w-4 h-4 rounded accent-rose-600"
                      />
                      <span>Remove Control Password &amp; revoke Control access</span>
                    </label>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                Changes sync live to this player&apos;s profile instantly.
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingUser(null);
                    setEditDraft(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingUser}
                  className="iois-btn bg-emerald-600 hover:bg-emerald-500 text-white"
                >
                  {savingUser ? 'Syncing...' : 'Save & Sync Live'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Centered Full Profile Inspector Popup */}
      {inspectUser && renderInPortal((() => {
        const rank = joinRankMap.get(inspectUser.uid) || 1;
        const vip = getMembershipBadge(inspectUser.membershipTier);
        const priv = inspectUser.privacyPrefs;
        return (
          <div className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto overscroll-contain">
            <div className="iois-card w-full max-w-2xl max-h-[90dvh] overflow-y-auto p-5 sm:p-6 space-y-4 my-auto">
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={resolvePlayerAvatar(inspectUser.avatarUrl)}
                    alt={inspectUser.name}
                    referrerPolicy="no-referrer"
                    decoding="sync"
                    onError={(e) => {
                      e.currentTarget.src = RGN_LOGO_URL;
                    }}
                    className={`w-14 h-14 rounded-2xl object-cover object-center bg-slate-950 border-2 shrink-0 ${
                      inspectUser.membershipTier === 'PREMIUM'
                        ? 'border-amber-400'
                        : inspectUser.membershipTier === 'VIP'
                        ? 'border-violet-500'
                        : 'border-slate-300 dark:border-slate-700'
                    }`}
                  />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="text-lg font-extrabold text-slate-900 dark:text-white truncate">
                        {inspectUser.name}
                      </h3>
                      <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md inline-flex items-center gap-1 ${vip.cls}`}>
                        {inspectUser.membershipTier && inspectUser.membershipTier !== 'FREE' && <Crown className="w-3 h-3" />}
                        <span>{vip.label}</span>
                      </span>
                      <span className="text-[10px] font-mono font-extrabold px-2 py-0.5 rounded-md bg-slate-900 text-amber-300">
                        JOIN #{String(rank).padStart(2, '0')}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Joined {formatJoinDate(inspectUser.joinedDate)} · Status:{' '}
                      <strong className="uppercase">{inspectUser.approvalStatus}</strong> · KYC:{' '}
                      <strong className="uppercase">{inspectUser.kycStatus}</strong>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectUser(null)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                  <div className="text-[10px] font-bold text-slate-500">LEVEL / TIER</div>
                  <div className="text-base font-extrabold text-emerald-600 dark:text-emerald-400 font-mono">
                    LVL {computePlayerLevel(inspectUser.xp || 0)}
                  </div>
                  <div className="text-[10px] text-slate-500">{inspectUser.tier}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                  <div className="text-[10px] font-bold text-slate-500">CHARM</div>
                  <div className="text-base font-extrabold text-pink-600 dark:text-pink-400 font-mono">
                    {inspectUser.charmPoints || 0}
                  </div>
                  <div className="text-[10px] text-slate-500">XP: {inspectUser.xp || 0}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                  <div className="text-[10px] font-bold text-slate-500">GOLD COINS</div>
                  <div className="text-base font-extrabold text-amber-600 dark:text-amber-400 font-mono">
                    {inspectUser.coinsBalance}
                  </div>
                  <div className="text-[10px] text-slate-500">Active: {inspectUser.activeness ?? 0}%</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                  <div className="text-[10px] font-bold text-slate-500">GAMES W / P</div>
                  <div className="text-base font-extrabold text-slate-900 dark:text-white font-mono">
                    {inspectUser.gamesWon}/{inspectUser.gamesPlayed}
                  </div>
                  <div className="text-[10px] text-slate-500">Streak: {inspectUser.winStreak || 0}</div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                {[
                  { label: 'Unique Player ID', value: inspectUser.shortUserId },
                  { label: 'Username', value: inspectUser.username ? `@${inspectUser.username}` : 'Not set' },
                  { label: 'Fixed Room ID', value: inspectUser.fixedRoomId },
                  { label: 'Fixed Gaming ID', value: inspectUser.fixedGamingId },
                  { label: 'Email', value: inspectUser.email },
                  { label: 'Sponsor / Referred By', value: inspectUser.referredBy || 'Direct Join' },
                  { label: 'Free Fire UID', value: inspectUser.freeFireUid || '—' },
                  { label: 'BGMI / PUBG ID', value: inspectUser.pubgBgmiId || '—' },
                  { label: 'WePlay ID', value: inspectUser.wePlayId || '—' },
                  { label: 'Payout UPI ID', value: inspectUser.payoutUpiId || '—' },
                  { label: 'City', value: inspectUser.city || '—' },
                  { label: 'Title / Badge', value: [inspectUser.equippedTitle, inspectUser.equippedBadge].filter(Boolean).join(' · ') || '—' },
                ].map((f) => (
                  <div key={f.label} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/70">
                    <div className="text-[10px] font-bold text-slate-400 uppercase">{f.label}</div>
                    <div className="font-mono font-bold text-slate-800 dark:text-slate-100 break-all mt-0.5">{f.value}</div>
                  </div>
                ))}
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-xs">
                <div className="text-[10px] font-bold text-slate-400 uppercase mb-1">Bio</div>
                <div className="text-slate-700 dark:text-slate-200">{inspectUser.bio || 'No bio set.'}</div>
              </div>

              <div className="p-3 rounded-xl border border-sky-500/30 bg-sky-50/40 dark:bg-sky-950/20 space-y-2">
                <div className="text-[11px] font-extrabold text-sky-800 dark:text-sky-300">
                  Public / Private Visibility Settings
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                  {[
                    { label: 'City', on: Boolean(priv?.showCity) },
                    { label: 'Bio', on: Boolean(priv?.showBio) },
                    { label: 'Room ID', on: Boolean(priv?.showRoomId) },
                    { label: 'Gaming Stats', on: Boolean(priv?.showGamingStats) },
                  ].map((p) => (
                    <div
                      key={p.label}
                      className={`px-2.5 py-1.5 rounded-lg font-bold flex items-center justify-between ${
                        p.on
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300'
                          : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                      }`}
                    >
                      <span>{p.label}</span>
                      <span>{p.on ? 'PUB' : 'PRV'}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setInspectUser(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = inspectUser;
                    setInspectUser(null);
                    openEditModal(target);
                  }}
                  className="iois-btn bg-emerald-600 hover:bg-emerald-500 text-white"
                >
                  <Edit3 className="w-4 h-4" />
                  <span>Edit All / VIP / Privacy</span>
                </button>
              </div>
            </div>
          </div>
        );
      })())}

      {/* Direct Centered Summary Popup Modals */}
      {summaryPopup && renderInPortal(
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setSummaryPopup(null);
          }}
          className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto overscroll-contain"
        >
          <div className="iois-card w-full max-w-3xl max-h-[88dvh] overflow-y-auto p-5 sm:p-6 space-y-4 my-auto">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                  {summaryPopup === 'players' && `All Registered Players (${serverUsers.length}) · By Joining Date`}
                  {summaryPopup === 'kyc' && `Approved & KYC Verification (${approvedCount} / ${verifiedKycCount})`}
                  {summaryPopup === 'coin_requests' && `Coin Buy Requests (${paymentSummary.pendingVerification} pending)`}
                  {summaryPopup === 'slider' && `7-Photo Home Slider (${sliderPhotos.length} / 7)`}
                  {summaryPopup === 'activity' && `Live Gaming Activity Logs (${activityLogs.length})`}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {summaryPopup === 'players' && 'Click Full Profile or Edit to update VIP, Level, Charm, Coins, or Public/Private status live.'}
                  {summaryPopup === 'kyc' && 'Review approved, pending, and KYC verified players in one click.'}
                  {summaryPopup === 'coin_requests' && 'Approve verified UPI requests to auto-credit coins instantly, or reject invalid UTRs.'}
                  {summaryPopup === 'slider' && 'Quick preview of active Home Slider highlights.'}
                  {summaryPopup === 'activity' && 'Most recent live server events.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSummaryPopup(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {summaryPopup === 'players' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setUserSortOrder((prev) => (prev === 'oldest' ? 'newest' : 'oldest'))}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 inline-flex items-center gap-1.5"
                  >
                    <ArrowUpDown className="w-3.5 h-3.5 text-emerald-500" />
                    <span>{userSortOrder === 'oldest' ? 'Sorted: Join #1 → Latest' : 'Sorted: Latest → Join #1'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSummaryPopup(null);
                      openAdminTab('users');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-emerald-600 text-white text-xs font-bold"
                  >
                    Open Full Players Tab →
                  </button>
                </div>
                <div className="space-y-2">
                  {[...serverUsers]
                    .sort((a, b) => {
                      const ta = new Date(a.joinedDate || 0).getTime() || 0;
                      const tb = new Date(b.joinedDate || 0).getTime() || 0;
                      return userSortOrder === 'oldest' ? ta - tb : tb - ta;
                    })
                    .map((rec) => {
                      const rank = joinRankMap.get(rec.uid) || 1;
                      const vip = getMembershipBadge(rec.membershipTier);
                      const priv = getPrivacyBadge(rec);
                      return (
                        <div
                          key={rec.uid}
                          className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 flex flex-wrap items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[10px] font-mono font-extrabold px-1.5 py-0.5 rounded bg-slate-900 text-amber-300">
                                #{String(rank).padStart(2, '0')}
                              </span>
                              <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                                {rec.name}
                              </span>
                              <span className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded ${vip.cls}`}>
                                {vip.label}
                              </span>
                              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${priv.cls}`}>
                                {priv.label}
                              </span>
                            </div>
                            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                              {rec.shortUserId} · Joined {formatJoinDate(rec.joinedDate)} · LVL {computePlayerLevel(rec.xp || 0)} · {rec.charmPoints || 0} Charm · {rec.coinsBalance} Coins
                            </div>
                          </div>
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => setInspectUser(rec)}
                              className="px-2.5 py-1.5 rounded-lg bg-sky-600 text-white text-[11px] font-bold"
                            >
                              Profile
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(rec)}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold"
                            >
                              Edit
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}

            {summaryPopup === 'kyc' && (
              <div className="space-y-2.5">
                {sortedByJoinDate.map((rec) => (
                  <div
                    key={rec.uid}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-bold text-sm text-slate-900 dark:text-white">
                        {rec.name} <span className="font-mono text-xs text-slate-500">({rec.shortUserId})</span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Approval: <strong className="uppercase">{rec.approvalStatus}</strong> · KYC:{' '}
                        <strong className="uppercase">{rec.kycStatus}</strong> · Joined {formatJoinDate(rec.joinedDate)}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {rec.approvalStatus !== 'approved' && (
                        <button
                          type="button"
                          disabled={moderatingUid === rec.uid}
                          onClick={() => void handleModeratePlayer(rec, 'approved')}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold disabled:opacity-40"
                        >
                          Approve Account
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditModal(rec)}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-700 text-white text-[11px] font-bold"
                      >
                        Edit KYC
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {summaryPopup === 'coin_requests' && (
              <div className="space-y-3">
                {transferResult && (
                  <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300 font-semibold">
                    {transferResult}
                  </div>
                )}
                {transferError && (
                  <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-semibold">
                    {transferError}
                  </div>
                )}
                {sortedPopupOrders.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-400">
                    No coin buy requests yet. When any player submits a UPI order, it appears here live!
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {sortedPopupOrders.map((order) => (
                      <div
                        key={order.orderId}
                        className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          order.status === 'utr_submitted'
                            ? 'border-amber-400 bg-amber-50/50 dark:bg-amber-950/25'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40'
                        }`}
                      >
                        <div className="space-y-1 text-xs">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono font-extrabold text-slate-900 dark:text-white">
                              {order.orderId}
                            </span>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                                order.status === 'approved'
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300'
                                  : order.status === 'rejected'
                                  ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300'
                                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300'
                              }`}
                            >
                              {order.status.replace('_', ' ')}
                            </span>
                          </div>
                          <div className="font-semibold text-slate-800 dark:text-slate-100">
                            {order.playerName} ({order.shortUserId}) · ₹{order.amountInr} · {order.planTitle}
                          </div>
                          <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                            UTR: {order.utrNumber || 'Not submitted yet'} · {formatJoinDate(order.createdAt)}
                          </div>
                        </div>
                        {(order.status === 'utr_submitted' || order.status === 'pending_payment') && (
                          <div className="flex gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={verifyingOrderId === order.orderId}
                              onClick={() => void handleVerifyPaymentOrder(order, 'approved')}
                              className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold disabled:opacity-40"
                            >
                              {verifyingOrderId === order.orderId ? 'Crediting...' : 'Approve & Credit'}
                            </button>
                            <button
                              type="button"
                              disabled={verifyingOrderId === order.orderId}
                              onClick={() => {
                                setRejectOrderTarget(order);
                                setRejectOrderReason('');
                              }}
                              className="px-3 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold disabled:opacity-40"
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSummaryPopup(null);
                      openAdminTab('payments_desk');
                    }}
                    className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-emerald-600 text-white text-xs font-bold"
                  >
                    Open Full Payments &amp; Direct Coin Transfer Desk →
                  </button>
                </div>
              </div>
            )}

            {summaryPopup === 'slider' && (
              <div className="space-y-4">
                {sliderPhotos.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-400">
                    No slider photos uploaded yet.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {sliderPhotos.map((photo, idx) => (
                      <div key={photo.id} className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-900">
                        <img
                          src={resolveAssetUrl(photo.imageUrl)}
                          alt={photo.title}
                          referrerPolicy="no-referrer"
                          decoding="sync"
                          onError={(e) => {
                            e.currentTarget.src = RGN_LOGO_URL;
                          }}
                          className="w-full h-36 object-cover object-center"
                        />
                        <div className="p-2.5 text-xs font-bold text-white flex items-center justify-between">
                          <span className="truncate">#{idx + 1} · {photo.title || 'Slide'}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex flex-wrap justify-end gap-2">
                  {onPreviewSlider && sliderPhotos.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSummaryPopup(null);
                        onPreviewSlider();
                      }}
                      className="px-3.5 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold"
                    >
                      Preview Live Popup
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setSummaryPopup(null);
                      openAdminTab('slider_gaming');
                    }}
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                  >
                    Open Slider Manager →
                  </button>
                </div>
              </div>
            )}

            {summaryPopup === 'activity' && (
              <div className="space-y-2.5">
                {activityLogs.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-400">No activity logs recorded yet.</div>
                ) : (
                  activityLogs.slice(0, 40).map((log) => (
                    <div
                      key={log.id}
                      className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span className="font-bold text-slate-900 dark:text-white">
                          {log.userName} ({log.shortUserId}) · {log.action}
                        </span>
                        <span className="text-[10px] font-mono text-slate-400">
                          {formatJoinDate(log.timestamp)}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {log.details}
                      </div>
                    </div>
                  ))
                )}
                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSummaryPopup(null);
                      openAdminTab('activity');
                    }}
                    className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-emerald-600 text-white text-xs font-bold"
                  >
                    Open Full Activity Logs →
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Reject Payment Order Modal */}
      {rejectOrderTarget && renderInPortal(
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto overscroll-contain">
          <div className="iois-card w-full max-w-md p-5 space-y-4 my-auto">
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              Reject UPI Payment · {rejectOrderTarget.orderId}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {rejectOrderTarget.playerName} ({rejectOrderTarget.shortUserId}) · ₹{rejectOrderTarget.amountInr} · UTR{' '}
              {rejectOrderTarget.utrNumber || 'none'}
            </p>
            <textarea
              rows={3}
              value={rejectOrderReason}
              onChange={(e) => setRejectOrderReason(e.target.value)}
              placeholder="Reason shown to player..."
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectOrderTarget(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() =>
                  void handleVerifyPaymentOrder(
                    rejectOrderTarget,
                    'rejected',
                    rejectOrderReason.trim() || 'UTR verification failed.'
                  )
                }
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
              >
                Confirm Payment Rejection
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Player Modal */}
      {rejectTarget && renderInPortal(
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto overscroll-contain">
          <div className="iois-card w-full max-w-md p-5 space-y-4 my-auto">
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              Reject {rejectTarget.name} ({rejectTarget.shortUserId})
            </h3>
            <textarea
              rows={3}
              value={rejectReasonInput}
              onChange={(e) => setRejectReasonInput(e.target.value)}
              placeholder="Reason shown to player on login..."
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() =>
                  void handleModeratePlayer(
                    rejectTarget,
                    'rejected',
                    rejectReasonInput.trim() || 'Profile details need review.'
                  )
                }
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create New Player Modal */}
      {showCreateModal && renderInPortal(
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto overscroll-contain">
          <form
            onSubmit={handleCreatePlayer}
            className="iois-card w-full max-w-lg max-h-[90dvh] overflow-y-auto p-5 sm:p-6 space-y-4 my-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                Create New Verified Gaming Player
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={createDraft.name}
                  onChange={(e) => setCreateDraft({ ...createDraft, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Username (@handle)</label>
                <input
                  type="text"
                  required
                  value={createDraft.username}
                  onChange={(e) => setCreateDraft({ ...createDraft, username: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={createDraft.email}
                  onChange={(e) => setCreateDraft({ ...createDraft, email: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={createDraft.password}
                  onChange={(e) => setCreateDraft({ ...createDraft, password: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Free Fire UID</label>
                <input
                  type="text"
                  value={createDraft.freeFireUid}
                  onChange={(e) => setCreateDraft({ ...createDraft, freeFireUid: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">BGMI / PUBG ID</label>
                <input
                  type="text"
                  value={createDraft.pubgBgmiId}
                  onChange={(e) => setCreateDraft({ ...createDraft, pubgBgmiId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingUser}
                className="iois-btn bg-emerald-600 hover:bg-emerald-500 text-white"
              >
                {creatingUser ? 'Creating...' : 'Create Account'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
