import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const SCOPES = ['https://www.googleapis.com/auth/gmail.send'];

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
for (const scope of SCOPES) {
  provider.addScope(scope);
}

// Keep OAuth access token strictly in memory (never localStorage/sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;
let cachedEmail: string | null = null;

export function initGmailAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthCleared?: () => void,
) {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user && cachedAccessToken) {
      cachedEmail = user.email;
      onAuthSuccess?.(user, cachedAccessToken);
    } else if (!isSigningIn) {
      cachedAccessToken = null;
      cachedEmail = null;
      onAuthCleared?.();
    }
  });
}

export async function connectGmail(): Promise<{
  user: User;
  accessToken: string;
}> {
  isSigningIn = true;
  try {
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Gmail পাঠানোর অনুমতি টোকেন পাওয়া যায়নি।');
    }
    cachedAccessToken = credential.accessToken;
    cachedEmail = result.user.email;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

export function getGmailAccessToken(): string | null {
  return cachedAccessToken;
}

export function getConnectedGmailEmail(): string | null {
  return cachedEmail;
}

export async function disconnectGmail(): Promise<void> {
  await auth.signOut();
  cachedAccessToken = null;
  cachedEmail = null;
}

function encodeUtf8Base64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function toBase64Url(base64: string): string {
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function wrapLines(b64: string, width = 76): string {
  const lines: string[] = [];
  for (let i = 0; i < b64.length; i += width) {
    lines.push(b64.slice(i, i + width));
  }
  return lines.join('\r\n');
}

function parseDataUrl(dataUrl: string): { mimeType: string; base64: string; ext: string } | null {
  const match = dataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  const rawMime = match[1];
  const mimeType = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
  const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
  return { mimeType, base64: match[2], ext };
}

export interface EmailAttachmentInput {
  filename: string;
  dataUrl: string;
}

export async function sendGmailReportWithScreenshots(params: {
  accessToken: string;
  toEmail: string;
  subject: string;
  bodyText: string;
  htmlBody?: string;
  attachments?: EmailAttachmentInput[];
}): Promise<{ id: string }> {
  const boundary = `kajpay_boundary_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const encodedSubject = `=?UTF-8?B?${encodeUtf8Base64(params.subject)}?=`;

  const parts: string[] = [
    `To: ${params.toEmail}`,
    `Subject: ${encodedSubject}`,
    `MIME-Version: 1.0`,
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    ``,
    `--${boundary}`,
    `Content-Type: text/html; charset="UTF-8"`,
    `Content-Transfer-Encoding: base64`,
    ``,
    wrapLines(
      encodeUtf8Base64(
        params.htmlBody ||
          `<div style="font-family:sans-serif;line-height:1.6;color:#0f172a;white-space:pre-line">${params.bodyText.replace(/</g, '&lt;')}</div>`,
      ),
    ),
  ];

  const attachments = params.attachments || [];
  for (let i = 0; i < attachments.length; i += 1) {
    const item = attachments[i];
    const parsed = parseDataUrl(item.dataUrl);
    if (!parsed) continue;
    const safeName = item.filename || `screenshot_${i + 1}.${parsed.ext}`;
    parts.push(
      `--${boundary}`,
      `Content-Type: ${parsed.mimeType}; name="${safeName}"`,
      `Content-Disposition: attachment; filename="${safeName}"`,
      `Content-Transfer-Encoding: base64`,
      ``,
      wrapLines(parsed.base64),
    );
  }

  parts.push(`--${boundary}--`, ``);
  const rawMessage = parts.join('\r\n');
  const encodedMessage = toBase64Url(encodeUtf8Base64(rawMessage));

  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw: encodedMessage }),
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    if (res.status === 401) {
      cachedAccessToken = null;
      cachedEmail = null;
      throw new Error('Gmail অনুমতি মেয়াদ শেষ হয়েছে। আবার Google দিয়ে সংযোগ করুন।');
    }
    throw new Error(
      errBody?.error?.message || `Gmail পাঠানো যায়নি (কোড ${res.status})।`,
    );
  }

  return (await res.json()) as { id: string };
}
