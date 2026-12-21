import { ArrowDownLeft, ArrowUpRight, LogOut, ShieldCheck, UserRound, Lock, Plus } from 'lucide-react';
import type { AppView, UserAccount } from '../types/marketplace';
import {
  MIN_WITHDRAW_USD,
  OWNER_BKASH_NUMBER,
  formatBdt,
  formatUsd,
  getTrialInfo,
} from '../utils/validation';
import { VAULT_TEXTURE_SRC } from '../data/seedData';
import { SafeImage } from './SafeImage';

interface OverviewBannerProps {
  user: UserAccount;
  users: UserAccount[];
  pendingEarnings: number;
  onSwitchUser: (userId: string) => void;
  onSignOut: () => void;
  onOpenDeposit: () => void;
  onOpenWithdraw: () => void;
  onNavigate: (view: AppView) => void;
}

export function OverviewBanner({
  user,
  users,
  pendingEarnings,
  onSwitchUser,
  onSignOut,
  onOpenDeposit,
  onOpenWithdraw,
  onNavigate,
}: OverviewBannerProps) {
  const totalJobPostingPower = user.depositBalance + user.bonusBalance;
  const trial = getTrialInfo(user.joinedAt);
  const withdrawProgressPct = Math.min(100, (user.earningBalance / MIN_WITHDRAW_USD) * 100);

  const kycLabel =
    user.kycStatus === 'verified'
      ? 'এনআইডি যাচাইকৃত'
      : user.kycStatus === 'pending'
        ? 'এনআইডি যাচাই চলছে'
        : user.kycStatus === 'rejected'
          ? 'পুনরায় জমা দিন'
          : 'এনআইডি যাচাই করে $১ বোনাস নিন';

  return (
    <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 pt-7 pb-2 font-bn">
      {/* Greeting & account control strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3.5 min-w-0">
          {user.avatarUrl ? (
            <SafeImage
              src={user.avatarUrl}
              alt={user.name}
              className="w-12 h-12 rounded-full object-cover border border-slate-200 shadow-sm shrink-0"
              fallbackLabel={user.name.slice(0, 1)}
            />
          ) : (
            <div className="w-12 h-12 rounded-full bg-slate-900 text-white flex items-center justify-center font-display text-base font-bold shrink-0">
              {user.name.trim().slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
              <h1 className="font-display text-xl font-bold text-slate-950 truncate">
                স্বাগতম, {user.name}
              </h1>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <button
                type="button"
                onClick={() => onNavigate('kyc')}
                className={`text-xs font-semibold inline-flex items-center gap-1 hover:underline ${
                  user.kycStatus === 'verified'
                    ? 'text-emerald-700'
                    : user.kycStatus === 'pending'
                      ? 'text-amber-700'
                      : 'text-blue-700'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{kycLabel}</span>
              </button>
            </div>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              <span className="font-mono tabular-nums">{user.phone}</span>
              <span className="mx-1.5 text-slate-300" aria-hidden="true">
                ·
              </span>
              <span>{user.email}</span>
              <span className="mx-1.5 text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className={trial.isFreeTrial ? 'text-emerald-700 font-medium' : 'text-slate-600'}>
                {trial.isFreeTrial
                  ? `ফ্রি ট্রায়াল: ${trial.remainingLabelBn} (০% ফি)`
                  : 'পুরানো অ্যাকাউন্ট (৫% ফি)'}
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {users.length > 1 && (
            <div className="relative flex items-center">
              <UserRound className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
              <select
                aria-label="অ্যাকাউন্ট পরিবর্তন করুন"
                value={user.id}
                onChange={(e) => onSwitchUser(e.target.value)}
                className="h-9 pl-8 pr-3 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:border-slate-300 focus:outline-none focus:border-blue-600 cursor-pointer"
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <button
            type="button"
            onClick={onSignOut}
            className="h-9 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>লগআউট</span>
          </button>
        </div>
      </div>

      {/* Executive 3-Card Wallet Vault Deck */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Card 1: Signature Dark Deposit & Job-Posting Vault */}
        <div className="lg:col-span-5 relative rounded-2xl overflow-hidden bg-slate-950 text-white p-6 flex flex-col justify-between min-h-[196px] shadow-[0_20px_44px_-22px_rgba(11,18,32,0.68)] border border-slate-800/90 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_26px_52px_-24px_rgba(11,18,32,0.75)]">
          <div
            className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-[#E2136E] via-blue-500 to-emerald-400 z-10"
            aria-hidden="true"
          />
          <SafeImage
            src={VAULT_TEXTURE_SRC}
            alt="ডিপোজিট ভল্ট ব্যাকগ্রাউন্ড"
            className="absolute inset-0 w-full h-full object-cover opacity-80"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-slate-950/80 via-slate-950/50 to-slate-950/85" />

          <div className="relative flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-slate-300">
                ডিপোজিট ভল্ট · শুধু বিকাশ
              </p>
              <div className="flex items-baseline gap-2.5 mt-2">
                <span className="font-mono text-3xl sm:text-[34px] font-bold tracking-tight tabular-nums leading-none">
                  {formatBdt(totalJobPostingPower)}
                </span>
                <span className="font-mono text-sm text-slate-300 tabular-nums">
                  {formatUsd(totalJobPostingPower)}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenDeposit}
              className="px-4 py-2 rounded-xl bg-white text-slate-950 hover:bg-slate-100 active:scale-[0.98] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all shadow-sm"
            >
              <ArrowDownLeft className="w-3.5 h-3.5 text-[#E2136E]" />
              <span>বিকাশ ডিপোজিট</span>
            </button>
          </div>

          <div className="relative pt-5 mt-5 border-t border-white/12 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-3 text-slate-200 tabular-nums">
              <span>
                ডিপোজিট: <strong className="font-mono text-white">{formatBdt(user.depositBalance)}</strong>
              </span>
              <span className="text-white/25" aria-hidden="true">
                |
              </span>
              <span>
                বোনাস: <strong className="font-mono text-emerald-300">{formatBdt(user.bonusBalance)}</strong>
              </span>
            </div>
            <span className="font-mono text-[11px] text-slate-300/95 tabular-nums">
              বিকাশ: {OWNER_BKASH_NUMBER}
            </span>
          </div>
        </div>

        {/* Card 2: Earning Vault */}
        <div className="lg:col-span-4 kp-card kp-card-hover rounded-2xl p-6 flex flex-col justify-between min-h-[192px]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-500">
                আর্নিং ভল্ট · অনুমোদিত ও উত্তোলনযোগ্য
              </p>
              <div className="flex items-baseline gap-2 mt-2">
                <span className="font-mono text-3xl font-bold text-emerald-700 tracking-tight tabular-nums leading-none">
                  {formatBdt(user.earningBalance)}
                </span>
                <span className="font-mono text-sm text-slate-500 tabular-nums">
                  {formatUsd(user.earningBalance)}
                </span>
              </div>
              <p className="text-xs text-amber-700 font-medium mt-2 tabular-nums">
                পেন্ডিং আয়: {formatBdt(pendingEarnings)} ({formatUsd(pendingEarnings)})
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenWithdraw}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all shadow-sm"
            >
              <ArrowUpRight className="w-3.5 h-3.5" />
              <span>বিকাশ উত্তোলন</span>
            </button>
          </div>

          <div className="pt-4 mt-4 border-t border-slate-100 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">সর্বনিম্ন $২.০০ উত্তোলন সীমা</span>
              <span className="font-mono font-semibold text-slate-800 tabular-nums">
                {formatBdt(user.earningBalance)} / {formatBdt(MIN_WITHDRAW_USD)}
              </span>
            </div>
            <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 rounded-full transition-all"
                style={{ width: `${withdrawProgressPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Card 3: Escrow Protection Vault */}
        <div className="lg:col-span-3 kp-card kp-card-hover rounded-2xl p-6 flex flex-col justify-between min-h-[192px]">
          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-500">এসক্রো নিরাপত্তা</p>
              <Lock className="w-4 h-4 text-slate-400" />
            </div>
            <div className="flex items-baseline gap-2 mt-2">
              <span className="font-mono text-3xl font-bold text-slate-950 tracking-tight tabular-nums leading-none">
                {formatBdt(user.escrowBalance)}
              </span>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {formatUsd(user.escrowBalance)}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-2 leading-relaxed">
              কাজ যাচাই না হওয়া পর্যন্ত টাকা নিরাপদে জমা থাকে।
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('post-job')}
            className="mt-4 w-full h-10 rounded-xl border border-slate-900 bg-slate-950 hover:bg-slate-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>নতুন কাজ পোস্ট করুন</span>
          </button>
        </div>
      </div>
    </section>
  );
}
