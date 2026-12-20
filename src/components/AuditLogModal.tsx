import React, { useState, useMemo } from 'react';
import type { AuditLogEntry, CourseScope } from '../types/feeSystem';
import { inferCourseFromLog, getScopeLabel } from '../utils/courseScope';
import {
  X,
  ShieldCheck,
  Clock,
  User,
  DollarSign,
  UserPlus,
  BellRing,
  Settings,
  Search,
  RefreshCw,
  Download,
  Filter,
  Lock,
} from 'lucide-react';

interface AuditLogModalProps {
  logs: AuditLogEntry[];
  onClose: () => void;
  onRefresh?: () => Promise<void> | void;
  /** Program of the active portal: a course portal receives only its own trail. */
  courseScope?: CourseScope;
}

export const AuditLogModal: React.FC<AuditLogModalProps> = ({ logs, onClose, onRefresh, courseScope = 'ALL' }) => {
  const scopeLabel = getScopeLabel(courseScope);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedType, setSelectedType] = useState<string>('ALL');
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = async () => {
    if (!onRefresh) return;
    setIsRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setTimeout(() => setIsRefreshing(false), 500);
    }
  };

  const getLogIcon = (type: AuditLogEntry['type']) => {
    switch (type) {
      case 'PAYMENT':
        return <DollarSign className="w-4 h-4 text-ok" />;
      case 'STUDENT_ADD':
        return <UserPlus className="w-4 h-4 text-ink-2" />;
      case 'STUDENT_EDIT':
        return <User className="w-4 h-4 text-ink-2" />;
      case 'REMINDER':
        return <BellRing className="w-4 h-4 text-ink-2" />;
      default:
        return <Settings className="w-4 h-4 text-ink-2" />;
    }
  };

  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      if (selectedType !== 'ALL' && log.type !== selectedType) {
        return false;
      }
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase().trim();
        const staff = (log.staffName || (log as any).staff_name || '').toLowerCase();
        const action = (log.action || '').toLowerCase();
        const details = (log.details || '').toLowerCase();
        const id = (log.id || '').toLowerCase();
        return staff.includes(q) || action.includes(q) || details.includes(q) || id.includes(q);
      }
      return true;
    });
  }, [logs, selectedType, searchTerm]);

  // Entries with no resolvable program (login, sync, legacy rows) stay overview-only
  const unattributedCount = useMemo(
    () => (courseScope === 'ALL' ? logs.filter((log) => !inferCourseFromLog(log)).length : 0),
    [logs, courseScope]
  );

  const handleExportCSV = () => {
    const headers = ['Log ID', 'Timestamp (ISO)', 'Date & Time', 'Action', 'Category', 'Program', 'Operator', 'Details'];
    const rows = filteredLogs.map((l) => [
      l.id,
      l.timestamp,
      new Date(l.timestamp).toLocaleString('en-IN'),
      `"${(l.action || '').replace(/"/g, '""')}"`,
      l.type,
      inferCourseFromLog(l) ?? 'Unassigned',
      `"${(l.staffName || (l as any).staff_name || 'System Admin').replace(/"/g, '""')}"`,
      `"${(l.details || '').replace(/"/g, '""')}"`,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `System_Audit_Logs_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 md:p-6 bg-black/60 backdrop-blur-md animate-fadeIn">
      <div className="bg-surface border border-line rounded-[22px] max-w-3xl w-full p-5 md:p-7 shadow-[0_30px_80px_rgba(0,0,0,0.7)] overflow-hidden text-ink relative flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line pb-4 mb-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[14px] bg-accent text-accent-fg flex items-center justify-center font-bold shadow-[0_2px_12px_rgba(0,0,0,0.5)]">
              <ShieldCheck className="w-5 h-5" strokeWidth={2.25} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl font-extrabold text-ink tracking-tight">System Audit & Transaction Logs</h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-white/[0.06] text-ink-3 border border-line">
                  {logs.length} Total
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-surface-2 text-ink-2 border border-line">
                  {courseScope !== 'ALL' && <Lock className="w-2.5 h-2.5" />}
                  {scopeLabel}
                </span>
              </div>
              <p className="text-xs text-ink-3">
                {courseScope === 'ALL'
                  ? 'Live chronological trail of fee collections, admissions, and system modifications across both programs'
                  : `Only entries attributed to the ${courseScope} program are listed in this portal`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {onRefresh && (
              <button
                onClick={handleRefresh}
                disabled={isRefreshing}
                title="Refresh audit logs from database"
                className="p-2.5 rounded-2xl text-ink-2 hover:text-ink hover:bg-surface-2 transition-colors cursor-pointer border border-line flex items-center gap-1.5 text-xs font-semibold"
              >
                <RefreshCw className={`w-4 h-4 text-ink ${isRefreshing ? 'animate-spin' : ''}`} strokeWidth={2.25} />
                <span className="hidden sm:inline">Refresh</span>
              </button>
            )}
            <button
              onClick={handleExportCSV}
              title="Export logs to CSV"
              className="p-2.5 rounded-2xl text-ink-2 hover:text-ink hover:bg-surface-2 transition-colors cursor-pointer border border-line flex items-center gap-1.5 text-xs font-semibold"
            >
              <Download className="w-4 h-4 text-ink-2" strokeWidth={2.25} />
              <span className="hidden sm:inline">Export CSV</span>
            </button>
            <button
              onClick={onClose}
              className="p-2.5 rounded-2xl text-ink-3 hover:text-ink hover:bg-surface-2 transition-colors cursor-pointer ml-1"
            >
              <X className="w-5 h-5" strokeWidth={2.25} />
            </button>
          </div>
        </div>

        {/* Filter and Search Bar */}
        <div className="space-y-4 pb-4 mb-2 border-b border-line shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={2.25} />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by action, details, student name, operator, or LOG-ID..."
              className="w-full pl-10 pr-9 py-2.5 bg-surface-2 border border-line rounded-2xl text-xs text-ink placeholder-muted focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all font-medium"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink-2 p-0.5 rounded-full"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
            {[
              { id: 'ALL', label: 'All Logs' },
              { id: 'PAYMENT', label: 'Fee Payments' },
              { id: 'STUDENT_ADD', label: 'Admissions' },
              { id: 'STUDENT_EDIT', label: 'Profile Edits' },
              { id: 'REMINDER', label: 'Reminders' },
              { id: 'SETTINGS', label: 'System & Sync' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setSelectedType(tab.id)}
                className={`px-3.5 py-1.5 rounded-xl font-semibold text-[11px] whitespace-nowrap transition-all cursor-pointer border ${
                  selectedType === tab.id
                    ? 'bg-accent text-accent-fg border-accent shadow-[0_4px_14px_rgba(0,0,0,0.45)]'
                    : 'bg-surface-2 text-ink-2 border-line hover:bg-surface-3 hover:text-ink'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {unattributedCount > 0 && (
            <p className="text-[11px] text-ink-3">
              <strong className="text-ink-2">{unattributedCount}</strong>{' '}
              {unattributedCount === 1 ? 'entry is' : 'entries are'} system-level or legacy records without a program tag, so they are
              listed only in this overview.
            </p>
          )}
        </div>

        {/* Logs Timeline */}
        <div className="space-y-3 overflow-y-auto pr-1 text-xs flex-1">
          {filteredLogs.length === 0 ? (
            <div className="py-14 text-center text-ink-3 space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-white/[0.06] border border-line flex items-center justify-center mx-auto">
                <Filter className="w-5 h-5 text-muted" strokeWidth={2.25} />
              </div>
              <p className="font-semibold text-sm">No {scopeLabel} audit logs match current filters</p>
              <p className="text-xs text-muted">Try clearing search terms or selecting a different category</p>
            </div>
          ) : (
            filteredLogs.map((log) => {
              const operator = log.staffName || (log as any).staff_name || 'System Admin';
              const logCourse = inferCourseFromLog(log);
              return (
                <div
                  key={log.id}
                  className="bg-surface-2 p-4 rounded-2xl border border-line flex items-start justify-between gap-4 hover:border-line-strong transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-surface border border-line flex items-center justify-center mt-0.5 shrink-0">
                      {getLogIcon(log.type)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="font-bold text-ink text-xs">{log.action}</h4>
                        <span className="text-[10px] text-ink-3 font-mono">({log.id})</span>
                        <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-surface-3 text-ink-2">
                          {log.type}
                        </span>
                        <span
                          title={logCourse ? `Logged from the ${logCourse} program` : 'System-level entry with no program attribution'}
                          className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full border ${
                            logCourse
                              ? 'bg-surface-3 text-ink-2 border-line'
                              : 'bg-surface-2 text-ink-3 border-line'
                          }`}
                        >
                          {logCourse ?? 'System'}
                        </span>
                      </div>
                      <p className="text-ink-2 mt-1 text-[11.5px] leading-relaxed break-words">{log.details}</p>
                      <div className="flex items-center gap-3 text-[10px] text-ink-3 mt-2 flex-wrap">
                        <span className="flex items-center gap-1 font-medium text-ink-2">
                          <User className="w-3 h-3 text-ink-3" /> Operator: {operator}
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1 font-mono text-ink-3">
                          <Clock className="w-3 h-3 text-ink-3" />
                          {new Date(log.timestamp).toLocaleString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                          })}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="pt-4 mt-4 border-t border-line flex items-center justify-between text-xs shrink-0">
          <p className="text-ink-3 text-[11px]">
            Showing <strong className="text-ink">{filteredLogs.length}</strong> of{' '}
            <strong className="text-ink">{logs.length}</strong> {scopeLabel} audit transactions
          </p>
          <button
            onClick={onClose}
            className="px-5 py-2.5 rounded-2xl bg-surface-2 hover:bg-surface-3 border border-line text-ink font-bold text-xs cursor-pointer transition-colors"
          >
            Close Audit Log
          </button>
        </div>
      </div>
    </div>
  );
};
