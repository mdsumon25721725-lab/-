export type KycStatus = 'unverified' | 'pending' | 'verified' | 'rejected';

export type JobCategory =
  | 'YouTube'
  | 'Gmail Buy/Sell'
  | 'Social Media'
  | 'App Testing'
  | 'Website Visit';

export type PaymentMethod = 'bKash';

export type P2pPaymentMethod = 'bKash' | 'Nagad';

export type MarketSymbol = 'PAXGUSDT' | 'BTCUSDT' | 'ETHUSDT' | 'SOLUSDT';

export type AppView =
  | 'marketplace'
  | 'post-job'
  | 'my-tasks'
  | 'p2p'
  | 'market'
  | 'wallet'
  | 'kyc'
  | 'owner-mailbox';

export interface AiAgentReport {
  id: number;
  nameBn: string;
  roleBn: string;
  status: 'pass' | 'warn' | 'fail';
  noteBn: string;
}

export interface AiCouncilVerdict {
  decision: 'approve' | 'reject' | 'review';
  confidence: number;
  summaryBn: string;
  emailSubject: string;
  emailBodyBn: string;
  agents: AiAgentReport[];
  mailboxEntryId?: string;
  ownerEmail: string;
  deliveryMode?: 'mailbox_log' | 'gmail_sent';
  screenshots?: string[];
  createdAt?: string;
  kind?: 'kyc' | 'task_proof' | 'deposit' | 'withdrawal';
  actorName?: string;
  actorEmail?: string;
  sentToOwnerMailbox?: boolean;
}

export interface LiveAgentEvent {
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

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  phone: string;
  nidNumber: string;
  permanentAddress: string;
  avatarUrl?: string;
  authProvider: 'google' | 'email';
  kycStatus: KycStatus;
  kycBonusClaimed: boolean;
  depositBalance: number;
  bonusBalance: number;
  earningBalance: number;
  escrowBalance: number;
  joinedAt: string;
  role: 'member' | 'admin';
}

export interface KycCheckItem {
  id: string;
  label: string;
  labelBn: string;
  passed: boolean;
  detail: string;
}

export interface KycSubmission {
  id: string;
  userId: string;
  userEmail: string;
  fullName: string;
  phone: string;
  nidNumber: string;
  permanentAddress: string;
  frontImageUrl: string;
  backImageUrl: string;
  submittedAt: string;
  status: 'pending' | 'verified' | 'rejected';
  rejectionReason?: string;
  checks: KycCheckItem[];
  confidenceScore: number;
  aiVerdict?: AiCouncilVerdict;
}

export interface Job {
  id: string;
  employerId: string;
  employerName: string;
  employerAvatar?: string;
  employerVerified: boolean;
  title: string;
  titleBn?: string;
  category: JobCategory;
  description: string;
  instructions: string[];
  proofRequired: string;
  payPerTask: number;
  totalSlots: number;
  completedSlots: number;
  pendingSlots: number;
  platformFeeRate: number;
  escrowRemaining: number;
  bonusUsedForEscrow: number;
  createdAt: string;
  status: 'open' | 'paused' | 'completed';
  estimatedMinutes: number;
}

export interface JobSubmission {
  id: string;
  jobId: string;
  workerId: string;
  workerName: string;
  proofText: string;
  screenshotUrl?: string;
  /** Supports 1 to 5 proof screenshots */
  screenshotUrls: string[];
  submittedAt: string;
  status: 'pending' | 'approved' | 'rejected' | 'disputed';
  reviewNote?: string;
  disputeReason?: string;
  payoutAmount: number;
  aiVerdict?: AiCouncilVerdict;
}

export interface DepositRequest {
  id: string;
  userId: string;
  userName: string;
  method: PaymentMethod;
  senderAccount: string;
  trxId: string;
  amountUsd: number;
  submittedAt: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNote?: string;
  aiVerdict?: AiCouncilVerdict;
}

export interface WithdrawRequest {
  id: string;
  userId: string;
  userName: string;
  method: PaymentMethod;
  receiverAccount: string;
  amountUsd: number;
  feeUsd?: number;
  netPayoutUsd?: number;
  payoutTimelineBn?: string;
  submittedAt: string;
  status: 'pending' | 'paid' | 'rejected';
  adminNote?: string;
  aiVerdict?: AiCouncilVerdict;
}

export interface WalletTransaction {
  id: string;
  userId: string;
  type:
    | 'kyc_bonus'
    | 'deposit'
    | 'escrow_lock'
    | 'escrow_refund'
    | 'task_earning'
    | 'withdrawal'
    | 'withdrawal_refund';
  wallet: 'deposit' | 'bonus' | 'earning' | 'escrow';
  amountUsd: number;
  description: string;
  descriptionBn: string;
  createdAt: string;
  referenceId?: string;
}

export interface ToastMessage {
  id: string;
  tone: 'success' | 'error' | 'info';
  title: string;
  detail?: string;
}

export interface P2pOffer {
  id: string;
  creatorId: string;
  creatorName: string;
  creatorVerified: boolean;
  side: 'buy' | 'sell'; // Creator wants to BUY or SELL USD
  rateBdtPerUsd: number;
  availableUsd: number;
  minUsd: number;
  maxUsd: number;
  methods: P2pPaymentMethod[];
  paymentNumber: string;
  termsBn: string;
  createdAt: string;
  status: 'active' | 'paused' | 'closed';
}

export interface P2pOrder {
  id: string;
  offerId: string;
  buyerId: string;
  buyerName: string;
  sellerId: string;
  sellerName: string;
  method: P2pPaymentMethod;
  sellerAccount: string;
  amountUsd: number;
  rateBdtPerUsd: number;
  totalBdt: number;
  trxId?: string;
  status: 'awaiting_payment' | 'paid' | 'released' | 'cancelled' | 'disputed';
  createdAt: string;
}

export interface MarketTicker {
  symbol: MarketSymbol;
  nameBn: string;
  shortLabel: string;
  lastPrice: number;
  priceChange: number;
  priceChangePercent: number;
  highPrice: number;
  lowPrice: number;
  volume: number;
}

export interface MarketCandle {
  openTime: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface TradePosition {
  id: string;
  userId: string;
  symbol: MarketSymbol;
  quantity: number;
  entryPrice: number;
  investedUsd: number;
  openedAt: string;
  status: 'open' | 'closed';
  exitPrice?: number;
  pnlUsd?: number;
  closedAt?: string;
}

export interface MarketplaceState {
  currentUserId: string | null;
  users: UserAccount[];
  kycSubmissions: KycSubmission[];
  jobs: Job[];
  submissions: JobSubmission[];
  deposits: DepositRequest[];
  withdrawals: WithdrawRequest[];
  transactions: WalletTransaction[];
  p2pOffers?: P2pOffer[];
  p2pOrders?: P2pOrder[];
  tradePositions?: TradePosition[];
}
