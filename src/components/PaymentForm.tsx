import React, { useState, useMemo } from 'react';
import type { Student, PaymentMode, PaymentRecord, SemesterName, SessionName, PeriodName, SemesterFeeSlot } from '../types/feeSystem';
import { getPeriodsForCourse, getNextPeriod, getPeriodYear, buildPeriodFeeSlots } from '../types/feeSystem';
import { X, QrCode, CheckCircle2, Layers, Receipt, Clock, AlertTriangle, Search } from 'lucide-react';
import { formatCurrencyINR } from '../utils/exportUtils';

interface PaymentFormProps {
  /** Live student record; the workspace keys this component by student id so state cannot leak. */
  student: Student;
  staffName: string;
  onPaymentSuccess: (updatedStudent: Student, paymentRecord: PaymentRecord) => void | Promise<void>;
  /** Called after a successful save so the workspace can return to the search list. */
  onCompleted: (updatedStudent: Student, paymentRecord: PaymentRecord) => void;
  /** Back to the student search. */
  onBack: () => void;
}

export const PaymentForm: React.FC<PaymentFormProps> = ({
  student,
  staffName,
  onPaymentSuccess,
  onCompleted,
  onBack,
}) => {
  // Course-aware period list: B.Ed → 4 semesters, JBT → 2 sessions
  const coursePeriods = getPeriodsForCourse(student.course);
  const defaultSem = (student.currentSemester || coursePeriods[0]) as PeriodName;
  const [selectedSemester, setSelectedSemester] = useState<PeriodName>(defaultSem);

  const numPeriods = student.course === 'JBT' ? 2 : 4;
  const effectiveFee = Math.max(0, student.totalFees - (student.discountAmount || 0));
  const periodStandardFee = Math.round(effectiveFee / numPeriods);

  const currentSemSlot = (student.semesterFees || []).find(s => s.semester === selectedSemester) || {
    semester: selectedSemester,
    year: getPeriodYear(selectedSemester),
    totalFee: periodStandardFee,
    paidAmount: 0,
    remainingAmount: periodStandardFee,
    status: 'Unpaid' as const,
    dueDate: new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString().split('T')[0],
  };

  const defaultAmount = currentSemSlot.remainingAmount > 0 ? currentSemSlot.remainingAmount : 0;
  const [amount, setAmount] = useState<number>(defaultAmount);
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('UPI');
  const [transactionRef, setTransactionRef] = useState<string>(`UPI/${Math.floor(1000000000 + Math.random() * 9000000000)}`);
  const [remark, setRemark] = useState<string>(`${selectedSemester} Fee Payment`);
  const [discount, setDiscount] = useState<number>(0);
  const [showQrModal, setShowQrModal] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Compute EMI history for selected semester
  const semesterEmiHistory = useMemo(() => {
    const targetSlot = (student.semesterFees || []).find(s => s.semester === selectedSemester);
    if (targetSlot?.installments && targetSlot.installments.length > 0) {
      return targetSlot.installments;
    }
    return student.paymentHistory.filter(p => p.targetSemester === selectedSemester).reverse();
  }, [student, selectedSemester]);

  const handleSemesterChange = (sem: PeriodName) => {
    setSelectedSemester(sem);
    const slot = (student.semesterFees || []).find(s => s.semester === sem);
    const semRemaining = slot ? slot.remainingAmount : periodStandardFee;
    setAmount(semRemaining > 0 ? semRemaining : 0);
    setRemark(`${sem} Fee Payment`);
    setSubmitError(null);
  };

  const emiCount = semesterEmiHistory.length;
  const emiTotalPaid = semesterEmiHistory.reduce((sum, e) => sum + e.amount, 0);

  const calculatedSemRemainingAfterPayment = Math.max(0, currentSemSlot.remainingAmount - amount - discount);
  const calculatedTotalRemainingAfterPayment = Math.max(0, student.remainingFees - amount - discount);

  const handleModeChange = (mode: PaymentMode) => {
    setPaymentMode(mode);
    const randNum = Math.floor(1000000000 + Math.random() * 9000000000);
    if (mode === 'UPI') setTransactionRef(`UPI/${randNum}`);
    else if (mode === 'NEFT') setTransactionRef(`NEFT/SBIN${randNum.toString().slice(-6)}`);
    else if (mode === 'Cash') setTransactionRef(`CASH-REF-${Math.floor(100 + Math.random() * 900)}`);
    else if (mode === 'Cheque') setTransactionRef(`CHQ-${Math.floor(100000 + Math.random() * 900000)}`);
    else setTransactionRef(`DD-${Math.floor(100000 + Math.random() * 900000)}`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (amount <= 0 && discount <= 0) {
      setSubmitError('Enter a valid payment amount or scholarship/concession before confirming.');
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    const targetSlot = (student.semesterFees || []).find(s => s.semester === selectedSemester);
    const existingSlotInstallments = targetSlot?.installments || student.paymentHistory.filter(p => p.targetSemester === selectedSemester);
    const installmentNo = existingSlotInstallments.length + 1;

    const newPaymentRecord: PaymentRecord = {
      id: `RCP-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
      amount: amount,
      date: new Date().toISOString().split('T')[0],
      mode: paymentMode,
      transactionRef: transactionRef || `REF-${Date.now()}`,
      remark: remark,
      discountApplied: discount > 0 ? discount : undefined,
      staffName: staffName,
      targetSemester: selectedSemester as SemesterName | SessionName,
      installmentNo: installmentNo,
    };

    const effectiveStudentFee = Math.max(0, student.totalFees - (student.discountAmount || 0));
    const baseSlots = student.semesterFees && student.semesterFees.length > 0
      ? student.semesterFees
      : buildPeriodFeeSlots(student.course, effectiveStudentFee, student.paidTillNow);

    const updatedSemesterFees = baseSlots.map((slot) => {
      if (slot.semester === selectedSemester) {
        const newPaid = slot.paidAmount + amount + discount;
        const newRem = Math.max(0, slot.totalFee - newPaid);
        let newSemStatus: SemesterFeeSlot['status'] = 'Partly Paid';
        if (newRem <= 0) newSemStatus = 'Paid';
        else if (newPaid === 0) newSemStatus = 'Unpaid';

        const prevInstallments = slot.installments || student.paymentHistory.filter(p => p.targetSemester === selectedSemester);

        return {
          ...slot,
          paidAmount: newPaid,
          remainingAmount: newRem,
          status: newSemStatus,
          installments: [...prevInstallments, newPaymentRecord],
        };
      }
      return slot;
    });

    const newPaidTillNow = student.paidTillNow + amount;
    const totalDiscount = (student.discountAmount || 0) + discount;
    const newRemaining = Math.max(0, student.totalFees - totalDiscount - newPaidTillNow);

    // Auto-advance to next period if selected period becomes fully paid
    let nextSemester = student.currentSemester;
    if (selectedSemester === student.currentSemester) {
      const currentSlot = updatedSemesterFees.find(s => s.semester === selectedSemester);
      if (currentSlot && currentSlot.status === 'Paid') {
        const next = getNextPeriod(student.course, selectedSemester);
        if (next) nextSemester = next;
      }
    }

    let newStatus: Student['feeStatus'] = 'Partly Paid';
    if (newRemaining <= 0) {
      newStatus = 'Paid';
    } else if (newPaidTillNow === 0) {
      newStatus = 'Unpaid';
    }

    const updatedStudent: Student = {
      ...student,
      paidTillNow: newPaidTillNow,
      remainingFees: newRemaining,
      feeStatus: newStatus,
      currentSemester: nextSemester,
      semesterFees: updatedSemesterFees,
      paymentHistory: [newPaymentRecord, ...student.paymentHistory],
      discountAmount: (student.discountAmount || 0) + discount,
      updatedAt: new Date().toISOString(),
    };

    try {
      await onPaymentSuccess(updatedStudent, newPaymentRecord);
      onCompleted(updatedStudent, newPaymentRecord);
    } catch (err) {
      console.error('[PaymentForm] Payment save failed:', err);
      setSubmitError('Payment could not be saved. Check the connection and try again, or use Sync Cloud first.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {/* Student Summary Pill */}
      <div className="bg-surface-2 rounded-[22px] p-5 border border-line space-y-2.5">
        <div className="flex items-start justify-between gap-3 text-xs">
          <span className="text-ink-3 pt-0.5">Student:</span>
          <div className="flex items-center gap-2">
            <span className="font-bold text-ink text-sm">{student.name} ({student.course})</span>
            <button
              type="button"
              onClick={onBack}
              className="px-2.5 py-1 rounded-xl bg-surface border border-line text-ink-2 hover:text-ink hover:border-line-strong text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 cursor-pointer transition-all"
            >
              <Search className="w-3 h-3" strokeWidth={2.25} /> Change
            </button>
          </div>
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-ink-3">Father's Name / Reg No:</span>
          <span className="font-mono text-ink-2 font-semibold">{student.fatherName} | {student.registrationNo}</span>
        </div>
        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-line text-center">
          <div className="bg-surface p-2 rounded-xl border border-line">
            <span className="text-[10px] text-ink-3 block">Total Degree Fee</span>
            <span className="text-xs font-bold text-ink">{student.totalFees > 0 ? formatCurrencyINR(student.totalFees) : 'NIL (TBD)'}</span>
          </div>
          <div className="bg-surface p-2 rounded-xl border border-line">
            <span className="text-[10px] text-ink-3 block">Total Paid So Far</span>
            <span className="text-xs font-bold text-ink-2">{formatCurrencyINR(student.paidTillNow)}</span>
          </div>
          <div className="bg-surface p-2 rounded-xl border border-line">
            <span className="text-[10px] text-ink-3 block">Overall Balance</span>
            <span className="text-xs font-bold text-ink-2">{student.totalFees > 0 ? formatCurrencyINR(student.remainingFees) : 'TBD'}</span>
          </div>
        </div>
      </div>

      {/* Target Period Window Selector */}
      <div>
        <label className="block text-ink-2 font-semibold text-xs mb-1.5 flex items-center gap-1.5">
          <Layers className="w-4 h-4 text-ink-2" strokeWidth={2.25} /> Select Target {student.course === 'JBT' ? 'Session' : 'Semester'} Payment Window:
        </label>
        <div className={`grid gap-2 ${coursePeriods.length === 2 ? 'grid-cols-2' : 'grid-cols-4'}`}>
          {coursePeriods.map((period) => {
            const slot = (student.semesterFees || []).find(s => s.semester === period);
            const isSelected = selectedSemester === period;
            const isPaid = slot?.status === 'Paid';
            const isPartly = slot?.status === 'Partly Paid';

            return (
              <button
                type="button"
                key={period}
                onClick={() => handleSemesterChange(period)}
                className={`p-3 rounded-2xl border text-left transition-all relative ${
                  isSelected
                    ? 'bg-accent border-accent text-accent-fg shadow-[0_6px_20px_rgba(0,0,0,0.5)]'
                    : 'bg-surface-2 border-line text-ink-3 hover:border-line-strong'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-bold text-xs">{period}</span>
                  <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold border ${
                    isPaid
                      ? isSelected ? 'bg-black/10 text-accent-fg border-black/15' : 'bg-ok/10 text-ok border-ok/25'
                      : isPartly
                      ? isSelected ? 'bg-black/10 text-accent-fg border-black/15' : 'bg-warn/10 text-warn border-warn/25'
                      : isSelected ? 'bg-black/10 text-accent-fg border-black/15' : 'bg-danger/10 text-danger border-danger/25'
                  }`}>
                    {slot?.status || 'Unpaid'}
                  </span>
                </div>
                <div className={`text-[10px] mt-1.5 ${isSelected ? 'text-accent-fg/70' : 'text-ink-3'}`}>
                  Due: <span className={`font-mono font-medium ${isSelected ? 'text-accent-fg' : 'text-ink'}`}>{slot && slot.totalFee > 0 ? formatCurrencyINR(slot.remainingAmount) : 'TBD'}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* EMI History for Selected Semester */}
      {emiCount > 0 && (
        <div className="bg-surface-2 p-4 rounded-[22px] border border-line space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-ink-2">
            <Receipt className="w-4 h-4 text-ink-2" strokeWidth={2.25} />
            Previous EMI Installments for {selectedSemester} ({emiCount} paid):
          </div>
          <div className="space-y-1.5">
            {semesterEmiHistory.map((inst, idx) => (
              <div key={inst.id || idx} className="flex items-center justify-between bg-surface p-2.5 rounded-xl border border-line text-[11px]">
                <div className="flex items-center gap-2">
                  <span className="px-1.5 py-0.5 rounded-lg bg-surface-2 text-ink-2 font-bold text-[10px]">EMI #{inst.installmentNo || idx + 1}</span>
                  <span className="text-ink-3 font-mono">{inst.date}</span>
                  <span className="text-ink-2">{inst.mode}</span>
                </div>
                <span className="font-bold text-ink-2">{formatCurrencyINR(inst.amount)}</span>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between pt-1.5 border-t border-line text-[11px]">
            <span className="text-ink-3">Total Paid via EMIs so far:</span>
            <span className="font-bold text-ink-2">{formatCurrencyINR(emiTotalPaid)} of {formatCurrencyINR(currentSemSlot.totalFee)}</span>
          </div>
        </div>
      )}

      {/* Payment Form */}
      <form onSubmit={handleSubmit} className="space-y-5 text-xs">
        {submitError && (
          <div className="bg-danger/12 border border-danger/30 text-danger rounded-2xl p-3.5 flex items-start gap-2 text-xs font-semibold">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={2.25} />
            <span>{submitError}</span>
          </div>
        )}

        {/* Quick Option: Full Sem vs Custom Installment */}
        <div className="bg-surface-2 p-4 rounded-[22px] border border-line flex items-center justify-between gap-2">
          <div>
            <div className="font-semibold text-ink">{selectedSemester} Fee: {currentSemSlot.totalFee > 0 ? formatCurrencyINR(currentSemSlot.totalFee) : 'NIL / TBD'}</div>
            <div className="text-[11px] text-ink-3">Current {student.course === 'JBT' ? 'Session' : 'Semester'} Remaining: <span className="text-ink-2 font-bold">{currentSemSlot.totalFee > 0 ? formatCurrencyINR(currentSemSlot.remainingAmount) : 'TBD'}</span></div>
          </div>
          {currentSemSlot.remainingAmount > 0 && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setAmount(currentSemSlot.remainingAmount)}
                className="px-3.5 py-2 rounded-2xl bg-surface-3 hover:bg-white/[0.12] text-ink-2 hover:text-ink border border-line text-xs font-bold cursor-pointer transition-colors"
              >
                1-Click Full {student.course === 'JBT' ? 'Session' : 'Sem'} Payment ({formatCurrencyINR(currentSemSlot.remainingAmount)})
              </button>
            </div>
          )}
        </div>

        {/* Payment Mode Selector */}
        <div>
          <label className="block text-ink-2 font-medium mb-2">Payment Method</label>
          <div className="grid grid-cols-5 gap-2.5">
            {(['UPI', 'Cash', 'NEFT', 'Cheque', 'Demand Draft'] as PaymentMode[]).map((mode) => (
              <button
                type="button"
                key={mode}
                onClick={() => handleModeChange(mode)}
                className={`py-2.5 px-2 rounded-2xl font-semibold border transition-all text-center cursor-pointer ${
                  paymentMode === mode
                    ? 'bg-accent border-accent text-accent-fg shadow-[0_6px_20px_rgba(0,0,0,0.5)]'
                    : 'bg-surface-2 border-line text-ink-3 hover:border-line-strong hover:text-ink'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        {/* Amount & Discount Inputs */}
        <div className="grid grid-cols-2 gap-5">
          <div>
            <label className="block text-ink-2 font-medium mb-2">Amount to Collect (₹)</label>
            <div className="relative">
              <input
                type="number"
                min={1}
                max={currentSemSlot.remainingAmount || 19500}
                value={amount}
                onChange={(e) => setAmount(Number(e.target.value))}
                required
                className="w-full bg-surface-2 border border-line rounded-2xl px-3.5 py-2.5 text-ink font-bold text-sm tabular-nums focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all"
              />
              <button
                type="button"
                onClick={() => setAmount(currentSemSlot.remainingAmount)}
                className="absolute right-2 top-2 px-2 py-1 rounded-xl bg-surface-3 text-ink-2 hover:text-ink hover:bg-white/[0.12] text-[10px] font-bold border border-line cursor-pointer"
              >
                Full {student.course === 'JBT' ? 'Session' : 'Sem'}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-ink-2 font-medium mb-2">Scholarship / Concession (₹)</label>
            <input
              type="number"
              min={0}
              value={discount}
              onChange={(e) => setDiscount(Number(e.target.value))}
              placeholder="0"
              className="w-full bg-surface-2 border border-line rounded-2xl px-3.5 py-2.5 text-ink font-bold text-sm tabular-nums placeholder-muted focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all"
            />
          </div>
        </div>

        {/* Reference & Remarks */}
        <div className="grid grid-cols-2 gap-5">
          <div>
            <label className="block text-ink-2 font-medium mb-2">Transaction Ref / Cheque No.</label>
            <input
              type="text"
              value={transactionRef}
              onChange={(e) => setTransactionRef(e.target.value)}
              required
              className="w-full bg-surface-2 border border-line rounded-2xl px-3.5 py-2.5 text-ink font-mono text-sm focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all"
            />
          </div>

          <div>
            <label className="block text-ink-2 font-medium mb-2">Remark / Purpose</label>
            <input
              type="text"
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
              required
              placeholder={`e.g. ${selectedSemester} Installment Fee`}
              className="w-full bg-surface-2 border border-line rounded-2xl px-3.5 py-2.5 text-ink text-sm placeholder-muted focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all"
            />
          </div>
        </div>

        {/* UPI Live QR Button if UPI Mode selected */}
        {paymentMode === 'UPI' && (
          <div className="bg-surface-2 border border-line rounded-2xl p-4 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <QrCode className="w-5 h-5 text-ink-2" strokeWidth={2.25} />
              <span className="text-ink-2 font-medium">Generate Dynamic Payment QR ({selectedSemester})</span>
            </div>
            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              className="px-3.5 py-2 rounded-2xl bg-accent hover:bg-white text-accent-fg font-semibold text-xs flex items-center gap-1.5 cursor-pointer shadow-[0_4px_14px_rgba(0,0,0,0.45)]"
            >
              <QrCode className="w-3.5 h-3.5" strokeWidth={2.25} /> Show QR
            </button>
          </div>
        )}

        {/* Next EMI Number Preview */}
        <div className="bg-surface-2 p-3.5 rounded-2xl border border-line flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-ink-2" strokeWidth={2.25} />
            <span className="text-ink-2">This will be recorded as <strong className="text-ink-2">EMI #{emiCount + 1}</strong> for {selectedSemester}</span>
          </div>
          <span className="text-ink-3">
            After payment: <strong className="text-ink-2">{formatCurrencyINR(calculatedSemRemainingAfterPayment)} pending</strong>
          </span>
        </div>

        {/* Post-Payment Calculated Preview */}
        <div className="bg-surface-2 p-4 rounded-2xl border border-line flex items-center justify-between text-xs">
          <div>
            <span className="text-ink-3 block font-medium">{selectedSemester} Balance After Payment:</span>
            <span className="font-bold text-sm text-ink-2 tabular-nums">
              {formatCurrencyINR(calculatedSemRemainingAfterPayment)}
            </span>
          </div>
          <div className="text-right">
            <span className="text-ink-3 block font-medium">Overall 2-Yr Balance:</span>
            <span className={`font-bold text-sm tabular-nums ${calculatedTotalRemainingAfterPayment === 0 ? 'text-ok' : 'text-ink'}`}>
              {formatCurrencyINR(calculatedTotalRemainingAfterPayment)}
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-line">
          <button
            type="button"
            onClick={onBack}
            className="px-4 py-2.5 rounded-2xl bg-surface-2 hover:bg-surface-3 border border-line hover:border-line-strong text-ink-2 hover:text-ink font-semibold cursor-pointer transition-all"
          >
            Back to Search
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-5 py-2.5 rounded-2xl bg-accent hover:bg-white text-accent-fg font-bold shadow-[0_6px_20px_rgba(0,0,0,0.5)] flex items-center gap-2 cursor-pointer disabled:opacity-60 transition-all"
          >
            <CheckCircle2 className="w-4 h-4" strokeWidth={2.25} />
            {isSubmitting ? 'Processing...' : 'Confirm & Print Receipt'}
          </button>
        </div>
      </form>

      {/* Dynamic UPI QR Modal overlay */}
      {showQrModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-surface border border-line rounded-[22px] p-6 max-w-sm w-full text-center space-y-4 relative">
            <button
              onClick={() => setShowQrModal(false)}
              className="absolute right-4 top-4 p-2 rounded-xl bg-surface-2 border border-line text-ink-3 hover:text-ink cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={2.25} />
            </button>
            <h3 className="text-lg font-bold text-ink">Scan & Pay via UPI</h3>
            <p className="text-xs text-ink-3">GPay, PhonePe, Paytm, BHIM</p>

            <div className="bg-white p-4 rounded-2xl inline-block border-4 border-line-strong shadow-[0_16px_40px_rgba(0,0,0,0.6)]">
              {/* SVG QR Code Simulation */}
              <svg className="w-48 h-48 mx-auto" viewBox="0 0 100 100">
                <rect width="100" height="100" fill="white" />
                {/* Position detection patterns */}
                <rect x="5" y="5" width="30" height="30" fill="black" />
                <rect x="10" y="10" width="20" height="20" fill="white" />
                <rect x="15" y="15" width="10" height="10" fill="black" />

                <rect x="65" y="5" width="30" height="30" fill="black" />
                <rect x="70" y="10" width="20" height="20" fill="white" />
                <rect x="75" y="15" width="10" height="10" fill="black" />

                <rect x="5" y="65" width="30" height="30" fill="black" />
                <rect x="10" y="70" width="20" height="20" fill="white" />
                <rect x="15" y="75" width="10" height="10" fill="black" />

                {/* Random grid data pattern */}
                <rect x="40" y="10" width="15" height="10" fill="black" />
                <rect x="45" y="25" width="10" height="10" fill="black" />
                <rect x="10" y="45" width="25" height="10" fill="black" />
                <rect x="45" y="45" width="20" height="20" fill="black" />
                <rect x="70" y="45" width="20" height="10" fill="black" />
                <rect x="40" y="70" width="25" height="20" fill="black" />
                <rect x="70" y="70" width="20" height="20" fill="black" />
              </svg>
            </div>

            <div className="space-y-1 text-xs">
              <p className="font-bold text-ink-2 text-sm">{formatCurrencyINR(amount)}</p>
              <p className="text-ink-3 font-mono text-[11px]">{student.name} ({student.registrationNo})</p>
            </div>

            <button
              onClick={() => setShowQrModal(false)}
              className="w-full py-2.5 bg-accent hover:bg-white text-accent-fg rounded-2xl text-xs font-semibold cursor-pointer"
            >
              Close QR Code
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
