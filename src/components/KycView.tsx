import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ShieldCheck,
  Upload,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ArrowRight,
  Gift,
  Loader2,
} from 'lucide-react';
import type { AppView, KycSubmission, UserAccount } from '../types/marketplace';
import {
  KYC_BONUS_USD,
  compressImageFile,
  formatBdt,
  formatUsd,
  normalizeNid,
  normalizePhone,
  runAutomatedKycChecks,
} from '../utils/validation';
import { SafeImage } from './SafeImage';
import { AiCouncilPanel } from './AiCouncilPanel';

interface KycViewProps {
  user: UserAccount;
  users: UserAccount[];
  latestSubmission?: KycSubmission;
  aiReviewing: boolean;
  onSubmitKyc: (payload: {
    fullName: string;
    phone: string;
    nidNumber: string;
    permanentAddress: string;
    frontImageUrl: string;
    backImageUrl: string;
  }) => Promise<void>;
  onNavigate: (view: AppView) => void;
}

export function KycView({
  user,
  users,
  latestSubmission,
  aiReviewing,
  onSubmitKyc,
  onNavigate,
}: KycViewProps) {
  const [fullName, setFullName] = useState(latestSubmission?.fullName || user.name);
  const [phone, setPhone] = useState(latestSubmission?.phone || user.phone);
  const [nidNumber, setNidNumber] = useState(latestSubmission?.nidNumber || user.nidNumber);
  const [permanentAddress, setPermanentAddress] = useState(
    latestSubmission?.permanentAddress || user.permanentAddress || '',
  );
  const [frontImageUrl, setFrontImageUrl] = useState(latestSubmission?.frontImageUrl || '');
  const [backImageUrl, setBackImageUrl] = useState(latestSubmission?.backImageUrl || '');
  const [error, setError] = useState<string | null>(null);

  const checkResult = useMemo(
    () =>
      runAutomatedKycChecks({
        fullName,
        phone,
        nidNumber,
        permanentAddress,
        frontImageUrl,
        backImageUrl,
        users,
        currentUserId: user.id,
      }),
    [fullName, phone, nidNumber, permanentAddress, frontImageUrl, backImageUrl, users, user.id],
  );

  const handleUpload = (side: 'front' | 'back') => async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('JPG বা PNG ফরম্যাটে এনআইডির ছবি আপলোড করুন।');
      return;
    }
    try {
      const compressed = await compressImageFile(file);
      if (side === 'front') setFrontImageUrl(compressed);
      else setBackImageUrl(compressed);
      setError(null);
    } catch {
      setError('ছবিটি পড়া যায়নি। আবার চেষ্টা করুন।');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!checkResult.allPassed) {
      const firstFail = checkResult.checks.find((c) => !c.passed);
      setError(
        firstFail
          ? `${firstFail.labelBn}: ${firstFail.detail}`
          : 'সবগুলো এনআইডি যাচাই তথ্য সঠিকভাবে পূরণ করুন।',
      );
      return;
    }

    await onSubmitKyc({
      fullName: fullName.trim(),
      phone: normalizePhone(phone),
      nidNumber: normalizeNid(nidNumber),
      permanentAddress: permanentAddress.trim(),
      frontImageUrl,
      backImageUrl,
    });
  };

  if (user.kycStatus === 'verified') {
    return (
      <div className="max-w-3xl space-y-6 animate-kp-in font-bn">
        <div className="kp-card rounded-2xl p-8 space-y-5 border-emerald-200/80">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6 text-emerald-700" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-950 tracking-tight">
                এনআইডি যাচাই সম্পন্ন হয়েছে
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                ১০টি জেমিনি এআই এজেন্ট আপনার পরিচয়পত্র যাচাই করে অনুমোদন করেছে।
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-5 border-t border-slate-100 text-sm">
            <div>
              <p className="text-xs text-slate-500">পূর্ণ নাম</p>
              <p className="font-semibold text-slate-900 mt-0.5">{user.name}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">যাচাইকৃত এনআইডি নম্বর</p>
              <p className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                {user.nidNumber}
              </p>
            </div>
            <div className="sm:col-span-2">
              <p className="text-xs text-slate-500">স্থায়ী ঠিকানা</p>
              <p className="font-semibold text-slate-900 mt-0.5">{user.permanentAddress}</p>
            </div>
          </div>

          <div className="kp-dark-grid text-white rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Gift className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-white">
                  {formatUsd(KYC_BONUS_USD)} ({formatBdt(KYC_BONUS_USD)}) জব-পোস্টিং বোনাস যুক্ত হয়েছে
                </p>
                <p className="text-xs text-slate-300 mt-0.5">
                  অবশিষ্ট বোনাস: {formatBdt(user.bonusBalance)} · শুধু কাজ পোস্ট করার জন্য (উত্তোলনযোগ্য নয়)।
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('post-job')}
              className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <span>কাজ পোস্ট করুন</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
        {latestSubmission?.aiVerdict && <AiCouncilPanel verdict={latestSubmission.aiVerdict} />}
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-kp-in font-bn">
      <div>
        <h2 className="font-display text-2xl font-bold text-slate-950 tracking-tight">
          এনআইডি যাচাই ও $১ (৳১০০) বোনাস
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          মূল এনআইডি (ফ্রন্ট ও ব্যাক) ও স্থায়ী ঠিকানা জমা দিলে ১০টি জেমিনি এআই এজেন্ট স্বয়ংক্রিয়ভাবে যাচাই করে রিপোর্ট মালিকের মেইলে পাঠাবে।
        </p>
      </div>

      {latestSubmission?.aiVerdict && (
        <AiCouncilPanel verdict={latestSubmission.aiVerdict} />
      )}

      {user.kycStatus === 'rejected' && latestSubmission?.rejectionReason && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-5 py-3.5 text-sm text-red-800">
          <span className="font-semibold">আগের আবেদন বাতিল হয়েছে:</span>{' '}
          {latestSubmission.rejectionReason}
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 kp-card rounded-2xl p-6 sm:p-7 space-y-5">
          <div className="border-b border-slate-100 pb-4">
            <h3 className="font-display text-base font-bold text-slate-950">
              পরিচয়পত্রের তথ্য (কোনো নকল তথ্য গ্রহণযোগ্য নয়)
            </h3>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                পূর্ণ নাম (এনআইডি অনুযায়ী)
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="যেমন: মোঃ সুমন মিয়া"
                className="kp-input w-full h-11 px-3.5 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                মোবাইল নম্বর (একক)
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="017XXXXXXXX"
                className="kp-input w-full h-11 px-3.5 rounded-xl text-sm font-mono tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              জাতীয় পরিচয়পত্র (NID) নম্বর (১০, ১৩ বা ১৭ সংখ্যা)
            </label>
            <input
              type="text"
              value={nidNumber}
              onChange={(e) => setNidNumber(e.target.value)}
              placeholder="আপনার আসল এনআইডি নম্বর লিখুন"
              className="kp-input w-full h-11 px-3.5 rounded-xl text-sm font-mono tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              স্থায়ী ঠিকানা
            </label>
            <textarea
              rows={2}
              value={permanentAddress}
              onChange={(e) => setPermanentAddress(e.target.value)}
              placeholder="গ্রাম/বাসা, রোড, উপজেলা/থানা, জেলা, পোস্ট কোড"
              className="kp-input w-full px-3.5 py-2.5 rounded-xl text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <NidUploadBox
              label="এনআইডি সামনের অংশ"
              imageUrl={frontImageUrl}
              onChange={(e) => void handleUpload('front')(e)}
              onClear={() => setFrontImageUrl('')}
            />
            <NidUploadBox
              label="এনআইডি পিছনের অংশ"
              imageUrl={backImageUrl}
              onChange={(e) => void handleUpload('back')(e)}
              onClear={() => setBackImageUrl('')}
            />
          </div>

          <button
            type="submit"
            disabled={aiReviewing}
            className="w-full h-12 rounded-xl bg-slate-950 hover:bg-slate-800 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
          >
            {aiReviewing && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>
              {aiReviewing
                ? '১০টি জেমিনি এআই এজেন্ট যাচাই করছে...'
                : 'এনআইডি জমা দিন (এআই স্বয়ংক্রিয় যাচাই)'}
            </span>
          </button>
        </div>

        {/* Executive Dark Obsidian Pre-check Terminal */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 kp-dark-grid text-white border border-slate-800 rounded-2xl p-6 sm:p-7 space-y-5 shadow-[0_20px_50px_-24px_rgba(11,18,32,0.65)]">
          <div>
            <h3 className="font-display text-base font-bold text-white">
              স্বয়ংক্রিয় প্রাথমিক যাচাই
            </h3>
            <p className="text-xs text-slate-300 mt-1 leading-relaxed">
              জমা দেওয়ার পর ১০টি জেমিনি এআই এজেন্ট এনআইডি ছবি, ঠিকানা ও প্রতারণা যাচাই করে চূড়ান্ত সিদ্ধান্ত দিবে।
            </p>
          </div>

          <div className="space-y-2.5 pb-4 border-b border-white/10">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-300">যাচাই সম্পন্ন</span>
              <span className="font-mono font-bold text-white tabular-nums">
                {checkResult.checks.filter((c) => c.passed).length} / {checkResult.checks.length} ({checkResult.confidenceScore}%)
              </span>
            </div>
            <div className="h-2 w-full bg-white/10 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  checkResult.allPassed ? 'bg-emerald-400' : 'bg-blue-400'
                }`}
                style={{ width: `${checkResult.confidenceScore}%` }}
              />
            </div>
          </div>

          <ul className="divide-y divide-white/10">
            {checkResult.checks.map((item) => (
              <li key={item.id} className="py-2.5 flex items-start gap-2.5">
                {item.passed ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white">{item.labelBn}</p>
                  <p className={`text-xs mt-0.5 ${item.passed ? 'text-emerald-300' : 'text-slate-400'}`}>
                    {item.detail}
                  </p>
                </div>
              </li>
            ))}
          </ul>

          <div className="rounded-xl border border-white/10 bg-white/5 p-3.5 text-xs text-slate-200 space-y-1">
            <p className="font-bold text-emerald-300">বোনাস নিয়ম: $১.০০ (৳১০০) শুধু জব পোস্টের জন্য</p>
            <p className="text-slate-300 leading-relaxed">
              এই বোনাস টাকা সরাসরি উত্তোলন করা যাবে না, শুধু কাজ পোস্ট করার জন্য ব্যবহার করা যাবে।
            </p>
          </div>
        </div>
      </form>
    </div>
  );
}

function NidUploadBox({
  label,
  imageUrl,
  onChange,
  onClear,
}: {
  label: string;
  imageUrl: string;
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
  onClear: () => void;
}) {
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-semibold text-slate-700">{label}</p>
      {imageUrl ? (
        <div className="relative rounded-xl border border-slate-200 overflow-hidden bg-slate-50 h-36">
          <SafeImage src={imageUrl} alt={label} className="w-full h-full object-cover" />
          <button
            type="button"
            onClick={onClear}
            className="absolute top-2 right-2 px-2.5 py-1 rounded-lg bg-slate-950/80 text-white text-xs font-medium hover:bg-slate-950 transition-colors"
          >
            মুছুন
          </button>
        </div>
      ) : (
        <label className="flex flex-col items-center justify-center h-36 rounded-xl border border-dashed border-slate-300 hover:border-blue-600 bg-slate-50/80 hover:bg-blue-50/30 cursor-pointer px-3 text-center transition-colors">
          <Upload className="w-5 h-5 text-slate-400 mb-1.5" />
          <span className="text-xs font-semibold text-slate-700">আসল ছবি আপলোড করুন</span>
          <span className="text-[11px] text-slate-400 mt-0.5">JPG বা PNG</span>
          <input type="file" accept="image/*" onChange={onChange} className="hidden" />
        </label>
      )}
    </div>
  );
}
