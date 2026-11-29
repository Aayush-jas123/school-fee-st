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
    <header className="bg-white/80 backdrop-blur-xl border-b border-stone-200/80 text-stone-900 sticky top-0 z-30 px-4 md:px-6 py-3 shadow-[0_1px_2px_rgba(120,100,80,0.06)]">
      <div className="flex flex-col md:flex-row items-center justify-between gap-3">
        {/* Left: Branding & Course Selector */}
        <div className="flex items-center gap-4 w-full md:w-auto justify-between md:justify-start">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-800 flex items-center justify-center text-stone-50 shadow-sm shadow-rose-800/10">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-stone-900 leading-tight">Shanti College of Education</h2>
                {onSyncCloudData ? (
                  <button
                    onClick={onSyncCloudData}
                    disabled={isSyncing}
                    title={lastSyncTime ? `Click to sync (Last: ${lastSyncTime})` : 'Click to sync with Cloud'}
                    className={`hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold cursor-pointer transition-all hover:scale-105 active:scale-95 ${
                      isSupabaseActive
                        ? 'bg-rose-800 text-stone-50 hover:bg-rose-700'
                        : 'bg-amber-100 text-amber-800 border border-amber-300 hover:bg-amber-200'
                    }`}
                  >
                    {isSyncing ? (
                      <RefreshCw className="w-3 h-3 animate-spin" />
                    ) : isSupabaseActive ? (
                      <Zap className="w-3 h-3 text-amber-300" />
                    ) : (
                      <Database className="w-3 h-3 text-amber-700" />
                    )}
                    <span>{isSyncing ? 'Syncing...' : isSupabaseActive ? 'Live' : 'Local'}</span>
                  </button>
                ) : (
                  isSupabaseActive ? (
                    <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-800 text-stone-50">
                      <Zap className="w-3 h-3" /> Live
                    </span>
                  ) : (
                    <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-stone-100 text-stone-500 border border-stone-200">
                      <Database className="w-3 h-3" /> Local
                    </span>
                  )
                )}
              </div>
              <p className="text-[11px] text-stone-400 font-medium">Fee Management Portal</p>
            </div>
          </div>

          <div className="h-6 w-px bg-stone-200 hidden md:block" />

          {/* Locked Program Badge & Switch Action (course changes happen on the selection screen only) */}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-stone-50 border border-stone-200 shadow-sm">
              <Lock className="w-3.5 h-3.5 text-stone-500 shrink-0" />
              <div className="leading-tight">
                <p className="text-xs font-bold text-stone-900 whitespace-nowrap">{programLabel}</p>
                <p className="text-[10px] text-stone-500 whitespace-nowrap hidden sm:block">{programDescription}</p>
              </div>
            </div>
            <button
              onClick={onSwitchProgram}
              title="Back to the course program selection screen"
              className="px-3 py-2 rounded-xl bg-stone-50 hover:bg-stone-100 border border-stone-200 hover:border-stone-300 text-stone-600 hover:text-rose-800 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-xs"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Switch Program</span>
            </button>
          </div>
        </div>

        {/* Center: Search & Academic Session Filter */}
        <div className="flex items-center gap-3 w-full md:w-auto">
          {/* Search bar */}
          <div className="relative flex-1 md:w-72">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search Reg No, Name, Phone..."
              className="w-full pl-9 pr-8 py-1.5 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 placeholder-stone-400 focus:outline-none focus:border-rose-800/50 transition-all font-medium"
            />
            {searchTerm && (
              <button
                onClick={() => onSearchChange('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 p-0.5 rounded-full transition-colors"
                title="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Academic Session Filter Pill */}
          <div className="relative shrink-0">
            <div className="flex items-center gap-1.5 bg-stone-50 border border-stone-200 text-xs px-3 py-1.5 rounded-xl text-stone-500">
              <Calendar className="w-3.5 h-3.5 text-stone-400" />
              <select
                value={selectedSession}
                onChange={(e) => onSessionChange(e.target.value)}
                className="bg-transparent border-none text-stone-700 text-xs font-semibold focus:outline-none cursor-pointer pr-1"
              >
                <option value="ALL" className="bg-white">All Sessions</option>
                {sessionsToDisplay.map((sess) => (
                  <option key={sess} value={sess} className="bg-white">Session {sess}</option>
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
              className="w-9 h-9 rounded-xl bg-stone-50 border border-stone-200 text-stone-600 hover:text-rose-800 hover:border-stone-300 flex items-center justify-center transition-all cursor-pointer shadow-xs disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin text-rose-800' : ''}`} />
            </button>
          )}

          {/* Notification bell */}
          <button
            title="Notifications"
            className="w-9 h-9 rounded-xl bg-stone-50 border border-stone-200 text-stone-500 hover:text-stone-700 hover:border-stone-300 flex items-center justify-center relative transition-all"
          >
            <Bell className="w-4 h-4" />
            <span className="w-2 h-2 rounded-full bg-rose-800 absolute top-2 right-2 animate-pulse" />
          </button>

          {/* Staff role badge */}
          {userRole === 'clerk' && (
            <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-bold uppercase tracking-wider">
              <Eye className="w-3 h-3" /> View Only
            </div>
          )}

          {/* Logout Button */}
          <button
            onClick={onLogout}
            title="Logout"
            className="p-2 rounded-xl bg-stone-50 hover:bg-stone-100 border border-stone-200 hover:border-stone-300 text-stone-500 hover:text-stone-700 transition-all cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
