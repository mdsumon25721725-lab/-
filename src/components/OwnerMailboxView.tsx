import { useEffect, useState } from 'react';
import {
  Mail,
  RefreshCw,
  Copy,
  Check,
  ExternalLink,
  RotateCcw,
  CheckCircle2,
  XCircle,
  Send,
  Radio,
  Image as ImageIcon,
  Download,
  X,
  LogOut,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import type {
  DepositRequest,
  Job,
  JobSubmission,
  KycSubmission,
  LiveAgentEvent,
  UserAccount,
  WithdrawRequest,
} from '../types/marketplace';
import {
  clearOwnerMailbox,
  fetchOwnerMailbox,
  markMailboxEntrySent,
  type OwnerMailboxEntry,
} from '../utils/aiClient';
import {
  connectGmail,
  disconnectGmail,
  getConnectedGmailEmail,
  getGmailAccessToken,
  initGmailAuth,
  sendGmailReportWithScreenshots,
  type EmailAttachmentInput,
} from '../utils/gmailAuth';
import { generateAuditSnapshotDataUrl } from '../utils/auditSnapshot';
import {
  PRIMARY_OWNER_EMAIL,
  WITHDRAW_FEE_BDT,
  WITHDRAW_FEE_USD,
  calculateWithdrawal,
  formatBdt,
  formatRelativeTime,
  formatUsd,
  isOwnerEmail,
} from '../utils/validation';
import { AiCouncilPanel } from './AiCouncilPanel';
import { SafeImage } from './SafeImage';

interface OwnerMailboxViewProps {
  user: UserAccount;
  users: UserAccount[];
  kycSubmissions: KycSubmission[];
  deposits: DepositRequest[];
  withdrawals: WithdrawRequest[];
  submissions: JobSubmission[];
  jobs: Job[];
  onApproveKyc: (kycId: string) => void;
  onRejectKyc: (kycId: string, reason: string) => void;
  onApproveDeposit: (depositId: string) => void;
  onRejectDeposit: (depositId: string) => void;
  onApproveWithdrawal: (withdrawalId: string) => void;
  onRejectWithdrawal: (withdrawalId: string) => void;
  onApproveSubmission: (submissionId: string) => void;
  onRejectSubmission: (submissionId: string) => void;
  onResetAll: () => void;
}

function formatExactTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('bn-BD', {
      hour12: true,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return iso;
  }
}

function buildHtmlEmail(item: OwnerMailboxEntry, photoCount: number): string {
  const decisionLabel =
    item.decision === 'approve'
      ? 'অনুমোদিত (Approve)'
      : item.decision === 'reject'
        ? 'বাতিল (Reject)'
        : 'পর্যালোচনায় (Review)';
  const decisionColor =
    item.decision === 'approve'
      ? '#059669'
      : item.decision === 'reject'
        ? '#DC2626'
        : '#D97706';

  const escapeHtml = (s: string) =>
    String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const agentRows = (item.agents || [])
    .map(
      (a) => `
      <tr>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;font-weight:600;color:#0f172a">${a.id}. ${escapeHtml(a.nameBn)}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;color:${a.status === 'pass' ? '#059669' : a.status === 'warn' ? '#D97706' : '#DC2626'};font-weight:700">${a.status === 'pass' ? 'পাস' : a.status === 'warn' ? 'সতর্কতা' : 'ফেইল'}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;color:#475569">${escapeHtml(a.noteBn)}</td>
      </tr>`,
    )
    .join('');

  return `
  <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:680px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden">
    <div style="background:#0B1220;color:#ffffff;padding:20px 24px">
      <div style="font-size:12px;color:#34D399;font-weight:700">KajPay · ১০-এজেন্ট এআই অডিট রিপোর্ট</div>
      <h2 style="margin:6px 0 0;font-size:20px">${escapeHtml(item.subject)}</h2>
      <div style="margin-top:6px;font-size:12px;color:#94a3b8">ব্যবহারকারী: ${escapeHtml(item.actorName || '')} (${escapeHtml(item.actorEmail || '')})</div>
    </div>
    <div style="padding:20px 24px;color:#1e293b;line-height:1.65;font-size:14px">
      <div style="display:inline-block;padding:6px 12px;border-radius:8px;background:#f8fafc;border:1px solid ${decisionColor};color:${decisionColor};font-weight:700;margin-bottom:14px">
        সিদ্ধান্ত: ${decisionLabel} · নিশ্চয়তা ${item.confidence}%
      </div>
      <p style="margin:0 0 14px;white-space:pre-line">${escapeHtml(item.emailBodyBn)}</p>
      <p style="font-size:12px;color:#64748b;margin:0 0 12px">সংযুক্ত স্ক্রিনশট/ছবি: ${photoCount} টি (অডিট সামারি স্ক্রিনশট সহ)</p>
      <table style="width:100%;border-collapse:collapse;font-size:12px;margin-top:8px">
        <thead>
          <tr style="background:#f1f5f9">
            <th style="text-align:left;padding:8px 10px;color:#334155">এজেন্ট</th>
            <th style="text-align:left;padding:8px 10px;color:#334155">অবস্থা</th>
            <th style="text-align:left;padding:8px 10px;color:#334155">মন্তব্য</th>
          </tr>
        </thead>
        <tbody>${agentRows}</tbody>
      </table>
    </div>
  </div>`;
}

export function OwnerMailboxView({
  user,
  users,
  kycSubmissions,
  deposits,
  withdrawals,
  submissions,
  jobs,
  onApproveKyc,
  onRejectKyc,
  onApproveDeposit,
  onRejectDeposit,
  onApproveWithdrawal,
  onRejectWithdrawal,
  onApproveSubmission,
  onRejectSubmission,
  onResetAll,
}: OwnerMailboxViewProps) {
  const [entries, setEntries] = useState<OwnerMailboxEntry[]>([]);
  const [liveEvents, setLiveEvents] = useState<LiveAgentEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [livePolling, setLivePolling] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [tab, setTab] = useState<'live' | 'mailbox' | 'overrides' | 'users'>('live');

  // Gmail OAuth client state (token kept strictly in memory inside gmailAuth.ts)
  const [gmailEmail, setGmailEmail] = useState<string | null>(getConnectedGmailEmail());
  const [gmailConnected, setGmailConnected] = useState<boolean>(Boolean(getGmailAccessToken()));
  const [connectingGmail, setConnectingGmail] = useState(false);

  // Explicit user confirmation modal before sending any Gmail message
  const [confirmItem, setConfirmItem] = useState<{
    entry: OwnerMailboxEntry;
    attachments: EmailAttachmentInput[];
  } | null>(null);
  const [sendingEmail, setSendingEmail] = useState(false);

  // Free SMS Auto-TrxID Webhook state
  const [smsReceipts, setSmsReceipts] = useState<
    Array<{ id: string; trxId: string; amountBdt: number; senderPhone: string; receivedAt: string; matched: boolean }>
  >([]);
  const [webhookCopied, setWebhookCopied] = useState(false);

  // Fullscreen screenshot lightbox
  const [previewImage, setPreviewImage] = useState<{ src: string; title: string } | null>(null);

  const authorized = isOwnerEmail(user.email);

  useEffect(() => {
    const unsubscribe = initGmailAuth(
      (signedInUser) => {
        setGmailEmail(signedInUser.email);
        setGmailConnected(true);
      },
      () => {
        setGmailEmail(null);
        setGmailConnected(false);
      },
    );
    return unsubscribe;
  }, []);

  const loadMailbox = async (quiet = false) => {
    if (!authorized) return;
    if (!quiet) setLoading(true);
    try {
      const data = await fetchOwnerMailbox(user.email);
      setEntries(data.entries || []);
      setLiveEvents(data.liveEvents || []);
      try {
        const smsRes = await fetch('/api/owner/sms-receipts', {
          headers: { 'x-owner-email': user.email },
        });
        if (smsRes.ok) {
          const smsData = await smsRes.json();
          setSmsReceipts(Array.isArray(smsData.receipts) ? smsData.receipts : []);
        }
      } catch {
        // Non-blocking SMS receipts poll
      }
      setError(null);
    } catch (err) {
      if (!quiet) {
        setError(err instanceof Error ? err.message : 'মেইলবক্স লোড করা যায়নি।');
      }
    } finally {
      if (!quiet) setLoading(false);
    }
  };

  useEffect(() => {
    void loadMailbox(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.email]);

  // Real-time 2-second live polling inside Owner Mailbox
  useEffect(() => {
    if (!authorized || !livePolling) return;
    const timer = window.setInterval(() => {
      void loadMailbox(true);
    }, 2000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authorized, livePolling, user.email]);

  if (!authorized) {
    return (
      <div className="kp-card border-red-200 rounded-2xl p-10 text-center font-bn max-w-xl mx-auto">
        <h2 className="font-display text-xl font-bold text-red-700">প্রবেশাধিকার সংরক্ষিত</h2>
        <p className="text-sm text-slate-600 mt-2">
          এই পেজটি শুধুমাত্র মালিকের ইমেইল ({PRIMARY_OWNER_EMAIL}) অ্যাকাউন্টের জন্য সংরক্ষিত।
        </p>
      </div>
    );
  }

  const handleConnectGmail = async () => {
    setConnectingGmail(true);
    setError(null);
    setNotice(null);
    try {
      const result = await connectGmail();
      setGmailEmail(result.user.email);
      setGmailConnected(true);
      setNotice(`Gmail সফলভাবে সংযুক্ত হয়েছে: ${result.user.email}`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gmail সংযোগ বাতিল হয়েছে বা পপআপ ব্লক করা হয়েছে।',
      );
    } finally {
      setConnectingGmail(false);
    }
  };

  const handleDisconnectGmail = async () => {
    await disconnectGmail();
    setGmailEmail(null);
    setGmailConnected(false);
    setNotice('Gmail সংযোগ বিচ্ছিন্ন করা হয়েছে।');
  };

  const prepareSendConfirm = (item: OwnerMailboxEntry) => {
    setError(null);
    const snapshot = generateAuditSnapshotDataUrl({
      subject: item.subject,
      actorName: item.actorName || 'ব্যবহারকারী',
      actorEmail: item.actorEmail || '',
      createdAt: item.createdAt,
      verdict: item,
      photoCount: item.screenshots?.length ?? 0,
    });

    const attachments: EmailAttachmentInput[] = [];
    if (snapshot) {
      attachments.push({
        filename: `kajpay_audit_${item.id}.png`,
        dataUrl: snapshot,
      });
    }
    (item.screenshots || []).forEach((dataUrl, i) => {
      attachments.push({
        filename: `proof_${i + 1}.jpg`,
        dataUrl,
      });
    });

    setConfirmItem({ entry: item, attachments });
  };

  const executeConfirmedSend = async () => {
    if (!confirmItem) return;
    const token = getGmailAccessToken();
    if (!token) {
      setConfirmItem(null);
      setError('প্রথমে উপরের "Sign in with Google" বাটন থেকে Gmail সংযোগ করুন।');
      return;
    }
    setSendingEmail(true);
    setError(null);
    try {
      const sent = await sendGmailReportWithScreenshots({
        accessToken: token,
        toEmail: PRIMARY_OWNER_EMAIL,
        subject: confirmItem.entry.subject,
        bodyText: confirmItem.entry.emailBodyBn,
        htmlBody: buildHtmlEmail(confirmItem.entry, confirmItem.attachments.length),
        attachments: confirmItem.attachments,
      });
      await markMailboxEntrySent(user.email, confirmItem.entry.id, sent.id);
      setNotice(
        `রিপোর্টটি ${confirmItem.attachments.length}টি স্ক্রিনশটসহ সরাসরি ${PRIMARY_OWNER_EMAIL} এ পাঠানো হয়েছে।`,
      );
      setConfirmItem(null);
      void loadMailbox(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gmail পাঠানো যায়নি।');
      setConfirmItem(null);
    } finally {
      setSendingEmail(false);
    }
  };

  const handleCopy = async (item: OwnerMailboxEntry) => {
    try {
      const text = `To: ${PRIMARY_OWNER_EMAIL}\nSubject: ${item.subject}\nDecision: ${item.decision} (${item.confidence}%)\n\n${item.emailBodyBn}`;
      await navigator.clipboard.writeText(text);
      setCopiedId(item.id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      setCopiedId(null);
    }
  };

  const handleClear = async () => {
    try {
      await clearOwnerMailbox(user.email);
      setEntries([]);
      setLiveEvents([]);
      setNotice('লাইভ লগ ও রিপোর্ট তালিকা পরিষ্কার করা হয়েছে।');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'মুছে ফেলা যায়নি।');
    }
  };

  const openSnapshotPreview = (item: OwnerMailboxEntry) => {
    const url = generateAuditSnapshotDataUrl({
      subject: item.subject,
      actorName: item.actorName || 'ব্যবহারকারী',
      actorEmail: item.actorEmail || '',
      createdAt: item.createdAt,
      verdict: item,
      photoCount: item.screenshots?.length ?? 0,
    });
    if (url) {
      setPreviewImage({ src: url, title: `অডিট স্ক্রিনশট — ${item.subject}` });
    }
  };

  const pendingKyc = kycSubmissions.filter((k) => k.status === 'pending');
  const pendingDeps = deposits.filter((d) => d.status === 'pending');
  const pendingWds = withdrawals.filter((w) => w.status === 'pending');
  const pendingSubs = submissions.filter((s) => s.status === 'pending' || s.status === 'disputed');
  const totalWithdrawFeeRevenueUsd = withdrawals
    .filter((w) => w.status !== 'rejected')
    .reduce((sum, w) => sum + (w.feeUsd ?? WITHDRAW_FEE_USD), 0);

  return (
    <div className="space-y-6 animate-kp-in font-bn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-950 tracking-tight">
            মালিকের গোপন এআই মেইলবক্স ও লাইভ মনিটর
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            প্রতি সেকেন্ডের এজেন্ট কার্যক্রম ও স্ক্রিনশট এখানে দেখা যাবে এবং অনুমোদনের পর সরাসরি{' '}
            <span className="font-mono font-semibold text-slate-900">{PRIMARY_OWNER_EMAIL}</span> এ পাঠানো যাবে।
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={() => setLivePolling((v) => !v)}
            className={`px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              livePolling
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-white border-slate-200 text-slate-600'
            }`}
          >
            <Radio className={`w-3.5 h-3.5 ${livePolling ? 'text-emerald-600' : 'text-slate-400'}`} />
            <span>{livePolling ? 'লাইভ আপডেট চালু (২সে.)' : 'লাইভ আপডেট বন্ধ'}</span>
          </button>
          <button
            type="button"
            onClick={() => void loadMailbox(false)}
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>রিফ্রেশ</span>
          </button>
          <button
            type="button"
            onClick={onResetAll}
            className="px-3.5 py-2 rounded-xl border border-red-200 bg-white hover:bg-red-50 text-xs font-semibold text-red-700 flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>সব ডাটা রিসেট</span>
          </button>
        </div>
      </div>

      {/* Gmail Direct Connection Panel */}
      <div className="kp-dark-grid text-white border border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex items-center gap-2">
            <Mail className="w-4 h-4 text-emerald-400 shrink-0" />
            <p className="text-sm font-bold text-white">
              {gmailConnected
                ? `Gmail সংযুক্ত আছে: ${gmailEmail || PRIMARY_OWNER_EMAIL}`
                : `সরাসরি ${PRIMARY_OWNER_EMAIL}-এ স্ক্রিনশটসহ ইমেইল পাঠাতে Gmail সংযুক্ত করুন`}
            </p>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            প্রতি সেকেন্ডে টানা ইমেইল পাঠালে Gmail তা স্প্যাম হিসেবে ব্লক করে দেয়। তাই প্রতিটি এজেন্টের কাজ সেকেন্ডে সেকেন্ডে নিচের{' '}
            <strong className="text-white">লাইভ মনিটর</strong>-এ দেখাবে, আর প্রতিটি রিপোর্ট আপনি নিশ্চিত করে{' '}
            <strong className="text-emerald-300">অডিট স্ক্রিনশট ও আসল ছবিসহ</strong> সরাসরি আপনার Gmail-এ পাঠাতে পারবেন।
          </p>
        </div>

        <div className="shrink-0">
          {gmailConnected ? (
            <button
              type="button"
              onClick={() => void handleDisconnectGmail()}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-white flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Gmail বিচ্ছিন্ন করুন</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleConnectGmail()}
              disabled={connectingGmail}
              className="h-11 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-900 text-sm font-semibold flex items-center gap-2.5 shadow-sm transition-colors whitespace-nowrap disabled:opacity-70"
            >
              {connectingGmail ? (
                <Loader2 className="w-4 h-4 animate-spin text-slate-700" />
              ) : (
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                </svg>
              )}
              <span>Sign in with Google</span>
            </button>
          )}
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 flex items-center justify-between gap-2">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="text-emerald-700 hover:text-emerald-950">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-slate-200 overflow-x-auto">
        <button
          type="button"
          onClick={() => setTab('live')}
          className={`px-4 py-2.5 text-sm font-semibold border-b-2 whitespace-nowrap transition-colors ${
            tab === 'live'
              ? 'border-emerald-600 text-emerald-700'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          লাইভ মনিটর ({liveEvents.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('mailbox')}
          className={`px-4 py-2.5 text-sm font-semibold border-b-2 whitespace-nowrap transition-colors ${
            tab === 'mailbox'
              ? 'border-blue-700 text-blue-700'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          এআই মেইল রিপোর্ট ({entries.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('overrides')}
          className={`px-4 py-2.5 text-sm font-semibold border-b-2 whitespace-nowrap transition-colors ${
            tab === 'overrides'
              ? 'border-blue-700 text-blue-700'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          বাকি সিদ্ধান্ত ({pendingKyc.length + pendingDeps.length + pendingWds.length + pendingSubs.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('users')}
          className={`px-4 py-2.5 text-sm font-semibold border-b-2 whitespace-nowrap transition-colors ${
            tab === 'users'
              ? 'border-blue-700 text-blue-700'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          নিবন্ধিত অ্যাকাউন্ট ({users.length})
        </button>
      </div>

      {/* LIVE SECOND-BY-SECOND AGENT STREAM */}
      {tab === 'live' && (
        <div className="space-y-3">
          {liveEvents.length === 0 ? (
            <div className="kp-card rounded-2xl px-6 py-16 text-center">
              <Radio className="w-8 h-8 text-slate-300 mx-auto mb-2.5" />
              <p className="font-display text-base font-bold text-slate-950">
                এখনো কোনো লাইভ কার্যক্রম শুরু হয়নি
              </p>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                কেউ অ্যাকাউন্ট খুললে, কাজ পোস্ট করলে, ডিপোজিট/এনআইডি বা কাজের প্রমাণ জমা দিলে প্রতিটি সেকেন্ডের আপডেট ও স্ক্রিনশট এখানে সাথে সাথে দেখা যাবে।
              </p>
            </div>
          ) : (
            <div className="kp-card rounded-2xl overflow-hidden divide-y divide-slate-100">
              {liveEvents.map((evt) => (
                <div key={evt.id} className="p-4 sm:px-6 flex flex-col gap-2.5 hover:bg-slate-50/70 transition-colors">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-x-2 text-xs">
                      <span className="font-mono font-bold text-slate-900 tabular-nums">
                        {formatExactTime(evt.timestamp)}
                      </span>
                      <span className="text-slate-300">·</span>
                      <span
                        className={`font-semibold ${
                          evt.level === 'success'
                            ? 'text-emerald-700'
                            : evt.level === 'error'
                              ? 'text-red-700'
                              : evt.level === 'warn'
                                ? 'text-amber-700'
                                : 'text-blue-700'
                        }`}
                      >
                        {evt.agentNameBn}
                      </span>
                      <span className="text-slate-300">·</span>
                      <span className="text-slate-600">
                        {evt.actorName} {evt.actorEmail ? `(${evt.actorEmail})` : ''}
                      </span>
                    </div>
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900">{evt.actionBn}</p>
                    {evt.detailBn && (
                      <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{evt.detailBn}</p>
                    )}
                  </div>
                  {evt.screenshots && evt.screenshots.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {evt.screenshots.map((src, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() =>
                            setPreviewImage({ src, title: `${evt.actionBn} — ছবি ${idx + 1}` })
                          }
                          className="w-20 h-16 rounded-lg overflow-hidden border border-slate-200 hover:border-emerald-500 transition-colors"
                        >
                          <SafeImage src={src} alt={`স্ক্রিনশট ${idx + 1}`} className="w-full h-full object-cover" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* AI MAILBOX REPORTS WITH SCREENSHOTS & GMAIL SEND */}
      {tab === 'mailbox' && (
        <div className="space-y-4">
          {entries.length > 0 && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => void handleClear()}
                className="text-xs text-slate-500 hover:text-red-700 underline"
              >
                মেইল লগ ও লাইভ ইতিহাস পরিষ্কার করুন
              </button>
            </div>
          )}

          {entries.length === 0 ? (
            <div className="kp-card rounded-2xl px-6 py-16 text-center">
              <Mail className="w-8 h-8 text-slate-300 mx-auto mb-2.5" />
              <p className="font-display text-base font-bold text-slate-950">
                এখনো কোনো এআই রিপোর্ট আসেনি
              </p>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                যখন কেউ এনআইডি, ডিপোজিট বা কাজ জমা দিবে, ১০টি জেমিনি এআই এজেন্ট যাচাই করে স্ক্রিনশটসহ রিপোর্ট এখানে জমা রাখবে।
              </p>
            </div>
          ) : (
            entries.map((item) => {
              const mailtoHref = `mailto:${PRIMARY_OWNER_EMAIL}?subject=${encodeURIComponent(item.subject)}&body=${encodeURIComponent(item.emailBodyBn)}`;
              const isSent = item.deliveryMode === 'gmail_sent';
              return (
                <div key={item.id} className="space-y-3 kp-card rounded-2xl p-6">
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 text-xs">
                        <span className={`font-semibold ${isSent ? 'text-emerald-700' : 'text-amber-700'}`}>
                          {isSent ? 'Gmail-এ পাঠানো হয়েছে' : 'Gmail-এ পাঠানোর অপেক্ষায়'}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span className="font-mono text-slate-500 tabular-nums">
                          {formatExactTime(item.createdAt)} ({formatRelativeTime(item.createdAt)})
                        </span>
                      </div>
                      <p className="font-display text-base font-bold text-slate-950 mt-1">
                        {item.subject}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        প্রাপক: <span className="font-mono text-slate-700">{PRIMARY_OWNER_EMAIL}</span>
                        <span className="mx-1.5 text-slate-300">·</span>
                        ব্যবহারকারী: {item.actorName} ({item.actorEmail})
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openSnapshotPreview(item)}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1.5 transition-colors"
                      >
                        <ImageIcon className="w-3.5 h-3.5 text-blue-700" />
                        <span>অডিট স্ক্রিনশট</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCopy(item)}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1 transition-colors"
                      >
                        {copiedId === item.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedId === item.id ? 'কপি হয়েছে' : 'কপি'}</span>
                      </button>
                      {gmailConnected ? (
                        <button
                          type="button"
                          onClick={() => prepareSendConfirm(item)}
                          className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>{isSent ? 'আবার পাঠান (ছবিসহ)' : 'Gmail-এ পাঠান (ছবিসহ)'}</span>
                        </button>
                      ) : (
                        <a
                          href={mailtoHref}
                          className="px-3.5 py-1.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold flex items-center gap-1 transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>মেইল খুলুন</span>
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Uploaded screenshots attached to this report */}
                  {item.screenshots && item.screenshots.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-slate-600">
                        সংযুক্ত প্রমাণ/এনআইডি স্ক্রিনশট ({item.screenshots.length}টি)
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {item.screenshots.map((src, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() =>
                              setPreviewImage({ src, title: `${item.subject} — ছবি ${idx + 1}` })
                            }
                            className="w-24 h-20 rounded-xl overflow-hidden border border-slate-200 hover:border-blue-600 transition-colors"
                          >
                            <SafeImage src={src} alt={`সংযুক্ত ছবি ${idx + 1}`} className="w-full h-full object-cover" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <p className="text-sm text-slate-700 whitespace-pre-line bg-slate-50 rounded-xl border border-slate-100 p-4 leading-relaxed">
                    {item.emailBodyBn}
                  </p>
                  <AiCouncilPanel verdict={item} />
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === 'overrides' && (
        <div className="space-y-4">
          {/* Free $0 Android SMS Forwarder bKash Auto-TrxID Webhook Setup */}
          <div className="kp-card rounded-2xl p-5 space-y-3 border-emerald-200/80 bg-emerald-50/40">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-slate-950">
                  ৳০ খরচে অটো বিকাশ TrxID যাচাই (Free SMS Webhook)
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  কোনো পেইড API কিনতে হবে না। আপনার ফোনে একটি ফ্রি Android SMS Forwarder অ্যাপ বসিয়ে নিচের ঠিকানায় বিকাশ SMS ফরওয়ার্ড করলে TrxID ও টাকা এখানেই অটোমেটিক এসে জমা হবে।
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const url = `${window.location.origin}/api/bkash/sms-webhook`;
                  try {
                    await navigator.clipboard.writeText(url);
                    setWebhookCopied(true);
                    window.setTimeout(() => setWebhookCopied(false), 1800);
                  } catch {
                    setWebhookCopied(false);
                  }
                }}
                className="px-3.5 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 self-start"
              >
                {webhookCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{webhookCopied ? 'লিঙ্ক কপি হয়েছে' : 'Webhook লিঙ্ক কপি'}</span>
              </button>
            </div>
            <p className="font-mono text-[11px] text-slate-700 bg-white border border-slate-200 rounded-lg px-3 py-2 break-all">
              POST {window.location.origin}/api/bkash/sms-webhook · JSON: {`{"message": "<বিকাশ SMS>"}`}
            </p>
            {smsReceipts.length > 0 && (
              <div className="pt-1 space-y-1">
                <p className="text-[11px] font-bold text-emerald-800">
                  সর্বশেষ প্রাপ্ত বিকাশ SMS ({smsReceipts.length}টি)
                </p>
                {smsReceipts.slice(0, 5).map((r) => (
                  <div key={r.id} className="text-xs font-mono flex items-center justify-between bg-white rounded-lg px-3 py-1.5 border border-emerald-100 tabular-nums">
                    <span>TrxID: <strong>{r.trxId}</strong> · {r.senderPhone || 'অজানা'}</span>
                    <span className="font-bold text-emerald-700">৳{r.amountBdt}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {pendingKyc.map((k) => (
            <div key={k.id} className="kp-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-sm font-bold text-slate-900">এনআইডি: {k.fullName}</p>
                <p className="text-xs text-slate-500">
                  {k.phone} · NID: {k.nidNumber} · {k.permanentAddress}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onApproveKyc(k.id)}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>অনুমোদন ($১ বোনাস)</span>
                </button>
                <button
                  type="button"
                  onClick={() => onRejectKyc(k.id, 'মালিকের সিদ্ধান্তে বাতিল করা হয়েছে।')}
                  className="px-3.5 py-2 rounded-xl border border-red-200 hover:bg-red-50 text-red-700 text-xs font-semibold flex items-center gap-1"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>বাতিল</span>
                </button>
              </div>
            </div>
          ))}

          {pendingDeps.map((d) => (
            <div key={d.id} className="kp-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-sm font-bold text-slate-900">
                  ডিপোজিট: {d.userName} · {formatBdt(d.amountUsd)} ({formatUsd(d.amountUsd)})
                </p>
                <p className="text-xs text-slate-500 font-mono">
                  {d.method} · TrxID: {d.trxId} · Sender: {d.senderAccount}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onApproveDeposit(d.id)}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                >
                  ডিপোজিট অনুমোদন
                </button>
                <button
                  type="button"
                  onClick={() => onRejectDeposit(d.id)}
                  className="px-3.5 py-2 rounded-xl border border-red-200 hover:bg-red-50 text-red-700 text-xs font-semibold"
                >
                  বাতিল
                </button>
              </div>
            </div>
          ))}

          {withdrawals.some((w) => w.status !== 'rejected') && (
            <div className="kp-dark-grid text-white rounded-2xl p-4 sm:px-6 flex flex-wrap items-center justify-between gap-3 border border-slate-800">
              <div>
                <p className="text-xs text-slate-300">মোট উত্তোলন ফি আয় (প্রতি উত্তোলনে ৳{WITHDRAW_FEE_BDT})</p>
                <p className="font-mono text-xl font-bold text-emerald-400 tabular-nums mt-0.5">
                  {formatBdt(totalWithdrawFeeRevenueUsd)} ({formatUsd(totalWithdrawFeeRevenueUsd)})
                </p>
              </div>
              <p className="text-xs text-slate-300">
                পেন্ডিং উত্তোলন: <strong className="font-mono text-white">{pendingWds.length} টি</strong> (নিজ হাতে বিকাশে পাঠান)
              </p>
            </div>
          )}

          {pendingWds.map((w) => {
            const calc = calculateWithdrawal(w.amountUsd);
            const feeUsd = w.feeUsd ?? calc.feeUsd;
            const netUsd = w.netPayoutUsd ?? calc.netPayoutUsd;
            return (
              <div key={w.id} className="kp-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-950">
                    উত্তোলন: {w.userName} · অনুরোধ {formatBdt(w.amountUsd)} ({formatUsd(w.amountUsd)})
                  </p>
                  <p className="text-xs text-slate-600 font-mono tabular-nums">
                    {w.method}: <strong className="text-slate-900">{w.receiverAccount}</strong>
                    <span className="mx-1.5 text-slate-300">·</span>
                    মালিকের ফি: <strong className="text-[#E2136E]">{formatBdt(feeUsd)}</strong>
                    <span className="mx-1.5 text-slate-300">·</span>
                    নিজ হাতে পাঠাতে হবে: <strong className="text-emerald-700">{formatBdt(netUsd)} ({formatUsd(netUsd)})</strong>
                  </p>
                  <p className="text-[11px] text-amber-700">
                    সময়সীমা: ২–৩ ঘণ্টার মধ্যে (সর্বোচ্চ ৩ দিন) বিকাশে পরিশোধ করুন।
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onApproveWithdrawal(w.id)}
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                  >
                    {formatBdt(netUsd)} পরিশোধিত
                  </button>
                  <button
                    type="button"
                    onClick={() => onRejectWithdrawal(w.id)}
                    className="px-3.5 py-2 rounded-xl border border-red-200 hover:bg-red-50 text-red-700 text-xs font-semibold"
                  >
                    বাতিল ও ফেরত
                  </button>
                </div>
              </div>
            );
          })}

          {pendingSubs.map((s) => {
            const job = jobs.find((j) => j.id === s.jobId);
            return (
              <div key={s.id} className="kp-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    কাজের প্রমাণ: {s.workerName} · {formatBdt(s.payoutAmount)}
                  </p>
                  <p className="text-xs text-slate-500">
                    কাজ: {job?.title ?? s.jobId} · প্রমাণ: {s.proofText}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onApproveSubmission(s.id)}
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                  >
                    টাকা দিন
                  </button>
                  <button
                    type="button"
                    onClick={() => onRejectSubmission(s.id)}
                    className="px-3.5 py-2 rounded-xl border border-red-200 hover:bg-red-50 text-red-700 text-xs font-semibold"
                  >
                    বাতিল ও ফেরত
                  </button>
                </div>
              </div>
            );
          })}

          {pendingKyc.length + pendingDeps.length + pendingWds.length + pendingSubs.length === 0 && (
            <div className="kp-card rounded-2xl px-6 py-12 text-center text-sm text-slate-500">
              সব অনুরোধ এআই ইতিমধ্যে যাচাই করে ফেলেছে। কোনো পেন্ডিং সিদ্ধান্ত বাকি নেই।
            </div>
          )}
        </div>
      )}

      {tab === 'users' && (
        <div className="kp-card rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50/80 text-xs text-slate-500 border-b border-slate-100">
                <tr>
                  <th className="text-left font-medium px-6 py-3">নাম ও ইমেইল</th>
                  <th className="text-left font-medium px-4 py-3">মোবাইল</th>
                  <th className="text-left font-medium px-4 py-3">এনআইডি</th>
                  <th className="text-right font-medium px-4 py-3">ডিপোজিট/বোনাস</th>
                  <th className="text-right font-medium px-6 py-3">আর্নিং</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-6 py-3">
                      <p className="font-medium text-slate-900">{u.name}</p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums">{u.phone}</td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums">{u.nidNumber || '—'}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                      {formatBdt(u.depositBalance)} / {formatBdt(u.bonusBalance)}
                    </td>
                    <td className="px-6 py-3 text-right font-mono text-xs font-semibold text-emerald-700 tabular-nums">
                      {formatBdt(u.earningBalance)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Mandatory Explicit Confirmation Modal Before Sending Gmail */}
      {confirmItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 font-bn"
          role="dialog"
          aria-modal="true"
        >
          <div className="animate-kp-in w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-950">
                ইমেইল পাঠানোর নিশ্চিতকরণ
              </h3>
              <button
                type="button"
                onClick={() => setConfirmItem(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-1.5">
                <p className="text-xs text-slate-500">প্রাপক ইমেইল</p>
                <p className="font-mono font-bold text-slate-900">{PRIMARY_OWNER_EMAIL}</p>
                <p className="text-xs text-slate-500 pt-2">বিষয়</p>
                <p className="font-semibold text-slate-900">{confirmItem.entry.subject}</p>
                <p className="text-xs text-slate-500 pt-2">সংযুক্ত স্ক্রিনশট/ছবি</p>
                <p className="font-semibold text-emerald-700">
                  মোট {confirmItem.attachments.length}টি ছবি (১টি অডিট সামারি স্ক্রিনশটসহ)
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {confirmItem.attachments.map((att, i) => (
                  <img
                    key={i}
                    src={att.dataUrl}
                    alt={att.filename}
                    className="w-20 h-14 object-cover rounded-lg border border-slate-200"
                  />
                ))}
              </div>
              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setConfirmItem(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  বাতিল
                </button>
                <button
                  type="button"
                  disabled={sendingEmail}
                  onClick={() => void executeConfirmedSend()}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5"
                >
                  {sendingEmail ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span>{sendingEmail ? 'পাঠানো হচ্ছে...' : 'নিশ্চিত করে পাঠান'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Screenshot Lightbox */}
      {previewImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 font-bn"
          onClick={() => setPreviewImage(null)}
        >
          <div
            className="max-w-4xl w-full bg-slate-900 rounded-2xl border border-white/15 overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-white truncate">{previewImage.title}</p>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={previewImage.src}
                  download="kajpay-screenshot.png"
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>ডাউনলোড</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewImage(null)}
                  className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-4 max-h-[80vh] overflow-auto flex items-center justify-center bg-slate-950">
              <img
                src={previewImage.src}
                alt={previewImage.title}
                className="max-w-full max-h-[72vh] rounded-lg object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
