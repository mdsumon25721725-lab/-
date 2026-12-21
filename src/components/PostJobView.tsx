import { useState, type FormEvent } from 'react';
import { Lock, CheckCircle2, XCircle, AlertTriangle, ShieldCheck } from 'lucide-react';
import type {
  AppView,
  Job,
  JobCategory,
  JobSubmission,
  UserAccount,
} from '../types/marketplace';
import {
  USD_TO_BDT,
  calculateEscrow,
  formatBdt,
  formatRelativeTime,
  formatUsd,
  getTrialInfo,
  round4,
} from '../utils/validation';
import { SafeImage } from './SafeImage';
import { AiCouncilPanel } from './AiCouncilPanel';

interface PostJobViewProps {
  user: UserAccount;
  jobs: Job[];
  submissions: JobSubmission[];
  onCreateJob: (payload: {
    title: string;
    category: JobCategory;
    description: string;
    instructions: string[];
    proofRequired: string;
    workerCount: number;
    payPerTask: number;
    estimatedMinutes: number;
  }) => void;
  onApproveSubmission: (submissionId: string) => void;
  onRejectSubmission: (submissionId: string) => void;
  onDisputeSubmission: (submissionId: string) => void;
  onOpenDeposit: () => void;
  onNavigate: (view: AppView) => void;
}

const JOB_CATEGORIES: Array<{ id: JobCategory; label: string }> = [
  { id: 'YouTube', label: 'ইউটিউব (YouTube)' },
  { id: 'Gmail Buy/Sell', label: 'জিমেইল ক্রয়/বিক্রয় (Gmail)' },
  { id: 'Social Media', label: 'সোশ্যাল মিডিয়া (Social Media)' },
  { id: 'App Testing', label: 'অ্যাপ টেস্টিং (App Testing)' },
  { id: 'Website Visit', label: 'ওয়েবসাইট ভিজিট (Website)' },
];

const RATE_PRESETS_BDT = [
  { label: 'ছোট কাজ · ৳৩', bdt: 3 },
  { label: 'মাঝারি কাজ · ৳১০', bdt: 10 },
  { label: 'বড় কাজ · ৳২৫', bdt: 25 },
  { label: 'বিশেষ কাজ · ৳৫০', bdt: 50 },
];

export function PostJobView({
  user,
  jobs,
  submissions,
  onCreateJob,
  onApproveSubmission,
  onRejectSubmission,
  onDisputeSubmission,
  onOpenDeposit,
  onNavigate,
}: PostJobViewProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<JobCategory>('YouTube');
  const [description, setDescription] = useState('');
  const [instructionsText, setInstructionsText] = useState('');
  const [proofRequired, setProofRequired] = useState('');
  const [workerCount, setWorkerCount] = useState('10');
  const [payPerTaskBdt, setPayPerTaskBdt] = useState('3');
  const [error, setError] = useState<string | null>(null);

  const trial = getTrialInfo(user.joinedAt);
  const parsedWorkers = Math.max(0, Math.floor(Number(workerCount) || 0));
  const parsedPayBdt = Math.max(0, Number(payPerTaskBdt) || 0);
  const parsedPayUsd = round4(parsedPayBdt / USD_TO_BDT);
  const escrow = calculateEscrow(
    parsedWorkers,
    parsedPayUsd,
    user.bonusBalance,
    user.depositBalance,
    trial.feeRate,
  );

  const myJobs = jobs.filter((j) => j.employerId === user.id);
  const myJobIds = new Set(myJobs.map((j) => j.id));
  const myJobSubmissions = submissions
    .filter((s) => myJobIds.has(s.jobId))
    .sort((a, b) => (a.status === 'pending' ? -1 : b.status === 'pending' ? 1 : 0));
  const pendingReviewCount = myJobSubmissions.filter((s) => s.status === 'pending').length;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (user.kycStatus !== 'verified') {
      setError('কাজ পোস্ট করতে আগে এনআইডি (NID) যাচাই করুন এবং $1.00 (৳100) বোনাস নিন।');
      return;
    }
    if (title.trim().length < 5) {
      setError('কাজের একটি স্পষ্ট শিরোনাম লিখুন।');
      return;
    }
    if (parsedWorkers < 1) {
      setError('কমপক্ষে ১ জন কর্মী দিতে হবে।');
      return;
    }
    if (parsedPayBdt < 3) {
      setError('প্রতিটি ছোট কাজের সর্বনিম্ন মজুরি ৳৩.০০ ($0.03)। বড় কাজের জন্য আরও বেশি দিতে পারবেন।');
      return;
    }
    if (!escrow.canAfford) {
      setError(
        `আপনার ডিপোজিট ওয়ালেটে পর্যাপ্ত টাকা নেই (${formatBdt(user.depositBalance + user.bonusBalance)})। এই কাজের জন্য ${formatBdt(escrow.total)} (${formatUsd(escrow.total)}) প্রয়োজন।`,
      );
      return;
    }

    const instructions = instructionsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    onCreateJob({
      title: title.trim(),
      category,
      description:
        description.trim() || 'কাজের নির্দেশনা সঠিকভাবে পালন করুন এবং সত্য প্রমাণ জমা দিন।',
      instructions:
        instructions.length > 0
          ? instructions
          : ['কাজের নিয়ম অনুযায়ী সম্পূর্ণ করুন এবং স্ক্রিনশট/প্রমাণ জমা দিন।'],
      proofRequired: proofRequired.trim() || 'ব্যবহারকারীর নাম/লিঙ্ক ও স্ক্রিনশট প্রমাণ।',
      workerCount: parsedWorkers,
      payPerTask: parsedPayUsd,
      estimatedMinutes: parsedPayBdt >= 25 ? 10 : parsedPayBdt >= 10 ? 5 : 3,
    });

    setTitle('');
    setDescription('');
    setInstructionsText('');
    setProofRequired('');
  };

  return (
    <div className="space-y-8 animate-kp-in font-bn">
      <div>
        <h2 className="font-display text-2xl font-bold text-slate-950 tracking-tight">
          নতুন কাজ পোস্ট ও এসক্রো হিসাব
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          ছোট কাজের জন্য প্রতিজন কর্মীর রেট ৳৩ করে কাটা যাবে। মানুষ বেশি দিলে মোট টাকা বাড়বে, আর বড় কাজের জন্য বেশি টাকা নির্ধারণ করবেন।
        </p>
      </div>

      {/* Main 2-column split */}
      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 kp-card rounded-2xl p-6 sm:p-7 space-y-5">
          {user.kycStatus !== 'verified' && (
            <div className="rounded-xl border border-blue-200/80 bg-blue-50/70 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-sm text-blue-900">
                <ShieldCheck className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">কাজ পোস্ট করতে এনআইডি যাচাই জরুরি</p>
                  <p className="text-xs text-blue-800/80">
                    এনআইডি যাচাই করলেই পাবেন $1.00 (৳১০০) ফ্রি জব-পোস্টিং বোনাস।
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('kyc')}
                className="px-3.5 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold whitespace-nowrap shrink-0"
              >
                এনআইডি যাচাই করুন
              </button>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                কাজের শিরোনাম
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="যেমন: আমার ইউটিউব চ্যানেল সাবস্ক্রাইব করুন"
                className="kp-input w-full h-11 px-3.5 rounded-xl text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                কাজের ধরন
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as JobCategory)}
                className="kp-input w-full h-11 px-3 rounded-xl text-sm"
              >
                {JOB_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Quick rate presets (৳3 small job -> larger jobs) */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              কাজের আকার অনুযায়ী প্রতিজনের রেট বেছে নিন (সর্বনিম্ন ৳৩)
            </label>
            <div className="flex flex-wrap gap-2">
              {RATE_PRESETS_BDT.map((preset) => {
                const active = parsedPayBdt === preset.bdt;
                return (
                  <button
                    key={preset.bdt}
                    type="button"
                    onClick={() => setPayPerTaskBdt(String(preset.bdt))}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all whitespace-nowrap ${
                      active
                        ? 'bg-slate-950 border-slate-950 text-white shadow-sm'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                কতজন কর্মী লাগবে? (মানুষ বেশি হলে খরচ বাড়বে)
              </label>
              <input
                type="number"
                min="1"
                value={workerCount}
                onChange={(e) => setWorkerCount(e.target.value)}
                className="kp-input w-full h-11 px-3.5 rounded-xl text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                প্রতিজন কর্মীর মজুরি (টাকা ৳ · সর্বনিম্ন ৳৩)
              </label>
              <input
                type="number"
                step="1"
                min="3"
                value={payPerTaskBdt}
                onChange={(e) => setPayPerTaskBdt(e.target.value)}
                className="kp-input w-full h-11 px-3.5 rounded-xl text-sm font-mono tabular-nums"
              />
              <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                ডলারে: {formatUsd(parsedPayUsd)} / জন
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              সংক্ষিপ্ত বিবরণ
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="কাজটি সম্পর্কে সংক্ষেপে লিখুন..."
              className="kp-input w-full h-11 px-3.5 rounded-xl text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              কাজের ধাপসমূহ (প্রতি লাইনে একটি ধাপ)
            </label>
            <textarea
              rows={3}
              value={instructionsText}
              onChange={(e) => setInstructionsText(e.target.value)}
              placeholder={'১. লিঙ্কে গিয়ে ভিডিওটি ২ মিনিট দেখুন\n২. লাইক ও সাবস্ক্রাইব করুন\n৩. পরিষ্কার স্ক্রিনশট দিন'}
              className="kp-input w-full px-3.5 py-2.5 rounded-xl text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              কী প্রমাণ দিতে হবে?
            </label>
            <input
              type="text"
              value={proofRequired}
              onChange={(e) => setProofRequired(e.target.value)}
              placeholder="যেমন: আপনার চ্যানেলের নাম ও স্ক্রিনশট"
              className="kp-input w-full h-11 px-3.5 rounded-xl text-sm"
            />
          </div>
        </div>

        {/* Executive Dark Obsidian Escrow Receipt Terminal */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 kp-dark-grid text-white border border-slate-800 rounded-2xl p-6 sm:p-7 space-y-5 shadow-[0_20px_50px_-24px_rgba(11,18,32,0.65)]">
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-white/10">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-emerald-400" />
              <h3 className="font-display text-base font-bold text-white">
                এসক্রো রসিদ ও হিসাব
              </h3>
            </div>
            <span className="text-xs font-medium text-emerald-300">
              {trial.isFreeTrial ? '০% ফ্রি ট্রায়াল' : '৫% ফি'}
            </span>
          </div>

          <div className="space-y-3 text-sm border-b border-white/10 pb-5">
            <div className="flex items-center justify-between gap-4">
              <span className="text-slate-300">
                {parsedWorkers} জন কর্মী × ৳{parsedPayBdt} ({formatUsd(parsedPayUsd)})
              </span>
              <span className="font-mono font-semibold text-white tabular-nums">
                {formatBdt(escrow.subtotal)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-slate-300">
                {trial.isFreeTrial
                  ? `প্ল্যাটফর্ম ফি (${trial.remainingLabelBn})`
                  : 'প্ল্যাটফর্ম এসক্রো ফি (৫%)'}
              </span>
              <span
                className={`font-mono font-semibold tabular-nums ${
                  trial.isFreeTrial ? 'text-emerald-400' : 'text-white'
                }`}
              >
                {trial.isFreeTrial ? 'ফ্রি (৳০)' : formatBdt(escrow.platformFee)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4 pt-4 border-t border-white/10">
              <span className="font-semibold text-slate-100">মোট এসক্রো লক</span>
              <div className="text-right">
                <p className="font-mono text-2xl font-bold text-white tabular-nums leading-none">
                  {formatBdt(escrow.total)}
                </p>
                <p className="font-mono text-xs text-slate-400 tabular-nums mt-1">
                  {formatUsd(escrow.total)}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2.5 text-xs">
            <p className="font-semibold text-slate-200">
              কোথা থেকে কাটা যাবে (আগে বোনাস ব্যবহার হবে)
            </p>
            <div className="flex items-center justify-between text-slate-300 tabular-nums">
              <span>$১ (৳১০০) এনআইডি বোনাস থেকে</span>
              <span className="font-mono font-semibold text-blue-300">
                {formatBdt(escrow.bonusPortion)}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-300 tabular-nums">
              <span>ডিপোজিট ব্যালেন্স থেকে</span>
              <span className="font-mono font-semibold text-white">
                {formatBdt(escrow.depositPortion)}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-400 pt-2.5 border-t border-white/10 tabular-nums">
              <span>আপনার মোট জব-পোস্টিং ব্যালেন্স</span>
              <span className="font-mono font-semibold text-white">
                {formatBdt(user.depositBalance + user.bonusBalance)}
              </span>
            </div>
          </div>

          {!escrow.canAfford ? (
            <button
              type="button"
              onClick={onOpenDeposit}
              className="w-full h-12 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold transition-colors shadow-sm"
            >
              টাকা ডিপোজিট করে কাজ পোস্ট করুন
            </button>
          ) : (
            <button
              type="submit"
              disabled={user.kycStatus !== 'verified'}
              className="w-full h-12 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-700 disabled:text-slate-400 disabled:cursor-not-allowed text-slate-950 text-sm font-bold transition-colors"
            >
              {formatBdt(escrow.total)} এসক্রোতে লক করে কাজ প্রকাশ করুন
            </button>
          )}

          <p className="text-xs text-slate-400 leading-relaxed">
            কর্মী কাজ জমা দিলে সাথে সাথে টাকা পাবে না — কাজটি পেন্ডিং থাকবে এবং ১০টি জেমিনি এআই এজেন্ট যাচাই করার পরই টাকা রিলিজ হবে।
          </p>
        </div>
      </form>

      {/* Submitted Proofs Queue */}
      <div className="kp-card rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-base font-bold text-slate-950">
              পেন্ডিং কাজের প্রমাণ যাচাই
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              অনুমোদন করলে এসক্রো থেকে টাকা কর্মীর একাউন্টে যাবে · বাতিল করলে আপনার ডিপোজিটে ফেরত যাবে।
            </p>
          </div>
          <span className="text-xs font-medium text-slate-600 tabular-nums whitespace-nowrap">
            {pendingReviewCount} টি পেন্ডিং
          </span>
        </div>

        {myJobSubmissions.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900">এখনো কোনো কর্মী প্রমাণ জমা দেয়নি</p>
            <p className="text-xs text-slate-500 mt-1">
              আপনার পোস্ট করা কাজে কেউ কাজ জমা দিলে তা এখানে পেন্ডিং হিসেবে দেখাবে।
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {myJobSubmissions.map((sub) => {
              const job = jobs.find((j) => j.id === sub.jobId);
              return (
                <div
                  key={sub.id}
                  className="p-5 sm:px-6 space-y-4"
                >
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-5">
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                        <span className="font-semibold text-slate-900">{sub.workerName}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatRelativeTime(sub.submittedAt)}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-medium ${
                            sub.status === 'approved'
                              ? 'text-emerald-700'
                              : sub.status === 'rejected'
                                ? 'text-red-700'
                                : sub.status === 'disputed'
                                  ? 'text-amber-700'
                                  : 'text-blue-700'
                          }`}
                        >
                          {sub.status === 'pending'
                            ? 'পেন্ডিং'
                            : sub.status === 'approved'
                              ? 'অনুমোদিত'
                              : sub.status === 'rejected'
                                ? 'বাতিল'
                                : 'পর্যালোচনায়'}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-slate-500 truncate">
                        কাজ: {job?.title ?? sub.jobId}
                      </p>
                      <p className="text-sm text-slate-800 leading-relaxed pt-0.5">
                        {sub.proofText}
                      </p>
                      {(sub.screenshotUrls?.length ?? 0) > 0 && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {sub.screenshotUrls.map((url, idx) => (
                            <SafeImage
                              key={idx}
                              src={url}
                              alt={`প্রমাণ ছবি ${idx + 1}`}
                              className="w-24 h-20 object-cover rounded-lg border border-slate-200"
                              fallbackLabel={`ছবি ${idx + 1}`}
                            />
                          ))}
                        </div>
                      )}
                      <p className="text-xs font-mono text-slate-500 tabular-nums pt-0.5">
                        এসক্রোতে আটক টাকা: {formatBdt(sub.payoutAmount)} ({formatUsd(sub.payoutAmount)})
                      </p>
                    </div>

                  {sub.status === 'pending' && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onApproveSubmission(sub.id)}
                        className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>অনুমোদন করুন</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRejectSubmission(sub.id)}
                        className="px-3.5 py-2 rounded-lg border border-red-200 hover:bg-red-50 text-red-700 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>বাতিল করুন</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDisputeSubmission(sub.id)}
                        className="px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-medium flex items-center gap-1 whitespace-nowrap transition-colors"
                      >
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>অভিযোগ</span>
                      </button>
                    </div>
                  )}
                  </div>
                  {sub.aiVerdict && <AiCouncilPanel verdict={sub.aiVerdict} />}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* My Active Jobs table */}
      {myJobs.length > 0 && (
        <div className="kp-card rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h3 className="font-display text-base font-bold text-slate-950">
              আমার পোস্ট করা কাজসমূহ
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50/80 text-xs text-slate-500 border-b border-slate-100">
                <tr>
                  <th className="text-left font-medium px-6 py-3">কাজের নাম</th>
                  <th className="text-left font-medium px-4 py-3">ধরন</th>
                  <th className="text-right font-medium px-4 py-3">সম্পন্ন / মোট</th>
                  <th className="text-right font-medium px-4 py-3">প্রতিজন</th>
                  <th className="text-right font-medium px-6 py-3">বাকি এসক্রো</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {myJobs.map((j) => (
                  <tr key={j.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3 font-medium text-slate-900 max-w-xs truncate">
                      {j.title}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{j.category}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-700">
                      {j.completedSlots}/{j.totalSlots}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-700">
                      {formatBdt(j.payPerTask)}
                    </td>
                    <td className="px-6 py-3 text-right font-mono font-medium tabular-nums text-slate-900">
                      {formatBdt(j.escrowRemaining)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
