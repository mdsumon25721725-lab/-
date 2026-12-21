import { useState, type FormEvent } from 'react';
import { ShieldCheck, ArrowRight, AlertCircle, Lock, Sparkles, Clock } from 'lucide-react';
import type { UserAccount } from '../types/marketplace';
import {
  isDuplicateNid,
  isDuplicatePhone,
  isValidBdPhone,
  isValidNidFormat,
  normalizeNid,
  normalizePhone,
} from '../utils/validation';
import { HERO_BANNER_SRC } from '../data/seedData';
import { SafeImage } from './SafeImage';

interface AuthScreenProps {
  users: UserAccount[];
  onSignIn: (userId: string) => void;
  onCreateAccount: (payload: {
    name: string;
    email: string;
    phone: string;
    nidNumber?: string;
    authProvider: 'google' | 'email';
  }) => void;
}

export function AuthScreen({ users, onSignIn, onCreateAccount }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'signup'>(users.length === 0 ? 'signup' : 'login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [nidNumber, setNidNumber] = useState('');
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleGoogleContinue = () => {
    setError(null);
    const cleanEmail = email.trim().toLowerCase();

    if (mode === 'login') {
      if (users.length === 0) {
        setError('এখনো কোনো অ্যাকাউন্ট তৈরি করা হয়নি। আগে নতুন অ্যাকাউন্ট খুলুন।');
        setMode('signup');
        return;
      }
      const match = cleanEmail
        ? users.find((u) => u.email.toLowerCase() === cleanEmail)
        : users[0];
      if (!match) {
        setError('এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি। নতুন অ্যাকাউন্ট খুলুন।');
        return;
      }
      onSignIn(match.id);
      return;
    }

    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Google দিয়ে অ্যাকাউন্ট খুলতে অনুগ্রহ করে আপনার সঠিক ইমেইল ঠিকানাটি লিখুন।');
      return;
    }
    const existingByEmail = users.find((u) => u.email.toLowerCase() === cleanEmail);
    if (existingByEmail) {
      onSignIn(existingByEmail.id);
      return;
    }
    if (!isValidBdPhone(phone)) {
      setError('একক অ্যাকাউন্ট নীতির জন্য আপনার সঠিক ১১ সংখ্যার মোবাইল নম্বর (01XXXXXXXXX) দিন।');
      return;
    }
    const phoneDup = isDuplicatePhone(phone, users);
    if (phoneDup) {
      setError(
        `একটি ফোন নম্বর দিয়ে একটিই অ্যাকাউন্ট খোলা যাবে! এই নম্বরটি (${normalizePhone(phone)}) ইতিমধ্যে ব্যবহৃত হয়েছে।`,
      );
      return;
    }

    const cleanNid = normalizeNid(nidNumber);
    if (cleanNid) {
      if (!isValidNidFormat(cleanNid)) {
        setError('এনআইডি নম্বর অবশ্যই ১০, ১৩ অথবা ১৭ সংখ্যার হতে হবে।');
        return;
      }
      const nidDup = isDuplicateNid(cleanNid, users);
      if (nidDup) {
        setError(
          `একটি এনআইডি দিয়ে একটিই অ্যাকাউন্ট খোলা যাবে! এই এনআইডি (${cleanNid}) ইতিমধ্যে নিবন্ধিত।`,
        );
        return;
      }
    }

    onCreateAccount({
      name: name.trim() || cleanEmail.split('@')[0],
      email: cleanEmail,
      phone: normalizePhone(phone),
      nidNumber: cleanNid,
      authProvider: 'google',
    });
  };

  const handleEmailSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'login') {
      const query = loginIdentifier.trim().toLowerCase();
      if (!query) {
        setError('আপনার ইমেইল অথবা মোবাইল নম্বর লিখুন।');
        return;
      }
      const normPhone = normalizePhone(query);
      const match = users.find(
        (u) =>
          u.email.toLowerCase() === query ||
          (normPhone.length >= 10 && normalizePhone(u.phone) === normPhone),
      );
      if (!match) {
        setError('এই ইমেইল বা মোবাইল নম্বরে কোনো অ্যাকাউন্ট নেই। "নতুন অ্যাকাউন্ট" ট্যাবে গিয়ে খুলুন।');
        return;
      }
      onSignIn(match.id);
      return;
    }

    if (name.trim().length < 3) {
      setError('আপনার এনআইডি কার্ড অনুযায়ী পূর্ণ নাম লিখুন।');
      return;
    }
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('একটি সঠিক ইমেইল ঠিকানা লিখুন।');
      return;
    }
    if (users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      setError('এই ইমেইলে ইতিমধ্যে একটি অ্যাকাউন্ট আছে। লগইন করুন।');
      return;
    }
    if (!isValidBdPhone(phone)) {
      setError('সঠিক ১১ সংখ্যার বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 01712345678)।');
      return;
    }
    const dupPhone = isDuplicatePhone(phone, users);
    if (dupPhone) {
      setError(
        `একটি মোবাইল নম্বর দিয়ে একাধিক অ্যাকাউন্ট খোলা নিষেধ! (${normalizePhone(phone)} ইতিমধ্যে ব্যবহৃত)`,
      );
      return;
    }

    const cleanNid = normalizeNid(nidNumber);
    if (cleanNid) {
      if (!isValidNidFormat(cleanNid)) {
        setError('এনআইডি নম্বর অবশ্যই ১০, ১৩ অথবা ১৭ সংখ্যার হতে হবে।');
        return;
      }
      const dupNid = isDuplicateNid(cleanNid, users);
      if (dupNid) {
        setError(
          `একটি এনআইডি দিয়ে একাধিক অ্যাকাউন্ট তৈরি করা যাবে না! (${cleanNid} ইতিমধ্যে নিবন্ধিত)`,
        );
        return;
      }
    }

    onCreateAccount({
      name: name.trim(),
      email: cleanEmail,
      phone: normalizePhone(phone),
      nidNumber: cleanNid,
      authProvider: 'email',
    });
  };

  return (
    <div className="min-h-screen bg-[#f4f6f9] flex flex-col font-bn">
      <header className="w-full border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <span className="font-display text-xl font-extrabold tracking-tight text-slate-950 whitespace-nowrap shrink-0">
            KajPay
          </span>
          <div className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-600">
            <span className="whitespace-nowrap">প্রথম ২ দিন সম্পূর্ণ ফ্রি</span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span className="whitespace-nowrap">১০টি জেমিনি এআই যাচাই</span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span className="whitespace-nowrap">এসক্রো নিরাপত্তা</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'login' ? 'signup' : 'login');
              setError(null);
            }}
            className="px-4 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
          >
            {mode === 'login' ? 'নতুন অ্যাকাউন্ট' : 'লগইন করুন'}
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-8 lg:p-10">
        <div className="max-w-6xl w-full grid grid-cols-1 lg:grid-cols-12 items-stretch bg-white border border-slate-200/90 rounded-3xl overflow-hidden shadow-[0_24px_60px_-28px_rgba(11,18,32,0.22)]">
          {/* Left luxury dark editorial showcase */}
          <div className="lg:col-span-6 relative min-h-[340px] lg:min-h-[650px] bg-slate-950 flex flex-col justify-between p-8 sm:p-12 overflow-hidden">
            <SafeImage
              src={HERO_BANNER_SRC}
              alt="আধুনিক ডিজিটাল মার্কেটপ্লেস"
              className="absolute inset-0 w-full h-full object-cover opacity-55"
              fallbackLabel="KajPay"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-slate-950/75 via-slate-950/55 to-slate-950/95" />

            <div className="relative">
              <p className="text-xs font-semibold tracking-wide text-emerald-300">
                ডিজিটাল মার্কেটপ্লেস ও এসক্রো প্ল্যাটফর্ম
              </p>
              <h1 className="font-display text-3xl sm:text-[42px] font-extrabold leading-[1.18] tracking-tight text-white mt-4 text-balance">
                আসল কাজ, নিখুঁত এআই যাচাই ও নিরাপদ পেমেন্ট।
              </h1>
              <p className="mt-4 text-sm sm:text-base text-slate-200/90 leading-relaxed max-w-md">
                এখানে কোনো ফেক কাজ আগে থেকে রাখা হয় না। প্রতিটি কাজ এসক্রোতে সুরক্ষিত থাকে এবং ১০টি জেমিনি এআই এজেন্ট যাচাইয়ের পরই টাকা কর্মীর একাউন্টে পৌঁছায়।
              </p>
            </div>

            <div className="relative space-y-5 pt-8 mt-8 border-t border-white/15">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                <div className="space-y-1">
                  <Clock className="w-4 h-4 text-emerald-400" />
                  <p className="font-mono text-xl font-bold text-white tabular-nums">২ দিন</p>
                  <p className="text-xs text-slate-300">সম্পূর্ণ ০% প্ল্যাটফর্ম ফি</p>
                </div>
                <div className="space-y-1">
                  <Lock className="w-4 h-4 text-blue-400" />
                  <p className="font-mono text-xl font-bold text-white tabular-nums">$1.00</p>
                  <p className="text-xs text-slate-300">এনআইডি বোনাস (৳১০০)</p>
                </div>
                <div className="space-y-1">
                  <Sparkles className="w-4 h-4 text-emerald-400" />
                  <p className="font-mono text-xl font-bold text-white tabular-nums">১০টি AI</p>
                  <p className="text-xs text-slate-300">স্বয়ংক্রিয় প্রমাণ যাচাই</p>
                </div>
              </div>
              <p className="text-xs text-slate-400">
                সর্বোচ্চ ৫টি প্রমাণের ছবি · এক ব্যক্তি একটিই অ্যাকাউন্ট নীতি
              </p>
            </div>
          </div>

          {/* Right crisp porcelain auth form */}
          <div className="lg:col-span-6 p-7 sm:p-12 flex flex-col justify-center bg-white">
            <div className="max-w-md w-full mx-auto">
              <h2 className="font-display text-2xl sm:text-[28px] font-bold text-slate-950 tracking-tight">
                {mode === 'signup' ? 'আপনার অ্যাকাউন্ট খুলুন' : 'স্বাগতম, লগইন করুন'}
              </h2>
              <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">
                {mode === 'signup'
                  ? 'নতুন অ্যাকাউন্টে প্রথম ৪৮ ঘণ্টা ০% ফি ও এনআইডি যাচাইয়ে $১ (৳১০০) জব-পোস্টিং বোনাস।'
                  : 'আপনার নিবন্ধিত ইমেইল অথবা মোবাইল নম্বর দিয়ে প্রবেশ করুন।'}
              </p>

              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl my-6">
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setError(null);
                  }}
                  className={`py-2.5 px-3 text-sm font-semibold rounded-lg transition-all whitespace-nowrap ${
                    mode === 'signup'
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  নতুন অ্যাকাউন্ট
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                  }}
                  className={`py-2.5 px-3 text-sm font-semibold rounded-lg transition-all whitespace-nowrap ${
                    mode === 'login'
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  লগইন করুন
                </button>
              </div>

              {error && (
                <div
                  className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                  role="alert"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                  <p className="leading-snug">{error}</p>
                </div>
              )}

              <form onSubmit={handleEmailSubmit} className="space-y-4">
                {mode === 'login' ? (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      ইমেইল অথবা মোবাইল নম্বর
                    </label>
                    <input
                      type="text"
                      value={loginIdentifier}
                      onChange={(e) => setLoginIdentifier(e.target.value)}
                      placeholder="আপনার ইমেইল বা 017XXXXXXXX"
                      className="kp-input w-full h-11 px-3.5 rounded-xl border border-slate-300 bg-slate-50/40 text-sm focus:bg-white focus:outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10"
                    />
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          পূর্ণ নাম (এনআইডি অনুযায়ী)
                        </label>
                        <input
                          type="text"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="যেমন: মোঃ সুমন মিয়া"
                          required
                          className="kp-input w-full h-11 px-3.5 rounded-xl border border-slate-300 bg-slate-50/40 text-sm focus:bg-white focus:outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          ইমেইল ঠিকানা
                        </label>
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="name@gmail.com"
                          required
                          className="kp-input w-full h-11 px-3.5 rounded-xl border border-slate-300 bg-slate-50/40 text-sm focus:bg-white focus:outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          মোবাইল নম্বর (একক)
                        </label>
                        <input
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="017XXXXXXXX"
                          required
                          className="kp-input w-full h-11 px-3.5 rounded-xl border border-slate-300 bg-slate-50/40 text-sm font-mono tabular-nums focus:bg-white focus:outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          এনআইডি নম্বর (ঐচ্ছিক)
                        </label>
                        <input
                          type="text"
                          value={nidNumber}
                          onChange={(e) => setNidNumber(e.target.value)}
                          placeholder="১০, ১৩ বা ১৭ সংখ্যা"
                          className="kp-input w-full h-11 px-3.5 rounded-xl border border-slate-300 bg-slate-50/40 text-sm font-mono tabular-nums focus:bg-white focus:outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10"
                        />
                      </div>
                    </div>
                  </>
                )}

                <button
                  type="submit"
                  className="w-full h-12 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white text-sm font-bold flex items-center justify-center gap-2 transition-all shadow-[0_8px_20px_-8px_rgba(5,150,105,0.55)]"
                >
                  <span>{mode === 'signup' ? 'অ্যাকাউন্ট তৈরি করে শুরু করুন' : 'লগইন করুন'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-slate-200" />
                <span className="text-xs text-slate-400 whitespace-nowrap">অথবা</span>
                <div className="h-px flex-1 bg-slate-200" />
              </div>

              <button
                type="button"
                onClick={handleGoogleContinue}
                className="w-full h-11 px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 active:scale-[0.99] text-slate-800 text-sm font-semibold flex items-center justify-center gap-3 transition-all"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                <span>Continue with Google</span>
              </button>

              <div className="mt-6 flex items-start gap-2 text-xs text-slate-500">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  একই মোবাইল নম্বর বা এনআইডি দিয়ে একাধিক অ্যাকাউন্ট খোলা সম্পূর্ণ নিষিদ্ধ। বর্তমানে নিবন্ধিত অ্যাকাউন্ট:{' '}
                  <span className="font-mono font-semibold text-slate-800 tabular-nums">
                    {users.length}
                  </span>{' '}
                  টি।
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
