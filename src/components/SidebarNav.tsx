import React from 'react';
import { motion } from 'framer-motion';
import type { LucideIcon } from 'lucide-react';
import type { CourseScope } from '../types/feeSystem';
import {
  LayoutDashboard,
  Grid,
  Users,
  HelpCircle,
  ChevronRight,
  ShieldAlert,
  FileSpreadsheet,
  Database,
  PanelLeftClose,
  PanelLeftOpen,
  Lock,
  LogIn,
} from 'lucide-react';

interface SidebarNavProps {
  currentTab: string;
  onTabChange: (tab: string) => void;
  onOpenCourseSelect: () => void;
  selectedCourse: CourseScope;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

export const SidebarNav: React.FC<SidebarNavProps> = ({
  currentTab,
  onTabChange,
  onOpenCourseSelect,
  selectedCourse,
  collapsed = false,
  onToggleCollapse,
}) => {
  const navItems = [
    { id: 'dashboard', label: 'Main Dashboard', icon: LayoutDashboard },
    { id: 'students', label: 'Student Directory', icon: Users },
    { id: 'daily_report', label: 'Daily Collection Report', icon: FileSpreadsheet },
    { id: 'audit', label: 'Audit & Transaction Log', icon: ShieldAlert },
    { id: 'backup', label: 'Backup & Restore', icon: Database },
  ];

  // Pages that only ever read records, kept apart from the administration actions
  const viewOnlyItems = [
    { id: 'student_access', label: 'Student Portal Access', icon: LogIn },
  ];

  // One renderer so the expanded sidebar and the collapsed icon rail stay identical
  const renderNavButton = (item: { id: string; label: string; icon: LucideIcon }) => {
    const Icon = item.icon;
    const isActive = currentTab === item.id;
    return (
      <motion.button
        key={item.id}
        initial={false}
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.97 }}
        onClick={() => onTabChange(item.id)}
        title={collapsed ? item.label : undefined}
        className={`w-full flex items-center ${collapsed ? 'justify-center p-2.5 rounded-2xl' : 'gap-3 px-3.5 py-3 rounded-2xl'} text-xs font-semibold transition-all duration-200 cursor-pointer relative ${
          isActive
            ? 'bg-accent text-accent-fg hover:bg-white shadow-[0_6px_18px_rgba(0,0,0,0.45)] font-bold'
            : 'text-ink-3 hover:text-ink-2 hover:bg-surface-2'
        }`}
      >
        <Icon className={`w-4 h-4 ${isActive ? 'text-accent-fg' : 'text-muted'} transition-transform duration-200 group-hover:scale-110`} strokeWidth={2.25} />
        {!collapsed && <span>{item.label}</span>}
      </motion.button>
    );
  };

  return (
    <motion.aside
      animate={{ width: collapsed ? 72 : 256 }}
      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
      className="bg-surface border-r border-line shrink-0 hidden md:flex flex-col justify-between sticky top-[78px] h-[calc(100vh-78px)] overflow-hidden"
    >
      <div className={`flex flex-col gap-6 ${collapsed ? 'px-2 py-4' : 'p-4'}`}>
        {/* Collapse Toggle */}
        {onToggleCollapse && (
          <motion.button
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            onClick={onToggleCollapse}
            className={`self-end p-2 rounded-xl bg-surface-2 hover:bg-surface-3 text-ink-3 hover:text-ink-2 transition-colors cursor-pointer ${collapsed ? 'mb-1' : ''}`}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </motion.button>
        )}

        {/* Course Switcher Card */}
        <motion.div
          whileHover={{ scale: collapsed ? 1.05 : 1.01 }}
          whileTap={{ scale: 0.98 }}
          onClick={onOpenCourseSelect}
          className={`${collapsed ? 'p-2 mx-auto' : 'p-3.5'} rounded-2xl bg-surface-2 border border-line hover:border-line-strong cursor-pointer group transition-all duration-300 shadow-[0_4px_14px_rgba(0,0,0,0.4)]`}
          title={collapsed ? (selectedCourse === 'ALL' ? 'All Programs' : `${selectedCourse} Program`) : undefined}
        >
          <div className={`flex ${collapsed ? 'justify-center' : 'items-center justify-between'}`}>
            <div className={`flex ${collapsed ? '' : 'items-center gap-2.5'}`}>
              <div className="w-9 h-9 rounded-[13px] bg-accent text-accent-fg flex items-center justify-center font-bold text-xs transition-all group-hover:scale-110 duration-300">
                <Grid className="w-[17px] h-[17px]" strokeWidth={2.25} />
              </div>
              {!collapsed && (
                <div>
                  <p className="text-[10px] text-muted font-medium uppercase tracking-wider">Active Course</p>
                  <p className="text-xs font-bold text-ink group-hover:text-ink-2 transition-colors">
                    {selectedCourse === 'ALL' ? 'All Programs' : `${selectedCourse} Program`}
                  </p>
                </div>
              )}
            </div>
            {!collapsed && (
              <ChevronRight className="w-4 h-4 text-muted group-hover:text-ink-2 group-hover:translate-x-0.5 transition-all duration-300" />
            )}
          </div>
        </motion.div>

        {/* Navigation Section */}
        <div>
          {!collapsed && (
            <p className="px-3 text-[10px] font-bold text-muted uppercase tracking-wider mb-2">
              Administration Menu
            </p>
          )}
          <nav className={`${collapsed ? 'flex flex-col items-center gap-1.5' : 'space-y-1.5'}`}>
            {navItems.map(renderNavButton)}
          </nav>
        </div>

        {/* View-Only Sections */}
        <div>
          {!collapsed && (
            <p className="px-3 text-[10px] font-bold text-muted uppercase tracking-wider mb-2">
              View-Only Sections
            </p>
          )}
          <nav className={`${collapsed ? 'flex flex-col items-center gap-1.5' : 'space-y-1.5'}`}>
            {viewOnlyItems.map(renderNavButton)}
          </nav>
        </div>

        {/* Program Portals — a course portal lists only its own program, the overview lists both */}
        {!collapsed && (
          <div>
            <p className="px-3 text-[10px] font-bold text-muted uppercase tracking-wider mb-2">
              {selectedCourse === 'ALL' ? 'Program Portals (Read-Only)' : 'This Program Portal'}
            </p>
            <div className="space-y-1.5">
              {(selectedCourse === 'ALL' ? ['JBT', 'B.Ed'] : [selectedCourse]).map((c) => (
                <motion.button
                  key={c}
                  whileHover={{ x: 2 }}
                  onClick={onOpenCourseSelect}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-xs font-medium text-ink-3 hover:text-ink-2 hover:bg-surface-2 transition-all duration-200 cursor-pointer"
                >
                  <span>{c} Course Portal</span>
                  {selectedCourse === 'ALL' ? (
                    <span className="w-2 h-2 rounded-full bg-surface-3" />
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-ink uppercase tracking-wider">
                      <Lock className="w-3 h-3" /> Active
                    </span>
                  )}
                </motion.button>
              ))}
            </div>
            {selectedCourse !== 'ALL' && (
              <p className="px-3 text-[10px] text-muted mt-1.5 leading-relaxed">
                This portal only loads {selectedCourse} records. Use “Switch Program” in the header to enter another program.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Footer Info Box */}
      <div className={`${collapsed ? 'px-2 pb-3' : 'p-4 pt-0'}`}>
        {!collapsed && (
          <>
            <div className="pt-5 border-t border-line space-y-2.5">
              <div className="p-3.5 rounded-2xl bg-surface-2 border border-line text-[11px] text-ink-3 space-y-1.5">
                <div className="flex items-center gap-1.5 font-semibold text-ink-2">
                  <ShieldAlert className="w-3.5 h-3.5 text-ink-3" />
                  Audit Logging Active
                </div>
                <p className="text-[10px] text-muted leading-tight">
                  All staff changes are logged in compliance with college accounts guidelines.
                </p>
              </div>

              <motion.button
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => alert('Shanti College Fee Portal v2.4')}
                className="w-full flex items-center gap-2 px-3.5 py-2.5 rounded-2xl text-xs font-medium text-ink-3 hover:text-ink-2 hover:bg-surface-2 transition-all duration-200 cursor-pointer"
              >
                <HelpCircle className="w-4 h-4 text-muted" strokeWidth={2.25} />
                <span>System Version & Help</span>
              </motion.button>
            </div>
          </>
        )}
        {collapsed && (
          <motion.button
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            onClick={() => alert('Shanti College Fee Portal v2.4')}
            className="w-full flex items-center justify-center p-2 rounded-xl text-muted hover:text-ink-2 hover:bg-surface-2 transition-colors cursor-pointer"
            title="System Version & Help"
          >
            <HelpCircle className="w-4 h-4" />
          </motion.button>
        )}
      </div>
    </motion.aside>
  );
};
