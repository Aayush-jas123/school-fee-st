import { supabase, isSupabaseConfigured } from '../lib/supabase';
import type { Student, AuditLogEntry, CourseFeeRule, FeeBreakdown, PaymentRecord, SeatTypeFees, StudentLoginState } from '../types/feeSystem';
import { buildPeriodFeeSlots } from '../types/feeSystem';
import { INITIAL_STUDENTS } from '../data/mockStudents';
import {
  getStoredStudents,
  saveStoredStudents,
  getStoredAuditLogs,
  saveStoredAuditLogs,
  addAuditLog as addStoredAuditLog,
  getStoredFeeRules,
  saveFeeRules as saveStoredFeeRules,
} from '../utils/storage';
import {
  getStudentLogins,
  saveStudentLogins,
  loginKeyFor,
  type StudentLoginMap,
} from '../utils/studentAuth';

// Helper to sanitize dates for Postgres DATE columns (must be YYYY-MM-DD or null)
const sanitizeDate = (dateStr?: string | null): string | null => {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const trimmed = dateStr.trim();
  if (!trimmed || trimmed === 'N/A' || trimmed === 'null' || trimmed === 'undefined') return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const parsed = Date.parse(trimmed);
  if (isNaN(parsed)) return null;
  return new Date(parsed).toISOString().slice(0, 10);
};

// Safe JSON parser helper for JSONB columns
const parseJsonField = <T>(val: any, fallback: T): T => {
  if (val === null || val === undefined) return fallback;
  if (typeof val === 'object') return val as T;
  if (typeof val === 'string') {
    try {
      return JSON.parse(val) as T;
    } catch {
      return fallback;
    }
  }
  return fallback;
};

// Helper to convert database row (snake_case) to Student interface (camelCase)
const mapRowToStudent = (row: any): Student => {
  const feeBreakdown = parseJsonField<FeeBreakdown>(row.fee_breakdown, {
    tuitionFee: 0,
    admissionFee: 0,
    examFee: 0,
    libraryFee: 0,
    developmentFee: 0,
    labFee: 0,
  });

  const parsedPaymentHistory = parseJsonField<PaymentRecord[]>(row.payment_history, []);
  const parsedSemesterFees = parseJsonField<any>(row.semester_fees, null);
  const totalFees = Number(row.total_fees || 0);
  const discountAmount = Number(row.discount_amount || 0);
  const effectiveTotal = Math.max(0, totalFees - discountAmount);

  // Compute total paid from actual payment history if history exists
  const paymentHistorySum = parsedPaymentHistory.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const paidTillNow = Math.max(Number(row.paid_till_now || 0), paymentHistorySum);
  const remainingFees = Math.max(0, effectiveTotal - paidTillNow);

  let feeStatus: Student['feeStatus'] = row.fee_status;
  if (!['Paid', 'Partly Paid', 'Unpaid', 'Overdue'].includes(feeStatus)) {
    if (effectiveTotal > 0 && paidTillNow >= effectiveTotal) feeStatus = 'Paid';
    else if (paidTillNow > 0) feeStatus = 'Partly Paid';
    else feeStatus = 'Unpaid';
  } else if (effectiveTotal > 0 && paidTillNow >= effectiveTotal) {
    feeStatus = 'Paid';
  } else if (paidTillNow > 0 && feeStatus === 'Unpaid') {
    feeStatus = 'Partly Paid';
  }

  return {
    id: row.id,
    registrationNo: row.registration_no,
    name: row.name,
    fatherName: row.father_name,
    phone: row.phone || '',
    whatsappNo: row.whatsapp_no || row.phone || '',
    email: row.email || '',
    course: row.course,
    stream: row.stream || 'Arts',
    seatType: row.seat_type || undefined,
    semester: row.semester,
    currentSemester: row.current_semester || row.semester || (row.course === 'JBT' ? 'Session 1' : 'Sem 1'),
    rollNo: row.roll_no || '',
    session: row.session,
    totalFees,
    paidTillNow,
    remainingFees,
    feeStatus,
    nextDueDate: row.next_due_date || '',
    address: row.address || '',
    category: row.category || 'General',
    feeBreakdown,
    semesterFees: parsedSemesterFees || buildPeriodFeeSlots(row.course, effectiveTotal, paidTillNow),
    paymentHistory: parsedPaymentHistory,
    discountAmount,
    scholarshipApplied: row.scholarship_applied || undefined,
    lastReminderSent: row.last_reminder_sent || undefined,
    notes: row.notes || undefined,
    updatedAt: row.updated_at || row.created_at || new Date().toISOString(),
  };
};

// Helper to convert Student interface to database row format (snake_case)
// NOTE: seat_type is not a column in public.students table; stored in memory/metadata
const mapStudentToRow = (student: Student) => {
  return {
    id: student.id || `STU-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    registration_no: (student.registrationNo || `REG-${Date.now()}`).trim(),
    name: student.name || 'Unknown',
    father_name: student.fatherName || '-',
    phone: student.phone || '0',
    whatsapp_no: student.whatsappNo || student.phone || '',
    email: student.email || '',
    course: (student.course === 'JBT' || student.course === 'B.Ed') ? student.course : 'B.Ed',
    stream: student.stream || 'Arts',
    semester: student.semester || (student.course === 'JBT' ? 'Session 1' : 'Sem 1'),
    current_semester: student.currentSemester || student.semester || (student.course === 'JBT' ? 'Session 1' : 'Sem 1'),
    roll_no: student.rollNo || '-',
    session: student.session || '2026-2027',
    total_fees: Number(student.totalFees) || 0,
    paid_till_now: Number(student.paidTillNow) || 0,
    remaining_fees: Number(student.remainingFees) || 0,
    fee_status: ['Paid', 'Partly Paid', 'Unpaid', 'Overdue'].includes(student.feeStatus) ? student.feeStatus : 'Unpaid',
    next_due_date: sanitizeDate(student.nextDueDate),
    address: student.address || '',
    category: ['General', 'OBC', 'SC', 'ST'].includes(student.category) ? student.category : 'General',
    fee_breakdown: student.feeBreakdown || {},
    semester_fees: student.semesterFees || [],
    payment_history: student.paymentHistory || [],
    discount_amount: Number(student.discountAmount) || 0,
    scholarship_applied: student.scholarshipApplied || null,
    last_reminder_sent: student.lastReminderSent || null,
    notes: student.notes || null,
    updated_at: student.updatedAt || new Date().toISOString(),
  };
};

// Intelligently merge local and remote student lists so that no imported or recorded data is ever lost
export function mergeStudentLists(localList: Student[], remoteList: Student[]): Student[] {
  if (!localList || localList.length === 0) return remoteList || [];
  if (!remoteList || remoteList.length === 0) return localList || [];

  const map = new Map<string, Student>();
  const getKey = (s: Student) => (s.registrationNo ? s.registrationNo.trim().toUpperCase() : s.id);

  // First populate with local
  for (const student of localList) {
    const key = getKey(student);
    if (key) map.set(key, student);
  }

  // Merge remote
  for (const remote of remoteList) {
    const key = getKey(remote);
    if (!key) continue;

    const local = map.get(key);
    if (!local) {
      // Remote has student that local does not have
      map.set(key, remote);
    } else {
      // Both exist: merge payment histories deduplicated by id or transactionRef
      const paymentMap = new Map<string, PaymentRecord>();
      for (const p of (remote.paymentHistory || [])) {
        paymentMap.set(p.id || p.transactionRef, p);
      }
      for (const p of (local.paymentHistory || [])) {
        paymentMap.set(p.id || p.transactionRef, p);
      }
      const mergedPayments = Array.from(paymentMap.values()).sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      );

      const historySum = mergedPayments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
      const paidTillNow = Math.max(Number(remote.paidTillNow || 0), Number(local.paidTillNow || 0), historySum);

      // Determine preferred base details:
      // If local has newer timestamp and local payments >= remote payments, prefer local; otherwise prefer remote
      const localTime = local.updatedAt ? new Date(local.updatedAt).getTime() : 0;
      const remoteTime = remote.updatedAt ? new Date(remote.updatedAt).getTime() : 0;
      const preferLocal = localTime > remoteTime && (local.paymentHistory?.length || 0) >= (remote.paymentHistory?.length || 0);

      const base = preferLocal ? { ...remote, ...local } : { ...local, ...remote };

      const totalFees = Math.max(Number(base.totalFees) || 0, Number(remote.totalFees) || 0, Number(local.totalFees) || 0);
      const discount = base.discountAmount || 0;
      const effectiveTotal = Math.max(0, totalFees - discount);
      const remainingFees = Math.max(0, effectiveTotal - paidTillNow);

      let feeStatus: Student['feeStatus'] = 'Unpaid';
      if (effectiveTotal > 0 && paidTillNow >= effectiveTotal) {
        feeStatus = 'Paid';
      } else if (paidTillNow > 0) {
        feeStatus = 'Partly Paid';
      }

      // Merge semesterFees slot payments
      const semesterFees = base.semesterFees && base.semesterFees.length > 0
        ? base.semesterFees
        : buildPeriodFeeSlots(base.course, effectiveTotal, paidTillNow);

      map.set(key, {
        ...base,
        totalFees,
        paidTillNow,
        remainingFees,
        feeStatus,
        semesterFees,
        paymentHistory: mergedPayments,
        seatType: local.seatType || remote.seatType,
        stream: local.stream || remote.stream || 'Arts',
        currentSemester: local.currentSemester || remote.currentSemester || (base.course === 'JBT' ? 'Session 1' : 'Sem 1'),
        updatedAt: preferLocal ? local.updatedAt : (remote.updatedAt || new Date().toISOString()),
      });
    }
  }

  return Array.from(map.values());
}

// Track whether Supabase is actively responding or unavailable (e.g. invalid host / offline)
let isSupabaseReachable: boolean | null = null;

export function getSupabaseReachable(): boolean {
  return isSupabaseReachable === true;
}

// Async Student Operations
export async function fetchStudentsFromDB(): Promise<Student[]> {
  const localStudents = getStoredStudents();

  if (isSupabaseConfigured() && supabase && isSupabaseReachable !== false) {
    try {
      // First, test connection with a lightweight check
      const { data: existing, error: checkError } = await supabase.from('students').select('id').limit(1);

      if (checkError) {
        console.warn('[Supabase] Cloud database unavailable, using LocalStorage:', checkError.message);
        isSupabaseReachable = false;
        return localStudents;
      }

      // Connection succeeded
      isSupabaseReachable = true;

      // If the cloud table is completely empty (first-time setup)
      if (Array.isArray(existing) && existing.length === 0) {
        console.log('[Supabase] Cloud table empty, seeding with existing local students or defaults...');
        const toSeed = localStudents.length > 0 ? localStudents : INITIAL_STUDENTS;
        await syncAllStudentsToDB(toSeed);
        return toSeed;
      }

      const { data, error } = await supabase
        .from('students')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.warn('[Supabase] Fetch error, falling back to local storage:', error.message);
        return localStudents;
      }

      if (data && data.length > 0) {
        const fetchedStudents = data.map(mapRowToStudent);
        // CRITICAL FIX: Merge cloud records with local records so imported records are never wiped
        const mergedStudents = mergeStudentLists(localStudents, fetchedStudents);
        saveStoredStudents(mergedStudents);

        // If local had records not yet in cloud, push merged dataset to cloud in background
        if (mergedStudents.length > fetchedStudents.length) {
          console.log(`[Supabase] Pushing ${mergedStudents.length - fetchedStudents.length} local records to cloud...`);
          syncAllStudentsToDB(mergedStudents).catch((e) => console.warn('[Supabase] Background sync failed:', e));
        }

        return mergedStudents;
      }
    } catch (err: any) {
      console.warn('[Supabase] Connection failed, falling back to local storage:', err?.message || err);
      isSupabaseReachable = false;
    }
  }
  return localStudents;
}

export async function syncAllStudentsToDB(studentsList?: Student[]): Promise<boolean> {
  const studentsToSync = studentsList && studentsList.length > 0 ? studentsList : getStoredStudents();
  if (studentsToSync.length === 0) return true;

  if (isSupabaseConfigured() && supabase && isSupabaseReachable !== false) {
    try {
      console.log(`[Supabase] Syncing ${studentsToSync.length} students to Supabase in batches...`);
      const rows = studentsToSync.map(mapStudentToRow);
      const BATCH_SIZE = 50;
      let anyError = false;

      for (let i = 0; i < rows.length; i += BATCH_SIZE) {
        const batch = rows.slice(i, i + BATCH_SIZE);
        let { error } = await supabase.from('students').upsert(batch, { onConflict: 'registration_no' });
        if (error) {
          // Fallback to conflict on primary key 'id'
          const retry = await supabase.from('students').upsert(batch, { onConflict: 'id' });
          if (retry.error) {
            console.error(`[Supabase] Error syncing batch ${Math.floor(i / BATCH_SIZE) + 1}:`, retry.error.message, retry.error.details);
            anyError = true;
          }
        }
      }

      if (!anyError) {
        console.log(`[Supabase] Successfully synced all ${studentsToSync.length} students`);
        return true;
      }
      return false;
    } catch (err) {
      console.error('[Supabase] Failed to sync all students:', err);
      return false;
    }
  } else {
    console.log('[Supabase] Not configured or offline, skipping sync (data safely stored locally)');
    return true;
  }
}

export async function saveStudentToDB(student: Student): Promise<void> {
  // Always update LocalStorage immediately for responsive UI
  const current = getStoredStudents();
  const studentKey = (student.registrationNo || '').trim().toUpperCase();
  const index = current.findIndex(
    (s) => s.id === student.id || (studentKey && (s.registrationNo || '').trim().toUpperCase() === studentKey)
  );

  let updatedList: Student[];
  if (index >= 0) {
    updatedList = [...current];
    updatedList[index] = { ...current[index], ...student };
  } else {
    updatedList = [student, ...current];
  }
  saveStoredStudents(updatedList);

  // Sync to Supabase if available and reachable
  if (isSupabaseConfigured() && supabase && isSupabaseReachable !== false) {
    try {
      const row = mapStudentToRow(student);
      let { error } = await supabase.from('students').upsert(row, { onConflict: 'registration_no' });
      if (error) {
        const retry = await supabase.from('students').upsert(row, { onConflict: 'id' });
        if (retry.error) {
          console.error('[Supabase] Error saving student to Supabase:', retry.error.message, retry.error.details);
        } else {
          console.log(`[Supabase] Successfully saved ${student.name} via PK fallback`);
        }
      } else {
        console.log(`[Supabase] Successfully saved ${student.name} to cloud database`);
      }
    } catch (err) {
      console.error('Failed to sync student to Supabase:', err);
    }
  }
}

export async function deleteStudentFromDB(studentId: string, registrationNo?: string): Promise<boolean> {
  // 1. Immediately remove from local storage
  const current = getStoredStudents();
  const updated = current.filter((s) => s.id !== studentId && (!registrationNo || s.registrationNo !== registrationNo));
  saveStoredStudents(updated);

  // 2. Remove from Supabase if connected
  if (isSupabaseConfigured() && supabase && isSupabaseReachable !== false) {
    try {
      let query = supabase.from('students').delete();
      if (registrationNo && registrationNo.trim()) {
        query = query.or(`id.eq.${studentId},registration_no.eq.${registrationNo.trim()}`);
      } else {
        query = query.eq('id', studentId);
      }
      const { error } = await query;
      if (error) {
        console.error('[Supabase] Error deleting student from database:', error.message);
        return false;
      }
      console.log(`[Supabase] Successfully deleted student (${studentId} / ${registrationNo}) from cloud database`);
      return true;
    } catch (err) {
      console.error('[Supabase] Failed to delete student from cloud database:', err);
      return false;
    }
  }
  return true;
}

// Async Audit Log Operations
export async function fetchAuditLogsFromDB(): Promise<AuditLogEntry[]> {
  const localLogs = getStoredAuditLogs();
  if (isSupabaseConfigured() && supabase && isSupabaseReachable !== false) {
    try {
      const { data, error } = await supabase
        .from('audit_logs')
        .select('*')
        .order('timestamp', { ascending: false })
        .limit(200);

      if (error) {
        console.warn('[Supabase] Failed to fetch audit logs:', error.message);
        return localLogs;
      }

      if (Array.isArray(data) && data.length > 0) {
        const mappedLogs: AuditLogEntry[] = data.map((row: any) => ({
          id: row.id,
          timestamp: row.timestamp,
          action: row.action,
          details: row.details,
          staffName: row.staff_name || row.staffName || 'Accounts Office',
          course: (row.course === 'JBT' || row.course === 'B.Ed') ? row.course : undefined,
          type: (['PAYMENT', 'STUDENT_ADD', 'STUDENT_EDIT', 'REMINDER', 'SETTINGS', 'SYSTEM'].includes(row.type)
            ? row.type
            : 'SETTINGS') as AuditLogEntry['type'],
        }));

        // Merge with local logs so any unsynced local logs are not lost, filtering legacy dummy entries
        const remoteIds = new Set(mappedLogs.map((l) => l.id));
        const unsyncedLocal = localLogs.filter((l) => !remoteIds.has(l.id) && l.id !== 'LOG-1001' && l.id !== 'LOG-1002');
        const combined = [...mappedLogs, ...unsyncedLocal]
          .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
          .slice(0, 300);

        saveStoredAuditLogs(combined);
        return combined;
      }
    } catch (err) {
      console.warn('Audit logs fetch failed from Supabase:', err);
    }
  }
  return localLogs.filter((l) => l.id !== 'LOG-1001' && l.id !== 'LOG-1002');
}

export async function addAuditLogToDB(entry: Omit<AuditLogEntry, 'id' | 'timestamp'>): Promise<AuditLogEntry> {
  const uniqueSuffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  const logId = `LOG-${Date.now()}-${uniqueSuffix}`;
  const timestamp = new Date().toISOString();
  const staffName = entry.staffName || 'Accounts Office';

  const newLog: AuditLogEntry = {
    ...entry,
    id: logId,
    timestamp,
    staffName,
  };

  // 1. Immediately store in local cache
  addStoredAuditLog(newLog);

  // 2. Persist to Supabase
  if (isSupabaseConfigured() && supabase && isSupabaseReachable !== false) {
    try {
      const allowedType = ['PAYMENT', 'STUDENT_ADD', 'STUDENT_EDIT', 'REMINDER', 'SETTINGS'].includes(entry.type)
        ? entry.type
        : 'SETTINGS';
      const row = {
        id: logId,
        timestamp,
        action: entry.action,
        details: entry.details,
        staff_name: staffName,
        course: entry.course ?? null,
        type: allowedType,
      };
      const { error } = await supabase.from('audit_logs').insert([row]);
      if (error) {
        console.warn('[Supabase] Audit log insert error:', error.message);
      } else {
        console.log(`[Supabase] Recorded audit log: ${entry.action} (${logId})`);
      }
    } catch (err) {
      console.error('Error inserting audit log to Supabase:', err);
    }
  }
  return newLog;
}

// Async Fee Rules Operations
export async function fetchFeeRulesFromDB(): Promise<CourseFeeRule[]> {
  const localRules = getStoredFeeRules();
  if (isSupabaseConfigured() && supabase && isSupabaseReachable !== false) {
    try {
      const { data, error } = await supabase.from('fee_rules').select('*');
      if (!error && Array.isArray(data) && data.length > 0) {
        const mapped = data.map((row: any) => ({
          course: row.course,
          session: row.session || '2026-2027',
          tuitionFee: Number(row.tuition_fee),
          admissionFee: Number(row.admission_fee),
          examFee: Number(row.exam_fee),
          libraryFee: Number(row.library_fee),
          developmentFee: Number(row.development_fee),
          labFee: Number(row.lab_fee),
          lateFeePerDay: Number(row.late_fee_per_day),
          seatTypeFees: (typeof row.seat_type_fees === 'string' ? JSON.parse(row.seat_type_fees) : row.seat_type_fees) as SeatTypeFees[] || [],
          scholarshipDiscounts: row.scholarship_discounts,
          // A database without the period_fees column yields null; undefined keeps the equal split fallback.
          periodFees: (typeof row.period_fees === 'string' ? JSON.parse(row.period_fees) : row.period_fees) || undefined,
        }));
        saveStoredFeeRules(mapped);
        return mapped;
      }
    } catch (err) {
      console.warn('Failed to fetch fee rules from Supabase:', err);
    }
  }
  return localRules;
}

export async function saveFeeRulesToDB(rules: CourseFeeRule[]): Promise<void> {
  saveStoredFeeRules(rules);

  if (isSupabaseConfigured() && supabase && isSupabaseReachable !== false) {
    try {
      const rows = rules.map((r) => ({
        course: r.course,
        session: r.session,
        tuition_fee: r.tuitionFee,
        admission_fee: r.admissionFee,
        exam_fee: r.examFee,
        library_fee: r.libraryFee,
        development_fee: r.developmentFee,
        lab_fee: r.labFee,
        late_fee_per_day: r.lateFeePerDay,
        seat_type_fees: JSON.stringify(r.seatTypeFees || []),
        scholarship_discounts: r.scholarshipDiscounts,
        period_fees: r.periodFees || {},
        updated_at: new Date().toISOString(),
      }));
      await supabase.from('fee_rules').upsert(rows);
    } catch (err) {
      console.error('Failed to sync fee rules to Supabase:', err);
    }
  }
}

// ---------------------------------------------------------------------------
// Student Portal Credentials
// The students table already carries the initial password (the mobile number),
// so this table only has to remember accounts that changed it, plus sign-in
// activity. An absent table degrades to local-only, exactly like audit_logs.
// ---------------------------------------------------------------------------

const mapRowToStudentLogin = (row: any): StudentLoginState => ({
  registrationNo: loginKeyFor(row.registration_no),
  customPassword: row.custom_password || undefined,
  passwordChangedAt: row.password_changed_at || undefined,
  lastLoginAt: row.last_login_at || undefined,
  loginCount: Number(row.login_count || 0),
});

const latestIso = (a?: string | null, b?: string | null): string | undefined => {
  if (!a) return b || undefined;
  if (!b) return a;
  return new Date(a).getTime() >= new Date(b).getTime() ? a : b;
};

export async function fetchStudentLoginsFromDB(): Promise<StudentLoginMap> {
  const localLogins = getStudentLogins();

  if (isSupabaseConfigured() && supabase && isSupabaseReachable !== false) {
    try {
      const { data, error } = await supabase.from('student_logins').select('*');
      if (error) {
        console.warn('[Supabase] Failed to fetch student logins:', error.message);
        return localLogins;
      }
      if (!Array.isArray(data)) return localLogins;

      const merged: StudentLoginMap = { ...localLogins };
      for (const row of data) {
        const remote = mapRowToStudentLogin(row);
        if (!remote.registrationNo) continue;
        const local = merged[remote.registrationNo];

        // Whoever changed the password most recently wins, so a password set on
        // a device that was offline at the time is never reverted by stale cloud rows.
        const localChanged = local?.passwordChangedAt ? new Date(local.passwordChangedAt).getTime() : 0;
        const remoteChanged = remote.passwordChangedAt ? new Date(remote.passwordChangedAt).getTime() : 0;
        const preferred = local && localChanged > remoteChanged ? local : remote;

        merged[remote.registrationNo] = {
          ...preferred,
          lastLoginAt: latestIso(local?.lastLoginAt, remote.lastLoginAt),
          loginCount: Math.max(Number(local?.loginCount || 0), Number(remote.loginCount || 0)),
        };
      }

      saveStudentLogins(merged);
      return merged;
    } catch (err) {
      console.warn('[Supabase] Student logins fetch failed, using local storage:', err);
    }
  }
  return localLogins;
}

export async function saveStudentLoginToDB(state: StudentLoginState): Promise<boolean> {
  const key = loginKeyFor(state.registrationNo);
  if (!key) return false;

  // Always mirror locally first so the portal keeps working offline
  const localLogins = getStudentLogins();
  saveStudentLogins({ ...localLogins, [key]: { ...state, registrationNo: key } });

  if (isSupabaseConfigured() && supabase && isSupabaseReachable !== false) {
    try {
      const { error } = await supabase.from('student_logins').upsert(
        {
          registration_no: key,
          custom_password: state.customPassword ?? null,
          password_changed_at: state.passwordChangedAt ?? null,
          last_login_at: state.lastLoginAt ?? null,
          login_count: Number(state.loginCount) || 0,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'registration_no' },
      );
      if (error) {
        console.warn('[Supabase] Student login upsert failed:', error.message);
        return false;
      }
      return true;
    } catch (err) {
      console.error('[Supabase] Failed to save student login:', err);
      return false;
    }
  }
  return true;
}

/**
 * Clears the custom password after an admin reset. The row is kept (with its
 * sign-in counters) instead of deleted so the access register keeps a history;
 * a hard delete is used as the fallback for older table shapes.
 */
export async function deleteStudentLoginFromDB(registrationNo: string): Promise<boolean> {
  const key = loginKeyFor(registrationNo);
  if (!key) return false;

  const localLogins = getStudentLogins();
  const previous = localLogins[key];
  saveStudentLogins({
    ...localLogins,
    [key]: { registrationNo: key, loginCount: previous?.loginCount ?? 0, lastLoginAt: previous?.lastLoginAt },
  });

  if (isSupabaseConfigured() && supabase && isSupabaseReachable !== false) {
    try {
      const { error } = await supabase
        .from('student_logins')
        .update({ custom_password: null, password_changed_at: null, updated_at: new Date().toISOString() })
        .eq('registration_no', key);

      if (error) {
        await supabase.from('student_logins').delete().eq('registration_no', key);
        console.warn('[Supabase] Password reset fell back to row delete:', error.message);
      }
      return true;
    } catch (err) {
      console.error('[Supabase] Failed to clear student password:', err);
      return false;
    }
  }
  return true;
}
