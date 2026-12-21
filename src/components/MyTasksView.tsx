import type { AppView, Job, JobSubmission } from '../types/marketplace';
import { formatBdt, formatRelativeTime, formatUsd } from '../utils/validation';

interface MyTasksViewProps {
  currentUserId: string;
  jobs: Job[];
  submissions: JobSubmission[];
  onNavigate: (view: AppView) => void;
}

export function MyTasksView({
  currentUserId,
  jobs,
  submissions,
  onNavigate,
}: MyTasksViewProps) {
  const mine = submissions
    .filter((s) => s.workerId === currentUserId)
    .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());

  const totalPending = mine
    .filter((s) => s.status === 'pending' || s.status === 'disputed')
    .reduce((acc, s) => acc + s.payoutAmount, 0);

  const totalApproved = mine
    .filter((s) => s.status === 'approved')
    .reduce((acc, s) => acc + s.payoutAmount, 0);

  return (
    <div className="space-y-6 animate-kp-in font-bn">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-950 tracking-tight">
            আমার জমা দেওয়া কাজ
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            কাজ করার সাথে সাথে টাকা আসে না — ১০টি জেমিনি এআই এজেন্টের অনুমোদনের পর আর্নিং ওয়ালেটে যোগ হবে।
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3 shrink-0">
          <div className="kp-card rounded-xl px-4 py-2.5 min-w-[140px]">
            <p className="text-[11px] font-medium text-slate-500">পেন্ডিং আয়</p>
            <p className="font-mono text-lg font-bold text-amber-700 tabular-nums mt-0.5">
              {formatBdt(totalPending)}
            </p>
            <p className="font-mono text-[11px] text-slate-400 tabular-nums">
              {formatUsd(totalPending)}
            </p>
          </div>
          <div className="kp-dark-grid text-white border border-slate-800 rounded-xl px-4 py-2.5 min-w-[140px]">
            <p className="text-[11px] font-medium text-slate-300">অনুমোদিত আয়</p>
            <p className="font-mono text-lg font-bold text-emerald-400 tabular-nums mt-0.5">
              {formatBdt(totalApproved)}
            </p>
            <p className="font-mono text-[11px] text-slate-400 tabular-nums">
              {formatUsd(totalApproved)}
            </p>
          </div>
        </div>
      </div>

      <div className="kp-card rounded-2xl overflow-hidden">
        {mine.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="font-display text-base font-bold text-slate-950">
              আপনি এখনো কোনো কাজ জমা দেননি
            </p>
            <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
              উপলব্ধ কাজগুলো দেখে প্রমাণ জমা দিন; অনুমোদনের পর টাকা আর্নিং ওয়ালেটে যোগ হবে।
            </p>
            <button
              type="button"
              onClick={() => onNavigate('marketplace')}
              className="mt-5 px-5 py-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-sm font-semibold transition-colors"
            >
              কাজ খুঁজুন
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50/80 text-xs text-slate-500 border-b border-slate-100">
                <tr>
                  <th className="text-left font-medium px-6 py-3">কাজ</th>
                  <th className="text-left font-medium px-4 py-3">প্রমাণ</th>
                  <th className="text-left font-medium px-4 py-3">সময়</th>
                  <th className="text-left font-medium px-4 py-3">অবস্থা</th>
                  <th className="text-right font-medium px-6 py-3">মজুরি</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {mine.map((sub) => {
                  const job = jobs.find((j) => j.id === sub.jobId);
                  return (
                    <tr key={sub.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-6 py-4">
                        <p className="font-semibold text-slate-900 max-w-xs truncate">
                          {job?.title ?? sub.jobId}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">{job?.category}</p>
                      </td>
                      <td className="px-4 py-4 text-xs text-slate-600 max-w-xs truncate">
                        {sub.proofText}
                      </td>
                      <td className="px-4 py-4 text-xs text-slate-500 whitespace-nowrap">
                        {formatRelativeTime(sub.submittedAt)}
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={`text-xs font-semibold ${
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
                            ? 'পেন্ডিং (অপেক্ষমাণ)'
                            : sub.status === 'approved'
                              ? 'অনুমোদিত'
                              : sub.status === 'rejected'
                                ? 'বাতিল'
                                : 'পর্যালোচনায়'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right font-mono font-bold text-slate-950 tabular-nums whitespace-nowrap">
                        {formatBdt(sub.payoutAmount)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
