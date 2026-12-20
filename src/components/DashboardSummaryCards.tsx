import React from 'react';
import { motion } from 'framer-motion';
import type { Student, CourseScope } from '../types/feeSystem';
import { getScopeLabel } from '../utils/courseScope';
import { Users, IndianRupee, Wallet, Clock, CheckCircle, AlertTriangle, XCircle, TrendingUp } from 'lucide-react';

interface DashboardSummaryCardsProps {
  students: Student[];
  /** Active portal scope: captions the totals so it is clear which program they cover. */
  courseScope?: CourseScope;
  /** The progress banner is analytics-only; the dashboard shows just the metric cards. */
  showProgressBanner?: boolean;
}

export const DashboardSummaryCards: React.FC<DashboardSummaryCardsProps> = ({
  students,
  courseScope = 'ALL',
  showProgressBanner = true,
}) => {
  const scopeLabel = getScopeLabel(courseScope);
  const isScoped = courseScope !== 'ALL';
  const totalStudents = students.length;
  const totalFeeExpected = students.reduce((acc, s) => acc + s.totalFees, 0);
  const totalFeeCollected = students.reduce((acc, s) => acc + s.paidTillNow, 0);
  const totalPendingFees = students.reduce((acc, s) => acc + s.remainingFees, 0);

  const fullyPaidStudents = students.filter((s) => s.feeStatus === 'Paid').length;
  const partlyPaidStudents = students.filter((s) => s.feeStatus === 'Partly Paid').length;
  const unpaidStudents = students.filter((s) => s.feeStatus === 'Unpaid' || s.feeStatus === 'Overdue').length;

  const collectionPercentage = totalFeeExpected > 0 ? Math.round((totalFeeCollected / totalFeeExpected) * 100) : 0;

  const formatINR = (val: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(val);
  };

  const cards = [
    {
      id: 'total_students',
      title: 'Total Students',
      value: totalStudents.toString(),
      subtext: isScoped ? `Enrolled in the ${courseScope} program` : 'Enrolled across all programs',
      icon: Users,
      accent: 'neutral',
    },
    {
      id: 'expected_fee',
      title: 'Total Fee Expected',
      value: formatINR(totalFeeExpected),
      subtext: 'Annual gross curriculum fees',
      icon: Wallet,
      accent: 'neutral',
    },
    {
      id: 'collected_fee',
      title: 'Total Fee Collected',
      value: formatINR(totalFeeCollected),
      subtext: `${collectionPercentage}% of total expected fee`,
      icon: IndianRupee,
      accent: 'neutral',
    },
    {
      id: 'pending_fee',
      title: 'Total Pending Fees',
      value: formatINR(totalPendingFees),
      subtext: 'Outstanding balance across students',
      icon: Clock,
      accent: 'neutral',
    },
    {
      id: 'fully_paid',
      title: 'Fully Paid Students',
      value: fullyPaidStudents.toString(),
      subtext: `${totalStudents > 0 ? Math.round((fullyPaidStudents / totalStudents) * 100) : 0}% clearance rate`,
      icon: CheckCircle,
      accent: 'ok',
      statusTag: 'Paid Status',
    },
    {
      id: 'partly_paid',
      title: 'Partly Paid Students',
      value: partlyPaidStudents.toString(),
      subtext: 'Active installment plans',
      icon: AlertTriangle,
      accent: 'warn',
      statusTag: 'Partly Paid',
    },
    {
      id: 'unpaid',
      title: 'Unpaid / Overdue',
      value: unpaidStudents.toString(),
      subtext: 'Requires fee reminder alert',
      icon: XCircle,
      accent: 'danger',
      statusTag: 'Unpaid Dues',
    },
  ];

  // Monochrome plates: only the three payment-status tags carry hue.
  const accentStyles: Record<string, { iconBg: string; border: string; tagBg: string; tagText: string; tagBorder: string }> = {
    neutral: { iconBg: 'bg-white/[0.06] border-line', border: 'hover:border-line-strong', tagBg: 'bg-white/[0.06]', tagText: 'text-ink-3', tagBorder: 'border-line' },
    ok: { iconBg: 'bg-white/[0.06] border-line', border: 'hover:border-line-strong', tagBg: 'bg-ok/10', tagText: 'text-ok', tagBorder: 'border-ok/25' },
    warn: { iconBg: 'bg-white/[0.06] border-line', border: 'hover:border-line-strong', tagBg: 'bg-warn/10', tagText: 'text-warn', tagBorder: 'border-warn/25' },
    danger: { iconBg: 'bg-white/[0.06] border-line', border: 'hover:border-line-strong', tagBg: 'bg-danger/10', tagText: 'text-danger', tagBorder: 'border-danger/25' },
  };

  return (
    <div className="space-y-5">
      {/* Top Banner stats summary */}
      {showProgressBanner && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="flex flex-col sm:flex-row items-center justify-between gap-5 bg-surface border border-line rounded-[26px] p-5 md:px-7 md:py-6 shadow-[0_14px_40px_rgba(0,0,0,0.45)]"
        >
          <div className="flex items-center gap-4">
            <div className="w-9 h-9 rounded-[13px] bg-white/[0.06] text-ink flex items-center justify-center border border-line">
              <TrendingUp className="w-[18px] h-[18px]" strokeWidth={2.25} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-ink">Overall Fee Collection Progress</h3>
                <span className="px-2 py-0.5 rounded-full bg-white/[0.06] border border-line text-[10px] font-bold uppercase tracking-wider text-ink-3">
                  {scopeLabel}
                </span>
              </div>
              <p className="text-xs text-ink-3">Real-time breakdown of {scopeLabel} records for the current active filters</p>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs">
            <div className="text-right">
              <span className="text-ink-3 block text-[11px]">Collection Target</span>
              <span className="text-ink-2 font-extrabold text-sm">{collectionPercentage}% Achieved</span>
            </div>
            <div className="w-32 bg-surface-2 h-2 rounded-full overflow-hidden border border-line">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${collectionPercentage}%` }}
                transition={{ duration: 1.2, ease: [0.4, 0, 0.2, 1] }}
                className="bg-accent h-full rounded-full"
              />
            </div>
          </div>
        </motion.div>
      )}

      {/* Grid of 7 Summary Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-4 lg:gap-5">
        {cards.map((card, idx) => {
          const Icon = card.icon;
          const style = accentStyles[card.accent] ?? accentStyles.neutral;
          return (
            <motion.div
              key={card.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.06, duration: 0.4 }}
              className={`min-w-0 bg-surface border border-line rounded-[22px] p-4 md:p-5 shadow-[0_10px_30px_rgba(0,0,0,0.4)] transition-all duration-300 relative overflow-hidden group card-premium ${style.border}`}
            >
              {/* Subtle elevation wash on hover */}
              <div className="absolute inset-0 bg-white/[0.02] opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />

              <div className="flex items-center justify-between mb-4 relative">
                <span className="text-[10px] font-semibold text-ink-3 uppercase tracking-[0.12em] truncate pr-2">
                  {card.title}
                </span>
                <div className={`w-8 h-8 shrink-0 rounded-xl ${style.iconBg} text-ink-2 flex items-center justify-center`}>
                  <Icon className="w-[15px] h-[15px]" strokeWidth={2.25} />
                </div>
              </div>

              <div className="mb-2.5 relative">
                <span className="text-[15px] md:text-[19px] font-bold text-ink tracking-tight truncate block">
                  {card.value}
                </span>
              </div>

              <div className="flex items-start justify-between gap-2 text-[11px] text-muted relative">
                <span className="leading-snug">{card.subtext}</span>
                {card.statusTag && (
                  <span className={`shrink-0 px-2 py-0.5 rounded-full border text-[10px] font-bold ${style.tagBg} ${style.tagText} ${style.tagBorder}`}>
                    {card.statusTag}
                  </span>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
};
