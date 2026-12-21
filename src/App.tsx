import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  AiCouncilVerdict,
  AppView,
  Job,
  JobCategory,
  MarketSymbol,
  MarketplaceState,
  P2pPaymentMethod,
  PaymentMethod,
  ToastMessage,
} from './types/marketplace';
import { createInitialState } from './data/seedData';
import {
  KYC_BONUS_USD,
  MAX_PROOF_PHOTOS,
  MIN_WITHDRAW_USD,
  WITHDRAW_FEE_BDT,
  WITHDRAW_TIMELINE_BN,
  calculateEscrow,
  calculateWithdrawal,
  formatBdt,
  formatUsd,
  getTrialInfo,
  isOwnerEmail,
  round4,
  runAutomatedKycChecks,
} from './utils/validation';
import { reportLiveEvent, runAiCouncilReview } from './utils/aiClient';
import { AuthScreen } from './components/AuthScreen';
import { Header } from './components/Header';
import { OverviewBanner } from './components/OverviewBanner';
import { JobFeedView } from './components/JobFeedView';
import { JobDetailModal } from './components/JobDetailModal';
import { PostJobView } from './components/PostJobView';
import { MyTasksView } from './components/MyTasksView';
import { WalletView } from './components/WalletView';
import { KycView } from './components/KycView';
import { OwnerMailboxView } from './components/OwnerMailboxView';
import { P2pView } from './components/P2pView';
import { MarketTradingView } from './components/MarketTradingView';
import { DepositModal, WithdrawModal } from './components/WalletModals';
import { ToastStack } from './components/Toast';

const STORAGE_KEY = 'kajpay_marketplace_state_v3';

function loadState(): MarketplaceState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as MarketplaceState;
    if (!parsed || !Array.isArray(parsed.users)) {
      return createInitialState();
    }
    return {
      ...parsed,
      p2pOffers: Array.isArray(parsed.p2pOffers) ? parsed.p2pOffers : [],
      p2pOrders: Array.isArray(parsed.p2pOrders) ? parsed.p2pOrders : [],
      tradePositions: Array.isArray(parsed.tradePositions) ? parsed.tradePositions : [],
    };
  } catch {
    return createInitialState();
  }
}

export default function App() {
  const [state, setState] = useState<MarketplaceState>(loadState);
  const [activeView, setActiveView] = useState<AppView>('marketplace');
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [depositModalOpen, setDepositModalOpen] = useState(false);
  const [withdrawModalOpen, setWithdrawModalOpen] = useState(false);
  const [aiReviewing, setAiReviewing] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const pushToast = useCallback(
    (tone: ToastMessage['tone'], title: string, detail?: string) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, tone, title, detail }]);
    },
    [],
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const currentUser = useMemo(
    () => state.users.find((u) => u.id === state.currentUserId) ?? null,
    [state.users, state.currentUserId],
  );

  const selectedJob = useMemo(
    () => state.jobs.find((j) => j.id === selectedJobId) ?? null,
    [state.jobs, selectedJobId],
  );

  const pendingUserSubmissions = useMemo(() => {
    if (!currentUser) return [];
    return state.submissions.filter(
      (s) =>
        s.workerId === currentUser.id && (s.status === 'pending' || s.status === 'disputed'),
    );
  }, [state.submissions, currentUser]);

  const pendingEarnings = useMemo(
    () => pendingUserSubmissions.reduce((acc, s) => acc + s.payoutAmount, 0),
    [pendingUserSubmissions],
  );

  // Guard owner-mailbox route if a non-owner ever hits it
  const safeSelectView = (view: AppView) => {
    if (view === 'owner-mailbox' && !isOwnerEmail(currentUser?.email)) {
      pushToast('error', 'অনুমতি নেই', 'এই অংশটি শুধুমাত্র মালিকের ইমেইল অ্যাকাউন্টের জন্য।');
      return;
    }
    setActiveView(view);
  };

  // --- Auth handlers ---
  const handleSignIn = (userId: string) => {
    setState((prev) => ({ ...prev, currentUserId: userId }));
    setActiveView('marketplace');
    const target = state.users.find((u) => u.id === userId);
    if (target) {
      pushToast('success', `${target.name} হিসেবে লগইন হয়েছে`);
      void reportLiveEvent({
        level: 'info',
        agentNameBn: 'সেশন মনিটর এজেন্ট',
        actorName: target.name,
        actorEmail: target.email,
        actionBn: 'ব্যবহারকারী লগইন করেছেন',
        detailBn: `${target.name} (${target.email}) অ্যাকাউন্টে প্রবেশ করেছেন।`,
      });
    }
  };

  const handleSignOut = () => {
    setState((prev) => ({ ...prev, currentUserId: null }));
    setSelectedJobId(null);
    setActiveView('marketplace');
  };

  const handleCreateAccount = (payload: {
    name: string;
    email: string;
    phone: string;
    nidNumber?: string;
    authProvider: 'google' | 'email';
  }) => {
    const newId = `user-${Date.now()}`;
    const owner = isOwnerEmail(payload.email);
    const newUser = {
      id: newId,
      name: payload.name,
      email: payload.email,
      phone: payload.phone,
      nidNumber: payload.nidNumber || '',
      permanentAddress: '',
      authProvider: payload.authProvider,
      kycStatus: 'unverified' as const,
      kycBonusClaimed: false,
      depositBalance: 0,
      bonusBalance: 0,
      earningBalance: 0,
      escrowBalance: 0,
      joinedAt: new Date().toISOString(),
      role: owner ? ('admin' as const) : ('member' as const),
    };
    setState((prev) => ({
      ...prev,
      currentUserId: newId,
      users: [...prev.users, newUser],
    }));
    setActiveView('kyc');
    pushToast(
      'success',
      'অ্যাকাউন্ট তৈরি হয়েছে (২ দিন ফ্রি ট্রায়াল চালু)',
      'প্রথম ৪৮ ঘণ্টা ০% ফি! এনআইডি যাচাই সম্পন্ন করলে $1.00 (৳১০০) বোনাস পাবেন।',
    );
    void reportLiveEvent({
      level: 'success',
      agentNameBn: 'অ্যাকাউন্ট নিরাপত্তা এজেন্ট',
      actorName: payload.name,
      actorEmail: payload.email,
      actionBn: 'নতুন অ্যাকাউন্ট নিবন্ধন সম্পন্ন',
      detailBn: `ফোন: ${payload.phone} · ২ দিনের ফ্রি ট্রায়াল (০% ফি) চালু হয়েছে।`,
    });
  };

  // --- KYC Approval / Rejection helpers ---
  const applyApproveKyc = useCallback((kycId: string, aiVerdict?: AiCouncilVerdict) => {
    setState((prev) => {
      const target = prev.kycSubmissions.find((k) => k.id === kycId);
      if (!target || target.status === 'verified') return prev;
      const user = prev.users.find((u) => u.id === target.userId);
      const grantBonus = Boolean(user && !user.kycBonusClaimed);
      const nowIso = new Date().toISOString();

      return {
        ...prev,
        kycSubmissions: prev.kycSubmissions.map((k) =>
          k.id === kycId ? { ...k, status: 'verified', aiVerdict: aiVerdict ?? k.aiVerdict } : k,
        ),
        users: prev.users.map((u) =>
          u.id === target.userId
            ? {
                ...u,
                kycStatus: 'verified',
                kycBonusClaimed: true,
                nidNumber: target.nidNumber,
                permanentAddress: target.permanentAddress,
                bonusBalance: grantBonus ? round4(u.bonusBalance + KYC_BONUS_USD) : u.bonusBalance,
              }
            : u,
        ),
        transactions: grantBonus
          ? [
              {
                id: `tx-${Date.now()}`,
                userId: target.userId,
                type: 'kyc_bonus',
                wallet: 'bonus',
                amountUsd: KYC_BONUS_USD,
                description: 'NID verification signup bonus (job posting only)',
                descriptionBn: 'এনআইডি যাচাই বোনাস (উত্তোলনযোগ্য নয়)',
                createdAt: nowIso,
                referenceId: kycId,
              },
              ...prev.transactions,
            ]
          : prev.transactions,
      };
    });
  }, []);

  const applyRejectKyc = useCallback(
    (kycId: string, reason: string, aiVerdict?: AiCouncilVerdict) => {
      setState((prev) => {
        const target = prev.kycSubmissions.find((k) => k.id === kycId);
        if (!target) return prev;
        return {
          ...prev,
          kycSubmissions: prev.kycSubmissions.map((k) =>
            k.id === kycId
              ? { ...k, status: 'rejected', rejectionReason: reason, aiVerdict: aiVerdict ?? k.aiVerdict }
              : k,
          ),
          users: prev.users.map((u) =>
            u.id === target.userId ? { ...u, kycStatus: 'rejected' } : u,
          ),
        };
      });
    },
    [],
  );

  // --- KYC Submit -> Auto 10-Agent Gemini AI Review ---
  const handleSubmitKyc = async (payload: {
    fullName: string;
    phone: string;
    nidNumber: string;
    permanentAddress: string;
    frontImageUrl: string;
    backImageUrl: string;
  }) => {
    if (!currentUser) return;
    const checks = runAutomatedKycChecks({
      ...payload,
      users: state.users,
      currentUserId: currentUser.id,
    });
    const kycId = `kyc-${Date.now()}`;
    const trial = getTrialInfo(currentUser.joinedAt);

    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === currentUser.id
          ? {
              ...u,
              name: payload.fullName,
              phone: payload.phone,
              nidNumber: payload.nidNumber,
              permanentAddress: payload.permanentAddress,
              kycStatus: 'pending',
            }
          : u,
      ),
      kycSubmissions: [
        {
          id: kycId,
          userId: currentUser.id,
          userEmail: currentUser.email,
          ...payload,
          submittedAt: new Date().toISOString(),
          status: 'pending',
          checks: checks.checks,
          confidenceScore: checks.confidenceScore,
        },
        ...prev.kycSubmissions.filter((k) => k.userId !== currentUser.id || k.status !== 'pending'),
      ],
    }));

    setAiReviewing(true);
    try {
      const verdict = await runAiCouncilReview({
        kind: 'kyc',
        actorName: payload.fullName,
        actorEmail: currentUser.email,
        accountAgeHours: trial.ageHours,
        subject: `NID Verification: ${payload.fullName}`,
        details: [
          `Full Name: ${payload.fullName}`,
          `Phone: ${payload.phone}`,
          `NID Number: ${payload.nidNumber}`,
          `Permanent Address: ${payload.permanentAddress}`,
          `Pre-Check Score: ${checks.confidenceScore}%`,
        ].join('\n'),
        images: [payload.frontImageUrl, payload.backImageUrl].filter(Boolean),
      });

      if (verdict.decision === 'approve') {
        applyApproveKyc(kycId, verdict);
        pushToast(
          'success',
          '১০টি জেমিনি এআই এজেন্ট এনআইডি অনুমোদন করেছে!',
          '$1.00 (৳১০০) বোনাস ডিপোজিট ওয়ালেটে যোগ হয়েছে এবং মালিকের মেইলবক্সে রিপোর্ট পাঠানো হয়েছে।',
        );
      } else if (verdict.decision === 'reject') {
        applyRejectKyc(kycId, verdict.summaryBn, verdict);
        pushToast('error', 'এআই এনআইডি বাতিল করেছে', verdict.summaryBn);
      } else {
        setState((prev) => ({
          ...prev,
          kycSubmissions: prev.kycSubmissions.map((k) =>
            k.id === kycId ? { ...k, aiVerdict: verdict } : k,
          ),
        }));
        pushToast(
          'info',
          'এনআইডি অতিরিক্ত পর্যালোচনায় রাখা হয়েছে',
          `রিপোর্ট মালিকের মেইলবক্সে (${verdict.ownerEmail}) পাঠানো হয়েছে।`,
        );
      }
    } catch (err) {
      pushToast(
        'error',
        'জেমিনি এআই যাচাই কল ব্যর্থ হয়েছে',
        err instanceof Error ? err.message : 'Settings > Secrets প্যানেলে GEMINI_API_KEY যাচাই করুন।',
      );
    } finally {
      setAiReviewing(false);
    }
  };

  // --- Deposit & Withdrawal ---
  const handleSubmitDeposit = async (payload: {
    method: PaymentMethod;
    senderAccount: string;
    trxId: string;
    amountUsd: number;
  }) => {
    if (!currentUser) return;
    const depId = `dep-${Date.now()}`;
    const trial = getTrialInfo(currentUser.joinedAt);

    setState((prev) => ({
      ...prev,
      deposits: [
        {
          id: depId,
          userId: currentUser.id,
          userName: currentUser.name,
          method: payload.method,
          senderAccount: payload.senderAccount,
          trxId: payload.trxId,
          amountUsd: payload.amountUsd,
          submittedAt: new Date().toISOString(),
          status: 'pending',
        },
        ...prev.deposits,
      ],
    }));

    pushToast(
      'info',
      'ডিপোজিট অনুরোধ জমা হয়েছে',
      '১০টি জেমিনি এআই এজেন্ট TrxID যাচাই করে মালিকের মেইলবক্সে রিপোর্ট পাঠাচ্ছে...',
    );

    try {
      const verdict = await runAiCouncilReview({
        kind: 'deposit',
        actorName: currentUser.name,
        actorEmail: currentUser.email,
        accountAgeHours: trial.ageHours,
        subject: `Deposit ${formatBdt(payload.amountUsd)} via ${payload.method}`,
        details: [
          `Method: ${payload.method}`,
          `Amount: ${formatBdt(payload.amountUsd)} (${formatUsd(payload.amountUsd)})`,
          `Sender Account: ${payload.senderAccount}`,
          `TrxID: ${payload.trxId}`,
        ].join('\n'),
      });
      setState((prev) => ({
        ...prev,
        deposits: prev.deposits.map((d) =>
          d.id === depId ? { ...d, aiVerdict: verdict } : d,
        ),
      }));
      pushToast(
        verdict.decision === 'reject' ? 'error' : 'info',
        'এআই ডিপোজিট রিপোর্ট তৈরি হয়েছে',
        `মালিকের মেইলবক্সে (${verdict.ownerEmail}) পাঠানো হয়েছে।`,
      );
    } catch (err) {
      pushToast(
        'error',
        'এআই ডিপোজিট যাচাই ব্যর্থ',
        err instanceof Error ? err.message : 'GEMINI_API_KEY পরীক্ষা করুন।',
      );
    }
  };

  const handleApproveDeposit = (depositId: string) => {
    const dep = state.deposits.find((d) => d.id === depositId);
    if (!dep || dep.status !== 'pending') return;
    setState((prev) => ({
      ...prev,
      deposits: prev.deposits.map((d) =>
        d.id === depositId ? { ...d, status: 'approved' } : d,
      ),
      users: prev.users.map((u) =>
        u.id === dep.userId
          ? { ...u, depositBalance: round4(u.depositBalance + dep.amountUsd) }
          : u,
      ),
      transactions: [
        {
          id: `tx-${Date.now()}`,
          userId: dep.userId,
          type: 'deposit',
          wallet: 'deposit',
          amountUsd: dep.amountUsd,
          description: `Deposit approved via ${dep.method} · TrxID ${dep.trxId}`,
          descriptionBn: `${dep.method} ডিপোজিট অনুমোদিত হয়েছে`,
          createdAt: new Date().toISOString(),
          referenceId: dep.id,
        },
        ...prev.transactions,
      ],
    }));
    pushToast('success', 'ডিপোজিট অনুমোদিত হয়েছে', `${formatBdt(dep.amountUsd)} যুক্ত করা হয়েছে।`);
  };

  const handleRejectDeposit = (depositId: string) => {
    setState((prev) => ({
      ...prev,
      deposits: prev.deposits.map((d) =>
        d.id === depositId ? { ...d, status: 'rejected' } : d,
      ),
    }));
    pushToast('info', 'ডিপোজিট বাতিল করা হয়েছে');
  };

  const handleSubmitWithdraw = async (payload: {
    method: PaymentMethod;
    receiverAccount: string;
    amountUsd: number;
  }) => {
    if (!currentUser) return;
    const trial = getTrialInfo(currentUser.joinedAt);
    const hasValidBalance =
      currentUser.earningBalance >= MIN_WITHDRAW_USD &&
      payload.amountUsd >= MIN_WITHDRAW_USD &&
      payload.amountUsd <= currentUser.earningBalance + 1e-6;

    // If user tries to withdraw without sufficient balance (< $2.00 or > balance),
    // the AI assistant cancels it immediately and NEVER forwards it to the owner mailbox.
    if (!hasValidBalance) {
      const calcAttempt = calculateWithdrawal(payload.amountUsd);
      try {
        const rejection = await runAiCouncilReview({
          kind: 'withdrawal',
          actorName: currentUser.name,
          actorEmail: currentUser.email,
          accountAgeHours: trial.ageHours,
          subject: `Rejected Withdrawal Attempt ${formatBdt(payload.amountUsd)}`,
          details: `Balance: ${formatBdt(currentUser.earningBalance)}, Requested: ${formatBdt(payload.amountUsd)}, Receiver: ${payload.receiverAccount}`,
          earningBalanceUsd: currentUser.earningBalance,
          requestedAmountUsd: payload.amountUsd,
          withdrawFeeUsd: calcAttempt.feeUsd,
          netPayoutUsd: calcAttempt.netPayoutUsd,
          receiverAccount: payload.receiverAccount,
        });
        pushToast(
          'error',
          'এআই অ্যাসিস্ট্যান্ট অনুরোধটি বাতিল করেছে',
          rejection.summaryBn,
        );
      } catch {
        pushToast(
          'error',
          'এআই অ্যাসিস্ট্যান্ট অনুরোধটি বাতিল করেছে',
          `আপনার আর্নিং ওয়ালেটে পর্যাপ্ত ব্যালেন্স (${formatBdt(currentUser.earningBalance)}) নেই। তাই অনুরোধটি কেটে দেওয়া হয়েছে এবং মালিকের মেইলবক্সে পাঠানো হয়নি।`,
        );
      }
      return;
    }

    const calc = calculateWithdrawal(payload.amountUsd);
    const wdId = `wd-${Date.now()}`;

    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === currentUser.id
          ? { ...u, earningBalance: round4(Math.max(0, u.earningBalance - payload.amountUsd)) }
          : u,
      ),
      withdrawals: [
        {
          id: wdId,
          userId: currentUser.id,
          userName: currentUser.name,
          method: payload.method,
          receiverAccount: payload.receiverAccount,
          amountUsd: payload.amountUsd,
          feeUsd: calc.feeUsd,
          netPayoutUsd: calc.netPayoutUsd,
          payoutTimelineBn: WITHDRAW_TIMELINE_BN,
          submittedAt: new Date().toISOString(),
          status: 'pending',
        },
        ...prev.withdrawals,
      ],
      transactions: [
        {
          id: `tx-${Date.now()}`,
          userId: currentUser.id,
          type: 'withdrawal',
          wallet: 'earning',
          amountUsd: -payload.amountUsd,
          description: `bKash withdrawal requested (${payload.receiverAccount}) · Fee ৳${WITHDRAW_FEE_BDT} · Net payout ${formatBdt(calc.netPayoutUsd)}`,
          descriptionBn: `বিকাশ উত্তোলন অনুরোধ (ফি ৳${WITHDRAW_FEE_BDT} · আপনি পাবেন ${formatBdt(calc.netPayoutUsd)})`,
          createdAt: new Date().toISOString(),
          referenceId: wdId,
        },
        ...prev.transactions,
      ],
    }));

    pushToast(
      'success',
      `উত্তোলনের অনুরোধ জমা হয়েছে (নিট ${formatBdt(calc.netPayoutUsd)})`,
      `৳${WITHDRAW_FEE_BDT} ফি কেটে রাখা হয়েছে। ${WITHDRAW_TIMELINE_BN}`,
    );

    // Send verified withdrawal request through the 10-Agent Gemini AI Council to Owner's Mailbox
    try {
      const verdict = await runAiCouncilReview({
        kind: 'withdrawal',
        actorName: currentUser.name,
        actorEmail: currentUser.email,
        accountAgeHours: trial.ageHours,
        subject: `বিকাশ উত্তোলন অনুরোধ: ${formatBdt(payload.amountUsd)} (পাঠাতে হবে ${formatBdt(calc.netPayoutUsd)})`,
        details: [
          `Method: bKash`,
          `Receiver bKash Number: ${payload.receiverAccount}`,
          `Earning Balance Before Request: ${formatBdt(currentUser.earningBalance)} (${formatUsd(currentUser.earningBalance)})`,
          `Requested Amount: ${formatBdt(payload.amountUsd)} (${formatUsd(payload.amountUsd)})`,
          `Owner Platform Fee: ৳${WITHDRAW_FEE_BDT} (${formatUsd(calc.feeUsd)})`,
          `Net Amount to Send Manually via bKash: ${formatBdt(calc.netPayoutUsd)} (${formatUsd(calc.netPayoutUsd)})`,
          `Payout Timeline: ${WITHDRAW_TIMELINE_BN}`,
        ].join('\n'),
        earningBalanceUsd: currentUser.earningBalance,
        requestedAmountUsd: payload.amountUsd,
        withdrawFeeUsd: calc.feeUsd,
        netPayoutUsd: calc.netPayoutUsd,
        receiverAccount: payload.receiverAccount,
      });

      if (verdict.decision === 'reject') {
        // AI rejected on deeper check — refund & notify user without spamming owner mailbox
        handleRejectWithdrawal(wdId);
        pushToast('error', 'এআই উত্তোলন অনুরোধ বাতিল করেছে', verdict.summaryBn);
      } else {
        setState((prev) => ({
          ...prev,
          withdrawals: prev.withdrawals.map((w) =>
            w.id === wdId ? { ...w, aiVerdict: verdict } : w,
          ),
        }));
        pushToast(
          'info',
          'অনুরোধটি মালিকের মেইলবক্সে পাঠানো হয়েছে',
          `${formatBdt(calc.netPayoutUsd)} বিকাশে পাঠানোর রিপোর্ট ${verdict.ownerEmail} এ জমা হয়েছে।`,
        );
      }
    } catch {
      void reportLiveEvent({
        level: 'warn',
        agentNameBn: 'টাকার পরিমাণ ও রেট এজেন্ট',
        actorName: currentUser.name,
        actorEmail: currentUser.email,
        actionBn: `নতুন উত্তোলন অনুরোধ (${formatBdt(payload.amountUsd)})`,
        detailBn: `বিকাশ: ${payload.receiverAccount} · ফি: ৳${WITHDRAW_FEE_BDT} · মালিক পাঠাবেন: ${formatBdt(calc.netPayoutUsd)} (২–৩ ঘণ্টা, সর্বোচ্চ ৩ দিন)।`,
      });
    }
  };

  const handleApproveWithdrawal = (withdrawalId: string) => {
    setState((prev) => ({
      ...prev,
      withdrawals: prev.withdrawals.map((w) =>
        w.id === withdrawalId ? { ...w, status: 'paid' } : w,
      ),
    }));
    pushToast('success', 'উত্তোলন পরিশোধিত হিসেবে চিহ্নিত হয়েছে');
  };

  const handleRejectWithdrawal = (withdrawalId: string) => {
    setState((prev) => {
      const wd = prev.withdrawals.find((w) => w.id === withdrawalId);
      if (!wd || wd.status !== 'pending') return prev;
      return {
        ...prev,
        withdrawals: prev.withdrawals.map((w) =>
          w.id === withdrawalId ? { ...w, status: 'rejected' } : w,
        ),
        users: prev.users.map((u) =>
          u.id === wd.userId
            ? { ...u, earningBalance: round4(u.earningBalance + wd.amountUsd) }
            : u,
        ),
        transactions: [
          {
            id: `tx-${Date.now()}`,
            userId: wd.userId,
            type: 'withdrawal_refund',
            wallet: 'earning',
            amountUsd: wd.amountUsd,
            description: 'Withdrawal rejected — refunded to Earning Wallet',
            descriptionBn: 'উত্তোলন বাতিল — আর্নিং ওয়ালেটে ফেরত',
            createdAt: new Date().toISOString(),
            referenceId: wd.id,
          },
          ...prev.transactions,
        ],
      };
    });
    pushToast('info', 'উত্তোলন বাতিল করে টাকা ফেরত দেওয়া হয়েছে');
  };

  // --- Job Posting & Escrow (0% fee during first 2 days free trial!) ---
  const handleCreateJob = (payload: {
    title: string;
    category: JobCategory;
    description: string;
    instructions: string[];
    proofRequired: string;
    workerCount: number;
    payPerTask: number;
    estimatedMinutes: number;
  }) => {
    if (!currentUser) return;
    const trial = getTrialInfo(currentUser.joinedAt);
    const calc = calculateEscrow(
      payload.workerCount,
      payload.payPerTask,
      currentUser.bonusBalance,
      currentUser.depositBalance,
      trial.feeRate,
    );
    if (!calc.canAfford) {
      pushToast('error', 'ডিপোজিট ব্যালেন্স পর্যাপ্ত নয়', 'কাজ পোস্ট করার আগে টাকা ডিপোজিট করুন।');
      return;
    }

    const jobId = `job-${Date.now()}`;
    const newJob: Job = {
      id: jobId,
      employerId: currentUser.id,
      employerName: currentUser.name,
      employerAvatar: currentUser.avatarUrl,
      employerVerified: currentUser.kycStatus === 'verified',
      title: payload.title,
      category: payload.category,
      description: payload.description,
      instructions: payload.instructions,
      proofRequired: payload.proofRequired,
      payPerTask: payload.payPerTask,
      totalSlots: payload.workerCount,
      completedSlots: 0,
      pendingSlots: 0,
      platformFeeRate: trial.feeRate,
      escrowRemaining: calc.subtotal,
      bonusUsedForEscrow: calc.bonusPortion,
      createdAt: new Date().toISOString(),
      status: 'open',
      estimatedMinutes: payload.estimatedMinutes,
    };

    setState((prev) => ({
      ...prev,
      jobs: [newJob, ...prev.jobs],
      users: prev.users.map((u) =>
        u.id === currentUser.id
          ? {
              ...u,
              bonusBalance: round4(Math.max(0, u.bonusBalance - calc.bonusPortion)),
              depositBalance: round4(Math.max(0, u.depositBalance - calc.depositPortion)),
              escrowBalance: round4(u.escrowBalance + calc.subtotal),
            }
          : u,
      ),
      transactions: [
        {
          id: `tx-${Date.now()}`,
          userId: currentUser.id,
          type: 'escrow_lock',
          wallet: calc.bonusPortion > 0 ? 'bonus' : 'deposit',
          amountUsd: -calc.total,
          description: `Escrow locked for ${payload.workerCount} workers (${trial.isFreeTrial ? '0% Free Trial' : '5% fee'})`,
          descriptionBn: `${payload.workerCount} জন কর্মীর জন্য এসক্রো লক হয়েছে (${trial.isFreeTrial ? '২ দিন ফ্রি' : '৫% ফি'})`,
          createdAt: new Date().toISOString(),
          referenceId: jobId,
        },
        ...prev.transactions,
      ],
    }));

    pushToast(
      'success',
      'কাজটি প্রকাশ হয়েছে',
      `${formatBdt(calc.total)} (${formatUsd(calc.total)}) এসক্রোতে লক করা হয়েছে।`,
    );
    void reportLiveEvent({
      level: 'success',
      agentNameBn: 'এসক্রো অডিট এজেন্ট',
      actorName: currentUser.name,
      actorEmail: currentUser.email,
      actionBn: `নতুন কাজ পোস্ট হয়েছে: ${payload.title}`,
      detailBn: `${payload.workerCount} জন কর্মী · প্রতিজন ${formatBdt(payload.payPerTask)} · মোট এসক্রো লক ${formatBdt(calc.total)}।`,
    });
  };

  // --- Approve / Reject submission helpers ---
  const applyApproveSubmission = useCallback((submissionId: string, aiVerdict?: AiCouncilVerdict) => {
    setState((prev) => {
      const sub = prev.submissions.find((s) => s.id === submissionId);
      if (!sub || (sub.status !== 'pending' && sub.status !== 'disputed')) return prev;
      const job = prev.jobs.find((j) => j.id === sub.jobId);
      if (!job) return prev;
      return {
        ...prev,
        submissions: prev.submissions.map((s) =>
          s.id === submissionId ? { ...s, status: 'approved', aiVerdict: aiVerdict ?? s.aiVerdict } : s,
        ),
        jobs: prev.jobs.map((j) => {
          if (j.id !== job.id) return j;
          const completedSlots = j.completedSlots + 1;
          return {
            ...j,
            completedSlots,
            pendingSlots: Math.max(0, j.pendingSlots - 1),
            escrowRemaining: round4(Math.max(0, j.escrowRemaining - sub.payoutAmount)),
            status: completedSlots >= j.totalSlots ? 'completed' : j.status,
          };
        }),
        users: prev.users.map((u) => {
          if (u.id === sub.workerId) {
            return { ...u, earningBalance: round4(u.earningBalance + sub.payoutAmount) };
          }
          if (u.id === job.employerId) {
            return { ...u, escrowBalance: round4(Math.max(0, u.escrowBalance - sub.payoutAmount)) };
          }
          return u;
        }),
        transactions: [
          {
            id: `tx-${Date.now()}`,
            userId: sub.workerId,
            type: 'task_earning',
            wallet: 'earning',
            amountUsd: sub.payoutAmount,
            description: `Approved task payout: ${job.title}`,
            descriptionBn: 'অনুমোদিত কাজের আয় আর্নিং ওয়ালেটে জমা হয়েছে',
            createdAt: new Date().toISOString(),
            referenceId: sub.id,
          },
          ...prev.transactions,
        ],
      };
    });
  }, []);

  const applyRejectSubmission = useCallback((submissionId: string, aiVerdict?: AiCouncilVerdict) => {
    setState((prev) => {
      const sub = prev.submissions.find((s) => s.id === submissionId);
      if (!sub || (sub.status !== 'pending' && sub.status !== 'disputed')) return prev;
      const job = prev.jobs.find((j) => j.id === sub.jobId);
      if (!job) return prev;
      return {
        ...prev,
        submissions: prev.submissions.map((s) =>
          s.id === submissionId ? { ...s, status: 'rejected', aiVerdict: aiVerdict ?? s.aiVerdict } : s,
        ),
        jobs: prev.jobs.map((j) =>
          j.id === job.id
            ? {
                ...j,
                pendingSlots: Math.max(0, j.pendingSlots - 1),
                escrowRemaining: round4(Math.max(0, j.escrowRemaining - sub.payoutAmount)),
              }
            : j,
        ),
        users: prev.users.map((u) =>
          u.id === job.employerId
            ? {
                ...u,
                escrowBalance: round4(Math.max(0, u.escrowBalance - sub.payoutAmount)),
                depositBalance: round4(u.depositBalance + sub.payoutAmount),
              }
            : u,
        ),
        transactions: [
          {
            id: `tx-${Date.now()}`,
            userId: job.employerId,
            type: 'escrow_refund',
            wallet: 'deposit',
            amountUsd: sub.payoutAmount,
            description: `Escrow refund for rejected proof (${sub.workerName})`,
            descriptionBn: 'প্রত্যাখ্যাত কাজের এসক্রো টাকা ডিপোজিট ওয়ালেটে ফেরত',
            createdAt: new Date().toISOString(),
            referenceId: sub.id,
          },
          ...prev.transactions,
        ],
      };
    });
  }, []);

  // --- Worker submits proof (1-5 photos max) -> Pending -> 10-Agent Gemini AI ---
  const handleSubmitProof = async (
    jobId: string,
    proofText: string,
    screenshotUrls: string[],
  ) => {
    if (!currentUser) return;
    if (screenshotUrls.length > MAX_PROOF_PHOTOS) {
      pushToast('error', 'সর্বোচ্চ ৫টি ছবি দেওয়া যাবে');
      return;
    }
    const job = state.jobs.find((j) => j.id === jobId);
    if (!job) return;
    const trial = getTrialInfo(currentUser.joinedAt);
    const subId = `sub-${Date.now()}`;

    setState((prev) => ({
      ...prev,
      jobs: prev.jobs.map((j) =>
        j.id === jobId ? { ...j, pendingSlots: j.pendingSlots + 1 } : j,
      ),
      submissions: [
        {
          id: subId,
          jobId,
          workerId: currentUser.id,
          workerName: currentUser.name,
          proofText,
          screenshotUrl: screenshotUrls[0],
          screenshotUrls,
          submittedAt: new Date().toISOString(),
          status: 'pending',
          payoutAmount: job.payPerTask,
        },
        ...prev.submissions,
      ],
    }));

    pushToast(
      'info',
      'কাজটি পেন্ডিং হিসেবে জমা হয়েছে',
      '১০টি জেমিনি এআই এজেন্ট প্রমাণ ও ছবিগুলো যাচাই করছে...',
    );

    setAiReviewing(true);
    try {
      const verdict = await runAiCouncilReview({
        kind: 'task_proof',
        actorName: currentUser.name,
        actorEmail: currentUser.email,
        accountAgeHours: trial.ageHours,
        subject: `Task Proof: ${job.title}`,
        details: [
          `Task Title: ${job.title}`,
          `Category: ${job.category}`,
          `Required Proof: ${job.proofRequired}`,
          `Worker Proof Text: ${proofText}`,
          `Photos Attached: ${screenshotUrls.length} (max 5)`,
          `Payout Amount: ${formatBdt(job.payPerTask)} (${formatUsd(job.payPerTask)})`,
        ].join('\n'),
        images: screenshotUrls,
      });

      if (verdict.decision === 'approve') {
        applyApproveSubmission(subId, verdict);
        pushToast(
          'success',
          '১০টি জেমিনি এআই কাজ অনুমোদন করেছে!',
          `${formatBdt(job.payPerTask)} আর্নিং ওয়ালেটে যোগ হয়েছে এবং মালিকের মেইলবক্সে রিপোর্ট গেছে।`,
        );
      } else if (verdict.decision === 'reject') {
        applyRejectSubmission(subId, verdict);
        pushToast('error', 'এআই প্রমাণ বাতিল করেছে', verdict.summaryBn);
      } else {
        setState((prev) => ({
          ...prev,
          submissions: prev.submissions.map((s) =>
            s.id === subId ? { ...s, status: 'disputed', aiVerdict: verdict, disputeReason: verdict.summaryBn } : s,
          ),
        }));
        pushToast(
          'info',
          'কাজটি অতিরিক্ত পর্যালোচনায় রাখা হয়েছে',
          `রিপোর্ট মালিকের মেইলবক্সে (${verdict.ownerEmail}) পাঠানো হয়েছে।`,
        );
      }
    } catch (err) {
      pushToast(
        'error',
        'জেমিনি এআই যাচাই কল ব্যর্থ হয়েছে',
        err instanceof Error ? err.message : 'GEMINI_API_KEY পরীক্ষা করুন।',
      );
    } finally {
      setAiReviewing(false);
    }
  };

  const handleDisputeSubmission = (submissionId: string) => {
    setState((prev) => ({
      ...prev,
      submissions: prev.submissions.map((s) =>
        s.id === submissionId
          ? {
              ...s,
              status: 'disputed',
              disputeReason: 'কাজদাতা অতিরিক্ত পর্যালোচনার জন্য পাঠিয়েছেন।',
            }
          : s,
      ),
    }));
    pushToast('info', 'অভিযোগ নথিভুক্ত হয়েছে', 'মালিকের মেইলবক্সে রিপোর্টটি দেখা যাবে।');
  };

  // --- P2P (bKash & Nagad) Handlers ---
  const handleCreateP2pOffer = (payload: {
    side: 'buy' | 'sell';
    rateBdtPerUsd: number;
    availableUsd: number;
    minUsd: number;
    maxUsd: number;
    methods: P2pPaymentMethod[];
    paymentNumber: string;
    termsBn: string;
  }) => {
    if (!currentUser) return;
    const offerId = `p2p-${Date.now()}`;
    setState((prev) => ({
      ...prev,
      p2pOffers: [
        {
          id: offerId,
          creatorId: currentUser.id,
          creatorName: currentUser.name,
          creatorVerified: currentUser.kycStatus === 'verified',
          ...payload,
          createdAt: new Date().toISOString(),
          status: 'active',
        },
        ...(prev.p2pOffers || []),
      ],
    }));
    pushToast('success', 'পিটুপি বিজ্ঞাপন প্রকাশিত হয়েছে', `${payload.methods.join(' / ')} মাধ্যম যুক্ত আছে।`);
  };

  const handlePlaceP2pOrder = (payload: {
    offerId: string;
    method: P2pPaymentMethod;
    amountUsd: number;
  }) => {
    if (!currentUser) return;
    const offer = (state.p2pOffers || []).find((o) => o.id === payload.offerId);
    if (!offer || offer.availableUsd < payload.amountUsd) {
      pushToast('error', 'বিজ্ঞাপনে পর্যাপ্ত পরিমাণ নেই');
      return;
    }
    const isCreatorSelling = offer.side === 'sell';
    const buyerId = isCreatorSelling ? currentUser.id : offer.creatorId;
    const buyerName = isCreatorSelling ? currentUser.name : offer.creatorName;
    const sellerId = isCreatorSelling ? offer.creatorId : currentUser.id;
    const sellerName = isCreatorSelling ? offer.creatorName : currentUser.name;
    const totalBdt = Math.round(payload.amountUsd * offer.rateBdtPerUsd);

    const ordId = `ord-${Date.now()}`;
    setState((prev) => ({
      ...prev,
      p2pOffers: (prev.p2pOffers || []).map((o) =>
        o.id === offer.id
          ? {
              ...o,
              availableUsd: round4(Math.max(0, o.availableUsd - payload.amountUsd)),
              status: o.availableUsd - payload.amountUsd <= 0.01 ? 'closed' : o.status,
            }
          : o,
      ),
      p2pOrders: [
        {
          id: ordId,
          offerId: offer.id,
          buyerId,
          buyerName,
          sellerId,
          sellerName,
          method: payload.method,
          sellerAccount: offer.paymentNumber,
          amountUsd: payload.amountUsd,
          rateBdtPerUsd: offer.rateBdtPerUsd,
          totalBdt,
          status: 'awaiting_payment',
          createdAt: new Date().toISOString(),
        },
        ...(prev.p2pOrders || []),
      ],
    }));
    pushToast(
      'success',
      'পিটুপি অর্ডার তৈরি হয়েছে',
      `${payload.method === 'bKash' ? 'বিকাশ' : 'নগদ'} নম্বরে (${offer.paymentNumber}) ৳${totalBdt} পাঠিয়ে TrxID দিন।`,
    );
  };

  const handleMarkP2pOrderPaid = (orderId: string, trxId: string) => {
    setState((prev) => ({
      ...prev,
      p2pOrders: (prev.p2pOrders || []).map((o) =>
        o.id === orderId ? { ...o, status: 'paid', trxId } : o,
      ),
    }));
    pushToast('info', 'পেমেন্ট TrxID জমা হয়েছে', 'বিক্রেতা যাচাই করে ডলার রিলিজ করবেন।');
  };

  const handleReleaseP2pOrder = (orderId: string) => {
    setState((prev) => {
      const ord = (prev.p2pOrders || []).find((o) => o.id === orderId);
      if (!ord || ord.status !== 'paid') return prev;
      return {
        ...prev,
        p2pOrders: (prev.p2pOrders || []).map((o) =>
          o.id === orderId ? { ...o, status: 'released' } : o,
        ),
        users: prev.users.map((u) => {
          if (u.id === ord.buyerId) {
            return { ...u, depositBalance: round4(u.depositBalance + ord.amountUsd) };
          }
          if (u.id === ord.sellerId) {
            const fromEarning = Math.min(u.earningBalance, ord.amountUsd);
            const fromDeposit = Math.max(0, ord.amountUsd - fromEarning);
            return {
              ...u,
              earningBalance: round4(Math.max(0, u.earningBalance - fromEarning)),
              depositBalance: round4(Math.max(0, u.depositBalance - fromDeposit)),
            };
          }
          return u;
        }),
        transactions: [
          {
            id: `tx-${Date.now()}`,
            userId: ord.buyerId,
            type: 'deposit',
            wallet: 'deposit',
            amountUsd: ord.amountUsd,
            description: `P2P released via ${ord.method} (TrxID: ${ord.trxId || '—'})`,
            descriptionBn: `পিটুপি ক্রয় সম্পন্ন (${ord.method === 'bKash' ? 'বিকাশ' : 'নগদ'})`,
            createdAt: new Date().toISOString(),
            referenceId: ord.id,
          },
          ...prev.transactions,
        ],
      };
    });
    pushToast('success', 'পিটুপি ডলার রিলিজ হয়েছে');
  };

  const handleCancelP2pOrder = (orderId: string) => {
    setState((prev) => {
      const ord = (prev.p2pOrders || []).find((o) => o.id === orderId);
      if (!ord || ord.status === 'released' || ord.status === 'cancelled') return prev;
      return {
        ...prev,
        p2pOrders: (prev.p2pOrders || []).map((o) =>
          o.id === orderId ? { ...o, status: 'cancelled' } : o,
        ),
        p2pOffers: (prev.p2pOffers || []).map((of) =>
          of.id === ord.offerId
            ? { ...of, availableUsd: round4(of.availableUsd + ord.amountUsd), status: 'active' }
            : of,
        ),
      };
    });
    pushToast('info', 'পিটুপি অর্ডার বাতিল করা হয়েছে');
  };

  // --- Real-Time Spot Market Trading Handlers ---
  const handleOpenPosition = (payload: {
    symbol: MarketSymbol;
    price: number;
    investUsd: number;
  }) => {
    if (!currentUser) return;
    const totalAvail = currentUser.earningBalance + currentUser.depositBalance;
    if (payload.investUsd > totalAvail + 1e-6) {
      pushToast('error', 'পর্যাপ্ত ব্যালেন্স নেই');
      return;
    }
    const fromEarning = Math.min(currentUser.earningBalance, payload.investUsd);
    const fromDeposit = Math.max(0, payload.investUsd - fromEarning);
    const qty = payload.investUsd / payload.price;
    const posId = `pos-${Date.now()}`;
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === currentUser.id
          ? {
              ...u,
              earningBalance: round4(Math.max(0, u.earningBalance - fromEarning)),
              depositBalance: round4(Math.max(0, u.depositBalance - fromDeposit)),
            }
          : u,
      ),
      tradePositions: [
        {
          id: posId,
          userId: currentUser.id,
          symbol: payload.symbol,
          quantity: qty,
          entryPrice: payload.price,
          investedUsd: payload.investUsd,
          openedAt: new Date().toISOString(),
          status: 'open',
        },
        ...(prev.tradePositions || []),
      ],
    }));
    pushToast(
      'success',
      `${payload.symbol.replace('USDT', '')} কেনা হয়েছে`,
      `বিনিয়োগ: ${formatUsd(payload.investUsd)} @ $${payload.price.toFixed(2)}`,
    );
  };

  const handleClosePosition = (positionId: string, exitPrice: number) => {
    setState((prev) => {
      const pos = (prev.tradePositions || []).find((p) => p.id === positionId);
      if (!pos || pos.status !== 'open') return prev;
      const proceeds = round4(pos.quantity * exitPrice);
      const pnlUsd = round4(proceeds - pos.investedUsd);
      return {
        ...prev,
        tradePositions: (prev.tradePositions || []).map((p) =>
          p.id === positionId
            ? {
                ...p,
                status: 'closed',
                exitPrice,
                pnlUsd,
                closedAt: new Date().toISOString(),
              }
            : p,
        ),
        users: prev.users.map((u) =>
          u.id === pos.userId
            ? { ...u, earningBalance: round4(u.earningBalance + proceeds) }
            : u,
        ),
        transactions: [
          {
            id: `tx-${Date.now()}`,
            userId: pos.userId,
            type: 'task_earning',
            wallet: 'earning',
            amountUsd: proceeds,
            description: `Market trade closed: ${pos.symbol} (P&L ${pnlUsd >= 0 ? '+' : ''}${formatUsd(pnlUsd, 3)})`,
            descriptionBn: `${pos.symbol.replace('USDT', '')} ট্রেড বিক্রি (${pnlUsd >= 0 ? 'লাভ' : 'লোকসান'} ${formatUsd(pnlUsd, 3)})`,
            createdAt: new Date().toISOString(),
            referenceId: pos.id,
          },
          ...prev.transactions,
        ],
      };
    });
    pushToast('success', 'পজিশন বিক্রি করে টাকা আর্নিং ওয়ালেটে যোগ হয়েছে');
  };

  const handleResetAll = () => {
    const fresh = createInitialState();
    setState(fresh);
    window.localStorage.removeItem(STORAGE_KEY);
    setActiveView('marketplace');
    pushToast('success', 'সব ডাটা মুছে ফেলা হয়েছে');
  };

  if (!currentUser) {
    return (
      <>
        <AuthScreen
          users={state.users}
          onSignIn={handleSignIn}
          onCreateAccount={handleCreateAccount}
        />
        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  const latestKyc = state.kycSubmissions.find((k) => k.userId === currentUser.id);
  const existingSubForModal = selectedJob
    ? state.submissions.find(
        (s) => s.jobId === selectedJob.id && s.workerId === currentUser.id,
      )
    : undefined;

  return (
    <div className="min-h-screen flex flex-col">
      <Header
        activeView={activeView}
        user={currentUser}
        pendingEarnings={pendingEarnings}
        pendingCount={pendingUserSubmissions.length}
        onSelectView={safeSelectView}
        onOpenDeposit={() => setDepositModalOpen(true)}
        onOpenWithdraw={() => setWithdrawModalOpen(true)}
        onSignOut={handleSignOut}
      />

      <OverviewBanner
        user={currentUser}
        users={state.users}
        pendingEarnings={pendingEarnings}
        onSwitchUser={(uid) => {
          setState((prev) => ({ ...prev, currentUserId: uid }));
          const switched = state.users.find((u) => u.id === uid);
          if (switched) pushToast('info', `${switched.name} অ্যাকাউন্টে পরিবর্তন হয়েছে`);
        }}
        onSignOut={handleSignOut}
        onOpenDeposit={() => setDepositModalOpen(true)}
        onOpenWithdraw={() => setWithdrawModalOpen(true)}
        onNavigate={safeSelectView}
      />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-12">
        {activeView === 'marketplace' && (
          <JobFeedView
            jobs={state.jobs}
            submissions={state.submissions}
            currentUserId={currentUser.id}
            onSelectJob={(job) => setSelectedJobId(job.id)}
            onGoPostJob={() => safeSelectView('post-job')}
          />
        )}

        {activeView === 'post-job' && (
          <PostJobView
            user={currentUser}
            jobs={state.jobs}
            submissions={state.submissions}
            onCreateJob={handleCreateJob}
            onApproveSubmission={(id) => {
              applyApproveSubmission(id);
              pushToast('success', 'কাজ অনুমোদিত ও টাকা পাঠানো হয়েছে');
            }}
            onRejectSubmission={(id) => {
              applyRejectSubmission(id);
              pushToast('info', 'কাজ বাতিল ও টাকা ডিপোজিট ওয়ালেটে ফেরত গেছে');
            }}
            onDisputeSubmission={handleDisputeSubmission}
            onOpenDeposit={() => setDepositModalOpen(true)}
            onNavigate={safeSelectView}
          />
        )}

        {activeView === 'my-tasks' && (
          <MyTasksView
            currentUserId={currentUser.id}
            jobs={state.jobs}
            submissions={state.submissions}
            onNavigate={safeSelectView}
          />
        )}

        {activeView === 'p2p' && (
          <P2pView
            user={currentUser}
            offers={state.p2pOffers || []}
            orders={state.p2pOrders || []}
            onCreateOffer={handleCreateP2pOffer}
            onPlaceOrder={handlePlaceP2pOrder}
            onMarkOrderPaid={handleMarkP2pOrderPaid}
            onReleaseOrder={handleReleaseP2pOrder}
            onCancelOrder={handleCancelP2pOrder}
          />
        )}

        {activeView === 'market' && (
          <MarketTradingView
            user={currentUser}
            positions={state.tradePositions || []}
            onOpenPosition={handleOpenPosition}
            onClosePosition={handleClosePosition}
          />
        )}

        {activeView === 'wallet' && (
          <WalletView
            user={currentUser}
            transactions={state.transactions}
            deposits={state.deposits}
            withdrawals={state.withdrawals}
            onOpenDeposit={() => setDepositModalOpen(true)}
            onOpenWithdraw={() => setWithdrawModalOpen(true)}
          />
        )}

        {activeView === 'kyc' && (
          <KycView
            user={currentUser}
            users={state.users}
            latestSubmission={latestKyc}
            aiReviewing={aiReviewing}
            onSubmitKyc={handleSubmitKyc}
            onNavigate={safeSelectView}
          />
        )}

        {activeView === 'owner-mailbox' && (
          <OwnerMailboxView
            user={currentUser}
            users={state.users}
            kycSubmissions={state.kycSubmissions}
            deposits={state.deposits}
            withdrawals={state.withdrawals}
            submissions={state.submissions}
            jobs={state.jobs}
            onApproveKyc={(id) => {
              applyApproveKyc(id);
              pushToast('success', 'এনআইডি অনুমোদিত ও $১ বোনাস যুক্ত হয়েছে');
            }}
            onRejectKyc={(id, reason) => {
              applyRejectKyc(id, reason);
              pushToast('info', 'এনআইডি বাতিল করা হয়েছে');
            }}
            onApproveDeposit={handleApproveDeposit}
            onRejectDeposit={handleRejectDeposit}
            onApproveWithdrawal={handleApproveWithdrawal}
            onRejectWithdrawal={handleRejectWithdrawal}
            onApproveSubmission={(id) => {
              applyApproveSubmission(id);
              pushToast('success', 'কাজের টাকা কর্মীর ওয়ালেটে পাঠানো হয়েছে');
            }}
            onRejectSubmission={(id) => {
              applyRejectSubmission(id);
              pushToast('info', 'কাজ বাতিল করে টাকা ফেরত দেওয়া হয়েছে');
            }}
            onResetAll={handleResetAll}
          />
        )}
      </main>

      <footer className="border-t border-slate-200/80 bg-white/80 backdrop-blur-sm mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 font-bn">
          <p className="font-semibold text-slate-700">KajPay · নিরাপদ মাইক্রো-জব ও ডিজিটাল মার্কেটপ্লেস</p>
          <p>
            প্রথম ২ দিন ফ্রি · সর্বোচ্চ ৫টি প্রমাণের ছবি · ১০টি জেমিনি এআই যাচাই ব্যবস্থা
          </p>
        </div>
      </footer>

      <JobDetailModal
        job={selectedJob}
        currentUserId={currentUser.id}
        existingSubmission={existingSubForModal}
        aiReviewing={aiReviewing}
        onClose={() => setSelectedJobId(null)}
        onSubmitProof={handleSubmitProof}
      />

      <DepositModal
        isOpen={depositModalOpen}
        onClose={() => setDepositModalOpen(false)}
        onSubmitDeposit={(payload) => void handleSubmitDeposit(payload)}
      />

      <WithdrawModal
        isOpen={withdrawModalOpen}
        user={currentUser}
        onClose={() => setWithdrawModalOpen(false)}
        onSubmitWithdraw={(payload) => void handleSubmitWithdraw(payload)}
      />

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
