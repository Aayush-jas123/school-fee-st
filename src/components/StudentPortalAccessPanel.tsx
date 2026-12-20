import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import type { CourseScope, Student } from '../types/feeSystem';
import { ArrowUpRight, DatabaseBackup, Eye, KeyRound, LogIn, Search, ShieldCheck, UserX, Users, XCircle } from 'lucide-react';
import { PORTAL_THEME } from '../theme/portalTheme';
import { getStudentLogin, describeStudentAccess, isStudentLoginEligible, loginKeyFor, formatPortalTimestamp, type StudentLoginMap } from '../utils/studentAuth';
import { getScopeLabel } from '../utils/courseScope';

interface StudentPortalAccessPanelProps {
  /** Already narrowed to the active program by the caller. */
  students: Student[];
  logins: StudentLoginMap;
  courseScope: CourseScope;
  isAdmin: boolean;
  onPreviewStudent: (student: Student) => void;
  onResetPassword: (student: Student) => void;
  onGoToDirectory: () => void;
}

const ACCESS_PILL: Record<string, string> = {
  ready: 'bg-ok/10 text-ok border-ok/25',
  custom: 'bg-warn/10 text-warn border-warn/25',
  inactive: 'bg-danger/10 text-danger border-danger/25',
};

const KpiTile: React.FC<{
  label: string;
  value: number;
  icon: React.ComponentType<{ className?: string }>;
  footnote: string;
}> = ({ label, value, icon: Icon, footnote }) => (
  <div className="bg-surface border border-line rounded-[22px] p-5">
    <div className="flex items-center gap-2 text-ink-3">
      <Icon className="w-4 h-4" />
      <p className="text-[10px] font-bold uppercase tracking-[0.14em]">{label}</p>
    </div>
    <p className="text-2xl font-bold text-ink mt-3 tracking-tight">{value}</p>
    <p className="text-[10px] text-muted mt-1">{footnote}</p>
  </div>
);

/**
 * Read-only register of self-service student accounts for the active program.
 * Resetting a password is the only write action, and it is admin-only: a student
 * who loses their changed password otherwise has no way back in.
 */
export const StudentPortalAccessPanel: React.FC<StudentPortalAccessPanelProps> = ({
  students,
  logins,
  courseScope,
  isAdmin,
  onPreviewStudent,
  onResetPassword,
  onGoToDirectory,
}) => {
  const { classes } = PORTAL_THEME;
  const [search, setSearch] = useState('');

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return students
      .map((student) => ({
        student,
        state: getStudentLogin(student.registrationNo, logins),
        access: describeStudentAccess(student, getStudentLogin(student.registrationNo, logins)),
      }))
      .filter(({ student }) => {
        if (!term) return true;
        return (
          student.name.toLowerCase().includes(term) ||
          loginKeyFor(student.registrationNo).toLowerCase().includes(term) ||
          (student.phone || '').includes(term)
        );
      })
      .sort((a, b) => a.student.name.localeCompare(b.student.name));
  }, [students, logins, search]);

  const counts = useMemo(() => {
    let ready = 0;
    let custom = 0;
    let inactive = 0;
    for (const student of students) {
      const tone = describeStudentAccess(student, getStudentLogin(student.registrationNo, logins)).tone;
      if (tone === 'ready') ready += 1;
      else if (tone === 'custom') custom += 1;
      else inactive += 1;
    }
    return { total: students.length, ready, custom, inactive };
  }, [students, logins]);

  return (
    <div className="space-y-6">
      {/* Panel header */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="bg-surface border border-line rounded-[26px] p-6 md:p-7"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5 mb-2">
              <span className="text-[11px] font-bold text-ink-2 uppercase tracking-[0.14em] bg-white/[0.06] px-2.5 py-1 rounded-full border border-line">
                View-Only
              </span>
              <span className="text-xs font-semibold text-ink-3">{getScopeLabel(courseScope)}</span>
            </div>
            <h2 className="text-lg md:text-xl font-bold text-ink tracking-tight flex items-center gap-2">
              <LogIn className="w-5 h-5 text-ink-3" strokeWidth={2.25} /> Student Portal Access
            </h2>
            <p className={`text-xs ${classes.mutedText} mt-2 max-w-2xl leading-relaxed`}>
              Every admitted student can sign in with their Registration No. The first password is the mobile number
              on their admission record, which they may then change from their own portal. Nothing here can be edited
              except a lost-password reset.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onGoToDirectory}
              className="px-3.5 py-2.5 rounded-2xl bg-surface-2 hover:bg-surface-3 text-ink-2 text-xs font-semibold border border-line hover:border-line-strong transition-all flex items-center gap-2 cursor-pointer"
            >
              <ArrowUpRight className="w-3.5 h-3.5" /> Add a mobile number
            </button>
          </div>
        </div>
      </motion.div>

      {/* KPI tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiTile label="Students" value={counts.total} icon={Users} footnote="In this program" />
        <KpiTile label="Ready to sign in" value={counts.ready} icon={LogIn} footnote="Mobile on record, default password" />
        <KpiTile label="Custom password" value={counts.custom} icon={KeyRound} footnote="Changed it on their own portal" />
        <KpiTile label="Access not active" value={counts.inactive} icon={UserX} footnote="No valid mobile on record" />
      </div>

      {/* Search */}
      <div className="bg-surface border border-line rounded-[22px] p-4 md:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="relative flex-1">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-muted">
              <Search className="w-4 h-4" />
            </div>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, registration no or mobile"
              className="w-full pl-10 pr-4 py-2.5 bg-surface-2 border border-line rounded-2xl text-ink placeholder-muted text-xs focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/10 transition-all"
            />
          </div>
          <p className="text-[10px] text-muted font-semibold uppercase tracking-wider shrink-0">
            Showing {rows.length} of {counts.total}
          </p>
        </div>

        {/* Register table */}
        <div className="overflow-x-auto -mx-1 px-1 mt-4">
          <table className="w-full text-xs border-collapse min-w-[900px]">
            <thead>
              <tr className="text-left text-[10px] font-bold uppercase tracking-wider text-muted border-b border-line">
                <th className="py-2.5 pr-3">Student</th>
                <th className="py-2.5 pr-3">Login ID</th>
                <th className="py-2.5 pr-3">Session</th>
                <th className="py-2.5 pr-3">Mobile on record</th>
                <th className="py-2.5 pr-3">Access</th>
                <th className="py-2.5 pr-3">Last sign-in</th>
                <th className="py-2.5 pr-3 text-center">Visits</th>
                <th className="py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center">
                    <p className="text-xs font-semibold text-ink-2">No student matches this search</p>
                    <p className={`text-[11px] ${classes.mutedText} mt-1`}>Clear the search to see the full register.</p>
                  </td>
                </tr>
              )}
              {rows.map(({ student, state, access }) => (
                <tr key={student.id || student.registrationNo} className="border-b border-line/60 last:border-b-0">
                  <td className="py-3 pr-3">
                    <p className="font-bold text-ink">{student.name}</p>
                    <p className="text-[10px] text-muted">{student.course}</p>
                  </td>
                  <td className="py-3 pr-3 font-mono text-ink-2">{student.registrationNo || '—'}</td>
                  <td className="py-3 pr-3 text-ink-3">{student.session || '—'}</td>
                  <td className="py-3 pr-3 font-mono text-ink-2">
                    {student.phone && student.phone !== '0' ? student.phone : (
                      <span className="text-danger font-sans font-semibold">Missing</span>
                    )}
                  </td>
                  <td className="py-3 pr-3">
                    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold border ${ACCESS_PILL[access.tone]}`} title={access.hint}>
                      {access.tone === 'inactive' ? <XCircle className="w-3 h-3" /> : <ShieldCheck className="w-3 h-3" />}
                      {access.label}
                    </span>
                  </td>
                  <td className="py-3 pr-3 text-ink-3 font-mono whitespace-nowrap">{formatPortalTimestamp(state?.lastLoginAt)}</td>
                  <td className="py-3 pr-3 text-center font-mono text-ink-3">{state?.loginCount ?? 0}</td>
                  <td className="py-3">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => onPreviewStudent(student)}
                        title="Open the portal exactly as this student sees it"
                        className={classes.secondaryPillBtn + ' px-3! py-1.5! text-[10px]! uppercase tracking-wider'}
                      >
                        <Eye className="w-3.5 h-3.5" /> Preview
                      </button>
                      {isAdmin && state?.customPassword && (
                        isStudentLoginEligible(student) ? (
                          <button
                            onClick={() => onResetPassword(student)}
                            title="Clear the student's password so they can sign in with their mobile again"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-surface-2 hover:bg-danger/12 border border-line hover:border-danger/35 text-ink-2 hover:text-danger text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer"
                          >
                            <DatabaseBackup className="w-3.5 h-3.5" /> Reset
                          </button>
                        ) : (
                          // Resetting would remove the only credential this account has
                          <span
                            title="Add a mobile number to this record before resetting, otherwise the student is locked out"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-surface-2 border border-line text-muted text-[10px] font-bold uppercase tracking-wider"
                          >
                            <DatabaseBackup className="w-3.5 h-3.5" /> Reset needs mobile
                          </span>
                        )
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Policy note */}
      <div className="bg-surface-2 border border-line rounded-[22px] p-5 text-[11px] text-ink-3 space-y-2 leading-relaxed">
        <p className="font-bold text-ink-2 uppercase tracking-wider text-[10px]">Enabling access for a student</p>
        <p>
          A student whose record carries no valid mobile shows as <span className="text-danger font-semibold">Not active</span> and
          cannot sign in. Open <span className="text-ink font-semibold">Student Directory</span> → Edit the student → fill
          <span className="text-ink font-semibold"> Phone Number</span> → Save; the portal is live for them immediately.
        </p>
        <p>
          Students only ever see their own profile, fee structure, dues and receipts. Staff records, other students, payments
          and reporting are never exposed on that page, and every sign-in and password change is written to the audit log.
        </p>
      </div>
    </div>
  );
};

export default StudentPortalAccessPanel;
