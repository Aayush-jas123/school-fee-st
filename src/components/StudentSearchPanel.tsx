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
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'Partly Paid':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'Overdue':
      return 'bg-red-50 text-red-700 border-red-200';
    default:
      return 'bg-stone-100 text-stone-600 border-stone-200';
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
    <div className="mx-auto max-w-4xl space-y-4">
      {/* Search controls */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search name, registration no, roll no, phone, father name, session..."
            className="w-full pl-9 pr-9 py-2.5 bg-stone-50/70 border border-stone-200 rounded-xl text-sm text-stone-900 placeholder-stone-500 focus:outline-none focus:border-rose-800/50 font-medium"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-500 hover:text-stone-900 p-1 rounded-full cursor-pointer"
              title="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 bg-stone-100/70 border border-stone-200 rounded-xl p-1">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                filter === f.id ? 'bg-rose-800 text-stone-50 shadow-sm' : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Scope summary */}
      <div className="flex items-center justify-between text-[11px] text-stone-500 px-0.5">
        <span className="flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5" />
          {scopedStudents.length} student{scopedStudents.length === 1 ? '' : 's'} in {getScopeLabel(courseScope)} · {formatCurrencyINR(totalDueInScope)} outstanding
        </span>
        {deferredQuery.trim() && (
          <span className="font-semibold text-stone-600">
            {results.length} match{results.length === 1 ? '' : 'es'} for “{deferredQuery.trim()}”
          </span>
        )}
      </div>

      {/* Results */}
      {visible.length === 0 ? (
        <div className="bg-stone-50/60 border border-dashed border-stone-300 rounded-2xl p-10 text-center space-y-2">
          <Inbox className="w-8 h-8 text-stone-400 mx-auto" />
          <p className="text-sm font-bold text-stone-700">
            {deferredQuery.trim()
              ? `No student matches “${deferredQuery.trim()}” in the ${getScopeLabel(courseScope)} portal`
              : 'No student in this filter'}
          </p>
          <p className="text-xs text-stone-500 max-w-md mx-auto">
            {deferredQuery.trim()
              ? 'Try the registration number, a phone number or the father name. Other programs stay hidden inside a single-course portal.'
              : 'Switch the filter above to see students with a different payment status.'}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {visible.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => onSelect(s)}
              className="w-full text-left bg-white border border-stone-200 hover:border-rose-800/40 hover:bg-stone-50/60 rounded-2xl p-3.5 transition-all cursor-pointer flex items-center justify-between gap-4 group"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-bold text-stone-900 truncate">{s.name}</span>
                  <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-stone-100 text-stone-600 border border-stone-200">
                    {s.course}
                  </span>
                  <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-stone-100 text-stone-600 border border-stone-200">
                    {s.session}
                  </span>
                  <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider border ${statusTone(s.feeStatus)}`}>
                    {s.feeStatus}
                  </span>
                </div>
                <div className="text-[11px] text-stone-500 mt-1 font-mono truncate">
                  {s.registrationNo} · Roll {s.rollNo} · {s.phone || 'no phone'} · {s.currentSemester || '—'}
                </div>
              </div>

              <div className="text-right shrink-0">
                <div className="text-[10px] text-stone-500 uppercase tracking-wider font-bold">Balance</div>
                <div className={`text-sm font-bold ${s.remainingFees > 0 ? 'text-stone-900' : 'text-stone-500'}`}>
                  {formatCurrencyINR(s.remainingFees)}
                </div>
                <div className="text-[10px] text-stone-500 mt-0.5 flex items-center justify-end gap-1">
                  Collect
                  <ArrowRight className="w-3 h-3 text-stone-400 group-hover:text-rose-800 transition-colors" />
                </div>
              </div>
            </button>
          ))}

          {results.length > MAX_RESULTS && (
            <p className="text-[11px] text-stone-500 text-center pt-1">
              Showing first {MAX_RESULTS} of {results.length} matches — keep typing to narrow the list.
            </p>
          )}
        </div>
      )}
    </div>
  );
};
