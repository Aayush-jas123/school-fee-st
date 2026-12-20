import React, { useState, useEffect, useMemo } from 'react';
import type { Student, CourseType, FeeStatusType } from '../types/feeSystem';
import { getSeatTypesForCourse, buildPeriodFeeSlots, DEFAULT_ACADEMIC_SESSIONS } from '../types/feeSystem';
import { X, Save, CheckCircle2, Armchair, Trash2, AlertTriangle, Lock, Pencil } from 'lucide-react';
import { DEFAULT_FEE_RULES } from '../utils/storage';

interface EditStudentModalProps {
  student: Student | null;
  onClose: () => void;
  onSave: (updatedStudent: Student) => void;
  onDelete?: (studentId: string, registrationNo?: string, studentName?: string, courseName?: string) => void;
  availableSessions?: string[];
  /** Program of the active portal: a student can never be moved to another course from here. */
  lockedCourse?: CourseType;
}

export const EditStudentModal: React.FC<EditStudentModalProps> = ({ student, onClose, onSave, onDelete, availableSessions, lockedCourse }) => {
  const [formData, setFormData] = useState<Student>(() => (student ? { ...student } : ({} as Student)));
  const [showToast, setShowToast] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Available seat types for current course
  const availableSeatTypes = useMemo(() => getSeatTypesForCourse(formData.course || 'B.Ed'), [formData.course]);
  const currentFeeRule = useMemo(
    () => DEFAULT_FEE_RULES.find((r) => r.course === formData.course) || DEFAULT_FEE_RULES[0],
    [formData.course]
  );

  const sessionsList = useMemo(() => {
    const list = availableSessions && availableSessions.length > 0 ? [...availableSessions] : [...DEFAULT_ACADEMIC_SESSIONS];
    if (formData.session && !list.includes(formData.session)) {
      list.unshift(formData.session);
    }
    return list;
  }, [availableSessions, formData.session]);

  useEffect(() => {
    if (student) {
      setFormData({ ...student });
    }
  }, [student]);

  if (!student) return null;

  const handleChange = (field: keyof Student, value: any) => {
    setFormData((prev) => {
      const updated = { ...prev, [field]: value };
      if (field === 'totalFees' || field === 'paidTillNow') {
        const total = field === 'totalFees' ? Number(value) : prev.totalFees;
        const paid = field === 'paidTillNow' ? Number(value) : prev.paidTillNow;
        updated.remainingFees = Math.max(0, total - paid);

        // Update period slots when total fee is set/edited (course-aware)
        updated.semesterFees = buildPeriodFeeSlots(prev.course, total, paid);

        // Auto calculate status suggestion
        if (paid >= total && total > 0) {
          updated.feeStatus = 'Paid';
        } else if (paid > 0) {
          updated.feeStatus = 'Partly Paid';
        } else {
          updated.feeStatus = 'Unpaid';
        }
      }
      return updated;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setShowToast(true);
    setTimeout(() => {
      onSave(formData);
      onClose();
    }, 600);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-3 md:p-6 overflow-y-auto">
      <div className="bg-surface border border-line rounded-[22px] w-full max-w-2xl shadow-[0_30px_80px_rgba(0,0,0,0.7)] text-ink overflow-hidden my-auto animate-in fade-in zoom-in duration-200">
        {/* Header */}
        <div className="p-6 md:p-7 bg-surface-2 border-b border-line flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-[14px] bg-accent text-accent-fg flex items-center justify-center shrink-0 shadow-[0_2px_12px_rgba(0,0,0,0.5)]">
              <Pencil className="w-5 h-5" strokeWidth={2.25} />
            </div>
            <div>
              <h3 className="text-xl font-bold text-ink tracking-tight">Edit Student Fee Record</h3>
              <p className="text-xs text-ink-3 font-mono mt-0.5 tabular-nums">
                Registration No: <strong className="text-ink-2">{student.registrationNo}</strong>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2.5 rounded-2xl border border-line text-ink-3 hover:text-ink hover:bg-surface-3 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={2.25} />
          </button>
        </div>

        {/* Toast Alert */}
        {showToast && (
          <div className="bg-ok/10 border-b border-ok/25 p-3.5 text-center text-ok text-xs font-semibold flex items-center justify-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-ok" strokeWidth={2.25} />
            Record updated successfully!
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 md:p-7 space-y-5 max-h-[70vh] overflow-y-auto text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-5">
            {/* Student Name */}
            <div>
              <label className="block text-ink-3 font-semibold mb-2">Student Name</label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => handleChange('name', e.target.value)}
                className="w-full bg-surface-2 border border-line rounded-2xl px-3.5 py-2.5 text-ink font-medium focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all"
                required
              />
            </div>

            {/* Father Name */}
            <div>
              <label className="block text-ink-3 font-semibold mb-2">Father / Guardian Name</label>
              <input
                type="text"
                value={formData.fatherName}
                onChange={(e) => handleChange('fatherName', e.target.value)}
                className="w-full bg-surface-2 border border-line rounded-2xl px-3.5 py-2.5 text-ink font-medium focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all"
                required
              />
            </div>

            {/* Phone */}
            <div>
              <label className="block text-ink-3 font-semibold mb-2">Phone Number</label>
              <input
                type="text"
                value={formData.phone || ''}
                onChange={(e) => handleChange('phone', e.target.value)}
                placeholder="e.g. 9816012345 (Optional)"
                className="w-full bg-surface-2 border border-line rounded-2xl px-3.5 py-2.5 text-ink font-mono focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all"
              />
            </div>

            {/* WhatsApp Number */}
            <div>
              <label className="block text-ink-3 font-semibold mb-2">WhatsApp Number</label>
              <input
                type="text"
                value={formData.whatsappNo || ''}
                onChange={(e) => handleChange('whatsappNo', e.target.value)}
                placeholder="e.g. 9816012345 (Optional)"
                className="w-full bg-surface-2 border border-line rounded-2xl px-3.5 py-2.5 text-ink-2 font-mono focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all"
              />
            </div>

            {/* Email */}
            <div>
              <label className="block text-ink-3 font-semibold mb-2">Email Address</label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => handleChange('email', e.target.value)}
                className="w-full bg-surface-2 border border-line rounded-2xl px-3.5 py-2.5 text-ink font-mono focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all"
              />
            </div>

            {/* Roll Number (Editable Live) */}
            <div>
              <label className="block text-ink-3 font-semibold mb-2">Class Roll Number (Editable)</label>
              <input
                type="text"
                value={formData.rollNo}
                onChange={(e) => handleChange('rollNo', e.target.value)}
                placeholder="e.g. 11643"
                className="w-full bg-surface-2 border border-line rounded-2xl px-3.5 py-2.5 text-ink-2 font-mono font-bold focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all"
              />
            </div>

            {/* Course Program — read-only inside a program portal */}
            <div>
              <label className="block text-ink-3 font-semibold mb-2">
                {lockedCourse ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Lock className="w-3 h-3 text-ink-3" /> Course Program ({lockedCourse} Portal)
                  </span>
                ) : (
                  'Course Program'
                )}
              </label>
              {lockedCourse ? (
                <div className="w-full bg-surface-2 border border-line rounded-2xl px-3.5 py-2.5 text-ink-2 font-bold text-sm">
                  {formData.course === 'JBT' ? 'JBT (Junior Basic Training)' : 'B.Ed (Bachelor of Education)'}
                </div>
              ) : (
                <select
                  value={formData.course}
                  onChange={(e) => {
                    const newCourse = e.target.value as CourseType;
                    const defaultSeat = newCourse === 'B.Ed' ? 'Normal' : 'Subsidised';
                    handleChange('course', newCourse);
                    handleChange('seatType', defaultSeat);
                  }}
                  className="w-full bg-surface-2 border border-line rounded-2xl px-3.5 py-2.5 text-ink font-medium focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all cursor-pointer"
                >
                  <option value="JBT">JBT (Junior Basic Training)</option>
                  <option value="B.Ed">B.Ed (Bachelor of Education)</option>
                </select>
              )}
            </div>

            {/* Seat Type */}
            <div>
              <label className="block text-ink-3 font-semibold mb-2 flex items-center gap-1.5">
                <Armchair className="w-3.5 h-3.5" /> Seat Category
              </label>
              <div className="flex gap-2.5 flex-wrap">
                {availableSeatTypes.map((st) => {
                  const additional = currentFeeRule.seatTypeFees?.find((sf) => sf.seatType === st)?.additionalFee || 0;
                  const isActive = formData.seatType === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => handleChange('seatType', st)}
                      className={`px-3.5 py-2 rounded-2xl border text-xs font-bold transition-all cursor-pointer ${
                        isActive
                          ? 'bg-accent border-accent text-accent-fg shadow-[0_6px_20px_rgba(0,0,0,0.5)]'
                          : 'bg-surface-2 border-line text-ink-3 hover:border-line-strong hover:text-ink-2'
                      }`}
                    >
                      {st === 'Management' && '★ '}{st}
                      {additional > 0 && (
                        <span className={`block text-[9px] font-normal mt-0.5 tabular-nums ${isActive ? 'text-accent-fg/70' : ''}`}>
                          +₹{additional.toLocaleString('en-IN')}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Academic Stream */}
            <div>
              <label className="block text-ink-3 font-semibold mb-2">Academic Stream</label>
              <select
                value={formData.stream || (formData.course === 'JBT' ? 'D.El.Ed' : 'Arts')}
                onChange={(e) => handleChange('stream', e.target.value)}
                className="w-full bg-surface-2 border border-line rounded-2xl px-3.5 py-2.5 text-ink font-medium focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all cursor-pointer"
              >
                {formData.course === 'JBT' ? (
                  <>
                    <option value="D.El.Ed">D.El.Ed</option>
                    <option value="General">General</option>
                    <option value="Arts">Arts</option>
                    <option value="Non-Medical">Non-Medical</option>
                    <option value="Medical">Medical</option>
                    <option value="Commerce">Commerce</option>
                  </>
                ) : (
                  <>
                    <option value="Arts">Arts</option>
                    <option value="Non-Medical">Non-Medical</option>
                    <option value="Medical">Medical</option>
                    <option value="Commerce">Commerce</option>
                  </>
                )}
              </select>
            </div>

            {/* Semester / Year */}
            <div>
              <label className="block text-ink-3 font-semibold mb-2">Semester / Year</label>
              <input
                type="text"
                value={formData.semester}
                onChange={(e) => handleChange('semester', e.target.value)}
                className="w-full bg-surface-2 border border-line rounded-2xl px-3.5 py-2.5 text-ink font-medium focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all"
              />
            </div>

            {/* Total Fees */}
            <div>
              <label className="block text-ink-3 font-semibold mb-2">Total Fee Amount (₹)</label>
              <input
                type="number"
                value={formData.totalFees}
                onChange={(e) => handleChange('totalFees', Number(e.target.value))}
                className="w-full bg-surface-2 border border-line rounded-2xl px-3.5 py-2.5 text-ink font-mono font-bold tabular-nums focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all"
                required
              />
            </div>

            {/* Paid Till Now */}
            <div>
              <label className="block text-ink-3 font-semibold mb-2">Paid Till Now (₹)</label>
              <input
                type="number"
                value={formData.paidTillNow}
                onChange={(e) => handleChange('paidTillNow', Number(e.target.value))}
                className="w-full bg-surface-2 border border-line rounded-2xl px-3.5 py-2.5 text-ink-2 font-mono font-bold tabular-nums focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all"
                required
              />
            </div>

            {/* Remaining Balance (Calculated) */}
            <div>
              <label className="block text-ink-3 font-semibold mb-2">Remaining Balance (₹)</label>
              <input
                type="number"
                value={formData.remainingFees}
                disabled
                className="w-full bg-surface-2 border border-line rounded-2xl px-3.5 py-2.5 text-ink-2 font-mono font-bold tabular-nums cursor-not-allowed opacity-70"
              />
            </div>

            {/* Fee Status */}
            <div>
              <label className="block text-ink-3 font-semibold mb-2">Fee Status</label>
              <select
                value={formData.feeStatus}
                onChange={(e) => handleChange('feeStatus', e.target.value as FeeStatusType)}
                className="w-full bg-surface-2 border border-line rounded-2xl px-3.5 py-2.5 text-ink font-semibold focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all"
              >
                <option value="Paid">Paid (Green)</option>
                <option value="Partly Paid">Partly Paid (Yellow)</option>
                <option value="Unpaid">Unpaid (Red)</option>
                <option value="Overdue">Overdue (Red Alert)</option>
              </select>
            </div>

            {/* Next Due Date */}
            <div>
              <label className="block text-ink-3 font-semibold mb-2">Next Payment Due Date</label>
              <input
                type="date"
                value={formData.nextDueDate}
                onChange={(e) => handleChange('nextDueDate', e.target.value)}
                className="w-full bg-surface-2 border border-line rounded-2xl px-3.5 py-2.5 text-ink font-mono tabular-nums focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all"
              />
            </div>

            {/* Session */}
            <div>
              <label className="block text-ink-3 font-semibold mb-2">Academic Session</label>
              <select
                value={formData.session}
                onChange={(e) => handleChange('session', e.target.value)}
                className="w-full bg-surface-2 border border-line rounded-2xl px-3.5 py-2.5 text-ink font-medium focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all cursor-pointer"
              >
                {sessionsList.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            {/* Category */}
            <div>
              <label className="block text-ink-3 font-semibold mb-2">Student Category</label>
              <select
                value={formData.category}
                onChange={(e) => handleChange('category', e.target.value)}
                className="w-full bg-surface-2 border border-line rounded-2xl px-3.5 py-2.5 text-ink font-medium focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all"
              >
                <option value="General">General</option>
                <option value="OBC">OBC</option>
                <option value="SC">SC</option>
                <option value="ST">ST</option>
              </select>
            </div>
          </div>

          {/* Address */}
          <div>
            <label className="block text-ink-3 font-semibold mb-2">Permanent Address</label>
            <textarea
              rows={2}
              value={formData.address}
              onChange={(e) => handleChange('address', e.target.value)}
              className="w-full bg-surface-2 border border-line rounded-2xl px-3.5 py-2.5 text-ink font-medium focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all resize-none"
            />
          </div>

          {/* Form Actions */}
          <div className="pt-5 mt-1 border-t border-line">
            {confirmDelete ? (
              <div className="w-full bg-danger/12 border border-danger/30 rounded-[22px] p-4 md:p-5 flex flex-col sm:flex-row items-center justify-between gap-4 animate-in fade-in zoom-in-95 duration-150">
                <div className="flex items-center gap-2.5 text-danger text-xs">
                  <AlertTriangle className="w-5 h-5 text-danger flex-shrink-0" />
                  <div>
                    <p className="font-bold">Remove student from {formData.course || 'course'}?</p>
                    <p className="text-[11px] text-danger mt-0.5">
                      This will delete <strong>{formData.name}</strong> ({formData.registrationNo}) and their fee records from the system.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0 w-full sm:w-auto justify-end">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-4 py-2 rounded-2xl bg-surface-2 hover:bg-surface-3 text-ink font-semibold text-xs border border-line transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (onDelete && student) {
                        onDelete(student.id, student.registrationNo, student.name, student.course);
                        onClose();
                      }
                    }}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-danger/15 hover:bg-danger/25 border border-danger/30 text-danger font-bold text-xs transition-colors cursor-pointer shadow-[0_4px_14px_rgba(0,0,0,0.45)]"
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={2.25} />
                    Yes, Remove Student
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3">
                {onDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl border border-danger/30 bg-danger/12 hover:bg-danger/25 text-danger text-xs font-semibold transition-colors cursor-pointer"
                    title={`Remove ${formData.name} from ${formData.course || 'Course'}`}
                  >
                    <Trash2 className="w-4 h-4 text-danger" strokeWidth={2.25} />
                    <span>Remove from {formData.course || 'Course'}</span>
                  </button>
                ) : <div />}

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2.5 rounded-2xl bg-surface-2 hover:bg-surface-3 border border-line text-ink font-semibold transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-accent hover:bg-white text-accent-fg font-bold shadow-[0_6px_20px_rgba(0,0,0,0.5)] transition-all cursor-pointer"
                  >
                    <Save className="w-4 h-4" strokeWidth={2.25} />
                    Save Changes
                  </button>
                </div>
              </div>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
