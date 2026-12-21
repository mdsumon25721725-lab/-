import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const PRIMARY_OWNER_EMAIL = (process.env.ADMIN_EMAIL || 'mdsumon257217@gmail.com').trim().toLowerCase();
const ALLOWED_OWNER_EMAILS = new Set([
  PRIMARY_OWNER_EMAIL,
  'mdsumon257217@gmail.com',
  'mdsumon25721@gmail.com',
]);

interface AgentReport {
  id: number;
  nameBn: string;
  roleBn: string;
  status: 'pass' | 'warn' | 'fail';
  noteBn: string;
}

interface MailboxEntry {
  id: string;
  toEmail: string;
  subject: string;
  kind: 'kyc' | 'task_proof' | 'deposit' | 'withdrawal';
  actorName: string;
  actorEmail: string;
  decision: 'approve' | 'reject' | 'review';
  confidence: number;
  summaryBn: string;
  emailBodyBn: string;
  agents: AgentReport[];
  screenshots: string[];
  createdAt: string;
  deliveryMode: 'mailbox_log' | 'gmail_sent';
  gmailMessageId?: string;
}

interface LiveEvent {
  id: string;
  timestamp: string;
  level: 'info' | 'success' | 'warn' | 'error';
  agentNameBn: string;
  actorName: string;
  actorEmail: string;
  actionBn: string;
  detailBn: string;
  screenshots?: string[];
}

const mailboxEntries: MailboxEntry[] = [];
const liveEvents: LiveEvent[] = [];

interface SmsBkashReceipt {
  id: string;
  trxId: string;
  amountBdt: number;
  senderPhone: string;
  rawText: string;
  receivedAt: string;
  matched: boolean;
}

const smsBkashReceipts: SmsBkashReceipt[] = [];

const MARKET_SYMBOLS = [
  { symbol: 'PAXGUSDT', nameBn: 'গোল্ড (স্বর্ণ · XAU)', shortLabel: 'GOLD' },
  { symbol: 'BTCUSDT', nameBn: 'বিটকয়েন (Bitcoin)', shortLabel: 'BTC' },
  { symbol: 'ETHUSDT', nameBn: 'ইথেরিয়াম (Ethereum)', shortLabel: 'ETH' },
  { symbol: 'SOLUSDT', nameBn: 'সোলানা (Solana)', shortLabel: 'SOL' },
] as const;

let cachedTickers: { ts: number; data: unknown[] } | null = null;
const klineCache = new Map<string, { ts: number; data: unknown[] }>();

function parseBkashIncomingSms(text: string): { amountBdt: number; senderPhone: string; trxId: string } | null {
  if (!text) return null;
  // Standard Bangladesh bKash incoming Send Money / Cash In SMS pattern
  const amountMatch = text.match(/(?:received|Tk\.?|BDT)\s*([0-9,]+(?:\.[0-9]{1,2})?)/i);
  const phoneMatch = text.match(/\b(01[3-9]\d{8})\b/);
  const trxMatch = text.match(/TrxID\s*[:\s]*([A-Z0-9]{6,14})/i);
  if (!trxMatch || !amountMatch) return null;
  const amountBdt = Number(amountMatch[1].replace(/,/g, ''));
  if (!Number.isFinite(amountBdt) || amountBdt <= 0) return null;
  return {
    amountBdt,
    senderPhone: phoneMatch ? phoneMatch[1] : '',
    trxId: trxMatch[1].toUpperCase(),
  };
}

function recordLiveEvent(input: Omit<LiveEvent, 'id' | 'timestamp'>): LiveEvent {
  const evt: LiveEvent = {
    id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    ...input,
  };
  liveEvents.unshift(evt);
  if (liveEvents.length > 300) {
    liveEvents.length = 300;
  }
  return evt;
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function parseDataUrlImage(raw: unknown): { mime_type: string; data: string } | null {
  if (typeof raw !== 'string') return null;
  const match = raw.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  const mime = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
  const base64 = match[2];
  // Guard max ~4MB base64 per image
  if (base64.length > 5_500_000) return null;
  return { mime_type: mime, data: base64 };
}

function isAuthorizedOwner(req: express.Request): boolean {
  const raw = req.headers['x-owner-email'];
  if (typeof raw !== 'string') return false;
  return ALLOWED_OWNER_EMAILS.has(raw.trim().toLowerCase());
}

const app = express();
app.use(express.json({ limit: '25mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    ownerEmail: PRIMARY_OWNER_EMAIL,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    smsWebhookEnabled: true,
  });
});

// FREE Real-Time Market Prices via public Binance API (no API key needed)
app.get('/api/market/live', async (_req, res) => {
  try {
    const now = Date.now();
    if (cachedTickers && now - cachedTickers.ts < 2500) {
      res.json({ source: 'binance_live', updatedAt: new Date(cachedTickers.ts).toISOString(), tickers: cachedTickers.data });
      return;
    }
    const symbolsParam = encodeURIComponent(JSON.stringify(MARKET_SYMBOLS.map((s) => s.symbol)));
    const resp = await fetch(`https://api.binance.com/api/v3/ticker/24hr?symbols=${symbolsParam}`, {
      signal: AbortSignal.timeout(6000),
    });
    if (!resp.ok) {
      throw new Error(`Market feed returned HTTP ${resp.status}`);
    }
    const rawList = (await resp.json()) as Array<{
      symbol: string;
      lastPrice: string;
      priceChange: string;
      priceChangePercent: string;
      highPrice: string;
      lowPrice: string;
      volume: string;
    }>;
    const mapped = MARKET_SYMBOLS.map((meta) => {
      const row = rawList.find((r) => r.symbol === meta.symbol);
      return {
        symbol: meta.symbol,
        nameBn: meta.nameBn,
        shortLabel: meta.shortLabel,
        lastPrice: row ? Number(row.lastPrice) : 0,
        priceChange: row ? Number(row.priceChange) : 0,
        priceChangePercent: row ? Number(row.priceChangePercent) : 0,
        highPrice: row ? Number(row.highPrice) : 0,
        lowPrice: row ? Number(row.lowPrice) : 0,
        volume: row ? Number(row.volume) : 0,
      };
    }).filter((t) => t.lastPrice > 0);

    cachedTickers = { ts: now, data: mapped };
    res.json({ source: 'binance_live', updatedAt: new Date(now).toISOString(), tickers: mapped });
  } catch (err) {
    if (cachedTickers) {
      res.json({
        source: 'binance_cached',
        updatedAt: new Date(cachedTickers.ts).toISOString(),
        tickers: cachedTickers.data,
      });
      return;
    }
    res.status(502).json({
      error: err instanceof Error ? err.message : 'রিয়েল-টাইম মার্কেট ডাটা লোড করা যায়নি।',
    });
  }
});

// FREE Real-Time Candlesticks via public Binance Klines API
app.get('/api/market/klines', async (req, res) => {
  try {
    const symbol = String(req.query.symbol || 'BTCUSDT').toUpperCase();
    const allowedSymbols = new Set<string>(MARKET_SYMBOLS.map((s) => s.symbol));
    if (!allowedSymbols.has(symbol)) {
      res.status(400).json({ error: 'Invalid market symbol.' });
      return;
    }
    const intervalRaw = String(req.query.interval || '15m');
    const allowedIntervals = new Set(['1m', '5m', '15m', '1h', '4h', '1d']);
    const interval = allowedIntervals.has(intervalRaw) ? intervalRaw : '15m';
    const limit = Math.min(100, Math.max(20, Number(req.query.limit) || 48));
    const cacheKey = `${symbol}_${interval}_${limit}`;
    const now = Date.now();
    const hit = klineCache.get(cacheKey);
    if (hit && now - hit.ts < 8000) {
      res.json({ symbol, interval, candles: hit.data });
      return;
    }
    const resp = await fetch(
      `https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`,
      { signal: AbortSignal.timeout(6000) },
    );
    if (!resp.ok) {
      throw new Error(`Candles feed returned HTTP ${resp.status}`);
    }
    const raw = (await resp.json()) as Array<Array<string | number>>;
    const candles = raw.map((c) => ({
      openTime: Number(c[0]),
      open: Number(c[1]),
      high: Number(c[2]),
      low: Number(c[3]),
      close: Number(c[4]),
      volume: Number(c[5]),
    }));
    klineCache.set(cacheKey, { ts: now, data: candles });
    res.json({ symbol, interval, candles });
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'চার্ট ডাটা লোড করা যায়নি।',
    });
  }
});

// FREE Android SMS Forwarder Webhook for 0-cost bKash TrxID Auto-Matching (NO paid API needed!)
app.post('/api/bkash/sms-webhook', (req, res) => {
  const configuredSecret = process.env.SMS_WEBHOOK_SECRET;
  if (configuredSecret) {
    const provided = String(req.headers['x-webhook-secret'] || req.body?.secret || '');
    if (provided !== configuredSecret) {
      res.status(403).json({ error: 'Invalid webhook secret.' });
      return;
    }
  }
  const message = String(req.body?.message || req.body?.text || req.body?.body || '').trim();
  const parsed = parseBkashIncomingSms(message);
  if (!parsed) {
    res.status(400).json({ error: 'Valid bKash incoming SMS (Tk amount & TrxID) not found.' });
    return;
  }
  const duplicate = smsBkashReceipts.find((r) => r.trxId === parsed.trxId);
  if (duplicate) {
    res.json({ ok: true, duplicate: true, receipt: duplicate });
    return;
  }
  const receipt: SmsBkashReceipt = {
    id: `sms-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    trxId: parsed.trxId,
    amountBdt: parsed.amountBdt,
    senderPhone: parsed.senderPhone,
    rawText: message.slice(0, 400),
    receivedAt: new Date().toISOString(),
    matched: false,
  };
  smsBkashReceipts.unshift(receipt);
  if (smsBkashReceipts.length > 200) smsBkashReceipts.length = 200;

  recordLiveEvent({
    level: 'success',
    agentNameBn: 'বিকাশ SMS অটো-ম্যাচার (ফ্রি)',
    actorName: parsed.senderPhone || 'বিকাশ SMS',
    actorEmail: '',
    actionBn: `নতুন বিকাশ SMS পাওয়া গেছে: ৳${parsed.amountBdt} (TrxID: ${parsed.trxId})`,
    detailBn: `স্বয়ংক্রিয়ভাবে TrxID তালিকাভুক্ত হয়েছে।`,
  });
  res.json({ ok: true, receipt });
});

app.get('/api/owner/sms-receipts', (req, res) => {
  if (!isAuthorizedOwner(req)) {
    res.status(403).json({ error: 'অনুমতি নেই।' });
    return;
  }
  res.json({ receipts: smsBkashReceipts });
});

app.get('/api/owner/mailbox', (req, res) => {
  if (!isAuthorizedOwner(req)) {
    res.status(403).json({
      error: 'অনুমতি নেই। শুধুমাত্র মালিকের ইমেইল অ্যাকাউন্ট থেকে এই মেইলবক্স দেখা যাবে।',
    });
    return;
  }
  res.json({
    ownerEmail: PRIMARY_OWNER_EMAIL,
    entries: mailboxEntries,
    liveEvents,
  });
});

app.post('/api/owner/event', (req, res) => {
  const body = req.body as Partial<LiveEvent>;
  const actionBn = String(body.actionBn || '').slice(0, 180);
  if (!actionBn) {
    res.status(400).json({ error: 'Missing actionBn.' });
    return;
  }
  const level =
    body.level === 'success' || body.level === 'warn' || body.level === 'error'
      ? body.level
      : 'info';
  const rawShots = Array.isArray(body.screenshots) ? body.screenshots.slice(0, 5) : [];
  const safeShots = rawShots
    .map(parseDataUrlImage)
    .filter((i): i is { mime_type: string; data: string } => i !== null)
    .map((i) => `data:${i.mime_type};base64,${i.data}`);

  const evt = recordLiveEvent({
    level,
    agentNameBn: String(body.agentNameBn || 'সিস্টেম মনিটর এজেন্ট').slice(0, 100),
    actorName: String(body.actorName || 'অজানা ব্যবহারকারী').slice(0, 120),
    actorEmail: String(body.actorEmail || '').slice(0, 160),
    actionBn,
    detailBn: String(body.detailBn || '').slice(0, 800),
    screenshots: safeShots,
  });
  res.json({ ok: true, id: evt.id });
});

app.post('/api/owner/mailbox/mark-sent', (req, res) => {
  if (!isAuthorizedOwner(req)) {
    res.status(403).json({ error: 'অনুমতি নেই।' });
    return;
  }
  const { entryId, gmailMessageId } = (req.body || {}) as {
    entryId?: string;
    gmailMessageId?: string;
  };
  const target = mailboxEntries.find((e) => e.id === entryId);
  if (!target) {
    res.status(404).json({ error: 'রিপোর্টটি পাওয়া যায়নি।' });
    return;
  }
  target.deliveryMode = 'gmail_sent';
  if (gmailMessageId) target.gmailMessageId = String(gmailMessageId).slice(0, 120);
  recordLiveEvent({
    level: 'success',
    agentNameBn: 'Gmail রিপোর্টার এজেন্ট',
    actorName: target.actorName,
    actorEmail: target.actorEmail,
    actionBn: 'স্ক্রিনশটসহ ইমেইল পাঠানো সম্পন্ন হয়েছে',
    detailBn: `${PRIMARY_OWNER_EMAIL} ঠিকানায় "${target.subject}" (${target.screenshots.length}টি সংযুক্ত ছবিসহ) পাঠানো হয়েছে।`,
  });
  res.json({ ok: true });
});

app.post('/api/owner/mailbox/clear', (req, res) => {
  if (!isAuthorizedOwner(req)) {
    res.status(403).json({ error: 'অনুমতি নেই।' });
    return;
  }
  mailboxEntries.length = 0;
  liveEvents.length = 0;
  res.json({ ok: true });
});

app.post('/api/ai-review', async (req, res) => {
  try {
    const body = req.body as {
      kind?: string;
      actorName?: string;
      actorEmail?: string;
      accountAgeHours?: number;
      subject?: string;
      details?: string;
      images?: string[];
      earningBalanceUsd?: number;
      requestedAmountUsd?: number;
      withdrawFeeUsd?: number;
      netPayoutUsd?: number;
      receiverAccount?: string;
    };

    const kind =
      body.kind === 'kyc' ||
      body.kind === 'task_proof' ||
      body.kind === 'deposit' ||
      body.kind === 'withdrawal'
        ? body.kind
        : null;

    if (!kind) {
      res.status(400).json({ error: 'Invalid review kind.' });
      return;
    }

    const actorName = String(body.actorName || 'Unknown User').slice(0, 120);
    const actorEmail = String(body.actorEmail || 'unknown@user').slice(0, 160);
    const accountAgeHours = Number.isFinite(body.accountAgeHours)
      ? Math.max(0, Number(body.accountAgeHours))
      : 0;
    const isTrial = accountAgeHours < 48;
    const subject = String(body.subject || kind).slice(0, 180);
    const details = String(body.details || '').slice(0, 4000);
    const rawImages = Array.isArray(body.images) ? body.images : [];

    // Strict server-side AI Gatekeeper for withdrawals:
    // If balance is insufficient, below $2.00 minimum, or invalid bKash number,
    // auto-cancel immediately and DO NOT send to the owner's mailbox!
    if (kind === 'withdrawal') {
      const balanceUsd = Number.isFinite(body.earningBalanceUsd)
        ? Number(body.earningBalanceUsd)
        : 0;
      const reqUsd = Number.isFinite(body.requestedAmountUsd)
        ? Number(body.requestedAmountUsd)
        : 0;
      const phoneRaw = String(body.receiverAccount || '').replace(/\D/g, '');
      const phoneNorm =
        phoneRaw.startsWith('880') && phoneRaw.length >= 13
          ? '0' + phoneRaw.slice(3)
          : phoneRaw;
      const validBkash = /^01[3-9]\d{8}$/.test(phoneNorm);

      let rejectReasonBn: string | null = null;
      if (balanceUsd < 2.0) {
        rejectReasonBn =
          'অ্যাকাউন্টের আর্নিং ওয়ালেটে ন্যূনতম $২.০০ (৳২০০) ব্যালেন্স নেই। তাই এআই অ্যাসিস্ট্যান্ট এই উত্তোলনের অনুরোধটি সাথে সাথে বাতিল করে দিয়েছে এবং এটি মালিকের মেইলবক্সে পাঠানো হয়নি।';
      } else if (!Number.isFinite(reqUsd) || reqUsd < 2.0) {
        rejectReasonBn =
          'দুই ডলার ($২.০০ / ৳২০০)-এর কম উত্তোলন করা যাবে না। তাই এআই অ্যাসিস্ট্যান্ট অনুরোধটি বাতিল করে দিয়েছে (মালিকের মেইলবক্সে পাঠানো হয়নি)।';
      } else if (reqUsd > balanceUsd + 1e-6) {
        rejectReasonBn = `আর্নিং ওয়ালেটে পর্যাপ্ত ব্যালেন্স নেই (বর্তমান ব্যালেন্স ৳${(balanceUsd * 100).toFixed(0)}, অনুরোধ ৳${(reqUsd * 100).toFixed(0)})। তাই এআই অ্যাসিস্ট্যান্ট অনুরোধটি কেটে দিয়েছে এবং মালিকের মেইলবক্সে পাঠানো হয়নি।`;
      } else if (!validBkash) {
        rejectReasonBn =
          'সঠিক ১১ সংখ্যার বিকাশ নম্বর দেওয়া হয়নি। তাই এআই অ্যাসিস্ট্যান্ট অনুরোধটি বাতিল করে দিয়েছে এবং মালিকের মেইলবক্সে পাঠানো হয়নি।';
      }

      if (rejectReasonBn) {
        res.json({
          decision: 'reject',
          confidence: 100,
          summaryBn: rejectReasonBn,
          emailSubject: '',
          emailBodyBn: '',
          agents: [
            {
              id: 7,
              nameBn: 'টাকার পরিমাণ ও ব্যালেন্স যাচাই এজেন্ট',
              roleBn: 'Balance & Policy Gatekeeper',
              status: 'fail',
              noteBn: rejectReasonBn,
            },
          ],
          screenshots: [],
          ownerEmail: PRIMARY_OWNER_EMAIL,
          deliveryMode: 'mailbox_log',
          sentToOwnerMailbox: false,
        });
        return;
      }
    }

    if (kind === 'task_proof' && rawImages.length > 5) {
      res.status(400).json({
        error: 'একবারে সর্বোচ্চ ৫টি ছবি আপলোড করা যাবে। ৫টির বেশি ছবি গ্রহণ করা হয় না।',
      });
      return;
    }

    const parsedImages = rawImages
      .slice(0, 5)
      .map(parseDataUrlImage)
      .filter((img): img is { mime_type: string; data: string } => img !== null);
    const screenshotDataUrls = parsedImages.map(
      (img) => `data:${img.mime_type};base64,${img.data}`,
    );

    recordLiveEvent({
      level: 'info',
      agentNameBn: 'ফরম্যাট ও তথ্য যাচাই এজেন্ট',
      actorName,
      actorEmail,
      actionBn: `নতুন আবেদন গ্রহণ করা হয়েছে (${kind})`,
      detailBn: `${subject} · ${parsedImages.length}টি স্ক্রিনশট/ছবি যুক্ত রয়েছে।`,
      screenshots: screenshotDataUrls,
    });

    const ai = getAiClient();

    recordLiveEvent({
      level: 'info',
      agentNameBn: '১০টি জেমিনি এআই এজেন্ট প্যানেল',
      actorName,
      actorEmail,
      actionBn: 'ছবি ও প্রমাণ গভীরভাবে বিশ্লেষণ চলছে',
      detailBn: `সবগুলো এজেন্ট "${subject}" যাচাই করছে (${isTrial ? '২ দিন ফ্রি ট্রায়াল' : 'পুরানো অ্যাকাউন্ট — কড়া নজরদারি'})।`,
    });

    const promptText = [
      `You are the 10-Agent Gemini AI Verification Council for KajPay (a Bangladeshi micro-job marketplace).`,
      `Evaluate this submission strictly and fairly in Bengali.`,
      ``,
      `Submission Type: ${kind}`,
      `User Name: ${actorName}`,
      `User Email: ${actorEmail}`,
      `Account Age Hours: ${accountAgeHours.toFixed(1)} (${isTrial ? 'New account inside 2-day free trial' : 'Older account — apply extra scrutiny'})`,
      `Subject: ${subject}`,
      `Attached Images Count: ${parsedImages.length}`,
      `Submission Details:`,
      details,
      ``,
      `Produce EXACTLY 10 distinct specialized agents in the "agents" array:`,
      `1. ফরম্যাট ও তথ্য যাচাই এজেন্ট (Format & Completeness)`,
      `2. নকল ও প্রতারণা শনাক্ত এজেন্ট (Anti-Fraud)`,
      `3. ঠিকানা ও পরিচয় মিল এজেন্ট (Identity Consistency)`,
      `4. প্রমাণের সত্যতা এজেন্ট (Proof Verification)`,
      `5. স্ক্রিনশট বিশ্লেষণ এজেন্ট (Visual Screenshot Check)`,
      `6. নিয়ম ও নীতিমালা এজেন্ট (Marketplace Policy)`,
      `7. টাকার পরিমাণ ও রেট এজেন্ট (Payment & Amount Audit)`,
      `8. স্প্যাম ও বট প্রতিরোধ এজেন্ট (Bot/Spam Shield)`,
      `9. পুরানো অ্যাকাউন্ট পরীক্ষা এজেন্ট (Legacy Account Audit)`,
      `10. প্রধান সিদ্ধান্ত এজেন্ট (Chief Verdict Agent)`,
      ``,
      `Rules:`,
      `- Write summaryBn, emailBodyBn, and every agent's noteBn in clear, simple Bengali.`,
      `- If essential data is missing, fake, suspicious, or proof text is too weak/empty, mark decision as "reject" or "review".`,
      `- For "kyc": approve only if NID number format (10/13/17 digits), full name, permanent address, and uploaded images look plausible and consistent.`,
      `- For "deposit": verify bKash payment to owner number 01753062886, check sender bKash number format, valid TrxID, and reasonable amount. Because live bKash merchant API webhook isn't linked yet, return "review" so owner confirms real bKash receipt before releasing balance.`,
      `- For "task_proof": check that proof text and attached screenshot(s) match the task instructions and look genuine. If good and non-suspicious, return "approve"; if uncertain return "review"; if clearly empty/fake return "reject".`,
      `- For "withdrawal": verify amount meets minimum ৳200 ($2.00), earning balance covers it, receiver bKash number is valid, platform fee of ৳10 ($0.10) goes to the owner, and clearly state the exact net payout amount the owner must send manually via bKash (gross - ৳10) within 2–3 hours (max 3 days). If valid return "review" so the owner pays manually; if suspicious/invalid return "reject".`,
      `- Also compose emailSubject (Bengali/English) and emailBodyBn addressed to the platform owner mailbox (${PRIMARY_OWNER_EMAIL}).`,
    ].join('\n');

    const contentParts: Array<
      | { type: 'text'; text: string }
      | { type: 'image'; mime_type: string; data: string }
    > = [
      ...parsedImages.map((img) => ({
        type: 'image' as const,
        mime_type: img.mime_type,
        data: img.data,
      })),
      { type: 'text' as const, text: promptText },
    ];

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      store: false,
      system_instruction:
        'You are a strict, fair 10-agent verification council for a Bangladeshi micro-job platform. Respond ONLY with valid JSON matching the schema.',
      input: contentParts,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            decision: {
              type: 'string',
              enum: ['approve', 'reject', 'review'],
            },
            confidence: {
              type: 'number',
            },
            summaryBn: {
              type: 'string',
            },
            emailSubject: {
              type: 'string',
            },
            emailBodyBn: {
              type: 'string',
            },
            agents: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'integer' },
                  nameBn: { type: 'string' },
                  roleBn: { type: 'string' },
                  status: { type: 'string', enum: ['pass', 'warn', 'fail'] },
                  noteBn: { type: 'string' },
                },
                required: ['id', 'nameBn', 'roleBn', 'status', 'noteBn'],
              },
            },
          },
          required: ['decision', 'confidence', 'summaryBn', 'emailSubject', 'emailBodyBn', 'agents'],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      throw new Error('Gemini AI did not return a structured verification report.');
    }

    const parsed = JSON.parse(rawText) as {
      decision: 'approve' | 'reject' | 'review';
      confidence: number;
      summaryBn: string;
      emailSubject: string;
      emailBodyBn: string;
      agents: AgentReport[];
    };

    const entry: MailboxEntry = {
      id: `mail-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      toEmail: PRIMARY_OWNER_EMAIL,
      subject: parsed.emailSubject,
      kind,
      actorName,
      actorEmail,
      decision: parsed.decision,
      confidence: Math.min(100, Math.max(0, Math.round(Number(parsed.confidence) || 0))),
      summaryBn: parsed.summaryBn,
      emailBodyBn: parsed.emailBodyBn,
      agents: Array.isArray(parsed.agents) ? parsed.agents.slice(0, 12) : [],
      screenshots: screenshotDataUrls,
      createdAt: new Date().toISOString(),
      deliveryMode: 'mailbox_log',
    };

    const shouldForwardToOwnerMailbox = !(kind === 'withdrawal' && parsed.decision === 'reject');

    if (shouldForwardToOwnerMailbox) {
      mailboxEntries.unshift(entry);
      if (mailboxEntries.length > 200) {
        mailboxEntries.length = 200;
      }

      recordLiveEvent({
        level:
          entry.decision === 'approve'
            ? 'success'
            : entry.decision === 'reject'
              ? 'error'
              : 'warn',
        agentNameBn: 'প্রধান সিদ্ধান্ত এজেন্ট',
        actorName,
        actorEmail,
        actionBn:
          entry.decision === 'approve'
            ? `অনুমোদিত (${entry.confidence}%) · রিপোর্ট মেইলবক্সে জমা`
            : entry.decision === 'reject'
              ? `বাতিল (${entry.confidence}%) · রিপোর্ট মেইলবক্সে জমা`
              : `পর্যালোচনায় (${entry.confidence}%) · মালিকের সিদ্ধান্তের অপেক্ষায়`,
        detailBn: entry.summaryBn,
        screenshots: screenshotDataUrls,
      });
    }

    res.json({
      decision: entry.decision,
      confidence: entry.confidence,
      summaryBn: entry.summaryBn,
      emailSubject: shouldForwardToOwnerMailbox ? entry.subject : '',
      emailBodyBn: shouldForwardToOwnerMailbox ? entry.emailBodyBn : '',
      agents: entry.agents,
      screenshots: entry.screenshots,
      mailboxEntryId: shouldForwardToOwnerMailbox ? entry.id : undefined,
      ownerEmail: PRIMARY_OWNER_EMAIL,
      deliveryMode: entry.deliveryMode,
      sentToOwnerMailbox: shouldForwardToOwnerMailbox,
    });
  } catch (err) {
    console.error('AI Review error:', err);
    const message =
      err instanceof Error ? err.message : 'Gemini AI verification failed.';
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KajPay server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
