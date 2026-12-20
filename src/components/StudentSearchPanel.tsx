import React, { useState, useMemo, useDeferredValue, useRef, useEffect } from 'react';
import type { Student, CourseScope, FeeStatusType } from '../types/feeSystem';
import { filterStudentsByCourse, getScopeLabel } from '../utils/courseScope';
import { formatCurrencyINR } from '../utils/exportUtils';
import { Search, X, Inbox, ArrowRight, Users } from 'lucide-react';

/** Rendering more than this many matches is wasteful and slows typing on large rosters. */
const MAX_RESULTS = 50;

type DueFilter = 'ALL' | 'DUE' | 'UNPAID' | 'PAID';

const FILTERS: { id: DueFilter; label: string }[] = [
  { id: 'ALL', label: 'All students' },
  { id: 'DUE', label: 'With dues' },
  { id: 'UNPAID', label: 'Unpaid' },
  { id: 'PAID', label: 'Fully paid' },
];

interface StudentSearchPanelProps {
  students: Student[];
  courseScope: CourseScope;
  onSelect: (student: Student) => void;
}

const matchesFilter = (student: Student, filter: DueFilter): boolean => {
  if (filter === 'DUE') return student.remainingFees > 0;
  if (filter === 'UNPAID') return student.feeStatus === 'Unpaid' || student.feeStatus === 'Overdue';
  if (filter === 'PAID') return student.feeStatus === 'Paid';
  return true;
};

const statusTone = (status: FeeStatusType): string => {
  switch (status) {
    case 'Paid':
      return 'bg-ok/12 text-ok border-ok/30';
    case 'Partly Paid':
      return 'bg-warn/12 text-warn border-warn/30';
    case 'Overdue':
      return 'bg-danger/12 text-danger border-danger/30';
    default:
      return 'bg-surface-2 text-ink-2 border-line';
  }
};

export const StudentSearchPanel: React.FC<StudentSearchPanelProps> = ({ students, courseScope, onSelect }) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<DueFilter>('DUE');
  const inputRef = useRef<HTMLInputElement>(null);

  // Keep keystrokes responsive: the heavy list re-filters from the deferred value.
  const deferredQuery = useDeferredValue(query);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const scopedStudents = useMemo(() => filterStudentsByCourse(students, courseScope), [students, courseScope]);

  const results = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    const matched = scopedStudents.filter((s) => {
      if (!matchesFilter(s, filter)) return false;
      if (!q) return true;
      return (
        (s.name || '').toLowerCase().includes(q) ||
        (s.registrationNo || '').toLowerCase().includes(q) ||
        (s.rollNo || '').toLowerCase().includes(q) ||
        (s.phone || '').toLowerCase().includes(q) ||
        (s.fatherName || '').toLowerCase().includes(q) ||
        (s.email || '').toLowerCase().includes(q) ||
        (s.stream || '').toLowerCase().includes(q) ||
        (s.category || '').toLowerCase().includes(q) ||
        (s.session || '').toLowerCase().includes(q) ||
        (s.course || '').toLowerCase().includes(q) ||
        (s.currentSemester || '').toLowerCase().includes(q)
      );
    });

    // Outstanding balances first so the most likely collection target is on top.
    return matched.sort((a, b) => {
      if (b.remainingFees !== a.remainingFees) return b.remainingFees - a.remainingFees;
      return (a.name || '').localeCompare(b.name || '');
    });
  }, [scopedStudents, deferredQuery, filter]);

  const visible = results.slice(0, MAX_RESULTS);
  const totalDueInScope = useMemo(
    () => scopedStudents.reduce((sum, s) => sum + Math.max(0, s.remainingFees), 0),
    [scopedStudents]
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && visible.length > 0) {
      e.preventDefault();
      onSelect(visible[0]);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {/* Search controls */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={2.25} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search name, registration no, roll no, phone, father name, session..."
            className="w-full pl-10 pr-9 py-3 bg-surface-2 border border-line rounded-2xl text-sm text-ink placeholder-muted focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] font-medium transition-all"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink-2 p-1 rounded-full cursor-pointer"
              title="Clear search"
            >
              <X className="w-3.5 h-3.5" strokeWidth={2.25} />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 bg-surface-2 border border-line rounded-2xl p-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
                filter === f.id ? 'bg-accent text-accent-fg hover:bg-white shadow-[0_4px_14px_rgba(0,0,0,0.45)]' : 'text-ink-2 hover:text-ink hover:bg-surface-3'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Scope summary */}
      <div className="flex items-center justify-between text-[11px] text-ink-3 px-0.5">
        <span className="flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5" />
          {scopedStudents.length} student{scopedStudents.length === 1 ? '' : 's'} in {getScopeLabel(courseScope)} · {formatCurrencyINR(totalDueInScope)} outstanding
        </span>
        {deferredQuery.trim() && (
          <span className="font-semibold text-ink-2">
            {results.length} match{results.length === 1 ? '' : 'es'} for “{deferredQuery.trim()}”
          </span>
        )}
      </div>

      {/* Results */}
      {visible.length === 0 ? (
        <div className="bg-surface-2 border border-dashed border-line-strong rounded-[22px] p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-white/[0.06] border border-line flex items-center justify-center mx-auto">
            <Inbox className="w-5 h-5 text-ink-3" strokeWidth={2.25} />
          </div>
          <p className="text-sm font-bold text-ink-2">
            {deferredQuery.trim()
              ? `No student matches “${deferredQuery.trim()}” in the ${getScopeLabel(courseScope)} portal`
              : 'No student in this filter'}
          </p>
          <p className="text-xs text-ink-3 max-w-md mx-auto">
            {deferredQuery.trim()
              ? 'Try the registration number, a phone number or the father name. Other programs stay hidden inside a single-course portal.'
              : 'Switch the filter above to see students with a different payment status.'}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {visible.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => onSelect(s)}
              className="w-full text-left bg-surface border border-line hover:border-line-strong hover:bg-white/[0.03] rounded-[22px] p-4 transition-all cursor-pointer flex items-center justify-between gap-4 group"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-bold text-ink truncate">{s.name}</span>
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-surface-2 text-ink-3 border border-line">
                    {s.course}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-surface-2 text-ink-3 border border-line">
                    {s.session}
                  </span>
                  <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider border ${statusTone(s.feeStatus)}`}>
                    {s.feeStatus}
                  </span>
                </div>
                <div className="text-[11px] text-ink-3 mt-1 font-mono truncate">
                  {s.registrationNo} · Roll {s.rollNo} · {s.phone || 'no phone'} · {s.currentSemester || '—'}
                </div>
              </div>

              <div className="text-right shrink-0">
                <div className="text-[10px] text-ink-3 uppercase tracking-wider font-bold">Balance</div>
                <div className={`text-sm font-bold tabular-nums ${s.remainingFees > 0 ? 'text-ink' : 'text-ink-3'}`}>
                  {formatCurrencyINR(s.remainingFees)}
                </div>
                <div className="text-[10px] text-ink-3 mt-0.5 flex items-center justify-end gap-1">
                  Collect
                  <ArrowRight className="w-3 h-3 text-muted group-hover:text-ink transition-colors" strokeWidth={2.25} />
                </div>
              </div>
            </button>
          ))}

          {results.length > MAX_RESULTS && (
            <p className="text-[11px] text-ink-3 text-center pt-1">
              Showing first {MAX_RESULTS} of {results.length} matches — keep typing to narrow the list.
            </p>
          )}
        </div>
      )}
    </div>
  );
};
