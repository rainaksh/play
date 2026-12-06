import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import confetti from 'canvas-confetti';
import {
  AlertTriangle,
  BadgeCheck,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Copy,
  Crown,
  Download,
  ExternalLink,
  Gem,
  QrCode,
  Receipt,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { LiveApi, realtimeHub } from '../lib/realtimeClient';
import {
  ServerUserRecord,
  UpiPaymentOrder,
  UpiPaymentPlan,
  UserProfile,
} from '../types';
import { soundEngine } from '../utils/sound';

export const OFFICIAL_UPI_ID = '8877490845@spicepay';
export const OFFICIAL_PAYEE_NAME = 'Vikas Kumar';

const FALLBACK_PLANS: UpiPaymentPlan[] = [
  {
    id: 'platform_join_verified',
    category: 'platform_join',
    title: 'Platform Join Priority Pass',
    subtitle: 'Instant Verified Membership & Priority Arena Approval',
    badge: 'JOIN PASS',
    amountInr: 99,
    coinsGrant: 600,
    charmBonus: 50,
    xpBonus: 150,
    activenessBonus: 20,
    frameIdGrant: 'frame_emerald',
    titleBadgeGrant: 'Verified IOIS Member',
    approvesPlatformJoin: true,
    highlights: [
      'Instant Approved & Verified Platform Status',
      '+600 Game Coins + 150 XP + 50 Charms',
      'Emerald Neon Avatar Frame & Member Title',
    ],
  },
  {
    id: 'coins_starter_1500',
    category: 'coins_pack',
    title: 'Starter 1,500 Coins Pack',
    subtitle: 'Quick Game Coins & Gift Wall Top-Up',
    badge: 'TOP-UP',
    amountInr: 49,
    coinsGrant: 1500,
    charmBonus: 0,
    xpBonus: 50,
    activenessBonus: 20,
    highlights: [
      '+1,500 Game Coins credited to wallet',
      '+50 XP & +20 Daily Activeness',
      'Send 3D Party Gifts, Frames & Combos',
    ],
  },
  {
    id: 'coins_arena_5000',
    category: 'coins_pack',
    title: 'Arena 5,000 Coins Vault',
    subtitle: 'Popular Squad Pack with Bonus Charms',
    badge: 'POPULAR',
    amountInr: 149,
    coinsGrant: 5000,
    charmBonus: 60,
    xpBonus: 150,
    activenessBonus: 25,
    highlights: [
      '+5,000 Game Coins credited to wallet',
      '+60 Charm Points & +150 XP Bonus',
      'Unlock Rings, Skins & Custom Room entries',
    ],
  },
  {
    id: 'coins_royal_15000',
    category: 'coins_pack',
    title: 'Royal 15,000 Coins Chest',
    subtitle: 'Maximum Value Treasury for Hosts & Guilds',
    badge: 'BEST VALUE',
    amountInr: 399,
    coinsGrant: 15000,
    charmBonus: 200,
    xpBonus: 500,
    activenessBonus: 35,
    highlights: [
      '+15,000 Game Coins credited to wallet',
      '+200 Charm Points & +500 Level XP',
      '+35 Daily Activeness Chest Boost',
    ],
  },
  {
    id: 'membership_vip',
    category: 'vip_membership',
    title: 'VIP Profile Membership',
    subtitle: 'Royal Gold Halo, VIP Crown Title & Bonus Coins',
    badge: 'VIP CROWN',
    amountInr: 199,
    coinsGrant: 1500,
    charmBonus: 300,
    xpBonus: 400,
    activenessBonus: 30,
    membershipTierGrant: 'VIP',
    frameIdGrant: 'frame_royal_gold',
    titleBadgeGrant: 'VIP Crown Host',
    highlights: [
      'Permanent VIP Crown Badge on ID & 3D Stage',
      'Royal Gold Halo Avatar Frame Unlocked',
      '+1,500 Coins, +300 Charms & +400 XP',
    ],
  },
  {
    id: 'membership_premium',
    category: 'premium_membership',
    title: 'Premium Legend Membership',
    subtitle: 'Mythic Diamond Prestige + Velvet VIP Skin + 4,500 Coins',
    badge: 'PREMIUM',
    amountInr: 499,
    coinsGrant: 4500,
    charmBonus: 900,
    xpBonus: 1000,
    activenessBonus: 50,
    membershipTierGrant: 'PREMIUM',
    frameIdGrant: 'frame_diamond_mythic',
    skinIdGrant: 'skin_velvet_vip',
    titleBadgeGrant: 'Premium Legend',
    approvesPlatformJoin: true,
    highlights: [
      'Mythic PREMIUM Badge & Diamond Frame Unlocked',
      'Midnight Velvet VIP 3D Stage Skin Included',
      '+4,500 Coins, +900 Charms & Verified Priority',
    ],
  },
];

interface BrandedQrProps {
  upiUri: string;
  amountInr: number;
  orderId: string;
  planTitle: string;
}

function isFinderCell(r: number, c: number, size: number): boolean {
  const inTopLeft = r < 7 && c < 7;
  const inTopRight = r < 7 && c >= size - 7;
  const inBottomLeft = r >= size - 7 && c < 7;
  return inTopLeft || inTopRight || inBottomLeft;
}

function isCenterLogoZone(r: number, c: number, size: number): boolean {
  const half = Math.max(3, Math.floor(size * 0.11));
  const mid = (size - 1) / 2;
  return Math.abs(r - mid) <= half && Math.abs(c - mid) <= half;
}

export const BrandedIoisPlayQr: React.FC<BrandedQrProps> = ({
  upiUri,
  amountInr,
  orderId,
  planTitle,
}) => {
  const [copiedId, setCopiedId] = useState(false);

  const matrix = useMemo(() => {
    const qr = QRCode.create(upiUri, { errorCorrectionLevel: 'H' });
    const size = qr.modules.size;
    const cells: boolean[][] = [];
    for (let r = 0; r < size; r++) {
      const row: boolean[] = [];
      for (let c = 0; c < size; c++) {
        row.push(Boolean(qr.modules.get(r, c)));
      }
      cells.push(row);
    }
    return { size, cells };
  }, [upiUri]);

  const quiet = 3;
  const totalUnits = matrix.size + quiet * 2;
  const centerStart = Math.floor(matrix.size / 2) - Math.max(3, Math.floor(matrix.size * 0.11));
  const centerSpan = Math.max(7, Math.floor(matrix.size * 0.11) * 2 + 1);
  const logoBoxOrigin = quiet + centerStart;

  const handleCopyUpi = () => {
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(OFFICIAL_UPI_ID);
      setCopiedId(true);
      soundEngine.playClick();
      setTimeout(() => setCopiedId(false), 2000);
    }
  };

  const handleDownloadQrCard = () => {
    const canvas = document.createElement('canvas');
    const w = 540;
    const h = 700;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bgGrad = ctx.createLinearGradient(0, 0, w, h);
    bgGrad.addColorStop(0, '#070B16');
    bgGrad.addColorStop(0.55, '#0B1B24');
    bgGrad.addColorStop(1, '#04261E');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 4;
    ctx.strokeRect(12, 12, w - 24, h - 24);

    ctx.fillStyle = '#FDE68A';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('IOIS PLAY OFFICIAL PAY', w / 2, 58);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillText(planTitle.slice(0, 40), w / 2, 84);

    const qrBoxSize = 370;
    const qrX = (w - qrBoxSize) / 2;
    const qrY = 108;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(qrX, qrY, qrBoxSize, qrBoxSize, 20);
    ctx.fill();

    const cellPx = qrBoxSize / totalUnits;
    for (let r = 0; r < matrix.size; r++) {
      for (let c = 0; c < matrix.size; c++) {
        if (!matrix.cells[r][c]) continue;
        if (isCenterLogoZone(r, c, matrix.size)) continue;
        const x = qrX + (c + quiet) * cellPx;
        const y = qrY + (r + quiet) * cellPx;
        ctx.fillStyle = isFinderCell(r, c, matrix.size) ? '#064E3B' : '#090E1C';
        ctx.fillRect(x, y, cellPx + 0.35, cellPx + 0.35);
      }
    }

    const badgePx = centerSpan * cellPx;
    const bx = qrX + logoBoxOrigin * cellPx;
    const by = qrY + logoBoxOrigin * cellPx;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(bx - 3, by - 3, badgePx + 6, badgePx + 6, 12);
    ctx.fill();

    ctx.fillStyle = '#090D1A';
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(bx + 2, by + 2, badgePx - 4, badgePx - 4, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FBBF24';
    ctx.font = '900 15px system-ui, sans-serif';
    ctx.fillText('IOIS', bx + badgePx / 2, by + badgePx / 2 - 2);
    ctx.fillStyle = '#34D399';
    ctx.font = '900 13px system-ui, sans-serif';
    ctx.fillText('PLAY', bx + badgePx / 2, by + badgePx / 2 + 14);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 34px ui-monospace, monospace';
    ctx.fillText(`INR ${amountInr.toFixed(2)}`, w / 2, 535);

    ctx.fillStyle = '#E2E8F0';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(`Payee: ${OFFICIAL_PAYEE_NAME}`, w / 2, 574);

    ctx.fillStyle = '#34D399';
    ctx.font = 'bold 17px ui-monospace, monospace';
    ctx.fillText(OFFICIAL_UPI_ID, w / 2, 604);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 12px ui-monospace, monospace';
    ctx.fillText(`Order Ref: ${orderId}`, w / 2, 642);

    const pngUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = pngUrl;
    link.download = `IOIS_PLAY_UPI_${orderId}.png`;
    link.click();
    soundEngine.playChime();
  };

  const finderBoxSize = 7;
  const finderPositions = [
    { x: quiet, y: quiet },
    { x: quiet + matrix.size - 7, y: quiet },
    { x: quiet, y: quiet + matrix.size - 7 },
  ];

  return (
    <div className="relative rounded-3xl p-[1.5px] bg-gradient-to-br from-amber-400 via-emerald-400 to-sky-400 shadow-2xl shadow-emerald-950/30">
      <div className="rounded-[22px] bg-gradient-to-b from-[#080D1B] via-[#0B1C26] to-[#04231C] text-white p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-slate-900 border border-amber-400/60 flex items-center justify-center shrink-0">
              <svg viewBox="0 0 64 64" className="w-6 h-6" aria-hidden="true">
                <path
                  d="M32 4L56 14V34C56 47 45 56 32 60C19 56 8 47 8 34V14L32 4Z"
                  fill="#0B1B24"
                  stroke="#F59E0B"
                  strokeWidth="3.5"
                />
                <path
                  d="M27 22L45 33L27 44V22Z"
                  fill="#10B981"
                />
              </svg>
            </div>
            <div>
              <div className="text-xs font-black tracking-wider uppercase text-amber-300">
                IOIS PLAY OFFICIAL PAY
              </div>
              <div className="text-[11px] text-slate-300 truncate max-w-[190px]">
                {planTitle}
              </div>
            </div>
          </div>

          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 font-mono text-xs font-extrabold tabular-nums">
            ₹{amountInr}
          </span>
        </div>

        <div className="mx-auto w-full max-w-[260px] rounded-2xl bg-white p-3 shadow-inner ring-1 ring-amber-300/40">
          <svg
            viewBox={`0 0 ${totalUnits} ${totalUnits}`}
            className="w-full h-auto block"
            role="img"
            aria-label={`Scan UPI QR to pay ₹${amountInr} to ${OFFICIAL_PAYEE_NAME} (${OFFICIAL_UPI_ID})`}
          >
            <rect width={totalUnits} height={totalUnits} fill="#FFFFFF" rx="1.2" />

            {matrix.cells.map((row, r) =>
              row.map((dark, c) => {
                if (!dark) return null;
                if (isFinderCell(r, c, matrix.size)) return null;
                if (isCenterLogoZone(r, c, matrix.size)) return null;
                return (
                  <rect
                    key={`${r}-${c}`}
                    x={quiet + c + 0.06}
                    y={quiet + r + 0.06}
                    width={0.88}
                    height={0.88}
                    rx={0.22}
                    fill="#090E1C"
                  />
                );
              })
            )}

            {finderPositions.map((pos, idx) => (
              <g key={idx}>
                <rect
                  x={pos.x}
                  y={pos.y}
                  width={finderBoxSize}
                  height={finderBoxSize}
                  rx={1.4}
                  fill="#090E1C"
                />
                <rect
                  x={pos.x + 1}
                  y={pos.y + 1}
                  width={5}
                  height={5}
                  rx={0.9}
                  fill="#FFFFFF"
                />
                <rect
                  x={pos.x + 2}
                  y={pos.y + 2}
                  width={3}
                  height={3}
                  rx={0.65}
                  fill="#047857"
                />
              </g>
            ))}

            <g>
              <rect
                x={logoBoxOrigin - 0.35}
                y={logoBoxOrigin - 0.35}
                width={centerSpan + 0.7}
                height={centerSpan + 0.7}
                rx={1.5}
                fill="#FFFFFF"
              />
              <rect
                x={logoBoxOrigin + 0.2}
                y={logoBoxOrigin + 0.2}
                width={centerSpan - 0.4}
                height={centerSpan - 0.4}
                rx={1.2}
                fill="#090D1A"
                stroke="#F59E0B"
                strokeWidth="0.35"
              />
              <svg
                x={logoBoxOrigin + centerSpan * 0.16}
                y={logoBoxOrigin + centerSpan * 0.08}
                width={centerSpan * 0.68}
                height={centerSpan * 0.54}
                viewBox="0 0 64 64"
              >
                <path
                  d="M32 4L56 14V34C56 47 45 56 32 60C19 56 8 47 8 34V14L32 4Z"
                  fill="#0B242B"
                  stroke="#FBBF24"
                  strokeWidth="3.5"
                />
                <path
                  d="M23.5 19.5L26.5 13.8L32 17.5L37.5 13.8L40.5 19.5H23.5Z"
                  fill="#FBBF24"
                />
                <path d="M18 24H24V42H18V24Z" fill="#FBBF24" />
                <path d="M27.5 22.5L46 33L27.5 43.5V22.5Z" fill="#10B981" />
              </svg>
              <text
                x={logoBoxOrigin + centerSpan / 2}
                y={logoBoxOrigin + centerSpan * 0.84}
                textAnchor="middle"
                fontSize={Math.max(1.3, centerSpan * 0.21)}
                fontWeight="900"
                fontFamily="system-ui, sans-serif"
                fill="#FDE68A"
              >
                IOIS PLAY
              </text>
            </g>
          </svg>
        </div>

        <div className="rounded-2xl bg-slate-900/90 border border-white/10 p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">Account Holder</span>
            <span className="font-bold text-white inline-flex items-center gap-1">
              <BadgeCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>{OFFICIAL_PAYEE_NAME}</span>
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-400 shrink-0">Official UPI ID</span>
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-mono font-bold text-emerald-300 truncate">
                {OFFICIAL_UPI_ID}
              </span>
              <button
                type="button"
                onClick={handleCopyUpi}
                aria-label="Copy UPI ID"
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors shrink-0"
              >
                {copiedId ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>
          <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 pt-1 border-t border-white/10 tabular-nums">
            <span>Order Ref</span>
            <span>{orderId}</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <a
            href={upiUri}
            className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors text-center"
          >
            <Smartphone className="w-3.5 h-3.5 shrink-0" />
            <span>Pay UPI App</span>
          </a>
          <button
            type="button"
            onClick={handleDownloadQrCard}
            className="py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>Save QR PNG</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface UpiQrPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialPlanId?: string;
  user: UserProfile;
  isPlayerLoggedIn: boolean;
  onOpenAuth: (tab?: 'login' | 'register') => void;
  onUserRecordUpdated: (serverUser: ServerUserRecord) => void;
  onNotify: (title: string, message: string, type?: 'reward' | 'security') => void;
}

export const UpiQrPaymentModal: React.FC<UpiQrPaymentModalProps> = ({
  isOpen,
  onClose,
  initialPlanId,
  user,
  isPlayerLoggedIn,
  onOpenAuth,
  onUserRecordUpdated,
  onNotify,
}) => {
  const [plans, setPlans] = useState<UpiPaymentPlan[]>(FALLBACK_PLANS);
  const [selectedPlanId, setSelectedPlanId] = useState<string>(
    initialPlanId || 'membership_vip'
  );
  const [activeOrder, setActiveOrder] = useState<UpiPaymentOrder | null>(null);
  const [myOrders, setMyOrders] = useState<UpiPaymentOrder[]>([]);
  const [creatingOrder, setCreatingOrder] = useState(false);
  const [submittingUtr, setSubmittingUtr] = useState(false);
  const [utrInput, setUtrInput] = useState('');
  const [payerApp, setPayerApp] = useState('Google Pay');
  const [payerNote, setPayerNote] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'checkout' | 'orders'>('checkout');

  const activePlan = useMemo(
    () => plans.find((p) => p.id === selectedPlanId) || plans[0],
    [plans, selectedPlanId]
  );

  useEffect(() => {
    if (!isOpen) return;
    if (initialPlanId) {
      setSelectedPlanId(initialPlanId);
      setViewMode('checkout');
    }
    setErrorMsg(null);
    setStatusNotice(null);

    LiveApi.getPaymentPlans()
      .then((res) => {
        if (Array.isArray(res.plans) && res.plans.length > 0) {
          setPlans(res.plans);
        }
      })
      .catch(() => {});
  }, [isOpen, initialPlanId]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const loadMyOrders = async () => {
    if (!user.id) return;
    try {
      const res = await LiveApi.getMyPaymentOrders(user.id);
      setMyOrders(res.orders || []);
      if (activeOrder) {
        const refreshed = res.orders.find((o) => o.orderId === activeOrder.orderId);
        if (refreshed) {
          setActiveOrder(refreshed);
        }
      }
    } catch {
      // silent
    }
  };

  useEffect(() => {
    if (!isOpen || !isPlayerLoggedIn) return;
    void loadMyOrders();
  }, [isOpen, isPlayerLoggedIn, user.id]);

  useEffect(() => {
    if (!isOpen) return;
    const unsub = realtimeHub.subscribe((msg) => {
      if (msg.type !== 'payments:update' || !msg.payload) return;
      const p = msg.payload as {
        orderId?: string;
        uid?: string;
        status?: string;
        fulfilledRewardsSummary?: string;
      };
      if (p.uid !== user.id) return;
      void loadMyOrders();
      if (p.status === 'approved') {
        soundEngine.playCashSound();
        try {
          confetti({ particleCount: 70, spread: 75, origin: { y: 0.6 } });
        } catch {
          // silent
        }
        setStatusNotice(
          `Payment Verified! ${p.fulfilledRewardsSummary || 'Your rewards are now active.'}`
        );
      }
    });
    return () => unsub();
  }, [isOpen, user.id, activeOrder?.orderId]);

  useEffect(() => {
    if (!isOpen || !isPlayerLoggedIn || !activePlan) return;
    if (
      activeOrder &&
      activeOrder.planId === activePlan.id &&
      activeOrder.uid === user.id &&
      activeOrder.status !== 'approved'
    ) {
      return;
    }

    let cancelled = false;
    setCreatingOrder(true);
    setErrorMsg(null);

    LiveApi.createPaymentOrder({ uid: user.id, planId: activePlan.id })
      .then((res) => {
        if (cancelled) return;
        setActiveOrder(res.order);
        setUtrInput('');
        void loadMyOrders();
      })
      .catch((err) => {
        if (cancelled) return;
        setErrorMsg(
          err instanceof Error ? err.message : 'Unable to generate payment QR order.'
        );
      })
      .finally(() => {
        if (!cancelled) setCreatingOrder(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, isPlayerLoggedIn, selectedPlanId, user.id]);

  if (!isOpen) return null;

  const handleSelectPlan = (planId: string) => {
    setSelectedPlanId(planId);
    setActiveOrder(null);
    setStatusNotice(null);
    setErrorMsg(null);
    setViewMode('checkout');
  };

  const handleSubmitUtr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrder) return;
    setErrorMsg(null);
    setStatusNotice(null);
    setSubmittingUtr(true);

    try {
      const res = await LiveApi.submitPaymentUtr(activeOrder.orderId, {
        uid: user.id,
        utrNumber: utrInput.trim(),
        payerUpiApp: payerApp,
        payerNote: payerNote.trim() || undefined,
      });
      setActiveOrder(res.order);
      setUtrInput('');
      setPayerNote('');
      soundEngine.playChime();
      setStatusNotice(
        `UTR ${res.order.utrNumber} submitted! Admin verification will credit your ${activePlan.title} rewards shortly.`
      );
      onNotify(
        'UPI UTR Submitted',
        `Order ${res.order.orderId} (₹${res.order.amountInr}) queued for Admin confirmation.`,
        'security'
      );
      void loadMyOrders();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not submit UTR.');
    } finally {
      setSubmittingUtr(false);
    }
  };

  const handleRefreshOrders = async () => {
    await loadMyOrders();
    try {
      const restored = await LiveApi.restoreSession(null, true);
      if (restored.ok && restored.user) {
        onUserRecordUpdated(restored.user);
      }
    } catch {
      // silent
    }
  };

  const getCategoryIcon = (cat: UpiPaymentPlan['category']) => {
    if (cat === 'vip_membership') return Crown;
    if (cat === 'premium_membership') return Gem;
    if (cat === 'platform_join') return UserCheck;
    return Coins;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl rounded-3xl max-w-5xl w-full border border-slate-200/80 dark:border-slate-700/80 shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/80 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-slate-900 text-amber-400 border border-amber-400/50 flex items-center justify-center shrink-0">
              <QrCode className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate">
                IOIS PLAY Official UPI Checkout · Coins, VIP &amp; Platform Join
              </h2>
              <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                {OFFICIAL_PAYEE_NAME} · {OFFICIAL_UPI_ID} · Player {user.shortUserId}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isPlayerLoggedIn && (
              <div className="hidden sm:flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setViewMode('checkout')}
                  className={`px-3 py-1.5 rounded-lg transition-colors ${
                    viewMode === 'checkout'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  QR Pay
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setViewMode('orders');
                    void handleRefreshOrders();
                  }}
                  className={`px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1 ${
                    viewMode === 'orders'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Receipt className="w-3.5 h-3.5" />
                  <span>Orders ({myOrders.length})</span>
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Payment Checkout"
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto overflow-x-hidden space-y-5">
          {!isPlayerLoggedIn ? (
            <div className="max-w-md mx-auto py-8 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-300 flex items-center justify-center mx-auto">
                <ShieldCheck className="w-7 h-7" />
              </div>
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                Sign In or Register Your Player ID First
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Every UPI payment to <strong>{OFFICIAL_PAYEE_NAME}</strong> ({OFFICIAL_UPI_ID}) is permanently linked to your cloud Player ID so your Coins, VIP Crown, Premium Frame, and Platform Join approval never get lost.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuth('register');
                  }}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                >
                  Create Free Player ID
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuth('login');
                  }}
                  className="px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white text-xs font-bold"
                >
                  Login to Account
                </button>
              </div>
            </div>
          ) : viewMode === 'orders' ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    My UPI Payment Orders &amp; Verified Receipts
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    All orders stay permanently synced to your cloud account.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleRefreshOrders()}
                    className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Refresh</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('checkout')}
                    className="px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                  >
                    Back to QR Checkout
                  </button>
                </div>
              </div>

              {myOrders.length === 0 ? (
                <div className="p-10 text-center rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-500">
                  No UPI orders placed yet. Switch to QR Pay to top up Coins, join Priority Pass, or upgrade to VIP/Premium!
                </div>
              ) : (
                <div className="space-y-3">
                  {myOrders.map((ord) => (
                    <div
                      key={ord.orderId}
                      className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-xs text-slate-900 dark:text-white">
                            {ord.orderId}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                              ord.status === 'approved'
                                ? 'bg-emerald-100 text-emerald-800'
                                : ord.status === 'utr_submitted'
                                ? 'bg-amber-100 text-amber-800'
                                : ord.status === 'rejected'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {ord.status.replace('_', ' ')}
                          </span>
                          <span className="font-mono font-bold text-xs text-emerald-700 dark:text-emerald-400 tabular-nums">
                            ₹{ord.amountInr}
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                          {ord.planTitle}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          {ord.utrNumber ? `UTR: ${ord.utrNumber}` : 'Awaiting UTR submission'} ·{' '}
                          {new Date(ord.createdAt).toLocaleString()}
                        </div>
                        {ord.fulfilledRewardsSummary && (
                          <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">
                            Unlocked: {ord.fulfilledRewardsSummary}
                          </div>
                        )}
                        {ord.status === 'rejected' && ord.rejectionReason && (
                          <div className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold">
                            Reason: {ord.rejectionReason}
                          </div>
                        )}
                      </div>

                      {ord.status !== 'approved' && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedPlanId(ord.planId);
                            setActiveOrder(ord);
                            setViewMode('checkout');
                          }}
                          className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-emerald-600 text-white text-xs font-bold shrink-0"
                        >
                          {ord.status === 'rejected' ? 'Resubmit UTR' : 'Open QR / UTR'}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Package Selector Strip */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Choose Package (Platform Join · Coins · VIP · Premium)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setViewMode('orders');
                      void handleRefreshOrders();
                    }}
                    className="sm:hidden text-xs font-bold text-emerald-600 dark:text-emerald-400 underline"
                  >
                    Orders ({myOrders.length})
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                  {plans.map((p) => {
                    const Icon = getCategoryIcon(p.category);
                    const isSelected = p.id === activePlan.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleSelectPlan(p.id)}
                        className={`p-2.5 rounded-2xl border text-left transition-all flex flex-col justify-between gap-1.5 ${
                          isSelected
                            ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/50 ring-2 ring-emerald-500/30'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <Icon
                            className={`w-4 h-4 ${
                              p.category === 'premium_membership'
                                ? 'text-cyan-500'
                                : p.category === 'vip_membership'
                                ? 'text-amber-500'
                                : p.category === 'platform_join'
                                ? 'text-emerald-500'
                                : 'text-amber-500'
                            }`}
                          />
                          <span className="font-mono font-extrabold text-xs text-slate-900 dark:text-white tabular-nums">
                            ₹{p.amountInr}
                          </span>
                        </div>
                        <div>
                          <div className="text-[11px] font-bold text-slate-900 dark:text-white leading-tight line-clamp-2">
                            {p.title}
                          </div>
                          <div className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400 mt-0.5">
                            {p.badge}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {statusNotice && (
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-semibold flex items-center gap-2">
                  <Sparkles className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>{statusNotice}</span>
                </div>
              )}

              {/* Split Checkout Body: Branded QR Pass + Verification Flow */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-5">
                  {creatingOrder || !activeOrder ? (
                    <div className="rounded-3xl bg-slate-900 text-white p-10 text-center space-y-3 border border-slate-800">
                      <RefreshCw className="w-7 h-7 animate-spin text-emerald-400 mx-auto" />
                      <div className="text-xs font-semibold text-slate-300">
                        Generating live IOIS PLAY UPI QR for ₹{activePlan.amountInr}...
                      </div>
                    </div>
                  ) : (
                    <BrandedIoisPlayQr
                      upiUri={activeOrder.upiUri}
                      amountInr={activeOrder.amountInr}
                      orderId={activeOrder.orderId}
                      planTitle={activePlan.title}
                    />
                  )}
                </div>

                <div className="lg:col-span-7 space-y-4">
                  {/* Plan Breakdown Card */}
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                          {activePlan.title}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {activePlan.subtitle}
                        </div>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <div className="text-lg font-black text-emerald-700 dark:text-emerald-400">
                          ₹{activePlan.amountInr}
                        </div>
                        <div className="text-[10px] text-slate-500">INR UPI Official</div>
                      </div>
                    </div>

                    <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-200">
                      {activePlan.highlights.map((h, i) => (
                        <li key={i} className="flex items-center gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Order Status & UTR Submission */}
                  {activeOrder?.status === 'approved' ? (
                    <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-700 p-5 space-y-3">
                      <div className="flex items-center gap-2.5">
                        <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <div>
                          <h4 className="text-sm font-extrabold text-emerald-900 dark:text-emerald-200">
                            Payment Verified &amp; Rewards Credited!
                          </h4>
                          <p className="text-xs text-emerald-800 dark:text-emerald-300">
                            {activeOrder.fulfilledRewardsSummary || 'Your account has been upgraded.'}
                          </p>
                        </div>
                      </div>
                      <div className="text-[11px] font-mono text-emerald-800 dark:text-emerald-300 tabular-nums">
                        Order: {activeOrder.orderId} · UTR: {activeOrder.utrNumber}
                      </div>
                    </div>
                  ) : (
                    <form
                      onSubmit={handleSubmitUtr}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4 text-emerald-600" />
                          <span>Step 2: Submit 12-Digit UTR / Ref ID After Paying</span>
                        </h4>
                        {activeOrder?.status === 'utr_submitted' && (
                          <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            <span>Verifying UTR</span>
                          </span>
                        )}
                      </div>

                      {activeOrder?.status === 'utr_submitted' && (
                        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 space-y-1">
                          <div className="font-bold">
                            UTR {activeOrder.utrNumber} is waiting for Admin verification.
                          </div>
                          <p className="text-[11px]">
                            As soon as Vikas Kumar / Admin verifies ₹{activeOrder.amountInr} on {OFFICIAL_UPI_ID}, your rewards unlock automatically in real time.
                          </p>
                        </div>
                      )}

                      {activeOrder?.status === 'rejected' && activeOrder.rejectionReason && (
                        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200">
                          <strong>Previous UTR Rejected:</strong> {activeOrder.rejectionReason}
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div>
                          <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            UPI App Used
                          </label>
                          <select
                            value={payerApp}
                            onChange={(e) => setPayerApp(e.target.value)}
                            className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                          >
                            <option value="Google Pay">Google Pay (GPay)</option>
                            <option value="PhonePe">PhonePe</option>
                            <option value="Paytm">Paytm</option>
                            <option value="BHIM UPI">BHIM UPI</option>
                            <option value="SpicePay / Bank UPI">SpicePay / Bank UPI</option>
                          </select>
                        </div>

                        <div>
                          <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            12-Digit UTR / Transaction Ref *
                          </label>
                          <input
                            type="text"
                            required
                            minLength={10}
                            maxLength={24}
                            value={utrInput}
                            onChange={(e) =>
                              setUtrInput(
                                e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')
                              )
                            }
                            placeholder="e.g. 432910847512"
                            className="w-full px-3 py-2.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                          />
                        </div>
                      </div>

                      <div className="text-xs">
                        <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Optional Note / Sender Name
                        </label>
                        <input
                          type="text"
                          value={payerNote}
                          onChange={(e) => setPayerNote(e.target.value)}
                          placeholder="e.g. Paid from Vikas / Rahul UPI"
                          className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="submit"
                          disabled={
                            submittingUtr ||
                            !activeOrder ||
                            utrInput.trim().length < 10
                          }
                          className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-extrabold transition-colors"
                        >
                          {submittingUtr
                            ? 'Submitting UTR...'
                            : activeOrder?.status === 'utr_submitted'
                            ? 'Update UTR Reference'
                            : `Submit UTR for ₹${activePlan.amountInr} Verification`}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleRefreshOrders()}
                          className="py-2.5 px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Check Status</span>
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="p-3 rounded-xl bg-slate-100/80 dark:bg-slate-800/60 text-[11px] text-slate-600 dark:text-slate-300 flex items-start gap-2">
                    <ExternalLink className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>
                      On mobile, tap <strong>Pay UPI App</strong> or <strong>Save QR PNG</strong> and scan from GPay / PhonePe / Paytm Gallery. Duplicate or invalid UTRs are automatically blocked.
                    </span>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
