import { useState, type ChangeEvent, type FormEvent } from 'react';
import { X, Upload, ShieldCheck, CheckCircle2, AlertCircle, Clock, Loader2 } from 'lucide-react';
import type { Job, JobSubmission } from '../types/marketplace';
import {
  MAX_PROOF_PHOTOS,
  compressImageFile,
  formatBdt,
  formatUsd,
} from '../utils/validation';
import { SafeImage } from './SafeImage';
import { AiCouncilPanel } from './AiCouncilPanel';

interface JobDetailModalProps {
  job: Job | null;
  currentUserId: string;
  existingSubmission?: JobSubmission;
  aiReviewing: boolean;
  onClose: () => void;
  onSubmitProof: (jobId: string, proofText: string, screenshotUrls: string[]) => Promise<void>;
}

export function JobDetailModal({
  job,
  currentUserId,
  existingSubmission,
  aiReviewing,
  onClose,
  onSubmitProof,
}: JobDetailModalProps) {
  const [proofText, setProofText] = useState('');
  const [screenshotUrls, setScreenshotUrls] = useState<string[]>([]);
  const [compressing, setCompressing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!job) return null;

  const isOwnJob = job.employerId === currentUserId;
  const remainingSlots = Math.max(0, job.totalSlots - job.completedSlots - job.pendingSlots);
  const canSubmit = !isOwnJob && !existingSubmission && remainingSlots > 0 && job.status === 'open';

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    const slotsLeft = MAX_PROOF_PHOTOS - screenshotUrls.length;
    if (slotsLeft <= 0) {
      setError(`সর্বোচ্চ ${MAX_PROOF_PHOTOS}টি ছবি দেওয়া যাবে। ৫টির উপরে ছবি দেওয়া যাবে না।`);
      return;
    }

    const validFiles = files.filter((f) => f.type.startsWith('image/'));
    if (validFiles.length === 0) {
      setError('অনুগ্রহ করে PNG, JPG অথবা WEBP ছবি আপলোড করুন।');
      return;
    }

    const filesToProcess = validFiles.slice(0, slotsLeft);
    if (validFiles.length > slotsLeft) {
      setError(`সর্বোচ্চ ${MAX_PROOF_PHOTOS}টি ছবি নেওয়া হয়েছে — ৫টির বেশি ছবি যোগ করা যায়নি।`);
    } else {
      setError(null);
    }

    setCompressing(true);
    try {
      const compressed = await Promise.all(filesToProcess.map((f) => compressImageFile(f)));
      setScreenshotUrls((prev) => [...prev, ...compressed].slice(0, MAX_PROOF_PHOTOS));
    } catch {
      setError('ছবি প্রসেস করতে সমস্যা হয়েছে। অন্য ছবি দিয়ে চেষ্টা করুন।');
    } finally {
      setCompressing(false);
    }
  };

  const handleRemovePhoto = (idx: number) => {
    setScreenshotUrls((prev) => prev.filter((_, i) => i !== idx));
    setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (proofText.trim().length < 5) {
      setError('প্রমাণ হিসেবে আপনার নাম, লিঙ্ক বা বিবরণ লিখুন।');
      return;
    }
    if (screenshotUrls.length > MAX_PROOF_PHOTOS) {
      setError(`৫টির উপরে ছবি দেওয়া যাবে না।`);
      return;
    }
    await onSubmitProof(job.id, proofText.trim(), screenshotUrls);
    setProofText('');
    setScreenshotUrls([]);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 overflow-y-auto font-bn"
      role="dialog"
      aria-modal="true"
      aria-labelledby="job-detail-title"
    >
      <div className="animate-kp-in w-full max-w-2xl rounded-2xl bg-white border border-slate-200/80 shadow-[0_32px_70px_-24px_rgba(11,18,32,0.55)] overflow-hidden my-auto max-h-[90vh] flex flex-col">
        <div className="px-6 py-5 border-b border-slate-100 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
              <span className="font-semibold text-blue-700">{job.category}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                {job.employerVerified && <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />}
                {job.employerName}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {job.completedSlots}/{job.totalSlots} সম্পন্ন
              </span>
            </div>
            <h2 id="job-detail-title" className="font-display text-xl font-bold text-slate-950 tracking-tight mt-1">
              {job.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-800 hover:bg-slate-100 shrink-0 transition-colors"
            aria-label="বন্ধ করুন"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 overflow-y-auto">
          <div className="kp-dark-grid text-white rounded-2xl p-5 grid grid-cols-3 gap-4">
            <div>
              <p className="text-[11px] font-medium text-slate-400">প্রতি কাজের মজুরি</p>
              <p className="font-mono text-xl font-bold text-emerald-400 tabular-nums mt-0.5">
                {formatBdt(job.payPerTask)}
              </p>
              <p className="font-mono text-[11px] text-slate-400 tabular-nums">{formatUsd(job.payPerTask)}</p>
            </div>
            <div className="border-x border-white/10 px-4">
              <p className="text-[11px] font-medium text-slate-400">বাকি জায়গা</p>
              <p className="font-mono text-xl font-bold text-white tabular-nums mt-0.5">
                {remainingSlots} / {job.totalSlots}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">খালি আছে</p>
            </div>
            <div className="pl-1">
              <p className="text-[11px] font-medium text-slate-400">যাচাই পদ্ধতি</p>
              <p className="text-sm font-bold text-blue-300 mt-1.5">১০টি জেমিনি এআই</p>
              <p className="text-[11px] text-slate-400 mt-0.5">স্বয়ংক্রিয় অডিট</p>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="font-display text-sm font-bold text-slate-950">কাজের নিয়ম</h3>
            <p className="text-sm text-slate-600 leading-relaxed">{job.description}</p>
            <ol className="space-y-2 pt-1">
              {job.instructions.map((step, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700">
                  <span className="font-mono text-xs font-bold text-blue-700 mt-0.5 shrink-0 tabular-nums">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="leading-relaxed">{step}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4">
            <p className="text-xs font-bold text-slate-800 mb-1">যা প্রমাণ দিতে হবে</p>
            <p className="text-sm text-slate-600 leading-relaxed">{job.proofRequired}</p>
          </div>

          {existingSubmission ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 space-y-2">
                <div className="flex items-center gap-2 text-amber-900 font-semibold text-sm">
                  {existingSubmission.status === 'approved' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                  ) : (
                    <Clock className="w-4 h-4 text-amber-700" />
                  )}
                  <span>
                    {existingSubmission.status === 'pending'
                      ? 'কাজটি পেন্ডিং রয়েছে — ১০টি জেমিনি এআই এজেন্ট যাচাই করছে।'
                      : existingSubmission.status === 'approved'
                        ? 'কাজটি অনুমোদিত হয়েছে — টাকা আর্নিং ওয়ালেটে যোগ হয়েছে!'
                        : existingSubmission.status === 'rejected'
                          ? 'প্রমাণ অসম্পূর্ণ বা ভুল হওয়ায় কাজটি বাতিল হয়েছে।'
                          : 'এআই অতিরিক্ত পর্যালোচনার জন্য মালিকের মেইলে রিপোর্ট পাঠিয়েছে।'}
                  </span>
                </div>
                <p className="text-sm text-slate-700">{existingSubmission.proofText}</p>
                {existingSubmission.screenshotUrls?.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2 pt-2">
                    {existingSubmission.screenshotUrls.map((url, i) => (
                      <SafeImage
                        key={i}
                        src={url}
                        alt={`প্রমাণ ছবি ${i + 1}`}
                        className="w-full h-20 object-cover rounded-xl border border-slate-200"
                      />
                    ))}
                  </div>
                )}
              </div>
              {existingSubmission.aiVerdict && (
                <AiCouncilPanel verdict={existingSubmission.aiVerdict} />
              )}
            </div>
          ) : isOwnJob ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
              এটি আপনার নিজের পোস্ট করা কাজ। <span className="font-semibold text-slate-900">কাজ পোস্ট</span> মেনুতে গিয়ে জমা দেওয়া প্রমাণ ও ১০-এজেন্ট এআই রিপোর্ট দেখুন।
            </div>
          ) : !canSubmit ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
              এই কাজের সবগুলো খালি জায়গা ইতিমধ্যে পূরণ বা পেন্ডিং হয়ে গেছে।
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 pt-4 border-t border-slate-100">
              <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-950">
                <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  কাজ জমা দেওয়ার সাথে সাথে টাকা একাউন্টে আসবে না। কাজটি <span className="font-bold">পেন্ডিং</span> থাকবে এবং ১০টি <span className="font-bold">জেমিনি এআই এজেন্ট</span> যাচাই করে অনুমোদন করলে তবেই {formatBdt(job.payPerTask)} আপনার আর্নিং ওয়ালেটে যোগ হবে।
                </p>
              </div>

              {error && (
                <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  কাজের প্রমাণ (ইউজারনেম / লিঙ্ক / বিবরণ)
                </label>
                <textarea
                  rows={3}
                  value={proofText}
                  onChange={(e) => setProofText(e.target.value)}
                  placeholder="আপনার প্রমাণ লিখুন..."
                  className="kp-input w-full px-3.5 py-2.5 rounded-xl text-sm"
                />
              </div>

              {/* Engineered 5-Slot Photo Proof Upload Grid — HARD LIMIT 5 */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700">
                    প্রমাণের ছবি আপলোড করুন (সর্বোচ্চ ৫টি — ৫টির উপরে যাবে না)
                  </label>
                  <span className="font-mono text-xs font-bold text-slate-900 tabular-nums">
                    {screenshotUrls.length}/{MAX_PROOF_PHOTOS} টি
                  </span>
                </div>

                <div className="grid grid-cols-5 gap-2">
                  {Array.from({ length: MAX_PROOF_PHOTOS }).map((_, slotIdx) => {
                    const url = screenshotUrls[slotIdx];
                    if (url) {
                      return (
                        <div
                          key={slotIdx}
                          className="relative rounded-xl border border-slate-200 overflow-hidden h-20 bg-slate-100 group"
                        >
                          <SafeImage src={url} alt={`ছবি ${slotIdx + 1}`} className="w-full h-full object-cover" />
                          <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-slate-950/75 font-mono text-[10px] font-bold text-white tabular-nums">
                            {slotIdx + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemovePhoto(slotIdx)}
                            className="absolute top-1 right-1 p-1 rounded-md bg-slate-950/80 text-white hover:bg-red-600 transition-colors"
                            aria-label={`ছবি ${slotIdx + 1} মুছুন`}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      );
                    }
                    const isNext = slotIdx === screenshotUrls.length;
                    return (
                      <label
                        key={slotIdx}
                        className={`flex flex-col items-center justify-center h-20 rounded-xl border border-dashed text-center transition-colors ${
                          isNext && !compressing
                            ? 'border-emerald-400 bg-emerald-50/40 hover:bg-emerald-50 cursor-pointer text-emerald-700'
                            : 'border-slate-200 bg-slate-50/70 text-slate-400 cursor-pointer hover:border-slate-400'
                        }`}
                      >
                        {isNext && compressing ? (
                          <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                        ) : (
                          <Upload className="w-3.5 h-3.5 mb-0.5" />
                        )}
                        <span className="font-mono text-[10px] font-semibold tabular-nums">
                          ছবি {slotIdx + 1}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          disabled={compressing}
                          onChange={(e) => void handleFileChange(e)}
                          className="hidden"
                        />
                      </label>
                    );
                  })}
                </div>
                {screenshotUrls.length >= MAX_PROOF_PHOTOS && (
                  <p className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                    সর্বোচ্চ ৫টি ছবি যুক্ত হয়ে গেছে। নতুন ছবি দিতে চাইলে আগের একটি মুছে ফেলুন।
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-sm font-semibold text-slate-700 transition-colors"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={aiReviewing || compressing}
                  className="px-5 py-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 disabled:bg-slate-300 text-white text-sm font-bold flex items-center gap-2 transition-colors"
                >
                  {aiReviewing && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{aiReviewing ? '১০টি এআই যাচাই করছে...' : 'কাজ জমা দিন (এআই যাচাই)'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
