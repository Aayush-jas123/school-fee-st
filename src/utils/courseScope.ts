import type { AuditLogEntry, CourseFeeRule, CourseScope, CourseType } from '../types/feeSystem';

/**
 * Shared helpers that keep every portal feature locked to the program selected
 * on the Course Selection screen. 'ALL' means the combined read-only overview.
 */

export const isCourseScoped = (scope: CourseScope): scope is CourseType => scope !== 'ALL';

export function filterStudentsByCourse<T extends { course: CourseType }>(items: T[], scope: CourseScope): T[] {
  return scope === 'ALL' ? items : items.filter((item) => item.course === scope);
}

export function filterRulesByCourse(rules: CourseFeeRule[], scope: CourseScope): CourseFeeRule[] {
  return scope === 'ALL' ? rules : rules.filter((rule) => rule.course === scope);
}

/**
 * Best-effort program attribution for audit entries that predate the `course` column.
 * Returns undefined when the entry cannot be attributed to a single program.
 */
export function inferCourseFromLog(log: AuditLogEntry): CourseType | undefined {
  if (log.course) return log.course;
  const text = `${log.action} ${log.details}`;
  const isBed = /B\.?\s?Ed/i.test(text);
  const isJbt = /\b(JBT|D\.?\s?El\.?\s?Ed)\b/i.test(text);
  if (isBed && !isJbt) return 'B.Ed';
  if (isJbt && !isBed) return 'JBT';
  return undefined;
}

/**
 * Logs without a resolvable program stay visible only in the All Programs overview,
 * so a course portal never shows unattributable (and therefore possibly foreign) entries.
 */
export function auditLogMatchesScope(log: AuditLogEntry, scope: CourseScope): boolean {
  if (scope === 'ALL') return true;
  const course = inferCourseFromLog(log);
  return course === scope;
}

export function filterAuditLogsByScope(logs: AuditLogEntry[], scope: CourseScope): AuditLogEntry[] {
  return logs.filter((log) => auditLogMatchesScope(log, scope));
}

/** Short label used in headings, badges and exported file names. */
export function getScopeLabel(scope: CourseScope): string {
  return scope === 'ALL' ? 'All Programs' : `${scope} Program`;
}
