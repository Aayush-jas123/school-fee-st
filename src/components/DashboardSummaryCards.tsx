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
      accent: 'violet',
    },
    {
      id: 'expected_fee',
      title: 'Total Fee Expected',
      value: formatINR(totalFeeExpected),
      subtext: 'Annual gross curriculum fees',
      icon: Wallet,
      accent: 'blue',
    },
    {
      id: 'collected_fee',
      title: 'Total Fee Collected',
      value: formatINR(totalFeeCollected),
      subtext: `${collectionPercentage}% of total expected fee`,
      icon: IndianRupee,
      accent: 'emerald',
    },
    {
      id: 'pending_fee',
      title: 'Total Pending Fees',
      value: formatINR(totalPendingFees),
      subtext: 'Outstanding balance across students',
      icon: Clock,
      accent: 'rose',
    },
    {
      id: 'fully_paid',
      title: 'Fully Paid Students',
      value: fullyPaidStudents.toString(),
      subtext: `${totalStudents > 0 ? Math.round((fullyPaidStudents / totalStudents) * 100) : 0}% clearance rate`,
      icon: CheckCircle,
      accent: 'emerald',
      statusTag: 'Paid Status',
    },
    {
      id: 'partly_paid',
      title: 'Partly Paid Students',
      value: partlyPaidStudents.toString(),
      subtext: 'Active installment plans',
      icon: AlertTriangle,
      accent: 'amber',
      statusTag: 'Partly Paid',
    },
    {
      id: 'unpaid',
      title: 'Unpaid / Overdue',
      value: unpaidStudents.toString(),
      subtext: 'Requires fee reminder alert',
      icon: XCircle,
      accent: 'rose',
      statusTag: 'Unpaid Dues',
    },
  ];

  const accentStyles: Record<string, { iconBg: string; border: string; tagBg: string; tagText: string; tagBorder: string }> = {
    violet: { iconBg: 'bg-rose-800', border: 'hover:border-stone-300', tagBg: 'bg-rose-800/10', tagText: 'text-rose-800', tagBorder: 'border-rose-800/20' },
    blue: { iconBg: 'bg-teal-700', border: 'hover:border-stone-300', tagBg: 'bg-teal-700/10', tagText: 'text-teal-700', tagBorder: 'border-teal-700/20' },
    emerald: { iconBg: 'bg-amber-700', border: 'hover:border-stone-300', tagBg: 'bg-amber-700/10', tagText: 'text-amber-700', tagBorder: 'border-amber-700/20' },
    rose: { iconBg: 'bg-rose-800', border: 'hover:border-stone-300', tagBg: 'bg-rose-800/10', tagText: 'text-rose-800', tagBorder: 'border-rose-800/20' },
    amber: { iconBg: 'bg-amber-700', border: 'hover:border-stone-300', tagBg: 'bg-amber-700/10', tagText: 'text-amber-700', tagBorder: 'border-amber-700/20' },
  };

  return (
    <div className="space-y-4">
      {/* Top Banner stats summary */}
      {showProgressBanner && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white border border-stone-200 rounded-2xl p-4 md:px-6 shadow-lg backdrop-blur-sm"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-800/10 text-rose-800 flex items-center justify-center font-bold border border-rose-800/20">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-stone-900">Overall Fee Collection Progress</h3>
                <span className="px-2 py-0.5 rounded-md bg-rose-800/10 border border-rose-800/20 text-[10px] font-bold uppercase tracking-wider text-rose-800">
                  {scopeLabel}
                </span>
              </div>
              <p className="text-xs text-stone-500">Real-time breakdown of {scopeLabel} records for the current active filters</p>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs">
            <div className="text-right">
              <span className="text-stone-500 block text-[11px]">Collection Target</span>
              <span className="text-stone-700 font-extrabold text-sm">{collectionPercentage}% Achieved</span>
            </div>
            <div className="w-32 bg-stone-100 h-2.5 rounded-full overflow-hidden border border-stone-200">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${collectionPercentage}%` }}
                transition={{ duration: 1.2, ease: [0.4, 0, 0.2, 1] }}
                className="bg-rose-800 h-full rounded-full"
              />
            </div>
          </div>
        </motion.div>
      )}

      {/* Grid of 7 Summary Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((card, idx) => {
          const Icon = card.icon;
          const style = accentStyles[card.accent];
          return (
            <motion.div
              key={card.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.06, duration: 0.4 }}
              className={`bg-white border border-stone-200 rounded-2xl p-4 md:p-5 shadow-lg transition-all duration-300 relative overflow-hidden group card-premium ${style.border}`}
            >
              {/* Subtle gradient on hover */}
              <div className="absolute inset-0 bg-stone-50 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />

              <div className="flex items-center justify-between mb-3 relative">
                <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider">
                  {card.title}
                </span>
                <div className={`w-9 h-9 rounded-xl ${style.iconBg} text-white flex items-center justify-center shadow-md`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>

              <div className="mb-2 relative">
                <span className="text-2xl md:text-3xl font-extrabold text-stone-900 tracking-tight">
                  {card.value}
                </span>
              </div>

              <div className="flex items-center justify-between text-[11px] text-stone-500 relative">
                <span>{card.subtext}</span>
                {card.statusTag && (
                  <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${style.tagBg} ${style.tagText} ${style.tagBorder}`}>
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
