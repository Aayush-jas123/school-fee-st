import React, { useState, useEffect } from 'react';
import type { CourseFeeRule, CourseScope, CourseType, SeatType, SeatTypeFees, PeriodName } from '../types/feeSystem';
import { getSeatTypesForCourse, getPeriodsForCourse, getPeriodYear } from '../types/feeSystem';
import { Settings2, Save, GraduationCap, BookOpen, CheckCircle2, Award, DollarSign, Users, Armchair } from 'lucide-react';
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
      <span className="text-xs font-bold text-stone-500 uppercase">Session:</span>
      {sessions.map((sess) => {
        const hasRule = localRules.some((r) => r.course === activeCourse && r.session === sess);
        return (
          <button
            key={sess}
            onClick={() => setActiveSession(sess)}
            className={`px-4 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
              activeSession === sess
                ? 'bg-rose-800 text-stone-50 border-stone-900 shadow-md'
                : 'bg-stone-50/60 border-stone-200 text-stone-500 hover:border-stone-300'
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
    <div className="flex items-center gap-3 p-4 rounded-2xl border border-stone-200 bg-stone-50/60 max-w-lg">
      <div className="w-11 h-11 rounded-2xl bg-rose-800 text-stone-50 flex items-center justify-center shrink-0">
        {activeCourse === 'JBT' ? <GraduationCap className="w-6 h-6" /> : <BookOpen className="w-6 h-6" />}
      </div>
      <div>
        <h4 className="font-bold text-sm text-stone-900">{activeCourse} Program</h4>
        <p className="text-[11px] text-stone-500">
          {activeCourse === 'JBT' ? '2 Years Diploma' : '2 Years Degree'} • this portal edits {activeCourse} rules only
        </p>
      </div>
    </div>
  ) : (
    <div className="grid grid-cols-2 gap-4 max-w-lg">
      <button
        onClick={() => setOverviewCourse('JBT')}
        className={`p-4 rounded-2xl border text-left flex items-center gap-3 transition-all cursor-pointer ${
          activeCourse === 'JBT'
            ? 'bg-rose-800 border-rose-800 text-stone-50 shadow-lg ring-1 ring-rose-800'
            : 'bg-stone-50/60 border-stone-200 text-stone-500 hover:border-stone-300'
        }`}
      >
        <GraduationCap className="w-6 h-6 text-stone-700" />
        <div>
          <h4 className="font-bold text-sm text-stone-900">JBT Program</h4>
          <p className="text-[11px] text-stone-500">2 Years Diploma</p>
        </div>
      </button>

      <button
        onClick={() => setOverviewCourse('B.Ed')}
        className={`p-4 rounded-2xl border text-left flex items-center gap-3 transition-all cursor-pointer ${
          activeCourse === 'B.Ed'
            ? 'bg-rose-800 border-rose-800 text-stone-50 shadow-lg ring-1 ring-rose-800'
            : 'bg-stone-50/60 border-stone-200 text-stone-500 hover:border-stone-300'
        }`}
      >
        <BookOpen className="w-6 h-6 text-stone-700" />
        <div>
          <h4 className="font-bold text-sm text-stone-900">B.Ed Program</h4>
          <p className="text-[11px] text-stone-500">2 Years Degree</p>
        </div>
      </button>
    </div>
  );

  // No rule for this program/session pair: prompt creation instead of editing nothing.
  if (!currentRule) {
    return (
      <div className="bg-white border border-stone-200 rounded-3xl p-6 shadow-lg space-y-6">
        <div className="flex items-center gap-3 border-b border-stone-200 pb-4">
          <div className="w-11 h-11 rounded-2xl bg-stone-100 text-stone-700 flex items-center justify-center font-bold">
            <Settings2 className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-stone-900 tracking-tight">
              {isProgramLocked ? `${activeCourse} Fee Structure Configurator` : 'Institutional Fee Structure Configurator'}
            </h2>
            <p className="text-xs text-stone-500">{activeCourse} • Session {activeSession}</p>
          </div>
        </div>

        {programSelector}

        {sessionPills}

        <div className="bg-stone-50/60 border border-stone-200 rounded-2xl p-8 text-center space-y-3">
          <h3 className="text-sm font-bold text-stone-900">
            No fee rule yet for {activeCourse} — Session {activeSession}
          </h3>
          <p className="text-xs text-stone-500 max-w-md mx-auto">
            {isReadOnly
              ? `This academic session has no ${activeCourse} rule yet. Pick another session above or switch the program tab — rules are created from a program portal.`
              : `Create a rule to set the base fee, ${activeCourse === 'JBT' ? 'session' : 'semester'} split, seat-type premiums and category scholarship concessions for this academic session.`}
          </p>
          {!isReadOnly && (
            <button
              onClick={handleAddSessionRule}
              className="px-4 py-2.5 rounded-xl bg-rose-800 hover:bg-rose-700 text-stone-50 text-xs font-bold cursor-pointer transition-colors"
            >
              + Create Rule for this Session
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white border border-stone-200 rounded-3xl p-6 shadow-lg space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-200 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-stone-100 text-stone-700 flex items-center justify-center font-bold">
            <Settings2 className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-stone-900 tracking-tight">
              {isProgramLocked ? `${activeCourse} Fee Structure Configurator` : 'Institutional Fee Structure Configurator'}
            </h2>
            <p className="text-xs text-stone-500">
              {isProgramLocked
                ? `Prescribed ${activeCourse} fee rules, late penalties & scholarship discounts for this program portal only`
                : 'Configure prescribed fee rules, late penalties & scholarship discounts for JBT and B.Ed'}
            </p>
          </div>
        </div>

        {isReadOnly ? (
          <span className="px-4 py-2 rounded-xl bg-stone-100 text-stone-700 border border-stone-200 font-bold text-xs">
            Read-Only Portal (Editing Locked)
          </span>
        ) : (
          <div className="flex gap-2">
            <button
              onClick={handleApplyToAll}
              className="px-5 py-2.5 rounded-xl bg-rose-800 hover:bg-rose-700 text-stone-50 font-bold text-xs flex items-center gap-2 shadow-lg shadow-rose-800/15 cursor-pointer"
            >
              <Users className="w-4 h-4" /> Apply to {activeCourse} Students ({activeSession})
            </button>
            <button
              onClick={handleSave}
              className="px-5 py-2.5 rounded-xl bg-rose-800 hover:bg-rose-700 text-stone-50 font-bold text-xs flex items-center gap-2 shadow-lg shadow-rose-800/15 cursor-pointer"
            >
              <Save className="w-4 h-4" /> Save Fee Rules
            </button>
          </div>
        )}
      </div>

      {appliedSuccess && (
        <div className="bg-stone-50 border border-stone-200 text-stone-700 p-3 rounded-2xl text-xs flex items-center gap-2 animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 text-stone-700" />
          <span>Fee structure applied to the {activeCourse} students of this session successfully! Their balances have been recalculated.</span>
        </div>
      )}

      {savedSuccess && (
        <div className="bg-stone-50 border border-stone-200 text-stone-700 p-3 rounded-2xl text-xs flex items-center gap-2 animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 text-stone-700" />
          <span>{activeCourse} fee structure rules updated successfully!</span>
        </div>
      )}

      {/* Program Selector — locked to the portal program, switchable only in the combined overview */}
      {programSelector}

      {/* Session Selector */}
      {sessionPills}

      {/* Total Fee Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
        <div className="lg:col-span-2 bg-stone-50/60 p-5 rounded-2xl border border-stone-200 space-y-4">
          <h3 className="text-sm font-bold text-stone-900 flex items-center gap-2">
            <DollarSign className="w-4 h-4 text-stone-700" /> Base Annual Fee — {currentRule.course} Program ({activeSession})
          </h3>

          <div>
            <label className="block text-stone-500 mb-1">Base Total Annual Fee (₹) — applied to standard/normal seat</label>
            <input
              type="number"
              value={currentRule.tuitionFee}
              disabled={isReadOnly}
              onChange={(e) => handleFeeChange('tuitionFee', Number(e.target.value))}
              className="w-full bg-white border border-stone-200 rounded-xl px-4 py-3 text-stone-900 text-lg font-bold disabled:opacity-60 disabled:cursor-not-allowed"
              placeholder="Enter total annual fee"
            />
          </div>

          <div className="pt-3 border-t border-stone-200 flex items-center justify-between">
            <span className="font-bold text-stone-700">This is the base fee for {currentRule.course} students in session {activeSession}</span>
            <strong className="text-stone-700 text-base font-extrabold">
              {formatCurrencyINR(currentRule.tuitionFee)}
            </strong>
          </div>
        </div>

        {/* Scholarship & Penalty Rules */}
        <div className="space-y-4">
          <div className="bg-stone-50/60 p-5 rounded-2xl border border-stone-200 space-y-4">
            <h3 className="text-sm font-bold text-stone-900 flex items-center gap-2">
              <Award className="w-4 h-4 text-stone-700" /> Category Scholarship Concessions
            </h3>

            <div className="space-y-3">
              <div>
                <label className="block text-stone-500 mb-1">SC Category Discount (₹)</label>
                <input
                  type="number"
                  value={currentRule.scholarshipDiscounts.SC}
                  disabled={isReadOnly}
                  onChange={(e) => handleScholarshipChange('SC', Number(e.target.value))}
                  className="w-full bg-white border border-stone-200 rounded-xl px-3 py-2 text-stone-900 font-bold disabled:opacity-60 disabled:cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-stone-500 mb-1">ST Category Discount (₹)</label>
                <input
                  type="number"
                  value={currentRule.scholarshipDiscounts.ST}
                  disabled={isReadOnly}
                  onChange={(e) => handleScholarshipChange('ST', Number(e.target.value))}
                  className="w-full bg-white border border-stone-200 rounded-xl px-3 py-2 text-stone-900 font-bold disabled:opacity-60 disabled:cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-stone-500 mb-1">OBC Category Discount (₹)</label>
                <input
                  type="number"
                  value={currentRule.scholarshipDiscounts.OBC}
                  disabled={isReadOnly}
                  onChange={(e) => handleScholarshipChange('OBC', Number(e.target.value))}
                  className="w-full bg-white border border-stone-200 rounded-xl px-3 py-2 text-stone-900 font-bold disabled:opacity-60 disabled:cursor-not-allowed"
                />
              </div>
            </div>
          </div>

          <div className="bg-stone-50/60 p-5 rounded-2xl border border-stone-200 space-y-3">
            <h3 className="text-sm font-bold text-stone-900">Daily Late Penalty Rule</h3>
            <div>
              <label className="block text-stone-500 mb-1">Fine Amount per Day Overdue (₹)</label>
              <input
                type="number"
                value={currentRule.lateFeePerDay}
                disabled={isReadOnly}
                onChange={(e) => handleFeeChange('lateFeePerDay', Number(e.target.value))}
                className="w-full bg-white border border-stone-200 rounded-xl px-3 py-2 text-stone-900 font-bold disabled:opacity-60 disabled:cursor-not-allowed"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Per-Period Fee Configuration */}
      <div className="bg-white border border-stone-200 rounded-2xl p-5 space-y-5">
        <div className="flex items-center gap-3 border-b border-stone-200 pb-3">
          <div className="w-9 h-9 rounded-xl bg-stone-100 text-stone-700 flex items-center justify-center">
            <DollarSign className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-stone-900">
              {activeCourse === 'JBT' ? 'Session-wise' : 'Semester-wise'} Fee Breakdown — {activeCourse} Program
            </h3>
            <p className="text-[11px] text-stone-500">
              Set individual fee for each {activeCourse === 'JBT' ? 'session' : 'semester'} (total program fee: {formatCurrencyINR(currentRule.tuitionFee)})
            </p>
          </div>
        </div>

        <div className={`grid gap-4 ${periodsForCourse.length === 2 ? 'grid-cols-2' : 'grid-cols-2 md:grid-cols-4'}`}>
          {periodsForCourse.map((period) => {
            const defaultPerPeriod = periodsForCourse.length > 0 ? Math.round(currentRule.tuitionFee / periodsForCourse.length) : 0;
            const currentPeriodFee = currentRule.periodFees?.[period] ?? defaultPerPeriod;
            return (
              <div key={period} className="rounded-2xl border border-stone-200 bg-stone-50 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-stone-900">{period}</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-stone-200 text-stone-700 border border-stone-300">
                    {getPeriodYear(period)}
                  </span>
                </div>
                <div>
                  <label className="block text-stone-500 text-[10px] mb-1">
                    Fee for {period} (₹)
                  </label>
                  <input
                    type="number"
                    value={currentPeriodFee}
                    disabled={isReadOnly}
                    onChange={(e) => handlePeriodFeeChange(period, Number(e.target.value))}
                    className="w-full bg-white border border-stone-200 rounded-xl px-3 py-2 text-stone-900 text-sm font-bold disabled:opacity-60 disabled:cursor-not-allowed"
                    min={0}
                    placeholder={`${defaultPerPeriod}`}
                  />
                </div>
                <div className="pt-2 border-t border-stone-200/60 flex items-center justify-between">
                  <span className="text-[10px] text-stone-500 font-medium">Default (equal split)</span>
                  <span className="text-xs font-bold text-stone-700">{formatCurrencyINR(defaultPerPeriod)}</span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-stone-200 text-xs">
          <span className="text-stone-500">
            Sum of {activeCourse === 'JBT' ? 'session' : 'semester'} fees:
          </span>
          <span className="font-bold text-stone-900 text-sm">
            {formatCurrencyINR(periodsForCourse.reduce((sum, p) => sum + (currentRule.periodFees?.[p] ?? Math.round(currentRule.tuitionFee / periodsForCourse.length)), 0))}
            {periodsForCourse.reduce((sum, p) => sum + (currentRule.periodFees?.[p] ?? Math.round(currentRule.tuitionFee / periodsForCourse.length)), 0) !== currentRule.tuitionFee && (
              <span className="text-stone-500 font-normal ml-2">(Program total: {formatCurrencyINR(currentRule.tuitionFee)})</span>
            )}
          </span>
        </div>

        <p className="text-[10px] text-stone-500">
          Leave any {activeCourse === 'JBT' ? 'session' : 'semester'} at its default value to split the total fee equally. Custom values override the equal split for that specific period.
        </p>
      </div>

      {/* Seat Type Premium Fee Configuration */}
      <div className="bg-white border border-stone-200 rounded-2xl p-5 space-y-5">
        <div className="flex items-center gap-3 border-b border-stone-200 pb-3">
          <div className="w-9 h-9 rounded-xl bg-stone-100 text-stone-700 flex items-center justify-center">
            <Armchair className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-stone-900">Seat Type Premium Fees — {activeCourse} Program</h3>
            <p className="text-[11px] text-stone-500">
              {activeCourse === 'B.Ed'
                ? 'Configure additional fee premium for Normal and Management seats'
                : 'Configure additional fee premium for Subsidised, Non-Subsidised and Management seats'}
            </p>
          </div>
        </div>

        <div className={`grid gap-4 ${seatTypesForCourse.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
          {currentSeatTypeFees.map((stf) => {
            const effectiveTotal = currentRule.tuitionFee + stf.additionalFee;
            const isBase = stf.additionalFee === 0;
            return (
              <div
                key={stf.seatType}
                className={`rounded-2xl border p-4 space-y-3 transition-all ${
                  stf.seatType === 'Management'
                    ? 'bg-stone-50 border-stone-200'
                    : stf.seatType === 'Subsidised'
                    ? 'bg-stone-50 border-stone-200'
                    : stf.seatType === 'Non-Subsidised'
                    ? 'bg-stone-50 border-stone-200'
                    : 'bg-stone-50/60 border-stone-200'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {stf.seatType === 'Management' && <span className="text-stone-500 text-sm">★</span>}
                    <span className="text-sm font-bold text-stone-900">{stf.seatType}</span>
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    isBase
                      ? 'bg-stone-100 text-stone-700 border border-stone-200'
                      : 'bg-stone-200 text-stone-700 border border-stone-200'
                  }`}>
                    {isBase ? 'BASE' : 'PREMIUM'}
                  </span>
                </div>

                <div>
                  <label className="block text-stone-500 text-[10px] mb-1">
                    Additional Premium over Base (₹)
                  </label>
                  <input
                    type="number"
                    value={stf.additionalFee}
                    disabled={isReadOnly}
                    onChange={(e) => handleSeatTypeFeeChange(stf.seatType, Number(e.target.value))}
                    className="w-full bg-white border border-stone-200 rounded-xl px-3 py-2 text-stone-900 text-sm font-bold disabled:opacity-60 disabled:cursor-not-allowed"
                    min={0}
                    placeholder="0"
                  />
                </div>

                <div className="pt-2 border-t border-stone-200/60 flex items-center justify-between">
                  <span className="text-[10px] text-stone-500 font-medium">Effective Total Fee</span>
                  <span className="text-sm font-extrabold text-stone-900">
                    {formatCurrencyINR(effectiveTotal)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <p className="text-[10px] text-stone-500 pt-1">
          Total Fee = Base Annual Fee ({formatCurrencyINR(currentRule.tuitionFee)}) + Seat Premium. 
          Category scholarships are applied on top of the effective total.
        </p>
      </div>
    </div>
  );
};
