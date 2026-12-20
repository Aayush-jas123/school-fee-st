import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { Student, PaymentRecord } from '../types/feeSystem';
import { getPeriodsForCourse, buildPeriodFeeSlots } from '../types/feeSystem';
import {
  X,
  User,
  Printer,
  Clock,
  Edit,
  Building,
  MessageSquare,
  DollarSign,
  Receipt,
} from 'lucide-react';

interface StudentDetailModalProps {
  student: Student | null;
  onClose: () => void;
  onEdit: (student: Student) => void;
  onViewReceipt?: (student: Student, payment: PaymentRecord) => void;
  onCollectPayment?: (student: Student) => void;
  onOpenReceiptCenter?: (student: Student) => void;
  isReadOnly?: boolean;
}

export const StudentDetailModal: React.FC<StudentDetailModalProps> = ({ student, onClose, onEdit, onViewReceipt, onCollectPayment, onOpenReceiptCenter, isReadOnly = false }) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'semesters' | 'breakdown' | 'history'>('overview');

  if (!student) return null;

  const formatINR = (val: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(val);
  };

  // Fee status is one of the few places where hue survives: it must read the same everywhere.
  const statusTone = (status: string) =>
    status === 'Paid'
      ? 'bg-ok/10 text-ok border-ok/25'
      : status === 'Partly Paid'
      ? 'bg-warn/10 text-warn border-warn/25'
      : 'bg-danger/10 text-danger border-danger/25';

  const handleOpenReceiptCenter = () => {
    if (onOpenReceiptCenter && student) {
      onClose();
      onOpenReceiptCenter(student);
    }
  };

  const handleCollectFee = () => {
    if (onCollectPayment && student) {
      onClose();
      onCollectPayment(student);
    }
  };

  const cleanWhatsapp = (student.whatsappNo || student.phone || '').replace(/\D/g, '');
  const waLink = cleanWhatsapp ? `https://wa.me/91${cleanWhatsapp.slice(-10)}` : null;

  return (
    <AnimatePresence>
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 md:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
        className="bg-surface border border-line rounded-[22px] w-full max-w-3xl shadow-[0_30px_80px_rgba(0,0,0,0.7)] text-ink overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="p-5 md:p-7 bg-surface-2 border-b border-line flex items-start justify-between relative">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-[18px] bg-accent text-accent-fg flex items-center justify-center text-xl font-bold shadow-[0_6px_24px_rgba(0,0,0,0.55)] shrink-0">
              {student.name.charAt(0)}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <h2 className="text-xl font-extrabold text-ink">{student.name}</h2>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-white/[0.06] text-ink-2 border border-line">
                  {student.course} Program
                </span>
                <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-surface border border-line text-ink-3">
                  {student.currentSemester || (student.course === 'JBT' ? 'Session 1' : 'Sem 1')}
                </span>
                {student.stream && (
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-surface border border-line text-ink-3">
                    {student.stream}
                  </span>
                )}
              </div>
              <p className="text-xs text-ink-3 font-mono">
                Reg No: <strong className="text-ink-2">{student.registrationNo}</strong> | Roll No: <strong className="text-ink-2">{student.rollNo || 'Pending'}</strong>
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-surface border border-line hover:bg-surface-3 hover:border-line-strong text-ink-3 hover:text-ink transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={2.25} />
          </button>
        </div>

        {/* Quick Status Bar */}
        <div className="grid grid-cols-2 md:grid-cols-4 bg-surface-2 border-b border-line p-4 gap-3 text-xs">
          <div>
            <span className="text-ink-3 block text-[10px] uppercase font-semibold">Total 2-Yr Fee</span>
            <span className="text-base font-bold text-ink">{student.totalFees > 0 ? formatINR(student.totalFees) : 'NIL (TBD)'}</span>
          </div>
          <div>
            <span className="text-ink-3 block text-[10px] uppercase font-semibold">Total Paid</span>
            <span className="text-base font-bold text-ink-2">{formatINR(student.paidTillNow)}</span>
          </div>
          <div>
            <span className="text-ink-3 block text-[10px] uppercase font-semibold">Remaining Fees</span>
            <span className={`text-base font-bold tabular-nums ${student.remainingFees > 0 ? 'text-ink' : 'text-ink-3'}`}>{student.totalFees > 0 ? formatINR(student.remainingFees) : 'TBD'}</span>
          </div>
          <div>
            <span className="text-ink-3 block text-[10px] uppercase font-semibold">Active Semester</span>
            <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-xs font-bold border ${statusTone(student.feeStatus)}`}>
              {student.currentSemester || 'Sem 1'} ({student.feeStatus})
            </span>
          </div>
        </div>

        {/* Tabs Bar */}
        <div className="flex border-b border-line bg-surface-2/40 px-6 md:px-7 gap-6 text-xs font-semibold text-ink-3">
          <button
            onClick={() => setActiveTab('overview')}
            className={`py-3.5 border-b-2 transition-all cursor-pointer ${
              activeTab === 'overview' ? 'border-ink text-ink font-bold' : 'border-transparent hover:text-ink'
            }`}
          >
            Personal Profile
          </button>
          <button
            onClick={() => setActiveTab('semesters')}
            className={`py-3.5 border-b-2 transition-all cursor-pointer ${
              activeTab === 'semesters' ? 'border-ink text-ink font-bold' : 'border-transparent hover:text-ink'
            }`}
          >
            4-Semester Fee Ledger
          </button>
          <button
            onClick={() => setActiveTab('breakdown')}
            className={`py-3.5 border-b-2 transition-all cursor-pointer ${
              activeTab === 'breakdown' ? 'border-ink text-ink font-bold' : 'border-transparent hover:text-ink'
            }`}
          >
            Annual Headwise Breakdown
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`py-3.5 border-b-2 transition-all cursor-pointer ${
              activeTab === 'history' ? 'border-ink text-ink font-bold' : 'border-transparent hover:text-ink'
            }`}
          >
            Payment Logs ({student.paymentHistory.length})
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-6 md:p-7 max-h-[60vh] overflow-y-auto">
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                {/* Personal Information */}
                <div className="bg-surface-2 p-4 rounded-2xl border border-line space-y-3">
                  <h4 className="font-bold text-ink uppercase tracking-wider text-[11px] flex items-center gap-1.5 border-b border-line pb-2">
                    <User className="w-3.5 h-3.5 text-ink-2" /> Student Profile Details
                  </h4>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-ink-3">Full Name:</span>
                      <span className="font-bold text-ink">{student.name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ink-3">Father / Guardian:</span>
                      <span className="font-medium text-ink">{student.fatherName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ink-3">Category:</span>
                      <span className="font-semibold text-ink">{student.category}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ink-3">Phone Number:</span>
                      <span className="font-mono text-ink">{student.phone}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-ink-3">WhatsApp No.:</span>
                      {waLink ? (
                        <a
                          href={waLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-ink-2 font-mono hover:underline font-bold"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          {student.whatsappNo || student.phone}
                        </a>
                      ) : (
                        <span className="font-mono text-ink-3">{student.whatsappNo || student.phone || 'N/A'}</span>
                      )}
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ink-3">Email Address:</span>
                      <span className="font-mono text-ink-2">{student.email}</span>
                    </div>
                    <div className="pt-2 border-t border-line">
                      <span className="text-ink-3 block mb-0.5">Permanent Address:</span>
                      <span className="text-ink-2">{student.address}</span>
                    </div>
                  </div>
                </div>

                {/* Academic & Fee Schedule */}
                <div className="bg-surface-2 p-4 rounded-2xl border border-line space-y-3">
                  <h4 className="font-bold text-ink uppercase tracking-wider text-[11px] flex items-center gap-1.5 border-b border-line pb-2">
                    <Building className="w-3.5 h-3.5 text-ink-2" /> Academic Schedule
                  </h4>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-ink-3">Course Program:</span>
                      <span className="font-bold text-ink">{student.course} (2-Year Degree)</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ink-3">Stream:</span>
                      <span className="font-bold text-ink-2">{student.stream || 'Arts'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ink-3">Current Semester:</span>
                      <span className="font-semibold text-ink-2">{student.currentSemester || 'Sem 1'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ink-3">Class Roll Number:</span>
                      <span className="font-mono text-ink font-bold">{student.rollNo || 'Pending'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ink-3">Academic Session:</span>
                      <span className="font-semibold text-ink">{student.session}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ink-3">Next Payment Due Date:</span>
                      <span className="font-mono font-bold text-ink-2">{student.nextDueDate}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: PERIOD FEE LEDGER */}
          {activeTab === 'semesters' && (
            <div className="space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <p className="text-ink-3">
                  Detailed {student.course === 'JBT' ? '2-Session' : '4-Semester'} Fee Window Ledger ({student.course} Program Session {student.session}):
                </p>
                <span className="text-ink-2 font-bold">
                  {student.totalFees > 0 ? `${student.course === 'JBT' ? 'Session' : 'Sem'} Fee: ${formatINR(Math.round((student.totalFees - (student.discountAmount || 0)) / getPeriodsForCourse(student.course).length))} / ${student.course === 'JBT' ? 'Sess' : 'Sem'}` : 'Fee: NIL (TBD)'}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(student.semesterFees && student.semesterFees.length > 0 ? student.semesterFees : buildPeriodFeeSlots(student.course, student.totalFees, 0)).map((slot) => {
                  const isCurrent = student.currentSemester === slot.semester;
                  const isPaid = slot.status === 'Paid';
                  const isPartly = slot.status === 'Partly Paid';
                  const is1stYear = slot.year === '1st Year';

                  // Itemized installment records for this specific semester slot
                  const semInstallments = slot.installments && slot.installments.length > 0
                    ? slot.installments
                    : student.paymentHistory.filter(p => p.targetSemester === slot.semester);

                  return (
                    <div
                      key={slot.semester}
                      className={`p-4 md:p-5 rounded-[22px] border transition-all ${
                        isCurrent
                          ? 'bg-surface-2 border-line-strong ring-1 ring-white/[0.07]'
                          : 'bg-surface-2 border-line'
                      }`}
                    >
                      <div className="flex items-center justify-between border-b border-line pb-2 mb-3">
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-sm text-ink">{slot.semester}</span>
                          <span className="text-[10px] text-ink-3 font-medium">({is1stYear ? '1st Year' : '2nd Year'})</span>
                          {isCurrent && (
                            <span className="px-2 py-0.5 rounded-full bg-accent text-accent-fg text-[9px] font-bold">
                              Active
                            </span>
                          )}
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${statusTone(slot.status)}`}
                        >
                          {slot.status}
                        </span>
                      </div>

                      <div className="space-y-1.5 text-xs">
                        <div className="flex justify-between">
                          <span className="text-ink-3">Prescribed Fee:</span>
                          <span className="font-bold text-ink">{slot.totalFee > 0 ? formatINR(slot.totalFee) : 'NIL (TBD)'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-ink-3">Paid Amount:</span>
                          <span className="font-bold text-ink-2">{formatINR(slot.paidAmount)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-ink-3">Semester Due:</span>
                          <span className={`font-bold tabular-nums ${slot.remainingAmount === 0 ? 'text-ok' : 'text-ink'}`}>
                            {slot.totalFee > 0 ? formatINR(slot.remainingAmount) : 'TBD'}
                          </span>
                        </div>
                      </div>

                      {/* Progress bar */}
                      <div className="mt-3">
                        <div className="w-full bg-surface rounded-full h-1.5 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              isPaid ? "bg-ok/60" : isPartly ? "bg-warn/55" : "bg-surface-3"
                            }`}
                            style={{ width: `${slot.totalFee > 0 ? Math.min(100, (slot.paidAmount / slot.totalFee) * 100) : 0}%` }}
                          />
                        </div>
                      </div>

                      {/* Installment Logs under Semester Card */}
                      {semInstallments.length > 0 && (
                        <div className="mt-3 pt-3 border-t border-line space-y-2 text-[11px]">
                          <span className="text-ink-3 font-bold uppercase text-[10px] tracking-wider block">
                            Installment Logs ({semInstallments.length}):
                          </span>
                          <div className="space-y-1.5">
                            {semInstallments.map((inst, idx) => (
                              <div
                                key={inst.id || idx}
                                className="bg-surface p-2 rounded-xl border border-line flex items-center justify-between gap-2"
                              >
                                <div>
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-bold text-ink-2">
                                      Installment #{inst.installmentNo || idx + 1}
                                    </span>
                                    <span className="text-[10px] px-1.5 py-0.5 rounded-lg bg-surface-2 text-ink-3 font-mono">
                                      {inst.mode}
                                    </span>
                                  </div>
                                  <span className="text-[10px] text-ink-2 font-mono">{inst.date} • {inst.id}</span>
                                </div>
                                <div className="text-right flex items-center gap-2">
                                  <span className="font-extrabold text-ink-2">{formatINR(inst.amount)}</span>
                                  {onViewReceipt && (
                                    <button
                                      onClick={() => onViewReceipt(student, inst)}
                                      className="p-1.5 rounded-xl bg-surface-2 hover:bg-surface-3 text-ink-3 hover:text-ink transition-colors cursor-pointer border border-line hover:border-line-strong"
                                      title="Print Receipt"
                                    >
                                      <Printer className="w-3 h-3" strokeWidth={2.25} />
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: FEE STRUCTURE BREAKDOWN */}
          {activeTab === 'breakdown' && (
            <div className="space-y-4">
              <p className="text-xs text-ink-3">
                Itemized breakdown of annual fees charged for the {student.course} program:
              </p>
              <div className="overflow-x-auto rounded-xl border border-line bg-surface-2">
                <table className="w-full text-xs text-left">
                  <thead className="bg-surface text-ink-3 font-bold border-b border-line">
                    <tr>
                      <th className="p-3">Fee Component</th>
                      <th className="p-3 text-right">Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line text-ink-2">
                    <tr>
                      <td className="p-3 font-medium">Tuition & Academic Training Fee</td>
                      <td className="p-3 text-right font-bold text-ink">{formatINR(student.feeBreakdown.tuitionFee)}</td>
                    </tr>
                    <tr>
                      <td className="p-3 font-medium">Admission & Registration Charges</td>
                      <td className="p-3 text-right font-bold text-ink">{formatINR(student.feeBreakdown.admissionFee)}</td>
                    </tr>
                    <tr>
                      <td className="p-3 font-medium">University Examination Fee</td>
                      <td className="p-3 text-right font-bold text-ink">{formatINR(student.feeBreakdown.examFee)}</td>
                    </tr>
                    <tr>
                      <td className="p-3 font-medium">Library & Digital Learning Resources</td>
                      <td className="p-3 text-right font-bold text-ink">{formatINR(student.feeBreakdown.libraryFee)}</td>
                    </tr>
                    <tr>
                      <td className="p-3 font-medium">Campus Development & Sports Fund</td>
                      <td className="p-3 text-right font-bold text-ink">{formatINR(student.feeBreakdown.developmentFee)}</td>
                    </tr>
                    <tr>
                      <td className="p-3 font-medium">Practical Laboratory & Skill Training</td>
                      <td className="p-3 text-right font-bold text-ink">{formatINR(student.feeBreakdown.labFee)}</td>
                    </tr>
                  </tbody>
                  <tfoot className="bg-surface text-ink font-bold border-t border-line">
                    <tr>
                      <td className="p-3">Total Course 2-Year Fee</td>
                      <td className="p-3 text-right text-sm text-ink-2">{formatINR(student.totalFees)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: PAYMENT HISTORY */}
          {activeTab === 'history' && (
            <div className="space-y-4">
              {student.paymentHistory.length === 0 ? (
                <div className="text-center py-8 text-ink-2 space-y-2">
                  <Clock className="w-8 h-8 text-ink-2 mx-auto" />
                  <p className="text-xs font-semibold text-ink-3">No payment receipts logged yet</p>
                  <p className="text-[11px] text-ink-2">Payments will appear here as soon as transactions are processed.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Summary Header */}
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="bg-surface-2 p-2 rounded-xl border border-line">
                      <span className="text-[10px] text-ink-3 block">Total Payments</span>
                      <span className="text-sm font-bold text-ink-2">{student.paymentHistory.length}</span>
                    </div>
                    <div className="bg-surface-2 p-2 rounded-xl border border-line">
                      <span className="text-[10px] text-ink-3 block">Total Collected</span>
                      <span className="text-sm font-bold text-ink-2">{formatINR(student.paidTillNow)}</span>
                    </div>
                    <div className="bg-surface-2 p-2 rounded-xl border border-line">
                      <span className="text-[10px] text-ink-3 block">Still Pending</span>
                      <span className="text-sm font-bold text-ink-2">{formatINR(student.remainingFees)}</span>
                    </div>
                  </div>

                  {/* Payment Records with Running Balance */}
                  {[...student.paymentHistory].reverse().map((rec, idx, arr) => {
                    // Calculate running balance: totalFees minus sum of payments up to this point
                    const paymentsUpToThis = arr.slice(0, idx + 1).reduce((sum, r) => sum + r.amount, 0);
                    const runningBalance = Math.max(0, student.totalFees - paymentsUpToThis);

                    return (
                      <div key={rec.id} className="bg-surface-2 p-4 rounded-xl border border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono font-bold text-ink-2">{rec.id}</span>
                            {rec.targetSemester && (
                              <span className="px-2 py-0.5 rounded-lg bg-surface-2 text-ink-2 font-bold border border-line text-[10px]">
                                {rec.targetSemester}
                              </span>
                            )}
                            {rec.installmentNo && (
                              <span className="px-2 py-0.5 rounded-lg bg-surface-2 text-ink-2 font-bold border border-line text-[10px]">
                                EMI #{rec.installmentNo}
                              </span>
                            )}
                            <span className="px-2 py-0.5 rounded-lg bg-surface-2 text-ink-2 font-semibold text-[10px]">{rec.mode}</span>
                          </div>
                          <p className="text-ink-2 font-medium">{rec.remark}</p>
                          <p className="text-[10px] text-ink-2 font-mono">Ref: {rec.transactionRef} | Staff: {rec.staffName || 'Admin'}</p>
                        </div>

                        <div className="text-right space-y-1">
                          <span className="text-sm font-extrabold text-ink-2 block">{formatINR(rec.amount)}</span>
                          <span className="text-[10px] text-ink-3 block">{rec.date}</span>
                          <span className="text-[10px] text-ink-2 font-semibold block">Balance: {formatINR(runningBalance)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer Actions */}
        <div className="p-4 md:p-6 bg-surface-2 border-t border-line flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            {!isReadOnly && onCollectPayment && (
              <button
                onClick={handleCollectFee}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-accent hover:bg-white text-accent-fg font-bold shadow-[0_6px_20px_rgba(0,0,0,0.5)] transition-colors cursor-pointer"
              >
                <DollarSign className="w-4 h-4" strokeWidth={2.25} />
                Collect Fee
              </button>
            )}
            {onOpenReceiptCenter && (
              <button
                onClick={handleOpenReceiptCenter}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-surface border border-line hover:border-line-strong text-ink-2 hover:text-ink font-semibold transition-colors cursor-pointer"
              >
                <Receipt className="w-4 h-4" strokeWidth={2.25} />
                Generate Receipt
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {!isReadOnly && (
              <button
                onClick={() => {
                  onClose();
                  onEdit(student);
                }}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-surface border border-line hover:border-line-strong text-ink-2 hover:text-ink font-semibold transition-colors cursor-pointer"
              >
                <Edit className="w-4 h-4" strokeWidth={2.25} />
                Edit Student Record
              </button>
            )}
            <button
              onClick={onClose}
              className="px-4 py-2.5 rounded-2xl bg-surface-2 hover:bg-surface-3 border border-line text-ink-3 hover:text-ink font-semibold transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
    </AnimatePresence>
  );
};
