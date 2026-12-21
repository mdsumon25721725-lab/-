import { useState, type FormEvent } from 'react';
import {
  ArrowLeftRight,
  ShieldCheck,
  Plus,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  Send,
} from 'lucide-react';
import type {
  P2pOffer,
  P2pOrder,
  P2pPaymentMethod,
  UserAccount,
} from '../types/marketplace';
import {
  formatBdt,
  formatRelativeTime,
  formatUsd,
  isValidBdPhone,
  normalizePhone,
} from '../utils/validation';

interface P2pViewProps {
  user: UserAccount;
  offers: P2pOffer[];
  orders: P2pOrder[];
  onCreateOffer: (payload: {
    side: 'buy' | 'sell';
    rateBdtPerUsd: number;
    availableUsd: number;
    minUsd: number;
    maxUsd: number;
    methods: P2pPaymentMethod[];
    paymentNumber: string;
    termsBn: string;
  }) => void;
  onPlaceOrder: (payload: {
    offerId: string;
    method: P2pPaymentMethod;
    amountUsd: number;
  }) => void;
  onMarkOrderPaid: (orderId: string, trxId: string) => void;
  onReleaseOrder: (orderId: string) => void;
  onCancelOrder: (orderId: string) => void;
}

export function P2pView({
  user,
  offers,
  orders,
  onCreateOffer,
  onPlaceOrder,
  onMarkOrderPaid,
  onReleaseOrder,
  onCancelOrder,
}: P2pViewProps) {
  const [tab, setTab] = useState<'buy' | 'sell' | 'orders' | 'create'>('buy');
  const [methodFilter, setMethodFilter] = useState<'all' | P2pPaymentMethod>('all');

  // Create offer state
  const [side, setSide] = useState<'buy' | 'sell'>('sell');
  const [rateBdt, setRateBdt] = useState('120');
  const [availableUsd, setAvailableUsd] = useState('5');
  const [minUsd, setMinUsd] = useState('1');
  const [maxUsd, setMaxUsd] = useState('5');
  const [useBkash, setUseBkash] = useState(true);
  const [useNagad, setUseNagad] = useState(true);
  const [paymentNumber, setPaymentNumber] = useState(user.phone || '');
  const [termsBn, setTermsBn] = useState('পেমেন্ট পাঠিয়ে সঠিক TrxID দিন, ৫ মিনিটে রিলিজ হবে।');
  const [formError, setFormError] = useState<string | null>(null);

  // Active order modal / inline input
  const [activeOffer, setActiveOffer] = useState<P2pOffer | null>(null);
  const [orderAmountUsd, setOrderAmountUsd] = useState('1');
  const [orderMethod, setOrderMethod] = useState<P2pPaymentMethod>('bKash');
  const [orderError, setOrderError] = useState<string | null>(null);
  const [trxInputs, setTrxInputs] = useState<Record<string, string>>({});

  const activeOffers = offers.filter((o) => {
    if (o.status !== 'active' || o.availableUsd <= 0) return false;
    if (tab === 'buy' && o.side !== 'sell') return false; // I want to BUY -> show SELL ads
    if (tab === 'sell' && o.side !== 'buy') return false; // I want to SELL -> show BUY ads
    if (methodFilter !== 'all' && !o.methods.includes(methodFilter)) return false;
    return true;
  });

  const myOrders = orders
    .filter((o) => o.buyerId === user.id || o.sellerId === user.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const handleSubmitOffer = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const methods: P2pPaymentMethod[] = [];
    if (useBkash) methods.push('bKash');
    if (useNagad) methods.push('Nagad');
    if (methods.length === 0) {
      setFormError('কমপক্ষে একটি পেমেন্ট মাধ্যম (বিকাশ বা নগদ) নির্বাচন করুন।');
      return;
    }
    const r = Number(rateBdt);
    const avail = Number(availableUsd);
    const min = Number(minUsd);
    const max = Number(maxUsd);
    if (!Number.isFinite(r) || r < 50 || r > 200) {
      setFormError('সঠিক রেট লিখুন (৳৫০ – ৳২০০ প্রতি ডলার)।');
      return;
    }
    if (!Number.isFinite(avail) || avail < 0.5) {
      setFormError('সর্বনিম্ন পরিমাণ $0.50 হতে হবে।');
      return;
    }
    if (!Number.isFinite(min) || !Number.isFinite(max) || min <= 0 || max < min || max > avail) {
      setFormError('সর্বনিম্ন ও সর্বোচ্চ সীমা সঠিকভাবে দিন।');
      return;
    }
    if (!isValidBdPhone(paymentNumber)) {
      setFormError('সঠিক ১১ সংখ্যার বিকাশ/নগদ নম্বর (01XXXXXXXXX) লিখুন।');
      return;
    }
    if (side === 'sell' && avail > user.earningBalance + user.depositBalance + 1e-6) {
      setFormError('বিক্রির জন্য আপনার ওয়ালেটে পর্যাপ্ত USD ব্যালেন্স নেই।');
      return;
    }

    onCreateOffer({
      side,
      rateBdtPerUsd: Math.round(r * 100) / 100,
      availableUsd: Math.round(avail * 100) / 100,
      minUsd: Math.round(min * 100) / 100,
      maxUsd: Math.round(max * 100) / 100,
      methods,
      paymentNumber: normalizePhone(paymentNumber),
      termsBn: termsBn.trim(),
    });
    setTab(side === 'sell' ? 'buy' : 'sell');
  };

  const handleConfirmOrder = (e: FormEvent) => {
    e.preventDefault();
    if (!activeOffer) return;
    setOrderError(null);
    const amt = Number(orderAmountUsd);
    if (!Number.isFinite(amt) || amt < activeOffer.minUsd || amt > Math.min(activeOffer.maxUsd, activeOffer.availableUsd)) {
      setOrderError(
        `সীমার মধ্যে পরিমাণ লিখুন (${formatUsd(activeOffer.minUsd)} – ${formatUsd(Math.min(activeOffer.maxUsd, activeOffer.availableUsd))})।`,
      );
      return;
    }
    onPlaceOrder({
      offerId: activeOffer.id,
      method: orderMethod,
      amountUsd: Math.round(amt * 100) / 100,
    });
    setActiveOffer(null);
    setTab('orders');
  };

  return (
    <div className="space-y-6 animate-kp-in font-bn">
      {/* Executive Obsidian P2P Header */}
      <div className="relative overflow-hidden kp-dark-grid text-white rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-[0_24px_56px_-24px_rgba(11,18,32,0.68)]">
        <div
          className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#E2136E] via-[#F58220] to-emerald-400"
          aria-hidden="true"
        />
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-300">
              <ArrowLeftRight className="w-4 h-4" />
              <span>পিটুপি (P2P) কেনাবেচা · এসক্রো সুরক্ষিত</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              বিকাশ ও নগদে সরাসরি ডলার কেনাবেচা করুন
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              ক্রেতা সরাসরি বিক্রেতার বিকাশ বা নগদ নম্বরে টাকা পাঠাবে। বিক্রেতা TrxID যাচাই করে রিলিজ না করা পর্যন্ত ডলার প্ল্যাটফর্মের এসক্রোতে সম্পূর্ণ নিরাপদ থাকে।
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <span className="px-3.5 py-2 rounded-xl bg-[#E2136E]/20 border border-[#E2136E]/40 text-pink-200 text-xs font-bold">
              বিকাশ (bKash)
            </span>
            <span className="px-3.5 py-2 rounded-xl bg-[#F58220]/20 border border-[#F58220]/40 text-orange-200 text-xs font-bold">
              নগদ (Nagad)
            </span>
            <button
              type="button"
              onClick={() => setTab('create')}
              className="px-4 py-2 rounded-xl bg-white text-slate-950 hover:bg-slate-100 text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>নতুন বিজ্ঞাপন দিন</span>
            </button>
          </div>
        </div>
      </div>

      {/* Navigation Tabs & Payment Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-0">
        <div className="flex items-center gap-1 overflow-x-auto">
          {[
            { id: 'buy' as const, label: 'কিনুন (Buy)' },
            { id: 'sell' as const, label: 'বিক্রি করুন (Sell)' },
            { id: 'orders' as const, label: `আমার অর্ডার (${myOrders.length})` },
            { id: 'create' as const, label: 'বিজ্ঞাপন পোস্ট' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-4 py-2.5 text-sm font-semibold border-b-2 whitespace-nowrap transition-colors ${
                tab === item.id
                  ? item.id === 'buy'
                    ? 'border-emerald-600 text-emerald-700'
                    : item.id === 'sell'
                      ? 'border-[#E2136E] text-[#E2136E]'
                      : 'border-slate-950 text-slate-950'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {(tab === 'buy' || tab === 'sell') && (
          <div className="flex items-center gap-1.5 pb-2">
            {(['all', 'bKash', 'Nagad'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMethodFilter(m)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                  methodFilter === m
                    ? m === 'bKash'
                      ? 'bg-[#E2136E] border-[#E2136E] text-white'
                      : m === 'Nagad'
                        ? 'bg-[#F58220] border-[#F58220] text-white'
                        : 'bg-slate-950 border-slate-950 text-white'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {m === 'all' ? 'সব মাধ্যম' : m === 'bKash' ? 'বিকাশ' : 'নগদ'}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Buy / Sell Offers Table */}
      {(tab === 'buy' || tab === 'sell') && (
        <div className="kp-card rounded-2xl overflow-hidden">
          {activeOffers.length === 0 ? (
            <div className="px-6 py-16 text-center space-y-3">
              <ArrowLeftRight className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="font-display text-base font-bold text-slate-950">
                এখনো কোনো আসল পিটুপি বিজ্ঞাপন নেই
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                এখানে কোনো ফেক বিজ্ঞাপন রাখা হয়নি। বিকাশ বা নগদে ডলার কেনাবেচার জন্য এখনই আপনার প্রথম বিজ্ঞাপনটি পোস্ট করুন।
              </p>
              <button
                type="button"
                onClick={() => setTab('create')}
                className="mt-2 px-4 py-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>পিটুপি বিজ্ঞাপন দিন</span>
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {activeOffers.map((offer) => {
                const isMine = offer.creatorId === user.id;
                return (
                  <div
                    key={offer.id}
                    className="p-5 sm:px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/90 transition-colors"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 text-xs">
                        <span className="font-bold text-slate-950 inline-flex items-center gap-1">
                          {offer.creatorVerified && <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />}
                          {offer.creatorName}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span className="text-slate-500">{formatRelativeTime(offer.createdAt)}</span>
                      </div>
                      <p className="text-xs text-slate-600">{offer.termsBn}</p>
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        {offer.methods.map((m) => (
                          <span
                            key={m}
                            className={`text-[11px] font-bold ${
                              m === 'bKash' ? 'text-[#E2136E]' : 'text-[#EA580C]'
                            }`}
                          >
                            ● {m === 'bKash' ? 'বিকাশ' : 'নগদ'}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between lg:justify-end gap-6 shrink-0">
                      <div>
                        <p className="text-[11px] text-slate-500">রেট (প্রতি $১)</p>
                        <p className="font-mono text-xl font-extrabold text-slate-950 tabular-nums">
                          ৳{offer.rateBdtPerUsd}
                        </p>
                      </div>
                      <div className="text-xs space-y-0.5 tabular-nums">
                        <p className="text-slate-600">
                          মজুত: <strong className="font-mono text-slate-950">{formatUsd(offer.availableUsd)}</strong>
                        </p>
                        <p className="text-slate-500">
                          সীমা: {formatUsd(offer.minUsd)} – {formatUsd(offer.maxUsd)}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={isMine}
                        onClick={() => {
                          setActiveOffer(offer);
                          setOrderAmountUsd(offer.minUsd.toFixed(2));
                          setOrderMethod(offer.methods[0] || 'bKash');
                          setOrderError(null);
                        }}
                        className={`px-5 py-2.5 rounded-xl text-xs font-bold text-white transition-colors whitespace-nowrap disabled:opacity-40 ${
                          tab === 'buy'
                            ? 'bg-emerald-600 hover:bg-emerald-700'
                            : 'bg-[#E2136E] hover:bg-[#c81060]'
                        }`}
                      >
                        {isMine
                          ? 'আপনার বিজ্ঞাপন'
                          : tab === 'buy'
                            ? 'কিনুন'
                            : 'বিক্রি করুন'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* My P2P Orders */}
      {tab === 'orders' && (
        <div className="space-y-4">
          {myOrders.length === 0 ? (
            <div className="kp-card rounded-2xl px-6 py-14 text-center text-sm text-slate-500">
              এখনো আপনার কোনো পিটুপি অর্ডার নেই।
            </div>
          ) : (
            myOrders.map((ord) => {
              const isBuyer = ord.buyerId === user.id;
              return (
                <div key={ord.id} className="kp-card rounded-2xl p-5 sm:p-6 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <p className="font-display text-base font-bold text-slate-950">
                        {isBuyer ? 'ডলার ক্রয় অর্ডার' : 'ডলার বিক্রয় অর্ডার'} · {formatUsd(ord.amountUsd)} (৳{ord.totalBdt})
                      </p>
                      <p className="text-xs text-slate-500 font-mono mt-0.5 tabular-nums">
                        {ord.method === 'bKash' ? 'বিকাশ' : 'নগদ'}: {ord.sellerAccount}
                        <span className="mx-1.5 text-slate-300">·</span>
                        রেট: ৳{ord.rateBdtPerUsd}/USD
                        {ord.trxId && (
                          <>
                            <span className="mx-1.5 text-slate-300">·</span>
                            TrxID: <strong className="text-slate-900">{ord.trxId}</strong>
                          </>
                        )}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-bold ${
                        ord.status === 'released'
                          ? 'text-emerald-700'
                          : ord.status === 'cancelled'
                            ? 'text-red-700'
                            : 'text-amber-700'
                      }`}
                    >
                      {ord.status === 'awaiting_payment'
                        ? 'পেমেন্টের অপেক্ষায়'
                        : ord.status === 'paid'
                          ? 'রিলিজের অপেক্ষায়'
                          : ord.status === 'released'
                            ? 'সম্পন্ন (রিলিজ হয়েছে)'
                            : 'বাতিল'}
                    </span>
                  </div>

                  {ord.status === 'awaiting_payment' && isBuyer && (
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-slate-100">
                      <input
                        type="text"
                        value={trxInputs[ord.id] || ''}
                        onChange={(e) => setTrxInputs((p) => ({ ...p, [ord.id]: e.target.value }))}
                        placeholder="টাকা পাঠিয়ে বিকাশ/নগদ TrxID লিখুন"
                        className="kp-input flex-1 h-10 px-3.5 rounded-xl border border-slate-200 text-xs font-mono uppercase"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const t = (trxInputs[ord.id] || '').trim().toUpperCase();
                          if (t.length < 5) return;
                          onMarkOrderPaid(ord.id, t);
                        }}
                        className="px-4 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>টাকা পাঠিয়েছি</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onCancelOrder(ord.id)}
                        className="px-3.5 h-10 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-600"
                      >
                        বাতিল
                      </button>
                    </div>
                  )}

                  {ord.status === 'paid' && !isBuyer && (
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                      <p className="text-xs text-slate-600 inline-flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-amber-600" />
                        <span>আপনার {ord.method === 'bKash' ? 'বিকাশ' : 'নগদ'} নম্বরে ৳{ord.totalBdt} ঢুকলে রিলিজ করুন।</span>
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onReleaseOrder(ord.id)}
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>টাকা পেয়েছি, রিলিজ করুন</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onCancelOrder(ord.id)}
                          className="px-3 py-2 rounded-xl border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-1"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>বাতিল</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Create P2P Offer Form */}
      {tab === 'create' && (
        <form onSubmit={handleSubmitOffer} className="kp-card rounded-2xl p-6 sm:p-8 space-y-5 max-w-2xl">
          <div>
            <h3 className="font-display text-lg font-bold text-slate-950">
              নতুন পিটুপি (P2P) বিজ্ঞাপন পোস্ট করুন
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              উপলব্ধ ওয়ালেট ব্যালেন্স: <strong className="font-mono text-slate-900">{formatUsd(user.depositBalance + user.earningBalance)} ({formatBdt(user.depositBalance + user.earningBalance)})</strong>
            </p>
          </div>

          {formError && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setSide('sell')}
              className={`py-2.5 rounded-xl border text-xs font-bold transition-colors ${
                side === 'sell'
                  ? 'bg-[#E2136E] border-[#E2136E] text-white'
                  : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              আমি ডলার বিক্রি করব (Sell)
            </button>
            <button
              type="button"
              onClick={() => setSide('buy')}
              className={`py-2.5 rounded-xl border text-xs font-bold transition-colors ${
                side === 'buy'
                  ? 'bg-emerald-600 border-emerald-600 text-white'
                  : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              আমি ডলার কিনব (Buy)
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                প্রতি $১ এর রেট (টাকায়)
              </label>
              <input
                type="number"
                step="0.5"
                value={rateBdt}
                onChange={(e) => setRateBdt(e.target.value)}
                className="kp-input w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-slate-50/60 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                মোট পরিমাণ (USD)
              </label>
              <input
                type="number"
                step="0.1"
                value={availableUsd}
                onChange={(e) => setAvailableUsd(e.target.value)}
                className="kp-input w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-slate-50/60 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                সর্বনিম্ন অর্ডার (USD)
              </label>
              <input
                type="number"
                step="0.1"
                value={minUsd}
                onChange={(e) => setMinUsd(e.target.value)}
                className="kp-input w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-slate-50/60 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                সর্বোচ্চ অর্ডার (USD)
              </label>
              <input
                type="number"
                step="0.1"
                value={maxUsd}
                onChange={(e) => setMaxUsd(e.target.value)}
                className="kp-input w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-slate-50/60 text-sm font-mono tabular-nums"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700">
              পেমেন্ট মাধ্যম নির্বাচন করুন
            </label>
            <div className="flex flex-wrap gap-3">
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer text-xs font-bold text-[#E2136E]">
                <input
                  type="checkbox"
                  checked={useBkash}
                  onChange={(e) => setUseBkash(e.target.checked)}
                />
                <span>বিকাশ (bKash)</span>
              </label>
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer text-xs font-bold text-[#EA580C]">
                <input
                  type="checkbox"
                  checked={useNagad}
                  onChange={(e) => setUseNagad(e.target.checked)}
                />
                <span>নগদ (Nagad)</span>
              </label>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              বিকাশ / নগদ নম্বর
            </label>
            <input
              type="tel"
              value={paymentNumber}
              onChange={(e) => setPaymentNumber(e.target.value)}
              placeholder="01XXXXXXXXX"
              className="kp-input w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-slate-50/60 text-sm font-mono tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              শর্তাবলি
            </label>
            <input
              type="text"
              value={termsBn}
              onChange={(e) => setTermsBn(e.target.value)}
              className="kp-input w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-slate-50/60 text-sm"
            />
          </div>

          <button
            type="submit"
            className="px-6 py-3 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-sm font-bold transition-colors"
          >
            বিজ্ঞাপন প্রকাশ করুন
          </button>
        </form>
      )}

      {/* Order Confirmation Modal */}
      {activeOffer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-md p-4 font-bn"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleConfirmOrder}
            className="animate-kp-in w-full max-w-md rounded-3xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4"
          >
            <h3 className="font-display text-lg font-bold text-slate-950">
              পিটুপি অর্ডার নিশ্চিত করুন ({activeOffer.creatorName})
            </h3>
            {orderError && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                {orderError}
              </p>
            )}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                পরিমাণ (USD · {formatUsd(activeOffer.minUsd)}–{formatUsd(Math.min(activeOffer.maxUsd, activeOffer.availableUsd))})
              </label>
              <input
                type="number"
                step="0.1"
                value={orderAmountUsd}
                onChange={(e) => setOrderAmountUsd(e.target.value)}
                className="kp-input w-full h-11 px-3.5 rounded-xl border border-slate-200 font-mono text-sm tabular-nums"
              />
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                মোট মূল্য: <strong className="text-slate-950">৳{Math.round((Number(orderAmountUsd) || 0) * activeOffer.rateBdtPerUsd)}</strong>
              </p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                পেমেন্ট মাধ্যম
              </label>
              <div className="flex gap-2">
                {activeOffer.methods.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setOrderMethod(m)}
                    className={`flex-1 py-2 rounded-xl border text-xs font-bold ${
                      orderMethod === m
                        ? m === 'bKash'
                          ? 'bg-[#E2136E] border-[#E2136E] text-white'
                          : 'bg-[#F58220] border-[#F58220] text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    {m === 'bKash' ? 'বিকাশ' : 'নগদ'}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setActiveOffer(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
              >
                বাতিল
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                অর্ডার তৈরি করুন
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
