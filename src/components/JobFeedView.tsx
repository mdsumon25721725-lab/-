import { useMemo, useState } from 'react';
import { Search, ShieldCheck, ArrowRight, Clock, Plus } from 'lucide-react';
import type { Job, JobCategory, JobSubmission } from '../types/marketplace';
import { formatBdt, formatRelativeTime, formatUsd } from '../utils/validation';
import { SAMPLE_NID_SRC } from '../data/seedData';
import { SafeImage } from './SafeImage';

interface JobFeedViewProps {
  jobs: Job[];
  submissions: JobSubmission[];
  currentUserId: string;
  onSelectJob: (job: Job) => void;
  onGoPostJob: () => void;
}

const CATEGORIES: Array<'All' | JobCategory> = [
  'All',
  'YouTube',
  'Gmail Buy/Sell',
  'Social Media',
  'App Testing',
  'Website Visit',
];

const CATEGORY_LABELS: Record<'All' | JobCategory, string> = {
  All: 'সব কাজ',
  YouTube: 'ইউটিউব',
  'Gmail Buy/Sell': 'জিমেইল ক্রয়/বিক্রয়',
  'Social Media': 'সোশ্যাল মিডিয়া',
  'App Testing': 'অ্যাপ টেস্টিং',
  'Website Visit': 'ওয়েবসাইট ভিজিট',
};

export function JobFeedView({
  jobs,
  submissions,
  currentUserId,
  onSelectJob,
  onGoPostJob,
}: JobFeedViewProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | JobCategory>('All');
  const [sortBy, setSortBy] = useState<'newest' | 'highest'>('newest');

  const userSubmissionByJob = useMemo(() => {
    const map = new Map<string, JobSubmission>();
    for (const sub of submissions) {
      if (sub.workerId === currentUserId) {
        map.set(sub.jobId, sub);
      }
    }
    return map;
  }, [submissions, currentUserId]);

  const filteredJobs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return jobs
      .filter((job) => {
        if (category !== 'All' && job.category !== category) return false;
        if (!q) return true;
        return (
          job.title.toLowerCase().includes(q) ||
          (job.titleBn ?? '').toLowerCase().includes(q) ||
          job.category.toLowerCase().includes(q) ||
          job.employerName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'highest') return b.payPerTask - a.payPerTask;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  }, [jobs, search, category, sortBy]);

  return (
    <div className="space-y-6 animate-kp-in font-bn">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-950 tracking-tight">
            উপলব্ধ কাজসমূহ
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            কাজ জমা দেওয়ার সাথে সাথে টাকা আসে না — পেন্ডিং অবস্থায় ১০টি জেমিনি এআই যাচাইয়ের পর আর্নিং ভল্টে যোগ হবে।
          </p>
        </div>
        <button
          type="button"
          onClick={onGoPostJob}
          className="px-4 py-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-sm font-semibold whitespace-nowrap shrink-0 self-start sm:self-auto flex items-center gap-1.5 transition-colors shadow-sm"
        >
          <Plus className="w-4 h-4" />
          <span>নতুন কাজ পোস্ট করুন</span>
        </button>
      </div>

      {/* Unified Fintech Filter Toolbar */}
      <div className="kp-card rounded-2xl overflow-hidden">
        <div className="p-4 flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="কাজ খুঁজুন (ইউটিউব, জিমেইল, সোশ্যাল মিডিয়া, অ্যাপ টেস্টিং...)"
              className="kp-input w-full h-11 pl-10 pr-4 rounded-xl border border-slate-200 bg-slate-50/70 text-sm focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10"
            />
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="job-sort" className="text-xs font-medium text-slate-500 whitespace-nowrap">
              সাজান
            </label>
            <select
              id="job-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'newest' | 'highest')}
              className="kp-input h-11 px-3.5 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 focus:outline-none focus:border-blue-600"
            >
              <option value="newest">নতুন কাজ আগে</option>
              <option value="highest">বেশি টাকার কাজ আগে</option>
            </select>
          </div>
        </div>

        <div className="px-4 border-t border-slate-100 flex items-center gap-5 overflow-x-auto">
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`py-3 text-xs font-semibold whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                  active
                    ? 'border-emerald-600 text-slate-950'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                {CATEGORY_LABELS[cat]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Executive Clean Empty State */}
      {jobs.length === 0 ? (
        <div className="kp-card rounded-2xl overflow-hidden">
          <div
            className="h-0.5 w-full bg-gradient-to-r from-emerald-500 via-blue-600 to-[#E2136E]"
            aria-hidden="true"
          />
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-center space-y-5">
            <div>
              <p className="text-xs font-semibold text-emerald-700">
                শূন্য ফেক ডাটা · শতভাগ আসল কাজ
              </p>
              <h3 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 mt-2 text-balance">
                আপনার মার্কেটপ্লেস এখন প্রথম আসল কাজের জন্য প্রস্তুত
              </h3>
              <p className="text-sm text-slate-600 mt-2.5 leading-relaxed max-w-xl">
                এখানে আগে থেকে কোনো নকল কাজ রাখা হয়নি। নিচের তিনটি সহজ ধাপে আপনার প্রথম কাজটি পোস্ট করে ১০টি জেমিনি এআই এজেন্টের মাধ্যমে স্বয়ংক্রিয় যাচাই শুরু করুন।
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100">
              <div>
                <p className="font-mono text-xs font-bold text-blue-700">01.</p>
                <p className="text-sm font-semibold text-slate-900 mt-0.5">এনআইডি যাচাই</p>
                <p className="text-xs text-slate-500 mt-0.5">যাচাই হলেই $১ (৳১০০) জব-পোস্টিং বোনাস।</p>
              </div>
              <div>
                <p className="font-mono text-xs font-bold text-blue-700">02.</p>
                <p className="text-sm font-semibold text-slate-900 mt-0.5">কাজ পোস্ট (৳৩+)</p>
                <p className="text-xs text-slate-500 mt-0.5">প্রথম ২ দিন সম্পূর্ণ ০% প্ল্যাটফর্ম ফি।</p>
              </div>
              <div>
                <p className="font-mono text-xs font-bold text-blue-700">03.</p>
                <p className="text-sm font-semibold text-slate-900 mt-0.5">১০টি এআই যাচাই</p>
                <p className="text-xs text-slate-500 mt-0.5">সর্বোচ্চ ৫টি ছবি যাচাই করে পেমেন্ট ও মেইল।</p>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={onGoPostJob}
                className="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white text-sm font-bold inline-flex items-center gap-2 transition-all shadow-[0_8px_20px_-8px_rgba(5,150,105,0.5)]"
              >
                <span>প্রথম কাজটি পোস্ট করুন</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 relative min-h-[240px] bg-slate-100 border-t lg:border-t-0 lg:border-l border-slate-200/80 overflow-hidden flex items-center justify-center p-8">
            <SafeImage
              src={SAMPLE_NID_SRC}
              alt="নিরাপদ ভেরিফিকেশন ও এসক্রো ব্যবস্থা"
              className="w-full h-full object-cover rounded-xl shadow-sm border border-slate-200/80"
              fallbackLabel="KajPay Escrow"
            />
          </div>
          </div>
        </div>
      ) : filteredJobs.length === 0 ? (
        <div className="kp-card rounded-2xl px-6 py-14 text-center">
          <p className="font-display text-base font-bold text-slate-900">
            কোনো মিল থাকা কাজ পাওয়া যায়নি
          </p>
          <p className="text-sm text-slate-500 mt-1">
            অনুসন্ধান পরিবর্তন করুন অথবা সব কাজ দেখুন।
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setCategory('All');
            }}
            className="mt-4 px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-sm font-medium text-slate-700 transition-colors"
          >
            ফিল্টার রিসেট করুন
          </button>
        </div>
      ) : (
        <div className="kp-card rounded-2xl divide-y divide-slate-200/80 overflow-hidden">
          {filteredJobs.map((job) => {
            const filledSlots = Math.min(job.totalSlots, job.completedSlots);
            const remaining = Math.max(0, job.totalSlots - job.completedSlots - job.pendingSlots);
            const progressPct = Math.min(100, (filledSlots / Math.max(1, job.totalSlots)) * 100);
            const mySub = userSubmissionByJob.get(job.id);
            const isOwnJob = job.employerId === currentUserId;
            const isFull = remaining === 0 || job.status !== 'open';

            return (
              <div
                key={job.id}
                onClick={() => onSelectJob(job)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectJob(job);
                  }
                }}
                className="group p-5 sm:px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/95 hover:shadow-[inset_3px_0_0_#059669] transition-all cursor-pointer focus-visible:outline-none focus-visible:bg-slate-50"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                    <span className="font-semibold text-blue-700">{CATEGORY_LABELS[job.category]}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      {job.employerVerified && <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />}
                      {job.employerName}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />~{job.estimatedMinutes} মিনিট
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formatRelativeTime(job.createdAt)}</span>
                  </div>

                  <h3 className="font-display text-base font-bold text-slate-950 group-hover:text-blue-700 transition-colors">
                    {job.title}
                  </h3>
                  {job.titleBn && <p className="text-xs text-slate-500">{job.titleBn}</p>}

                  {mySub && (
                    <p
                      className={`text-xs font-semibold pt-0.5 ${
                        mySub.status === 'approved'
                          ? 'text-emerald-700'
                          : mySub.status === 'rejected'
                            ? 'text-red-700'
                            : 'text-amber-700'
                      }`}
                    >
                      {mySub.status === 'pending'
                        ? 'জমা দেওয়া হয়েছে · পেন্ডিং (এআই যাচাইয়ে)'
                        : mySub.status === 'approved'
                          ? 'অনুমোদিত · টাকা আর্নিং ভল্টে যোগ হয়েছে'
                          : mySub.status === 'rejected'
                            ? 'প্রত্যাখ্যাত হয়েছে'
                            : 'পর্যালোচনায় (মালিকের মেইলে পাঠানো হয়েছে)'}
                    </p>
                  )}
                  {isOwnJob && !mySub && (
                    <p className="text-xs font-medium text-slate-500 pt-0.5">
                      আপনার পোস্ট করা কাজ · "কাজ পোস্ট" অংশে গিয়ে প্রমাণ দেখুন
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between lg:justify-end gap-6 sm:gap-8 shrink-0">
                  <div className="w-40">
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="text-slate-500">সম্পন্ন</span>
                      <span className="font-mono font-semibold text-slate-800 tabular-nums">
                        {filledSlots}/{job.totalSlots}
                      </span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 rounded-full transition-all"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                    <p className="text-xs text-slate-500 mt-1 tabular-nums">
                      {isFull
                        ? 'কোনো খালি জায়গা নেই'
                        : `${remaining} জন বাকি${job.pendingSlots > 0 ? ` (${job.pendingSlots} পেন্ডিং)` : ''}`}
                    </p>
                  </div>

                  <div className="text-right min-w-[96px]">
                    <p className="font-mono text-xl font-bold text-emerald-700 tabular-nums">
                      {formatBdt(job.payPerTask)}
                    </p>
                    <p className="font-mono text-xs text-slate-500 tabular-nums">
                      {formatUsd(job.payPerTask)} / জন
                    </p>
                  </div>

                  <span className="hidden sm:inline-flex items-center justify-center w-10 h-10 rounded-xl border border-slate-200 bg-white text-slate-500 group-hover:border-slate-950 group-hover:bg-slate-950 group-hover:text-white transition-all">
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
