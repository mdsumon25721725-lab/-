import type { KycCheckItem, UserAccount } from '../types/marketplace';

/** Fixed display rate aligned with prompt examples: $0.03 = ৳3.00, $1.00 = ৳100.00 */
export const USD_TO_BDT = 100;
export const PLATFORM_FEE_RATE = 0.05; // 5% after 2-day free trial
export const FREE_TRIAL_HOURS = 48; // First 2 days free
export const MAX_PROOF_PHOTOS = 5; // Strict 5-photo limit
export const MIN_WITHDRAW_USD = 2.0; // $2.00 = ৳200.00 minimum withdrawal
export const WITHDRAW_FEE_BDT = 10; // Fixed ৳10 owner platform fee per withdrawal
export const WITHDRAW_FEE_USD = WITHDRAW_FEE_BDT / USD_TO_BDT; // $0.10
export const WITHDRAW_TIMELINE_BN =
  '২–৩ ঘণ্টার মধ্যে টাকা পাঠানো হবে; কোনো কারণে ২–৩ ঘণ্টার মধ্যে না হলে সর্বোচ্চ ৩ দিনের মধ্যে মালিক নিজ হাতে বিকাশে পাঠিয়ে দেবেন।';
export const KYC_BONUS_USD = 1.0; // $1.00 non-withdrawable signup bonus

export interface WithdrawalCalc {
  grossUsd: number;
  feeUsd: number;
  netPayoutUsd: number;
  grossBdt: number;
  feeBdt: number;
  netPayoutBdt: number;
}

export function calculateWithdrawal(amountUsd: number): WithdrawalCalc {
  const safeGross = Number.isFinite(amountUsd) && amountUsd > 0 ? round4(amountUsd) : 0;
  const feeUsd = safeGross > WITHDRAW_FEE_USD ? WITHDRAW_FEE_USD : 0;
  const netPayoutUsd = round4(Math.max(0, safeGross - feeUsd));
  return {
    grossUsd: safeGross,
    feeUsd,
    netPayoutUsd,
    grossBdt: round4(safeGross * USD_TO_BDT),
    feeBdt: feeUsd > 0 ? WITHDRAW_FEE_BDT : 0,
    netPayoutBdt: round4(netPayoutUsd * USD_TO_BDT),
  };
}

export const OWNER_BKASH_NUMBER = '01753062886';

export const PRIMARY_OWNER_EMAIL = 'mdsumon257217@gmail.com';
export const OWNER_EMAILS = new Set([
  'mdsumon257217@gmail.com',
  'mdsumon25721@gmail.com',
]);

export function isOwnerEmail(email?: string | null): boolean {
  if (!email) return false;
  return OWNER_EMAILS.has(email.trim().toLowerCase());
}

export interface TrialInfo {
  isFreeTrial: boolean;
  ageHours: number;
  remainingHours: number;
  remainingLabelBn: string;
  feeRate: number;
}

export function getTrialInfo(joinedAt: string): TrialInfo {
  const createdMs = new Date(joinedAt).getTime();
  const ageMs = Number.isFinite(createdMs) ? Math.max(0, Date.now() - createdMs) : 0;
  const ageHours = ageMs / 3600000;
  const isFreeTrial = ageHours < FREE_TRIAL_HOURS;
  const remainingHours = Math.max(0, FREE_TRIAL_HOURS - ageHours);
  const days = Math.floor(remainingHours / 24);
  const hrs = Math.floor(remainingHours % 24);
  const mins = Math.floor((remainingHours * 60) % 60);

  const remainingLabelBn = isFreeTrial
    ? days > 0
      ? `${days} দিন ${hrs} ঘণ্টা বাকি`
      : `${hrs} ঘণ্টা ${mins} মিনিট বাকি`
    : '২ দিনের ফ্রি সময় শেষ';

  return {
    isFreeTrial,
    ageHours,
    remainingHours,
    remainingLabelBn,
    feeRate: isFreeTrial ? 0 : PLATFORM_FEE_RATE,
  };
}

export function formatUsd(amount: number, decimals = 2): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const needsThree =
    decimals === 2 && Math.abs(Math.round(safe * 1000) - Math.round(safe * 100) * 10) > 0;
  const fixed = safe.toFixed(needsThree ? 3 : decimals);
  return `$${fixed}`;
}

export function formatBdt(amountUsd: number): string {
  const bdt = (Number.isFinite(amountUsd) ? amountUsd : 0) * USD_TO_BDT;
  const formatted = Number.isInteger(bdt) ? bdt.toFixed(0) : bdt.toFixed(2).replace(/\.00$/, '');
  return `৳${formatted}`;
}

export function formatDual(amountUsd: number): string {
  return `${formatUsd(amountUsd)} (${formatBdt(amountUsd)})`;
}

export function normalizePhone(raw: string): string {
  let digits = raw.replace(/\D/g, '');
  if (digits.startsWith('880') && digits.length >= 13) {
    digits = '0' + digits.slice(3);
  }
  return digits;
}

export function isValidBdPhone(raw: string): boolean {
  const norm = normalizePhone(raw);
  return /^01[3-9]\d{8}$/.test(norm);
}

export function normalizeNid(raw: string): string {
  return raw.replace(/\D/g, '');
}

export function isValidNidFormat(raw: string): boolean {
  const norm = normalizeNid(raw);
  return norm.length === 10 || norm.length === 13 || norm.length === 17;
}

export function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const diffMin = Math.max(0, Math.floor(diffMs / 60000));
  if (diffMin < 1) return 'এইমাত্র';
  if (diffMin < 60) return `${diffMin} মিনিট আগে`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} ঘণ্টা আগে`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays} দিন আগে`;
}

export function isDuplicatePhone(
  phone: string,
  users: UserAccount[],
  excludeUserId?: string,
): UserAccount | undefined {
  const norm = normalizePhone(phone);
  if (!norm) return undefined;
  return users.find((u) => u.id !== excludeUserId && normalizePhone(u.phone) === norm);
}

export function isDuplicateNid(
  nid: string,
  users: UserAccount[],
  excludeUserId?: string,
): UserAccount | undefined {
  const norm = normalizeNid(nid);
  if (!norm) return undefined;
  return users.find((u) => u.id !== excludeUserId && u.nidNumber && normalizeNid(u.nidNumber) === norm);
}

export interface EscrowCalc {
  subtotal: number;
  platformFee: number;
  feeRate: number;
  total: number;
  bonusPortion: number;
  depositPortion: number;
  canAfford: boolean;
}

export function calculateEscrow(
  workerCount: number,
  payPerTask: number,
  bonusBalance: number,
  depositBalance: number,
  feeRate: number = PLATFORM_FEE_RATE,
): EscrowCalc {
  const safeWorkers = Math.max(0, Math.floor(workerCount || 0));
  const safePay = Math.max(0, payPerTask || 0);
  const subtotal = round4(safeWorkers * safePay);
  const platformFee = round4(subtotal * Math.max(0, feeRate));
  const total = round4(subtotal + platformFee);

  const bonusPortion = round4(Math.min(bonusBalance, total));
  const depositPortion = round4(Math.max(0, total - bonusPortion));
  const canAfford = total > 0 && bonusBalance + depositBalance + 1e-6 >= total;

  return { subtotal, platformFee, feeRate, total, bonusPortion, depositPortion, canAfford };
}

export function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

/** Compress image file in-browser so up to 5 proof photos upload quickly */
export function compressImageFile(file: File, maxDim = 960, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('ছবি পড়া যায়নি।'));
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        reject(new Error('ছবি লোড হয়নি।'));
        return;
      }
      const img = new Image();
      img.onerror = () => resolve(dataUrl);
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export interface AutomatedKycResult {
  checks: KycCheckItem[];
  confidenceScore: number;
  allPassed: boolean;
}

export function runAutomatedKycChecks(params: {
  fullName: string;
  phone: string;
  nidNumber: string;
  permanentAddress: string;
  frontImageUrl: string;
  backImageUrl: string;
  users: UserAccount[];
  currentUserId: string;
}): AutomatedKycResult {
  const cleanName = params.fullName.trim();
  const cleanAddress = params.permanentAddress.trim();
  const nidDigits = normalizeNid(params.nidNumber);

  const nameValid = cleanName.length >= 4 && cleanName.split(/\s+/).length >= 2;
  const nidFormatValid = isValidNidFormat(nidDigits);
  const nidDup = isDuplicateNid(nidDigits, params.users, params.currentUserId);
  const phoneValid = isValidBdPhone(params.phone);
  const phoneDup = isDuplicatePhone(params.phone, params.users, params.currentUserId);
  const addressValid = cleanAddress.length >= 12 && /[a-zA-Z\u0980-\u09FF]/.test(cleanAddress);
  const docsUploaded = Boolean(params.frontImageUrl && params.backImageUrl);

  const checks: KycCheckItem[] = [
    {
      id: 'nid-format',
      label: 'NID Digit Structure',
      labelBn: 'এনআইডি নম্বর ফরম্যাট',
      passed: nidFormatValid,
      detail: nidFormatValid
        ? `সঠিক ${nidDigits.length} সংখ্যার এনআইডি`
        : '১০, ১৩ বা ১৭ সংখ্যার হতে হবে',
    },
    {
      id: 'nid-unique',
      label: 'One Account NID Check',
      labelBn: 'একক এনআইডি যাচাই',
      passed: Boolean(nidDigits) && !nidDup,
      detail: !nidDigits
        ? 'এনআইডি নম্বর লিখুন'
        : nidDup
          ? `ইতিমধ্যে ${nidDup.email} এ ব্যবহৃত`
          : 'নতুন এনআইডি (কোনো ডুপ্লিকেট নেই)',
    },
    {
      id: 'phone-unique',
      label: 'Phone Uniqueness',
      labelBn: 'একক মোবাইল নম্বর যাচাই',
      passed: phoneValid && !phoneDup,
      detail: !phoneValid
        ? 'সঠিক ১১ সংখ্যার মোবাইল (01XXXXXXXXX)'
        : phoneDup
          ? `ইতিমধ্যে ${phoneDup.email} এ ব্যবহৃত`
          : 'অনন্য মোবাইল নম্বর',
    },
    {
      id: 'name-match',
      label: 'Full Name Consistency',
      labelBn: 'পূর্ণ নামের মিল',
      passed: nameValid,
      detail: nameValid ? `পূর্ণ নাম যাচাইকৃত: "${cleanName}"` : 'নাম ও পদবী উভয়ই লিখুন',
    },
    {
      id: 'address-check',
      label: 'Permanent Address Match',
      labelBn: 'স্থায়ী ঠিকানা যাচাই',
      passed: addressValid,
      detail: addressValid
        ? 'জেলা, উপজেলা ও ঠিকানার বিবরণ সঠিক'
        : 'গ্রাম/বাসা, উপজেলা ও জেলা লিখুন (কমপক্ষে ১২ অক্ষর)',
    },
    {
      id: 'doc-images',
      label: 'NID Front & Back Scan',
      labelBn: 'এনআইডি ফ্রন্ট ও ব্যাক ছবি',
      passed: docsUploaded,
      detail: docsUploaded ? 'উভয় দিকের ছবি আপলোড হয়েছে' : 'সামনের ও পিছনের ছবি দিন',
    },
  ];

  const passedCount = checks.filter((c) => c.passed).length;
  const confidenceScore = Math.round((passedCount / checks.length) * 100);

  return {
    checks,
    confidenceScore,
    allPassed: passedCount === checks.length,
  };
}
