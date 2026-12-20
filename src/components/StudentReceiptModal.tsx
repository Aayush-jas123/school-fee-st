import React, { useState } from 'react';
import type { Student, PaymentRecord, SemesterFeeSlot } from '../types/feeSystem';
import { buildPeriodFeeSlots } from '../types/feeSystem';
import {
  X,
  Receipt,
  FileText,
  CreditCard,
  Calendar,
  Hash,
  User,
  BookOpen,
  CheckCircle2,
  AlertCircle,
  Download,
  Printer,
  MessageSquare,
} from 'lucide-react';

interface StudentReceiptModalProps {
  student: Student;
  onClose: () => void;
  onGenerateReceipt: (student: Student, payment: PaymentRecord) => void;
  onSendWhatsApp: (student: Student, payment: PaymentRecord) => void;
}

export const StudentReceiptModal: React.FC<StudentReceiptModalProps> = ({
  student,
  onClose,
  onGenerateReceipt,
  onSendWhatsApp,
}) => {
  const [selectedPaymentId, setSelectedPaymentId] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<'payments' | 'semester' | 'statement'>('payments');

  const formatINR = (val: number) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(val);

  // Build semester fee slots
  const effectiveFee = student.totalFees - (student.discountAmount || 0);
  const semesterSlots: SemesterFeeSlot[] =
    student.semesterFees && student.semesterFees.length > 0
      ? student.semesterFees
      : buildPeriodFeeSlots(student.course, effectiveFee, 0);

  // Generate a synthetic "full statement" payment record
  const generateFullStatement = (): PaymentRecord => {
    const totalPaid = student.paidTillNow;
    return {
      id: `STMT-${student.registrationNo}-${new Date().getFullYear()}`,
      amount: totalPaid,
      date: new Date().toISOString().split('T')[0],
      mode: 'Cash',
      transactionRef: `FULL-STATEMENT-${Date.now()}`,
      remark: 'Complete Fee Statement — All Payments Consolidated',
      targetSemester: student.currentSemester || (student.course === 'JBT' ? 'Session 1' : 'Sem 1'),
      staffName: 'Accounts Office',
    };
  };

  // Handle generating receipt for selected payment
  const handleGenerateSelected = () => {
    if (!selectedPaymentId) return;
    const payment = student.paymentHistory.find((p) => p.id === selectedPaymentId);
    if (payment) {
      onGenerateReceipt(student, payment);
    }
  };

  // Handle generating full fee statement
  const handleGenerateStatement = () => {
    const statement = generateFullStatement();
    onGenerateReceipt(student, statement);
  };

  const selectedPayment = student.paymentHistory.find((p) => p.id === selectedPaymentId);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 md:p-6 overflow-y-auto">
      <div className="bg-surface border border-line rounded-[22px] w-full max-w-4xl shadow-[0_30px_80px_rgba(0,0,0,0.7)] text-ink overflow-hidden my-auto">
        {/* Header */}
        <div className="p-5 md:p-6 bg-surface-2 border-b border-line flex items-start justify-between">
          <div className="flex items-center gap-4">
            <div className="w-11 h-11 rounded-[14px] bg-white/[0.06] border border-line text-ink flex items-center justify-center shrink-0">
              <Receipt className="w-5 h-5" strokeWidth={2.25} />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-ink flex items-center gap-2">
                Receipt Generation Center
              </h2>
              <p className="text-xs text-ink-3 mt-0.5">
                Generate official fee receipts for{' '}
                <span className="text-ink-2 font-bold">{student.name}</span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2.5 rounded-2xl bg-surface border border-line hover:bg-surface-3 hover:border-line-strong text-ink-3 hover:text-ink transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={2.25} />
          </button>
        </div>

        {/* Student Quick Info Bar */}
        <div className="grid grid-cols-2 md:grid-cols-4 bg-surface-2 border-b border-line p-5 gap-4 text-xs">
          <div>
            <span className="text-ink-3 block text-[10px] uppercase font-semibold">Student Name</span>
            <span className="text-sm font-bold text-ink flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-ink-2" />
              {student.name}
            </span>
          </div>
          <div>
            <span className="text-ink-3 block text-[10px] uppercase font-semibold">Registration No</span>
            <span className="text-sm font-bold font-mono text-ink-2">{student.registrationNo}</span>
          </div>
          <div>
            <span className="text-ink-3 block text-[10px] uppercase font-semibold">Course / Semester</span>
            <span className="text-sm font-bold text-ink flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-ink-2" />
              {student.course} — {student.currentSemester || (student.course === 'JBT' ? 'Session 1' : 'Sem 1')}
            </span>
          </div>
          <div>
            <span className="text-ink-3 block text-[10px] uppercase font-semibold">Total Paid / Remaining</span>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-ink-2">{formatINR(student.paidTillNow)}</span>
              <span className="text-[10px] text-ink-2">/</span>
              <span className="text-sm font-bold text-ink-2">{formatINR(student.remainingFees)}</span>
            </div>
          </div>
        </div>

        {/* Section Tabs */}
        <div className="flex border-b border-line bg-surface-2/40 px-6 md:px-7 gap-6 text-xs font-semibold text-ink-3">
          <button
            onClick={() => setActiveSection('payments')}
            className={`py-3.5 border-b-2 transition-all cursor-pointer flex items-center gap-1.5 ${
              activeSection === 'payments' ? 'border-ink text-ink font-bold' : 'border-transparent hover:text-ink'
            }`}
          >
            <CreditCard className="w-3.5 h-3.5" />
            Payment-wise Receipt ({student.paymentHistory.length})
          </button>
          <button
            onClick={() => setActiveSection('semester')}
            className={`py-3.5 border-b-2 transition-all cursor-pointer flex items-center gap-1.5 ${
              activeSection === 'semester' ? 'border-ink text-ink font-bold' : 'border-transparent hover:text-ink'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            Semester-wise Receipt
          </button>
          <button
            onClick={() => setActiveSection('statement')}
            className={`py-3.5 border-b-2 transition-all cursor-pointer flex items-center gap-1.5 ${
              activeSection === 'statement' ? 'border-ink text-ink font-bold' : 'border-transparent hover:text-ink'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            Full Fee Statement
          </button>
        </div>

        {/* Content Area */}
        <div className="p-6 max-h-[55vh] overflow-y-auto space-y-4">
          {/* SECTION 1: Payment-wise Receipt Selection */}
          {activeSection === 'payments' && (
            <div className="space-y-4">
              {student.paymentHistory.length === 0 ? (
                <div className="text-center py-10 text-ink-2 space-y-3">
                  <AlertCircle className="w-10 h-10 text-ink-2 mx-auto" />
                  <p className="text-sm font-semibold text-ink-3">No payment records found</p>
                  <p className="text-xs text-ink-2">Receipts will be available once payments are recorded for this student.</p>
                </div>
              ) : (
                <>
                  <p className="text-xs text-ink-3">
                    Select a specific payment transaction to generate its official receipt:
                  </p>

                  {/* Selection List */}
                  <div className="space-y-2.5">
                    {[...student.paymentHistory].reverse().map((rec) => {
                      const isSelected = selectedPaymentId === rec.id;
                      return (
                        <div
                          key={rec.id}
                          onClick={() => setSelectedPaymentId(rec.id)}
                          className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                            isSelected
                              ? 'bg-surface-3 border-line-strong'
                              : 'bg-surface-2 border-line hover:border-line-strong'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-4">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                                isSelected ? 'bg-surface-2 text-ink-2' : 'bg-surface-2 text-ink-3'
                              }`}>
                                {isSelected ? <CheckCircle2 className="w-4 h-4" /> : <Hash className="w-4 h-4" />}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-mono font-bold text-ink-2 text-xs">{rec.id}</span>
                                  {rec.targetSemester && (
                                    <span className="px-1.5 py-0.5 rounded-lg bg-surface-2 text-ink-2 font-bold border border-line text-[10px]">
                                      {rec.targetSemester}
                                    </span>
                                  )}
                                  {rec.installmentNo && (
                                    <span className="px-1.5 py-0.5 rounded-lg bg-surface-2 text-ink-2 font-bold border border-line text-[10px]">
                                      EMI #{rec.installmentNo}
                                    </span>
                                  )}
                                  <span className="px-1.5 py-0.5 rounded-lg bg-surface-2 text-ink-2 font-semibold text-[10px]">
                                    {rec.mode}
                                  </span>
                                </div>
                                <p className="text-[11px] text-ink-3 mt-0.5 truncate">
                                  {rec.remark} • Ref: {rec.transactionRef}
                                </p>
                                <p className="text-[10px] text-ink-2 font-mono mt-0.5">
                                  {rec.date} • Staff: {rec.staffName || 'Admin'}
                                </p>
                              </div>
                            </div>
                            <div className="text-right shrink-0 flex items-center gap-2">
                              <div className="text-right">
                                <span className="text-sm font-extrabold text-ink-2 block">
                                  {formatINR(rec.amount)}
                                </span>
                                {rec.discountApplied && rec.discountApplied > 0 && (
                                  <span className="text-[10px] text-ink-2 font-semibold">
                                    +{formatINR(rec.discountApplied)} concession
                                  </span>
                                )}
                              </div>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onSendWhatsApp(student, rec);
                                }}
                                title={`Send this receipt to ${student.name} on WhatsApp`}
                                className="p-2 rounded-xl bg-ok/12 border border-ok/30 text-ok hover:bg-ok/20 cursor-pointer transition-colors"
                              >
                                <MessageSquare className="w-3.5 h-3.5" strokeWidth={2.25} />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Generate Button */}
                  {selectedPaymentId && selectedPayment && (
                    <div className="sticky bottom-0 bg-surface/95 backdrop-blur-sm border-t border-line -mx-6 px-6 py-4 mt-4">
                      <div className="flex items-center justify-between">
                        <div className="text-xs text-ink-3">
                          Selected: <span className="font-bold text-ink-2">{formatINR(selectedPayment.amount)}</span>
                          {' '}for <span className="font-bold text-ink-2">{selectedPayment.targetSemester || 'Fee'}</span>
                          {' '}on <span className="font-mono">{selectedPayment.date}</span>
                        </div>
                        <button
                          onClick={handleGenerateSelected}
                          className="px-5 py-2.5 rounded-2xl bg-accent hover:bg-white text-accent-fg font-bold text-xs flex items-center gap-2 cursor-pointer shadow-[0_6px_20px_rgba(0,0,0,0.5)] transition-colors"
                        >
                          <Printer className="w-4 h-4" />
                          Generate Receipt
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* SECTION 2: Semester-wise Receipt */}
          {activeSection === 'semester' && (
            <div className="space-y-4">
              <p className="text-xs text-ink-3">
                Generate a semester-wise receipt showing all payments for a specific semester:
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {semesterSlots.map((slot) => {
                  const semPayments = student.paymentHistory.filter(
                    (p) => p.targetSemester === slot.semester
                  );
                  const isPaid = slot.status === 'Paid';
                  const isPartly = slot.status === 'Partly Paid';

                  return (
                    <div
                      key={slot.semester}
                      className={`p-4 rounded-2xl border space-y-3 ${
                        isPaid
                          ? 'bg-surface-2 border-ok/25'
                          : isPartly
                          ? 'bg-surface-2 border-warn/25'
                          : 'bg-surface-2 border-danger/25'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-sm text-ink">{slot.semester}</span>
                          <span className="text-[10px] text-ink-3 font-medium">({slot.year})</span>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                            isPaid
                              ? 'bg-ok/10 text-ok border-ok/25'
                              : isPartly
                              ? 'bg-warn/10 text-warn border-warn/25'
                              : 'bg-danger/10 text-danger border-danger/25'
                          }`}
                        >
                          {slot.status}
                        </span>
                      </div>

                      <div className="space-y-1.5 text-xs tabular-nums">
                        <div className="flex justify-between">
                          <span className="text-ink-3">Semester Fee:</span>
                          <span className="font-bold text-ink">{slot.totalFee > 0 ? formatINR(slot.totalFee) : 'TBD'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-ink-3">Paid:</span>
                          <span className="font-bold text-ink-2">{formatINR(slot.paidAmount)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-ink-3">Pending:</span>
                          <span className="font-bold text-ink-2">
                            {slot.remainingAmount > 0 ? formatINR(slot.remainingAmount) : 'CLEARED'}
                          </span>
                        </div>
                        <div className="flex justify-between text-[10px] text-ink-3">
                          <span>Payments: {semPayments.length}</span>
                          <span>Due: {slot.dueDate}</span>
                        </div>
                      </div>

                      {/* Progress bar */}
                      <div className="w-full bg-surface-3 rounded-full h-1.5 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            isPaid ? 'bg-ok/60' : isPartly ? 'bg-warn/55' : 'bg-danger/35'
                          }`}
                          style={{
                            width: `${slot.totalFee > 0 ? Math.min(100, (slot.paidAmount / slot.totalFee) * 100) : 0}%`,
                          }}
                        />
                      </div>

                      {/* Generate Semester Receipt Button */}
                      {semPayments.length > 0 && (
                        <button
                          onClick={() => {
                            // Create a synthetic payment representing the semester summary
                            const semReceipt: PaymentRecord = {
                              id: `SEM-${slot.semester.replace(' ', '')}-${student.registrationNo}`,
                              amount: slot.paidAmount,
                              date: semPayments[semPayments.length - 1]?.date || new Date().toISOString().split('T')[0],
                              mode: semPayments[0]?.mode || 'Cash',
                              transactionRef: `SEM-RECEIPT-${slot.semester.replace(' ', '')}-${Date.now()}`,
                              remark: `${slot.semester} (${slot.year}) — Consolidated Semester Fee Receipt`,
                              targetSemester: slot.semester,
                              staffName: 'Accounts Office',
                            };
                            onGenerateReceipt(student, semReceipt);
                          }}
                          className="w-full px-3 py-2 rounded-2xl bg-accent hover:bg-white text-accent-fg font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-[0_4px_14px_rgba(0,0,0,0.45)] transition-colors"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Generate Semester Receipt
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* SECTION 3: Full Fee Statement */}
          {activeSection === 'statement' && (
            <div className="space-y-5">
              <p className="text-xs text-ink-3">
                Generate a comprehensive fee statement covering the entire 2-year program with all payment details:
              </p>

              {/* Statement Preview Card */}
              <div className="bg-surface-2 p-5 rounded-2xl border border-line space-y-4">
                <div className="flex items-center gap-3 border-b border-line pb-3">
                  <FileText className="w-5 h-5 text-ink-2" />
                  <h4 className="font-bold text-ink text-sm">Complete Fee Statement Preview</h4>
                </div>

                {/* Summary Grid */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                  <div className="bg-surface p-4 rounded-2xl border border-line">
                    <span className="text-ink-3 block text-[10px] uppercase tracking-wider font-semibold">Total Program Fee</span>
                    <span className="text-base font-extrabold text-ink block mt-1.5 tabular-nums">{formatINR(student.totalFees)}</span>
                  </div>
                  <div className="bg-surface-2 p-4 rounded-2xl border border-line">
                    <span className="text-ink-3 block text-[10px] uppercase tracking-wider font-semibold">Total Collected</span>
                    <span className="text-base font-extrabold text-ink block mt-1.5 tabular-nums">{formatINR(student.paidTillNow)}</span>
                  </div>
                  <div className="bg-surface-2 p-4 rounded-2xl border border-line">
                    <span className="text-ink-3 block text-[10px] uppercase tracking-wider font-semibold">Outstanding</span>
                    <span className="text-base font-extrabold text-ink-2 block mt-1.5 tabular-nums">{formatINR(student.remainingFees)}</span>
                  </div>
                  <div className="bg-surface-2 p-4 rounded-2xl border border-line">
                    <span className="text-ink-3 block text-[10px] uppercase tracking-wider font-semibold">Total Transactions</span>
                    <span className="text-base font-extrabold text-ink block mt-1.5 tabular-nums">{student.paymentHistory.length}</span>
                  </div>
                </div>

                {/* Semester Summary Table */}
                <div className="overflow-x-auto rounded-2xl border border-line">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-surface-2 text-ink-3 border-b border-line">
                      <tr>
                        <th className="px-3 py-2.5 text-[10px] uppercase tracking-[0.08em] font-bold">Semester</th>
                        <th className="px-3 py-2.5 text-[10px] uppercase tracking-[0.08em] font-bold text-center">Year</th>
                        <th className="px-3 py-2.5 text-[10px] uppercase tracking-[0.08em] font-bold text-right">Total Fee</th>
                        <th className="px-3 py-2.5 text-[10px] uppercase tracking-[0.08em] font-bold text-right">Paid</th>
                        <th className="px-3 py-2.5 text-[10px] uppercase tracking-[0.08em] font-bold text-right">Pending</th>
                        <th className="px-3 py-2.5 text-[10px] uppercase tracking-[0.08em] font-bold text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line text-ink-2">
                      {semesterSlots.map((slot) => (
                        <tr key={slot.semester} className="hover:bg-white/[0.03] transition-colors">
                          <td className="px-3 py-2.5 font-bold text-ink">{slot.semester}</td>
                          <td className="px-3 py-2.5 text-center tabular-nums">{slot.year}</td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums">{slot.totalFee > 0 ? formatINR(slot.totalFee) : 'TBD'}</td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums text-ink-2">{formatINR(slot.paidAmount)}</td>
                          <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums text-ink">
                            {slot.remainingAmount > 0 ? formatINR(slot.remainingAmount) : '—'}
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border tabular-nums ${
                                slot.status === 'Paid'
                                  ? 'bg-ok/10 text-ok border-ok/25'
                                  : slot.status === 'Partly Paid'
                                  ? 'bg-warn/10 text-warn border-warn/25'
                                  : 'bg-danger/10 text-danger border-danger/25'
                              }`}
                            >
                              {slot.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-surface-2 font-bold border-t border-line text-ink">
                      <tr>
                        <td colSpan={2} className="px-3 py-2.5 text-right">Program Total:</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">{formatINR(student.totalFees)}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-ink-2">{formatINR(student.paidTillNow)}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-ink-2">{formatINR(student.remainingFees)}</td>
                        <td className="px-3 py-2.5"></td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                {/* Fee Breakdown */}
                <div className="overflow-x-auto rounded-xl border border-line">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-surface text-ink-3 font-bold border-b border-line">
                      <tr>
                        <th className="p-2.5">Fee Component</th>
                        <th className="p-2.5 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line text-ink-2">
                      <tr><td className="p-2.5">Tuition & Academic Training</td><td className="p-2.5 text-right font-bold text-ink">{formatINR(student.feeBreakdown.tuitionFee)}</td></tr>
                      <tr><td className="p-2.5">Admission & Registration</td><td className="p-2.5 text-right font-bold text-ink">{formatINR(student.feeBreakdown.admissionFee)}</td></tr>
                      <tr><td className="p-2.5">University Examination</td><td className="p-2.5 text-right font-bold text-ink">{formatINR(student.feeBreakdown.examFee)}</td></tr>
                      <tr><td className="p-2.5">Library & Digital Resources</td><td className="p-2.5 text-right font-bold text-ink">{formatINR(student.feeBreakdown.libraryFee)}</td></tr>
                      <tr><td className="p-2.5">Campus Development Fund</td><td className="p-2.5 text-right font-bold text-ink">{formatINR(student.feeBreakdown.developmentFee)}</td></tr>
                      <tr><td className="p-2.5">Practical Lab & Skill Training</td><td className="p-2.5 text-right font-bold text-ink">{formatINR(student.feeBreakdown.labFee)}</td></tr>
                    </tbody>
                    <tfoot className="bg-surface font-bold border-t border-line text-ink">
                      <tr>
                        <td className="p-2.5">Total 2-Year Fee</td>
                        <td className="p-2.5 text-right text-sm text-ink-2">{formatINR(student.totalFees)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              {/* Generate Full Statement Button */}
              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  onClick={handleGenerateStatement}
                  className="flex-1 px-5 py-3 rounded-2xl bg-accent hover:bg-white text-accent-fg font-bold text-sm flex items-center justify-center gap-2 cursor-pointer shadow-[0_6px_20px_rgba(0,0,0,0.5)] transition-all"
                >
                  <Download className="w-4 h-4" />
                  Generate Complete Fee Statement Receipt
                </button>
                <button
                  onClick={() => onSendWhatsApp(student, generateFullStatement())}
                  className="px-5 py-3 rounded-2xl bg-ok/12 border border-ok/30 hover:bg-ok/20 text-ok font-bold text-sm flex items-center justify-center gap-2 cursor-pointer shadow-[0_10px_30px_rgba(0,0,0,0.45)] transition-all"
                >
                  <MessageSquare className="w-4 h-4" strokeWidth={2.25} />
                  Send on WhatsApp
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 md:p-5 bg-surface-2 border-t border-line flex items-center justify-between text-xs">
          <p className="text-ink-2">
            {student.paymentHistory.length} payment{student.paymentHistory.length !== 1 ? 's' : ''} recorded •{' '}
            {formatINR(student.paidTillNow)} total collected
          </p>
          <button
            onClick={onClose}
            className="px-4 py-2.5 rounded-2xl bg-surface-2 hover:bg-surface-3 border border-line text-ink font-semibold transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
