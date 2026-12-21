import type { AiCouncilVerdict } from '../types/marketplace';

/**
 * Renders a crisp high-contrast PNG audit snapshot summarizing a 10-agent AI review
 * so the owner can visually inspect everything at a glance and receive it as an email screenshot.
 */
export function generateAuditSnapshotDataUrl(params: {
  subject: string;
  actorName: string;
  actorEmail: string;
  createdAt?: string;
  verdict: AiCouncilVerdict;
  photoCount?: number;
}): string {
  const width = 960;
  const agents = params.verdict.agents?.slice(0, 10) || [];
  const rows = Math.ceil(Math.max(1, agents.length) / 2);
  const height = 270 + rows * 74 + 70;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Dark slate executive canvas
  ctx.fillStyle = '#0B1220';
  ctx.fillRect(0, 0, width, height);

  // Subtle grid lines
  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 1;
  for (let x = 0; x < width; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 0; y < height; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Top accent bar
  const decisionColor =
    params.verdict.decision === 'approve'
      ? '#10B981'
      : params.verdict.decision === 'reject'
        ? '#EF4444'
        : '#F59E0B';
  ctx.fillStyle = decisionColor;
  ctx.fillRect(0, 0, width, 6);

  // Brand title
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 26px "Plus Jakarta Sans", "Hind Siliguri", sans-serif';
  ctx.fillText('KajPay · ১০-এজেন্ট এআই অডিট স্ক্রিনশট', 40, 56);

  const timeLabel = new Date(params.createdAt || Date.now()).toLocaleString('bn-BD', {
    hour12: true,
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  ctx.fillStyle = '#94A3B8';
  ctx.font = '14px "JetBrains Mono", monospace';
  ctx.fillText(`সময়: ${timeLabel}`, 40, 82);

  // Decision badge box
  const badgeText =
    params.verdict.decision === 'approve'
      ? `অনুমোদিত · ${params.verdict.confidence}%`
      : params.verdict.decision === 'reject'
        ? `বাতিল · ${params.verdict.confidence}%`
        : `পর্যালোচনায় · ${params.verdict.confidence}%`;
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(width - 260, 34, 220, 48);
  ctx.strokeStyle = decisionColor;
  ctx.lineWidth = 2;
  ctx.strokeRect(width - 260, 34, 220, 48);
  ctx.fillStyle = decisionColor;
  ctx.font = 'bold 18px "Hind Siliguri", sans-serif';
  ctx.fillText(badgeText, width - 242, 65);

  // Metadata card
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.fillRect(40, 108, width - 80, 106);
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1;
  ctx.strokeRect(40, 108, width - 80, 106);

  ctx.fillStyle = '#E2E8F0';
  ctx.font = 'bold 18px "Hind Siliguri", sans-serif';
  ctx.fillText(params.subject.slice(0, 62), 62, 140);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '14px "Hind Siliguri", sans-serif';
  ctx.fillText(
    `ব্যবহারকারী: ${params.actorName} (${params.actorEmail})  ·  ছবি সংযুক্ত: ${params.photoCount ?? 0} টি`,
    62,
    168,
  );

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '14px "Hind Siliguri", sans-serif';
  ctx.fillText((params.verdict.summaryBn || '').slice(0, 88), 62, 196);

  // Section header
  ctx.fillStyle = '#94A3B8';
  ctx.font = 'bold 13px "Hind Siliguri", sans-serif';
  ctx.fillText('১০টি জেমিনি এআই এজেন্টের পর্যবেক্ষণ ফলাফল', 40, 246);

  // Agent grid (2 columns)
  const colW = (width - 100) / 2;
  agents.forEach((agent, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = 40 + col * (colW + 20);
    const y = 262 + row * 74;

    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    ctx.fillRect(x, y, colW, 60);
    ctx.strokeStyle = 'rgba(255,255,255,0.10)';
    ctx.strokeRect(x, y, colW, 60);

    const statusColor =
      agent.status === 'pass' ? '#10B981' : agent.status === 'warn' ? '#F59E0B' : '#EF4444';
    const symbol = agent.status === 'pass' ? '✓' : agent.status === 'warn' ? '!' : '✕';

    ctx.fillStyle = statusColor;
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(symbol, x + 14, y + 36);

    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 13px "Hind Siliguri", sans-serif';
    ctx.fillText(`${String(agent.id).padStart(2, '0')}. ${agent.nameBn.slice(0, 34)}`, x + 38, y + 25);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '12px "Hind Siliguri", sans-serif';
    ctx.fillText((agent.noteBn || '').slice(0, 46), x + 38, y + 46);
  });

  // Footer
  ctx.fillStyle = '#64748B';
  ctx.font = '12px "JetBrains Mono", monospace';
  ctx.fillText(`Owner Mailbox: ${params.verdict.ownerEmail}  ·  KajPay Real-Time Audit Snapshot`, 40, height - 26);

  return canvas.toDataURL('image/png');
}
