import React, { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  Download,
  Upload,
  Database,
  Calendar,
  Users,
  GraduationCap,
  IndianRupee,
  FileJson,
  CheckCircle2,
  AlertTriangle,
  HardDrive,
  RefreshCw,
  ChevronDown,
  ChevronRight,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { Student, CourseFeeRule, AuditLogEntry, CourseScope } from '../types/feeSystem';
import { formatCurrencyINR } from '../utils/exportUtils';
import { getStoredStudents, getStoredFeeRules, getStoredAuditLogs, saveStoredStudents, saveFeeRules, saveStoredAuditLogs, resetToDemoData } from '../utils/storage';
import { syncAllStudentsToDB, saveFeeRulesToDB } from '../services/supabaseService';

interface BackupRestorePanelProps {
  students: Student[];
  feeRules: CourseFeeRule[];
  auditLogs: AuditLogEntry[];
  onRestore: (students: Student[], feeRules: CourseFeeRule[]) => void;
  isReadOnly?: boolean;
  /** Portal the panel was opened from — backups themselves stay institution-wide. */
  courseScope?: CourseScope;
}

interface BackupData {
  version: string;
  exportedAt: string;
  exportedBy: string;
  students: Student[];
  feeRules: CourseFeeRule[];
  auditLogs: AuditLogEntry[];
}

export const BackupRestorePanel: React.FC<BackupRestorePanelProps> = ({
  students,
  feeRules,
  auditLogs,
  onRestore,
  isReadOnly = false,
  courseScope = 'ALL',
}) => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [restoreStatus, setRestoreStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [restoreMessage, setRestoreMessage] = useState('');
  const [expandedSessions, setExpandedSessions] = useState<Set<string>>(new Set());
  const [restoreFileName, setRestoreFileName] = useState<string | null>(null);
  const [previewData, setPreviewData] = useState<BackupData | null>(null);

  // Track online/offline status
  React.useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Group students by session
  const sessionGroups = useMemo(() => {
    const groups = new Map<string, Student[]>();
    students.forEach((s) => {
      const session = s.session || 'Unknown';
      if (!groups.has(session)) groups.set(session, []);
      groups.get(session)!.push(s);
    });
    // Sort sessions descending
    return Array.from(groups.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [students]);

  // Compute per-session stats
  const sessionStats = useMemo(() => {
    return sessionGroups.map(([session, sessionStudents]) => {
      const totalFees = sessionStudents.reduce((sum, s) => sum + s.totalFees, 0);
      const totalPaid = sessionStudents.reduce((sum, s) => sum + s.paidTillNow, 0);
      const totalPending = totalFees - totalPaid;
      const paidCount = sessionStudents.filter((s) => s.feeStatus === 'Paid').length;
      const unpaidCount = sessionStudents.filter((s) => s.feeStatus === 'Unpaid').length;
      const partlyPaidCount = sessionStudents.filter((s) => s.feeStatus === 'Partly Paid').length;
      return { session, count: sessionStudents.length, totalFees, totalPaid, totalPending, paidCount, unpaidCount, partlyPaidCount };
    });
  }, [sessionGroups]);

  // Download full backup as JSON
  const handleDownloadBackup = () => {
    // Include all stored students to ensure complete data backup
    const storedStudents = getStoredStudents();
    const studentsToExport = storedStudents.length >= students.length ? storedStudents : students;
    const storedRules = getStoredFeeRules();
    const rulesToExport = storedRules.length >= feeRules.length ? storedRules : feeRules;
    const storedLogs = getStoredAuditLogs();
    const logsToExport = storedLogs.length >= auditLogs.length ? storedLogs : auditLogs;

    const backup: BackupData = {
      version: '3.0',
      exportedAt: new Date().toISOString(),
      exportedBy: 'Shanti College Fee System',
      students: studentsToExport,
      feeRules: rulesToExport,
      auditLogs: logsToExport,
    };

    const json = JSON.stringify(backup, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStr = new Date().toISOString().slice(0, 10);
    link.setAttribute('href', url);
    link.setAttribute('download', `fee-system-backup-${dateStr}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Handle file selection for restore
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setRestoreFileName(file.name);
    setRestoreStatus('idle');
    setRestoreMessage('');

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target?.result as string) as BackupData;

        // Validate backup structure
        if (!data.students || !Array.isArray(data.students)) {
          throw new Error('Invalid backup: missing students array');
        }

        setPreviewData(data);
      } catch (err) {
        setRestoreStatus('error');
        setRestoreMessage('Invalid backup file. Please select a valid JSON backup.');
        setPreviewData(null);
      }
    };
    reader.readAsText(file);
    // Reset input so same file can be re-selected
    e.target.value = '';
  };

  // Apply restored data
  const handleApplyRestore = async () => {
    if (!previewData) return;

    try {
      const restoredStudents = previewData.students;
      const restoredRules = previewData.feeRules || [];

      // Update localStorage
      saveStoredStudents(restoredStudents);
      if (restoredRules.length > 0) {
        saveFeeRules(restoredRules);
      }
      if (previewData.auditLogs && previewData.auditLogs.length > 0) {
        saveStoredAuditLogs(previewData.auditLogs);
      }

      // Sync to Supabase
      await syncAllStudentsToDB(restoredStudents);
      if (restoredRules.length > 0) {
        await saveFeeRulesToDB(restoredRules);
      }

      // Notify parent
      onRestore(restoredStudents, restoredRules);

      setRestoreStatus('success');
      setRestoreMessage(`Restored ${restoredStudents.length} students successfully!`);
      setPreviewData(null);
      setRestoreFileName(null);
    } catch (err) {
      setRestoreStatus('error');
      setRestoreMessage('Failed to restore data. Please try again.');
    }
  };

  const toggleSession = (session: string) => {
    setExpandedSessions((prev) => {
      const next = new Set(prev);
      if (next.has(session)) next.delete(session);
      else next.add(session);
      return next;
    });
  };

  const storageUsed = useMemo(() => {
    try {
      const data = localStorage.getItem('school_fee_system_students_v3') || '';
      const bytes = new Blob([data]).size;
      if (bytes > 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
      if (bytes > 1024) return `${(bytes / 1024).toFixed(1)} KB`;
      return `${bytes} B`;
    } catch {
      return 'Unknown';
    }
  }, [students]);

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-surface border border-line rounded-[26px] p-6 md:p-7 shadow-[0_14px_40px_rgba(0,0,0,0.45)]"
      >
        <div className="flex items-center justify-between flex-wrap gap-5">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-[14px] bg-accent text-accent-fg flex items-center justify-center shrink-0 shadow-[0_2px_12px_rgba(0,0,0,0.5)]">
              <Database className="w-5 h-5" strokeWidth={2.25} />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-xl font-bold text-ink tracking-tight">Backup & Data Center</h2>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-white/[0.06] text-ink-3 border border-line">
                  Institution-wide (all programs)
                </span>
              </div>
              <p className="text-xs text-ink-3 mt-0.5">Download backups, restore data, and view session-wise records</p>
              <p className="text-[11px] text-muted mt-0.5">
                A backup always covers every program{courseScope !== 'ALL' ? `, even though you are currently in the ${courseScope} portal` : ''}
                — a partial backup would break restore integrity.
              </p>
            </div>
          </div>

          {/* Online/Offline Status — connectivity is a status, so it keeps the semantic hue */}
          <div className={`flex items-center gap-2 px-3.5 py-2.5 rounded-2xl text-xs font-semibold border ${
            isOnline
              ? 'bg-white/[0.06] text-ink-3 border-line'
              : 'bg-warn/10 text-warn border-warn/25'
          }`}>
            {isOnline ? <Wifi className="w-4 h-4" strokeWidth={2.25} /> : <WifiOff className="w-4 h-4" strokeWidth={2.25} />}
            {isOnline ? 'Online — Syncing Active' : 'Offline — Using Local Data'}
          </div>
        </div>

        {/* Storage Info Bar */}
        <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-4 rounded-2xl bg-surface-2 border border-line">
            <div className="flex items-center gap-2 text-ink-3 text-[10px] font-semibold uppercase tracking-wider">
              <HardDrive className="w-3.5 h-3.5" strokeWidth={2.25} /> Local Storage
            </div>
            <p className="text-sm font-bold text-ink mt-1.5 tabular-nums">{storageUsed}</p>
          </div>
          <div className="p-4 rounded-2xl bg-surface-2 border border-line">
            <div className="flex items-center gap-2 text-ink-3 text-[10px] font-semibold uppercase tracking-wider">
              <Users className="w-3.5 h-3.5" strokeWidth={2.25} /> Total Students
            </div>
            <p className="text-sm font-bold text-ink mt-1.5 tabular-nums">{students.length}</p>
          </div>
          <div className="p-4 rounded-2xl bg-surface-2 border border-line">
            <div className="flex items-center gap-2 text-ink-3 text-[10px] font-semibold uppercase tracking-wider">
              <Calendar className="w-3.5 h-3.5" strokeWidth={2.25} /> Sessions
            </div>
            <p className="text-sm font-bold text-ink mt-1.5 tabular-nums">{sessionGroups.length}</p>
          </div>
          <div className="p-4 rounded-2xl bg-surface-2 border border-line">
            <div className="flex items-center gap-2 text-ink-3 text-[10px] font-semibold uppercase tracking-wider">
              <IndianRupee className="w-3.5 h-3.5" strokeWidth={2.25} /> Total Fees
            </div>
            <p className="text-sm font-bold text-ink mt-1.5 tabular-nums">
              {formatCurrencyINR(students.reduce((sum, s) => sum + s.totalFees, 0))}
            </p>
          </div>
        </div>
      </motion.div>

      {/* Action Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-5">
        {/* Download Backup */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-surface border border-line rounded-[22px] p-5 md:p-6 shadow-[0_14px_40px_rgba(0,0,0,0.45)]"
        >
          <div className="flex items-center gap-3.5 mb-4">
            <div className="w-10 h-10 rounded-[14px] bg-white/[0.06] border border-line text-ink-2 flex items-center justify-center shrink-0">
              <Download className="w-5 h-5" strokeWidth={2.25} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-ink">Download Full Backup</h3>
              <p className="text-[11px] text-ink-3">Export all students, fee rules & logs as JSON</p>
            </div>
          </div>

          <p className="text-xs text-ink-3 mb-5 leading-relaxed">
            Creates a complete snapshot of your fee management data including all student records,
            payment histories, fee structures, and audit logs. Store this file safely for disaster recovery.
          </p>

          <button
            onClick={handleDownloadBackup}
            className="w-full px-4 py-3 rounded-2xl bg-accent hover:bg-white text-accent-fg text-xs font-bold shadow-[0_6px_20px_rgba(0,0,0,0.5)] flex items-center justify-center gap-2 cursor-pointer transition-all duration-200 hover:-translate-y-0.5"
          >
            <FileJson className="w-4 h-4" strokeWidth={2.25} />
            Download Backup ({students.length} students)
          </button>
        </motion.div>

        {/* Restore from Backup */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-surface border border-line rounded-[22px] p-5 md:p-6 shadow-[0_14px_40px_rgba(0,0,0,0.45)]"
        >
          <div className="flex items-center gap-3.5 mb-4">
            <div className="w-10 h-10 rounded-[14px] bg-white/[0.06] border border-line text-ink-2 flex items-center justify-center shrink-0">
              <Upload className="w-5 h-5" strokeWidth={2.25} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-ink">Restore from Backup</h3>
              <p className="text-[11px] text-ink-3">Load a previously exported backup file</p>
            </div>
          </div>

          {restoreStatus === 'success' && (
            <div className="flex items-center gap-2.5 p-3.5 rounded-2xl bg-ok/10 border border-ok/25 text-ok text-xs font-medium mb-4">
              <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={2.25} />
              {restoreMessage}
            </div>
          )}

          {restoreStatus === 'error' && (
            <div className="flex items-center gap-2.5 p-3.5 rounded-2xl bg-danger/12 border border-danger/30 text-danger text-xs font-medium mb-4">
              <AlertTriangle className="w-4 h-4 shrink-0" strokeWidth={2.25} />
              {restoreMessage}
            </div>
          )}

          {previewData && (
            <div className="p-4 rounded-2xl bg-white/[0.04] border border-line text-xs text-ink-2 mb-4 space-y-1.5">
              <p className="font-semibold text-ink tabular-nums">Preview: {previewData.students.length} students found</p>
              <p className="tabular-nums">Backup date: {new Date(previewData.exportedAt).toLocaleString()}</p>
              <p className="tabular-nums">Fee rules: {previewData.feeRules?.length || 0} rules</p>
            </div>
          )}

          <div className="space-y-3">
            <label className="w-full px-4 py-3 rounded-2xl bg-surface-2 hover:bg-surface-3 border border-line text-ink text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-all duration-200">
              <Upload className="w-4 h-4" strokeWidth={2.25} />
              {restoreFileName ? `File: ${restoreFileName}` : 'Select Backup File (.json)'}
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleFileSelect}
                className="hidden"
                disabled={isReadOnly}
              />
            </label>

            {previewData && !isReadOnly && (
              <button
                onClick={handleApplyRestore}
                className="w-full px-4 py-2.5 rounded-2xl bg-danger/12 hover:bg-danger/25 border border-danger/30 text-danger text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-all"
              >
                <RefreshCw className="w-4 h-4" strokeWidth={2.25} />
                Apply Restored Data
              </button>
            )}
          </div>
        </motion.div>
      </div>

      {/* Session-wise Data Browser */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="bg-surface border border-line rounded-[26px] p-6 md:p-7 shadow-[0_14px_40px_rgba(0,0,0,0.45)]"
      >
        <div className="flex items-center gap-3.5 mb-6">
          <div className="w-10 h-10 rounded-[14px] bg-white/[0.06] border border-line text-ink-2 flex items-center justify-center shrink-0">
            <Calendar className="w-5 h-5" strokeWidth={2.25} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-ink">Session-wise Data Browser</h3>
            <p className="text-[11px] text-ink-3">View all student records organized by academic session</p>
          </div>
        </div>

        <div className="space-y-4">
          {sessionStats.map(({ session, count, totalFees, totalPaid, totalPending, paidCount, unpaidCount, partlyPaidCount }) => {
            const isExpanded = expandedSessions.has(session);
            const sessionStudents = sessionGroups.find(([s]) => s === session)?.[1] || [];

            return (
              <div key={session} className="border border-line rounded-[22px] overflow-hidden bg-surface-2/40">
                {/* Session Header */}
                <button
                  onClick={() => toggleSession(session)}
                  className="w-full flex items-center justify-between p-4 md:p-5 hover:bg-white/[0.03] transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="w-9 h-9 rounded-xl bg-white/[0.06] border border-line text-ink-2 flex items-center justify-center text-xs font-bold tabular-nums">
                      {session.slice(0, 4)}
                    </div>
                    <div className="text-left">
                      <p className="text-sm font-bold text-ink">{session}</p>
                      <p className="text-[11px] text-ink-3 tabular-nums">{count} students</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="hidden md:flex items-center gap-3 text-[11px] font-semibold tabular-nums">
                      <span className="text-ok">{paidCount} Paid</span>
                      <span className="text-warn">{partlyPaidCount} Partly</span>
                      <span className="text-danger">{unpaidCount} Unpaid</span>
                    </div>
                    <div className="text-right hidden sm:block tabular-nums">
                      <p className="text-xs font-bold text-ink">{formatCurrencyINR(totalPaid)}</p>
                      <p className="text-[10px] text-ink-3">of {formatCurrencyINR(totalFees)}</p>
                    </div>
                    {isExpanded
                      ? <ChevronDown className="w-4 h-4 text-muted" strokeWidth={2.25} />
                      : <ChevronRight className="w-4 h-4 text-muted" strokeWidth={2.25} />
                    }
                  </div>
                </button>

                {/* Expanded Session Details */}
                {isExpanded && (
                  <div className="border-t border-line bg-surface-2">
                    {/* Session Stats Bar */}
                    <div className="grid grid-cols-3 gap-px bg-line border-b border-line">
                      <div className="bg-surface p-4 text-center">
                        <p className="text-[10px] text-muted font-semibold uppercase tracking-wider">Expected</p>
                        <p className="text-sm font-bold text-ink mt-0.5 tabular-nums">{formatCurrencyINR(totalFees)}</p>
                      </div>
                      <div className="bg-surface p-4 text-center">
                        <p className="text-[10px] text-muted font-semibold uppercase tracking-wider">Collected</p>
                        <p className="text-sm font-bold text-ink mt-0.5 tabular-nums">{formatCurrencyINR(totalPaid)}</p>
                      </div>
                      <div className="bg-surface p-4 text-center">
                        <p className="text-[10px] text-muted font-semibold uppercase tracking-wider">Pending</p>
                        <p className="text-sm font-bold text-ink-2 mt-0.5 tabular-nums">{formatCurrencyINR(totalPending)}</p>
                      </div>
                    </div>

                    {/* Student List */}
                    <div className="max-h-80 overflow-y-auto">
                      <table className="w-full text-xs">
                        <thead className="sticky top-0 bg-surface-2 z-10">
                          <tr>
                            <th className="text-left px-4 py-3 text-[10px] uppercase tracking-[0.08em] text-ink-3 font-bold">Reg. No</th>
                            <th className="text-left px-4 py-3 text-[10px] uppercase tracking-[0.08em] text-ink-3 font-bold">Name</th>
                            <th className="text-left px-4 py-3 text-[10px] uppercase tracking-[0.08em] text-ink-3 font-bold hidden md:table-cell">Course</th>
                            <th className="text-right px-4 py-3 text-[10px] uppercase tracking-[0.08em] text-ink-3 font-bold">Total</th>
                            <th className="text-right px-4 py-3 text-[10px] uppercase tracking-[0.08em] text-ink-3 font-bold">Paid</th>
                            <th className="text-right px-4 py-3 text-[10px] uppercase tracking-[0.08em] text-ink-3 font-bold">Pending</th>
                            <th className="text-center px-4 py-3 text-[10px] uppercase tracking-[0.08em] text-ink-3 font-bold">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {sessionStudents.map((student) => (
                            <tr key={student.id} className="border-t border-line hover:bg-white/[0.03] transition-colors">
                              <td className="px-4 py-3 font-mono text-ink-2 tabular-nums">{student.registrationNo}</td>
                              <td className="px-4 py-3 font-medium text-ink">{student.name}</td>
                              <td className="px-4 py-3 text-ink-2 hidden md:table-cell">
                                <span className="inline-flex items-center gap-1.5">
                                  <GraduationCap className="w-3.5 h-3.5" strokeWidth={2.25} />
                                  {student.course}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-right text-ink-2 tabular-nums">{formatCurrencyINR(student.totalFees)}</td>
                              <td className="px-4 py-3 text-right text-ink-2 font-medium tabular-nums">{formatCurrencyINR(student.paidTillNow)}</td>
                              <td className="px-4 py-3 text-right text-ink-2 font-medium tabular-nums">{formatCurrencyINR(student.remainingFees)}</td>
                              <td className="px-4 py-3 text-center">
                                <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border tabular-nums ${
                                  student.feeStatus === 'Paid'
                                    ? 'bg-ok/10 text-ok border-ok/25'
                                    : student.feeStatus === 'Partly Paid'
                                    ? 'bg-warn/10 text-warn border-warn/25'
                                    : 'bg-danger/10 text-danger border-danger/25'
                                }`}>
                                  {student.feeStatus}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {sessionGroups.length === 0 && (
          <div className="text-center py-14 text-muted">
            <div className="w-12 h-12 mx-auto mb-4 rounded-2xl bg-white/[0.06] border border-line flex items-center justify-center">
              <Database className="w-6 h-6 text-ink-3" strokeWidth={2.25} />
            </div>
            <p className="text-sm font-semibold text-ink-2">No student data available</p>
            <p className="text-xs mt-1.5">Import or restore data to see session-wise records</p>
          </div>
        )}
      </motion.div>

      {/* Danger Zone: Reset to Initial Starter Data */}
      {!isReadOnly && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="bg-surface border border-line rounded-[26px] p-6 md:p-7 shadow-[0_14px_40px_rgba(0,0,0,0.45)]"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div>
              <h4 className="text-sm font-bold text-ink flex items-center gap-2.5">
                <AlertTriangle className="w-4 h-4 text-warn" strokeWidth={2.25} /> Re-initialize Starter Template Data
              </h4>
              <p className="text-xs text-ink-3 mt-1.5 max-w-xl leading-relaxed">
                Re-initialize system with institutional starter template records. This can be used for training or test demonstration purposes.
              </p>
            </div>
            <button
              onClick={() => {
                if (window.confirm('Are you sure you want to re-initialize with the starter template records? This will reload the default demo datasets.')) {
                  resetToDemoData();
                  window.location.reload();
                }
              }}
              className="px-4 py-2.5 rounded-2xl bg-surface-2 hover:bg-surface-3 text-ink border border-line hover:border-danger/35 hover:text-danger font-bold text-xs transition-colors cursor-pointer shrink-0"
            >
              Reset Starter Records
            </button>
          </div>
        </motion.div>
      )}
    </div>
  );
};
