import { useState, type FormEvent } from 'react';
import { X, Copy, Check, AlertCircle, ShieldAlert, ArrowDownLeft, ArrowUpRight, Sparkles, Clock } from 'lucide-react';
import type { PaymentMethod, UserAccount } from '../types/marketplace';
import {
  MIN_WITHDRAW_USD,
  OWNER_BKASH_NUMBER,
  USD_TO_BDT,
  WITHDRAW_FEE_BDT,
  WITHDRAW_TIMELINE_BN,
  calculateWithdrawal,
  formatBdt,
  formatUsd,
  isValidBdPhone,
  normalizePhone,
} from '../utils/validation';

const DEPOSIT_PRESETS_USD = [1, 2, 5, 10];

interface DepositModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmitDeposit: (payload: {
    method: PaymentMethod;
    senderAccount: string;
    trxId: string;
    amountUsd: number;
  }) => void;
}

export function DepositModal({ isOpen, onClose, onSubmitDeposit }: DepositModalProps) {
  const [amountUsd, setAmountUsd] = useState('2.00');
  const [senderAccount, setSenderAccount] = useState('');
  const [trxId, setTrxId] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const parsedAmount = Number(amountUsd);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(OWNER_BKASH_NUMBER);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!Number.isFinite(parsedAmount) || parsedAmount < 0.5) {
      setError('সর্বনিম্ন ডিপোজিট $0.50 (৳৫০)।');
      return;
    }
    if (!isValidBdPhone(senderAccount)) {
      setError('যে বিকাশ নম্বর থেকে টাকা পাঠিয়েছেন, সেই সঠিক ১১ সংখ্যার নম্বর (01XXXXXXXXX) লিখুন।');
      return;
    }
    if (trxId.trim().length < 5) {
      setError('সঠিক বিকাশ ট্রানজেকশন আইডি (TrxID) লিখুন।');
      return;
    }

    onSubmitDeposit({
      method: 'bKash',
      senderAccount: normalizePhone(senderAccount),
      trxId: trxId.trim().toUpperCase(),
      amountUsd: Math.round(parsedAmount * 100) / 100,
    });
    setSenderAccount('');
    setTrxId('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-md p-4 font-bn"
      role="dialog"
      aria-modal="true"
      aria-labelledby="deposit-modal-title"
    >
      <div className="animate-kp-in w-full max-w-lg rounded-3xl bg-white border border-slate-200/80 shadow-[0_36px_84px_-24px_rgba(11,18,32,0.58)] overflow-hidden">
        <div className="h-1 w-full bg-gradient-to-r from-[#E2136E] via-[#F43F5E] to-[#E2136E]" />
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#E2136E]/10 flex items-center justify-center shrink-0">
              <ArrowDownLeft className="w-5 h-5 text-[#E2136E]" />
            </div>
            <div>
              <h2 id="deposit-modal-title" className="font-display text-lg font-bold text-slate-950 tracking-tight">
                বিকাশে ডিপোজিট জমা দিন
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">শুধুমাত্র বিকাশ · কাজ পোস্টের ব্যালেন্স যোগ করুন</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors"
            aria-label="বন্ধ করুন"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Signature Executive bKash Account Vault */}
          <div className="relative rounded-2xl bg-slate-950 text-white p-5 overflow-hidden border border-slate-800 shadow-[0_18px_40px_-20px_rgba(226,19,110,0.45)]">
            <div className="absolute -top-12 -right-12 w-36 h-36 rounded-full bg-[#E2136E]/25 blur-2xl pointer-events-none" />
            <div className="relative flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold tracking-wide text-pink-300">
                  বিকাশ সেন্ড মানি নম্বর (একমাত্র মাধ্যম)
                </p>
                <p className="font-mono text-2xl font-bold text-white tracking-wider mt-1 tabular-nums">
                  {OWNER_BKASH_NUMBER}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopy}
                className="px-3.5 py-2 rounded-xl bg-white text-slate-950 hover:bg-pink-50 text-xs font-bold flex items-center gap-1.5 shrink-0 transition-colors shadow-sm"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-[#E2136E]" />}
                <span>{copied ? 'কপি হয়েছে' : 'কপি করুন'}</span>
              </button>
            </div>
            <p className="relative text-xs text-slate-300 mt-3 leading-relaxed">
              উপরের বিকাশ নম্বরে সঠিক পরিমাণ টাকা Send Money করে নিচে আপনার প্রেরক নম্বর ও ৮–১০ অক্ষরের TrxID দিন।
            </p>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Quick Amount Presets */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700">
              দ্রুত পরিমাণ বেছে নিন ($১ = ৳{USD_TO_BDT})
            </label>
            <div className="grid grid-cols-4 gap-2">
              {DEPOSIT_PRESETS_USD.map((usd) => {
                const active = Number(amountUsd) === usd;
                return (
                  <button
                    key={usd}
                    type="button"
                    onClick={() => setAmountUsd(usd.toFixed(2))}
                    className={`py-2 px-2 rounded-xl text-xs font-bold border transition-all tabular-nums ${
                      active
                        ? 'bg-[#E2136E] border-[#E2136E] text-white shadow-[0_6px_16px_-6px_rgba(226,19,110,0.55)]'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {formatBdt(usd)}
                    <span className={`block text-[10px] font-mono font-medium ${active ? 'text-pink-100' : 'text-slate-400'}`}>
                      ${usd}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                পরিমাণ (USD)
              </label>
              <input
                type="number"
                step="0.1"
                min="0.5"
                value={amountUsd}
                onChange={(e) => setAmountUsd(e.target.value)}
                className="kp-input w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-slate-50/60 text-sm font-mono tabular-nums"
              />
              <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                বাংলাদেশি টাকায়: {Number.isFinite(parsedAmount) && parsedAmount > 0 ? formatBdt(parsedAmount) : '৳০'}
              </p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                আপনার বিকাশ নম্বর
              </label>
              <input
                type="tel"
                value={senderAccount}
                onChange={(e) => setSenderAccount(e.target.value)}
                placeholder="017XXXXXXXX"
                className="kp-input w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-slate-50/60 text-sm font-mono tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              বিকাশ ট্রানজেকশন আইডি (TrxID)
            </label>
            <input
              type="text"
              value={trxId}
              onChange={(e) => setTrxId(e.target.value)}
              placeholder="যেমন: BK98A4L7Q2"
              className="kp-input w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-slate-50/60 text-sm font-mono uppercase"
            />
          </div>

          <div className="flex items-start gap-2 rounded-xl bg-slate-50 border border-slate-200/70 px-3.5 py-2.5 text-xs text-slate-600 leading-relaxed">
            <Sparkles className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
            <span>
              জমা দেওয়ার পর ১০টি <strong className="text-slate-900">জেমিনি এআই এজেন্ট</strong> আপনার বিকাশ TrxID যাচাই করে মালিকের মেইলবক্সে রিপোর্ট পাঠাবে।
            </span>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-sm font-semibold text-slate-700 transition-colors"
            >
              বাতিল
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[#E2136E] hover:bg-[#c81061] active:scale-[0.99] text-white text-sm font-bold transition-all shadow-[0_8px_20px_-8px_rgba(226,19,110,0.55)]"
            >
              বিকাশ ডিপোজিট জমা দিন
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface WithdrawModalProps {
  isOpen: boolean;
  user: UserAccount;
  onClose: () => void;
  onSubmitWithdraw: (payload: {
    method: PaymentMethod;
    receiverAccount: string;
    amountUsd: number;
  }) => void;
}

export function WithdrawModal({ isOpen, user, onClose, onSubmitWithdraw }: WithdrawModalProps) {
  const [amountUsd, setAmountUsd] = useState(
    user.earningBalance >= MIN_WITHDRAW_USD ? user.earningBalance.toFixed(2) : MIN_WITHDRAW_USD.toFixed(2),
  );
  const [receiverAccount, setReceiverAccount] = useState(user.phone || '');
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const parsedAmount = Number(amountUsd);
  const safeParsed = Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : 0;
  const calc = calculateWithdrawal(safeParsed);
  const canWithdrawAny = user.earningBalance >= MIN_WITHDRAW_USD;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isValidBdPhone(receiverAccount)) {
      setError('টাকা গ্রহণের সঠিক ১১ সংখ্যার বিকাশ নম্বর (01XXXXXXXXX) লিখুন।');
      return;
    }

    // Forward to App's AI Gatekeeper handler:
    // - If balance is insufficient or < $2.00, the AI assistant auto-cancels it
    //   and does NOT send it to the owner's mailbox.
    // - If valid, it deducts amount, applies the ৳10 owner fee, shows the
    //   2–3 hour / max 3 day manual payout notice, and logs to the owner's mailbox.
    onSubmitWithdraw({
      method: 'bKash',
      receiverAccount: normalizePhone(receiverAccount),
      amountUsd: Math.round((safeParsed || 0) * 100) / 100,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-md p-4 font-bn overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="withdraw-modal-title"
    >
      <div className="animate-kp-in w-full max-w-lg my-auto rounded-3xl bg-white border border-slate-200/80 shadow-[0_36px_84px_-24px_rgba(11,18,32,0.58)] overflow-hidden">
        <div className="h-1 w-full bg-gradient-to-r from-emerald-500 via-teal-500 to-[#E2136E]" />
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 flex items-center justify-center shrink-0">
              <ArrowUpRight className="w-5 h-5 text-emerald-600" />
            </div>
            <div>
              <h2 id="withdraw-modal-title" className="font-display text-lg font-bold text-slate-950 tracking-tight">
                বিকাশে টাকা উত্তোলন
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                সর্বনিম্ন $২.০০ (৳২০০) · উত্তোলন ফি ৳{WITHDRAW_FEE_BDT} · শুধু বিকাশ
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors"
            aria-label="বন্ধ করুন"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Dark executive balance summary */}
          <div className="kp-dark-grid text-white rounded-2xl p-5 flex items-center justify-between gap-4 border border-slate-800">
            <div>
              <p className="text-[11px] font-medium text-slate-400">উত্তোলনযোগ্য আর্নিং ব্যালেন্স</p>
              <p className="font-mono text-2xl sm:text-3xl font-bold text-emerald-400 tabular-nums mt-0.5 leading-none">
                {formatBdt(user.earningBalance)}
              </p>
              <p className="font-mono text-[11px] text-slate-400 tabular-nums mt-1">
                {formatUsd(user.earningBalance)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] text-slate-400">লক থাকা বোনাস</p>
              <p className="font-mono text-sm font-bold text-white tabular-nums mt-0.5">
                {formatBdt(user.bonusBalance)}
              </p>
              <p className="text-[11px] text-pink-300 mt-0.5">উত্তোলনযোগ্য নয়</p>
            </div>
          </div>

          {!canWithdrawAny && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200/80 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-950">
              <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                পর্যাপ্ত ব্যালেন্স ($২.০০ / ৳২০০) না থাকলে এআই অ্যাসিস্ট্যান্ট অনুরোধটি <strong>স্বয়ংক্রিয়ভাবে বাতিল</strong> করে দেবে এবং মালিকের মেইলবক্সে পাঠাবে না।
              </p>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-700">
                  পরিমাণ (USD · ন্যূনতম $2.00)
                </label>
                {canWithdrawAny && (
                  <button
                    type="button"
                    onClick={() => setAmountUsd(user.earningBalance.toFixed(2))}
                    className="text-[11px] font-bold text-emerald-700 hover:underline"
                  >
                    সব তুলুন
                  </button>
                )}
              </div>
              <input
                type="number"
                step="0.05"
                min="0"
                value={amountUsd}
                onChange={(e) => setAmountUsd(e.target.value)}
                className="kp-input w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-slate-50/60 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                আপনার বিকাশ নম্বর
              </label>
              <input
                type="tel"
                value={receiverAccount}
                onChange={(e) => setReceiverAccount(e.target.value)}
                placeholder="017XXXXXXXX"
                className="kp-input w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-slate-50/60 text-sm font-mono tabular-nums"
              />
              <p className="text-[11px] text-slate-500 mt-1">একমাত্র পেমেন্ট মাধ্যম: বিকাশ</p>
            </div>
          </div>

          {/* Transparent ৳10 Fee Breakdown Card */}
          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-2 text-xs">
            <div className="flex items-center justify-between text-slate-600">
              <span>উত্তোলনের অনুরোধ</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {formatBdt(calc.grossUsd)} ({formatUsd(calc.grossUsd)})
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-600">
              <span>প্ল্যাটফর্ম ফি (মালিকের আয়)</span>
              <span className="font-mono font-semibold text-[#E2136E] tabular-nums">
                - {formatBdt(calc.feeUsd)} ({formatUsd(calc.feeUsd)})
              </span>
            </div>
            <div className="pt-2 border-t border-slate-200/80 flex items-center justify-between">
              <span className="font-bold text-slate-950">আপনি বিকাশে পাবেন (নিট)</span>
              <span className="font-mono text-base font-extrabold text-emerald-700 tabular-nums">
                {formatBdt(calc.netPayoutUsd)} ({formatUsd(calc.netPayoutUsd)})
              </span>
            </div>
          </div>

          {/* Mandatory Manual Payout Timeline Notice */}
          <div className="flex items-start gap-2.5 rounded-xl bg-emerald-50/75 border border-emerald-200/80 px-3.5 py-2.5 text-xs text-emerald-950 leading-relaxed">
            <Clock className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <p>{WITHDRAW_TIMELINE_BN}</p>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-sm font-semibold text-slate-700 transition-colors"
            >
              বাতিল
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white text-sm font-bold transition-all shadow-[0_8px_20px_-8px_rgba(5,150,105,0.55)]"
            >
              বিকাশে উত্তোলন করুন
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
