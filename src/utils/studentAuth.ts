import type { Student, StudentLoginState } from '../types/feeSystem';

/**
 * Credential helpers for the self-service student portal.
 *
 * A student signs in with their Registration No. The initial password is the
 * mobile number already stored on their admission record, so no credential has
 * to be created or emailed by staff. Once the student changes it, the custom
 * password shadows the mobile for that account only.
 */

const STUDENT_LOGINS_KEY = 'shanti_student_logins_v1';

// Separate marker so a student session can be cleared without touching the
// program/session preferences that staff state relies on.
export const STUDENT_SESSION_KEY = 'shanti_student_session';

export type StudentLoginMap = Record<string, StudentLoginState>;

export type StudentAuthResult =
  | { status: 'ok'; student: Student }
  | { status: 'unknown_id' }
  | { status: 'not_active' }
  | { status: 'wrong_password' };

/** Accounts are keyed by the uppercase registration number used at sign-in. */
export function loginKeyFor(registrationNo: string | null | undefined): string {
  return (registrationNo || '').trim().toUpperCase();
}

/**
 * Reduces any stored or typed number to a bare Indian mobile:
 * digits only, then a leading country code or trunk prefix is dropped.
 */
export function normalizeMobile(raw?: string | null): string {
  if (!raw) return '';
  let digits = String(raw).replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return digits;
}

/**
 * Portal access needs a real mobile on record. Seed and imported rows often
 * carry "0" as a placeholder, which must not become a shared password.
 */
export function isStudentLoginEligible(student: Student): boolean {
  const mobile = normalizeMobile(student.phone);
  return mobile.length === 10 && mobile !== '0000000000';
}

export function getStudentLogins(): StudentLoginMap {
  try {
    const raw = localStorage.getItem(STUDENT_LOGINS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as StudentLoginMap;
    }
  } catch (err) {
    console.error('Error loading student portal logins:', err);
  }
  return {};
}

export function saveStudentLogins(map: StudentLoginMap): void {
  try {
    localStorage.setItem(STUDENT_LOGINS_KEY, JSON.stringify(map));
  } catch (err) {
    console.error('Error saving student portal logins:', err);
  }
}

export function getStudentLogin(
  registrationNo: string | null | undefined,
  logins: StudentLoginMap,
): StudentLoginState | null {
  const key = loginKeyFor(registrationNo);
  return key ? logins[key] ?? null : null;
}

/** The password that currently opens this account, or null when none exists. */
export function getEffectivePassword(student: Student, logins: StudentLoginMap): string | null {
  const stored = getStudentLogin(student.registrationNo, logins);
  if (stored?.customPassword) return stored.customPassword;
  return isStudentLoginEligible(student) ? normalizeMobile(student.phone) : null;
}

/** Case-sensitive for custom passwords, digit-normalised for a mobile password. */
function credentialMatches(typed: string, effective: string): boolean {
  if (typed === effective) return true;
  const typedDigits = normalizeMobile(typed);
  return typedDigits.length >= 10 && typedDigits === effective;
}

export function authenticateStudent(
  loginId: string,
  password: string,
  students: Student[],
  logins: StudentLoginMap,
): StudentAuthResult {
  const key = loginKeyFor(loginId);
  if (!key) return { status: 'unknown_id' };

  const student = students.find((s) => loginKeyFor(s.registrationNo) === key);
  if (!student) return { status: 'unknown_id' };

  const effective = getEffectivePassword(student, logins);
  if (!effective) return { status: 'not_active' };
  if (!credentialMatches(password.trim(), effective)) return { status: 'wrong_password' };

  return { status: 'ok', student };
}

/**
 * Validates a self-service password change and returns the next stored state.
 * The mobile on record can never be reused as the new password, otherwise the
 * account silently falls back to its default credential.
 */
export function validateStudentPasswordChange(
  student: Student,
  currentPassword: string,
  newPassword: string,
  logins: StudentLoginMap,
): { ok: boolean; message: string; state?: StudentLoginState } {
  const effective = getEffectivePassword(student, logins);
  if (!effective) {
    return { ok: false, message: 'Portal access is not active for this roll yet. Please contact the accounts office.' };
  }
  if (!credentialMatches(currentPassword.trim(), effective)) {
    return { ok: false, message: 'Current password is incorrect.' };
  }

  const next = newPassword.trim();
  if (next.length < 6 || next.length > 32) {
    return { ok: false, message: 'New password must be 6 to 32 characters long.' };
  }
  if (/\s/.test(next)) {
    return { ok: false, message: 'New password cannot contain spaces.' };
  }
  if (next === effective) {
    return { ok: false, message: 'New password must be different from the current password.' };
  }
  if (normalizeMobile(next) === normalizeMobile(student.phone) && normalizeMobile(student.phone).length === 10) {
    return { ok: false, message: 'Choose a password other than your registered mobile number.' };
  }

  const previous = getStudentLogin(student.registrationNo, logins);
  return {
    ok: true,
    message: 'Password updated.',
    state: {
      registrationNo: loginKeyFor(student.registrationNo),
      customPassword: next,
      passwordChangedAt: new Date().toISOString(),
      lastLoginAt: previous?.lastLoginAt,
      loginCount: previous?.loginCount ?? 0,
    },
  };
}

/** Stamps a successful sign-in and returns a new map for React state. */
export function recordStudentLogin(registrationNo: string, logins: StudentLoginMap): StudentLoginMap {
  const key = loginKeyFor(registrationNo);
  if (!key) return logins;
  const previous = logins[key];
  return {
    ...logins,
    [key]: {
      registrationNo: key,
      customPassword: previous?.customPassword,
      passwordChangedAt: previous?.passwordChangedAt,
      lastLoginAt: new Date().toISOString(),
      loginCount: (previous?.loginCount ?? 0) + 1,
    },
  };
}

export type StudentAccessTone = 'ready' | 'custom' | 'inactive';

export interface StudentAccessSummary {
  tone: StudentAccessTone;
  label: string;
  hint: string;
}

/** Single source of truth for the register pill and the portal status card. */
export function describeStudentAccess(
  student: Student,
  state: StudentLoginState | null | undefined,
): StudentAccessSummary {
  if (state?.customPassword) {
    return {
      tone: 'custom',
      label: 'Custom password set',
      hint: 'The student changed their own password; the mobile no longer signs in.',
    };
  }
  if (isStudentLoginEligible(student)) {
    return {
      tone: 'ready',
      label: 'Ready to sign in',
      hint: 'Password is the mobile number on record.',
    };
  }
  return {
    tone: 'inactive',
    label: 'Not active — no mobile on record',
    hint: 'Add the phone number in Student Directory → Edit to enable access.',
  };
}

export function formatPortalTimestamp(iso?: string | null): string {
  if (!iso) return 'Never';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
