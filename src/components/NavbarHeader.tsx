import React from 'react';
import type { CourseScope } from '../types/feeSystem';
import { DEFAULT_ACADEMIC_SESSIONS } from '../types/feeSystem';
import { Building2, Search, Bell, LogOut, Calendar, Database, Zap, X, Eye, RefreshCw, Lock, ArrowLeftRight } from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabase';
import { INSTITUTION_CONFIG, COURSE_METADATA_MAP } from '../config/institutionConfig';

interface NavbarHeaderProps {
  selectedCourse: CourseScope;
  onSwitchProgram: () => void;
  selectedSession: string;
  onSessionChange: (session: string) => void;
  staffName: string;
  onLogout: () => void;
  searchTerm: string;
  onSearchChange: (term: string) => void;
  availableSessions?: string[];
  userRole?: 'admin' | 'clerk';
  isDbLive?: boolean;
  onSyncCloudData?: () => void;
  isSyncing?: boolean;
  lastSyncTime?: string;
}

export const NavbarHeader: React.FC<NavbarHeaderProps> = ({
  selectedCourse,
  onSwitchProgram,
  selectedSession,
  onSessionChange,
  staffName: _staffName,
  onLogout,
  searchTerm,
  onSearchChange,
  availableSessions = [],
  userRole = 'admin',
  isDbLive,
  onSyncCloudData,
  isSyncing = false,
  lastSyncTime,
}) => {
  const isSupabaseActive = isDbLive !== undefined ? isDbLive : isSupabaseConfigured();

  // The active program is locked: it can only be changed from the Course Selection screen.
  const programLabel = selectedCourse === 'ALL'
    ? `${INSTITUTION_CONFIG.shortName} — All Programs`
    : `${selectedCourse} Program Portal`;
  const programDescription = selectedCourse === 'ALL'
    ? 'Combined Read-Only Overview'
    : (COURSE_METADATA_MAP[selectedCourse]?.description ?? 'Single Program Scope');

  const sessionsToDisplay = React.useMemo(() => {
    const list = availableSessions && availableSessions.length > 0 ? availableSessions : DEFAULT_ACADEMIC_SESSIONS;
    if (selectedSession && selectedSession !== 'ALL' && !list.includes(selectedSession)) {
      return [selectedSession, ...list];
    }
    return list;
  }, [availableSessions, selectedSession]);

  return (
    <header className="bg-canvas/85 backdrop-blur-xl border-b border-line text-ink sticky top-0 z-30 px-4 md:px-8 py-3.5 shadow-[0_1px_0_rgba(255,255,255,0.04)]">
      <div className="flex flex-col md:flex-row items-center justify-between gap-4 md:gap-6">
        {/* Left: Branding & Course Selector */}
        <div className="flex items-center gap-4 w-full md:w-auto justify-between md:justify-start">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-[13px] bg-accent flex items-center justify-center text-accent-fg shadow-[0_2px_12px_rgba(0,0,0,0.5)]">
              <Building2 className="w-[18px] h-[18px]" strokeWidth={2.25} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-ink leading-tight">Shanti College of Education</h2>
                {onSyncCloudData ? (
                  <button
                    onClick={onSyncCloudData}
                    disabled={isSyncing}
                    title={lastSyncTime ? `Click to sync (Last: ${lastSyncTime})` : 'Click to sync with Cloud'}
                    className={`hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold cursor-pointer transition-all hover:scale-105 active:scale-95 ${
                      isSupabaseActive
                        ? 'bg-accent text-accent-fg hover:bg-white'
                        : 'bg-warn/12 text-warn border border-warn/30 hover:bg-warn/20'
                    }`}
                  >
                    {isSyncing ? (
                      <RefreshCw className="w-3 h-3 animate-spin" />
                    ) : isSupabaseActive ? (
                      <Zap className="w-3 h-3" />
                    ) : (
                      <Database className="w-3 h-3" />
                    )}
                    <span>{isSyncing ? 'Syncing...' : isSupabaseActive ? 'Live' : 'Local'}</span>
                  </button>
                ) : (
                  isSupabaseActive ? (
                    <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-accent text-accent-fg">
                      <Zap className="w-3 h-3" /> Live
                    </span>
                  ) : (
                    <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-surface-2 text-ink-3 border border-line">
                      <Database className="w-3 h-3" /> Local
                    </span>
                  )
                )}
              </div>
              <p className="text-[11px] text-muted font-medium">Fee Management Portal</p>
            </div>
          </div>

          <div className="h-6 w-px bg-surface-3 hidden md:block" />

          {/* Locked Program Badge & Switch Action (course changes happen on the selection screen only) */}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-surface-2 border border-line">
              <Lock className="w-3.5 h-3.5 text-ink-3 shrink-0" strokeWidth={2.25} />
              <div className="leading-tight">
                <p className="text-xs font-bold text-ink whitespace-nowrap">{programLabel}</p>
                <p className="text-[10px] text-muted whitespace-nowrap hidden sm:block">{programDescription}</p>
              </div>
            </div>
            <button
              onClick={onSwitchProgram}
              title="Back to the course program selection screen"
              className="px-3.5 py-2 rounded-2xl bg-surface-2 hover:bg-surface-3 border border-line hover:border-line-strong text-ink-2 hover:text-ink text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" strokeWidth={2.25} />
              <span className="hidden sm:inline">Switch Program</span>
            </button>
          </div>
        </div>

        {/* Center: Search & Academic Session Filter */}
        <div className="flex items-center gap-3 w-full md:w-auto">
          {/* Search bar */}
          <div className="relative flex-1 md:w-72">
            <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" strokeWidth={2.25} />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search Reg No, Name, Phone..."
              className="w-full pl-10 pr-9 py-2.5 bg-surface-2 border border-line rounded-2xl text-xs text-ink placeholder-muted focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all font-medium"
            />
            {searchTerm && (
              <button
                onClick={() => onSearchChange('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink-2 p-0.5 rounded-full transition-colors"
                title="Clear search"
              >
                <X className="w-3.5 h-3.5" strokeWidth={2.25} />
              </button>
            )}
          </div>

          {/* Academic Session Filter Pill */}
          <div className="relative shrink-0">
            <div className="flex items-center gap-2 bg-surface-2 border border-line text-xs px-3.5 py-2.5 rounded-2xl text-ink-3">
              <Calendar className="w-3.5 h-3.5 text-muted" strokeWidth={2.25} />
              <select
                value={selectedSession}
                onChange={(e) => onSessionChange(e.target.value)}
                className="bg-transparent border-none text-ink-2 text-xs font-semibold focus:outline-none cursor-pointer pr-1"
              >
                <option value="ALL" className="bg-surface">All Sessions</option>
                {sessionsToDisplay.map((sess) => (
                  <option key={sess} value={sess} className="bg-surface">Session {sess}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Right: Staff User Profile & Actions */}
        <div className="flex items-center gap-2.5 w-full md:w-auto justify-end">
          {/* Cloud Sync Button */}
          {onSyncCloudData && (
            <button
              onClick={onSyncCloudData}
              disabled={isSyncing}
              title={lastSyncTime ? `Sync Data (Last: ${lastSyncTime})` : 'Sync live data with cloud'}
              className="w-9 h-9 rounded-2xl bg-surface-2 border border-line text-ink-3 hover:text-ink hover:border-line-strong flex items-center justify-center transition-all cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin text-ink' : ''}`} />
            </button>
          )}

          {/* Notification bell */}
          <button
            title="Notifications"
            className="w-9 h-9 rounded-2xl bg-surface-2 border border-line text-ink-3 hover:text-ink hover:border-line-strong flex items-center justify-center relative transition-all"
          >
            <Bell className="w-4 h-4" strokeWidth={2.25} />
            <span className="w-2 h-2 rounded-full bg-warn absolute top-2 right-2 animate-pulse" />
          </button>

          {/* Staff role badge */}
          {userRole === 'clerk' && (
            <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-warn/12 border border-warn/30 text-warn text-[10px] font-bold uppercase tracking-wider">
              <Eye className="w-3 h-3" /> View Only
            </div>
          )}

          {/* Logout Button */}
          <button
            onClick={onLogout}
            title="Logout"
            className="p-2.5 rounded-2xl bg-surface-2 hover:bg-surface-3 border border-line hover:border-line-strong text-ink-3 hover:text-ink transition-all cursor-pointer"
          >
            <LogOut className="w-4 h-4" strokeWidth={2.25} />
          </button>
        </div>
      </div>
    </header>
  );
};
