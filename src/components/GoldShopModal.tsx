import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Coins,
  Copy,
  ExternalLink,
  Heart,
  History,
  MessageSquare,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import { ServerUserRecord, UpiPaymentOrder, UpiPaymentPlan, UserProfile } from '../types';
import { LiveApi, realtimeHub } from '../lib/realtimeClient';
import { soundEngine } from '../utils/sound';

interface GoldShopModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile;
  coinsBalance: number;
  playerToken: string | null;
  onApplyServerUser: (srvUser: ServerUserRecord, nextToken?: string | null) => void;
  onNotify: (title: string, message: string, type?: 'reward' | 'game' | 'social' | 'security') => void;
  onNavigateArena?: () => void;
}

interface GoldPackCardDef {
  planId: string;
  gold: number;
  amountInr: number;
  stackCount: 1 | 2 | 3 | 4 | 5;
  isChest?: boolean;
  topBadge?: string;
}

const GOLD_PACK_CARDS: GoldPackCardDef[] = [
  { planId: 'gold_shop_300', gold: 300, amountInr: 49, stackCount: 1 },
  { planId: 'gold_shop_600', gold: 600, amountInr: 99, stackCount: 2 },
  { planId: 'gold_shop_1800', gold: 1800, amountInr: 299, stackCount: 3 },
  { planId: 'gold_shop_3000', gold: 3000, amountInr: 499, stackCount: 4 },
  { planId: 'gold_shop_10000', gold: 10000, amountInr: 1299, stackCount: 5 },
  {
    planId: 'gold_shop_50000',
    gold: 50000,
    amountInr: 5999,
    stackCount: 5,
    isChest: true,
    topBadge: 'Gift Broadcast',
  },
];

const OFFICIAL_UPI_DISPLAY = '8877490845@spicepay';
const OFFICIAL_PAYEE_DISPLAY = 'Vikas Kumar';

const GoldCoinGraphic: React.FC<{ stackCount: 1 | 2 | 3 | 4 | 5; isChest?: boolean }> = ({
  stackCount,
  isChest,
}) => {
  if (isChest) {
    return (
      <svg viewBox="0 0 92 64" className="w-20 h-14 drop-shadow-md" aria-hidden="true">
        <defs>
          <linearGradient id="chestLid" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#A855F7" />
            <stop offset="100%" stopColor="#6D28D9" />
          </linearGradient>
          <linearGradient id="goldCoinGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFF08A" />
            <stop offset="55%" stopColor="#FBBF24" />
            <stop offset="100%" stopColor="#D97706" />
          </linearGradient>
        </defs>
        <path d="M22 18 C22 8, 74 8, 74 22 L66 36 L26 32 Z" fill="url(#chestLid)" stroke="#FCD34D" strokeWidth="2.5" />
        <rect x="22" y="26" width="48" height="26" rx="6" fill="#581C87" stroke="#FBBF24" strokeWidth="2.5" />
        <ellipse cx="44" cy="28" rx="18" ry="6" fill="#FDE047" />
        <circle cx="38" cy="24" r="6" fill="url(#goldCoinGrad)" stroke="#B45309" strokeWidth="1.2" />
        <circle cx="49" cy="22" r="6.5" fill="url(#goldCoinGrad)" stroke="#B45309" strokeWidth="1.2" />
        <circle cx="58" cy="26" r="5.5" fill="url(#goldCoinGrad)" stroke="#B45309" strokeWidth="1.2" />
        <circle cx="24" cy="48" r="6.5" fill="url(#goldCoinGrad)" stroke="#B45309" strokeWidth="1.4" />
        <circle cx="34" cy="51" r="6" fill="url(#goldCoinGrad)" stroke="#B45309" strokeWidth="1.4" />
        <circle cx="67" cy="49" r="6" fill="url(#goldCoinGrad)" stroke="#B45309" strokeWidth="1.4" />
        <path d="M12 16 L14 10 L16 16 L22 18 L16 20 L14 26 L12 20 L6 18 Z" fill="#FEF08A" />
        <circle cx="80" cy="14" r="2.2" fill="#FEF08A" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 84 60" className="w-16 h-12 drop-shadow-md" aria-hidden="true">
      <defs>
        <linearGradient id="coinRim" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="50%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
        <linearGradient id="coinFace" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFF7AE" />
          <stop offset="65%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#EA580C" />
        </linearGradient>
      </defs>
      {/* Background coin stacks for higher denominations */}
      {stackCount >= 3 && (
        <g transform="translate(-14, 7)">
          <ellipse cx="38" cy="36" rx="13" ry="6" fill="#D97706" />
          <ellipse cx="38" cy="32" rx="13" ry="6" fill="#FBBF24" stroke="#B45309" strokeWidth="1" />
          {stackCount >= 4 && (
            <ellipse cx="38" cy="27" rx="13" ry="6" fill="#FDE047" stroke="#B45309" strokeWidth="1" />
          )}
          {stackCount >= 5 && (
            <ellipse cx="38" cy="22" rx="13" ry="6" fill="#FEF08A" stroke="#B45309" strokeWidth="1" />
          )}
        </g>
      )}
      {stackCount >= 2 && (
        <g transform="translate(10, 8)">
          <ellipse cx="38" cy="35" rx="13" ry="6" fill="#B45309" />
          <ellipse cx="38" cy="31" rx="13" ry="6" fill="#FBBF24" stroke="#B45309" strokeWidth="1" />
          {stackCount >= 5 && (
            <ellipse cx="38" cy="26" rx="13" ry="6" fill="#FDE047" stroke="#B45309" strokeWidth="1" />
          )}
        </g>
      )}
      {/* Primary shiny front Gold Coin */}
      <g transform={stackCount === 1 ? 'translate(0, 0)' : 'translate(4, -2)'}>
        <circle cx="42" cy="30" r="17" fill="url(#coinRim)" />
        <circle cx="42" cy="30" r="13.5" fill="url(#coinFace)" stroke="#FEF9C3" strokeWidth="1.2" />
        <path
          d="M42 21 L44.6 27.4 L51 30 L44.6 32.6 L42 39 L39.4 32.6 L33 30 L39.4 27.4 Z"
          fill="#FFFBEB"
        />
      </g>
      {/* Sparkles */}
      <path d="M16 18 L17.3 14 L18.6 18 L22.5 19.3 L18.6 20.6 L17.3 24.5 L16 20.6 L12 19.3 Z" fill="#FEF9C3" opacity="0.9" />
      <circle cx="67" cy="17" r="2" fill="#FEF9C3" opacity="0.9" />
    </svg>
  );
};

export const GoldShopModal: React.FC<GoldShopModalProps> = ({
  isOpen,
  onClose,
  user,
  coinsBalance,
  playerToken,
  onApplyServerUser,
  onNotify,
}) => {
  const [view, setView] = useState<'shop' | 'checkout' | 'orders'>('shop');
  const [plans, setPlans] = useState<UpiPaymentPlan[]>([]);
  const [upiInfo, setUpiInfo] = useState({
    upiId: OFFICIAL_UPI_DISPLAY,
    payeeName: OFFICIAL_PAYEE_DISPLAY,
  });
  const [myOrders, setMyOrders] = useState<UpiPaymentOrder[]>([]);
  const [activeOrder, setActiveOrder] = useState<UpiPaymentOrder | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [creatingPlanId, setCreatingPlanId] = useState<string | null>(null);
  const [utrInput, setUtrInput] = useState('');
  const [payerApp, setPayerApp] = useState('PhonePe');
  const [payerNote, setPayerNote] = useState('');
  const [submittingUtr, setSubmittingUtr] = useState(false);
  const [syncingUser, setSyncingUser] = useState(false);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const loadShopData = useCallback(async () => {
    try {
      const [plansRes, ordersRes] = await Promise.all([
        LiveApi.getPaymentPlans(),
        LiveApi.getMyPaymentOrders(user.id),
      ]);
      if (plansRes?.plans) setPlans(plansRes.plans);
      if (plansRes?.upiId || plansRes?.payeeName) {
        setUpiInfo({
          upiId: plansRes.upiId || OFFICIAL_UPI_DISPLAY,
          payeeName: plansRes.payeeName || OFFICIAL_PAYEE_DISPLAY,
        });
      }
      if (ordersRes?.orders) {
        setMyOrders(ordersRes.orders);
        setActiveOrder((prev) =>
          prev ? ordersRes.orders.find((o) => o.orderId === prev.orderId) || prev : prev
        );
      }
    } catch {
      // ignore transient fetch errors
    }
  }, [user.id]);

  const syncLiveBalanceFromServer = useCallback(async () => {
    setSyncingUser(true);
    try {
      const res = await LiveApi.restoreSession(playerToken, true);
      if (res.ok && res.user) {
        onApplyServerUser(res.user, undefined);
      }
    } catch {
      // ignore
    } finally {
      setSyncingUser(false);
    }
  }, [playerToken, onApplyServerUser]);

  const activeOrderRef = useRef<UpiPaymentOrder | null>(activeOrder);
  activeOrderRef.current = activeOrder;
  const loadShopDataRef = useRef(loadShopData);
  loadShopDataRef.current = loadShopData;
  const syncLiveBalanceRef = useRef(syncLiveBalanceFromServer);
  syncLiveBalanceRef.current = syncLiveBalanceFromServer;

  const hasPendingOrder = useMemo(
    () => myOrders.some((o) => o.status === 'utr_submitted' || o.status === 'pending_payment'),
    [myOrders]
  );

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setStatusBanner(null);
    void loadShopDataRef.current();
  }, [isOpen, user.id]);

  // Generate real scannable UPI QR code whenever activeOrder changes
  useEffect(() => {
    if (!activeOrder?.upiUri) {
      setQrDataUrl('');
      return;
    }
    let cancelled = false;
    void QRCode.toDataURL(activeOrder.upiUri, {
      width: 240,
      margin: 2,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [activeOrder?.upiUri]);

  // Real-time WebSocket auto-credit listener + fallback smart polling while waiting on payment verification
  useEffect(() => {
    if (!isOpen) return;

    const handleVerifiedApproval = (orderId: string, summary?: string) => {
      soundEngine.playCashSound();
      try {
        confetti({ particleCount: 70, spread: 75, origin: { y: 0.6 } });
      } catch {
        // silent
      }
      setStatusBanner(
        `Payment Verified (${orderId})! ${summary || 'Gold Coins & benefits credited to your profile!'}`
      );
      void loadShopDataRef.current();
      void syncLiveBalanceRef.current();
    };

    const unsub = realtimeHub.subscribe((msg) => {
      if (msg.type === 'payments:update' && msg.payload) {
        const p = msg.payload as {
          orderId?: string;
          uid?: string;
          status?: string;
          fulfilledRewardsSummary?: string;
        };
        if (p.uid === user.id) {
          void loadShopDataRef.current();
          if (p.status === 'approved') {
            handleVerifiedApproval(p.orderId || '', p.fulfilledRewardsSummary);
          }
        }
      }
    });

    const pollTimer = hasPendingOrder
      ? window.setInterval(() => {
          void LiveApi.getMyPaymentOrders(user.id)
            .then((res) => {
              const currentActive = activeOrderRef.current;
              const prevActiveStatus = currentActive?.status;
              setMyOrders(res.orders || []);
              if (currentActive) {
                const updated = (res.orders || []).find(
                  (o) => o.orderId === currentActive.orderId
                );
                if (updated) {
                  setActiveOrder(updated);
                  if (prevActiveStatus !== 'approved' && updated.status === 'approved') {
                    handleVerifiedApproval(updated.orderId, updated.fulfilledRewardsSummary);
                  }
                }
              }
            })
            .catch(() => {});
        }, 4500)
      : null;

    return () => {
      unsub();
      if (pollTimer) window.clearInterval(pollTimer);
    };
  }, [isOpen, user.id, hasPendingOrder]);

  const pendingOrdersCount = useMemo(
    () => myOrders.filter((o) => o.status === 'utr_submitted' || o.status === 'pending_payment').length,
    [myOrders]
  );

  if (!isOpen) return null;

  const handleSelectPack = async (pack: GoldPackCardDef) => {
    setErrorMsg(null);
    setStatusBanner(null);
    setCreatingPlanId(pack.planId);
    soundEngine.playClick();
    try {
      const res = await LiveApi.createPaymentOrder({
        uid: user.id,
        planId: pack.planId,
      });
      setActiveOrder(res.order);
      setUtrInput(res.order.utrNumber || '');
      setPayerNote('');
      setMyOrders((prev) => [res.order, ...prev.filter((o) => o.orderId !== res.order.orderId)]);
      setView('checkout');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to start Gold recharge order. Please sign in again.'
      );
    } finally {
      setCreatingPlanId(null);
    }
  };

  const handleSubmitUtr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrder) return;
    setErrorMsg(null);
    const cleaned = utrInput.trim().replace(/[\s-]+/g, '').toUpperCase();
    if (!/^[A-Z0-9]{10,24}$/.test(cleaned)) {
      setErrorMsg('Please enter a valid 10-24 character UPI UTR / Ref number (usually 12 digits).');
      return;
    }
    setSubmittingUtr(true);
    try {
      const res = await LiveApi.submitPaymentUtr(activeOrder.orderId, {
        uid: user.id,
        utrNumber: cleaned,
        payerUpiApp: payerApp,
        payerNote: payerNote.trim() || undefined,
      });
      setActiveOrder(res.order);
      setMyOrders((prev) =>
        prev.map((o) => (o.orderId === res.order.orderId ? res.order : o))
      );
      soundEngine.playChime();
      setStatusBanner(
        `UTR ${cleaned} submitted! Coins will be auto-credited to your profile as soon as Admin verifies payment.`
      );
      onNotify(
        'UTR Sent for Verification',
        `Order ${res.order.orderId} (₹${res.order.amountInr}) is in the Admin queue. Zero coins added before verification.`,
        'security'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not submit UTR.');
    } finally {
      setSubmittingUtr(false);
    }
  };

  const handleCopyUpi = () => {
    void navigator.clipboard.writeText(upiInfo.upiId);
    setCopiedUpi(true);
    soundEngine.playClick();
    window.setTimeout(() => setCopiedUpi(false), 1800);
  };

  const getPlanDetails = (planId: string) => plans.find((p) => p.id === planId);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-slate-950/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Gold Shop"
    >
      <div className="coin-flip-popup-card w-full h-full sm:h-auto sm:max-h-[92dvh] sm:max-w-[460px] bg-white dark:bg-slate-900 sm:rounded-3xl overflow-hidden flex flex-col border-0 sm:border sm:border-slate-200 dark:sm:border-slate-800 shadow-2xl">
        {/* Screenshot-Matched Header */}
        <div className="shrink-0 bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 px-3 sm:px-4 h-14 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              if (view === 'shop') {
                onClose();
              } else {
                setView('shop');
                setErrorMsg(null);
              }
            }}
            aria-label={view === 'shop' ? 'Close Gold Shop' : 'Back to Gold Shop'}
            className="w-9 h-9 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>

          <h2 className="text-[17px] font-bold text-slate-900 dark:text-white tracking-tight">
            {view === 'checkout'
              ? 'UPI Payment Checkout'
              : view === 'orders'
              ? 'My Recharge Orders'
              : 'Gold Shop'}
          </h2>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setView(view === 'orders' ? 'shop' : 'orders');
              void loadShopData();
            }}
            className="relative inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-200"
          >
            <History className="w-3.5 h-3.5" />
            <span>{view === 'orders' ? 'Shop' : 'Orders'}</span>
            {pendingOrdersCount > 0 && (
              <span className="w-4 h-4 rounded-full bg-amber-500 text-slate-950 text-[10px] font-black flex items-center justify-center">
                {pendingOrdersCount}
              </span>
            )}
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 pb-6 pt-3 space-y-4">
          {/* Screenshot-Matched Balance Row */}
          <div className="flex items-center justify-between py-1">
            <span className="text-[15px] font-semibold text-slate-800 dark:text-slate-200">
              Balance:
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void syncLiveBalanceFromServer()}
                title="Refresh Live Gold Balance"
                className="p-1 rounded-full text-slate-400 hover:text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/40"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncingUser ? 'animate-spin text-amber-500' : ''}`} />
              </button>
              <span className="inline-flex items-center gap-1.5 text-[15px] font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                <span className="w-5 h-5 rounded-full bg-gradient-to-b from-amber-300 to-amber-500 border border-amber-600/40 flex items-center justify-center text-white shadow-xs">
                  <Sparkles className="w-3 h-3" />
                </span>
                <span>{coinsBalance.toLocaleString()}</span>
              </span>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-xs font-semibold text-rose-700 dark:text-rose-200 flex items-start gap-2">
              <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {statusBanner && (
            <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-700 dark:text-emerald-200 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{statusBanner}</span>
            </div>
          )}

          {view === 'shop' && (
            <>
              {/* Screenshot-Matched "First Recharge Benefits" Banner Card */}
              <div className="relative rounded-2xl overflow-hidden bg-gradient-to-br from-[#23C6FF] via-[#1FB6FF] to-[#32DCFF] p-3.5 text-white shadow-lg shadow-sky-500/20">
                {/* Soft cyan sparkles background */}
                <div className="absolute -right-6 -top-6 w-28 h-28 rounded-full bg-white/15 blur-xl pointer-events-none" />
                <div className="relative z-10 pr-20">
                  <div className="text-[18px] font-black leading-tight tracking-tight drop-shadow-xs">
                    First Recharge Benefits
                  </div>
                  <div className="text-[12px] font-bold text-white/95 mt-0.5">
                    Worth 1400 Gold!
                  </div>

                  {/* 4 Benefit Tiles Row */}
                  <div className="grid grid-cols-4 gap-1.5 mt-3">
                    {[
                      {
                        label: 'Gold',
                        badge: 'x600',
                        icon: <Coins className="w-4 h-4 text-amber-400" />,
                        bg: 'bg-sky-600/35',
                      },
                      {
                        label: 'Visitor Logbook',
                        badge: '30d',
                        icon: <BookOpen className="w-4 h-4 text-amber-200" />,
                        bg: 'bg-sky-600/35',
                      },
                      {
                        label: 'Love U',
                        badge: 'x5',
                        icon: <Heart className="w-4 h-4 text-rose-400 fill-rose-400" />,
                        bg: 'bg-sky-600/35',
                      },
                      {
                        label: 'RGN Chat Bubbles',
                        badge: '1d',
                        icon: <MessageSquare className="w-4 h-4 text-pink-200" />,
                        bg: 'bg-sky-600/35',
                      },
                    ].map((perk) => (
                      <div key={perk.label} className="flex flex-col items-center text-center gap-1 min-w-0">
                        <div
                          className={`relative w-full aspect-square max-w-[54px] rounded-xl ${perk.bg} border border-white/25 backdrop-blur-xs flex items-center justify-center shadow-inner overflow-hidden`}
                        >
                          {perk.icon}
                        </div>
                        <span className="px-1.5 py-0.5 rounded-full bg-amber-300 text-slate-900 text-[8.5px] font-black leading-none shadow-xs">
                          {perk.badge}
                        </span>
                        <span className="text-[9px] font-bold leading-tight text-white/95 line-clamp-2 max-w-full">
                          {perk.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Friendly IOIS Mascot on Right */}
                <div className="absolute right-1.5 bottom-6 w-20 h-24 pointer-events-none select-none flex items-end justify-center">
                  <svg viewBox="0 0 90 104" className="w-full h-full drop-shadow-md">
                    <path d="M24 24 Q20 12 31 18" stroke="#E0F7FF" strokeWidth="5" fill="none" strokeLinecap="round" />
                    <path d="M62 24 Q66 12 55 18" stroke="#E0F7FF" strokeWidth="5" fill="none" strokeLinecap="round" />
                    <rect x="20" y="20" width="46" height="44" rx="20" fill="#7BE3FF" stroke="#FFFFFF" strokeWidth="2.5" />
                    <rect x="27" y="29" width="32" height="19" rx="9" fill="#0F172A" />
                    <path d="M33 38 L39 36 L33 41" stroke="#FFFFFF" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                    <circle cx="51" cy="38" r="3" fill="#FFFFFF" />
                    <path d="M39 43 Q43 46 47 43" stroke="#FFFFFF" strokeWidth="2" fill="none" strokeLinecap="round" />
                    {/* Gift Box */}
                    <path d="M18 58 L68 58 L62 94 L24 94 Z" fill="#FDBA74" stroke="#FFFBEB" strokeWidth="2" />
                    <rect x="38" y="58" width="10" height="36" fill="#FB7185" />
                    <text x="43" y="88" textAnchor="middle" fill="#FFFFFF" fontSize="9" fontWeight="900">
                      RGN
                    </text>
                  </svg>
                </div>

                {/* Bottom eligibility strip */}
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/25 backdrop-blur-xs text-[10px] font-bold text-white">
                    {user.firstRechargeClaimed ? (
                      <>
                        <CheckCircle2 className="w-3 h-3" />
                        <span>First Recharge Benefits Unlocked</span>
                      </>
                    ) : (
                      <span>Recharge 600 Gold or more to get it</span>
                    )}
                  </span>
                </div>
              </div>

              {/* Screenshot-Matched 3x2 Coral-Orange Gold Pack Grid */}
              <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                {GOLD_PACK_CARDS.map((pack) => {
                  const busy = creatingPlanId === pack.planId;
                  return (
                    <button
                      key={pack.planId}
                      type="button"
                      onClick={() => void handleSelectPack(pack)}
                      disabled={Boolean(creatingPlanId)}
                      className="group relative rounded-2xl bg-gradient-to-b from-[#FF8446] via-[#FF5E3A] to-[#FF4A4E] p-2.5 pt-3 pb-3 text-white flex flex-col items-center justify-between shadow-lg shadow-orange-500/20 hover:brightness-105 active:translate-y-0.5 transition-all min-h-[144px] border border-orange-300/30"
                    >
                      {pack.topBadge && (
                        <span className="absolute -top-0.5 left-1.5 px-2 py-0.5 rounded-br-xl rounded-tl-xl bg-amber-100 text-[#C2410C] text-[9px] font-black leading-tight shadow-xs max-w-[78px] text-left">
                          {pack.topBadge}
                        </span>
                      )}

                      <div className="flex-1 flex items-center justify-center pt-1">
                        <GoldCoinGraphic stackCount={pack.stackCount} isChest={pack.isChest} />
                      </div>

                      <div className="text-[13px] font-extrabold tracking-tight mt-1 mb-2 drop-shadow-xs">
                        {pack.gold} Gold
                      </div>

                      <span className="w-full py-1.5 rounded-full bg-white text-[#FF5E3A] font-extrabold text-[13px] shadow-sm group-hover:scale-[1.03] transition-transform">
                        {busy ? 'Opening...' : `₹${pack.amountInr}`}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Direct Official UPI Info Strip */}
              <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/80 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11px] font-extrabold text-amber-800 dark:text-amber-300 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>Official Verified UPI Address ({upiInfo.payeeName})</span>
                  </div>
                  <div className="text-xs font-mono font-bold text-slate-900 dark:text-white truncate mt-0.5">
                    {upiInfo.upiId}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCopyUpi}
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-700 text-[11px] font-bold text-slate-800 dark:text-amber-200"
                >
                  {copiedUpi ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedUpi ? 'Copied' : 'Copy'}</span>
                </button>
              </div>

              {/* Screenshot-Matched 3 Numbered Recharge Terms */}
              <ol className="space-y-1.5 text-[11px] leading-relaxed text-slate-400 dark:text-slate-400 pt-1">
                <li>
                  1. If you encounter recharge issues such as gold coins not arriving immediately, please check My Recharge Orders or contact customer support.
                </li>
                <li>
                  2. Private trading of Gold and recharge through unofficial channels are prohibited. Only verified UPI payments to {upiInfo.upiId} ({upiInfo.payeeName}) are credited after Admin UTR verification.
                </li>
                <li>
                  3. If you are under 18, please obtain consent from your legal guardian (e.g., your parents) before making a purchase. Please spend responsibly.
                </li>
              </ol>
            </>
          )}

          {view === 'checkout' && activeOrder && (
            <div className="space-y-4">
              {/* Order Header Summary */}
              <div className="p-3.5 rounded-2xl bg-gradient-to-r from-[#FF7A45] to-[#FF4A4E] text-white flex items-center justify-between gap-3 shadow-md">
                <div>
                  <div className="text-[11px] font-bold uppercase opacity-90">
                    Order #{activeOrder.orderId}
                  </div>
                  <div className="text-lg font-black">{activeOrder.planTitle}</div>
                  {(() => {
                    const p = getPlanDetails(activeOrder.planId);
                    if (!p) return null;
                    return (
                      <div className="text-xs font-semibold text-white/95 mt-0.5">
                        +{p.coinsGrant.toLocaleString()} Gold
                        {p.coinsGrant >= 600 && !user.firstRechargeClaimed
                          ? ' + 600 First Recharge Bonus Gold!'
                          : ''}
                      </div>
                    );
                  })()}
                </div>
                <div className="px-3.5 py-2 rounded-2xl bg-white text-[#FF5E3A] font-black text-lg shrink-0">
                  ₹{activeOrder.amountInr}
                </div>
              </div>

              {/* Approval Status Badge */}
              <div
                className={`p-3 rounded-2xl border flex items-center justify-between gap-2 text-xs font-bold ${
                  activeOrder.status === 'approved'
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                    : activeOrder.status === 'rejected'
                    ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
                    : activeOrder.status === 'utr_submitted'
                    ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200'
                    : 'bg-sky-50 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800 text-sky-800 dark:text-sky-200'
                }`}
              >
                <div className="flex items-center gap-2">
                  {activeOrder.status === 'approved' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : activeOrder.status === 'rejected' ? (
                    <XCircle className="w-4 h-4 shrink-0" />
                  ) : (
                    <Clock className="w-4 h-4 shrink-0" />
                  )}
                  <span>
                    {activeOrder.status === 'approved'
                      ? 'Verified & Credited to Profile!'
                      : activeOrder.status === 'rejected'
                      ? `Rejected: ${activeOrder.rejectionReason || 'Check UTR'}`
                      : activeOrder.status === 'utr_submitted'
                      ? 'UTR Submitted — Awaiting Admin Verification (Coins Held Until Verified)'
                      : 'Step 1: Pay via UPI QR & Submit UTR Below (Zero Credit Before Verification)'}
                  </span>
                </div>
              </div>

              {activeOrder.status !== 'approved' && (
                <>
                  {/* QR + Payee Card */}
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex flex-col items-center text-center space-y-3">
                    <div className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                      Scan &amp; Pay ₹{activeOrder.amountInr} to {activeOrder.payeeName || OFFICIAL_PAYEE_DISPLAY}
                    </div>
                    {qrDataUrl ? (
                      <div className="p-2.5 rounded-2xl bg-white shadow-sm border border-slate-200">
                        <img
                          src={qrDataUrl}
                          alt={`UPI QR Code for ${activeOrder.upiId}`}
                          className="w-44 h-44 object-contain"
                        />
                      </div>
                    ) : (
                      <div className="w-44 h-44 rounded-2xl bg-slate-200 dark:bg-slate-700 animate-pulse flex items-center justify-center text-xs text-slate-500">
                        Generating QR...
                      </div>
                    )}

                    <div className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
                      <div className="text-left min-w-0">
                        <div className="text-[10px] font-bold uppercase text-slate-400">
                          UPI ID ({activeOrder.payeeName || OFFICIAL_PAYEE_DISPLAY})
                        </div>
                        <div className="text-xs font-mono font-extrabold text-slate-900 dark:text-white truncate">
                          {activeOrder.upiId || OFFICIAL_UPI_DISPLAY}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyUpi}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1 shrink-0"
                      >
                        {copiedUpi ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedUpi ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>

                    <a
                      href={activeOrder.upiUri}
                      className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-md"
                    >
                      <Smartphone className="w-4 h-4" />
                      <span>Pay ₹{activeOrder.amountInr} via UPI App</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  {/* Step 2: UTR Verification Form */}
                  <form onSubmit={handleSubmitUtr} className="space-y-3 p-4 rounded-2xl bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                    <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                      Step 2: Submit UPI UTR / Reference Number
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                          UPI App Used
                        </label>
                        <select
                          value={payerApp}
                          onChange={(e) => setPayerApp(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold text-slate-900 dark:text-white"
                        >
                          <option value="PhonePe">PhonePe</option>
                          <option value="Google Pay">Google Pay</option>
                          <option value="Paytm">Paytm</option>
                          <option value="BHIM / SpicePay">BHIM / SpicePay</option>
                          <option value="Other UPI">Other UPI App</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                          Player ID (Credit Target)
                        </label>
                        <input
                          type="text"
                          readOnly
                          value={user.shortUserId}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900/70 text-xs font-mono font-bold text-slate-600 dark:text-slate-300"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                        12-Digit UTR / Transaction Ref ID
                      </label>
                      <input
                        type="text"
                        required
                        value={utrInput}
                        onChange={(e) => setUtrInput(e.target.value.toUpperCase())}
                        placeholder="e.g. 512345678901"
                        maxLength={24}
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-400"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                        Optional Payer Note
                      </label>
                      <input
                        type="text"
                        value={payerNote}
                        onChange={(e) => setPayerNote(e.target.value)}
                        placeholder="Paid from my UPI account"
                        maxLength={120}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submittingUtr}
                      className="w-full py-3 rounded-xl bg-gradient-to-r from-[#FF7A45] to-[#FF4A4E] hover:brightness-105 text-white text-xs font-extrabold shadow-lg shadow-orange-500/20 disabled:opacity-60"
                    >
                      {submittingUtr
                        ? 'Submitting UTR...'
                        : activeOrder.status === 'utr_submitted'
                        ? 'Update UTR & Keep in Verification Queue'
                        : 'Submit UTR for Admin Verification'}
                    </button>
                  </form>
                </>
              )}

              <button
                type="button"
                onClick={() => setView('shop')}
                className="w-full py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to All Gold Packs</span>
              </button>
            </div>
          )}

          {view === 'orders' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-xs font-extrabold text-slate-700 dark:text-slate-200">
                  Payment Verification History ({myOrders.length})
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void loadShopData();
                    void syncLiveBalanceFromServer();
                  }}
                  className="text-[11px] font-bold text-sky-600 dark:text-sky-400 inline-flex items-center gap-1"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Sync Status</span>
                </button>
              </div>

              {myOrders.length === 0 ? (
                <div className="p-8 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 text-center space-y-2">
                  <Coins className="w-8 h-8 text-amber-400 mx-auto" />
                  <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
                    No Gold recharge orders yet.
                  </div>
                  <button
                    type="button"
                    onClick={() => setView('shop')}
                    className="px-4 py-2 rounded-xl bg-[#FF5E3A] text-white text-xs font-extrabold"
                  >
                    Browse Gold Packs
                  </button>
                </div>
              ) : (
                myOrders.map((ord) => (
                  <div
                    key={ord.orderId}
                    className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                          {ord.planTitle}
                        </div>
                        <div className="text-[10px] font-mono text-slate-500">
                          {ord.orderId} · {new Date(ord.createdAt).toLocaleString()}
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-black text-[#FF5E3A]">
                        ₹{ord.amountInr}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                          ord.status === 'approved'
                            ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                            : ord.status === 'rejected'
                            ? 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300'
                            : ord.status === 'utr_submitted'
                            ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                            : 'bg-sky-100 dark:bg-sky-950 text-sky-700 dark:text-sky-300'
                        }`}
                      >
                        {ord.status === 'approved'
                          ? 'Verified & Credited'
                          : ord.status === 'rejected'
                          ? 'Rejected'
                          : ord.status === 'utr_submitted'
                          ? 'Pending Admin Verify'
                          : 'Awaiting Payment'}
                      </span>
                      {ord.utrNumber && (
                        <span className="text-[10px] font-mono text-slate-500">
                          UTR: <strong>{ord.utrNumber}</strong>
                        </span>
                      )}
                    </div>

                    {ord.fulfilledRewardsSummary && (
                      <div className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                        {ord.fulfilledRewardsSummary}
                      </div>
                    )}
                    {ord.rejectionReason && (
                      <div className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                        Reason: {ord.rejectionReason}
                      </div>
                    )}

                    {ord.status !== 'approved' && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveOrder(ord);
                          setUtrInput(ord.utrNumber || '');
                          setView('checkout');
                        }}
                        className="w-full py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-extrabold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700"
                      >
                        {ord.status === 'rejected' ? 'Re-submit UTR' : 'View QR / Submit UTR'}
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
