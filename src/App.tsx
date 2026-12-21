import { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { CourseType, FeeStatusType, Student, CourseStat, PaymentRecord, CourseFeeRule, AuditLogEntry } from './types/feeSystem';
import { buildPeriodFeeSlots, getAllAvailableSessions } from './types/feeSystem';
import { COURSE_DEFINITIONS } from './data/mockStudents';
import {
  filterStudentsByCourse,
  filterRulesByCourse,
  filterAuditLogsByScope,
  getScopeLabel,
} from './utils/courseScope';
import { LoginPage } from './views/LoginPage';
import { CourseSelectionPage } from './views/CourseSelectionPage';
import { StudentPortalPage } from './views/StudentPortalPage';
import { NavbarHeader } from './components/NavbarHeader';
import { SidebarNav } from './components/SidebarNav';
import { DashboardSummaryCards } from './components/DashboardSummaryCards';
import { StudentTable } from './components/StudentTable';
import { StudentDetailModal } from './components/StudentDetailModal';
import { EditStudentModal } from './components/EditStudentModal';
import { FeeCollectionWorkspace } from './components/FeeCollectionWorkspace';
import type { WorkspaceTab } from './components/FeeCollectionWorkspace';
import { AddStudentModal } from './components/AddStudentModal';
import { FeeReminderModal } from './components/FeeReminderModal';
import { DailyCollectionReport } from './components/DailyCollectionReport';
import { AuditLogModal } from './components/AuditLogModal';
import { PrintableReceipt } from './components/PrintableReceipt';
import { StudentReceiptModal } from './components/StudentReceiptModal';
import { ImportDataModal } from './components/ImportDataModal';
import { ReceiptCenterPanel } from './components/ReceiptCenterPanel';
import { BackupRestorePanel } from './components/BackupRestorePanel';
import { StudentPortalAccessPanel } from './components/StudentPortalAccessPanel';
import { UserPlus, DollarSign, Download, RefreshCw, CheckCircle2, Upload, AlertTriangle } from 'lucide-react';

import {
  getStoredStudents,
  saveStoredStudents,
  getStoredAuditLogs,
  getStoredFeeRules,
} from './utils/storage';
import {
  fetchStudentsFromDB,
  saveStudentToDB,
  deleteStudentFromDB,
  syncAllStudentsToDB,
  fetchAuditLogsFromDB,
  addAuditLogToDB,
  fetchFeeRulesFromDB,
  saveFeeRulesToDB,
  fetchStudentLoginsFromDB,
  saveStudentLoginToDB,
  deleteStudentLoginFromDB,
  getSupabaseReachable,
} from './services/supabaseService';
import {
  getStudentLogin,
  getStudentLogins,
  loginKeyFor,
  recordStudentLogin,
  validateStudentPasswordChange,
  STUDENT_SESSION_KEY,
  type StudentLoginMap,
} from './utils/studentAuth';
import { exportStudentsToCSV, formatCurrencyINR } from './utils/exportUtils';

/**
 * Shown when a student session outlives its record (deleted or the registration
 * number was edited), instead of silently rendering an empty portal.
 */
function StudentSessionExpired({ onLogout }: { onLogout: () => void }) {
  return (
    <div className="min-h-screen bg-canvas text-ink flex items-center justify-center p-6">
      <div className="bg-surface border border-line rounded-[26px] p-8 max-w-md text-center">
        <div className="w-12 h-12 rounded-[14px] mx-auto mb-4 flex items-center justify-center bg-white/[0.06] border border-line">
          <AlertTriangle className="w-6 h-6 text-ink" strokeWidth={2.25} />
        </div>
        <h2 className="text-base font-bold text-ink mb-2">Admission record not available</h2>
        <p className="text-xs text-muted leading-relaxed mb-6">
          Your student account could not be matched to an admission record on this device. Please sign in again, or
          contact the accounts office if the problem continues.
        </p>
        <button
          onClick={onLogout}
          className="w-full py-3 bg-accent hover:bg-white text-accent-fg rounded-2xl text-xs font-semibold transition-colors cursor-pointer"
        >
          Back to Sign in
        </button>
      </div>
    </div>
  );
}

export function App() {
  // Navigation & Authentication state (Persisted across refreshes)
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('shanti_auth_session');
      if (saved) {
        const parsed = JSON.parse(saved);
        return parsed?.isLoggedIn === true;
      }
    } catch {}
    return false;
  });

  const [staffName, setStaffName] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('shanti_auth_session');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.staffName) return parsed.staffName;
      }
    } catch {}
    return 'Dr. Rajesh Sharma';
  });

  const [userRole, setUserRole] = useState<'admin' | 'clerk'>(() => {
    try {
      const saved = localStorage.getItem('shanti_auth_session');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.role === 'admin' || parsed?.role === 'clerk') return parsed.role;
      }
    } catch {}
    return 'admin';
  });

  // Student self-service session: an auth payload without authMode is a staff session,
  // so everyone already signed in keeps their access after this change.
  const [authMode, setAuthMode] = useState<'staff' | 'student'>(() => {
    try {
      const saved = localStorage.getItem('shanti_auth_session');
      if (saved && JSON.parse(saved)?.authMode === 'student') return 'student';
    } catch {}
    return 'staff';
  });

  const [studentRegNo, setStudentRegNo] = useState<string | null>(() => {
    try {
      const saved = localStorage.getItem('shanti_auth_session');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.authMode === 'student' && parsed?.studentRegNo) return loginKeyFor(parsed.studentRegNo);
      }
    } catch {}
    return null;
  });

  const [studentLogins, setStudentLogins] = useState<StudentLoginMap>(() => getStudentLogins());
  // Staff-side inspection of a single student's portal, never a second identity
  const [previewStudent, setPreviewStudent] = useState<Student | null>(null);

  const [activeView, setActiveView] = useState<'course_select' | 'dashboard'>(() => {
    try {
      const saved = localStorage.getItem('shanti_active_view');
      if (saved === 'dashboard' || saved === 'course_select') return saved;
    } catch {}
    return 'course_select';
  });

  const [currentTab, setCurrentTab] = useState('dashboard');

  // Filter & Selection state (Persisted across refreshes)
  const [selectedCourse, setSelectedCourse] = useState<CourseType | 'ALL'>(() => {
    try {
      const saved = localStorage.getItem('shanti_selected_course');
      if (saved === 'JBT' || saved === 'B.Ed' || saved === 'ALL') return saved as CourseType | 'ALL';
    } catch {}
    return 'ALL';
  });

  const [selectedSession, setSelectedSession] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('shanti_selected_session');
      if (saved) return saved;
    } catch {}
    return 'ALL';
  });

  const [selectedStatus, setSelectedStatus] = useState<FeeStatusType | 'ALL'>('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  // Data State with Supabase / LocalStorage Persistence
  const [students, setStudents] = useState<Student[]>(() => getStoredStudents());
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(() => getStoredAuditLogs());
  const [feeRules, setFeeRules] = useState<CourseFeeRule[]>(() => getStoredFeeRules());

  // Modal States
  const [viewingStudent, setViewingStudent] = useState<Student | null>(null);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [reminderStudent, setReminderStudent] = useState<Student | null>(null);
  // Fee collection workspace: collect fee, fee structures and revenue analytics in one panel
  const [feeWorkspace, setFeeWorkspace] = useState<{ open: boolean; tab: WorkspaceTab; studentId: string | null }>({
    open: false,
    tab: 'collect',
    studentId: null,
  });
  const openFeeWorkspace = (tab: WorkspaceTab = 'collect', studentId: string | null = null) =>
    setFeeWorkspace({ open: true, tab, studentId });
  const closeFeeWorkspace = () => setFeeWorkspace((prev) => ({ ...prev, open: false }));
  const [showAddStudent, setShowAddStudent] = useState<boolean>(false);
  const [showAuditModal, setShowAuditModal] = useState<boolean>(false);
  const [receiptStudent, setReceiptStudent] = useState<Student | null>(null);
  const [printableReceiptData, setPrintableReceiptData] = useState<{ student: Student; payment: PaymentRecord; autoWhatsApp?: boolean } | null>(null);
  const [showImportModal, setShowImportModal] = useState<boolean>(false);

  // Sidebar collapse state
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try { return localStorage.getItem('sidebar-collapsed') === 'true'; } catch { return false; }
  });
  const toggleSidebar = () => {
    const next = !sidebarCollapsed;
    setSidebarCollapsed(next);
    try { localStorage.setItem('sidebar-collapsed', String(next)); } catch {}
  };

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastTone, setToastTone] = useState<'info' | 'error'>('info');
  const [receiptSearch, setReceiptSearch] = useState('');
  const [receiptFilter, setReceiptFilter] = useState<'ALL' | 'Paid' | 'Partly Paid' | 'Unpaid'>('ALL');
  const [isDbConnected, setIsDbConnected] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSyncTime, setLastSyncTime] = useState<string>(() => {
    try {
      return localStorage.getItem('shanti_last_sync_time') || '';
    } catch {
      return '';
    }
  });

  const showToast = (msg: string, tone: 'info' | 'error' = 'info') => {
    setToastTone(tone);
    setToastMessage(msg);
    // Errors need longer to read (and to act on) than a normal confirmation
    setTimeout(() => setToastMessage(null), tone === 'error' ? 6000 : 3500);
  };

  // Bi-directional Cloud Synchronization
  const handleSyncCloudData = async (showNotification = true) => {
    if (isSyncing) return;
    setIsSyncing(true);
    try {
      console.log('[App] Synchronizing live data with database...');
      const [fetchedStudents, fetchedLogs, fetchedRules, fetchedLogins] = await Promise.all([
        fetchStudentsFromDB(),
        fetchAuditLogsFromDB(),
        fetchFeeRulesFromDB(),
        fetchStudentLoginsFromDB(),
      ]);

      const isLive = getSupabaseReachable();
      setIsDbConnected(isLive);
      setStudents(fetchedStudents);
      setAuditLogs(fetchedLogs);
      setFeeRules(fetchedRules);
      setStudentLogins(fetchedLogins);

      const nowTime = new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      setLastSyncTime(nowTime);
      try {
        localStorage.setItem('shanti_last_sync_time', nowTime);
      } catch {}

      if (showNotification) {
        if (isLive) {
          showToast(`Synced ${fetchedStudents.length} students & ${fetchedLogs.length} audit entries from Cloud Database`);
        } else {
          showToast(`Working locally: Loaded ${fetchedStudents.length} students from storage`);
        }
      }
    } catch (err) {
      console.error('[App] Synchronization error:', err);
      setIsDbConnected(false);
      if (showNotification) {
        showToast('Sync error: Using locally cached records');
      }
    } finally {
      setIsSyncing(false);
    }
  };

  // Asynchronous Initial Data Fetching from Supabase Cloud / Local Database
  useEffect(() => {
    handleSyncCloudData(false);
  }, []);

  const refreshAuditLogs = async () => {
    const logs = await fetchAuditLogsFromDB();
    setAuditLogs(logs);
  };

  // Login handler
  const handleLoginSuccess = (name: string, role: 'admin' | 'clerk') => {
    setStaffName(name);
    setUserRole(role);
    setIsLoggedIn(true);
    setAuthMode('staff');
    setStudentRegNo(null);
    setPreviewStudent(null);
    setActiveView('course_select');
    try {
      localStorage.setItem('shanti_auth_session', JSON.stringify({
        isLoggedIn: true,
        authMode: 'staff',
        staffName: name,
        role,
        timestamp: Date.now(),
      }));
      localStorage.setItem('shanti_active_view', 'course_select');
      localStorage.removeItem(STUDENT_SESSION_KEY);
    } catch (e) {
      console.warn('Failed to persist auth session:', e);
    }
  };

  // Student self-service login: one identity per browser session, so it replaces any staff session
  const handleStudentLoginSuccess = async (student: Student) => {
    const key = loginKeyFor(student.registrationNo);
    const nextLogins = recordStudentLogin(key, studentLogins);
    setStudentLogins(nextLogins);
    setAuthMode('student');
    setStudentRegNo(key);
    setStaffName(student.name);
    setIsLoggedIn(true);
    setPreviewStudent(null);
    try {
      localStorage.setItem('shanti_auth_session', JSON.stringify({
        isLoggedIn: true,
        authMode: 'student',
        studentRegNo: key,
        staffName: student.name,
        timestamp: Date.now(),
      }));
      localStorage.setItem(STUDENT_SESSION_KEY, key);
    } catch (e) {
      console.warn('Failed to persist student session:', e);
    }

    await saveStudentLoginToDB(nextLogins[key]);
    await addAuditLogToDB({
      action: 'Student Portal Login',
      details: `${student.name} (${key}) signed in to the ${student.course} student fee portal`,
      staffName: `Student Portal · ${student.name}`,
      type: 'SETTINGS',
      course: student.course,
    });
    refreshAuditLogs();
  };

  const handleStudentPasswordChange = async (current: string, next: string) => {
    if (!activeStudent) return { ok: false, message: 'Session expired. Please sign in again.' };
    const result = validateStudentPasswordChange(activeStudent, current, next, studentLogins);
    if (!result.ok || !result.state) return { ok: false, message: result.message };

    const key = result.state.registrationNo;
    setStudentLogins((prev) => ({ ...prev, [key]: result.state as StudentLoginMap[string] }));
    await saveStudentLoginToDB(result.state);
    await addAuditLogToDB({
      action: 'Student Password Changed',
      details: `${activeStudent.name} (${key}) updated their own student portal password`,
      staffName: `Student Portal · ${activeStudent.name}`,
      type: 'SETTINGS',
      course: activeStudent.course,
    });
    refreshAuditLogs();
    return { ok: true, message: 'Password updated. Use it the next time you sign in.' };
  };

  // The only write action on the access register: a student who forgets a changed
  // password has no self-service recovery path, so staff reset it to the mobile number.
  const handleResetStudentLogin = async (student: Student) => {
    if (userRole === 'clerk') return;
    const key = loginKeyFor(student.registrationNo);
    const confirmed = window.confirm(
      `Reset the portal password for ${student.name} (${key}) back to the mobile number on their record?`,
    );
    if (!confirmed) return;

    const previous = getStudentLogin(key, studentLogins);
    setStudentLogins((prev) => ({
      ...prev,
      [key]: { registrationNo: key, lastLoginAt: previous?.lastLoginAt, loginCount: previous?.loginCount ?? 0 },
    }));
    await deleteStudentLoginFromDB(key);
    await addAuditLogToDB({
      action: 'Student Portal Password Reset',
      details: `Portal password for ${student.name} (${key}) reset to the registered mobile number`,
      staffName,
      type: 'SETTINGS',
      course: student.course,
    });
    refreshAuditLogs();
    showToast(`Password for ${student.name} reset to their registered mobile number`);
  };

  // Logout handler
  const handleLogout = () => {
    try {
      localStorage.removeItem('shanti_auth_session');
      localStorage.removeItem('shanti_active_view');
      localStorage.removeItem('shanti_selected_course');
      localStorage.removeItem('shanti_selected_session');
      localStorage.removeItem(STUDENT_SESSION_KEY);
    } catch (e) {
      console.warn('Failed to clear auth session:', e);
    }
    setIsLoggedIn(false);
    setActiveView('course_select');
    setAuthMode('staff');
    setStudentRegNo(null);
    setPreviewStudent(null);
  };

  // Course Selection handler
  const handleSelectCourseFromCards = (courseCode: CourseType | 'ALL') => {
    setSelectedCourse(courseCode);
    setActiveView('dashboard');
    setCurrentTab('dashboard');
    try {
      localStorage.setItem('shanti_selected_course', courseCode);
      localStorage.setItem('shanti_active_view', 'dashboard');
    } catch (e) {
      console.warn('Failed to persist active view:', e);
    }
  };

  // Leaving the portal back to the program picker (the navbar no longer exposes a course switcher)
  const handleSwitchProgram = () => {
    setActiveView('course_select');
    setCurrentTab('dashboard');
    try {
      localStorage.setItem('shanti_active_view', 'course_select');
    } catch {}
  };

  const handleSessionChange = (session: string) => {
    setSelectedSession(session);
    try {
      localStorage.setItem('shanti_selected_session', session);
    } catch {}
  };

  // Compute live course statistics for JBT & B.Ed
  const courseStats: CourseStat[] = useMemo(() => {
    return COURSE_DEFINITIONS.map((def) => {
      const courseStudents = students.filter((s) => s.course === def.code);
      const totalStudents = courseStudents.length;
      const pendingStudents = courseStudents.filter((s) => s.feeStatus !== 'Paid').length;
      const totalExpected = courseStudents.reduce((acc, s) => acc + s.totalFees, 0);
      const totalCollected = courseStudents.reduce((acc, s) => acc + s.paidTillNow, 0);
      const totalPending = courseStudents.reduce((acc, s) => acc + s.remainingFees, 0);

      return {
        ...def,
        totalStudents,
        pendingStudents,
        totalExpected,
        totalCollected,
        totalPending,
      };
    });
  }, [students]);

  // Filtered Students for the dashboard and table
  const dashboardStudents = useMemo(() => {
    return students.filter((s) => {
      if (selectedCourse !== 'ALL' && s.course !== selectedCourse) return false;
      if (selectedSession !== 'ALL' && s.session !== selectedSession) return false;
      return true;
    });
  }, [students, selectedCourse, selectedSession]);

  // Program-scoped collections: every feature reads through these so a course portal
  // never leaks records, rules or logs belonging to the other program.
  const scopedStudents = useMemo(
    () => filterStudentsByCourse(students, selectedCourse),
    [students, selectedCourse],
  );

  // The signed-in student's own record, re-derived on every sync so the portal can
  // never serve a stale or another student's row.
  const activeStudent = useMemo(() => {
    if (authMode !== 'student' || !studentRegNo) return null;
    return students.find((s) => loginKeyFor(s.registrationNo) === studentRegNo) ?? null;
  }, [authMode, students, studentRegNo]);

  const scopedFeeRules = useMemo(
    () => filterRulesByCourse(feeRules, selectedCourse),
    [feeRules, selectedCourse],
  );

  const scopedAuditLogs = useMemo(
    () => filterAuditLogsByScope(auditLogs, selectedCourse),
    [auditLogs, selectedCourse],
  );

  // Compute available sessions from the active program's standard sessions, fee rules and student data (sorted descending)
  const availableSessions = useMemo(() => {
    return getAllAvailableSessions(scopedStudents, scopedFeeRules);
  }, [scopedStudents, scopedFeeRules]);

  // Handle saving edited student record
  const handleSaveStudent = async (updatedStudent: Student) => {
    const studentWithTimestamp: Student = {
      ...updatedStudent,
      updatedAt: new Date().toISOString(),
    };
    setStudents((prev) => prev.map((s) => (s.id === studentWithTimestamp.id ? studentWithTimestamp : s)));
    await saveStudentToDB(studentWithTimestamp);
    await addAuditLogToDB({
      action: 'Student Profile Edited',
      details: `Updated fee record for ${studentWithTimestamp.name} (${studentWithTimestamp.registrationNo})`,
      staffName,
      type: 'STUDENT_EDIT',
      course: studentWithTimestamp.course,
    });
    refreshAuditLogs();
    showToast(`Updated student profile for ${studentWithTimestamp.name}`);
  };

  // Handle removing / deleting a student from course
  const handleDeleteStudent = async (studentId: string, registrationNo?: string, studentName?: string, courseName?: string) => {
    // 1. Immediately remove from local state and storage
    const currentStored = getStoredStudents();
    const updated = currentStored.filter(
      (s) => s.id !== studentId && (!registrationNo || s.registrationNo !== registrationNo)
    );
    setStudents(updated);
    saveStoredStudents(updated);

    if (editingStudent?.id === studentId) setEditingStudent(null);
    if (viewingStudent?.id === studentId) setViewingStudent(null);

    // 2. Remove from Supabase cloud database
    await deleteStudentFromDB(studentId, registrationNo);

    // 3. Record audit log
    await addAuditLogToDB({
      action: 'Student Removed from Course',
      details: `Removed ${studentName || 'Student'} (${registrationNo || studentId}) from ${courseName || 'Course'} program`,
      staffName,
      type: 'STUDENT_EDIT',
      course: courseName === 'JBT' || courseName === 'B.Ed' ? courseName : undefined,
    });
    refreshAuditLogs();

    showToast(`Removed ${studentName || 'Student'} from ${courseName || 'Course'} program`);
  };

  // Handle adding new student
  const handleAddStudentSuccess = async (newStudent: Student) => {
    const studentWithTimestamp: Student = {
      ...newStudent,
      updatedAt: new Date().toISOString(),
    };
    // 1. Immediately persist to localStorage synchronously
    const currentStored = getStoredStudents();
    const updated = [studentWithTimestamp, ...currentStored.filter(s => s.id !== studentWithTimestamp.id && s.registrationNo !== studentWithTimestamp.registrationNo)];
    setStudents(updated);
    saveStoredStudents(updated);

    // 2. Keep the session filter aligned so the user sees the new student immediately.
    //    The course can never differ: admissions are locked to the active program portal.
    if (studentWithTimestamp.session && selectedSession !== 'ALL' && selectedSession !== studentWithTimestamp.session) {
      setSelectedSession(studentWithTimestamp.session);
    }

    // 3. Sync to Supabase cloud database
    await saveStudentToDB(studentWithTimestamp);
    await addAuditLogToDB({
      action: 'New Admission Registered',
      details: `Enrolled ${studentWithTimestamp.name} into ${studentWithTimestamp.course} program (${studentWithTimestamp.registrationNo})`,
      staffName,
      type: 'STUDENT_ADD',
      course: studentWithTimestamp.course,
    });
    refreshAuditLogs();
    showToast(`Successfully enrolled ${studentWithTimestamp.name} in ${studentWithTimestamp.course} program!`);
  };

  // Handle payment record success
  const handlePaymentSuccess = async (updatedStudent: Student, paymentRecord: PaymentRecord) => {
    const studentWithTimestamp: Student = {
      ...updatedStudent,
      updatedAt: new Date().toISOString(),
    };
    setStudents((prev) => prev.map((s) => (s.id === studentWithTimestamp.id ? studentWithTimestamp : s)));
    try {
      await saveStudentToDB(studentWithTimestamp);
      await addAuditLogToDB({
        action: 'Fee Payment Recorded',
        details: `Collected ${formatCurrencyINR(paymentRecord.amount)} via ${paymentRecord.mode} for ${studentWithTimestamp.name} (${paymentRecord.id})`,
        staffName,
        type: 'PAYMENT',
        course: studentWithTimestamp.course,
      });
      refreshAuditLogs();
      setPrintableReceiptData({ student: studentWithTimestamp, payment: paymentRecord });
      showToast(`Payment of ${formatCurrencyINR(paymentRecord.amount)} recorded successfully!`);
    } catch (err) {
      // The record is already in local state/storage, so never claim the save vanished
      console.error('[App] Payment save failed:', err);
      showToast('Payment stored locally but cloud sync failed. Use Sync Cloud to retry.', 'error');
    }
  };

  // Handle WhatsApp receipt share (PDF prepared locally + chat opened for the operator)
  const handleReceiptShared = async (student: Student, payment: PaymentRecord) => {
    await addAuditLogToDB({
      action: 'Receipt Shared on WhatsApp',
      details: `Opened WhatsApp share for receipt ${payment.id} - ${formatCurrencyINR(payment.amount)} for ${student.name} (${student.registrationNo})`,
      staffName,
      type: 'REMINDER',
      course: student.course,
    });
    refreshAuditLogs();
    showToast(`Receipt ${payment.id} prepared for WhatsApp delivery to ${student.name}`);
  };

  // Handle reminder sent success
  const handleReminderSentSuccess = async (updatedStudent: Student, channel: string) => {
    setStudents((prev) => prev.map((s) => (s.id === updatedStudent.id ? updatedStudent : s)));
    await saveStudentToDB(updatedStudent);
    await addAuditLogToDB({
      action: 'Fee Reminder Dispatched',
      details: `Dispatched ${channel} overdue reminder notice to ${updatedStudent.name}`,
      staffName,
      type: 'REMINDER',
      course: updatedStudent.course,
    });
    refreshAuditLogs();
    showToast(`Dispatched ${channel} fee reminder to ${updatedStudent.name}`);
  };

  // Handle updating fee rules — the configurator only ever submits the active program's rules,
  // so out-of-program rules must be preserved rather than overwritten.
  const handleSaveFeeRules = async (updatedRules: CourseFeeRule[]) => {
    const mergedRules =
      selectedCourse === 'ALL'
        ? updatedRules
        : [...feeRules.filter((r) => r.course !== selectedCourse), ...updatedRules];
    setFeeRules(mergedRules);
    try {
      await saveFeeRulesToDB(mergedRules);
      await addAuditLogToDB({
        action: 'Fee Structure Rules Updated',
        details: `Modified prescribed ${getScopeLabel(selectedCourse)} fee components & category scholarship rules`,
        staffName,
        type: 'SETTINGS',
        course: selectedCourse === 'ALL' ? undefined : selectedCourse,
      });
      refreshAuditLogs();
      showToast(`Updated ${getScopeLabel(selectedCourse)} fee rules`);
    } catch (err) {
      console.error('[App] Fee rule save failed:', err);
      showToast('Fee rules updated locally but could not reach the cloud. Use Sync Cloud to retry.', 'error');
    }

    // A semester split is only useful once it reaches the students, so save applies it in the same action.
    await handleApplyFeeRulesToAllStudents(mergedRules);
  };

  // Apply fee rules to the students of the active program only
  const handleApplyFeeRulesToAllStudents = async (rules: CourseFeeRule[]) => {
    const inScopeStudents = filterStudentsByCourse(students, selectedCourse);
    const outOfScopeStudents = students.filter((s) => !inScopeStudents.includes(s));

    const updatedScopedStudents = inScopeStudents.map((student) => {
      const rule = rules.find((r) => r.course === student.course && r.session === student.session);
      if (!rule) return student;

      // Calculate seat type premium
      const seatPremium = student.seatType
        ? (rule.seatTypeFees?.find((sf) => sf.seatType === student.seatType)?.additionalFee || 0)
        : 0;

      const baseFee = rule.tuitionFee;
      const effectiveFeeBeforeDiscount = baseFee + seatPremium;
      const discount = rule.scholarshipDiscounts[student.category] || 0;
      const effectiveFee = effectiveFeeBeforeDiscount - discount;

      let feeStatus: FeeStatusType = 'Unpaid';
      if (student.paidTillNow >= effectiveFee) {
        feeStatus = 'Paid';
      } else if (student.paidTillNow > 0) {
        feeStatus = 'Partly Paid';
      }

      return {
        ...student,
        totalFees: effectiveFee,
        feeBreakdown: {
          tuitionFee: rule.tuitionFee,
          admissionFee: rule.admissionFee,
          examFee: rule.examFee,
          libraryFee: rule.libraryFee,
          developmentFee: rule.developmentFee,
          labFee: rule.labFee,
        },
        discountAmount: discount,
        scholarshipApplied: student.category !== 'General' ? `${student.category} Category` : undefined,
        remainingFees: Math.max(0, effectiveFee - student.paidTillNow),
        feeStatus,
        semesterFees: buildPeriodFeeSlots(student.course, effectiveFee, student.paidTillNow, rule.periodFees),
      };
    });

    const updatedStudents = [...updatedScopedStudents, ...outOfScopeStudents];

    setStudents(updatedStudents);
    saveStoredStudents(updatedStudents);
    try {
      await syncAllStudentsToDB(updatedStudents);
      await addAuditLogToDB({
        action: 'Fee Structure Applied to Students',
        details: `Recalculated fees for ${updatedScopedStudents.length} students of ${getScopeLabel(selectedCourse)} based on updated fee rules`,
        staffName,
        type: 'SETTINGS',
        course: selectedCourse === 'ALL' ? undefined : selectedCourse,
      });
      refreshAuditLogs();
      showToast(`Applied new fee structure to ${updatedScopedStudents.length} ${getScopeLabel(selectedCourse)} students`);
    } catch (err) {
      console.error('[App] Applying fee rules to students failed:', err);
      showToast('Fee recalculation stored locally but cloud sync failed. Use Sync Cloud to retry.', 'error');
    }
  };

  // Handle bulk import from PDF/Excel
  const handleImportStudents = async (importedStudents: Student[]) => {
    console.log(`[Import] Starting import of ${importedStudents.length} students`);
    // Read directly from storage to prevent any stale state closures
    const currentStored = getStoredStudents();
    const baseList = currentStored.length >= students.length ? currentStored : students;

    const existingRegNos = new Set(
      baseList.map((s) => (s.registrationNo || '').trim().toUpperCase()).filter(Boolean)
    );

    const newStudents: Student[] = [];
    const duplicates: Student[] = [];

    for (const student of importedStudents) {
      const regKey = (student.registrationNo || '').trim().toUpperCase();
      if (!regKey || existingRegNos.has(regKey)) {
        duplicates.push(student);
      } else {
        existingRegNos.add(regKey);
        newStudents.push({
          ...student,
          registrationNo: regKey,
          id: student.id || `IMP-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        });
      }
    }

    const updatedStudents = [...newStudents, ...baseList];
    console.log(`[Import] Total students after import: ${updatedStudents.length} (${newStudents.length} new, ${duplicates.length} duplicates skipped)`);

    // Immediately persist to local storage & backup
    setStudents(updatedStudents);
    saveStoredStudents(updatedStudents);

    // Adjust the session filter so the user immediately sees the imported records.
    // The course filter is never touched: imports are locked to the active program portal.
    if (newStudents.length > 0) {
      if (newStudents[0].session && selectedSession !== 'ALL' && selectedSession !== newStudents[0].session) {
        setSelectedSession(newStudents[0].session);
      }
    }

    // Bulk sync ALL students to Supabase to ensure cloud persistence
    await syncAllStudentsToDB(updatedStudents);
    console.log(`[Import] Cloud sync complete`);

    await addAuditLogToDB({
      action: 'Bulk Student Import',
      details: `Imported ${importedStudents.length} students into ${getScopeLabel(selectedCourse)} from file (${newStudents.length} new, ${duplicates.length} duplicates skipped)`,
      staffName,
      type: 'STUDENT_ADD',
      course: selectedCourse === 'ALL' ? undefined : selectedCourse,
    });
    refreshAuditLogs();
    setShowImportModal(false);
    showToast(`Successfully imported ${newStudents.length} new student records! (${duplicates.length} duplicates skipped)`);
  };

  // Compute read-only state for Overview portal mode OR clerk user
  const isReadOnlyMode = selectedCourse === 'ALL';
  const isClerkUser = userRole === 'clerk';
  const blockEditing = isReadOnlyMode || isClerkUser;
  // Fee structure editing is allowed for clerks; only the combined All Programs overview stays locked.
  const feeRulesReadOnly = isReadOnlyMode;
  const scopeLabel = getScopeLabel(selectedCourse);
  // Modals must pin the program to the active portal; the overview has no single program.
  const lockedCourse: CourseType | undefined = isReadOnlyMode ? undefined : selectedCourse;

  // Render Login Page if not logged in
  if (!isLoggedIn) {
    return (
      <LoginPage
        onLoginSuccess={handleLoginSuccess}
        students={students}
        onStudentLoginSuccess={handleStudentLoginSuccess}
      />
    );
  }

  // A student session sees only their own portal: no course picker, no sidebar, no other records
  if (authMode === 'student') {
    if (!activeStudent) {
      // On a cloud-first device the roster may still be arriving; do not call that a dead session
      if (isSyncing) {
        return (
          <div className="min-h-screen bg-canvas text-ink flex items-center justify-center p-6">
            <div className="flex items-center gap-3 text-xs font-semibold text-ink-3">
              <RefreshCw className="w-4 h-4 animate-spin" /> Loading your fee statement...
            </div>
          </div>
        );
      }
      return <StudentSessionExpired onLogout={handleLogout} />;
    }
    return (
      <StudentPortalPage
        student={activeStudent}
        loginState={getStudentLogin(activeStudent.registrationNo, studentLogins)}
        onChangePassword={handleStudentPasswordChange}
        onLogout={handleLogout}
      />
    );
  }

  // Staff preview of one student's portal, rendered above the admin shell so it is
  // byte-identical to what that student sees
  if (previewStudent) {
    return (
      <StudentPortalPage
        student={previewStudent}
        previewMode
        loginState={getStudentLogin(previewStudent.registrationNo, studentLogins)}
        onLogout={() => setPreviewStudent(null)}
        logoutLabel="Exit preview"
      />
    );
  }

  // Render Course Selection Page if activeView === 'course_select'
  if (activeView === 'course_select') {
    return (
      <CourseSelectionPage
        courses={courseStats}
        onSelectCourse={handleSelectCourseFromCards}
        staffName={staffName}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col font-sans antialiased selection:bg-white/15 selection:text-ink">
      {/* Top Header Navbar */}
      <NavbarHeader
        selectedCourse={selectedCourse}
        onSwitchProgram={handleSwitchProgram}
        selectedSession={selectedSession}
        onSessionChange={handleSessionChange}
        staffName={staffName}
        onLogout={handleLogout}
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        availableSessions={availableSessions}
        userRole={userRole}
        isDbLive={isDbConnected}
        onSyncCloudData={() => handleSyncCloudData(true)}
        isSyncing={isSyncing}
        lastSyncTime={lastSyncTime}
      />

      {/* Toast Notification Popup */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            transition={{ duration: 0.3 }}
            className={`fixed bottom-6 right-6 z-50 px-5 py-3.5 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.6)] flex items-center gap-3 font-semibold text-xs max-w-md border ${
              toastTone === 'error' ? 'bg-danger/12 border-danger/35 text-danger' : 'bg-surface-3 border-line-strong text-ink'
            }`}
          >
            {toastTone === 'error' ? <AlertTriangle className="w-5 h-5 shrink-0" strokeWidth={2.25} /> : <CheckCircle2 className="w-5 h-5 shrink-0" strokeWidth={2.25} />}
            <span>{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Body Layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Collapsible Sidebar */}
        <SidebarNav
          currentTab={currentTab}
          collapsed={sidebarCollapsed}
          onToggleCollapse={toggleSidebar}
          onTabChange={(tab) => {
            if (tab === 'audit') setShowAuditModal(true);
            else setCurrentTab(tab);
          }}
          onOpenCourseSelect={() => {
            setActiveView('course_select');
            try { localStorage.setItem('shanti_active_view', 'course_select'); } catch {}
          }}
          selectedCourse={selectedCourse}
        />

        {/* Dashboard Content Workspace */}
        <main className="flex-1 p-5 md:p-8 lg:p-10 space-y-10 overflow-y-auto max-w-[1360px] mx-auto w-full">
          {/* Top Banner & Quick Executive CTAs */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 bg-surface border border-line rounded-[26px] p-6 md:p-8 shadow-[0_14px_40px_rgba(0,0,0,0.45)] relative overflow-hidden"
          >
            {/* Single neutral elevation wash */}
            <div className="absolute inset-0 bg-white/[0.02] pointer-events-none" />

            <div className="relative z-10">
              <div className="flex items-center gap-2.5 mb-2">
                <span className="text-[11px] font-bold text-ink-2 uppercase tracking-[0.14em] bg-white/[0.06] px-2.5 py-1 rounded-full border border-line">
                  {blockEditing ? (isClerkUser ? 'Clerk View-Only Access' : 'Read-Only Overview Portal') : 'Institutional Fee Portal'}
                </span>
                <span className="text-ink-3">•</span>
                <span className={`text-xs font-semibold ${blockEditing ? 'text-ink-3' : 'text-ink-2'}`}>
                  {blockEditing ? 'Viewing Scoped Data (Editing Locked)' : `${scopeLabel} Selected`}
                </span>
              </div>
              <h1 className="text-2xl md:text-[1.75rem] font-bold text-ink tracking-tight">
                {blockEditing ? `${scopeLabel} — View-Only Mode` : `${scopeLabel} Fee Management`}
              </h1>
              <p className="text-xs text-muted mt-2 max-w-xl leading-relaxed">
                {blockEditing
                  ? (isClerkUser
                    ? `You are logged in with clerk privileges. ${selectedCourse === 'ALL' ? 'All program data is visible' : `Only ${scopeLabel} data is visible`} but editing, payments, and record modifications are restricted.`
                    : 'Viewing combined live statistical fee records & analytics for JBT & B.Ed programs in Read-Only mode. Access specific program portals to manage student records.')
                  : `Track student fee collections, issue instant digital receipts, manage ${selectedCourse} program dues, and broadcast fee reminders. Only ${scopeLabel} records are visible in this portal.`}
              </p>
            </div>

            {/* Quick CTAs */}
            <div className="flex flex-wrap items-center gap-3 relative z-10">
              {!blockEditing && (
                <>
                  <button
                    onClick={() => setShowImportModal(true)}
                    className="px-4 py-2.5 rounded-2xl bg-accent hover:bg-white text-accent-fg text-xs font-semibold shadow-[0_6px_20px_rgba(0,0,0,0.45)] flex items-center gap-2 cursor-pointer transition-all duration-200 hover:-translate-y-0.5"
                  >
                    <Upload className="w-4 h-4" strokeWidth={2.25} /> Import Data
                  </button>

                  <motion.button
                    whileHover={{ scale: 1.02, y: -1 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => setShowAddStudent(true)}
                    className="px-4 py-2.5 rounded-2xl bg-accent hover:bg-white text-accent-fg text-xs font-semibold shadow-[0_6px_20px_rgba(0,0,0,0.45)] flex items-center gap-2 cursor-pointer transition-all duration-200"
                  >
                    <UserPlus className="w-4 h-4" strokeWidth={2.25} /> New Admission
                  </motion.button>
                </>
              )}

              {/* Available in every mode: read-only portals use the Fee Structures & Analytics tabs */}
              <motion.button
                whileHover={{ scale: 1.02, y: -1 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => openFeeWorkspace('collect')}
                className="px-4 py-2.5 rounded-2xl bg-accent hover:bg-white text-accent-fg text-xs font-semibold shadow-[0_6px_20px_rgba(0,0,0,0.45)] flex items-center gap-2 cursor-pointer transition-all duration-200"
              >
                <DollarSign className="w-4 h-4" strokeWidth={2.25} /> Fee Collection
              </motion.button>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => exportStudentsToCSV(dashboardStudents)}
                className="px-3.5 py-2.5 rounded-2xl bg-surface-2 hover:bg-surface-3 text-ink-2 text-xs font-semibold border border-line transition-all duration-200 flex items-center gap-2 hover:border-line-strong"
              >
                <Download className="w-3.5 h-3.5 text-ink-2" strokeWidth={2.25} /> Export CSV
              </motion.button>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => handleSyncCloudData(true)}
                disabled={isSyncing}
                title={lastSyncTime ? `Last synced with cloud at ${lastSyncTime}` : 'Sync live database records'}
                className="px-3.5 py-2.5 rounded-2xl bg-surface-2 hover:bg-surface-3 text-ink-2 text-xs font-semibold border border-line transition-all duration-200 flex items-center gap-2 hover:border-line-strong cursor-pointer shadow-xs disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-ink ${isSyncing ? 'animate-spin' : ''}`} />
                <span>{isSyncing ? 'Syncing...' : 'Sync Cloud'}</span>
                {isDbConnected && (
                  <span className="w-2 h-2 rounded-full bg-ok/15 animate-pulse" title="Database Connected" />
                )}
              </motion.button>
            </div>
          </motion.div>

          {/* TAB 1: MAIN DASHBOARD */}
          {currentTab === 'dashboard' && (
            <DashboardSummaryCards
              students={dashboardStudents}
              courseScope={selectedCourse}
              showProgressBanner={false}
            />
          )}

          {/* TAB 2: DIRECTORY ONLY */}
          {currentTab === 'students' && (
            <StudentTable
              students={dashboardStudents}
              onViewStudent={(s) => setViewingStudent(s)}
              onEditStudent={(s) => setEditingStudent(s)}
              onRecordPayment={(s) => openFeeWorkspace('collect', s.id)}
              onSendReminder={(s) => setReminderStudent(s)}
              onGenerateReceipt={(s) => setReceiptStudent(s)}
              courseScope={selectedCourse}
              selectedStatusFilter={selectedStatus}
              onStatusFilterChange={(st) => setSelectedStatus(st)}
              searchTerm={searchTerm}
              onSearchChange={setSearchTerm}
              isReadOnly={blockEditing}
            />
          )}

          {/* TAB 3: DAILY FINANCIAL COLLECTION & AUDIT REPORT */}
          {currentTab === 'daily_report' && (
            <DailyCollectionReport
              students={dashboardStudents}
              staffName={staffName}
              courseScope={selectedCourse}
              onViewReceipt={(st, pm) => setPrintableReceiptData({ student: st, payment: pm })}
            />
          )}

          {/* TAB 4 & 6: Fee Revenue Analytics and Fee Structures now live inside the Fee Collection workspace */}

          {/* TAB 5: RECEIPT CENTER — not linked from the sidebar; receipts are issued from Student Directory rows */}
          {currentTab === 'receipts' && (
            <ReceiptCenterPanel
              students={dashboardStudents}
              receiptSearch={receiptSearch}
              setReceiptSearch={setReceiptSearch}
              receiptFilter={receiptFilter}
              setReceiptFilter={setReceiptFilter}
              onCollectFee={(s) => openFeeWorkspace('collect', s.id)}
              onGenerateReceipt={(s) => setReceiptStudent(s)}
              onViewReceipt={(s, p) => setPrintableReceiptData({ student: s, payment: p })}
              isReadOnly={blockEditing}
              courseScope={selectedCourse}
            />
          )}

          {/* TAB 8: STUDENT PORTAL ACCESS — view-only register of student logins, in every portal mode */}
          {currentTab === 'student_access' && (
            <StudentPortalAccessPanel
              students={scopedStudents}
              logins={studentLogins}
              courseScope={selectedCourse}
              isAdmin={!isClerkUser}
              onPreviewStudent={(s) => setPreviewStudent(s)}
              onResetPassword={handleResetStudentLogin}
              onGoToDirectory={() => setCurrentTab('students')}
            />
          )}

          {/* TAB 7: BACKUP & RESTORE */}
          {currentTab === 'backup' && (
            <BackupRestorePanel
              students={students}
              feeRules={feeRules}
              auditLogs={auditLogs}
              onRestore={(restoredStudents, restoredRules) => {
                setStudents(restoredStudents);
                if (restoredRules.length > 0) setFeeRules(restoredRules);
                refreshAuditLogs();
                showToast(`Backup restored: ${restoredStudents.length} students loaded`);
              }}
              isReadOnly={blockEditing}
              courseScope={selectedCourse}
            />
          )}
        </main>
      </div>

      {/* Fee Collection Workspace: search a student, record payment, structures & analytics */}
      <AnimatePresence>
      {feeWorkspace.open && (
        <FeeCollectionWorkspace
          initialTab={feeWorkspace.tab}
          initialStudentId={feeWorkspace.studentId}
          students={dashboardStudents}
          courseScope={selectedCourse}
          isReadOnly={blockEditing}
          rulesReadOnly={feeRulesReadOnly}
          staffName={staffName}
          rules={scopedFeeRules}
          sessions={availableSessions}
          onSaveRules={handleSaveFeeRules}
          onApplyToAllStudents={handleApplyFeeRulesToAllStudents}
          onPaymentSuccess={handlePaymentSuccess}
          onClose={closeFeeWorkspace}
        />
      )}
      </AnimatePresence>

      {/* Add New Student Modal */}
      {showAddStudent && !blockEditing && (
        <AddStudentModal
          onClose={() => setShowAddStudent(false)}
          onAddStudent={handleAddStudentSuccess}
          availableSessions={availableSessions}
          lockedCourse={lockedCourse}
          feeRules={scopedFeeRules}
        />
      )}

      {/* Fee Reminder Modal */}
      {reminderStudent && !blockEditing && (
        <FeeReminderModal
          student={reminderStudent}
          onClose={() => setReminderStudent(null)}
          onReminderSent={handleReminderSentSuccess}
        />
      )}

      {/* View Student Details Modal */}
      {viewingStudent && (
        <StudentDetailModal
          student={viewingStudent}
          onClose={() => setViewingStudent(null)}
          onEdit={(s) => setEditingStudent(s)}
          onViewReceipt={(s, p) => setPrintableReceiptData({ student: s, payment: p })}
          onCollectPayment={(s) => { setViewingStudent(null); openFeeWorkspace('collect', s.id); }}
          onOpenReceiptCenter={(s) => { setViewingStudent(null); setReceiptStudent(s); }}
          isReadOnly={blockEditing}
        />
      )}

      {/* Edit Student Modal */}
      {editingStudent && !blockEditing && (
      <EditStudentModal
        student={editingStudent}
        onClose={() => setEditingStudent(null)}
        onSave={handleSaveStudent}
        onDelete={handleDeleteStudent}
        availableSessions={availableSessions}
        lockedCourse={lockedCourse}
      />
      )}

      {/* Audit Log Modal */}
      {showAuditModal && (
        <AuditLogModal
          logs={scopedAuditLogs}
          courseScope={selectedCourse}
          onClose={() => setShowAuditModal(false)}
          onRefresh={refreshAuditLogs}
        />
      )}

      {/* Student Receipt Generation Modal */}
      {receiptStudent && (
        <StudentReceiptModal
          student={receiptStudent}
          onClose={() => setReceiptStudent(null)}
          onGenerateReceipt={(st, pm) => {
            setReceiptStudent(null);
            setPrintableReceiptData({ student: st, payment: pm });
          }}
          onSendWhatsApp={(st, pm) => {
            setReceiptStudent(null);
            setPrintableReceiptData({ student: st, payment: pm, autoWhatsApp: true });
          }}
        />
      )}

      {/* Import Data Modal */}
      {showImportModal && !blockEditing && (
        <ImportDataModal
          onClose={() => setShowImportModal(false)}
          onImport={handleImportStudents}
          existingStudentIds={new Set(students.map(s => s.registrationNo))}
          lockedCourse={lockedCourse}
        />
      )}

      {/* Printable Receipt Overlay */}
      {printableReceiptData && (
        <PrintableReceipt
          student={printableReceiptData.student}
          payment={printableReceiptData.payment}
          autoWhatsApp={printableReceiptData.autoWhatsApp}
          onShared={(pm) => handleReceiptShared(printableReceiptData.student, pm)}
          onClose={() => setPrintableReceiptData(null)}
        />
      )}
    </div>
  );
}

export default App;
