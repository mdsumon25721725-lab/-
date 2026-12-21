import { CheckCircle2, AlertTriangle, XCircle, Mail } from 'lucide-react';
import type { AiCouncilVerdict } from '../types/marketplace';

interface AiCouncilPanelProps {
  verdict: AiCouncilVerdict;
  compact?: boolean;
}

export function AiCouncilPanel({ verdict, compact = false }: AiCouncilPanelProps) {
  const decisionText =
    verdict.decision === 'approve'
      ? 'অনুমোদিত (এআই সিদ্ধান্ত)'
      : verdict.decision === 'reject'
        ? 'বাতিল (এআই সিদ্ধান্ত)'
        : 'অতিরিক্ত পর্যালোচনায় (মালিকের মেইলে পাঠানো হয়েছে)';

  const decisionClass =
    verdict.decision === 'approve'
      ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
      : verdict.decision === 'reject'
        ? 'border-red-200 bg-red-50/70 text-red-900'
        : 'border-amber-200 bg-amber-50/70 text-amber-950';

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white overflow-hidden font-bn shadow-sm">
      <div className={`px-5 py-3.5 border-b ${decisionClass} flex flex-wrap items-center justify-between gap-2`}>
        <div>
          <p className="text-xs font-bold tracking-tight">{decisionText}</p>
          <p className="text-xs opacity-90 mt-0.5 leading-relaxed">{verdict.summaryBn}</p>
        </div>
        <span className="font-mono text-xs font-bold tabular-nums shrink-0">
          নিশ্চয়তা {verdict.confidence}%
        </span>
      </div>

      {!compact && verdict.agents && verdict.agents.length > 0 && (
        <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-2.5 bg-slate-50/40">
          {verdict.agents.map((agent) => (
            <div
              key={agent.id}
              className="flex items-start gap-2.5 rounded-xl border border-slate-200/70 bg-white px-3.5 py-2.5"
            >
              {agent.status === 'pass' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : agent.status === 'warn' ? (
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900">
                  <span className="font-mono text-slate-400 mr-1 tabular-nums">{String(agent.id).padStart(2, '0')}</span>
                  {agent.nameBn}
                </p>
                <p className="text-xs text-slate-600 leading-snug mt-0.5">{agent.noteBn}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="px-5 py-2.5 border-t border-slate-100 bg-slate-950 text-xs text-slate-300 flex items-center gap-2">
        <Mail className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
        <span className="truncate">
          রিপোর্ট মালিকের মেইলবক্সে জমা হয়েছে: <span className="font-mono text-white">{verdict.ownerEmail}</span>
        </span>
      </div>
    </div>
  );
}
