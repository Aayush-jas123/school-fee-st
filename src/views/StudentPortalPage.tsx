import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { PaymentRecord, SemesterFeeSlot, Student, StudentLoginState } from '../types/feeSystem';
import { buildPeriodFeeSlots } from '../types/feeSystem';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Printer,
  ReceiptText,
  ShieldCheck,
  User,
  Wallet,
} from 'lucide-react';
import { INSTITUTION_CONFIG } from '../config/institutionConfig';
import { PORTAL_THEME } from '../theme/portalTheme';
import { formatCurrencyINR } from '../utils/exportUtils';
import { PrintableReceipt } from '../components/PrintableReceipt';
import { describeStudentAccess, formatPortalTimestamp, normalizeMobile } from '../utils/studentAuth';

interface StudentPortalPageProps {
  student: Student;
  onLogout: () => void;
  logoutLabel?: string;
  /** Staff-side inspection of exactly what a student sees: no credential form. */
  previewMode?: boolean;
  loginState?: StudentLoginState | null;
  onChangePassword?: (current: string, next: string) => Promise<{ ok: boolean; message: string }>;
}

const STATUS_PILL: Record<string, string> = {
  Paid: 'bg-ok/10 text-ok border-ok/25',
  'Partly Paid': 'bg-warn/10 text-warn border-warn/25',
  Unpaid: 'bg-danger/10 text-danger border-danger/25',
  Overdue: 'bg-danger/10 text-danger border-danger/25',
};

const StatusPill: React.FC<{ status: string; small?: boolean }> = ({ status, small = false }) => (
  <span
    className={`inline-flex items-center gap-1.5 rounded-full border font-bold ${
      small ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs'
    } ${STATUS_PILL[status] || 'bg-surface-2 text-ink-3 border-line'}`}
  >
    {status}
  </span>
);

const DetailRow: React.FC<{ label: string; value?: string | null; mono?: boolean }> = ({ label, value, mono }) => (
  <div className="flex items-start justify-between gap-4 py-2 border-b border-line/60 last:border-b-0">
    <span className="text-[11px] font-semibold uppercase tracking-wider text-muted shrink-0">{label}</span>
    <span className={`text-xs text-ink-2 text-right break-words ${mono ? 'font-mono' : 'font-semibold text-ink'}`}>
      {value && value.trim() && value !== '0' ? value : 'Not on record'}
    </span>
  </div>
);

/**
 * Self-service view for a single admitted student.
 * Deliberately rendered outside the staff shell (no sidebar, no course picker) and
 * given exactly one student object, so no other record can reach this screen.
 */
export const StudentPortalPage: React.FC<StudentPortalPageProps> = ({
  student,
  onLogout,
  logoutLabel = 'Sign out',
  previewMode = false,
  loginState = null,
  onChangePassword,
}) => {
  const { classes } = PORTAL_THEME;

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [notice, setNotice] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [receiptPayment, setReceiptPayment] = useState<PaymentRecord | null>(null);

  const effectiveFee = Math.max(0, student.totalFees - (student.discountAmount || 0));

  const periodSlots: SemesterFeeSlot[] = useMemo(() => {
    return student.semesterFees && student.semesterFees.length > 0
      ? student.semesterFees
      : buildPeriodFeeSlots(student.course, effectiveFee, student.paidTillNow);
  }, [student.semesterFees, student.course, effectiveFee, student.paidTillNow]);

  const payments = useMemo(() => {
    return [...(student.paymentHistory || [])].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
    );
  }, [student.paymentHistory]);

  const access = describeStudentAccess(student, loginState);
  const mobileDigits = normalizeMobile(student.phone);

  const handleSubmitPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    if (!onChangePassword) return;
    if (newPassword !== confirmPassword) {
      setNotice({ tone: 'error', text: 'New password and confirmation do not match.' });
      return;
    }
    setIsSaving(true);
    const result = await onChangePassword(currentPassword, newPassword);
    setNotice({ tone: result.ok ? 'ok' : 'error', text: result.message });
    if (result.ok) {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    }
    setIsSaving(false);
  };

  const breakdownRows: Array<[string, number]> = [
    ['Tuition Fee', student.feeBreakdown?.tuitionFee || 0],
    ['Admission Fee', student.feeBreakdown?.admissionFee || 0],
    ['Examination Fee', student.feeBreakdown?.examFee || 0],
    ['Library Fee', student.feeBreakdown?.libraryFee || 0],
    ['Development Fee', student.feeBreakdown?.developmentFee || 0],
    ['Laboratory Fee', student.feeBreakdown?.labFee || 0],
  ];

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col font-sans antialiased">
      {/* Portal Header */}
      <header className="sticky top-0 z-30 bg-canvas/90 backdrop-blur-xl border-b border-line px-4 md:px-8 py-3.5">
        <div className="mx-auto max-w-[1180px] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-[13px] bg-accent flex items-center justify-center text-accent-fg shrink-0">
              <GraduationCap className="w-[18px] h-[18px]" strokeWidth={2.25} />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-ink leading-tight truncate">{INSTITUTION_CONFIG.name}</h2>
              <p className="text-[10px] text-muted font-semibold uppercase tracking-[0.14em]">Student Fee Portal</p>
            </div>
          </div>

          <div className="flex items-center gap-3 min-w-0">
            <div className="hidden sm:block text-right min-w-0">
              <p className="text-xs font-bold text-ink truncate">{student.name}</p>
              <p className="text-[10px] text-muted font-mono truncate">{student.registrationNo}</p>
            </div>
            <button
              onClick={onLogout}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-surface-2 hover:bg-surface-3 border border-line hover:border-line-strong text-ink-2 text-xs font-semibold transition-all cursor-pointer"
            >
              {previewMode ? <ShieldCheck className="w-4 h-4" /> : <LogOut className="w-4 h-4" />}
              <span>{logoutLabel}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Staff preview banner */}
      {previewMode && (
        <div className="bg-surface-2 border-b border-line px-4 md:px-8 py-2.5">
          <p className="mx-auto max-w-[1180px] text-[11px] font-semibold text-ink-2 flex items-center gap-2">
            <Eye className="w-3.5 h-3.5 text-ink-3 shrink-0" />
            Previewing as {student.name} — this is exactly what the student sees, and it is read-only for staff.
          </p>
        </div>
      )}

      <main className="flex-1 px-4 md:px-8 py-6 md:py-8 space-y-8 mx-auto w-full max-w-[1180px]">
        {/* Greeting */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          <h1 className="text-xl md:text-2xl font-bold text-ink tracking-tight">
            {student.name} — {student.course} {student.session}
          </h1>
          <p className={`text-xs ${classes.mutedText} mt-1.5`}>
            Your fee statement, payment history and outstanding balance. Only your own records are shown here.
          </p>
        </motion.div>

        {/* Summary cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-surface border border-line rounded-[22px] p-5">
            <div className="flex items-center gap-2 text-ink-3">
              <Wallet className="w-4 h-4" strokeWidth={2.25} />
              <p className="text-[10px] font-bold uppercase tracking-[0.14em]">Total Sanctioned Fee</p>
            </div>
            <p className="text-xl font-bold text-ink mt-3 tracking-tight">{formatCurrencyINR(effectiveFee)}</p>
            <p className="text-[10px] text-muted mt-1">
              {student.discountAmount ? `After ${formatCurrencyINR(student.discountAmount)} concession` : 'Gross program fee'}
            </p>
          </div>

          <div className="bg-surface border border-line rounded-[22px] p-5">
            <div className="flex items-center gap-2 text-ink-3">
              <CheckCircle2 className="w-4 h-4" strokeWidth={2.25} />
              <p className="text-[10px] font-bold uppercase tracking-[0.14em]">Paid To Date</p>
            </div>
            <p className="text-xl font-bold text-ink mt-3 tracking-tight">{formatCurrencyINR(student.paidTillNow)}</p>
            <p className="text-[10px] text-muted mt-1">
              {payments.length > 0 ? `${payments.length} payment${payments.length > 1 ? 's' : ''} recorded` : 'No payments recorded yet'}
            </p>
          </div>

          <div className="bg-surface border border-line rounded-[22px] p-5">
            <div className="flex items-center gap-2 text-ink-3">
              <AlertCircle className="w-4 h-4" strokeWidth={2.25} />
              <p className="text-[10px] font-bold uppercase tracking-[0.14em]">Outstanding Balance</p>
            </div>
            <p className="text-xl font-bold text-ink mt-3 tracking-tight">{formatCurrencyINR(student.remainingFees)}</p>
            <div className="mt-2">
              <StatusPill status={student.feeStatus} small />
            </div>
          </div>

          <div className="bg-surface border border-line rounded-[22px] p-5">
            <div className="flex items-center gap-2 text-ink-3">
              <CalendarClock className="w-4 h-4" strokeWidth={2.25} />
              <p className="text-[10px] font-bold uppercase tracking-[0.14em]">Next Due Date</p>
            </div>
            <p className="text-xl font-bold text-ink mt-3 tracking-tight">{student.nextDueDate || 'Not scheduled'}</p>
            <p className="text-[10px] text-muted mt-1">
              Current: {student.currentSemester || student.semester || '—'}
            </p>
          </div>
        </div>

        {/* Profile & fee structure */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className={`${classes.card} p-6! md:p-7!`}>
            <div className="flex items-center gap-2 mb-4">
              <User className="w-4 h-4 text-ink-3" strokeWidth={2.25} />
              <h3 className="text-sm font-bold text-ink">My Details</h3>
            </div>
            <div className="bg-surface-2 border border-line rounded-2xl px-4 py-1">
              <DetailRow label="Student Name" value={student.name} />
              <DetailRow label="Father's Name" value={student.fatherName} />
              <DetailRow label="Registration No" value={student.registrationNo} mono />
              <DetailRow label="Roll No" value={student.rollNo} mono />
              <DetailRow label="Program" value={student.course} />
              <DetailRow label="Stream" value={student.stream} />
              <DetailRow label="Seat Type" value={student.seatType} />
              <DetailRow label="Category" value={student.category} />
              <DetailRow label="Academic Session" value={student.session} />
              <DetailRow label="Current Period" value={student.currentSemester || student.semester} />
              <DetailRow label="Email" value={student.email} />
              <DetailRow label="Registered Mobile" value={student.phone} mono />
              <DetailRow label="Address" value={student.address} />
            </div>
            <div className="flex flex-wrap items-center gap-4 mt-4 text-[10px] text-muted font-medium">
              <span className="inline-flex items-center gap-1.5"><Mail className="w-3.5 h-3.5" /> {student.email || 'No email on record'}</span>
              <span className="inline-flex items-center gap-1.5"><Phone className="w-3.5 h-3.5" /> {mobileDigits || 'No mobile on record'}</span>
              <span className="inline-flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5" /> {student.address || 'No address on record'}</span>
            </div>
          </section>

          <section className={`${classes.card} p-6! md:p-7!`}>
            <div className="flex items-center gap-2 mb-4">
              <ReceiptText className="w-4 h-4 text-ink-3" strokeWidth={2.25} />
              <h3 className="text-sm font-bold text-ink">My Fee Structure</h3>
            </div>
            <div className="bg-surface-2 border border-line rounded-2xl px-4 py-1">
              {breakdownRows.map(([label, amount]) => (
                <DetailRow key={label} label={label} value={amount > 0 ? formatCurrencyINR(amount) : '—'} />
              ))}
              <DetailRow
                label="Concession / Scholarship"
                value={student.discountAmount ? `- ${formatCurrencyINR(student.discountAmount)}` : '—'}
              />
            </div>
            <div className="mt-4 flex items-center justify-between bg-surface-3 border border-line-strong rounded-2xl px-4 py-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-ink-2">Net Payable</span>
              <span className="text-base font-bold text-ink">{formatCurrencyINR(effectiveFee)}</span>
            </div>
            {student.scholarshipApplied && (
              <p className="text-[10px] text-muted mt-3">Concession applied under {student.scholarshipApplied}.</p>
            )}
          </section>
        </div>

        {/* Period-wise dues */}
        <section className={`${classes.card} p-6! md:p-7!`}>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-ink-3" strokeWidth={2.25} />
              <h3 className="text-sm font-bold text-ink">
                {student.course === 'JBT' ? 'Session-wise Dues' : 'Semester-wise Dues'}
              </h3>
            </div>
            <span className={classes.tagBadge}>
              {student.remainingFees > 0 ? `${formatCurrencyINR(student.remainingFees)} pending` : 'All dues cleared'}
            </span>
          </div>

          <div className="overflow-x-auto -mx-2 px-2">
            <table className="w-full text-xs border-collapse min-w-[620px]">
              <thead>
                <tr className="text-left text-[10px] font-bold uppercase tracking-wider text-muted border-b border-line">
                  <th className="py-2.5 pr-3">Period</th>
                  <th className="py-2.5 pr-3">Year</th>
                  <th className="py-2.5 pr-3 text-right">Payable</th>
                  <th className="py-2.5 pr-3 text-right">Paid</th>
                  <th className="py-2.5 pr-3 text-right">Balance</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5 text-right">Due Date</th>
                </tr>
              </thead>
              <tbody>
                {periodSlots.map((slot) => (
                  <tr key={slot.semester} className="border-b border-line/60 last:border-b-0">
                    <td className="py-3 pr-3 font-bold text-ink">{slot.semester}</td>
                    <td className="py-3 pr-3 text-ink-3">{slot.year}</td>
                    <td className="py-3 pr-3 text-right font-mono text-ink-2">
                      {slot.totalFee > 0 ? formatCurrencyINR(slot.totalFee) : '—'}
                    </td>
                    <td className="py-3 pr-3 text-right font-mono text-ink-2">{formatCurrencyINR(slot.paidAmount)}</td>
                    <td className="py-3 pr-3 text-right font-mono font-bold text-ink">
                      {slot.remainingAmount > 0 ? formatCurrencyINR(slot.remainingAmount) : '—'}
                    </td>
                    <td className="py-3 pr-3"><StatusPill status={slot.status} small /></td>
                    <td className="py-3 text-right text-ink-3 font-mono">{slot.dueDate || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Payment history */}
        <section className={`${classes.card} p-6! md:p-7!`}>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <Printer className="w-4 h-4 text-ink-3" strokeWidth={2.25} />
              <h3 className="text-sm font-bold text-ink">Previous Payments</h3>
            </div>
            <span className={classes.tagBadge}>
              {payments.length} receipt{payments.length === 1 ? '' : 's'} • {formatCurrencyINR(student.paidTillNow)} collected
            </span>
          </div>

          {payments.length === 0 ? (
            <div className="bg-surface-2 border border-line rounded-2xl p-6 text-center">
              <p className="text-xs font-semibold text-ink-2">No payments recorded yet</p>
              <p className={`text-[11px] ${classes.mutedText} mt-1.5`}>
                Your receipts will appear here once the accounts office records a payment.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto -mx-2 px-2">
              <table className="w-full text-xs border-collapse min-w-[760px]">
                <thead>
                  <tr className="text-left text-[10px] font-bold uppercase tracking-wider text-muted border-b border-line">
                    <th className="py-2.5 pr-3">Receipt No</th>
                    <th className="py-2.5 pr-3">Date</th>
                    <th className="py-2.5 pr-3 text-right">Amount</th>
                    <th className="py-2.5 pr-3">Mode</th>
                    <th className="py-2.5 pr-3">Reference</th>
                    <th className="py-2.5 pr-3">Period</th>
                    <th className="py-2.5 text-right">Receipt</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((payment) => (
                    <tr key={payment.id} className="border-b border-line/60 last:border-b-0 align-top">
                      <td className="py-3 pr-3 font-mono font-bold text-ink">
                        {payment.id}
                        {payment.installmentNo ? (
                          <span className="block text-[10px] text-muted font-sans font-semibold">
                            Installment #{payment.installmentNo}
                          </span>
                        ) : null}
                      </td>
                      <td className="py-3 pr-3 text-ink-2 font-mono">{payment.date}</td>
                      <td className="py-3 pr-3 text-right font-mono font-bold text-ink">{formatCurrencyINR(payment.amount)}</td>
                      <td className="py-3 pr-3 text-ink-2">{payment.mode}</td>
                      <td className="py-3 pr-3 text-ink-3 font-mono break-all">{payment.transactionRef || '—'}</td>
                      <td className="py-3 pr-3 text-ink-2">{payment.targetSemester || '—'}</td>
                      <td className="py-3 text-right">
                        <button
                          onClick={() => setReceiptPayment(payment)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-2 hover:bg-surface-3 border border-line hover:border-line-strong text-ink-2 text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer"
                        >
                          <ReceiptText className="w-3.5 h-3.5" /> View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Credentials */}
        <section className={`${classes.card} p-6! md:p-7!`}>
          <div className="flex items-center gap-2 mb-1.5">
            <KeyRound className="w-4 h-4 text-ink-3" strokeWidth={2.25} />
            <h3 className="text-sm font-bold text-ink">{previewMode ? 'Credential Status' : 'Portal Password'}</h3>
          </div>

          {previewMode || !onChangePassword ? (
            <div className="bg-surface-2 border border-line rounded-2xl px-4 py-1 mt-4">
              <DetailRow label="Access" value={access.label} />
              <DetailRow
                label="Password Changed"
                value={loginState?.passwordChangedAt ? formatPortalTimestamp(loginState.passwordChangedAt) : 'Still using the mobile number'}
              />
              <DetailRow label="Last Sign-in" value={formatPortalTimestamp(loginState?.lastLoginAt)} />
              <DetailRow label="Total Sign-ins" value={String(loginState?.loginCount ?? 0)} />
            </div>
          ) : (
            <>
              <p className={`text-[11px] ${classes.mutedText} mb-4`}>
                {loginState?.customPassword
                  ? 'You have set your own password. Changing it here signs out nobody else.'
                  : `Your first password is the mobile number registered with the college${mobileDigits.length === 10 ? ` (ending ••••${mobileDigits.slice(-4)})` : ''}. Set your own below — it must be 6 to 32 characters and cannot be your mobile number.`}
              </p>

              <form onSubmit={handleSubmitPassword} className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                <div>
                  <label className={classes.inputLabel}>Current Password</label>
                  <div className="relative group">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-muted group-focus-within:text-ink transition-colors">
                      <Lock className="w-4 h-4" />
                    </div>
                    <input
                      type={showCurrent ? 'text' : 'password'}
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      autoComplete="current-password"
                      placeholder="Existing password"
                      className={`${classes.input} pl-11! pr-11!`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrent(!showCurrent)}
                      className="absolute inset-y-0 right-0 pr-4 flex items-center text-muted hover:text-ink transition-colors cursor-pointer"
                      aria-label={showCurrent ? 'Hide password' : 'Show password'}
                    >
                      {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className={classes.inputLabel}>New Password</label>
                  <div className="relative group">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-muted group-focus-within:text-ink transition-colors">
                      <KeyRound className="w-4 h-4" />
                    </div>
                    <input
                      type={showNew ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      autoComplete="new-password"
                      placeholder="6 to 32 characters"
                      className={`${classes.input} pl-11! pr-11!`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowNew(!showNew)}
                      className="absolute inset-y-0 right-0 pr-4 flex items-center text-muted hover:text-ink transition-colors cursor-pointer"
                      aria-label={showNew ? 'Hide password' : 'Show password'}
                    >
                      {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className={classes.inputLabel}>Confirm New Password</label>
                    <input
                      type={showNew ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      autoComplete="new-password"
                      placeholder="Repeat it once"
                      className={`${classes.input} pl-4! pr-4!`}
                    />
                  </div>
                  <button type="submit" disabled={isSaving} className={`${classes.primaryBtn} py-3! text-xs!`}>
                    {isSaving ? 'Updating...' : 'Update Password'}
                  </button>
                </div>
              </form>

              <AnimatePresence>
                {notice && (
                  <motion.p
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className={`mt-4 text-[11px] font-semibold ${notice.tone === 'ok' ? 'text-ok' : 'text-danger'}`}
                  >
                    {notice.text}
                  </motion.p>
                )}
              </AnimatePresence>
            </>
          )}
        </section>

        <p className="text-center text-[10px] text-muted pb-2">
          Queries about these entries must be raised at the {INSTITUTION_CONFIG.shortName} accounts office •
          {' '}{INSTITUTION_CONFIG.contact.helpline}
        </p>
      </main>

      {/* The student's own receipt, opened from the payment history */}
      <AnimatePresence>
        {receiptPayment && (
          <PrintableReceipt
            student={student}
            payment={receiptPayment}
            viewer="student"
            onClose={() => setReceiptPayment(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default StudentPortalPage;
