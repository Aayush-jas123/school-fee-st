import React, { useMemo } from 'react';
import type { Student, CourseScope } from '../types/feeSystem';
import { filterStudentsByCourse, getScopeLabel } from '../utils/courseScope';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip as RechartsTooltip,
  Legend,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import { PieChart as PieIcon, BarChart3, TrendingUp, Inbox } from 'lucide-react';

interface AnalyticsChartsProps {
  students: Student[];
  /** Active portal scope: a single-program portal never charts the other program's money. */
  courseScope?: CourseScope;
}

type MonthlyPoint = { month: string; JBT: number; BEd: number };

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// 'YYYY-MM' -> "Jul 24"
const formatMonthKey = (key: string) => {
  const [year, month] = key.split('-');
  const label = MONTH_LABELS[Number(month) - 1] ?? month;
  return `${label} '${(year ?? '').slice(2)}`;
};

export const AnalyticsCharts: React.FC<AnalyticsChartsProps> = ({ students, courseScope = 'ALL' }) => {
  const scopeLabel = getScopeLabel(courseScope);
  const scopedStudents = useMemo(() => filterStudentsByCourse(students, courseScope), [students, courseScope]);
  const showJbtBar = courseScope === 'ALL' || courseScope === 'JBT';
  const showBedBar = courseScope === 'ALL' || courseScope === 'B.Ed';

  // Compute Payment Status distribution dynamically from active students
  const paidCount = scopedStudents.filter((s) => s.feeStatus === 'Paid').length;
  const partlyPaidCount = scopedStudents.filter((s) => s.feeStatus === 'Partly Paid').length;
  const unpaidCount = scopedStudents.filter((s) => s.feeStatus === 'Unpaid' || s.feeStatus === 'Overdue').length;

  // Semantic hues only: these three slices literally are the fee states.
  const paymentStatusData = [
    { name: 'Fully Paid', value: paidCount, color: '#34d399' },
    { name: 'Partly Paid', value: partlyPaidCount, color: '#fbbf24' },
    { name: 'Unpaid / Overdue', value: unpaidCount, color: '#f87171' },
  ];

  // Monthly collection trend derived from the students' real payment history
  const { monthlyData, paymentCount, peakMonth } = useMemo(() => {
    const buckets = new Map<string, MonthlyPoint>();
    let count = 0;
    scopedStudents.forEach((student) => {
      if (!Array.isArray(student.paymentHistory)) return;
      student.paymentHistory.forEach((payment) => {
        const key = (payment.date || '').slice(0, 7);
        if (!/^\d{4}-\d{2}$/.test(key)) return;
        const bucket = buckets.get(key) ?? { month: formatMonthKey(key), JBT: 0, BEd: 0 };
        if (student.course === 'JBT') bucket.JBT += payment.amount;
        else bucket.BEd += payment.amount;
        buckets.set(key, bucket);
        count += 1;
      });
    });

    // Recharts sorts on the label, so order by the raw YYYY-MM key first
    const series = Array.from(buckets.keys())
      .sort()
      .map((key) => buckets.get(key)!);

    const peak = series.reduce<{ month: string; amount: number } | null>(
      (best, point) => {
        const total = point.JBT + point.BEd;
        return !best || total > best.amount ? { month: point.month, amount: total } : best;
      },
      null
    );

    return { monthlyData: series, paymentCount: count, peakMonth: peak };
  }, [scopedStudents]);

  const rangeLabel =
    monthlyData.length > 0 ? `${monthlyData[0].month} – ${monthlyData[monthlyData.length - 1].month}` : 'No collections yet';

  const formatINR = (val: number) => {
    return `₹${(val / 1000).toFixed(0)}k`;
  };

  const formatLakhs = (val: number) => `₹${(val / 100000).toFixed(2)} Lakhs`;

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-surface border border-line p-3 rounded-2xl shadow-[0_16px_40px_rgba(0,0,0,0.6)] text-xs text-ink">
          <p className="font-bold text-ink mb-1">{label || payload[0].name}</p>
          {payload.map((entry: any, index: number) => (
            <p key={`item-${index}`} className="flex items-center gap-2" style={{ color: entry.color }}>
              <span>{entry.name || 'Count'}:</span>
              <span className="font-bold">
                {typeof entry.value === 'number' && entry.value > 1000
                  ? new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(entry.value)
                  : entry.value}
              </span>
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Payment Status Distribution Chart (Donut Chart) */}
      <div className="lg:col-span-5 bg-surface border border-line rounded-[22px] p-5 md:p-6 shadow-[0_10px_30px_rgba(0,0,0,0.4)] flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-base font-bold text-ink flex items-center gap-2">
              <PieIcon className="w-4 h-4 text-ink-2" strokeWidth={2.25} />
              Student Payment Status Ratio
            </h3>
            <span className="px-2.5 py-1 rounded-full bg-white/[0.06] border border-line text-[10px] font-semibold text-ink-3">
              {scopeLabel} · Live
            </span>
          </div>
          <p className="text-xs text-ink-3 mb-4">
            Proportion of Fully Paid, Partly Paid, and Unpaid student records.
          </p>

          <div className="h-64 w-full relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={paymentStatusData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={85}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {paymentStatusData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} stroke="#141416" strokeWidth={2} />
                  ))}
                </Pie>
                <RechartsTooltip content={<CustomTooltip />} />
                <Legend
                  verticalAlign="bottom"
                  height={36}
                  formatter={(value) => <span className="text-xs font-semibold text-ink-2">{value}</span>}
                />
              </PieChart>
            </ResponsiveContainer>

            {/* Inner Ring Text */}
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none pb-8">
              <span className="text-2xl font-extrabold text-ink">{scopedStudents.length}</span>
              <span className="text-[10px] font-semibold text-ink-3 uppercase">Students</span>
            </div>
          </div>
        </div>

        {/* Legend Summary Pills */}
        <div className="grid grid-cols-3 gap-2 pt-4 border-t border-line text-center text-xs">
          <div className="p-3 rounded-2xl bg-surface-2 border border-line text-ink-2">
            <span className="block font-bold text-sm">{paidCount}</span>
            <span className="text-[10px] uppercase tracking-wider text-ok">Paid</span>
          </div>
          <div className="p-3 rounded-2xl bg-surface-2 border border-line text-ink-2">
            <span className="block font-bold text-sm">{partlyPaidCount}</span>
            <span className="text-[10px] uppercase tracking-wider text-warn">Partly Paid</span>
          </div>
          <div className="p-3 rounded-2xl bg-surface-2 border border-line text-ink-2">
            <span className="block font-bold text-sm">{unpaidCount}</span>
            <span className="text-[10px] uppercase tracking-wider text-danger">Unpaid</span>
          </div>
        </div>
      </div>

      {/* Monthly Collection Trend Chart */}
      <div className="lg:col-span-7 bg-surface border border-line rounded-[22px] p-5 md:p-6 shadow-[0_10px_30px_rgba(0,0,0,0.4)] flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-base font-bold text-ink flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-ink-2" strokeWidth={2.25} />
              Monthly Fee Collection Trend (₹)
            </h3>
            <span className="px-2.5 py-1 rounded-full bg-white/[0.06] border border-line text-[10px] font-semibold text-ink-3">
              {rangeLabel}
            </span>
          </div>
          <p className="text-xs text-ink-3 mb-4">
            {courseScope === 'ALL'
              ? 'Comparison of monthly fee collections across JBT and B.Ed programs.'
              : `Monthly fee collections recorded in the ${scopeLabel}.`}
          </p>

          <div className="h-64 w-full">
            {paymentCount === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-6 space-y-2">
                <Inbox className="w-8 h-8 text-ink" />
                <p className="text-sm font-bold text-ink-2">No payments recorded yet</p>
                <p className="text-xs text-ink-3">
                  The monthly trend builds itself as soon as {scopeLabel} fee entries are logged in the portal.
                </p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                  <XAxis dataKey="month" stroke="#55555b" tick={{ fill: '#a1a1aa', fontSize: 11 }} tickLine={false} axisLine={false} />
                  <YAxis stroke="#55555b" tick={{ fill: '#a1a1aa', fontSize: 11 }} tickFormatter={formatINR} tickLine={false} axisLine={false} />
                  <RechartsTooltip content={<CustomTooltip />} />
                  <Legend
                    verticalAlign="top"
                    align="right"
                    height={30}
                    formatter={(value) => <span className="text-xs font-semibold text-ink-2">{value}</span>}
                  />
                  {showJbtBar && <Bar dataKey="JBT" fill="#fafafa" radius={[8, 8, 0, 0]} name="JBT Program" />}
                  {showBedBar && <Bar dataKey="BEd" fill="#6b6b73" radius={[8, 8, 0, 0]} name="B.Ed Program" />}
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Footer Insight */}
        <div className="flex items-center justify-between pt-3 border-t border-line text-xs text-ink-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-ink-2" />
            <span>
              Peak Collection Month:{' '}
              <strong className="text-ink">
                {peakMonth ? `${peakMonth.month} (${formatLakhs(peakMonth.amount)})` : '—'}
              </strong>
            </span>
          </div>
          <span className="text-[11px] text-ink-2 font-medium">
            {paymentCount} payments · {scopeLabel}
          </span>
        </div>
      </div>
    </div>
  );
};
