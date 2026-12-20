import React, { useState } from 'react';
import type { Student } from '../types/feeSystem';
import { X, BellRing, Send, Printer, MessageSquare, Mail, Phone } from 'lucide-react';
import { formatCurrencyINR } from '../utils/exportUtils';

interface FeeReminderModalProps {
  student: Student | null;
  onClose: () => void;
  onReminderSent: (updatedStudent: Student, channel: 'WhatsApp' | 'Email' | 'SMS' | 'Printed Notice') => void;
}

export const FeeReminderModal: React.FC<FeeReminderModalProps> = ({
  student,
  onClose,
  onReminderSent,
}) => {
  const [channel, setChannel] = useState<'WhatsApp' | 'Email' | 'SMS' | 'Printed Notice'>('WhatsApp');
  const [customLateFee, setCustomLateFee] = useState<number>(500);
  const [graceDays, setGraceDays] = useState<number>(7);
  const [showPrintDemandNotice, setShowPrintDemandNotice] = useState<boolean>(false);
  const [broadcastSent, setBroadcastSent] = useState<boolean>(false);

  if (!student) return null;

  const totalPayableWithLateFee = student.remainingFees + customLateFee;

  const getNoticeMessage = () => {
    return `OFFICIAL FEE NOTICE: Dear ${student.name} (${student.registrationNo}), your outstanding tuition fee balance for the ${student.course} program is ${formatCurrencyINR(student.remainingFees)}. A late fee penalty of ${formatCurrencyINR(customLateFee)} applies after ${graceDays} days. Please clear your dues at the earliest via online UPI or accounts branch to avoid registration suspension. - College Accounts Dept.`;
  };

  const handleSendReminder = () => {
    setBroadcastSent(true);

    const updatedStudent: Student = {
      ...student,
      lastReminderSent: new Date().toISOString().split('T')[0],
    };

    setTimeout(() => {
      onReminderSent(updatedStudent, channel);
      setBroadcastSent(false);
      onClose();
    }, 600);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fadeIn">
      <div className="bg-surface border border-line rounded-[22px] max-w-xl w-full p-6 md:p-7 shadow-[0_30px_80px_rgba(0,0,0,0.7)] overflow-hidden text-ink relative">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line pb-5 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[14px] bg-white/[0.06] border border-line text-ink flex items-center justify-center font-bold shrink-0">
              <BellRing className="w-5 h-5" strokeWidth={2.25} />
            </div>
            <div>
              <h2 className="text-xl font-bold text-ink tracking-tight">Fee Reminder & Demand Notice</h2>
              <p className="text-xs text-ink-3">Send instant reminder or print formal letter</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2.5 rounded-2xl bg-surface-2 border border-line text-ink-3 hover:text-ink hover:bg-surface-3 hover:border-line-strong transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={2.25} />
          </button>
        </div>

        {/* Student Alert Box */}
        <div className="bg-surface-2 border border-line rounded-2xl p-4 mb-6 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-bold text-ink text-sm">{student.name} ({student.course})</span>
            <span className={`px-2.5 py-0.5 rounded-full font-bold uppercase text-[10px] border ${
              student.feeStatus === 'Paid'
                ? 'bg-ok/10 text-ok border-ok/25'
                : student.feeStatus === 'Partly Paid'
                ? 'bg-warn/10 text-warn border-warn/25'
                : 'bg-danger/10 text-danger border-danger/25'
            }`}>
              {student.feeStatus}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs text-ink-3">
            <span>Outstanding Dues:</span>
            <strong className="text-ink-2 font-bold text-sm">{formatCurrencyINR(student.remainingFees)}</strong>
          </div>
          <div className="flex items-center justify-between text-xs text-ink-3">
            <span>Contact Phone:</span>
            <span className="font-mono text-ink">{student.phone}</span>
          </div>
        </div>

        {/* Channel Selection */}
        <div className="space-y-4 text-xs">
          <div>
            <label className="block text-ink-2 font-medium mb-1.5">Notification Method</label>
            <div className="grid grid-cols-4 gap-2">
              {[
                { name: 'WhatsApp', icon: MessageSquare, color: 'text-ink-2' },
                { name: 'Email', icon: Mail, color: 'text-ink-2' },
                { name: 'SMS', icon: Phone, color: 'text-ink-2' },
                { name: 'Printed Notice', icon: Printer, color: 'text-ink-2' }
              ].map((c) => {
                const IconComponent = c.icon;
                return (
                  <button
                    type="button"
                    key={c.name}
                    onClick={() => {
                      setChannel(c.name as any);
                      if (c.name === 'Printed Notice') setShowPrintDemandNotice(true);
                    }}
                    className={`p-3.5 rounded-2xl border flex flex-col items-center gap-1.5 transition-all text-center ${
                      channel === c.name
                        ? 'bg-accent border-accent text-accent-fg shadow-[0_6px_20px_rgba(0,0,0,0.5)]'
                        : 'bg-surface-2 border-line text-ink-3 hover:border-line-strong'
                    }`}
                  >
                    <IconComponent className={`w-5 h-5 ${channel === c.name ? 'text-accent-fg' : c.color}`} strokeWidth={2.25} />
                    <span className="font-bold text-[11px]">{c.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Late Penalty & Grace Days Config */}
          <div className="grid grid-cols-2 gap-5">
            <div>
              <label className="block text-ink-2 font-medium mb-2">Late Penalty Fine (₹)</label>
              <input
                type="number"
                min={0}
                value={customLateFee}
                onChange={(e) => setCustomLateFee(Number(e.target.value))}
                className="w-full bg-surface-2 border border-line rounded-2xl px-3.5 py-2.5 text-ink font-bold tabular-nums focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all"
              />
            </div>
            <div>
              <label className="block text-ink-2 font-medium mb-2">Grace Period (Days)</label>
              <input
                type="number"
                min={1}
                value={graceDays}
                onChange={(e) => setGraceDays(Number(e.target.value))}
                className="w-full bg-surface-2 border border-line rounded-2xl px-3.5 py-2.5 text-ink font-bold tabular-nums focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all"
              />
            </div>
          </div>

          {/* Message Preview Box */}
          <div>
            <label className="block text-ink-2 font-medium mb-2">Generated Message Template</label>
            <div className="bg-surface-2 p-4 rounded-2xl border border-line text-ink-2 text-[11px] leading-relaxed font-sans">
              {getNoticeMessage()}
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-between pt-4 border-t border-line">
            <button
              type="button"
              onClick={() => setShowPrintDemandNotice(true)}
              className="px-4 py-2.5 rounded-2xl bg-surface-2 hover:bg-surface-3 border border-line hover:border-line-strong text-ink-2 font-semibold flex items-center gap-1.5 cursor-pointer text-xs transition-all"
            >
              <Printer className="w-4 h-4" strokeWidth={2.25} /> Print Formal Demand Notice
            </button>

            <button
              type="button"
              onClick={handleSendReminder}
              disabled={broadcastSent}
              className="px-5 py-2.5 rounded-2xl bg-accent hover:bg-white text-accent-fg font-bold shadow-[0_6px_20px_rgba(0,0,0,0.5)] flex items-center gap-2 cursor-pointer text-xs transition-all"
            >
              <Send className="w-4 h-4" strokeWidth={2.25} />
              {broadcastSent ? 'Dispatching...' : `Broadcast ${channel}`}
            </button>
          </div>
        </div>

        {/* Printable Formal Demand Letter Overlay Modal */}
        {showPrintDemandNotice && (
          <div className="fixed inset-0 z-60 bg-black/90 flex items-center justify-center p-4">
            <div className="bg-surface text-ink-3 rounded-[22px] max-w-2xl w-full p-8 shadow-[0_30px_80px_rgba(0,0,0,0.7)] space-y-6 max-h-[90vh] overflow-y-auto relative print:p-0 print:shadow-none print-paper">
              <button
                onClick={() => setShowPrintDemandNotice(false)}
                className="absolute right-6 top-6 p-2 rounded-full bg-black/50 hover:bg-black/50 text-ink-2 print:hidden"
              >
                <X className="w-5 h-5" />
              </button>

              {/* College Letterhead */}
              <div className="text-center border-b-2 border-line-strong pb-4">
                <h1 className="text-2xl font-black text-ink uppercase tracking-wide">
                  SHANTI COLLEGE OF EDUCATION
                </h1>
                <p className="text-xs font-semibold text-ink-2 uppercase tracking-wider">
                  Approved by NCTE & Affiliated to State University
                </p>
                <p className="text-[11px] text-ink-2">
                  Institutional Campus, Education City, Haryana - 134109 • Accounts Wing
                </p>
              </div>

              <div className="flex justify-between items-center text-xs font-semibold text-ink-3">
                <span>Ref No: SCOE/ACCOUNTS/DEMAND/{new Date().getFullYear()}/{student.rollNo}</span>
                <span>Date: {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
              </div>

              <div className="text-center py-2 bg-surface-2 rounded-xl border border-line">
                <h2 className="text-sm font-black text-ink uppercase tracking-widest">
                  FORMAL NOTICE: OUTSTANDING TUITION FEE DEMAND
                </h2>
              </div>

              {/* Recipient Details */}
              <div className="text-xs space-y-1 bg-black/50 p-4 rounded-xl border border-line">
                <p><strong>To,</strong></p>
                <p className="font-bold text-sm text-ink-3">{student.name} S/D/O {student.fatherName}</p>
                <p>Registration No: <span className="font-mono">{student.registrationNo}</span> | Roll No: {student.rollNo}</p>
                <p>Course Program: <strong>{student.course} ({student.semester})</strong> | Session: {student.session}</p>
                <p>Address: {student.address}</p>
              </div>

              {/* Breakdown Table */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-ink-3 uppercase">Fee Dues Calculation</h3>
                <table className="w-full text-xs border-collapse border border-line">
                  <thead>
                    <tr className="bg-black/50 text-ink-3">
                      <th className="border border-line p-2 text-left">Description</th>
                      <th className="border border-line p-2 text-right">Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="border border-line p-2">Total Prescribed Program Annual Fee ({student.course})</td>
                      <td className="border border-line p-2 text-right">{formatCurrencyINR(student.totalFees)}</td>
                    </tr>
                    <tr>
                      <td className="border border-line p-2 text-ink-2">Less: Amount Received Till Date</td>
                      <td className="border border-line p-2 text-right text-ink-2">({formatCurrencyINR(student.paidTillNow)})</td>
                    </tr>
                    <tr>
                      <td className="border border-line p-2 font-bold text-ink">Net Outstanding Balance Fee</td>
                      <td className="border border-line p-2 text-right font-bold text-ink">{formatCurrencyINR(student.remainingFees)}</td>
                    </tr>
                    <tr>
                      <td className="border border-line p-2">Late Fee Fine Penalty (Grace Period {graceDays} Days)</td>
                      <td className="border border-line p-2 text-right">{formatCurrencyINR(customLateFee)}</td>
                    </tr>
                    <tr className="bg-surface-2 font-black text-ink text-sm">
                      <td className="border border-line p-2">TOTAL PAYABLE DEMAND AMOUNT</td>
                      <td className="border border-line p-2 text-right">{formatCurrencyINR(totalPayableWithLateFee)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Instructions & Signature */}
              <div className="text-[11px] text-ink-2 space-y-2">
                <p className="font-semibold text-ink-3">Important Instructions:</p>
                <ul className="list-disc pl-4 space-y-1">
                  <li>Please remit the total payable amount within <strong>{graceDays} days</strong> of receipt of this notice.</li>
                  <li>Payment can be made in Cash at College Accounts Window or via Online UPI / NEFT transfer.</li>
                  <li>Failure to clear fees may result in withholding of semester examination admit card.</li>
                </ul>
              </div>

              <div className="pt-8 flex justify-between items-end text-xs">
                <div>
                  <p className="font-bold text-ink-3">Verified By Accounts Dept.</p>
                  <p className="text-ink-2 text-[10px]">Official Institutional Seal</p>
                </div>
                <div className="text-center">
                  <div className="h-10 border-b border-line w-36 mb-1"></div>
                  <p className="font-bold text-ink-3">Finance Officer / Registrar</p>
                  <p className="text-ink-2 text-[10px]">Shanti College of Education</p>
                </div>
              </div>

              {/* Print Action Bar */}
              <div className="flex justify-end gap-3 pt-4 border-t border-line print:hidden">
                <button
                  onClick={() => window.print()}
                  className="px-6 py-2.5 bg-accent hover:bg-white text-accent-fg rounded-2xl font-bold text-xs flex items-center gap-2"
                >
                  <Printer className="w-4 h-4" strokeWidth={2.25} /> Print Demand Letter
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
