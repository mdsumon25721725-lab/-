import { ArrowDownLeft, ArrowUpRight, Lock, History } from 'lucide-react';
import type {
  DepositRequest,
  UserAccount,
  WalletTransaction,
  WithdrawRequest,
} from '../types/marketplace';
import {
  MIN_WITHDRAW_USD,
  OWNER_BKASH_NUMBER,
  USD_TO_BDT,
  WITHDRAW_FEE_BDT,
  calculateWithdrawal,
  formatBdt,
  formatRelativeTime,
  formatUsd,
} from '../utils/validation';

interface WalletViewProps {
  user: UserAccount;
  transactions: WalletTransaction[];
  deposits: DepositRequest[];
  withdrawals: WithdrawRequest[];
  onOpenDeposit: () => void;
  onOpenWithdraw: () => void;
}

export function WalletView({
  user,
  transactions,
  deposits,
  withdrawals,
  onOpenDeposit,
  onOpenWithdraw,
}: WalletViewProps) {
  const userTx = transactions
    .filter((t) => t.userId === user.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const userDeposits = deposits.filter((d) => d.userId === user.id);
  const userWithdrawals = withdrawals.filter((w) => w.userId === user.id);

  return (
    <div className="space-y-8 animate-kp-in font-bn">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-950 tracking-tight">
            ডুয়াল ওয়ালেট ও লেনদেন খতিয়ান
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            ডিপোজিট ওয়ালেট (শুধু জব পোস্ট) এবং আর্নিং ওয়ালেট (উত্তোলনযোগ্য) · রেট: $1.00 = ৳{USD_TO_BDT}
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenDeposit}
            className="px-4 py-2.5 rounded-xl bg-[#E2136E] hover:bg-[#c81060] text-white text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shadow-sm"
          >
            <ArrowDownLeft className="w-4 h-4" />
            <span>বিকাশ ডিপোজিট</span>
          </button>
          <button
            type="button"
            onClick={onOpenWithdraw}
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shadow-sm"
          >
            <ArrowUpRight className="w-4 h-4" />
            <span>বিকাশ উত্তোলন</span>
          </button>
        </div>
      </div>

      {/* Wallet cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="relative overflow-hidden kp-dark-grid text-white border border-slate-800 rounded-2xl p-6 space-y-4 shadow-[0_20px_44px_-22px_rgba(11,18,32,0.65)]">
          <div
            className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-[#E2136E] via-blue-500 to-emerald-400"
            aria-hidden="true"
          />
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-slate-300">
                ডিপোজিট / জব-পোস্টিং ওয়ালেট · শুধু বিকাশ
              </p>
              <p className="font-mono text-3xl font-bold text-white tabular-nums mt-1.5">
                {formatBdt(user.depositBalance + user.bonusBalance)}
              </p>
              <p className="text-sm text-slate-400 font-mono tabular-nums mt-0.5">
                {formatUsd(user.depositBalance + user.bonusBalance)} কাজের জন্য প্রস্তুত
              </p>
            </div>
            <Lock className="w-5 h-5 text-blue-400 shrink-0" />
          </div>

          <div className="pt-4 border-t border-white/10 grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-xs text-slate-400">জমা করা ডিপোজিট</p>
              <p className="font-mono font-semibold text-white tabular-nums mt-0.5">
                {formatBdt(user.depositBalance)}
              </p>
              <p className="font-mono text-[11px] text-pink-300/90 tabular-nums mt-0.5">
                বিকাশ: {OWNER_BKASH_NUMBER}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">এনআইডি সাইনআপ বোনাস</p>
              <p className="font-mono font-semibold text-emerald-300 tabular-nums mt-0.5">
                {formatBdt(user.bonusBalance)}
              </p>
              <p className="text-xs text-slate-400">উত্তোলনযোগ্য নয়</p>
            </div>
          </div>
        </div>

        <div className="kp-card rounded-2xl p-6 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-slate-500">আর্নিং ওয়ালেট (উত্তোলনযোগ্য)</p>
              <p className="font-mono text-3xl font-bold text-emerald-700 tabular-nums mt-1.5">
                {formatBdt(user.earningBalance)}
              </p>
              <p className="text-sm text-slate-500 font-mono tabular-nums mt-0.5">
                {formatUsd(user.earningBalance)} অনুমোদিত কাজের আয়
              </p>
            </div>
            <ArrowUpRight className="w-5 h-5 text-emerald-600 shrink-0" />
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">সর্বনিম্ন উত্তোলনের সীমা</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {formatBdt(user.earningBalance)} / {formatBdt(MIN_WITHDRAW_USD)}
              </span>
            </div>
            <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 rounded-full transition-all"
                style={{
                  width: `${Math.min(100, (user.earningBalance / MIN_WITHDRAW_USD) * 100)}%`,
                }}
              />
            </div>
            <p className="text-xs text-slate-500">
              {user.earningBalance >= MIN_WITHDRAW_USD
                ? `এখনই বিকাশে তুলতে পারবেন (প্রতি উত্তোলনে ৳${WITHDRAW_FEE_BDT} ফি, ২–৩ ঘণ্টায় পরিশোধ)।`
                : `উত্তোলন চালু করতে আরও ${formatBdt(MIN_WITHDRAW_USD - user.earningBalance)} (${formatUsd(MIN_WITHDRAW_USD - user.earningBalance)}) আয় করুন · শুধু বিকাশ (সর্বনিম্ন $২.০০, ফি ৳${WITHDRAW_FEE_BDT})।`}
            </p>
          </div>
        </div>
      </div>

      {/* Crystal-clear Money Visibility Pipeline ("আমার টাকা কোথায়?") */}
      <div className="kp-card rounded-2xl p-5 sm:p-6">
        <p className="text-xs font-bold text-slate-950 mb-3.5">
          আপনার টাকা কোথায় আছে — কীভাবে দেখবেন?
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="space-y-1">
            <p className="font-mono font-bold text-[#E2136E]">01. ডিপোজিট জমা</p>
            <p className="text-slate-600 leading-relaxed">
              বিকাশে টাকা পাঠিয়ে TrxID দিলেই সাথে সাথে নিচের <strong>পেমেন্ট অনুরোধ</strong> তালিকায় &ldquo;পেন্ডিং&rdquo; দেখাবে — টাকা হারায়নি।
            </p>
          </div>
          <div className="space-y-1">
            <p className="font-mono font-bold text-blue-700">02. যাচাই ও যোগ</p>
            <p className="text-slate-600 leading-relaxed">
              মালিক অনুমোদন করলে বা ফ্রি SMS Auto-TrxID মিললে সাথে সাথে আপনার <strong>ডিপোজিট ভল্টে</strong> জমা হয়ে যাবে।
            </p>
          </div>
          <div className="space-y-1">
            <p className="font-mono font-bold text-amber-700">03. কাজের পেন্ডিং আয়</p>
            <p className="text-slate-600 leading-relaxed">
              কাজ জমা দিলেই উপরে <strong>প্রোফাইল আইকন</strong> ও <strong>আর্নিং কার্ডে</strong> পেন্ডিং টাকা হিসেবে দেখা যাবে।
            </p>
          </div>
          <div className="space-y-1">
            <p className="font-mono font-bold text-emerald-700">04. আর্নিং ও উত্তোলন</p>
            <p className="text-slate-600 leading-relaxed">
              ১০টি এআই অনুমোদন করলে <strong>আর্নিং ভল্টে</strong> যোগ হবে; $২.০০ হলেই বিকাশে উত্তোলন বা পিটুপি/ট্রেড করতে পারবেন।
            </p>
          </div>
        </div>
      </div>

      {/* Pending Deposit / Withdrawal Requests */}
      {(userDeposits.length > 0 || userWithdrawals.length > 0) && (
        <div className="kp-card rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-slate-950">
              পেমেন্ট অনুরোধসমূহ
            </h3>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {userDeposits.length + userWithdrawals.length} টি
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50/80 text-xs text-slate-500 border-b border-slate-100">
                <tr>
                  <th className="text-left font-medium px-6 py-3">ধরন</th>
                  <th className="text-left font-medium px-4 py-3">মাধ্যম</th>
                  <th className="text-left font-medium px-4 py-3">রেফারেন্স</th>
                  <th className="text-left font-medium px-4 py-3">অবস্থা</th>
                  <th className="text-right font-medium px-6 py-3">পরিমাণ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {userDeposits.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-6 py-3.5 font-semibold text-slate-900">ডিপোজিট</td>
                    <td className="px-4 py-3.5 text-slate-600">{d.method}</td>
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-600 tabular-nums">
                      {d.trxId} · {d.senderAccount}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`text-xs font-semibold ${
                          d.status === 'approved'
                            ? 'text-emerald-700'
                            : d.status === 'rejected'
                              ? 'text-red-700'
                              : 'text-amber-700'
                        }`}
                      >
                        {d.status === 'approved'
                          ? 'অনুমোদিত'
                          : d.status === 'rejected'
                            ? 'বাতিল'
                            : 'পেন্ডিং'}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-right font-mono font-bold text-slate-950 tabular-nums">
                      +{formatBdt(d.amountUsd)}
                    </td>
                  </tr>
                ))}
                {userWithdrawals.map((w) => {
                  const calc = calculateWithdrawal(w.amountUsd);
                  const feeUsd = w.feeUsd ?? calc.feeUsd;
                  const netUsd = w.netPayoutUsd ?? calc.netPayoutUsd;
                  return (
                    <tr key={w.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-6 py-3.5">
                        <p className="font-semibold text-slate-900">উত্তোলন</p>
                        {w.status === 'pending' && (
                          <p className="text-[11px] text-amber-700 mt-0.5">
                            ২–৩ ঘণ্টা · সর্বোচ্চ ৩ দিন
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">{w.method}</td>
                      <td className="px-4 py-3.5 font-mono text-xs text-slate-600 tabular-nums">
                        <p>{w.receiverAccount}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          ফি: {formatBdt(feeUsd)} · পাবেন: {formatBdt(netUsd)}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`text-xs font-semibold ${
                            w.status === 'paid'
                              ? 'text-emerald-700'
                              : w.status === 'rejected'
                                ? 'text-red-700'
                                : 'text-amber-700'
                          }`}
                        >
                          {w.status === 'paid'
                            ? 'পরিশোধিত'
                            : w.status === 'rejected'
                              ? 'বাতিল'
                              : 'পেন্ডিং (মালিক পাঠাবেন)'}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-right font-mono tabular-nums">
                        <p className="font-bold text-slate-950">-{formatBdt(w.amountUsd)}</p>
                        <p className="text-[11px] text-emerald-700 font-semibold">
                          নিট: {formatBdt(netUsd)}
                        </p>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Transaction History */}
      <div className="kp-card rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center">
              <History className="w-4 h-4 text-slate-700" />
            </div>
            <h3 className="font-display text-base font-bold text-slate-950">
              লেনদেনের ইতিহাস
            </h3>
          </div>
          <span className="font-mono text-xs text-slate-500 tabular-nums">{userTx.length} টি লেনদেন</span>
        </div>

        {userTx.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="font-display text-base font-bold text-slate-950">এখনো কোনো লেনদেন হয়নি</p>
            <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
              এনআইডি যাচাই করে $১.০০ (৳১০০) বোনাস নিন অথবা কাজ পোস্ট করতে ডিপোজিট করুন।
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50/80 text-xs text-slate-500 border-b border-slate-100">
                <tr>
                  <th className="text-left font-medium px-6 py-3">বিবরণ</th>
                  <th className="text-left font-medium px-4 py-3">ওয়ালেট</th>
                  <th className="text-left font-medium px-4 py-3">সময়</th>
                  <th className="text-right font-medium px-6 py-3">পরিমাণ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {userTx.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-6 py-3.5">
                      <p className="font-semibold text-slate-900">{tx.descriptionBn || tx.description}</p>
                      <p className="text-xs text-slate-500 mt-0.5">{tx.description}</p>
                    </td>
                    <td className="px-4 py-3.5 text-xs font-medium text-slate-600">
                      {tx.wallet === 'bonus'
                        ? 'বোনাস'
                        : tx.wallet === 'earning'
                          ? 'আর্নিং'
                          : 'ডিপোজিট'}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                      {formatRelativeTime(tx.createdAt)}
                    </td>
                    <td
                      className={`px-6 py-3.5 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                        tx.amountUsd >= 0 ? 'text-emerald-700' : 'text-slate-950'
                      }`}
                    >
                      {tx.amountUsd >= 0 ? '+' : ''}
                      {formatBdt(tx.amountUsd)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
