import React, { useEffect, useState } from 'react';
import {
  Activity,
  Ban,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Coins,
  Copy,
  Crown,
  Download,
  Edit3,
  ExternalLink,
  FileSpreadsheet,
  Globe,
  History,
  KeyRound,
  Lock,
  QrCode,
  Receipt,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  UploadCloud,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  PaymentOrderStatus,
  ServerUserRecord,
  SiteConfig,
  SupportedLanguage,
  UpiPaymentOrder,
  UserActivityLog,
  UserDetailsSheetRow,
} from '../types';
import { translations } from '../utils/i18n';
import { computePlayerLevel, computePlayerTier, StorageService } from '../services/storage';
import { LiveApi, realtimeHub } from '../lib/realtimeClient';
import { getWorkspaceAccessToken, signInWithWorkspace } from '../lib/workspaceAuth';
import { FirestoreService } from '../services/firestoreService';
import { soundEngine } from '../utils/sound';

interface AdminPanelProps {
  language: SupportedLanguage;
  onResetData: () => void;
  isAdminAuthorized: boolean;
  adminToken: string | null;
  siteConfig: SiteConfig;
  onSiteConfigUpdated: (next: SiteConfig) => void;
  onOpenAdminLogin: () => void;
  onInspectUserVault?: (uid: string, name?: string) => void;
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
  tier: 'Bronze' | 'Silver' | 'Gold' | 'Platinum';
  kycStatus: 'unverified' | 'pending' | 'verified';
  role: 'user' | 'admin';
  coinsBalance: number;
  xp: number;
  charmPoints: number;
  newPassword: string;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  language,
  onResetData,
  isAdminAuthorized,
  adminToken,
  siteConfig,
  onSiteConfigUpdated,
  onOpenAdminLogin,
  onInspectUserVault,
}) => {
  const t = translations[language];
  const [activeTab, setActiveTab] = useState<
    'user_sheet' | 'upi_payments' | 'users' | 'site_controls' | 'activity'
  >('user_sheet');

  // Server-backed admin telemetry
  const [serverUsers, setServerUsers] = useState<ServerUserRecord[]>([]);
  const [activityLogs, setActivityLogs] = useState<UserActivityLog[]>([]);
  const [moduleUsage, setModuleUsage] = useState<Record<string, number>>({});
  const [loadingDash, setLoadingDash] = useState(false);

  // Site Config local draft
  const [configDraft, setConfigDraft] = useState<SiteConfig>(siteConfig);
  const [savingConfig, setSavingConfig] = useState(false);
  const [configSavedMsg, setConfigSavedMsg] = useState<string | null>(null);

  // User search & full profile/password modal editor (Zero Deletion!)
  const [userSearch, setUserSearch] = useState('');
  const [userNotice, setUserNotice] = useState<string | null>(null);
  const [userError, setUserError] = useState<string | null>(null);
  const [editingUser, setEditingUser] = useState<ServerUserRecord | null>(null);
  const [editDraft, setEditDraft] = useState<EditUserDraft | null>(null);
  const [savingUser, setSavingUser] = useState(false);

  // Admin Create New Player modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creatingUser, setCreatingUser] = useState(false);
  const [createDraft, setCreateDraft] = useState({
    name: '',
    username: '',
    email: '',
    password: '',
    city: 'New Delhi, India',
    bio: 'ioisplay Verified Player',
    freeFireUid: '',
    pubgBgmiId: '',
    wePlayId: '',
    coinsBalance: 1500,
    xp: 0,
    charmPoints: 0,
  });

  // User Details Sheet + Approve/Reject Moderation + Google Sheets Sync
  const [sheetRows, setSheetRows] = useState<UserDetailsSheetRow[]>([]);
  const [sheetHeaders, setSheetHeaders] = useState<string[]>([]);
  const [sheetGeneratedAt, setSheetGeneratedAt] = useState<string | null>(null);
  const [sheetFilter, setSheetFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [rejectTarget, setRejectTarget] = useState<{ uid: string; name: string } | null>(null);
  const [rejectReasonInput, setRejectReasonInput] = useState('');
  const [moderatingUid, setModeratingUid] = useState<string | null>(null);
  const [syncingGoogleSheet, setSyncingGoogleSheet] = useState(false);
  const [syncedSheetUrl, setSyncedSheetUrl] = useState<string | null>(null);
  const [syncedSpreadsheetId, setSyncedSpreadsheetId] = useState<string | null>(null);
  const [showImportDrawer, setShowImportDrawer] = useState(false);
  const [importJsonText, setImportJsonText] = useState('');
  const [importingRows, setImportingRows] = useState(false);
  const [showBridgeDrawer, setShowBridgeDrawer] = useState(false);
  const [bridgeName, setBridgeName] = useState('');
  const [bridgeEmail, setBridgeEmail] = useState('');
  const [bridgeUsername, setBridgeUsername] = useState('');
  const [bridgeFfUid, setBridgeFfUid] = useState('');
  const [bridgeBgmiId, setBridgeBgmiId] = useState('');
  const [bridgeTesting, setBridgeTesting] = useState(false);
  const [copiedBridge, setCopiedBridge] = useState(false);
  const [bridgeSnippetMode, setBridgeSnippetMode] = useState<'html' | 'js'>('html');
  const [bridgeHealth, setBridgeHealth] = useState<{
    ok: boolean;
    corsOriginAllowed: boolean;
    registeredPlayersCount: number;
    latencyMs: number;
    checkedAt: string;
  } | null>(null);
  const [checkingBridgeHealth, setCheckingBridgeHealth] = useState(false);

  // Activity filter
  const [activitySearch, setActivitySearch] = useState('');
  const [activityModuleFilter, setActivityModuleFilter] = useState('all');

  // Official UPI Payments Verification Console (8877490845@spicepay · Vikas Kumar)
  const [paymentOrders, setPaymentOrders] = useState<UpiPaymentOrder[]>([]);
  const [paymentSummary, setPaymentSummary] = useState<{
    totalOrders: number;
    pendingVerification: number;
    approvedCount: number;
    rejectedCount: number;
    totalApprovedInr: number;
  }>({
    totalOrders: 0,
    pendingVerification: 0,
    approvedCount: 0,
    rejectedCount: 0,
    totalApprovedInr: 0,
  });
  const [paymentFilter, setPaymentFilter] = useState<'all' | PaymentOrderStatus>('all');
  const [paymentSearch, setPaymentSearch] = useState('');
  const [verifyingOrderId, setVerifyingOrderId] = useState<string | null>(null);
  const [rejectOrderTarget, setRejectOrderTarget] = useState<UpiPaymentOrder | null>(null);
  const [rejectOrderReason, setRejectOrderReason] = useState('');
  const [paymentNotice, setPaymentNotice] = useState<string | null>(null);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  useEffect(() => {
    setConfigDraft(siteConfig);
  }, [siteConfig]);

  const loadAdminDashboard = async () => {
    if (!adminToken) return;
    setLoadingDash(true);
    try {
      const [data, sheetRes, payRes] = await Promise.all([
        LiveApi.getAdminDashboard(adminToken),
        LiveApi.getUserDetailsSheet(adminToken),
        LiveApi.getAdminPaymentOrders(adminToken).catch(() => null),
      ]);
      setServerUsers(data.users);
      setActivityLogs(data.activityLogs);
      setModuleUsage(data.moduleUsage);
      onSiteConfigUpdated(data.siteConfig);
      if (data.adminSheetLink) {
        setSyncedSpreadsheetId(data.adminSheetLink.spreadsheetId);
        setSyncedSheetUrl(data.adminSheetLink.spreadsheetUrl);
      }
      setSheetHeaders(sheetRes.headers);
      setSheetRows(sheetRes.rows);
      setSheetGeneratedAt(sheetRes.generatedAt);
      if (payRes?.orders) {
        setPaymentOrders(payRes.orders);
        setPaymentSummary(payRes.summary);
      }
    } catch {
      // Ignore if only Firebase Admin email is active without server token
    } finally {
      setLoadingDash(false);
    }
  };

  useEffect(() => {
    if (isAdminAuthorized && adminToken) {
      void loadAdminDashboard();
    }
  }, [isAdminAuthorized, adminToken]);

  useEffect(() => {
    if (!isAdminAuthorized || !adminToken) return;
    const unsub = realtimeHub.subscribe((msg) => {
      if (msg.type === 'payments:update') {
        void LiveApi.getAdminPaymentOrders(adminToken)
          .then((res) => {
            if (res.orders) {
              setPaymentOrders(res.orders);
              setPaymentSummary(res.summary);
            }
          })
          .catch(() => {});
      }
    });
    return () => unsub();
  }, [isAdminAuthorized, adminToken]);

  if (!isAdminAuthorized) {
    return (
      <div className="iois-card p-8 sm:p-12 text-center space-y-4 max-w-lg mx-auto">
        <div className="w-12 h-12 rounded-2xl bg-slate-900 text-emerald-400 flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Protected Admin Control Panel</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          This area requires verified Admin authentication. Passcodes are verified strictly on the server and never exposed to players.
        </p>
        <button
          onClick={onOpenAdminLogin}
          className="iois-btn bg-slate-900 dark:bg-emerald-600 hover:bg-emerald-600 text-white mx-auto"
        >
          Authenticate as Admin
        </button>
      </div>
    );
  }

  const handleSaveSiteConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) {
      onSiteConfigUpdated(configDraft);
      setConfigSavedMsg('Gaming site controls updated in active session.');
      return;
    }
    setSavingConfig(true);
    setConfigSavedMsg(null);
    try {
      const res = await LiveApi.updateSiteConfig(adminToken, configDraft);
      onSiteConfigUpdated(res.siteConfig);
      soundEngine.playChime();
      setConfigSavedMsg('Live gaming controls saved & broadcast to all connected players!');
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
      tier: rec.tier,
      kycStatus: rec.kycStatus,
      role: rec.role,
      coinsBalance: rec.coinsBalance,
      xp: rec.xp,
      charmPoints: rec.charmPoints,
      newPassword: '',
    });
  };

  const handleSaveUserEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || !editingUser || !editDraft) return;
    setSavingUser(true);
    setUserError(null);
    setUserNotice(null);
    try {
      const nextLevel = computePlayerLevel(editDraft.xp);
      const nextTier = computePlayerTier(nextLevel);
      const payload: Parameters<typeof LiveApi.adminUpdateUser>[2] = {
        name: editDraft.name.trim(),
        username: editDraft.username.trim().toLowerCase() || undefined,
        email: editDraft.email.trim().toLowerCase(),
        city: editDraft.city.trim(),
        bio: editDraft.bio.trim(),
        avatarUrl: editDraft.avatarUrl.trim() || undefined,
        freeFireUid: editDraft.freeFireUid.trim(),
        pubgBgmiId: editDraft.pubgBgmiId.trim(),
        wePlayId: editDraft.wePlayId.trim(),
        tier: nextTier,
        kycStatus: editDraft.kycStatus,
        role: editDraft.role,
        coinsBalance: editDraft.coinsBalance,
        xp: editDraft.xp,
        charmPoints: editDraft.charmPoints,
      };
      if (editDraft.newPassword.trim().length > 0) {
        payload.newPassword = editDraft.newPassword.trim();
      }

      const res = await LiveApi.adminUpdateUser(adminToken, editingUser.uid, payload);
      setServerUsers((prev) =>
        prev.map((u) => (u.uid === editingUser.uid ? res.user : u))
      );
      await FirestoreService.adminUpdateUserAccount(editingUser.uid, {
        displayName: res.user.name,
        tier: res.user.tier,
        kycStatus: res.user.kycStatus,
        coinsBalance: res.user.coinsBalance,
      }).catch(() => {});
      setUserNotice(
        `Updated ${res.user.name} (${res.user.shortUserId})${
          payload.newPassword ? ' and set new login password!' : ' profile!'
        }`
      );
      setEditingUser(null);
      setEditDraft(null);
      soundEngine.playChime();
      void loadAdminDashboard();
    } catch (err) {
      setUserError(err instanceof Error ? err.message : 'Failed to update player.');
    } finally {
      setSavingUser(false);
    }
  };

  const handleCreatePlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setCreatingUser(true);
    setUserError(null);
    setUserNotice(null);
    try {
      const res = await LiveApi.adminCreateUser(adminToken, {
        ...createDraft,
        username: createDraft.username.trim().toLowerCase(),
        email: createDraft.email.trim().toLowerCase(),
      });
      setServerUsers((prev) => [res.user, ...prev]);
      setUserNotice(
        `Created ${res.user.name} · ID: ${res.user.shortUserId} · Room: ${res.user.fixedRoomId} · Gaming: ${res.user.fixedGamingId}`
      );
      setShowCreateModal(false);
      setCreateDraft({
        name: '',
        username: '',
        email: '',
        password: '',
        city: 'New Delhi, India',
        bio: 'ioisplay Verified Player',
        freeFireUid: '',
        pubgBgmiId: '',
        wePlayId: '',
        coinsBalance: 1500,
        xp: 0,
        charmPoints: 0,
      });
      soundEngine.playCashSound();
      void loadAdminDashboard();
    } catch (err) {
      setUserError(err instanceof Error ? err.message : 'Could not create player.');
    } finally {
      setCreatingUser(false);
    }
  };

  const handleApproveUser = async (uid: string, name: string) => {
    if (!adminToken) return;
    setModeratingUid(uid);
    setUserError(null);
    setUserNotice(null);
    try {
      await LiveApi.moderateUser(adminToken, uid, 'approved');
      soundEngine.playChime();
      setUserNotice(`Approved ${name}. Their cloud profile stays permanently active.`);
      await loadAdminDashboard();
    } catch (err) {
      setUserError(err instanceof Error ? err.message : 'Approval update failed.');
    } finally {
      setModeratingUid(null);
    }
  };

  const handleConfirmRejectUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || !rejectTarget) return;
    const reason = rejectReasonInput.trim();
    if (reason.length < 3) {
      setUserError('Please enter a clear rejection reason (at least 3 characters).');
      return;
    }
    setModeratingUid(rejectTarget.uid);
    setUserError(null);
    setUserNotice(null);
    try {
      await LiveApi.moderateUser(adminToken, rejectTarget.uid, 'rejected', reason);
      soundEngine.playClick();
      setUserNotice(
        `Rejected ${rejectTarget.name}. Data remains preserved in DB and the rejection reason popup will display every time they log in.`
      );
      setRejectTarget(null);
      setRejectReasonInput('');
      await loadAdminDashboard();
    } catch (err) {
      setUserError(err instanceof Error ? err.message : 'Rejection update failed.');
    } finally {
      setModeratingUid(null);
    }
  };

  const handleDownloadSheetCsv = () => {
    const headers =
      sheetHeaders.length > 0
        ? sheetHeaders
        : [
            'User ID',
            'Room ID',
            'Gaming ID',
            'Name',
            'Username',
            'Email',
            'Approval Status',
            'Rejection Reason',
            'KYC',
            'Tier',
            'Level',
            'Coins',
            'XP',
            'Charms',
            'Activeness',
            'Gifts Sent',
            'Gifts Received',
            'Owned Rings',
            'Owned Frames',
            'Owned Skins',
            'Free Fire UID',
            'BGMI ID',
            'WePlay ID',
            'Actions Count',
            'Joined Date',
            'Last Active',
          ];
    const escapeCell = (v: unknown) => {
      const s = String(v ?? '');
      return `"${s.replace(/"/g, '""')}"`;
    };
    const csvLines = [
      headers.map(escapeCell).join(','),
      ...sheetRows.map((r) =>
        [
          r.shortUserId,
          r.fixedRoomId,
          r.fixedGamingId,
          r.name,
          r.username,
          r.email,
          r.approvalStatus,
          r.rejectionReason,
          r.kycStatus,
          r.tier,
          r.level,
          r.coinsBalance,
          r.xp,
          r.charmPoints,
          r.activeness,
          r.giftsSent,
          r.giftsReceived,
          r.ownedRings,
          r.ownedFrames,
          r.ownedSkins,
          r.freeFireUid,
          r.pubgBgmiId,
          r.wePlayId,
          r.totalActionsCount,
          r.joinedDate,
          r.lastActiveAt,
        ]
          .map(escapeCell)
          .join(',')
      ),
    ];
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ioisplay_User_Details_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSyncToGoogleSheets = async () => {
    setSyncingGoogleSheet(true);
    setUserError(null);
    setUserNotice(null);
    try {
      let wsToken = getWorkspaceAccessToken();
      if (!wsToken) {
        const res = await signInWithWorkspace();
        wsToken = res.accessToken;
      }

      let targetSheetId = syncedSpreadsheetId;
      if (!targetSheetId) {
        const createRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${wsToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            properties: { title: 'ioisplay User Details' },
            sheets: [{ properties: { title: 'User Details' } }],
          }),
        });
        const created = await createRes.json();
        if (!createRes.ok || !created.spreadsheetId) {
          throw new Error(created?.error?.message || 'Unable to create Google Spreadsheet.');
        }
        targetSheetId = String(created.spreadsheetId);
        const sheetLink =
          created.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${targetSheetId}`;
        setSyncedSpreadsheetId(targetSheetId);
        setSyncedSheetUrl(sheetLink);
        if (adminToken) {
          void LiveApi.saveAdminSheetLink(adminToken, targetSheetId, sheetLink).catch(() => {});
        }
      }

      const headers =
        sheetHeaders.length > 0
          ? sheetHeaders
          : [
              'User ID',
              'Room ID',
              'Gaming ID',
              'Name',
              'Username',
              'Email',
              'Approval Status',
              'Rejection Reason',
              'KYC',
              'Tier',
              'Level',
              'Coins',
              'XP',
              'Charms',
              'Activeness',
              'Gifts Sent',
              'Gifts Received',
              'Owned Rings',
              'Owned Frames',
              'Owned Skins',
              'Free Fire UID',
              'BGMI ID',
              'WePlay ID',
              'Actions Count',
              'Joined Date',
              'Last Active',
            ];
      const values = [
        headers,
        ...sheetRows.map((r) => [
          r.shortUserId,
          r.fixedRoomId,
          r.fixedGamingId,
          r.name,
          r.username,
          r.email,
          r.approvalStatus,
          r.rejectionReason,
          r.kycStatus,
          r.tier,
          r.level,
          r.coinsBalance,
          r.xp,
          r.charmPoints,
          r.activeness,
          r.giftsSent,
          r.giftsReceived,
          r.ownedRings,
          r.ownedFrames,
          r.ownedSkins,
          r.freeFireUid,
          r.pubgBgmiId,
          r.wePlayId,
          r.totalActionsCount,
          r.joinedDate,
          r.lastActiveAt,
        ]),
      ];

      const updateRes = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
          targetSheetId
        )}/values/${encodeURIComponent('User Details!A1')}?valueInputOption=USER_ENTERED`,
        {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${wsToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ values }),
        }
      );
      const updateData = await updateRes.json();
      if (!updateRes.ok) {
        throw new Error(updateData?.error?.message || 'Failed updating User Details sheet values.');
      }

      soundEngine.playChime();
      setUserNotice(
        `Synced ${sheetRows.length} users into Google Sheets tab "User Details"!`
      );
    } catch (err) {
      setUserError(
        err instanceof Error ? err.message : 'Unable to sync User Details to Google Sheets.'
      );
    } finally {
      setSyncingGoogleSheet(false);
    }
  };

  const handleImportRegistrations = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || !importJsonText.trim()) return;
    setImportingRows(true);
    setUserError(null);
    setUserNotice(null);
    try {
      const parsed = JSON.parse(importJsonText.trim());
      const entries = Array.isArray(parsed) ? parsed : [parsed];
      const res = await LiveApi.importAdminRegistrations(adminToken, entries);
      setImportJsonText('');
      setShowImportDrawer(false);
      setUserNotice(
        `Imported ${res.importedCount} registration(s) (${res.skippedCount} skipped as existing/duplicate).`
      );
      soundEngine.playCashSound();
      await loadAdminDashboard();
    } catch (err) {
      setUserError(
        err instanceof Error
          ? err.message
          : 'Invalid JSON array. Provide an array of { name, email, username?, freeFireUid?, pubgBgmiId? } objects.'
      );
    } finally {
      setImportingRows(false);
    }
  };

  const handleCheckBridgeHealth = async () => {
    setCheckingBridgeHealth(true);
    setUserError(null);
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    try {
      const res = await LiveApi.getExternalBridgeHealth();
      const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
      setBridgeHealth({
        ok: Boolean(res.ok),
        corsOriginAllowed: Boolean(res.corsOriginAllowed),
        registeredPlayersCount: Number(res.registeredPlayersCount || 0),
        latencyMs: Math.max(1, Math.round(t1 - t0)),
        checkedAt: new Date().toLocaleTimeString(),
      });
      soundEngine.playChime();
    } catch (err) {
      setUserError(
        err instanceof Error ? err.message : 'Unable to reach /api/external/health.'
      );
    } finally {
      setCheckingBridgeHealth(false);
    }
  };

  const handleTestExternalBridge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bridgeName.trim() || !bridgeEmail.trim()) return;
    setBridgeTesting(true);
    setUserError(null);
    setUserNotice(null);
    try {
      const res = await LiveApi.registerExternalBridge({
        name: bridgeName.trim(),
        email: bridgeEmail.trim(),
        username: bridgeUsername.trim() || undefined,
        freeFireUid: bridgeFfUid.trim() || undefined,
        pubgBgmiId: bridgeBgmiId.trim() || undefined,
        sourceUrl: 'rainaksh.github.io/games',
      });
      setBridgeName('');
      setBridgeEmail('');
      setBridgeUsername('');
      setBridgeFfUid('');
      setBridgeBgmiId('');
      setUserNotice(
        res.existing
          ? `${res.user.name} (${res.user.shortUserId}) is already in User Details Sheet — synced & activity updated.`
          : `External registration synced! Assigned ${res.user.shortUserId} · Room ${res.user.fixedRoomId} · Pending Admin review.`
      );
      soundEngine.playCashSound();
      await loadAdminDashboard();
    } catch (err) {
      setUserError(err instanceof Error ? err.message : 'External bridge sync failed.');
    } finally {
      setBridgeTesting(false);
    }
  };

  const handleApprovePaymentOrder = async (order: UpiPaymentOrder) => {
    if (!adminToken) return;
    setVerifyingOrderId(order.orderId);
    setPaymentNotice(null);
    setPaymentError(null);
    try {
      const res = await LiveApi.verifyAdminPaymentOrder(adminToken, order.orderId, {
        decision: 'approved',
      });
      if (res.order) {
        soundEngine.playCashSound();
        setPaymentNotice(
          `Approved ${order.orderId} (₹${order.amountInr}) for ${order.playerName} — Coins & membership credited!`
        );
        await loadAdminDashboard();
      }
    } catch (err) {
      setPaymentError(err instanceof Error ? err.message : 'Failed to approve UPI payment.');
    } finally {
      setVerifyingOrderId(null);
    }
  };

  const handleConfirmRejectPaymentOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || !rejectOrderTarget) return;
    setVerifyingOrderId(rejectOrderTarget.orderId);
    setPaymentNotice(null);
    setPaymentError(null);
    try {
      const res = await LiveApi.verifyAdminPaymentOrder(adminToken, rejectOrderTarget.orderId, {
        decision: 'rejected',
        rejectionReason:
          rejectOrderReason.trim() ||
          'UTR not found in SpicePay statement. Please recheck and resubmit.',
      });
      if (res.order) {
        setPaymentNotice(
          `Marked ${rejectOrderTarget.orderId} rejected. Player can create a fresh order or submit a valid UTR.`
        );
        setRejectOrderTarget(null);
        setRejectOrderReason('');
        await loadAdminDashboard();
      }
    } catch (err) {
      setPaymentError(err instanceof Error ? err.message : 'Failed to reject UPI payment.');
    } finally {
      setVerifyingOrderId(null);
    }
  };

  const filteredPaymentOrders = paymentOrders.filter((o) => {
    if (paymentFilter !== 'all' && o.status !== paymentFilter) return false;
    const q = paymentSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      o.orderId.toLowerCase().includes(q) ||
      o.playerName.toLowerCase().includes(q) ||
      o.shortUserId.toLowerCase().includes(q) ||
      o.playerEmail.toLowerCase().includes(q) ||
      o.planTitle.toLowerCase().includes(q) ||
      (o.utrNumber || '').toLowerCase().includes(q)
    );
  });

  const handleExportData = () => {
    const json = StorageService.exportDatabase();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ioisplay_database_backup_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredSheetRows = sheetRows.filter((r) => {
    if (sheetFilter !== 'all' && r.approvalStatus !== sheetFilter) return false;
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      r.shortUserId.toLowerCase().includes(q) ||
      r.fixedRoomId.toLowerCase().includes(q) ||
      r.fixedGamingId.toLowerCase().includes(q) ||
      r.username.toLowerCase().includes(q) ||
      r.name.toLowerCase().includes(q) ||
      r.email.toLowerCase().includes(q)
    );
  });

  const filteredUsers = serverUsers.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      u.shortUserId.toLowerCase().includes(q) ||
      (u.fixedRoomId || '').toLowerCase().includes(q) ||
      (u.fixedGamingId || '').toLowerCase().includes(q) ||
      (u.username || '').toLowerCase().includes(q) ||
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q)
    );
  });

  const filteredLogs = activityLogs.filter((l) => {
    if (activityModuleFilter !== 'all' && l.module !== activityModuleFilter) return false;
    const q = activitySearch.trim().toLowerCase();
    if (!q) return true;
    return (
      l.shortUserId.toLowerCase().includes(q) ||
      (l.username || '').toLowerCase().includes(q) ||
      l.userName.toLowerCase().includes(q) ||
      l.action.toLowerCase().includes(q) ||
      l.details.toLowerCase().includes(q)
    );
  });

  const uniqueModules = Array.from(new Set(activityLogs.map((l) => l.module)));

  return (
    <div className="space-y-5 overflow-x-hidden">
      {/* Top Banner */}
      <div className="iois-hero-bar flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400 uppercase tracking-wider mb-1">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span className="truncate">Master Gaming Control Panel · Zero-Deletion Vault</span>
          </div>
          <h2 className="fluid-heading font-bold tracking-tight text-white truncate">
            {t.adminConsoleTitle}
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 mt-1 break-words">
            Manage registered players, passwords, profiles, Fixed IDs, XP events, and live activity logs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start md:self-auto shrink-0">
          {adminToken ? (
            <button
              onClick={loadAdminDashboard}
              disabled={loadingDash}
              className="iois-btn bg-emerald-600 hover:bg-emerald-500 text-white"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingDash ? 'animate-spin' : ''}`} />
              <span>Sync Live Registry</span>
            </button>
          ) : (
            <button
              onClick={onOpenAdminLogin}
              className="iois-btn bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Unlock Staff Passcode Session</span>
            </button>
          )}
          <button
            onClick={handleExportData}
            className="iois-btn bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Backup JSON</span>
          </button>
          <button
            onClick={onResetData}
            className="iois-btn bg-rose-950/60 hover:bg-rose-900/80 text-rose-300 border border-rose-800/60"
          >
            <span>Reset Local Seed</span>
          </button>
        </div>
      </div>

      {/* Staff Passcode Notice if logged in only via Firebase email */}
      {!adminToken && (
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-950 dark:text-amber-200">
          <div className="break-words">
            <strong>Server Staff Token Required for User Passwords &amp; 14-User Registry:</strong> Unlock your server Admin passcode session so player edits and password resets save securely to the server.
          </div>
          <button
            type="button"
            onClick={onOpenAdminLogin}
            className="iois-btn bg-amber-600 hover:bg-amber-500 text-white shrink-0"
          >
            Unlock Passcode Now
          </button>
        </div>
      )}

      {/* Admin Subnav */}
      <div className="iois-tab-strip-light scrollbar-none max-w-full">
        {[
          { id: 'user_sheet', label: `User Details Sheet (${sheetRows.length})`, icon: FileSpreadsheet },
          {
            id: 'upi_payments',
            label: `UPI Payments (${paymentSummary.pendingVerification} Review / ${paymentOrders.length})`,
            icon: QrCode,
          },
          { id: 'users', label: `Players & Passwords (${serverUsers.length})`, icon: Users },
          { id: 'site_controls', label: 'Platform Controls', icon: Settings },
          { id: 'activity', label: `Game & Feature Logs (${activityLogs.length})`, icon: Activity },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`iois-tab-btn ${
                activeTab === tab.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab 0: Auto-Generated "User Details" Cloud Sheet + Approve/Reject Workflow */}
      {activeTab === 'user_sheet' && (
        <div className="iois-card overflow-hidden">
          <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Auto-Generated &ldquo;User Details&rdquo; Sheet · Approve / Reject Console
                </h3>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                  Zero-Deletion · All Members Preserved
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Every newly registered member automatically appears here. Rejected users remain saved permanently and see your exact rejection reason popup on every login.
                {sheetGeneratedAt ? ` Last synced: ${new Date(sheetGeneratedAt).toLocaleTimeString()}` : ''}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadSheetCsv}
                disabled={sheetRows.length === 0}
                className="px-3 py-2 text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-800 dark:text-slate-200 rounded-xl inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download CSV</span>
              </button>

              <button
                type="button"
                onClick={() => void handleSyncToGoogleSheets()}
                disabled={syncingGoogleSheet || sheetRows.length === 0}
                className="px-3.5 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl inline-flex items-center gap-1.5"
              >
                <UploadCloud className={`w-3.5 h-3.5 ${syncingGoogleSheet ? 'animate-pulse' : ''}`} />
                <span>
                  {syncingGoogleSheet
                    ? 'Syncing to Google Sheets...'
                    : syncedSpreadsheetId
                    ? 'Update Google Sheet'
                    : 'Sync to Google Sheets'}
                </span>
              </button>

              {adminToken && (
                <>
                  <button
                    type="button"
                    onClick={() => setShowImportDrawer((prev) => !prev)}
                    className="px-3 py-2 text-xs font-semibold bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white rounded-xl inline-flex items-center gap-1.5"
                  >
                    <ClipboardList className="w-3.5 h-3.5" />
                    <span>Import Form JSON</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowBridgeDrawer((prev) => !prev)}
                    className="px-3 py-2 text-xs font-semibold bg-sky-600 hover:bg-sky-500 text-white rounded-xl inline-flex items-center gap-1.5"
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>GitHub Bridge</span>
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="px-5 py-3 bg-slate-50/70 dark:bg-slate-950/40 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
              {(['all', 'pending', 'approved', 'rejected'] as const).map((statusKey) => (
                <button
                  key={statusKey}
                  type="button"
                  onClick={() => setSheetFilter(statusKey)}
                  className={`px-3 py-1.5 rounded-lg capitalize transition-colors ${
                    sheetFilter === statusKey
                      ? 'bg-slate-900 dark:bg-emerald-600 text-white'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {statusKey} (
                  {statusKey === 'all'
                    ? sheetRows.length
                    : sheetRows.filter((r) => r.approvalStatus === statusKey).length}
                  )
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Filter User ID, @username, email..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
              />
            </div>
          </div>

          {syncedSheetUrl && (
            <div className="mx-5 mt-4 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-xs flex items-center justify-between gap-3">
              <span>
                <strong>Live Google Sheet Ready:</strong> &ldquo;ioisplay User Details&rdquo; synced with {sheetRows.length} member records.
              </span>
              <a
                href={syncedSheetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold inline-flex items-center gap-1 shrink-0"
              >
                <span>Open Sheet</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}

          {showImportDrawer && (
            <form
              onSubmit={handleImportRegistrations}
              className="mx-5 mt-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2.5 text-xs"
            >
              <div className="font-bold text-slate-900 dark:text-white">
                Import Registrations from Google Forms / External JSON
              </div>
              <p className="text-slate-500 dark:text-slate-400">
                Paste a JSON array of objects (e.g. exported from Google Workspace Forms tab) with keys{' '}
                <code>name</code>, <code>email</code>, optional <code>username</code>, <code>freeFireUid</code>, <code>pubgBgmiId</code>.
              </p>
              <textarea
                rows={3}
                value={importJsonText}
                onChange={(e) => setImportJsonText(e.target.value)}
                placeholder='[{"name":"Rohan Verma","email":"rohan@example.com","username":"rohan09"}]'
                className="w-full p-2.5 font-mono text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowImportDrawer(false)}
                  className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={importingRows || !importJsonText.trim()}
                  className="px-4 py-1.5 rounded-lg bg-emerald-600 text-white font-bold disabled:opacity-50"
                >
                  {importingRows ? 'Importing...' : 'Import Into User Details Sheet'}
                </button>
              </div>
            </form>
          )}

          {showBridgeDrawer && (() => {
            const originBase =
              typeof window !== 'undefined' ? window.location.origin : 'https://your-app-url';
            const endpointUrl = `${originBase}/api/external/register`;
            const healthUrl = `${originBase}/api/external/health`;
            const jsOnlySnippet = `<script>
async function syncRegistrationToIoisplay(formData) {
  const res = await fetch('${endpointUrl}', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: formData.name,
      email: formData.email,
      username: formData.username || '',
      password: formData.password || '',
      freeFireUid: formData.freeFireUid || '',
      pubgBgmiId: formData.pubgBgmiId || '',
      wePlayId: formData.wePlayId || '',
      city: formData.city || 'India',
      referredByCode: formData.referredByCode || '',
      sourceUrl: 'rainaksh.github.io/games'
    })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Sync failed');
  return data.user; // Contains shortUserId, fixedRoomId, fixedGamingId
}
</script>`;
            const fullHtmlSnippet = `<!-- Paste inside https://rainaksh.github.io/games/index.html -->
<form id="ioisplay-bridge-form" style="max-width:420px;display:grid;gap:10px;font-family:sans-serif">
  <input name="name" placeholder="Full Name *" required minlength="2" />
  <input name="email" type="email" placeholder="Email Address *" required />
  <input name="username" placeholder="Gamer Handle (a-z0-9, optional)" />
  <input name="password" type="password" placeholder="Login Password (6+ chars, optional)" minlength="6" />
  <input name="freeFireUid" placeholder="Free Fire UID (optional)" />
  <input name="pubgBgmiId" placeholder="BGMI / PUBG ID (optional)" />
  <button type="submit">Register &amp; Sync to IOIS PLAY</button>
  <p id="ioisplay-bridge-status"></p>
</form>
<script>
document.getElementById('ioisplay-bridge-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const statusEl = document.getElementById('ioisplay-bridge-status');
  const fd = Object.fromEntries(new FormData(e.target).entries());
  statusEl.textContent = 'Syncing to IOIS PLAY Cloud...';
  try {
    const res = await fetch('${endpointUrl}', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...fd, sourceUrl: 'rainaksh.github.io/games' })
    });
    const out = await res.json();
    if (!res.ok) throw new Error(out.error || 'Registration sync failed');
    statusEl.textContent = 'Registered! Fixed ID: ' + out.user.shortUserId + ' | Room: ' + out.user.fixedRoomId;
    e.target.reset();
  } catch (err) {
    statusEl.textContent = 'Error: ' + err.message;
  }
});
</script>`;
            const activeSnippet = bridgeSnippetMode === 'html' ? fullHtmlSnippet : jsOnlySnippet;

            return (
              <div className="mx-5 mt-4 p-4 rounded-xl bg-sky-50/80 dark:bg-slate-800/90 border border-sky-200 dark:border-slate-700 space-y-3.5 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
                      <span>GitHub Pages Registration Bridge</span>
                      <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-mono text-[10px]">
                        CORS Allowlist: https://rainaksh.github.io
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 mt-0.5">
                      Every submission from <code className="font-mono font-semibold">rainaksh.github.io/games</code> hits{' '}
                      <code className="font-mono text-sky-700 dark:text-sky-300">{endpointUrl}</code>, assigns Fixed ID / Room / Gaming ID, and enters Admin User Details Sheet live.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={checkingBridgeHealth}
                      onClick={() => void handleCheckBridgeHealth()}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${checkingBridgeHealth ? 'animate-spin' : ''}`} />
                      <span>{checkingBridgeHealth ? 'Testing...' : 'Test Bridge Health'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (navigator.clipboard?.writeText) {
                          void navigator.clipboard.writeText(activeSnippet);
                          setCopiedBridge(true);
                          setTimeout(() => setCopiedBridge(false), 2000);
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-sky-600 text-white font-bold inline-flex items-center gap-1.5"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{copiedBridge ? 'Copied!' : 'Copy Snippet'}</span>
                    </button>
                  </div>
                </div>

                {bridgeHealth && (
                  <div className="p-2.5 rounded-lg bg-emerald-950/90 border border-emerald-700 text-emerald-200 font-mono text-[11px] flex flex-wrap items-center justify-between gap-2">
                    <span>
                      LIVE BRIDGE READY · {healthUrl} · {bridgeHealth.latencyMs}ms · {bridgeHealth.registeredPlayersCount} players in ledger
                    </span>
                    <span className="text-emerald-400">Checked {bridgeHealth.checkedAt}</span>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setBridgeSnippetMode('html')}
                    className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
                      bridgeSnippetMode === 'html'
                        ? 'bg-sky-600 text-white'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    Drop-in HTML + JS Form
                  </button>
                  <button
                    type="button"
                    onClick={() => setBridgeSnippetMode('js')}
                    className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
                      bridgeSnippetMode === 'js'
                        ? 'bg-sky-600 text-white'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    JS Hook for Existing Form
                  </button>
                </div>

                <pre className="p-3 rounded-xl bg-slate-950 text-emerald-300 font-mono text-[11px] overflow-x-auto max-h-64">
                  {activeSnippet}
                </pre>

                <form
                  onSubmit={handleTestExternalBridge}
                  className="grid grid-cols-1 sm:grid-cols-6 gap-2 pt-2 border-t border-sky-200/80 dark:border-slate-700"
                >
                  <input
                    type="text"
                    required
                    value={bridgeName}
                    onChange={(e) => setBridgeName(e.target.value)}
                    placeholder="Player Name *"
                    className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-lg"
                  />
                  <input
                    type="email"
                    required
                    value={bridgeEmail}
                    onChange={(e) => setBridgeEmail(e.target.value)}
                    placeholder="player@email.com *"
                    className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-lg"
                  />
                  <input
                    type="text"
                    value={bridgeUsername}
                    onChange={(e) =>
                      setBridgeUsername(e.target.value.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20))
                    }
                    placeholder="@handle (opt)"
                    className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-lg font-mono"
                  />
                  <input
                    type="text"
                    value={bridgeFfUid}
                    onChange={(e) => setBridgeFfUid(e.target.value)}
                    placeholder="Free Fire UID"
                    className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-lg font-mono"
                  />
                  <input
                    type="text"
                    value={bridgeBgmiId}
                    onChange={(e) => setBridgeBgmiId(e.target.value)}
                    placeholder="BGMI ID"
                    className="px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-lg font-mono"
                  />
                  <button
                    type="submit"
                    disabled={bridgeTesting}
                    className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold disabled:opacity-50"
                  >
                    {bridgeTesting ? 'Syncing...' : 'Simulate GitHub Submit'}
                  </button>
                </form>
              </div>
            );
          })()}

          {userNotice && (
            <div className="mx-5 mt-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
              {userNotice}
            </div>
          )}
          {userError && (
            <div className="mx-5 mt-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              {userError}
            </div>
          )}

          <div className="overflow-x-auto mt-3">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-y border-slate-200 dark:border-slate-700 font-semibold whitespace-nowrap">
                <tr>
                  <th className="py-3 px-4">IDs (User / Room / Game)</th>
                  <th className="py-3 px-4">Member Details</th>
                  <th className="py-3 px-4">Approval Status &amp; Reason</th>
                  <th className="py-3 px-4 text-right">Coins / XP / Charms / Act</th>
                  <th className="py-3 px-4">Gifts &amp; Inventory</th>
                  <th className="py-3 px-4 text-right">Approve / Reject / Vault</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                {filteredSheetRows.map((row) => (
                  <tr key={row.uid} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-mono space-y-0.5 whitespace-nowrap">
                      <div className="font-bold text-emerald-700 dark:text-emerald-400">
                        {row.shortUserId}
                      </div>
                      <div className="text-[11px] text-sky-700 dark:text-sky-400">
                        Room: {row.fixedRoomId}
                      </div>
                      <div className="text-[11px] text-amber-700 dark:text-amber-400">
                        Game: {row.fixedGamingId}
                      </div>
                    </td>
                    <td className="py-3 px-4 min-w-[200px]">
                      <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5 flex-wrap">
                        <span>{row.name}</span>
                        {(row.membershipTier === 'VIP' || row.membershipTier === 'PREMIUM') && (
                          <span
                            className={`text-[10px] font-mono font-extrabold px-1.5 py-0.5 rounded inline-flex items-center gap-0.5 ${
                              row.membershipTier === 'PREMIUM'
                                ? 'bg-cyan-100 text-cyan-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            <Crown className="w-2.5 h-2.5" />
                            {row.membershipTier}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {row.username ? `@${row.username} · ` : ''}
                        {row.email}
                      </div>
                      <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                        LVL {row.level} · {row.tier} · Actions: {row.totalActionsCount}
                      </div>
                    </td>
                    <td className="py-3 px-4 max-w-[240px]">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          row.approvalStatus === 'approved'
                            ? 'bg-emerald-100 text-emerald-800'
                            : row.approvalStatus === 'rejected'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {row.approvalStatus}
                      </span>
                      {row.approvalStatus === 'rejected' && row.rejectionReason && (
                        <p className="text-[11px] text-rose-700 dark:text-rose-400 mt-1 break-words">
                          Reason: {row.rejectionReason}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono whitespace-nowrap">
                      <div className="font-bold text-amber-700 dark:text-amber-400">
                        {row.coinsBalance.toLocaleString()} Coins
                      </div>
                      <div className="text-[11px] text-emerald-700 dark:text-emerald-400">
                        {row.xp.toLocaleString()} XP · ♥ {row.charmPoints.toLocaleString()}
                      </div>
                      <div className="text-[10px] text-slate-500">Activeness: {row.activeness}/100</div>
                    </td>
                    <td className="py-3 px-4 text-[11px] min-w-[180px]">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        Gifts: {row.giftsSent} sent · {row.giftsReceived} recv
                      </div>
                      <div className="text-slate-500 truncate max-w-[200px]">
                        Rings: {row.ownedRings || 'None'}
                      </div>
                      {(row.freeFireUid || row.pubgBgmiId) && (
                        <div className="font-mono text-[10px] text-slate-400">
                          {row.freeFireUid ? `FF:${row.freeFireUid} ` : ''}
                          {row.pubgBgmiId ? `BGMI:${row.pubgBgmiId}` : ''}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5 justify-end">
                        <button
                          type="button"
                          disabled={!adminToken || moderatingUid === row.uid}
                          onClick={() => void handleApproveUser(row.uid, row.name)}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white font-bold inline-flex items-center gap-1"
                        >
                          <Check className="w-3 h-3" />
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          disabled={!adminToken || moderatingUid === row.uid}
                          onClick={() => {
                            setRejectTarget({ uid: row.uid, name: row.name });
                            setRejectReasonInput(row.rejectionReason || '');
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-45 text-white font-bold inline-flex items-center gap-1"
                        >
                          <Ban className="w-3 h-3" />
                          <span>Reject</span>
                        </button>
                        {onInspectUserVault && (
                          <button
                            type="button"
                            onClick={() => onInspectUserVault(row.uid, row.name)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 font-semibold inline-flex items-center gap-1"
                            title="Inspect Full Cloud History Vault"
                          >
                            <History className="w-3 h-3" />
                            <span>Vault</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredSheetRows.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      No matching registrations in User Details sheet yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 0B: Official UPI QR Payments Verification Console (8877490845@spicepay · Vikas Kumar) */}
      {activeTab === 'upi_payments' && (
        <div className="iois-card overflow-hidden space-y-4">
          <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-emerald-600" />
                  <span>IOIS PLAY Official UPI Payments &amp; UTR Verification</span>
                </h3>
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                  8877490845@spicepay · Vikas Kumar
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Verify UTR/RRN numbers submitted by players for Platform Join (₹99), Coins Buy Packs, and VIP / Premium Memberships.
              </p>
            </div>

            <button
              type="button"
              onClick={() => void loadAdminDashboard()}
              disabled={loadingDash || !adminToken}
              className="px-3.5 py-2 text-xs font-bold bg-slate-900 dark:bg-emerald-600 hover:bg-emerald-600 text-white rounded-xl inline-flex items-center gap-1.5 self-start lg:self-auto"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingDash ? 'animate-spin' : ''}`} />
              <span>Refresh UPI Ledger</span>
            </button>
          </div>

          {/* Summary KPI Strip */}
          <div className="px-5 grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Total QR Orders
              </div>
              <div className="text-xl font-mono tabular-nums font-extrabold text-slate-900 dark:text-white mt-0.5">
                {paymentSummary.totalOrders}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800">
              <div className="text-[11px] font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                <span>Awaiting UTR Approval</span>
              </div>
              <div className="text-xl font-mono tabular-nums font-extrabold text-amber-900 dark:text-amber-200 mt-0.5">
                {paymentSummary.pendingVerification}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
              <div className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Approved Orders</span>
              </div>
              <div className="text-xl font-mono tabular-nums font-extrabold text-emerald-900 dark:text-emerald-200 mt-0.5">
                {paymentSummary.approvedCount}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-900 text-white border border-slate-700">
              <div className="text-[11px] font-semibold text-slate-300 flex items-center gap-1">
                <Coins className="w-3.5 h-3.5 text-amber-400" />
                <span>Verified INR Collection</span>
              </div>
              <div className="text-xl font-mono tabular-nums font-extrabold text-emerald-400 mt-0.5">
                ₹{paymentSummary.totalApprovedInr.toLocaleString('en-IN')}
              </div>
            </div>
          </div>

          <div className="px-5 py-3 bg-slate-50/70 dark:bg-slate-950/40 border-y border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'utr_submitted', label: 'Awaiting Approval' },
                  { id: 'pending_payment', label: 'QR Created' },
                  { id: 'approved', label: 'Approved' },
                  { id: 'rejected', label: 'Rejected' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setPaymentFilter(f.id)}
                  className={`px-3 py-1.5 rounded-lg transition-colors ${
                    paymentFilter === f.id
                      ? 'bg-slate-900 dark:bg-emerald-600 text-white'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={paymentSearch}
                onChange={(e) => setPaymentSearch(e.target.value)}
                placeholder="Search UTR, Order ID, User ID..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
              />
            </div>
          </div>

          {paymentNotice && (
            <div className="mx-5 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold">
              {paymentNotice}
            </div>
          )}
          {paymentError && (
            <div className="mx-5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
              {paymentError}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-y border-slate-200 dark:border-slate-700 font-semibold whitespace-nowrap">
                <tr>
                  <th className="py-3 px-4">Order &amp; Time</th>
                  <th className="py-3 px-4">Player</th>
                  <th className="py-3 px-4">Plan &amp; Amount</th>
                  <th className="py-3 px-4">UTR / RRN &amp; App</th>
                  <th className="py-3 px-4">Status &amp; Rewards</th>
                  <th className="py-3 px-4 text-right">Verify Payment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                {filteredPaymentOrders.map((order) => (
                  <tr key={order.orderId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-mono whitespace-nowrap">
                      <div className="font-bold text-slate-900 dark:text-white">
                        {order.orderId}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {new Date(order.createdAt).toLocaleString()}
                      </div>
                    </td>
                    <td className="py-3 px-4 min-w-[170px]">
                      <div className="font-bold text-slate-900 dark:text-white">
                        {order.playerName}
                      </div>
                      <div className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400">
                        {order.shortUserId}
                      </div>
                      <div className="text-[10px] text-slate-500 truncate max-w-[180px]">
                        {order.playerEmail}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-bold text-slate-900 dark:text-white">
                        {order.planTitle}
                      </div>
                      <div className="text-sm font-mono font-extrabold text-emerald-700 dark:text-emerald-400">
                        ₹{order.amountInr} INR
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono min-w-[170px]">
                      {order.utrNumber ? (
                        <>
                          <div className="font-extrabold text-slate-900 dark:text-white">
                            {order.utrNumber}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {order.payerUpiApp || 'UPI App'}
                            {order.payerNote ? ` · ${order.payerNote}` : ''}
                          </div>
                        </>
                      ) : (
                        <span className="text-[11px] text-slate-400 italic">
                          Waiting for player UTR
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 max-w-[230px]">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          order.status === 'approved'
                            ? 'bg-emerald-100 text-emerald-800'
                            : order.status === 'rejected'
                            ? 'bg-rose-100 text-rose-800'
                            : order.status === 'utr_submitted'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {order.status.replace('_', ' ')}
                      </span>
                      <div className="text-[10px] font-mono text-slate-500 mt-1 break-words">
                        {order.fulfilledRewardsSummary ||
                          order.category.replace('_', ' ').toUpperCase()}
                      </div>
                      {order.status === 'rejected' && order.rejectionReason && (
                        <div className="text-[10px] text-rose-600 mt-0.5 break-words">
                          Reason: {order.rejectionReason}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {order.status !== 'approved' ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={!adminToken || verifyingOrderId === order.orderId}
                            onClick={() => void handleApprovePaymentOrder(order)}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white font-bold inline-flex items-center gap-1"
                          >
                            <Check className="w-3 h-3" />
                            <span>Approve &amp; Credit</span>
                          </button>
                          <button
                            type="button"
                            disabled={!adminToken || verifyingOrderId === order.orderId}
                            onClick={() => {
                              setRejectOrderTarget(order);
                              setRejectOrderReason(order.rejectionReason || '');
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-45 text-white font-bold inline-flex items-center gap-1"
                          >
                            <Ban className="w-3 h-3" />
                            <span>Reject</span>
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] font-mono font-bold text-emerald-700 dark:text-emerald-400">
                          Credited {order.verifiedAt ? new Date(order.verifiedAt).toLocaleDateString() : ''}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
                {filteredPaymentOrders.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      No UPI payment orders match this filter yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 1: Live Gaming Site Controls */}
      {activeTab === 'site_controls' && (
        <form
          onSubmit={handleSaveSiteConfig}
          className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs p-5 sm:p-6 space-y-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Global Gaming Controls, XP Multiplier &amp; Feature Flags
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Changes broadcast immediately over WebSocket to every active browser &amp; mobile screen.
              </p>
            </div>
            <button
              type="submit"
              disabled={savingConfig}
              className="px-5 py-2.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl transition-colors touch-btn self-start sm:self-auto"
            >
              {savingConfig ? 'Broadcasting...' : 'Save & Broadcast Live'}
            </button>
          </div>

          {configSavedMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>{configSavedMsg}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="md:col-span-2">
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Live Global Announcement Banner (Leave blank to hide):
              </label>
              <input
                type="text"
                value={configDraft.announcementBanner}
                onChange={(e) =>
                  setConfigDraft((c) => ({ ...c, announcementBanner: e.target.value }))
                }
                placeholder="e.g. Weekend 2X XP Connect-4 & Ludo Party Event Live Now!"
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl focus:bg-white dark:focus:bg-slate-800 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
              <div>
                <div className="font-bold text-slate-900 dark:text-white">Maintenance Lock</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Pause player actions safely</div>
              </div>
              <input
                type="checkbox"
                checked={configDraft.maintenanceMode}
                onChange={(e) =>
                  setConfigDraft((c) => ({ ...c, maintenanceMode: e.target.checked }))
                }
                className="w-5 h-5 accent-rose-600 cursor-pointer"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Global XP Event Multiplier (1x – 5x):
              </label>
              <select
                value={configDraft.xpMultiplier}
                onChange={(e) =>
                  setConfigDraft((c) => ({
                    ...c,
                    xpMultiplier: Number(e.target.value),
                  }))
                }
                className="w-full px-3.5 py-2.5 font-mono font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
              >
                {[1, 1.5, 2, 3, 5].map((m) => (
                  <option key={m} value={m}>
                    {m}x XP Multiplier
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-3">
              Gaming &amp; Entertainment Module Toggles
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {(
                [
                  { key: 'arenaGamingEnabled', label: 'Multiplayer Game Arena (Connect-4 & Ludo)' },
                  { key: 'voice3dEnabled', label: '3D Voice Party & Sketch Lounge' },
                  { key: 'dailyWheelEnabled', label: 'Daily Streak & Lucky Wheel' },
                  { key: 'socialEnabled', label: 'Social Profile & Moments' },
                  { key: 'shopEnabled', label: '3D Rings, Charms & Music Beats' },
                  { key: 'squadEnabled', label: 'Squad Invite & @Handles' },
                  { key: 'mapsEnabled', label: 'Google Maps Explorer' },
                  { key: 'workspaceEnabled', label: 'Google Workspace Hub' },
                ] as { key: keyof SiteConfig; label: string }[]
              ).map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-emerald-300 dark:hover:border-emerald-600 cursor-pointer bg-slate-50/50 dark:bg-slate-800/60"
                >
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{item.label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(configDraft[item.key])}
                    onChange={(e) =>
                      setConfigDraft((c) => ({ ...c, [item.key]: e.target.checked }))
                    }
                    className="w-4 h-4 accent-emerald-600"
                  />
                </label>
              ))}
            </div>
          </div>
        </form>
      )}

      {/* Tab 2: Registered Players + Password & Full Profile Update System */}
      {activeTab === 'users' && (
        <div className="iois-card overflow-hidden">
          <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Registered Players, Passwords &amp; Profile Manager (Zero-Deletion Protected)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Every player keeps immutable Fixed User/Sponsor ID (`PLAYERRK##`), digit Room ID (`1001+`), and Fixed Gaming ID (`GM####`). Edit profiles, game UIDs, or set/reset passwords below.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search PLAYERRK ID, Room, GM ID, name..."
                  className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl focus:bg-white dark:focus:bg-slate-800 focus:outline-none"
                />
              </div>
              {adminToken && (
                <button
                  type="button"
                  onClick={() => {
                    setUserError(null);
                    setShowCreateModal(true);
                  }}
                  className="px-3.5 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl flex items-center gap-1.5 shrink-0"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Create Player</span>
                </button>
              )}
            </div>
          </div>

          {userNotice && (
            <div className="mx-5 mt-4 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-semibold">
              {userNotice}
            </div>
          )}
          {userError && (
            <div className="mx-5 mt-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold">
              {userError}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700 font-medium">
                <tr>
                  <th className="py-3 px-4">Fixed IDs (User / Room / Gaming)</th>
                  <th className="py-3 px-4">Player &amp; Linked UIDs</th>
                  <th className="py-3 px-4">Level / Rank / Password</th>
                  <th className="py-3 px-4 text-right">Coins / XP / Charms</th>
                  <th className="py-3 px-4">Activity</th>
                  <th className="py-3 px-4 text-right">Profile &amp; Password</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredUsers.map((rec) => (
                  <tr key={rec.uid} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-mono space-y-0.5">
                      <div className="font-bold text-emerald-700 dark:text-emerald-400">{rec.shortUserId}</div>
                      <div className="text-[11px] text-sky-700 dark:text-sky-400">Room: {rec.fixedRoomId || '1000'}</div>
                      <div className="text-[11px] text-amber-700 dark:text-amber-400">Game: {rec.fixedGamingId || 'GM8800'}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        {rec.avatarUrl && (
                          <img
                            src={rec.avatarUrl}
                            alt={rec.name}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            className="w-9 h-9 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                          />
                        )}
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                            <span>{rec.name}</span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {rec.username ? `@${rec.username} · ` : ''}
                            {rec.email}
                          </div>
                          {(rec.freeFireUid || rec.pubgBgmiId || rec.wePlayId) && (
                            <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                              {rec.freeFireUid ? `FF:${rec.freeFireUid} ` : ''}
                              {rec.pubgBgmiId ? `BGMI:${rec.pubgBgmiId} ` : ''}
                              {rec.wePlayId ? `IOI:${rec.wePlayId}` : ''}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 space-y-1">
                      <div className="flex flex-wrap gap-1">
                        <span className="px-2 py-0.5 rounded bg-slate-900 dark:bg-slate-800 text-emerald-300 font-mono font-bold">
                          LVL {rec.level}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold">
                          {rec.tier}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-mono">
                          {rec.kycStatus}
                        </span>
                      </div>
                      <div>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${
                            rec.hasPassword
                              ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                              : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                          }`}
                        >
                          <KeyRound className="w-3 h-3" />
                          <span>{rec.hasPassword ? 'Password Set' : 'No Password Yet'}</span>
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      <div className="font-bold text-amber-700 dark:text-amber-400">
                        {rec.coinsBalance.toLocaleString()} Coins
                      </div>
                      <div className="text-[11px] text-emerald-700 dark:text-emerald-400">
                        {rec.xp.toLocaleString()} XP · ♥ {rec.charmPoints.toLocaleString()}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-700 dark:text-slate-300 uppercase text-[11px]">
                        {rec.lastModuleUsed}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {rec.city || 'India'} · {rec.gamesWon}/{rec.gamesPlayed} W
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {onInspectUserVault && (
                          <button
                            type="button"
                            onClick={() => onInspectUserVault(rec.uid, rec.name)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold inline-flex items-center gap-1 transition-colors"
                          >
                            <History className="w-3 h-3" />
                            <span>Vault</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={!adminToken}
                          onClick={() => openEditModal(rec)}
                          className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-emerald-600 hover:bg-emerald-600 dark:hover:bg-emerald-500 disabled:opacity-40 text-white font-semibold inline-flex items-center gap-1.5 transition-colors"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Update Profile / PW</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Live Game & Feature Usage Monitor */}
      {activeTab === 'activity' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {Object.entries(moduleUsage).slice(0, 8).map(([mod, count]) => (
              <div
                key={mod}
                className="bg-white dark:bg-slate-900 rounded-xl p-3.5 border border-slate-200 dark:border-slate-800 shadow-xs"
              >
                <div className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400">{mod}</div>
                <div className="text-xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                  {count} events
                </div>
              </div>
            ))}
          </div>

          <div className="iois-card overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Real-Time Player &amp; Game Activity Log
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Complete immutable history showing which player launched or won each game and feature.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <select
                  value={activityModuleFilter}
                  onChange={(e) => setActivityModuleFilter(e.target.value)}
                  className="px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                >
                  <option value="all">All Modules</option>
                  {uniqueModules.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={activitySearch}
                  onChange={(e) => setActivitySearch(e.target.value)}
                  placeholder="Filter by ID, @username, action..."
                  className="px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                />
              </div>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[480px] overflow-y-auto">
              {filteredLogs.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  No activity logs match your filter yet.
                </div>
              ) : (
                filteredLogs.map((log) => (
                  <div
                    key={log.id}
                    className="px-4 sm:px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                          {log.shortUserId}
                        </span>
                        {log.username && (
                          <span className="font-mono text-slate-600 dark:text-slate-400">@{log.username}</span>
                        )}
                        <span className="font-semibold text-slate-900 dark:text-white">{log.userName}</span>
                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono text-[10px] uppercase">
                          {log.module}
                        </span>
                      </div>
                      <div className="text-slate-700 dark:text-slate-300">
                        <span className="font-semibold">{log.action}:</span> {log.details}
                      </div>
                    </div>
                    <div className="font-mono text-[11px] text-slate-400 shrink-0">
                      {new Date(log.timestamp).toLocaleString()}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Edit Player Full Profile & Password */}
      {editingUser && editDraft && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/65 backdrop-blur-xs">
          <form
            onSubmit={handleSaveUserEdit}
            className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl rounded-2xl max-w-2xl w-full border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]"
          >
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/80">
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Update Player Profile &amp; Password — {editingUser.name}
                </h4>
                <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  Immutable IDs: {editingUser.shortUserId} · Room {editingUser.fixedRoomId} · Gaming {editingUser.fixedGamingId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingUser(null);
                  setEditDraft(null);
                }}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={editDraft.name}
                    onChange={(e) => setEditDraft((d) => d && { ...d, name: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">Username (a-z0-9)</label>
                  <input
                    type="text"
                    value={editDraft.username}
                    onChange={(e) =>
                      setEditDraft((d) =>
                        d && {
                          ...d,
                          username: e.target.value.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20),
                        }
                      )
                    }
                    className="w-full px-3 py-2 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={editDraft.email}
                    onChange={(e) => setEditDraft((d) => d && { ...d, email: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">City</label>
                  <input
                    type="text"
                    value={editDraft.city}
                    onChange={(e) => setEditDraft((d) => d && { ...d, city: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">Player Bio</label>
                <input
                  type="text"
                  value={editDraft.bio}
                  onChange={(e) => setEditDraft((d) => d && { ...d, bio: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">Free Fire UID</label>
                  <input
                    type="text"
                    value={editDraft.freeFireUid}
                    onChange={(e) => setEditDraft((d) => d && { ...d, freeFireUid: e.target.value })}
                    className="w-full px-3 py-2 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">BGMI / PUBG ID</label>
                  <input
                    type="text"
                    value={editDraft.pubgBgmiId}
                    onChange={(e) => setEditDraft((d) => d && { ...d, pubgBgmiId: e.target.value })}
                    className="w-full px-3 py-2 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">ioisplay Tag</label>
                  <input
                    type="text"
                    value={editDraft.wePlayId}
                    onChange={(e) => setEditDraft((d) => d && { ...d, wePlayId: e.target.value })}
                    className="w-full px-3 py-2 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">Coins</label>
                  <input
                    type="number"
                    min={0}
                    value={editDraft.coinsBalance}
                    onChange={(e) =>
                      setEditDraft((d) => d && { ...d, coinsBalance: Math.max(0, Number(e.target.value)) })
                    }
                    className="w-full px-3 py-2 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">XP</label>
                  <input
                    type="number"
                    min={0}
                    value={editDraft.xp}
                    onChange={(e) =>
                      setEditDraft((d) => d && { ...d, xp: Math.max(0, Number(e.target.value)) })
                    }
                    className="w-full px-3 py-2 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">Charms</label>
                  <input
                    type="number"
                    min={0}
                    value={editDraft.charmPoints}
                    onChange={(e) =>
                      setEditDraft((d) => d && { ...d, charmPoints: Math.max(0, Number(e.target.value)) })
                    }
                    className="w-full px-3 py-2 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">KYC</label>
                  <select
                    value={editDraft.kycStatus}
                    onChange={(e) =>
                      setEditDraft((d) =>
                        d && { ...d, kycStatus: e.target.value as EditUserDraft['kycStatus'] }
                      )
                    }
                    className="w-full px-2.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                  >
                    <option value="verified">verified</option>
                    <option value="pending">pending</option>
                    <option value="unverified">unverified</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">Role</label>
                  <select
                    value={editDraft.role}
                    onChange={(e) =>
                      setEditDraft((d) => d && { ...d, role: e.target.value as EditUserDraft['role'] })
                    }
                    className="w-full px-2.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                  >
                    <option value="user">user</option>
                    <option value="admin">admin</option>
                  </select>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950 text-white space-y-2 border border-slate-800">
                <label className="flex items-center gap-1.5 font-bold text-emerald-400">
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Set / Reset Login Password (scrypt hashed on server)</span>
                </label>
                <input
                  type="password"
                  minLength={6}
                  value={editDraft.newPassword}
                  onChange={(e) =>
                    setEditDraft((d) => d && { ...d, newPassword: e.target.value })
                  }
                  placeholder="Leave blank to keep existing password, or enter 6+ chars to set/reset"
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/80 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingUser(null);
                  setEditDraft(null);
                }}
                className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingUser}
                className="px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-xl"
              >
                {savingUser ? 'Saving...' : 'Save Player Profile & Password'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Create New Player */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/65 backdrop-blur-xs">
          <form
            onSubmit={handleCreatePlayer}
            className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl rounded-2xl max-w-lg w-full border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]"
          >
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/80">
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">Create New Registered Player</h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Auto-assigns immutable Fixed ID (`PLAYERRK##`), Fixed Room ID (`1001+`), and Fixed Gaming ID (`GM####`).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={createDraft.name}
                    onChange={(e) => setCreateDraft((d) => ({ ...d, name: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">Username (a-z0-9)</label>
                  <input
                    type="text"
                    required
                    value={createDraft.username}
                    onChange={(e) =>
                      setCreateDraft((d) => ({
                        ...d,
                        username: e.target.value.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20),
                      }))
                    }
                    className="w-full px-3 py-2 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={createDraft.email}
                    onChange={(e) => setCreateDraft((d) => ({ ...d, email: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">Initial Password (6+)</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={createDraft.password}
                    onChange={(e) => setCreateDraft((d) => ({ ...d, password: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">City</label>
                  <input
                    type="text"
                    value={createDraft.city}
                    onChange={(e) => setCreateDraft((d) => ({ ...d, city: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">Free Fire UID</label>
                  <input
                    type="text"
                    value={createDraft.freeFireUid}
                    onChange={(e) => setCreateDraft((d) => ({ ...d, freeFireUid: e.target.value }))}
                    className="w-full px-3 py-2 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">BGMI ID</label>
                  <input
                    type="text"
                    value={createDraft.pubgBgmiId}
                    onChange={(e) => setCreateDraft((d) => ({ ...d, pubgBgmiId: e.target.value }))}
                    className="w-full px-3 py-2 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                  />
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/80 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingUser}
                className="px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-xl"
              >
                {creatingUser ? 'Provisioning...' : 'Create Player'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Reject User with Mandatory Reason */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs">
          <form
            onSubmit={handleConfirmRejectUser}
            className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl rounded-2xl max-w-md w-full max-h-[90dvh] overflow-y-auto overflow-x-hidden border border-rose-200 dark:border-rose-800 shadow-2xl p-5 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Ban className="w-4 h-4 text-rose-600" />
                <span>Reject Member — {rejectTarget.name}</span>
              </h4>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-slate-600 dark:text-slate-300">
              Rejected members stay saved forever in the User Details database. Whenever{' '}
              <strong>{rejectTarget.name}</strong> logs in, a popup will show the exact reason below:
            </p>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Rejection Reason (required):
              </label>
              <textarea
                rows={3}
                required
                minLength={3}
                value={rejectReasonInput}
                onChange={(e) => setRejectReasonInput(e.target.value)}
                placeholder="e.g. Invalid Game UID submitted — please update your profile and resubmit."
                className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={moderatingUid === rejectTarget.uid}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold disabled:opacity-50"
              >
                {moderatingUid === rejectTarget.uid ? 'Saving...' : 'Confirm Reject & Save Reason'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Reject UPI Order with Reason */}
      {rejectOrderTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs">
          <form
            onSubmit={handleConfirmRejectPaymentOrder}
            className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl rounded-2xl max-w-md w-full max-h-[90dvh] overflow-y-auto overflow-x-hidden border border-rose-200 dark:border-rose-800 shadow-2xl p-5 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Ban className="w-4 h-4 text-rose-600" />
                <span>Reject UPI Payment — {rejectOrderTarget.orderId}</span>
              </h4>
              <button
                type="button"
                onClick={() => setRejectOrderTarget(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 font-mono text-[11px] space-y-1">
              <div>Player: {rejectOrderTarget.playerName} ({rejectOrderTarget.shortUserId})</div>
              <div>Amount: ₹{rejectOrderTarget.amountInr} · UTR: {rejectOrderTarget.utrNumber || 'Not submitted'}</div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Rejection Reason:
              </label>
              <textarea
                rows={3}
                required
                minLength={3}
                value={rejectOrderReason}
                onChange={(e) => setRejectOrderReason(e.target.value)}
                placeholder="e.g. UTR mismatch in SpicePay ledger. Please submit valid 12-digit UTR."
                className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectOrderTarget(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={verifyingOrderId === rejectOrderTarget.orderId}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold disabled:opacity-50"
              >
                {verifyingOrderId === rejectOrderTarget.orderId ? 'Rejecting...' : 'Reject UPI Order'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
