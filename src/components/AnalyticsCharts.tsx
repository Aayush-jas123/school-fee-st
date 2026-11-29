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

  const paymentStatusData = [
    { name: 'Fully Paid', value: paidCount, color: '#10b981' },
    { name: 'Partly Paid', value: partlyPaidCount, color: '#f59e0b' },
    { name: 'Unpaid / Overdue', value: unpaidCount, color: '#ef4444' },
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
        <div className="bg-white border border-stone-200 p-3 rounded-xl shadow-lg text-xs text-stone-800">
          <p className="font-bold text-stone-900 mb-1">{label || payload[0].name}</p>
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
      <div className="lg:col-span-5 bg-white border border-stone-200 rounded-2xl p-5 shadow-lg flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
              <PieIcon className="w-4 h-4 text-stone-700" />
              Student Payment Status Ratio
            </h3>
            <span className="px-2.5 py-1 rounded-md bg-stone-100 border border-stone-200 text-[10px] font-semibold text-stone-700">
              {scopeLabel} · Live
            </span>
          </div>
          <p className="text-xs text-stone-500 mb-4">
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
                    <Cell key={`cell-${index}`} fill={entry.color} stroke="#0f172a" strokeWidth={2} />
                  ))}
                </Pie>
                <RechartsTooltip content={<CustomTooltip />} />
                <Legend
                  verticalAlign="bottom"
                  height={36}
                  formatter={(value) => <span className="text-xs font-semibold text-stone-700">{value}</span>}
                />
              </PieChart>
            </ResponsiveContainer>

            {/* Inner Ring Text */}
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none pb-8">
              <span className="text-2xl font-extrabold text-stone-900">{scopedStudents.length}</span>
              <span className="text-[10px] font-semibold text-stone-500 uppercase">Students</span>
            </div>
          </div>
        </div>

        {/* Legend Summary Pills */}
        <div className="grid grid-cols-3 gap-2 pt-3 border-t border-stone-200 text-center text-xs">
          <div className="p-2 rounded-xl bg-stone-100 border border-stone-200 text-stone-700">
            <span className="block font-bold text-sm">{paidCount}</span>
            <span className="text-[10px]">Paid</span>
          </div>
          <div className="p-2 rounded-xl bg-stone-100 border border-stone-200 text-stone-700">
            <span className="block font-bold text-sm">{partlyPaidCount}</span>
            <span className="text-[10px]">Partly Paid</span>
          </div>
          <div className="p-2 rounded-xl bg-stone-100 border border-stone-200 text-stone-700">
            <span className="block font-bold text-sm">{unpaidCount}</span>
            <span className="text-[10px]">Unpaid</span>
          </div>
        </div>
      </div>

      {/* Monthly Collection Trend Chart */}
      <div className="lg:col-span-7 bg-white border border-stone-200 rounded-2xl p-5 shadow-lg flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-stone-700" />
              Monthly Fee Collection Trend (₹)
            </h3>
            <span className="px-2.5 py-1 rounded-md bg-stone-100 border border-stone-200 text-[10px] font-semibold text-stone-700">
              {rangeLabel}
            </span>
          </div>
          <p className="text-xs text-stone-500 mb-4">
            {courseScope === 'ALL'
              ? 'Comparison of monthly fee collections across JBT and B.Ed programs.'
              : `Monthly fee collections recorded in the ${scopeLabel}.`}
          </p>

          <div className="h-64 w-full">
            {paymentCount === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-6 space-y-2">
                <Inbox className="w-8 h-8 text-stone-300" />
                <p className="text-sm font-bold text-stone-700">No payments recorded yet</p>
                <p className="text-xs text-stone-500">
                  The monthly trend builds itself as soon as {scopeLabel} fee entries are logged in the portal.
                </p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.5} />
                  <XAxis dataKey="month" stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickFormatter={formatINR} tickLine={false} />
                  <RechartsTooltip content={<CustomTooltip />} />
                  <Legend
                    verticalAlign="top"
                    align="right"
                    height={30}
                    formatter={(value) => <span className="text-xs font-semibold text-stone-700">{value}</span>}
                  />
                  {showJbtBar && <Bar dataKey="JBT" fill="#10b981" radius={[4, 4, 0, 0]} name="JBT Program" />}
                  {showBedBar && <Bar dataKey="BEd" fill="#6366f1" radius={[4, 4, 0, 0]} name="B.Ed Program" />}
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Footer Insight */}
        <div className="flex items-center justify-between pt-3 border-t border-stone-200 text-xs text-stone-500">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-stone-700" />
            <span>
              Peak Collection Month:{' '}
              <strong className="text-stone-800">
                {peakMonth ? `${peakMonth.month} (${formatLakhs(peakMonth.amount)})` : '—'}
              </strong>
            </span>
          </div>
          <span className="text-[11px] text-stone-600 font-medium">
            {paymentCount} payments · {scopeLabel}
          </span>
        </div>
      </div>
    </div>
  );
};
