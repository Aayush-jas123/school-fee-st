import React, { Suspense, lazy, useState, useEffect, useMemo, useCallback } from 'react';
import { motion } from 'framer-motion';
import type { Student, CourseScope, CourseFeeRule, PaymentRecord } from '../types/feeSystem';
import { getScopeLabel } from '../utils/courseScope';
import { formatCurrencyINR } from '../utils/exportUtils';
import { DashboardSummaryCards } from './DashboardSummaryCards';
import { StudentSearchPanel } from './StudentSearchPanel';
import { PaymentForm } from './PaymentForm';
import { X, DollarSign, BookOpen, BarChart3, Lock, CheckCircle2, AlertTriangle, RefreshCw } from 'lucide-react';

export type WorkspaceTab = 'collect' | 'structures' | 'analytics';

// Heavy panels stay out of the initial bundle and mount only when their tab is opened.
const FeeStructureManager = lazy(() => import('./FeeStructureManager').then((m) => ({ default: m.FeeStructureManager })));
const AnalyticsCharts = lazy(() => import('./AnalyticsCharts').then((m) => ({ default: m.AnalyticsCharts })));

interface FeeCollectionWorkspaceProps {
  initialTab?: WorkspaceTab;
  initialStudentId?: string | null;
  /** Program-scoped students (dashboardStudents). */
  students: Student[];
  courseScope: CourseScope;
  /** Clerk user or the read-only All Programs overview: payments are blocked, views are not. */
  isReadOnly: boolean;
  /** Clerks may configure fee rules, so the structures tab does not inherit the payment lock. */
  rulesReadOnly?: boolean;
  staffName: string;
  rules: CourseFeeRule[];
  sessions: string[];
  onSaveRules: (rules: CourseFeeRule[]) => void | Promise<void>;
  onApplyToAllStudents: (rules: CourseFeeRule[]) => void | Promise<void>;
  onPaymentSuccess: (updatedStudent: Student, paymentRecord: PaymentRecord) => void | Promise<void>;
  onClose: () => void;
}

const TABS: { id: WorkspaceTab; label: string; icon: typeof DollarSign }[] = [
  { id: 'collect', label: 'Collect Fee', icon: DollarSign },
  { id: 'structures', label: 'Fee Structures', icon: BookOpen },
  { id: 'analytics', label: 'Fee Revenue Analytics', icon: BarChart3 },
];

const TabSkeleton = () => (
  <div className="space-y-3 animate-pulse">
    <div className="h-10 bg-surface-2 rounded-2xl w-1/3" />
    <div className="h-40 bg-surface-2 rounded-2xl" />
    <div className="grid grid-cols-3 gap-3">
      <div className="h-24 bg-surface-2 rounded-2xl" />
      <div className="h-24 bg-surface-2 rounded-2xl" />
      <div className="h-24 bg-surface-2 rounded-2xl" />
    </div>
  </div>
);

/** Keeps a failing panel from blanking the whole workspace, and logs the reason. */
class WorkspaceErrorBoundary extends React.Component<
  { tab: WorkspaceTab; children: React.ReactNode },
  { error: Error | null }
> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[FeeCollectionWorkspace] tab failed:', this.props.tab, error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="bg-danger/12 border border-danger/30 rounded-2xl p-6 text-center space-y-3">
          <AlertTriangle className="w-7 h-7 text-danger mx-auto" />
          <p className="text-sm font-bold text-ink">The {this.props.tab} panel could not be displayed</p>
          <p className="text-xs text-ink-2 max-w-md mx-auto break-words">{this.state.error.message}</p>
          <button
            onClick={() => this.setState({ error: null })}
            className="px-4 py-2 rounded-xl bg-surface-3 hover:bg-surface-2 border border-line text-ink text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" strokeWidth={2.25} /> Try again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export const FeeCollectionWorkspace: React.FC<FeeCollectionWorkspaceProps> = ({
  initialTab = 'collect',
  initialStudentId = null,
  students,
  courseScope,
  isReadOnly,
  rulesReadOnly = isReadOnly,
  staffName,
  rules,
  sessions,
  onSaveRules,
  onApplyToAllStudents,
  onPaymentSuccess,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(initialTab);
  const [selectedId, setSelectedId] = useState<string | null>(initialStudentId);
  const [lastResult, setLastResult] = useState<{ name: string; amount: number; id: string } | null>(null);

  const scopeLabel = getScopeLabel(courseScope);

  // Resolve the student live so a cloud sync or restore can never leave a stale snapshot in the form.
  // A missing id simply falls back to the search list, so no state correction is needed.
  const selectedStudent = useMemo(
    () => (selectedId ? students.find((s) => s.id === selectedId) ?? null : null),
    [students, selectedId]
  );

  const staleStudentId = selectedId && !selectedStudent ? selectedId : null;
  useEffect(() => {
    if (staleStudentId) {
      console.warn('[FeeCollectionWorkspace] Selected student no longer exists, returning to search:', staleStudentId);
    }
  }, [staleStudentId]);

  // Lock the page behind the modal and wire Escape.
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  // Warm the lazy chunks once the workspace is open so the first tab switch is instant.
  useEffect(() => {
    import('./FeeStructureManager').catch((err) => console.warn('[FeeCollectionWorkspace] Fee Structures chunk failed to preload:', err));
    import('./AnalyticsCharts').catch((err) => console.warn('[FeeCollectionWorkspace] Analytics chunk failed to preload:', err));
  }, []);

  const handlePaymentCompleted = useCallback((updatedStudent: Student, paymentRecord: PaymentRecord) => {
    setSelectedId(null);
    setLastResult({ name: updatedStudent.name, amount: paymentRecord.amount, id: paymentRecord.id });
  }, []);

  const handleSelectStudent = useCallback((student: Student) => {
    setLastResult(null);
    setSelectedId(student.id);
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-40 flex items-center justify-center p-2 sm:p-4 bg-black/70 backdrop-blur-md"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.98, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.98, y: 10 }}
        transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="bg-surface border border-line rounded-[22px] shadow-[0_30px_80px_rgba(0,0,0,0.7)] text-ink flex flex-col overflow-hidden w-[94vw] sm:w-[88vw] lg:w-[82vw] max-w-[1280px] h-[92vh] sm:h-[88vh] max-h-[920px]"
      >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between gap-4 border-b border-line px-5 sm:px-7 py-5">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-[14px] bg-accent text-accent-fg flex items-center justify-center font-bold shrink-0 shadow-[0_2px_12px_rgba(0,0,0,0.5)]">
              <DollarSign className="w-5 h-5" strokeWidth={2.25} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg sm:text-xl font-bold text-ink tracking-tight">Fee Collection Workspace</h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-white/[0.06] text-ink-3 border border-line">
                  {scopeLabel}
                </span>
                {isReadOnly && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-warn/10 text-warn border border-warn/25 inline-flex items-center gap-1">
                    <Lock className="w-3 h-3" /> View only
                  </span>
                )}
              </div>
              <p className="text-xs text-ink-3 truncate">
                Search a student, record payments, review the {scopeLabel} fee structure and revenue analytics · Operator: {staffName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2.5 rounded-2xl bg-surface-2 border border-line text-ink-3 hover:text-ink hover:bg-surface-3 hover:border-line-strong transition-colors cursor-pointer shrink-0"
            title="Close workspace (Esc)"
          >
            <X className="w-4.5 h-4.5" strokeWidth={2.25} />
          </button>
        </div>

        {/* Tab bar */}
        <div className="shrink-0 flex items-center gap-2 px-4 sm:px-6 py-3.5 border-b border-line bg-surface-2/60 overflow-x-auto">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 rounded-2xl text-xs font-bold whitespace-nowrap flex items-center gap-1.5 transition-all cursor-pointer ${
                  isActive
                    ? 'bg-accent text-accent-fg shadow-[0_4px_14px_rgba(0,0,0,0.45)] hover:bg-white'
                    : 'bg-surface border border-line text-ink-2 hover:text-ink hover:border-line-strong'
                }`}
              >
                <Icon className="w-4 h-4" strokeWidth={2.25} />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Tab body: only the active panel is mounted */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-7">
          <WorkspaceErrorBoundary tab={activeTab} key={activeTab}>
            {activeTab === 'collect' && (
              <div className="space-y-5">
                {lastResult && (
                  <div className="bg-ok/12 border border-ok/30 text-ok rounded-2xl p-3.5 flex items-center gap-2.5 text-xs font-semibold">
                    <CheckCircle2 className="w-5 h-5 shrink-0" />
                    <span>
                      Recorded {formatCurrencyINR(lastResult.amount)} for {lastResult.name} — receipt {lastResult.id} is ready.
                    </span>
                    <button
                      onClick={() => setLastResult(null)}
                      className="ml-auto p-1.5 rounded-xl hover:bg-ok/20 cursor-pointer"
                      title="Dismiss"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {isReadOnly ? (
                  <div className="bg-surface-2 border border-line rounded-2xl p-8 text-center space-y-3 max-w-lg mx-auto">
                    <div className="w-12 h-12 rounded-2xl bg-white/[0.06] border border-line flex items-center justify-center mx-auto">
                      <Lock className="w-5 h-5 text-ink-3" strokeWidth={2.25} />
                    </div>
                    <p className="text-sm font-bold text-ink">Fee collection is locked in this portal</p>
                    <p className="text-xs text-ink-3 leading-relaxed">
                      {scopeLabel === 'All Programs'
                        ? 'The combined overview is read-only statistics. Switch to the JBT or B.Ed program portal as an administrator to record payments and issue receipts.'
                        : 'You are signed in with clerk privileges, so payments, receipts and record changes are restricted. An administrator can collect fees from this workspace.'}
                    </p>
                    <button
                      onClick={() => setActiveTab('structures')}
                      className="px-4 py-2.5 rounded-2xl bg-surface-3 hover:bg-surface-2 border border-line text-ink text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 transition-colors"
                    >
                      <BookOpen className="w-3.5 h-3.5" strokeWidth={2.25} /> View Fee Structures instead
                    </button>
                  </div>
                ) : selectedStudent ? (
                  <PaymentForm
                    key={selectedStudent.id}
                    student={selectedStudent}
                    staffName={staffName}
                    onPaymentSuccess={onPaymentSuccess}
                    onCompleted={handlePaymentCompleted}
                    onBack={() => setSelectedId(null)}
                  />
                ) : (
                  <StudentSearchPanel
                    students={students}
                    courseScope={courseScope}
                    onSelect={handleSelectStudent}
                  />
                )}
              </div>
            )}

            {activeTab === 'structures' && (
              <Suspense fallback={<TabSkeleton />}>
                <FeeStructureManager
                  rules={rules}
                  sessions={sessions}
                  courseScope={courseScope}
                  onSaveRules={onSaveRules}
                  onApplyToAllStudents={onApplyToAllStudents}
                  isReadOnly={rulesReadOnly}
                />
              </Suspense>
            )}

            {activeTab === 'analytics' && (
              <Suspense fallback={<TabSkeleton />}>
                <div className="space-y-6">
                  <AnalyticsCharts students={students} courseScope={courseScope} />
                  <DashboardSummaryCards students={students} courseScope={courseScope} />
                </div>
              </Suspense>
            )}
          </WorkspaceErrorBoundary>
        </div>
      </motion.div>
    </motion.div>
  );
};
