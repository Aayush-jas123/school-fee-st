import React, { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import type { Student, CourseType, SeatType, PeriodName, CourseFeeRule } from '../types/feeSystem';
import { getSeatTypesForCourse, getPeriodsForCourse, getPeriodYear, DEFAULT_ACADEMIC_SESSIONS } from '../types/feeSystem';
import { X, UserPlus, GraduationCap, BookOpen, CheckCircle2, Armchair, Lock } from 'lucide-react';
import { DEFAULT_FEE_RULES } from '../utils/storage';

interface AddStudentModalProps {
  onClose: () => void;
  onAddStudent: (newStudent: Student) => void;
  availableSessions?: string[];
  /** Program of the active portal: admissions cannot be filed under another course. */
  lockedCourse?: CourseType;
  /** Live fee rules of the active program, used to pre-fill the prescribed fee. */
  feeRules?: CourseFeeRule[];
}

export const AddStudentModal: React.FC<AddStudentModalProps> = ({ onClose, onAddStudent, availableSessions, lockedCourse, feeRules }) => {
  const [course, setCourse] = useState<CourseType>(lockedCourse ?? 'JBT');
  const [name, setName] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [category, setCategory] = useState<'General' | 'OBC' | 'SC' | 'ST'>('General');
  const [currentPeriod, setCurrentPeriod] = useState<PeriodName>('Session 1');
  const [session, setSession] = useState('2026-2027');
  const [address, setAddress] = useState('');
  const [initialPayment, setInitialPayment] = useState<number>(0);

  const [whatsappNo, setWhatsappNo] = useState('');
  const [stream, setStream] = useState<string>('Arts');
  const [rollNoInput, setRollNoInput] = useState('');
  const [seatType, setSeatType] = useState<SeatType>(lockedCourse === 'B.Ed' ? 'Normal' : 'Subsidised');

  // Available seat types for selected course
  const availableSeatTypes = useMemo(() => getSeatTypesForCourse(course), [course]);
  // Available periods for selected course
  const availablePeriods = useMemo(() => getPeriodsForCourse(course), [course]);

  // Pin the program whenever the portal is scoped to a single course
  React.useEffect(() => {
    if (lockedCourse) {
      setCourse(lockedCourse);
      setSeatType(lockedCourse === 'B.Ed' ? 'Normal' : 'Subsidised');
    }
  }, [lockedCourse]);

  // Reset currentPeriod when course changes
  React.useEffect(() => {
    const periods = getPeriodsForCourse(course);
    setCurrentPeriod(periods[0]);
  }, [course]);

  // Derive total fee from the live rule of the selected course + session + seat type
  const ruleSource = feeRules && feeRules.length > 0 ? feeRules : DEFAULT_FEE_RULES;
  const currentFeeRule =
    ruleSource.find((r) => r.course === course && r.session === session) ||
    ruleSource.find((r) => r.course === course) ||
    DEFAULT_FEE_RULES.find((r) => r.course === course) ||
    DEFAULT_FEE_RULES[0];
  const seatAdditional = currentFeeRule.seatTypeFees?.find((sf) => sf.seatType === seatType)?.additionalFee || 0;
  const categoryDiscount = currentFeeRule.scholarshipDiscounts?.[category] || 0;
  const defaultTotalFee = Math.max(0, currentFeeRule.tuitionFee + seatAdditional - categoryDiscount);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !fatherName || !phone) {
      alert('Please fill out student name, father name, and contact phone!');
      return;
    }

    const randNum = Math.floor(100 + Math.random() * 900);
    const regNo = `REG-2024-${course === 'JBT' ? 'JBT' : 'BED'}-${randNum}`;
    const rollNo = rollNoInput.trim() || `${course === 'JBT' ? 'JBT' : 'BED'}-24${randNum.toString().slice(-2)}`;

    const initialPaid = Math.min(initialPayment, defaultTotalFee);
    const remaining = Math.max(0, defaultTotalFee - initialPaid);
    const feeStatus = initialPaid >= defaultTotalFee ? 'Paid' : initialPaid > 0 ? 'Partly Paid' : 'Unpaid';

    const periodYear = getPeriodYear(currentPeriod);

    const newStudent: Student = {
      id: regNo,
      registrationNo: regNo,
      name,
      fatherName,
      phone,
      whatsappNo: whatsappNo || phone,
      stream,
      seatType,
      email: email || `${name.toLowerCase().replace(/\s+/g, '.')}@gmail.com`,
      course,
      semester: periodYear,
      currentSemester: currentPeriod,
      rollNo,
      session,
      totalFees: defaultTotalFee,
      paidTillNow: initialPaid,
      remainingFees: remaining,
      feeStatus,
      nextDueDate: '2026-10-15',
      address: address || 'Haryana, India',
      category,
      feeBreakdown: {
        tuitionFee: currentFeeRule.tuitionFee,
        admissionFee: currentFeeRule.admissionFee,
        examFee: currentFeeRule.examFee,
        libraryFee: currentFeeRule.libraryFee,
        developmentFee: currentFeeRule.developmentFee,
        labFee: currentFeeRule.labFee,
      },
      paymentHistory: initialPaid > 0 ? [
        {
          id: `RCP-2024-${Math.floor(1000 + Math.random() * 9000)}`,
          amount: initialPaid,
          date: new Date().toISOString().split('T')[0],
          mode: 'UPI',
          transactionRef: `UPI/${Math.floor(1000000000 + Math.random() * 9000000000)}`,
          remark: 'Admission & Initial Token Fee',
        }
      ] : [],
    };

    onAddStudent(newStudent);
    onClose();
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
        className="bg-surface backdrop-blur-xl border border-line rounded-[22px] max-w-2xl w-full p-6 md:p-7 shadow-[0_30px_80px_rgba(0,0,0,0.7)] overflow-y-auto max-h-[90vh] text-ink relative">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-line pb-5 mb-7">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-[14px] bg-accent text-accent-fg flex items-center justify-center font-bold shadow-[0_2px_12px_rgba(0,0,0,0.5)]">
              <UserPlus className="w-5 h-5" strokeWidth={2.25} />
            </div>
            <div>
              <h2 className="text-xl font-bold text-ink tracking-tight">New Student Admission</h2>
              <p className="text-xs text-ink-3">Enrol new student in JBT or B.Ed program</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2.5 rounded-2xl border border-line text-ink-3 hover:text-ink hover:bg-surface-2 transition-colors"
          >
            <X className="w-5 h-5" strokeWidth={2.25} />
          </button>
        </div>

        {/* Admission Form */}
        <form onSubmit={handleSubmit} className="space-y-6 text-xs">
          {/* Course Program Selection — locked to the active program portal */}
          <div>
            <label className="block text-ink-2 font-medium mb-2.5">
              {lockedCourse ? (
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-ink-3" /> Program Course ({lockedCourse} Portal)
                </span>
              ) : (
                'Select Program Course'
              )}
            </label>
            {lockedCourse ? (
              <div className="flex items-center gap-3.5 p-4 md:p-5 rounded-2xl border border-line bg-surface-2">
                <div className="w-9 h-9 rounded-xl bg-accent text-accent-fg flex items-center justify-center font-bold shrink-0">
                  {lockedCourse === 'JBT' ? <GraduationCap className="w-5 h-5" strokeWidth={2.25} /> : <BookOpen className="w-5 h-5" strokeWidth={2.25} />}
                </div>
                <div>
                  <h4 className="font-bold text-sm text-ink">{lockedCourse} Course</h4>
                  <p className="text-[11px] text-ink-3">
                    {lockedCourse === 'JBT' ? '2 Years Diploma' : '2 Years Degree'} • admissions in this portal are filed under {lockedCourse} only
                  </p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4 lg:gap-5">
                <button
                  type="button"
                  onClick={() => { setCourse('JBT'); setSeatType('Subsidised'); }}
                  className={`p-4 md:p-5 rounded-2xl border text-left flex items-center gap-3.5 transition-all cursor-pointer ${
                    course === 'JBT'
                      ? 'bg-accent border-accent text-accent-fg shadow-[0_6px_20px_rgba(0,0,0,0.5)]'
                      : 'bg-surface-2 border-line text-ink-3 hover:border-line-strong'
                  }`}
                >
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${course === 'JBT' ? 'bg-black/[0.06] text-accent-fg' : 'bg-white/[0.06] border border-line text-ink-2'}`}>
                    <GraduationCap className="w-5 h-5" strokeWidth={2.25} />
                  </div>
                  <div>
                    <h4 className={`font-bold text-sm ${course === 'JBT' ? 'text-accent-fg' : 'text-ink'}`}>JBT Course</h4>
                    <p className={`text-[11px] ${course === 'JBT' ? 'text-accent-fg/70' : 'text-ink-3'}`}>2 Years Diploma</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => { setCourse('B.Ed'); setSeatType('Normal'); }}
                  className={`p-4 md:p-5 rounded-2xl border text-left flex items-center gap-3.5 transition-all cursor-pointer ${
                    course === 'B.Ed'
                      ? 'bg-accent border-accent text-accent-fg shadow-[0_6px_20px_rgba(0,0,0,0.5)]'
                      : 'bg-surface-2 border-line text-ink-3 hover:border-line-strong'
                  }`}
                >
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${course === 'B.Ed' ? 'bg-black/[0.06] text-accent-fg' : 'bg-white/[0.06] border border-line text-ink-2'}`}>
                    <BookOpen className="w-5 h-5" strokeWidth={2.25} />
                  </div>
                  <div>
                    <h4 className={`font-bold text-sm ${course === 'B.Ed' ? 'text-accent-fg' : 'text-ink'}`}>B.Ed Course</h4>
                    <p className={`text-[11px] ${course === 'B.Ed' ? 'text-accent-fg/70' : 'text-ink-3'}`}>2 Years Degree</p>
                  </div>
                </button>
              </div>
            )}
          </div>

          {/* Seat Type Selection */}
          <div>
            <label className="block text-ink-2 font-medium mb-2.5 flex items-center gap-1.5">
              <Armchair className="w-4 h-4 text-ink-2" strokeWidth={2.25} />
              Select Seat Category
              <span className="text-[10px] text-ink-3 font-normal ml-1">
                {course === 'JBT' ? '(Subsidised / Non-Subsidised / Management)' : '(Normal / Management)'}
              </span>
            </label>
            <div className={`grid gap-4 ${availableSeatTypes.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
              {availableSeatTypes.map((st) => {
                const additional = currentFeeRule.seatTypeFees?.find((sf) => sf.seatType === st)?.additionalFee || 0;
                const isSelected = seatType === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setSeatType(st)}
                    className={`relative p-4 rounded-2xl border text-center transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-accent border-accent text-accent-fg shadow-[0_6px_20px_rgba(0,0,0,0.5)]'
                        : 'bg-surface-2 border-line text-ink-3 hover:border-line-strong hover:text-ink-2'
                    }`}
                  >
                    {st === 'Management' && (
                      <span className={`absolute top-2.5 right-2.5 text-xs ${isSelected ? 'text-accent-fg/60' : 'text-ink-3'}`}>★</span>
                    )}
                    <div className={`text-sm font-bold ${isSelected ? 'text-accent-fg' : 'text-ink-2'}`}>
                      {st}
                    </div>
                    <div className={`text-[10px] mt-1.5 ${isSelected ? 'text-accent-fg/70' : 'text-ink-3'}`}>
                      {additional > 0 ? `Base + ₹${additional.toLocaleString('en-IN')}` : 'Base Fee'}
                    </div>
                    <div className={`text-[11px] font-bold mt-1 tabular-nums ${isSelected ? 'text-accent-fg' : 'text-ink'}`}>
                      ₹{(defaultTotalFee).toLocaleString('en-IN')}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Student Personal Info */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-5">
            <div>
              <label className="block text-ink-2 font-medium mb-2">Student Full Name *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                placeholder="e.g. Vikas Sharma"
                className="w-full bg-surface-2 border border-line rounded-2xl px-3.5 py-2.5 text-ink placeholder-muted focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all"
              />
            </div>

            <div>
              <label className="block text-ink-2 font-medium mb-2">Father's / Guardian Name *</label>
              <input
                type="text"
                value={fatherName}
                onChange={(e) => setFatherName(e.target.value)}
                required
                placeholder="e.g. Satish Sharma"
                className="w-full bg-surface-2 border border-line rounded-2xl px-3.5 py-2.5 text-ink placeholder-muted focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all"
              />
            </div>
          </div>

          {/* Contact Details */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-5">
            <div>
              <label className="block text-ink-2 font-medium mb-2">Contact Phone Number *</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
                placeholder="+91 98765 43210"
                className="w-full bg-surface-2 border border-line rounded-2xl px-3.5 py-2.5 text-ink placeholder-muted focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all"
              />
            </div>

            <div>
              <label className="block text-ink-2 font-medium mb-2">WhatsApp No.</label>
              <input
                type="text"
                value={whatsappNo}
                onChange={(e) => setWhatsappNo(e.target.value)}
                placeholder="e.g. 9876543210"
                className="w-full bg-surface-2 border border-line rounded-2xl px-3.5 py-2.5 text-ink placeholder-muted focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all"
              />
            </div>

            <div>
              <label className="block text-ink-2 font-medium mb-2">Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@gmail.com"
                className="w-full bg-surface-2 border border-line rounded-2xl px-3.5 py-2.5 text-ink placeholder-muted focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all"
              />
            </div>
          </div>

          {/* Academic, Stream & Category */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 lg:gap-5">
            <div>
              <label className="block text-ink-2 font-medium mb-2">Stream</label>
              <select
                value={stream}
                onChange={(e) => setStream(e.target.value)}
                className="w-full bg-surface-2 border border-line rounded-2xl px-3.5 py-2.5 text-ink placeholder-muted focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all cursor-pointer"
              >
                <option value="Arts">Arts</option>
                <option value="Medical">Medical</option>
                <option value="Non-Medical">Non-Medical</option>
                <option value="Commerce">Commerce</option>
              </select>
            </div>

            <div>
              <label className="block text-ink-2 font-medium mb-2">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as any)}
                className="w-full bg-surface-2 border border-line rounded-2xl px-3.5 py-2.5 text-ink placeholder-muted focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all cursor-pointer"
              >
                <option value="General">General</option>
                <option value="OBC">OBC</option>
                <option value="SC">SC</option>
                <option value="ST">ST</option>
              </select>
            </div>

            <div>
              <label className="block text-ink-2 font-medium mb-2">{course === 'JBT' ? 'Session' : 'Semester'}</label>
              <select
                value={currentPeriod}
                onChange={(e) => setCurrentPeriod(e.target.value as PeriodName)}
                className="w-full bg-surface-2 border border-line rounded-2xl px-3.5 py-2.5 text-ink placeholder-muted focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all cursor-pointer"
              >
                {availablePeriods.map((p) => (
                  <option key={p} value={p}>{p} ({getPeriodYear(p)})</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-ink-2 font-medium mb-2">Session</label>
              <select
                value={session}
                onChange={(e) => setSession(e.target.value)}
                className="w-full bg-surface-2 border border-line rounded-2xl px-3.5 py-2.5 text-ink placeholder-muted focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all cursor-pointer"
              >
                {(availableSessions && availableSessions.length > 0 ? availableSessions : DEFAULT_ACADEMIC_SESSIONS).map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-ink-2 font-medium mb-2">Class Roll No.</label>
              <input
                type="text"
                value={rollNoInput}
                onChange={(e) => setRollNoInput(e.target.value)}
                placeholder="Auto or Manual"
                className="w-full bg-surface-2 border border-line rounded-2xl px-3.5 py-2.5 text-ink placeholder-muted focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all font-mono text-xs"
              />
            </div>
          </div>

          {/* Residential Address */}
          <div>
            <label className="block text-ink-2 font-medium mb-2">Residential Address</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="House No, Village/Sector, District, State"
              className="w-full bg-surface-2 border border-line rounded-2xl px-3.5 py-2.5 text-ink placeholder-muted focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all"
            />
          </div>

          {/* Initial Token Payment option */}
          <div className="bg-surface-2 border border-line p-5 rounded-[22px] space-y-2">
            <label className="block text-ink-2 font-bold">Initial Token / Admission Payment (Optional ₹)</label>
            <p className="text-[11px] text-ink-3">Enter amount if student is paying admission fee right now</p>
            <input
              type="number"
              min={0}
              max={defaultTotalFee}
              value={initialPayment}
              onChange={(e) => setInitialPayment(Number(e.target.value))}
              className="w-full bg-surface-2 border border-line rounded-xl px-3 py-2 text-ink font-bold text-sm focus:outline-none focus:border-line-strong"
            />
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 pt-5 border-t border-line">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-2xl bg-surface-2 hover:bg-surface-3 border border-line text-ink font-semibold cursor-pointer transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-2xl bg-accent hover:bg-white text-accent-fg font-bold shadow-[0_6px_20px_rgba(0,0,0,0.5)] flex items-center gap-2 cursor-pointer transition-colors"
            >
              <CheckCircle2 className="w-4 h-4" strokeWidth={2.25} /> Complete Admission
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
};
