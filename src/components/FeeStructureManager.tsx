import React, { useState, useEffect } from 'react';
import type { CourseFeeRule, CourseScope, CourseType, SeatType, SeatTypeFees, PeriodName } from '../types/feeSystem';
import { getSeatTypesForCourse, getPeriodsForCourse, getPeriodYear } from '../types/feeSystem';
import { Settings2, Save, GraduationCap, BookOpen, CheckCircle2, Award, DollarSign, Users, Armchair, Lock } from 'lucide-react';
import { formatCurrencyINR } from '../utils/exportUtils';
import { DEFAULT_FEE_RULES } from '../utils/storage';

interface FeeStructureManagerProps {
  rules: CourseFeeRule[];
  sessions: string[];
  /** Program portal scope. A concrete course locks the configurator to that program. */
  courseScope: CourseScope;
  onSaveRules: (updatedRules: CourseFeeRule[]) => void;
  onApplyToAllStudents?: (rules: CourseFeeRule[]) => void;
  isReadOnly?: boolean;
}

export const FeeStructureManager: React.FC<FeeStructureManagerProps> = ({ rules, sessions, courseScope, onSaveRules, onApplyToAllStudents, isReadOnly = false }) => {
  const [localRules, setLocalRules] = useState<CourseFeeRule[]>(rules);
  // Only used in the combined overview; a course portal forces its own program.
  const [overviewCourse, setOverviewCourse] = useState<CourseType>('JBT');
  const [activeSession, setActiveSession] = useState<string>(sessions[0] || '2026-2027');
  const [savedSuccess, setSavedSuccess] = useState<boolean>(false);
  const [appliedSuccess, setAppliedSuccess] = useState<boolean>(false);

  const isProgramLocked = courseScope !== 'ALL';
  const activeCourse: CourseType = isProgramLocked ? courseScope : overviewCourse;

  // Cloud/local data arrives after mount, and the portal scope can change, so keep the
  // working copy aligned with the scoped rules coming from the app shell.
  useEffect(() => {
    setLocalRules(rules);
  }, [rules]);

  useEffect(() => {
    if (sessions.length > 0 && !sessions.includes(activeSession)) {
      setActiveSession(sessions[0]);
    }
  }, [sessions, activeSession]);

  // Strict (course, session) match: falling back to another session's rule would silently
  // drop edits, because every handler below only writes to the exact course/session pair.
  const currentRule = localRules.find((r) => r.course === activeCourse && r.session === activeSession) ?? null;

  // Ensure currentRule always has seatTypeFees populated
  const seatTypesForCourse = getSeatTypesForCourse(activeCourse);
  const periodsForCourse = getPeriodsForCourse(activeCourse);
  const currentSeatTypeFees: SeatTypeFees[] = seatTypesForCourse.map((st) => {
    const existing = currentRule?.seatTypeFees?.find((sf) => sf.seatType === st);
    return existing || { seatType: st, additionalFee: 0 };
  });

  // Live totals for the configured split, so the breakdown can warn before saving.
  const equalSplit = currentRule ? Math.round(currentRule.tuitionFee / periodsForCourse.length) : 0;
  const periodSum = currentRule
    ? periodsForCourse.reduce((sum, p) => sum + (currentRule.periodFees?.[p] ?? equalSplit), 0)
    : 0;
  const splitDelta = currentRule ? periodSum - currentRule.tuitionFee : 0;

  const handleSeatTypeFeeChange = (seatType: SeatType, additionalFee: number) => {
    if (isReadOnly || !currentRule) return;
    setLocalRules((prev) =>
      prev.map((r) => {
        if (r.course !== activeCourse || r.session !== activeSession) return r;
        const existing = r.seatTypeFees || [];
        const updated = existing.some((sf) => sf.seatType === seatType)
          ? existing.map((sf) => (sf.seatType === seatType ? { ...sf, additionalFee } : sf))
          : [...existing, { seatType, additionalFee }];
        return { ...r, seatTypeFees: updated };
      })
    );
  };

  const handlePeriodFeeChange = (period: PeriodName, fee: number) => {
    if (isReadOnly || !currentRule) return;
    setLocalRules((prev) =>
      prev.map((r) => {
        if (r.course !== activeCourse || r.session !== activeSession) return r;
        const existingPeriodFees = r.periodFees || {};
        return { ...r, periodFees: { ...existingPeriodFees, [period]: fee } };
      })
    );
  };

  // Dropping the key sends the period back to the equal split instead of pinning it to 0.
  const handlePeriodFeeReset = (period: PeriodName) => {
    if (isReadOnly || !currentRule) return;
    setLocalRules((prev) =>
      prev.map((r) => {
        if (r.course !== activeCourse || r.session !== activeSession) return r;
        const next = { ...(r.periodFees || {}) };
        delete next[period];
        return { ...r, periodFees: next };
      })
    );
  };

  const handleFeeChange = (field: keyof Omit<CourseFeeRule, 'course' | 'session' | 'scholarshipDiscounts' | 'periodFees'>, val: number) => {
    if (isReadOnly) return;
    setLocalRules((prev) =>
      prev.map((r) => (r.course === activeCourse && r.session === activeSession ? { ...r, [field]: val } : r))
    );
  };

  const handleScholarshipChange = (cat: 'SC' | 'ST' | 'OBC' | 'General', val: number) => {
    if (isReadOnly) return;
    setLocalRules((prev) =>
      prev.map((r) =>
        r.course === activeCourse && r.session === activeSession
          ? { ...r, scholarshipDiscounts: { ...r.scholarshipDiscounts, [cat]: val } }
          : r
      )
    );
  };

  const handleAddSessionRule = () => {
    if (isReadOnly) return;
    const existingRule = localRules.find((r) => r.course === activeCourse && r.session === activeSession);
    if (existingRule) return; // already exists
    // Clone from the same course's most recent rule as base, or fall back to shipped defaults.
    const baseRule = localRules.find((r) => r.course === activeCourse)
      || DEFAULT_FEE_RULES.find((r) => r.course === activeCourse);
    if (!baseRule) return;
    const newRule: CourseFeeRule = {
      ...baseRule,
      course: activeCourse,
      session: activeSession,
    };
    setLocalRules((prev) => [...prev, newRule]);
  };

  const handleSave = () => {
    if (isReadOnly) return;
    onSaveRules(localRules);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  const handleApplyToAll = () => {
    if (isReadOnly || !onApplyToAllStudents || !currentRule) return;
    onApplyToAllStudents(localRules);
    setAppliedSuccess(true);
    setTimeout(() => setAppliedSuccess(false), 3000);
  };

  // Session pills are shared by the configurator and the "no rule yet" screen.
  const sessionPills = (
    <div className="flex items-center gap-3 flex-wrap">
      <span className="text-xs font-bold text-ink-3 uppercase">Session:</span>
      {sessions.map((sess) => {
        const hasRule = localRules.some((r) => r.course === activeCourse && r.session === sess);
        return (
          <button
            key={sess}
            onClick={() => setActiveSession(sess)}
            className={`px-4 py-2 rounded-2xl border text-xs font-bold transition-all cursor-pointer ${
              activeSession === sess
                ? 'bg-accent text-accent-fg border-accent shadow-[0_4px_14px_rgba(0,0,0,0.45)]'
                : 'bg-surface-2 border-line text-ink-3 hover:border-line-strong hover:text-ink'
            }`}
          >
            {sess}
            {!hasRule && activeSession === sess && (
              <span className="ml-1.5 text-[10px] opacity-70">(no rule yet)</span>
            )}
          </button>
        );
      })}
    </div>
  );

  // Program Selector — locked to the portal program, switchable only in the combined overview.
  // Shared by the configurator and the "no rule yet" screen so the overview never gets stuck
  // on a single program view.
  const programSelector = isProgramLocked ? (
    <div className="flex items-center gap-4 p-4 md:p-5 rounded-2xl border border-line bg-surface-2 max-w-lg">
      <div className="w-10 h-10 rounded-[14px] bg-accent text-accent-fg flex items-center justify-center shrink-0 shadow-[0_2px_12px_rgba(0,0,0,0.5)]">
        {activeCourse === 'JBT' ? <GraduationCap className="w-5 h-5" strokeWidth={2.25} /> : <BookOpen className="w-5 h-5" strokeWidth={2.25} />}
      </div>
      <div>
        <h4 className="font-bold text-sm text-ink">{activeCourse} Program</h4>
        <p className="text-[11px] text-ink-3">
          {activeCourse === 'JBT' ? '2 Years Diploma' : '2 Years Degree'} • this portal edits {activeCourse} rules only
        </p>
      </div>
    </div>
  ) : (
    <div className="grid grid-cols-2 gap-4 lg:gap-5 max-w-lg">
      <button
        onClick={() => setOverviewCourse('JBT')}
        className={`p-4 md:p-5 rounded-2xl border text-left flex items-center gap-3.5 transition-all cursor-pointer ${
          activeCourse === 'JBT'
            ? 'bg-accent border-accent text-accent-fg shadow-[0_6px_20px_rgba(0,0,0,0.5)]'
            : 'bg-surface-2 border-line text-ink-3 hover:border-line-strong'
        }`}
      >
        <GraduationCap className={`w-6 h-6 ${activeCourse === 'JBT' ? 'text-accent-fg' : 'text-ink-2'}`} strokeWidth={2} />
        <div>
          <h4 className={`font-bold text-sm ${activeCourse === 'JBT' ? 'text-accent-fg' : 'text-ink'}`}>JBT Program</h4>
          <p className={`text-[11px] ${activeCourse === 'JBT' ? 'text-accent-fg/70' : 'text-ink-3'}`}>2 Years Diploma</p>
        </div>
      </button>

      <button
        onClick={() => setOverviewCourse('B.Ed')}
        className={`p-4 md:p-5 rounded-2xl border text-left flex items-center gap-3.5 transition-all cursor-pointer ${
          activeCourse === 'B.Ed'
            ? 'bg-accent border-accent text-accent-fg shadow-[0_6px_20px_rgba(0,0,0,0.5)]'
            : 'bg-surface-2 border-line text-ink-3 hover:border-line-strong'
        }`}
      >
        <BookOpen className={`w-6 h-6 ${activeCourse === 'B.Ed' ? 'text-accent-fg' : 'text-ink-2'}`} strokeWidth={2} />
        <div>
          <h4 className={`font-bold text-sm ${activeCourse === 'B.Ed' ? 'text-accent-fg' : 'text-ink'}`}>B.Ed Program</h4>
          <p className={`text-[11px] ${activeCourse === 'B.Ed' ? 'text-accent-fg/70' : 'text-ink-3'}`}>2 Years Degree</p>
        </div>
      </button>
    </div>
  );

  // No rule for this program/session pair: prompt creation instead of editing nothing.
  if (!currentRule) {
    return (
      <div className="bg-surface border border-line rounded-[26px] p-6 md:p-8 shadow-[0_14px_40px_rgba(0,0,0,0.45)] space-y-7">
        <div className="flex items-center gap-4 border-b border-line pb-5">
          <div className="w-10 h-10 rounded-[14px] bg-accent text-accent-fg flex items-center justify-center shrink-0 shadow-[0_2px_12px_rgba(0,0,0,0.5)]">
            <Settings2 className="w-5 h-5" strokeWidth={2.25} />
          </div>
          <div>
            <h2 className="text-xl font-bold text-ink tracking-tight">
              {isProgramLocked ? `${activeCourse} Fee Structure Configurator` : 'Institutional Fee Structure Configurator'}
            </h2>
            <p className="text-xs text-ink-3">{activeCourse} • Session {activeSession}</p>
          </div>
        </div>

        {programSelector}

        {sessionPills}

        <div className="bg-surface-2 border border-line rounded-[22px] p-8 text-center space-y-4">
          <h3 className="text-sm font-bold text-ink">
            No fee rule yet for {activeCourse} — Session {activeSession}
          </h3>
          <p className="text-xs text-ink-3 max-w-md mx-auto">
            {isReadOnly
              ? `This academic session has no ${activeCourse} rule yet. Pick another session above or switch the program tab — rules are created from a program portal.`
              : `Create a rule to set the base fee, ${activeCourse === 'JBT' ? 'session' : 'semester'} split, seat-type premiums and category scholarship concessions for this academic session.`}
          </p>
          {!isReadOnly && (
            <button
              onClick={handleAddSessionRule}
              className="px-5 py-2.5 rounded-2xl bg-accent hover:bg-white text-accent-fg text-xs font-bold cursor-pointer shadow-[0_6px_20px_rgba(0,0,0,0.5)] transition-colors"
            >
              + Create Rule for this Session
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-surface border border-line rounded-[26px] p-6 md:p-8 shadow-[0_14px_40px_rgba(0,0,0,0.45)] space-y-7">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5 border-b border-line pb-5">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 rounded-[14px] bg-accent text-accent-fg flex items-center justify-center shrink-0 shadow-[0_2px_12px_rgba(0,0,0,0.5)]">
            <Settings2 className="w-5 h-5" strokeWidth={2.25} />
          </div>
          <div>
            <h2 className="text-xl font-bold text-ink tracking-tight">
              {isProgramLocked ? `${activeCourse} Fee Structure Configurator` : 'Institutional Fee Structure Configurator'}
            </h2>
            <p className="text-xs text-ink-3">
              {isProgramLocked
                ? `Prescribed ${activeCourse} fee rules, late penalties & scholarship discounts for this program portal only`
                : 'Configure prescribed fee rules, late penalties & scholarship discounts for JBT and B.Ed'}
            </p>
          </div>
        </div>

        {isReadOnly ? (
          <span className="px-4 py-2 rounded-2xl bg-warn/10 text-warn border border-warn/25 font-bold text-xs flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5" strokeWidth={2.25} />
            Read-Only Portal (Editing Locked)
          </span>
        ) : (
          <div className="flex gap-3">
            <button
              onClick={handleApplyToAll}
              className="px-5 py-2.5 rounded-2xl bg-surface-2 hover:bg-surface-3 border border-line text-ink font-bold text-xs flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Users className="w-4 h-4" strokeWidth={2.25} /> Apply to {activeCourse} Students ({activeSession})
            </button>
            <button
              onClick={handleSave}
              className="px-5 py-2.5 rounded-2xl bg-accent hover:bg-white text-accent-fg font-bold text-xs flex items-center gap-2 shadow-[0_6px_20px_rgba(0,0,0,0.5)] cursor-pointer transition-colors"
            >
              <Save className="w-4 h-4" strokeWidth={2.25} /> Save Fee Rules
            </button>
          </div>
        )}
      </div>

      {appliedSuccess && (
        <div className="bg-ok/10 border border-ok/25 text-ok p-4 rounded-2xl text-xs flex items-center gap-2.5 animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>Fee structure applied to the {activeCourse} students of this session successfully! Their balances have been recalculated.</span>
        </div>
      )}

      {savedSuccess && (
        <div className="bg-ok/10 border border-ok/25 text-ok p-4 rounded-2xl text-xs flex items-center gap-2.5 animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{activeCourse} fee structure rules updated successfully!</span>
        </div>
      )}

      {/* Program Selector — locked to the portal program, switchable only in the combined overview */}
      {programSelector}

      {/* Session Selector */}
      {sessionPills}

      {/* Total Fee Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 lg:gap-6 text-xs">
        <div className="lg:col-span-2 bg-surface-2 p-5 md:p-6 rounded-[22px] border border-line space-y-5">
          <h3 className="text-sm font-bold text-ink flex items-center gap-2">
            <DollarSign className="w-4 h-4 text-ink-2" strokeWidth={2.25} /> Base Annual Fee — {currentRule.course} Program ({activeSession})
          </h3>

          <div>
            <label className="block text-ink-3 mb-2">Base Total Annual Fee (₹) — applied to standard/normal seat</label>
            <input
              type="number"
              value={currentRule.tuitionFee}
              disabled={isReadOnly}
              onChange={(e) => handleFeeChange('tuitionFee', Number(e.target.value))}
              className="w-full bg-surface border border-line rounded-2xl px-4 py-3 text-ink text-lg font-bold tabular-nums focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all disabled:opacity-60 disabled:cursor-not-allowed"
              placeholder="Enter total annual fee"
            />
          </div>

          <div className="pt-4 border-t border-line flex items-center justify-between gap-4">
            <span className="font-bold text-ink-2">This is the base fee for {currentRule.course} students in session {activeSession}</span>
            <strong className="text-ink text-base font-extrabold tabular-nums">
              {formatCurrencyINR(currentRule.tuitionFee)}
            </strong>
          </div>
        </div>

        {/* Scholarship & Penalty Rules */}
        <div className="space-y-5">
          <div className="bg-surface-2 p-5 md:p-6 rounded-[22px] border border-line space-y-4">
            <h3 className="text-sm font-bold text-ink flex items-center gap-2">
              <Award className="w-4 h-4 text-ink-2" strokeWidth={2.25} /> Category Scholarship Concessions
            </h3>

            <div className="space-y-4">
              <div>
                <label className="block text-ink-3 mb-2">SC Category Discount (₹)</label>
                <input
                  type="number"
                  value={currentRule.scholarshipDiscounts.SC}
                  disabled={isReadOnly}
                  onChange={(e) => handleScholarshipChange('SC', Number(e.target.value))}
                  className="w-full bg-surface border border-line rounded-2xl px-3.5 py-2.5 text-ink font-bold tabular-nums focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-ink-3 mb-2">ST Category Discount (₹)</label>
                <input
                  type="number"
                  value={currentRule.scholarshipDiscounts.ST}
                  disabled={isReadOnly}
                  onChange={(e) => handleScholarshipChange('ST', Number(e.target.value))}
                  className="w-full bg-surface border border-line rounded-2xl px-3.5 py-2.5 text-ink font-bold tabular-nums focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-ink-3 mb-2">OBC Category Discount (₹)</label>
                <input
                  type="number"
                  value={currentRule.scholarshipDiscounts.OBC}
                  disabled={isReadOnly}
                  onChange={(e) => handleScholarshipChange('OBC', Number(e.target.value))}
                  className="w-full bg-surface border border-line rounded-2xl px-3.5 py-2.5 text-ink font-bold tabular-nums focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                />
              </div>
            </div>
          </div>

          <div className="bg-surface-2 p-5 md:p-6 rounded-[22px] border border-line space-y-4">
            <h3 className="text-sm font-bold text-ink">Daily Late Penalty Rule</h3>
            <div>
              <label className="block text-ink-3 mb-2">Fine Amount per Day Overdue (₹)</label>
              <input
                type="number"
                value={currentRule.lateFeePerDay}
                disabled={isReadOnly}
                onChange={(e) => handleFeeChange('lateFeePerDay', Number(e.target.value))}
                className="w-full bg-surface border border-line rounded-2xl px-3.5 py-2.5 text-ink font-bold tabular-nums focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all disabled:opacity-60 disabled:cursor-not-allowed"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Per-Period Fee Configuration */}
      <div className="bg-surface border border-line rounded-[26px] p-5 md:p-7 space-y-6">
        <div className="flex items-center gap-4 border-b border-line pb-4">
          <div className="w-9 h-9 rounded-xl bg-white/[0.06] border border-line text-ink-2 flex items-center justify-center">
            <DollarSign className="w-5 h-5" strokeWidth={2.25} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-ink">
              {activeCourse === 'JBT' ? 'Session-wise' : 'Semester-wise'} Fee Breakdown — {activeCourse} Program
            </h3>
            <p className="text-[11px] text-ink-3">
              Set individual fee for each {activeCourse === 'JBT' ? 'session' : 'semester'} (total program fee: {formatCurrencyINR(currentRule.tuitionFee)})
            </p>
          </div>
        </div>

        <div className={`grid gap-5 ${periodsForCourse.length === 2 ? 'grid-cols-2' : 'grid-cols-2 md:grid-cols-4'}`}>
          {periodsForCourse.map((period) => {
            const defaultPerPeriod = periodsForCourse.length > 0 ? Math.round(currentRule.tuitionFee / periodsForCourse.length) : 0;
            const override = currentRule.periodFees?.[period];
            const isOverridden = override !== undefined && override !== defaultPerPeriod;
            const currentPeriodFee = override ?? defaultPerPeriod;
            return (
              <div key={period} className="rounded-2xl border border-line bg-surface-2 p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 min-w-0">
                    <span className="text-sm font-bold text-ink">{period}</span>
                    {isOverridden && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/[0.06] border border-line text-ink-2">Custom</span>
                    )}
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-surface-3 text-ink-2 border border-line tabular-nums shrink-0">
                    {getPeriodYear(period)}
                  </span>
                </div>
                <div>
                  <label className="block text-ink-3 text-[10px] mb-2">
                    Fee for {period} (₹)
                  </label>
                  <input
                    type="number"
                    value={currentPeriodFee}
                    disabled={isReadOnly}
                    onChange={(e) => {
                      const raw = e.target.value;
                      if (raw === '') {
                        handlePeriodFeeReset(period);
                        return;
                      }
                      handlePeriodFeeChange(period, Math.max(0, Number(raw) || 0));
                    }}
                    className="w-full bg-surface border border-line rounded-2xl px-3.5 py-2.5 text-ink text-sm font-bold tabular-nums focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                    min={0}
                    placeholder={`${defaultPerPeriod}`}
                  />
                </div>
                <div className="pt-3 border-t border-line flex items-center justify-between gap-2">
                  <span className="text-[10px] text-ink-3 font-medium">Default (equal split)</span>
                  <span className="flex items-center gap-2.5 shrink-0">
                    {isOverridden && !isReadOnly && (
                      <button
                        onClick={() => handlePeriodFeeReset(period)}
                        className="text-[10px] font-bold uppercase tracking-wider text-ink-3 hover:text-ink cursor-pointer transition-colors"
                      >
                        Reset
                      </button>
                    )}
                    <span className="text-xs font-bold text-ink tabular-nums">{formatCurrencyINR(defaultPerPeriod)}</span>
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between pt-4 border-t border-line text-xs gap-4">
          <span className="text-ink-3">
            Sum of {activeCourse === 'JBT' ? 'session' : 'semester'} fees:
          </span>
          <span className={`font-bold text-sm tabular-nums ${splitDelta !== 0 ? 'text-warn' : 'text-ink'}`}>
            {formatCurrencyINR(periodSum)}
            {splitDelta !== 0 && (
              <span className="font-normal ml-2">
                {formatCurrencyINR(Math.abs(splitDelta))} {splitDelta > 0 ? 'above' : 'below'} the program total of {formatCurrencyINR(currentRule.tuitionFee)}
              </span>
            )}
          </span>
        </div>

        <p className="text-[10px] text-ink-3 leading-relaxed">
          Type a value to override the equal share for that {activeCourse === 'JBT' ? 'session' : 'semester'}, or clear it to fall back. Saving applies the split to every {activeCourse} student of session {activeSession}.
        </p>
      </div>

      {/* Seat Type Premium Fee Configuration */}
      <div className="bg-surface border border-line rounded-[26px] p-5 md:p-7 space-y-6">
        <div className="flex items-center gap-4 border-b border-line pb-4">
          <div className="w-9 h-9 rounded-xl bg-white/[0.06] border border-line text-ink-2 flex items-center justify-center">
            <Armchair className="w-5 h-5" strokeWidth={2.25} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-ink">Seat Type Premium Fees — {activeCourse} Program</h3>
            <p className="text-[11px] text-ink-3">
              {activeCourse === 'B.Ed'
                ? 'Configure additional fee premium for Normal and Management seats'
                : 'Configure additional fee premium for Subsidised, Non-Subsidised and Management seats'}
            </p>
          </div>
        </div>

        <div className={`grid gap-5 ${seatTypesForCourse.length === 3 ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2'}`}>
          {currentSeatTypeFees.map((stf) => {
            const effectiveTotal = currentRule.tuitionFee + stf.additionalFee;
            const isBase = stf.additionalFee === 0;
            return (
              <div
                key={stf.seatType}
                className={`rounded-2xl border p-5 space-y-4 transition-all ${
                  isBase ? 'bg-surface-2 border-line' : 'bg-surface-2 border-line-strong'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {stf.seatType === 'Management' && <span className="text-ink-3 text-sm">★</span>}
                    <span className="text-sm font-bold text-ink">{stf.seatType}</span>
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    isBase
                      ? 'bg-surface-2 text-ink-2 border border-line'
                      : 'bg-surface-3 text-ink-2 border border-line'
                  }`}>
                    {isBase ? 'BASE' : 'PREMIUM'}
                  </span>
                </div>

                <div>
                  <label className="block text-ink-3 text-[10px] mb-2">
                    Additional Premium over Base (₹)
                  </label>
                  <input
                    type="number"
                    value={stf.additionalFee}
                    disabled={isReadOnly}
                    onChange={(e) => handleSeatTypeFeeChange(stf.seatType, Number(e.target.value))}
                    className="w-full bg-surface border border-line rounded-2xl px-3.5 py-2.5 text-ink text-sm font-bold tabular-nums focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                    min={0}
                    placeholder="0"
                  />
                </div>

                <div className="pt-3 border-t border-line flex items-center justify-between">
                  <span className="text-[10px] text-ink-3 font-medium">Effective Total Fee</span>
                  <span className="text-sm font-extrabold text-ink tabular-nums">
                    {formatCurrencyINR(effectiveTotal)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <p className="text-[10px] text-ink-3 pt-1">
          Total Fee = Base Annual Fee ({formatCurrencyINR(currentRule.tuitionFee)}) + Seat Premium. 
          Category scholarships are applied on top of the effective total.
        </p>
      </div>
    </div>
  );
};
