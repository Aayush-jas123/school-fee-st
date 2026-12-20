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
    },
    {
      id: 'expected_fee',
      title: 'Total Fee Expected',
      value: formatINR(totalFeeExpected),
      subtext: 'Annual gross curriculum fees',
      icon: Wallet,
    },
    {
      id: 'collected_fee',
      title: 'Total Fee Collected',
      value: formatINR(totalFeeCollected),
      subtext: `${collectionPercentage}% of total expected fee`,
      icon: IndianRupee,
    },
    {
      id: 'pending_fee',
      title: 'Total Pending Fees',
      value: formatINR(totalPendingFees),
      subtext: 'Outstanding balance across students',
      icon: Clock,
    },
  ];

  // Payment status is the only thing on this view that earns a hue.
  const statusSegments = [
    {
      id: 'paid',
      label: 'Fully Paid',
      count: fullyPaidStudents,
      icon: CheckCircle,
      tint: 'bg-ok/10 border-ok/25 text-ok',
      text: 'text-ok',
      bar: 'bg-ok/60',
    },
    {
      id: 'partly',
      label: 'Partly Paid',
      count: partlyPaidStudents,
      icon: AlertTriangle,
      tint: 'bg-warn/10 border-warn/25 text-warn',
      text: 'text-warn',
      bar: 'bg-warn/55',
    },
    {
      id: 'unpaid',
      label: 'Unpaid / Overdue',
      count: unpaidStudents,
      icon: XCircle,
      tint: 'bg-danger/10 border-danger/25 text-danger',
      text: 'text-danger',
      bar: 'bg-danger/45',
    },
  ];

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

      {/* Grid of 4 Summary Metric Cards */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 md:gap-5">
        {cards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <motion.div
              key={card.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.06, duration: 0.4 }}
              className="min-w-0 bg-surface border border-line rounded-[22px] p-5 md:p-6 shadow-[0_10px_30px_rgba(0,0,0,0.4)] transition-all duration-300 relative overflow-hidden group card-premium hover:border-line-strong"
            >
              {/* Subtle elevation wash on hover */}
              <div className="absolute inset-0 bg-white/[0.02] opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />

              <div className="flex items-center justify-between gap-3 mb-4 relative">
                <span className="text-[11px] font-semibold text-ink-3 uppercase tracking-[0.1em] leading-tight">
                  {card.title}
                </span>
                <div className="w-10 h-10 shrink-0 rounded-[14px] bg-white/[0.06] border border-line text-ink-2 flex items-center justify-center">
                  <Icon className="w-[18px] h-[18px]" strokeWidth={2.25} />
                </div>
              </div>

              <div className="mb-2.5 relative">
                <span className="block text-[18px] md:text-[21px] xl:text-[23px] font-bold text-ink tracking-tight leading-tight tabular-nums">
                  {card.value}
                </span>
              </div>

              <p className="text-xs leading-snug text-ink-3 relative">{card.subtext}</p>
            </motion.div>
          );
        })}
      </div>

      {/* Collection status - the three former count cards merged into one */}
      <div className="bg-surface border border-line rounded-[22px] p-3 md:p-4 shadow-[0_10px_30px_rgba(0,0,0,0.4)]">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          {statusSegments.map((segment, idx) => {
            const SegIcon = segment.icon;
            const pct = totalStudents > 0 ? Math.round((segment.count / totalStudents) * 100) : 0;
            return (
              <motion.div
                key={segment.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.06, duration: 0.4 }}
                className="min-w-0 rounded-[16px] bg-white/[0.03] border border-line px-4 md:px-5 py-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`w-8 h-8 shrink-0 rounded-xl border flex items-center justify-center ${segment.tint}`}>
                      <SegIcon className="w-4 h-4" strokeWidth={2.25} />
                    </span>
                    <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-ink-2">{segment.label}</span>
                  </div>
                  <span className={`text-[11px] font-semibold tabular-nums shrink-0 ${segment.text}`}>{pct}%</span>
                </div>

                <div className="mt-3 flex items-baseline gap-1.5">
                  <span className="text-[26px] font-bold text-ink tabular-nums leading-none">{segment.count}</span>
                  <span className="text-xs text-ink-3 tabular-nums">of {totalStudents}</span>
                </div>

                <div className="mt-3 h-1.5 rounded-full bg-surface-3 overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${pct}%` }}
                    transition={{ duration: 1, ease: [0.4, 0, 0.2, 1] }}
                    className={`h-full rounded-full ${segment.bar}`}
                  />
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
