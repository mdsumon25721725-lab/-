import { useEffect, useRef, useState } from 'react';
import {
  UserRound,
  Wallet,
  Clock,
  ShieldCheck,
  LogOut,
  Mail,
  ArrowDownLeft,
  ArrowUpRight,
  ChevronDown,
  ClipboardList,
} from 'lucide-react';
import type { AppView, UserAccount } from '../types/marketplace';
import {
  formatBdt,
  formatUsd,
  getTrialInfo,
  isOwnerEmail,
} from '../utils/validation';
import { SafeImage } from './SafeImage';

interface HeaderProps {
  activeView: AppView;
  user: UserAccount;
  pendingEarnings: number;
  pendingCount: number;
  onSelectView: (view: AppView) => void;
  onOpenDeposit: () => void;
  onOpenWithdraw: () => void;
  onSignOut: () => void;
}

const NAV_ITEMS: Array<{ id: AppView; label: string }> = [
  { id: 'marketplace', label: 'কাজ খুঁজুন' },
  { id: 'post-job', label: 'কাজ পোস্ট' },
  { id: 'my-tasks', label: 'আমার কাজ' },
  { id: 'p2p', label: 'পিটুপি' },
  { id: 'market', label: 'মার্কেট' },
  { id: 'wallet', label: 'ওয়ালেট' },
  { id: 'kyc', label: 'এনআইডি' },
];

export function Header({
  activeView,
  user,
  pendingEarnings,
  pendingCount,
  onSelectView,
  onOpenDeposit,
  onOpenWithdraw,
  onSignOut,
}: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const owner = isOwnerEmail(user.email);
  const trial = getTrialInfo(user.joinedAt);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    if (menuOpen) {
      document.addEventListener('mousedown', handleOutside);
    }
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [menuOpen]);

  const navigateAndClose = (view: AppView) => {
    setMenuOpen(false);
    onSelectView(view);
  };

  return (
    <header className="sticky top-0 z-30 w-full bg-white/90 backdrop-blur-md border-b border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)] font-bn">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Clean single-line brand wordmark */}
        <button
          type="button"
          onClick={() => onSelectView('marketplace')}
          className="font-display text-xl font-extrabold tracking-tight text-slate-950 whitespace-nowrap shrink-0 inline-flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
        >
          <span>KajPay</span>
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 translate-y-[-1px]" aria-hidden="true" />
        </button>

        {/* Zone 2: 5 concise single-line nav links (NO public Admin Panel) */}
        <nav className="hidden md:flex items-center gap-5 h-full" aria-label="প্রাথমিক মেনু">
          {NAV_ITEMS.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                className={`relative h-full px-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:text-slate-900 ${
                  active ? 'text-slate-900' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-emerald-600"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Profile Icon Dropdown showing Pending Money & Balances */}
        <div className="relative shrink-0" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen}
            aria-label="প্রোফাইল ও পেন্ডিং টাকা দেখুন"
            className="h-10 pl-2 pr-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            {user.avatarUrl ? (
              <SafeImage
                src={user.avatarUrl}
                alt={user.name}
                className="w-7 h-7 rounded-full object-cover border border-slate-200"
                fallbackLabel={user.name.slice(0, 1)}
              />
            ) : (
              <span className="w-7 h-7 rounded-full bg-slate-900 text-white flex items-center justify-center">
                <UserRound className="w-4 h-4" />
              </span>
            )}
            <span className="hidden sm:inline text-sm font-medium text-slate-800 max-w-[120px] truncate">
              প্রোফাইল
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
          </button>

          {menuOpen && (
            <div className="animate-kp-in absolute right-0 mt-2.5 w-80 max-w-[calc(100vw-2rem)] rounded-2xl bg-white border border-slate-200/90 shadow-[0_24px_56px_-18px_rgba(11,18,32,0.22)] overflow-hidden z-50">
              {/* Obsidian Identity Header */}
              <div className="kp-dark-grid text-white p-4 border-b border-slate-800 relative">
                <div className="flex items-center gap-3">
                  {user.avatarUrl ? (
                    <SafeImage
                      src={user.avatarUrl}
                      alt={user.name}
                      className="w-9 h-9 rounded-full object-cover border border-white/20 shrink-0"
                      fallbackLabel={user.name.slice(0, 1)}
                    />
                  ) : (
                    <span className="w-9 h-9 rounded-full bg-white/10 border border-white/15 text-white flex items-center justify-center shrink-0">
                      <UserRound className="w-4 h-4" />
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="font-display text-sm font-bold text-white truncate">
                      {user.name}
                    </p>
                    <p className="text-xs text-slate-300/90 truncate mt-0.5">{user.email}</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-x-2 text-xs mt-3 pt-2.5 border-t border-white/10">
                  <span
                    className={
                      user.kycStatus === 'verified'
                        ? 'text-emerald-300 font-medium'
                        : user.kycStatus === 'pending'
                          ? 'text-amber-300 font-medium'
                          : 'text-blue-300 font-medium'
                    }
                  >
                    {user.kycStatus === 'verified'
                      ? 'এনআইডি যাচাইকৃত'
                      : user.kycStatus === 'pending'
                        ? 'এনআইডি যাচাই চলছে'
                        : 'এনআইডি বাকি'}
                  </span>
                  <span className="text-white/25" aria-hidden="true">
                    ·
                  </span>
                  <span className={trial.isFreeTrial ? 'text-emerald-300 font-medium' : 'text-slate-300'}>
                    {trial.isFreeTrial
                      ? `ফ্রি ট্রায়াল: ${trial.remainingLabelBn}`
                      : 'পুরানো অ্যাকাউন্ট (এআই পূর্ণ যাচাই)'}
                  </span>
                </div>
              </div>

              {/* Financial Breakdown inside Profile Icon */}
              <div className="p-4 space-y-2.5 border-b border-slate-100 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-600 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-amber-600" />
                    <span>পেন্ডিং টাকা ({pendingCount}টি কাজ)</span>
                  </span>
                  <span className="font-mono font-semibold text-amber-700 tabular-nums">
                    {formatBdt(pendingEarnings)} ({formatUsd(pendingEarnings)})
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-600 flex items-center gap-1.5">
                    <ArrowUpRight className="w-3.5 h-3.5 text-emerald-600" />
                    <span>আর্নিং ব্যালেন্স (উত্তোলনযোগ্য)</span>
                  </span>
                  <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                    {formatBdt(user.earningBalance)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-600 flex items-center gap-1.5">
                    <Wallet className="w-3.5 h-3.5 text-blue-700" />
                    <span>ডিপোজিট + $১ বোনাস</span>
                  </span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {formatBdt(user.depositBalance + user.bonusBalance)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenDeposit();
                    }}
                    className="py-2 px-2.5 rounded-xl bg-[#E2136E] hover:bg-[#c81060] text-white font-semibold flex items-center justify-center gap-1 whitespace-nowrap transition-colors shadow-sm"
                  >
                    <ArrowDownLeft className="w-3.5 h-3.5" />
                    <span>বিকাশ ডিপোজিট</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenWithdraw();
                    }}
                    className="py-2 px-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center justify-center gap-1 whitespace-nowrap transition-colors shadow-sm"
                  >
                    <ArrowUpRight className="w-3.5 h-3.5" />
                    <span>উত্তোলন</span>
                  </button>
                </div>
              </div>

              {/* Navigation links */}
              <div className="p-2 space-y-0.5 text-sm">
                <button
                  type="button"
                  onClick={() => navigateAndClose('my-tasks')}
                  className="w-full px-3 py-2 rounded-lg hover:bg-slate-50 text-left text-slate-700 flex items-center gap-2.5 transition-colors"
                >
                  <ClipboardList className="w-4 h-4 text-slate-400" />
                  <span>আমার কাজ ও পেন্ডিং তালিকা</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigateAndClose('wallet')}
                  className="w-full px-3 py-2 rounded-lg hover:bg-slate-50 text-left text-slate-700 flex items-center gap-2.5 transition-colors"
                >
                  <Wallet className="w-4 h-4 text-slate-400" />
                  <span>ওয়ালেট ও লেনদেন</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigateAndClose('kyc')}
                  className="w-full px-3 py-2 rounded-lg hover:bg-slate-50 text-left text-slate-700 flex items-center gap-2.5 transition-colors"
                >
                  <ShieldCheck className="w-4 h-4 text-slate-400" />
                  <span>এনআইডি যাচাই ($১ বোনাস)</span>
                </button>

                {/* Owner-only private mailbox entry — hidden from every other user */}
                {owner && (
                  <button
                    type="button"
                    onClick={() => navigateAndClose('owner-mailbox')}
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-left text-white flex items-center gap-2.5 transition-colors mt-1"
                  >
                    <Mail className="w-4 h-4 text-emerald-400" />
                    <span>এআই মেইলবক্স (শুধু মালিক)</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onSignOut();
                  }}
                  className="w-full px-3 py-2 rounded-lg hover:bg-red-50 text-left text-red-700 flex items-center gap-2.5 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  <span>লগআউট</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Compact mobile nav bar */}
      <nav
        className="md:hidden flex items-center gap-4 px-4 overflow-x-auto border-t border-slate-100 h-11"
        aria-label="মোবাইল মেনু"
      >
        {NAV_ITEMS.map((item) => {
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              className={`text-xs font-medium whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors ${
                active
                  ? 'text-emerald-700 border-emerald-600'
                  : 'text-slate-600 border-transparent hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
