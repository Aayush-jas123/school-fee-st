import React, { useState, useMemo } from 'react';
import type { Student, PaymentRecord, PaymentMode, CourseScope } from '../types/feeSystem';
import {
  Calendar,
  Printer,
  FileSpreadsheet,
  CheckCircle2,
  DollarSign,
  QrCode,
  Building,
  Search,
} from 'lucide-react';
import { formatCurrencyINR } from '../utils/exportUtils';
import { getScopeLabel } from '../utils/courseScope';

interface DailyCollectionReportProps {
  students: Student[];
  onViewReceipt: (student: Student, payment: PaymentRecord) => void;
  staffName: string;
  /** Active portal scope: the incoming list is already limited to this program. */
  courseScope?: CourseScope;
}

export const DailyCollectionReport: React.FC<DailyCollectionReportProps> = ({
  students,
  onViewReceipt,
  staffName,
  courseScope = 'ALL',
}) => {
  const scopeLabel = getScopeLabel(courseScope);
  const todayStr = new Date().toISOString().split('T')[0];
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [dateFilterMode, setDateFilterMode] = useState<'today' | 'custom' | 'all'>('today');
  const [selectedModeFilter, setSelectedModeFilter] = useState<PaymentMode | 'ALL'>('ALL');
  const [searchTerm, setSearchTerm] = useState<string>('');

  // Extract all payment transactions across all students
  const allTransactions = useMemo(() => {
    const records: { student: Student; payment: PaymentRecord }[] = [];
    students.forEach((st) => {
      if (Array.isArray(st.paymentHistory)) {
        st.paymentHistory.forEach((pm) => {
          records.push({ student: st, payment: pm });
        });
      }
    });
    // Sort descending by date
    return records.sort((a, b) => new Date(b.payment.date).getTime() - new Date(a.payment.date).getTime());
  }, [students]);

  // Filter transactions based on date and payment mode
  const filteredTransactions = useMemo(() => {
    return allTransactions.filter(({ student, payment }) => {
      // Date filter
      if (dateFilterMode === 'today' && payment.date !== selectedDate) {
        return false;
      }
      if (dateFilterMode === 'custom' && payment.date !== selectedDate) {
        return false;
      }
      // Mode filter
      if (selectedModeFilter !== 'ALL' && payment.mode !== selectedModeFilter) {
        return false;
      }
      // Search term match
      if (searchTerm && searchTerm.trim() !== '') {
        const q = searchTerm.toLowerCase().trim();
        const matchesName = student.name.toLowerCase().includes(q);
        const matchesReg = student.registrationNo.toLowerCase().includes(q);
        const matchesRef = payment.transactionRef.toLowerCase().includes(q);
        const matchesReceipt = payment.id.toLowerCase().includes(q);
        return matchesName || matchesReg || matchesRef || matchesReceipt;
      }
      return true;
    });
  }, [allTransactions, dateFilterMode, selectedDate, selectedModeFilter, searchTerm]);

  // Calculate Mode Breakdown Metrics
  const totalCollected = filteredTransactions.reduce((sum, item) => sum + item.payment.amount, 0);
  const cashCollected = filteredTransactions.filter((i) => i.payment.mode === 'Cash').reduce((sum, item) => sum + item.payment.amount, 0);
  const upiCollected = filteredTransactions.filter((i) => i.payment.mode === 'UPI').reduce((sum, item) => sum + item.payment.amount, 0);
  const neftCollected = filteredTransactions.filter((i) => i.payment.mode === 'NEFT' || i.payment.mode === 'Demand Draft' || i.payment.mode === 'Cheque').reduce((sum, item) => sum + item.payment.amount, 0);

  const handlePrintDailyReport = () => {
    window.print();
  };

  const handleExportCSV = () => {
    const headers = ['Receipt No', 'Date', 'Student Name', 'Registration No', 'Course', 'Semester', 'Target Window', 'Mode', 'Transaction Ref', 'Amount (INR)', 'Remark', 'Staff'];
    const rows = filteredTransactions.map(({ student, payment }) => [
      payment.id,
      payment.date,
      `"${student.name.replace(/"/g, '""')}"`,
      student.registrationNo,
      student.course,
      student.currentSemester || student.semester,
      payment.targetSemester || '',
      payment.mode,
      payment.transactionRef,
      payment.amount,
      `"${(payment.remark || '').replace(/"/g, '""')}"`,
      `"${(payment.staffName || staffName).replace(/"/g, '""')}"`,
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Daily_Collection_Report_${selectedDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* Top Title Banner & Filter Controls */}
      <div className="bg-surface border border-line rounded-[26px] p-6 md:p-7 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-[14px] bg-accent text-accent-fg flex items-center justify-center font-bold shadow-[0_2px_12px_rgba(0,0,0,0.5)]">
              <Calendar className="w-5 h-5" strokeWidth={2.25} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-ink-3 bg-surface-2 px-2 py-0.5 rounded-full border border-line">
                  College Accountant Portal
                </span>
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-ink-3 bg-white/[0.06] px-2 py-0.5 rounded-full border border-line">
                  {scopeLabel}
                </span>
                <span className="text-xs text-ink-3 font-mono">Date: {selectedDate}</span>
              </div>
              <h2 className="text-xl md:text-2xl font-extrabold text-ink tracking-tight">
                {scopeLabel} — Daily Collection Report
              </h2>
              <p className="text-xs text-ink-3">
                Every transaction below belongs to the {scopeLabel} scope of the active portal.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={handleExportCSV}
              className="px-3.5 py-2.5 rounded-2xl bg-surface-2 hover:bg-surface-3 text-ink font-bold text-xs flex items-center gap-1.5 border border-line transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-ink-2" strokeWidth={2.25} /> Export CSV
            </button>
            <button
              onClick={handlePrintDailyReport}
              className="px-4 py-2.5 rounded-2xl bg-accent hover:bg-white text-accent-fg font-bold text-xs flex items-center gap-2 shadow-[0_6px_20px_rgba(0,0,0,0.5)] cursor-pointer transition-colors"
            >
              <Printer className="w-4 h-4" strokeWidth={2.25} /> Print Daily Statement
            </button>
          </div>
        </div>

        {/* Date & Mode Filters Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-5 border-t border-line text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5 bg-surface-2 p-1.5 rounded-2xl border border-line font-medium">
              <button
                onClick={() => { setDateFilterMode('today'); setSelectedDate(todayStr); }}
                className={`px-3 py-1.5 rounded-xl transition-all font-bold ${
                  dateFilterMode === 'today' ? 'bg-accent text-accent-fg shadow-[0_4px_14px_rgba(0,0,0,0.45)]' : 'text-ink-3 hover:text-ink'
                }`}
              >
                Today ({todayStr})
              </button>
              <button
                onClick={() => setDateFilterMode('all')}
                className={`px-3 py-1.5 rounded-xl transition-all font-bold ${
                  dateFilterMode === 'all' ? 'bg-accent text-accent-fg shadow-[0_4px_14px_rgba(0,0,0,0.45)]' : 'text-ink-3 hover:text-ink'
                }`}
              >
                All Records
              </button>
              <button
                onClick={() => setDateFilterMode('custom')}
                className={`px-3 py-1.5 rounded-xl transition-all font-bold ${
                  dateFilterMode === 'custom' ? 'bg-accent text-accent-fg shadow-[0_4px_14px_rgba(0,0,0,0.45)]' : 'text-ink-3 hover:text-ink'
                }`}
              >
                Select Specific Date
              </button>
            </div>

            {dateFilterMode === 'custom' && (
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="bg-surface-2 border border-line rounded-2xl px-3.5 py-2 text-ink font-mono font-bold tabular-nums focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07]"
              />
            )}

            {/* Mode Filter */}
            <div className="flex items-center gap-1 bg-surface-2 p-1.5 rounded-2xl border border-line font-medium">
              <span className="text-ink-3 px-1 font-semibold">Mode:</span>
              {(['ALL', 'Cash', 'UPI', 'NEFT', 'Cheque', 'Demand Draft'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setSelectedModeFilter(m)}
                  className={`px-2.5 py-1 rounded-xl text-[11px] font-bold transition-all ${
                    selectedModeFilter === m ? 'bg-accent text-accent-fg shadow-[0_4px_14px_rgba(0,0,0,0.45)]' : 'text-ink-3 hover:text-ink'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {/* Search Bar */}
          <div className="relative w-64">
            <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={2.25} />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search Student, Reg No, Receipt No..."
              className="w-full pl-10 pr-3.5 py-2.5 bg-surface-2 border border-line rounded-2xl text-ink font-medium text-xs focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07]"
            />
          </div>
        </div>
      </div>

      {/* Mode Metric Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-5">
        <div className="bg-surface border border-line rounded-[26px] p-5 md:p-6 shadow-[0_14px_40px_rgba(0,0,0,0.45)] relative overflow-hidden">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-ink-3 font-semibold uppercase tracking-wider">Total Collection</span>
            <div className="w-8 h-8 rounded-xl bg-white/[0.06] border border-line text-ink-2 flex items-center justify-center">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <span className="text-2xl font-extrabold text-ink tabular-nums">{formatCurrencyINR(totalCollected)}</span>
          <p className="text-[11px] text-ink-3 mt-1">{filteredTransactions.length} payment records logged</p>
        </div>

        <div className="bg-surface border border-line rounded-[26px] p-5 md:p-6 shadow-[0_14px_40px_rgba(0,0,0,0.45)] relative overflow-hidden">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-ink-3 font-semibold uppercase tracking-wider">Cash Collections</span>
            <div className="w-8 h-8 rounded-xl bg-white/[0.06] border border-line text-ink-2 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <span className="text-2xl font-extrabold text-ink-2 tabular-nums">{formatCurrencyINR(cashCollected)}</span>
          <p className="text-[11px] text-ink-3 mt-1">Physical cashier desk cash</p>
        </div>

        <div className="bg-surface border border-line rounded-[26px] p-5 md:p-6 shadow-[0_14px_40px_rgba(0,0,0,0.45)] relative overflow-hidden">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-ink-3 font-semibold uppercase tracking-wider">UPI / Online QR</span>
            <div className="w-8 h-8 rounded-xl bg-white/[0.06] border border-line text-ink-2 flex items-center justify-center">
              <QrCode className="w-4 h-4" />
            </div>
          </div>
          <span className="text-2xl font-extrabold text-ink-2 tabular-nums">{formatCurrencyINR(upiCollected)}</span>
          <p className="text-[11px] text-ink-3 mt-1">GPay, PhonePe, Paytm QR</p>
        </div>

        <div className="bg-surface border border-line rounded-[26px] p-5 md:p-6 shadow-[0_14px_40px_rgba(0,0,0,0.45)] relative overflow-hidden">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-ink-3 font-semibold uppercase tracking-wider">Bank / Cheque / DD</span>
            <div className="w-8 h-8 rounded-xl bg-white/[0.06] border border-line text-ink-2 flex items-center justify-center">
              <Building className="w-4 h-4" />
            </div>
          </div>
          <span className="text-2xl font-extrabold text-ink-2 tabular-nums">{formatCurrencyINR(neftCollected)}</span>
          <p className="text-[11px] text-ink-3 mt-1">NEFT, Cheques & Demand Drafts</p>
        </div>
      </div>

      {/* Collective Daily Transaction Table */}
      <div className="bg-surface border border-line rounded-[22px] shadow-[0_14px_40px_rgba(0,0,0,0.45)] overflow-hidden">
        <div className="p-5 md:p-6 border-b border-line flex items-center justify-between gap-4">
          <h3 className="font-bold text-ink text-base flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-ink-2" />
            Transaction Register ({filteredTransactions.length} Entries)
          </h3>
          <span className="text-xs text-ink-3 font-mono">Accountant: {staffName}</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left text-ink-2">
            <thead className="bg-surface-2 text-ink-3 text-[10px] font-bold uppercase tracking-[0.08em] border-b border-line">
              <tr>
                <th className="py-3.5 px-4">Receipt No & Date</th>
                <th className="py-3.5 px-4">Student Name & Reg No</th>
                <th className="py-3.5 px-4">Course & Sem</th>
                <th className="py-3.5 px-4">Target Window</th>
                <th className="py-3.5 px-4 text-center">Payment Mode</th>
                <th className="py-3.5 px-4">Transaction Ref</th>
                <th className="py-3.5 px-4 text-right">Amount Paid (₹)</th>
                <th className="py-3.5 px-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line font-medium">
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-14 text-center text-ink-2">
                    <div className="max-w-xs mx-auto space-y-2">
                      <div className="w-12 h-12 rounded-2xl bg-white/[0.06] border border-line flex items-center justify-center mx-auto mb-3">
                        <Calendar className="w-5 h-5 text-muted" strokeWidth={2.25} />
                      </div>
                      <p className="font-bold text-ink">No {scopeLabel} payment transactions logged for {selectedDate}</p>
                      <p className="text-[11px] text-muted">Select another date or switch to "All Records" view.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredTransactions.map(({ student, payment }) => (
                  <tr key={`${student.id}-${payment.id}`} className="hover:bg-white/[0.03] transition-colors">
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="font-mono font-bold text-ink-2 block">{payment.id}</span>
                      <span className="text-[10px] text-ink-3 font-mono">{payment.date}</span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="font-bold text-ink block">{student.name}</span>
                      <span className="text-[10px] text-ink-3 font-mono">{student.registrationNo}</span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-surface-2 text-ink-2 border border-line mr-1">
                        {student.course}
                      </span>
                      <span className="text-ink-3 text-[11px]">{student.stream || 'Arts'}</span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-surface-2 text-ink-2 border border-line">
                        {payment.targetSemester || student.currentSemester || (student.course === 'JBT' ? 'Session 1' : 'Sem 1')}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-surface-2 text-ink-2 border border-line">
                        {payment.mode}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[11px] text-ink-2 whitespace-nowrap">
                      {payment.transactionRef}
                    </td>
                    <td className="py-3.5 px-4 text-right font-extrabold text-ink text-sm tabular-nums whitespace-nowrap">
                      {formatCurrencyINR(payment.amount)}
                    </td>
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <button
                        onClick={() => onViewReceipt(student, payment)}
                        className="px-3 py-1.5 rounded-xl bg-surface-2 hover:bg-surface-3 border border-line text-ink font-semibold text-[11px] flex items-center gap-1.5 mx-auto cursor-pointer transition-colors"
                      >
                        <Printer className="w-3 h-3" strokeWidth={2.25} /> Receipt
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {filteredTransactions.length > 0 && (
              <tfoot className="bg-surface-2 text-ink font-extrabold border-t border-line">
                <tr>
                  <td colSpan={6} className="py-3.5 px-4 text-right text-xs uppercase tracking-wider text-ink-2">
                    Total Daily Collection ({selectedDate}):
                  </td>
                  <td className="py-3.5 px-4 text-right text-ink text-sm tabular-nums">
                    {formatCurrencyINR(totalCollected)}
                  </td>
                  <td></td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
};
