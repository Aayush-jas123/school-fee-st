import React, { useMemo, useState } from 'react';
import type { Student, PaymentRecord, CourseScope } from '../types/feeSystem';
import { filterStudentsByCourse, getScopeLabel } from '../utils/courseScope';
import {
  Receipt,
  Search,
  DollarSign,
  Printer,
  Eye,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  CreditCard,
  Calendar,
  FileText,
  X,
} from 'lucide-react';

interface ReceiptCenterPanelProps {
  students: Student[];
  receiptSearch: string;
  setReceiptSearch: (v: string) => void;
  receiptFilter: 'ALL' | 'Paid' | 'Partly Paid' | 'Unpaid';
  setReceiptFilter: (v: 'ALL' | 'Paid' | 'Partly Paid' | 'Unpaid') => void;
  onCollectFee: (student: Student) => void;
  onGenerateReceipt: (student: Student) => void;
  onViewReceipt: (student: Student, payment: PaymentRecord) => void;
  isReadOnly: boolean;
  /** Active portal scope: receipts are listed for this program only. */
  courseScope?: CourseScope;
}

export const ReceiptCenterPanel: React.FC<ReceiptCenterPanelProps> = ({
  students,
  receiptSearch,
  setReceiptSearch,
  receiptFilter,
  setReceiptFilter,
  onCollectFee,
  onGenerateReceipt,
  onViewReceipt,
  isReadOnly,
  courseScope = 'ALL',
}) => {
  const scopeLabel = getScopeLabel(courseScope);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filteredStudents = useMemo(() => {
    return filterStudentsByCourse(students, courseScope).filter((s) => {
      if (receiptFilter !== 'ALL' && s.feeStatus !== receiptFilter) return false;
      if (receiptSearch.trim()) {
        const q = receiptSearch.trim().toLowerCase();
        return (
          s.name.toLowerCase().includes(q) ||
          s.registrationNo.toLowerCase().includes(q) ||
          s.rollNo.toLowerCase().includes(q) ||
          s.course.toLowerCase().includes(q) ||
          (s.fatherName || '').toLowerCase().includes(q) ||
          (s.currentSemester || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [students, courseScope, receiptFilter, receiptSearch]);

  const totalCollected = filteredStudents.reduce((sum, s) => sum + s.paidTillNow, 0);
  const totalPending = filteredStudents.reduce((sum, s) => sum + s.remainingFees, 0);
  const totalPayments = filteredStudents.reduce((sum, s) => sum + s.paymentHistory.length, 0);

  const formatINR = (val: number) =>
    new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(val);

  // Fee status keeps hue, and it has to read the same here as in the student table.
  const getStatusIcon = (status: string) => {
    if (status === 'Paid') return <CheckCircle2 className="w-3.5 h-3.5 text-ok" />;
    if (status === 'Partly Paid') return <AlertTriangle className="w-3.5 h-3.5 text-warn" />;
    return <XCircle className="w-3.5 h-3.5 text-danger" />;
  };

  const getStatusBadge = (status: string) => {
    const base = 'px-2 py-0.5 rounded-full text-[10px] font-bold border';
    if (status === 'Paid') return `${base} bg-ok/10 text-ok border-ok/25`;
    if (status === 'Partly Paid') return `${base} bg-warn/10 text-warn border-warn/25`;
    return `${base} bg-danger/10 text-danger border-danger/25`;
  };

  return (
    <div className="bg-surface border border-line rounded-[22px] shadow-[0_14px_40px_rgba(0,0,0,0.45)] overflow-hidden backdrop-blur-sm">
      {/* Header */}
      <div className="p-5 md:p-6 border-b border-line bg-surface-2">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[14px] bg-accent text-accent-fg flex items-center justify-center font-bold shadow-[0_2px_12px_rgba(0,0,0,0.5)]">
              <Receipt className="w-5 h-5" strokeWidth={2.25} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-lg font-extrabold text-ink">Fee Collection & Receipt Center</h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-white/[0.06] text-ink-3 border border-line">
                  {scopeLabel}
                </span>
              </div>
              <p className="text-xs text-ink-3">
                Collect fees, generate receipts, and view payment history for {scopeLabel} students
              </p>
            </div>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 mt-5">
          <div className="bg-surface p-3.5 rounded-2xl border border-line">
            <span className="text-[10px] text-ink-3 block uppercase font-semibold">Students</span>
            <span className="text-lg font-extrabold text-ink block tabular-nums">{filteredStudents.length}</span>
          </div>
          <div className="bg-surface p-3.5 rounded-2xl border border-line">
            <span className="text-[10px] text-ink-3 block uppercase font-semibold">Total Collected</span>
            <span className="text-lg font-extrabold text-ink block tabular-nums">{formatINR(totalCollected)}</span>
          </div>
          <div className="bg-surface p-3.5 rounded-2xl border border-line">
            <span className="text-[10px] text-ink-3 block uppercase font-semibold">Total Pending</span>
            <span className="text-lg font-extrabold text-ink-2 block tabular-nums">{formatINR(totalPending)}</span>
          </div>
          <div className="bg-surface p-3.5 rounded-2xl border border-line">
            <span className="text-[10px] text-ink-3 block uppercase font-semibold">Transactions</span>
            <span className="text-lg font-extrabold text-ink block tabular-nums">{totalPayments}</span>
          </div>
        </div>

        {/* Search & Filter Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mt-5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={2.25} />
            <input
              type="text"
              value={receiptSearch}
              onChange={(e) => setReceiptSearch(e.target.value)}
              placeholder="Search student name, reg no, roll no..."
              className="w-full pl-10 pr-9 py-2.5 bg-surface border border-line rounded-2xl text-xs text-ink placeholder-muted focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all font-medium"
            />
            {receiptSearch && (
              <button
                onClick={() => setReceiptSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-3 hover:text-ink p-0.5 rounded-full"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="flex items-center gap-1 bg-surface-2 p-1.5 rounded-2xl border border-line text-xs">
            {(['ALL', 'Paid', 'Partly Paid', 'Unpaid'] as const).map((st) => (
              <button
                key={st}
                onClick={() => setReceiptFilter(st)}
                className={`px-3 py-1.5 rounded-xl font-semibold transition-all cursor-pointer ${
                  receiptFilter === st
                    ? 'bg-accent text-accent-fg shadow-[0_4px_14px_rgba(0,0,0,0.45)]'
                    : 'text-ink-3 hover:text-ink hover:bg-surface-3'
                }`}
              >
                {st === 'ALL' ? 'All' : st}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Student List */}
      <div className="divide-y divide-line max-h-[65vh] overflow-y-auto">
        {filteredStudents.length === 0 ? (
          <div className="py-16 text-center text-ink-3 space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-white/[0.06] border border-line flex items-center justify-center mx-auto">
              <Search className="w-5 h-5 text-muted" strokeWidth={2.25} />
            </div>
            <p className="text-sm font-semibold">No students match your search</p>
            <p className="text-xs text-muted">Try adjusting filters or search terms</p>
          </div>
        ) : (
          filteredStudents.map((student) => {
            const isExpanded = expandedId === student.id;
            const lastPayment = student.paymentHistory[0];
            const semSlots = student.semesterFees || [];

            return (
              <div key={student.id} className="transition-colors">
                {/* Student Row */}
                <div
                  className={`p-4 md:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3 cursor-pointer hover:bg-white/[0.03] transition-colors ${
                    isExpanded ? 'bg-surface-2/60' : ''
                  }`}
                  onClick={() => setExpandedId(isExpanded ? null : student.id)}
                >
                  {/* Left: Student Info */}
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-surface-3 text-ink-2 flex items-center justify-center font-bold text-sm shrink-0 border border-line">
                      {student.name.charAt(0)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-ink text-sm">{student.name}</span>
                        <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-surface-2 text-ink-2 border border-line">
                          {student.course}
                        </span>
                        <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-surface-2 text-ink-2 border border-line">
                          {student.currentSemester || (student.course === 'JBT' ? 'Session 1' : 'Sem 1')}
                        </span>
                        <span className={getStatusBadge(student.feeStatus)}>
                          <span className="flex items-center gap-1">
                            {getStatusIcon(student.feeStatus)}
                            {student.feeStatus}
                          </span>
                        </span>
                      </div>
                      <div className="flex items-center gap-3 mt-0.5 text-[11px] text-ink-3">
                        <span className="font-mono font-bold text-ink-2">{student.registrationNo}</span>
                        <span>Roll: {student.rollNo || 'Pending'}</span>
                        <span>{student.fatherName}</span>
                      </div>
                    </div>
                  </div>

                  {/* Center: Fee Summary */}
                  <div className="flex items-center gap-4 md:gap-6 text-xs shrink-0">
                    <div className="text-center">
                      <span className="text-[10px] text-ink-3 block">Total Fee</span>
                      <span className="font-bold text-ink tabular-nums">{formatINR(student.totalFees)}</span>
                    </div>
                    <div className="text-center">
                      <span className="text-[10px] text-ink-3 block">Paid</span>
                      <span className="font-bold text-ink-2 tabular-nums">{formatINR(student.paidTillNow)}</span>
                    </div>
                    <div className="text-center">
                      <span className="text-[10px] text-ink-3 block">Pending</span>
                      <span className="font-bold text-ink-2 tabular-nums">{formatINR(student.remainingFees)}</span>
                    </div>
                    <div className="text-center">
                      <span className="text-[10px] text-ink-3 block">Payments</span>
                      <span className="font-bold text-ink tabular-nums">{student.paymentHistory.length}</span>
                    </div>
                  </div>

                  {/* Right: Quick Actions */}
                  <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                    {!isReadOnly && (
                      <button
                        onClick={() => onCollectFee(student)}
                        className="px-3.5 py-2 rounded-2xl bg-accent hover:bg-white text-accent-fg font-bold text-[11px] flex items-center gap-1.5 cursor-pointer shadow-[0_4px_14px_rgba(0,0,0,0.45)] transition-all"
                      >
                        <DollarSign className="w-3.5 h-3.5" strokeWidth={2.25} />
                        Collect Fee
                      </button>
                    )}
                    <button
                      onClick={() => onGenerateReceipt(student)}
                      className="px-3.5 py-2 rounded-2xl bg-surface-2 hover:bg-surface-3 border border-line text-ink font-bold text-[11px] flex items-center gap-1.5 cursor-pointer transition-all"
                    >
                      <Printer className="w-3.5 h-3.5" strokeWidth={2.25} />
                      Receipt
                    </button>
                    <button
                      onClick={() => setExpandedId(isExpanded ? null : student.id)}
                      className="p-2 rounded-2xl bg-surface-2 hover:bg-surface-3 text-ink-2 border border-line transition-all cursor-pointer"
                      title="Expand payment details"
                    >
                      <Eye className="w-3.5 h-3.5" strokeWidth={2.25} />
                    </button>
                  </div>
                </div>

                {/* Expanded Detail Panel */}
                {isExpanded && (
                  <div className="px-4 md:px-6 pb-6 bg-surface-2/60 border-t border-line">
                    {/* Semester-wise breakdown */}
                    {semSlots.length > 0 && (
                      <div className="mt-4 mb-4">
                        <h4 className="text-[11px] font-bold text-ink-3 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5" /> Semester-wise Fee Status
                        </h4>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                          {semSlots.map((slot) => (
                            <div
                              key={slot.semester}
                              className={`p-3 rounded-xl border text-xs ${
                                slot.status === 'Paid'
                                  ? 'bg-surface border-ok/25'
                                  : slot.status === 'Partly Paid'
                                  ? 'bg-surface border-warn/25'
                                  : 'bg-surface border-danger/25'
                              }`}
                            >
                              <div className="flex items-center justify-between mb-1">
                                <span className="font-bold text-ink">{slot.semester}</span>
                                <span className={getStatusBadge(slot.status)}>{slot.status}</span>
                              </div>
                              <div className="space-y-0.5 text-[11px]">
                                <div className="flex justify-between">
                                  <span className="text-ink-3">Fee:</span>
                                  <span className="font-bold">{formatINR(slot.totalFee)}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-ink-3">Paid:</span>
                                  <span className="font-bold text-ink-2">{formatINR(slot.paidAmount)}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-ink-3">Due:</span>
                                  <span className="font-bold text-ink-2">{formatINR(slot.remainingAmount)}</span>
                                </div>
                              </div>
                              {/* Progress bar */}
                              <div className="mt-2 w-full bg-surface-3 rounded-full h-1 overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    slot.status === 'Paid' ? 'bg-ok/60' : slot.status === 'Partly Paid' ? 'bg-warn/55' : 'bg-danger/35'
                                  }`}
                                  style={{ width: `${slot.totalFee > 0 ? Math.min(100, (slot.paidAmount / slot.totalFee) * 100) : 0}%` }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Payment History */}
                    {student.paymentHistory.length > 0 ? (
                      <div>
                        <h4 className="text-[11px] font-bold text-ink-3 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                          <CreditCard className="w-3.5 h-3.5" /> Payment History ({student.paymentHistory.length} transactions)
                        </h4>
                        <div className="space-y-2">
                          {[...student.paymentHistory].reverse().map((rec) => (
                            <div
                              key={rec.id}
                              className="bg-surface p-3 rounded-xl border border-line flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <div className="w-7 h-7 rounded-xl bg-ok/10 text-ok flex items-center justify-center shrink-0 border border-ok/25">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="font-mono font-bold text-ink-2">{rec.id}</span>
                                    {rec.targetSemester && (
                                      <span className="px-1.5 py-0.5 rounded-lg bg-surface-2 text-ink-2 font-bold text-[10px] border border-line">
                                        {rec.targetSemester}
                                      </span>
                                    )}
                                    {rec.installmentNo && (
                                      <span className="px-1.5 py-0.5 rounded-lg bg-surface-2 text-ink-2 font-bold text-[10px] border border-line">
                                        EMI #{rec.installmentNo}
                                      </span>
                                    )}
                                    <span className="px-1.5 py-0.5 rounded-lg bg-surface-2 text-ink-2 text-[10px] border border-line">
                                      {rec.mode}
                                    </span>
                                  </div>
                                  <p className="text-[10px] text-ink-3 mt-0.5 truncate">
                                    {rec.remark} • Ref: {rec.transactionRef} • {rec.date}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="font-extrabold text-ink text-sm tabular-nums">{formatINR(rec.amount)}</span>
                                <button
                                  onClick={() => onViewReceipt(student, rec)}
                                  className="px-2.5 py-1.5 rounded-xl bg-surface-2 hover:bg-surface-3 border border-line text-ink font-semibold text-[10px] flex items-center gap-1 cursor-pointer transition-all"
                                >
                                  <Printer className="w-3 h-3" />
                                  Receipt
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="text-center py-6 text-ink-3 space-y-3">
                        <div className="w-12 h-12 rounded-2xl bg-white/[0.06] border border-line flex items-center justify-center mx-auto">
                          <FileText className="w-5 h-5 text-muted" strokeWidth={2.25} />
                        </div>
                        <p className="text-xs font-semibold">No payment records yet</p>
                        <p className="text-[11px] text-muted">
                          {!isReadOnly ? 'Click "Collect Fee" to record the first payment for this student.' : 'Payments will appear here once recorded.'}
                        </p>
                      </div>
                    )}

                    {/* Quick Actions Footer */}
                    <div className="flex items-center justify-between mt-5 pt-4 border-t border-line">
                      <div className="text-[11px] text-ink-3">
                        Last updated: {lastPayment ? lastPayment.date : 'No payments'} •{' '}
                        {student.paymentHistory.length} transaction{student.paymentHistory.length !== 1 ? 's' : ''} recorded
                      </div>
                      <div className="flex items-center gap-2.5">
                        {!isReadOnly && (
                          <button
                            onClick={() => onCollectFee(student)}
                            className="px-3.5 py-2 rounded-2xl bg-accent hover:bg-white text-accent-fg font-bold text-[11px] flex items-center gap-1.5 cursor-pointer shadow-[0_4px_14px_rgba(0,0,0,0.45)] transition-all"
                          >
                            <DollarSign className="w-3.5 h-3.5" strokeWidth={2.25} />
                            Collect Fee
                          </button>
                        )}
                        <button
                          onClick={() => onGenerateReceipt(student)}
                          className="px-3.5 py-2 rounded-2xl bg-surface-2 hover:bg-surface-3 border border-line text-ink font-bold text-[11px] flex items-center gap-1.5 cursor-pointer transition-all"
                        >
                          <Printer className="w-3.5 h-3.5" strokeWidth={2.25} />
                          Generate Receipt
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
