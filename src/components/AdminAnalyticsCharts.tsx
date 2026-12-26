import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Coins, IndianRupee, TrendingUp, Users } from 'lucide-react';
import type { ServerUserRecord, UpiPaymentOrder } from '../types';

interface AdminAnalyticsChartsProps {
  serverUsers: ServerUserRecord[];
  paymentOrders: UpiPaymentOrder[];
}

function toDayKey(raw?: string): string {
  if (!raw) return '';
  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

export const AdminAnalyticsCharts: React.FC<AdminAnalyticsChartsProps> = ({
  serverUsers,
  paymentOrders,
}) => {
  const analytics = useMemo(() => {
    const totalCoins = serverUsers.reduce((sum, u) => sum + (Number(u.coinsBalance) || 0), 0);
    const totalCharm = serverUsers.reduce((sum, u) => sum + (Number(u.charmPoints) || 0), 0);
    const approvedOrders = paymentOrders.filter((o) => o.status === 'approved');
    const pendingOrders = paymentOrders.filter(
      (o) => o.status === 'utr_submitted' || o.status === 'pending_payment'
    );
    const rejectedOrders = paymentOrders.filter((o) => o.status === 'rejected');

    const approvedRevenueInr = approvedOrders.reduce((s, o) => s + (Number(o.amountInr) || 0), 0);
    const pendingRevenueInr = pendingOrders.reduce((s, o) => s + (Number(o.amountInr) || 0), 0);
    const verifiedPlayers = serverUsers.filter((u) => u.kycStatus === 'verified').length;

    // Daily cumulative signups curve (sorted by actual joinedDate)
    const sortedUsers = [...serverUsers]
      .filter((u) => u.joinedDate)
      .sort((a, b) => new Date(a.joinedDate).getTime() - new Date(b.joinedDate).getTime());

    const signupMap = new Map<string, number>();
    for (const u of sortedUsers) {
      const key = toDayKey(u.joinedDate) || 'Unknown';
      signupMap.set(key, (signupMap.get(key) || 0) + 1);
    }

    let runningTotal = 0;
    const signupSeries = Array.from(signupMap.entries())
      .slice(-12)
      .map(([day, count]) => {
        runningTotal += count;
        return { day, newPlayers: count, totalPlayers: runningTotal };
      });

    // Revenue status bar chart
    const revenueSeries = [
      {
        label: 'Approved',
        amount: approvedRevenueInr,
        orders: approvedOrders.length,
        color: '#10b981',
      },
      {
        label: 'Pending',
        amount: pendingRevenueInr,
        orders: pendingOrders.length,
        color: '#f59e0b',
      },
      {
        label: 'Rejected',
        amount: rejectedOrders.reduce((s, o) => s + (Number(o.amountInr) || 0), 0),
        orders: rejectedOrders.length,
        color: '#f43f5e',
      },
    ];

    // Top 6 players by coin balance
    const topCoinsSeries = [...serverUsers]
      .sort((a, b) => (Number(b.coinsBalance) || 0) - (Number(a.coinsBalance) || 0))
      .slice(0, 6)
      .map((u) => ({
        name: u.shortUserId || u.name.slice(0, 10),
        coins: Number(u.coinsBalance) || 0,
        charm: Number(u.charmPoints) || 0,
      }));

    // Membership tier pie chart
    const freeCount = serverUsers.filter(
      (u) => !u.membershipTier || u.membershipTier === 'FREE'
    ).length;
    const vipCount = serverUsers.filter((u) => u.membershipTier === 'VIP').length;
    const premiumCount = serverUsers.filter((u) => u.membershipTier === 'PREMIUM').length;
    const tierSeries = [
      { name: 'FREE', value: freeCount, color: '#64748b' },
      { name: 'VIP', value: vipCount, color: '#8b5cf6' },
      { name: 'PREMIUM', value: premiumCount, color: '#f59e0b' },
    ].filter((t) => t.value > 0);

    return {
      totalCoins,
      totalCharm,
      approvedRevenueInr,
      pendingRevenueInr,
      verifiedPlayers,
      signupSeries,
      revenueSeries,
      topCoinsSeries,
      tierSeries,
    };
  }, [serverUsers, paymentOrders]);

  return (
    <div className="space-y-5">
      {/* Live KPI Summary Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="iois-card p-4 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <span>Approved Revenue</span>
            <IndianRupee className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400">
            ₹{analytics.approvedRevenueInr.toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold">
            ₹{analytics.pendingRevenueInr.toLocaleString('en-IN')} pending review
          </div>
        </div>

        <div className="iois-card p-4 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <span>Total Gold Coins</span>
            <Coins className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-black font-mono text-amber-600 dark:text-amber-400">
            {analytics.totalCoins.toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">
            {analytics.totalCharm.toLocaleString('en-IN')} total charm points
          </div>
        </div>

        <div className="iois-card p-4 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <span>Registered Players</span>
            <Users className="w-4 h-4 text-sky-500" />
          </div>
          <div className="text-2xl font-black font-mono text-slate-900 dark:text-white">
            {serverUsers.length}
          </div>
          <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
            {analytics.verifiedPlayers} KYC verified
          </div>
        </div>

        <div className="iois-card p-4 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <span>UPI Orders</span>
            <TrendingUp className="w-4 h-4 text-violet-500" />
          </div>
          <div className="text-2xl font-black font-mono text-slate-900 dark:text-white">
            {paymentOrders.length}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">
            Live synced records
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 1. Signups Growth Chart */}
        <div className="iois-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-500" />
                <span>Player Signups Growth</span>
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Actual registered player count grouped by joining date
              </p>
            </div>
          </div>
          {analytics.signupSeries.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-400">
              No player signup records yet.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={analytics.signupSeries} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="rgnSignupGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.38} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                  <XAxis dataKey="day" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: 'rgba(16,185,129,0.4)',
                      borderRadius: 12,
                      fontSize: 11,
                      color: '#f8fafc',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="totalPlayers"
                    name="Total Players"
                    stroke="#10b981"
                    strokeWidth={2.5}
                    fill="url(#rgnSignupGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* 2. UPI Revenue Status Breakdown */}
        <div className="iois-card p-5 space-y-3">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <IndianRupee className="w-4 h-4 text-amber-500" />
              <span>UPI Revenue Breakdown (₹)</span>
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Approved, pending review, and rejected coin purchase totals
            </p>
          </div>
          {paymentOrders.length === 0 ? (
            <div className="h-56 flex flex-col items-center justify-center text-xs text-slate-400 gap-1">
              <BarChart3 className="w-7 h-7 opacity-40" />
              <span>No UPI coin purchase orders recorded yet.</span>
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.revenueSeries} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} />
                  <Tooltip
                    formatter={(val: unknown) => [`₹${Number(val || 0).toLocaleString('en-IN')}`, 'Amount']}
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: 'rgba(245,158,11,0.45)',
                      borderRadius: 12,
                      fontSize: 11,
                      color: '#f8fafc',
                    }}
                  />
                  <Bar dataKey="amount" radius={[8, 8, 0, 0]}>
                    {analytics.revenueSeries.map((entry) => (
                      <Cell key={entry.label} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* 3. Top Players by Gold Coins */}
        <div className="iois-card p-5 space-y-3">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Coins className="w-4 h-4 text-amber-500" />
              <span>Top Players by Gold Coins</span>
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Live balance comparison across highest-holding accounts
            </p>
          </div>
          {analytics.topCoinsSeries.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-400">
              No player balances to chart yet.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.topCoinsSeries} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                  <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: 'rgba(250,204,21,0.45)',
                      borderRadius: 12,
                      fontSize: 11,
                      color: '#f8fafc',
                    }}
                  />
                  <Bar dataKey="coins" name="Gold Coins" fill="#f59e0b" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* 4. Membership Tier Distribution */}
        <div className="iois-card p-5 space-y-3">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-violet-500" />
              <span>Membership Tier Split</span>
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              FREE, VIP, and PREMIUM player distribution
            </p>
          </div>
          {analytics.tierSeries.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-400">
              No membership data available yet.
            </div>
          ) : (
            <div className="h-56 w-full flex flex-col sm:flex-row items-center gap-4">
              <div className="h-48 w-full sm:w-1/2">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={analytics.tierSeries}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={42}
                      outerRadius={70}
                      paddingAngle={3}
                    >
                      {analytics.tierSeries.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        borderColor: 'rgba(139,92,246,0.45)',
                        borderRadius: 12,
                        fontSize: 11,
                        color: '#f8fafc',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-wrap sm:flex-col gap-2.5 text-xs">
                {analytics.tierSeries.map((tier) => (
                  <div key={tier.name} className="flex items-center gap-2">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: tier.color }}
                    />
                    <span className="font-bold text-slate-700 dark:text-slate-200">
                      {tier.name}
                    </span>
                    <span className="font-mono text-slate-500 dark:text-slate-400">
                      {tier.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
