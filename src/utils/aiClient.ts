import type { AiCouncilVerdict, LiveAgentEvent } from '../types/marketplace';

export async function runAiCouncilReview(payload: {
  kind: 'kyc' | 'task_proof' | 'deposit' | 'withdrawal';
  actorName: string;
  actorEmail: string;
  accountAgeHours: number;
  subject: string;
  details: string;
  images?: string[];
  earningBalanceUsd?: number;
  requestedAmountUsd?: number;
  withdrawFeeUsd?: number;
  netPayoutUsd?: number;
  receiverAccount?: string;
}): Promise<AiCouncilVerdict> {
  const res = await fetch('/api/ai-review', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'জেমিনি এআই যাচাই ব্যর্থ হয়েছে।');
  }
  return data as AiCouncilVerdict;
}

export interface OwnerMailboxEntry extends AiCouncilVerdict {
  id: string;
  toEmail: string;
  subject: string;
  createdAt: string;
  deliveryMode: 'mailbox_log' | 'gmail_sent';
  screenshots?: string[];
  gmailMessageId?: string;
}

export async function fetchOwnerMailbox(ownerEmail: string): Promise<{
  ownerEmail: string;
  entries: OwnerMailboxEntry[];
  liveEvents: LiveAgentEvent[];
}> {
  const res = await fetch('/api/owner/mailbox', {
    headers: { 'x-owner-email': ownerEmail },
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'মেইলবক্স লোড করা যায়নি।');
  }
  return {
    ownerEmail: data.ownerEmail,
    entries: Array.isArray(data.entries) ? data.entries : [],
    liveEvents: Array.isArray(data.liveEvents) ? data.liveEvents : [],
  };
}

export async function clearOwnerMailbox(ownerEmail: string): Promise<void> {
  const res = await fetch('/api/owner/mailbox/clear', {
    method: 'POST',
    headers: { 'x-owner-email': ownerEmail },
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data?.error || 'মেইলবক্স পরিষ্কার করা যায়নি।');
  }
}

export async function markMailboxEntrySent(
  ownerEmail: string,
  entryId: string,
  gmailMessageId: string,
): Promise<void> {
  await fetch('/api/owner/mailbox/mark-sent', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-owner-email': ownerEmail,
    },
    body: JSON.stringify({ entryId, gmailMessageId }),
  });
}

export async function reportLiveEvent(payload: {
  level?: 'info' | 'success' | 'warn' | 'error';
  agentNameBn: string;
  actorName: string;
  actorEmail: string;
  actionBn: string;
  detailBn: string;
  screenshots?: string[];
}): Promise<void> {
  try {
    await fetch('/api/owner/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    // Non-blocking live telemetry logger
  }
}
