import type { AiCostMetrics } from '@/components/admin/AdminAiCosts';

interface CostBreakdown {
  model: string;
  calls: number;
  cost: number;
  cacheSavings: number;
}

export interface Metrics extends AiCostMetrics {
  revenueReconciliation?: {
    contracted: { customers: number; contracts: number; unlinkedContracts: number; brl: number; providers: Record<string, { contracts: number; brl: number }> };
    recurring: { contracts: number; customers: number; brl: number };
    complete: boolean; providerUpdatedAt: string | null; activeProfiles: number;
    activeBreakdown: Record<string, number>;
    trial: { contracts: number; brl: number };
    risk: { contracts: number; brl: number };
    unverified: { contracts: number; brl: number };
  };
  interActiveUsersCount?: number;
  interMrrBRL?: number;
  metricWarnings?: string[];
  mrrGrandTotalBRL?: number;
  activeSubscriptionsTotalCount?: number;
  asaasActiveUsersCount?: number;
  wooviActiveUsersCount?: number;
  mrrPixBRL?: number;
  wooviMrrBRL?: number;
  _snapshot_computed_at?: string;
  _snapshot_window?: string;
  _metricsVersion?: number;
  activeUsers: number;
  activeUsersBase: number;
  userMessagesInPeriod: number;
  totalMessagesInPeriod: number;
  weeklySessionsCount: number;
  avgSessionMinutes: number;
  messagesPerSession: number;
  returnRate: number;
  uniqueRecentUsers: number;
  avgDailyMessagesPerUser: number;
  // Cost
  totalCostUSD: number;
  totalCostBRL: number;
  avgDailyCostUSD: number;
  avgDailyCostBRL: number;
  dailyCostAlertBRL: number;
  costAlertActive: boolean;
  cacheHitRate: number;
  avgCostPerActiveUser: number;
  costBreakdownByModel: CostBreakdown[];
  totalCacheSavings: number;
  // Trial & Conversion
  activeTrials: number;
  activeSubscribers: number;
  paymentFailedCount: number;
  expiredTrialsAwaitingPayment: number;
  trialsInPeriod: number;
  trialsWithCardInPeriod: number;
  totalTrialsAllTime: number;
  totalTrialsWithCardAllTime: number;
  trialRespondedCount: number;
  convertedCount: number;
  funnelTotal: number;
  funnelResponded: number;
  funnelConverted: number;
  conversionRate: number;
  expiredTrials: number;
  avgDaysToConversion: number;
  avgMsgsConverted: number;
  avgMsgsNonConverted: number;
  canceledUsers: number;
  cancelingUsers: number;
  trialsByPlan?: { plan: string; count: number }[];
  // Billing
  billingSuccessInPeriod: number;
  billingTotalInPeriod: number;
  billingSuccessRate: number;
  // Checkout funnel
  checkoutCreatedInPeriod: number;
  checkoutCompletedInPeriod: number;
  checkoutDropoffInPeriod: number;
  checkoutCompletionRate: number;
  checkoutCreatedAllTime: number;
  checkoutCompletedAllTime: number;
  // Checkout funnel — totais (cartão + PIX)
  checkoutCreatedTotalInPeriod?: number;
  checkoutCompletedTotalInPeriod?: number;
  checkoutCreatedTotalAllTime?: number;
  checkoutCompletedTotalAllTime?: number;
  // PIX Automático (Bacen)
  pixAuto?: {
    createdInPeriod: number;
    activatedInPeriod: number;
    lostInPeriod: number;
    pendingNow: number;
    activeTotal: number;
    authorizationRate: number;
    autodebitFailures: { email?: string | null; plan?: string | null; alertedAt?: string | null; hasSubscription?: boolean }[];
  };
  // Weekly Plans (Stripe)
  totalWeeklyPlans: number;
  weeklyPlansInPeriod: number;
  trialsCompletedWeek: number;
  trialsToPaidSuccess: number;
  weeklyPlansExpired: number;
  trialToPaidRate: number;
  // Cancellation (voluntary + involuntary)
  canceledInPeriod: number;
  voluntaryChurnInPeriod: number;
  involuntaryChurnInPeriod: number;
  pausedInPeriod: number;
  churnRate: number;
  voluntaryChurnRate: number;
  involuntaryChurnRate: number;
  churnRateLegacy: number;
  activeAtPeriodStart: number;
  paymentAtRiskCount: number;
  pastDueRecentCount?: number;
  pastDueCriticalCount?: number;
  involuntaryChurnLive?: number;
  voluntaryChurnLive?: number;
  totalChurnFromStripe?: number;
  stripeChurnReasons?: Record<string, number>;
  recoveryRate: number;
  totalPaymentFailedAllTime: number;
  recoveredPayments: number;
  cancellationReasons: { reason: string; action_taken: string; count: number }[];
  internalCancellationReasons30d?: Record<string, number>;
  cohortRetention?: {
    churn0_7: { total: number; canceled: number; pct: number };
    churn8_30: { total: number; canceled: number; pct: number };
    churn31_60: { total: number; canceled: number; pct: number };
    churn61_90: { total: number; canceled: number; pct: number };
  };
  // 💰 Revenue & MRR (Stripe-sourced)
  mrrCommittedBRL: number;
  mrrWeeklyEquivBRL: number;
  mrrTotalBRL: number;
  mrrAtRiskBRL: number;
  mrrAtRiskRecentBRL?: number;
  mrrAtRiskCriticalBRL?: number;
  mrrAtRiskMonthlyBRL?: number;
  mrrAtRiskWeeklyBRL?: number;
  activeSubscriptionsCount: number;
  monthlyActiveSubscriptionsCount?: number;
  weeklyActiveSubscriptionsCount?: number;
  pastDueSubscriptionsCount: number;
  mrrBreakdown: { plan: string; users: number; committedBRL: number; weeklyEquivBRL: number; totalBRL: number }[];
  // 🚀 Fase 2: derivadas de receita
  arrBRL?: number;
  arpuBRL?: number;
  mrrGrowthBRL?: number;
  mrrGrowthPct?: number;
  newMRRBRL?: number;
  churnedMRRBRL?: number;
  mrrAtPeriodStartBRL?: number;
  grossMarginBRL?: number;
  grossMarginPct?: number;
  totalCostMonthlyBRL?: number;
  periodDays?: number;
  avgDaysUntilChurn?: number;
  churnedSubsCount90d?: number;
  // 🎯 Activation
  activationRate: number;
  activatedUsersCount: number;
  payingUsersCount: number;
  silentPayersCount: number;
  // 📈 Mature trial conversion
  matureTrialsCount: number;
  matureConvertedCount: number;
  matureConversionRate: number;
  // 🛡️ Higiene de interpretação
  correctionsTotalInPeriod?: number;
  correctionsUsersInPeriod?: number;
  correctionsPerUserInPeriod?: number;
  correctionsWeekly?: { week: string; total: number; users: number; per_user: number }[];
  correctionsByType?: Record<string, number>;
  conversationTurns?: number;
  conversationCompleted?: number;
  conversationFailed?: number;
  conversationResponseP50Seconds?: number;
  conversationResponseP95Seconds?: number;
  conversationWithin3Seconds?: number;
  conversationWithin5Seconds?: number;
  conversationWithin10Seconds?: number;
  conversationWithin30Seconds?: number;
  conversationOpenings?: number;
  conversationCorrectionsPer100?: number;
  journeyReleased?: number;
  journeyOpened?: number;
  journeyCompleted?: number;
  journeyReflections?: number;
  journeyDiscussion?: number;
  // 🧭 Fechamento de sessão
  closureTotal?: number;
  closureDialogada?: number;
  closureUnilateral?: number;
  closureNoShow?: number;
  closureDialogadaPct?: number;
  closureUnilateralPct?: number;
  closureNoShowPct?: number;
}

