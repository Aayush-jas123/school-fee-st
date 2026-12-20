import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Eye, EyeOff, Lock, User, ShieldCheck, Building2, ArrowRight, HelpCircle, GraduationCap, Briefcase } from 'lucide-react';
import campusBg from '../assets/shanti-campus-bg.jpg';
import type { Student } from '../types/feeSystem';
import { INSTITUTION_CONFIG, DEFAULT_CREDENTIALS } from '../config/institutionConfig';
import { PORTAL_THEME } from '../theme/portalTheme';
import { authenticateStudent, getStudentLogins } from '../utils/studentAuth';

interface LoginPageProps {
  onLoginSuccess: (staffName: string, role: 'admin' | 'clerk') => void;
  /** Live student roster: the registration no is the login id and the mobile on record is the first password. */
  students: Student[];
  onStudentLoginSuccess: (student: Student) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLoginSuccess, students, onStudentLoginSuccess }) => {
  const [mode, setMode] = useState<'staff' | 'student'>('staff');
  const [loginId, setLoginId] = useState('admin');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [forgotModalOpen, setForgotModalOpen] = useState(false);

  const { classes } = PORTAL_THEME;

  const isStaffMode = mode === 'staff';

  const switchMode = (next: 'staff' | 'student') => {
    if (next === mode) return;
    setMode(next);
    setErrorMessage('');
    setPassword('');
    // Staff keeps the convenience prefilled id; students must type their own.
    setLoginId(next === 'staff' ? 'admin' : '');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    if (!loginId || !password) {
      setErrorMessage(isStaffMode ? 'Please enter both Login ID and Password' : 'Please enter your Registration No and Password');
      return;
    }
    setIsLoading(true);
    setTimeout(() => {
      if (isStaffMode) {
        const match = DEFAULT_CREDENTIALS.find(
          (c) => c.id === loginId.trim().toLowerCase() && c.password === password
        );
        if (match) {
          onLoginSuccess(match.name, match.role);
        } else {
          setErrorMessage('Invalid Login ID or Password. Please try again.');
        }
        setIsLoading(false);
        return;
      }

      const result = authenticateStudent(loginId, password, students, getStudentLogins());
      if (result.status === 'ok') {
        onStudentLoginSuccess(result.student);
      } else if (result.status === 'unknown_id') {
        setErrorMessage('No student account found for this Registration No. Check the number or contact the accounts office.');
      } else if (result.status === 'not_active') {
        setErrorMessage('Portal access is not yet active for this roll. Please contact the accounts office.');
      } else {
        setErrorMessage('Incorrect password. Your first password is the mobile number registered with the college.');
      }
      setIsLoading(false);
    }, 800);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-6 relative overflow-hidden bg-canvas">
      {/* College Campus Background, desaturated to sit inside the monochrome scheme */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <img
          src={campusBg}
          alt={INSTITUTION_CONFIG.name}
          className="w-full h-full object-cover object-center scale-105 grayscale brightness-[0.32] contrast-[1.05] blur-[2px]"
          loading="eager"
        />
        {/* Flat scrim so the card is the only elevated plane */}
        <div className="absolute inset-0 bg-black/55" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/70" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.4, 0, 0.2, 1] }}
        className="w-full max-w-md relative z-10"
      >
        {/* Main Card */}
        <div className={classes.loginCard}>

          {/* Header & Branding */}
          <div className="text-center mb-8 relative">
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.2, duration: 0.5 }}
              className={`inline-flex items-center justify-center ${classes.iconBadge} mb-4 mx-auto`}
            >
              <Building2 className="w-[22px] h-[22px] text-ink" strokeWidth={2.25} />
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3, duration: 0.4 }}
              className="text-xl font-bold tracking-tight text-ink"
            >
              {INSTITUTION_CONFIG.name}
            </motion.h1>
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.4, duration: 0.4 }}
              className={`text-sm ${classes.subtitle} mt-2 flex items-center justify-center gap-1.5`}
            >
              <ShieldCheck className="w-4 h-4 text-ink-3" /> {isStaffMode ? INSTITUTION_CONFIG.portalName : 'Student Fee Portal'}
            </motion.p>
          </div>

          {/* Access type switch */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.28, duration: 0.4 }}
            className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-surface-2 border border-line mb-6"
          >
            <button
              type="button"
              onClick={() => switchMode('staff')}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                isStaffMode ? 'bg-accent text-accent-fg shadow-[0_4px_16px_rgba(0,0,0,0.45)]' : 'text-ink-3 hover:text-ink-2'
              }`}
            >
              <Briefcase className="w-4 h-4" strokeWidth={2.25} /> Staff Access
            </button>
            <button
              type="button"
              onClick={() => switchMode('student')}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                !isStaffMode ? 'bg-accent text-accent-fg shadow-[0_4px_16px_rgba(0,0,0,0.45)]' : 'text-ink-3 hover:text-ink-2'
              }`}
            >
              <GraduationCap className="w-4 h-4" strokeWidth={2.25} /> Student Access
            </button>
          </motion.div>

          {/* Error Message */}
          <AnimatePresence>
            {errorMessage && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="mb-5 p-4 rounded-2xl bg-danger/10 border border-danger/30 text-danger text-xs text-center font-medium"
              >
                {errorMessage}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-6 relative">
            {/* Login ID Input */}
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.35, duration: 0.4 }}
            >
              <label className={classes.inputLabel}>
                {isStaffMode ? 'Staff Login ID / Email' : 'Student Login ID (Registration No)'}
              </label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-muted group-focus-within:text-ink transition-colors">
                  {isStaffMode ? <User className="w-4 h-4" /> : <GraduationCap className="w-4 h-4" />}
                </div>
                <input
                  type="text"
                  value={loginId}
                  onChange={(e) => setLoginId(e.target.value)}
                  placeholder={isStaffMode ? 'admin' : 'e.g. H26A311948'}
                  autoComplete="username"
                  className={classes.input}
                />
              </div>
            </motion.div>

            {/* Password Input with Show/Hide */}
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4, duration: 0.4 }}
            >
              <label className={classes.inputLabel}>
                Password
              </label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-muted group-focus-within:text-ink transition-colors">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isStaffMode ? 'Enter password' : 'Mobile number on record'}
                  autoComplete="new-password"
                  className={classes.input}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-4 flex items-center text-muted hover:text-ink transition-colors cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </motion.div>

            {/* Remember Me & Forgot Password */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.45, duration: 0.4 }}
              className="flex items-center justify-between text-xs pt-1"
            >
              <label className="flex items-center gap-2 cursor-pointer text-ink-3 hover:text-ink transition-colors">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className={classes.checkbox}
                />
                Remember me on this device
              </label>

              <button
                type="button"
                onClick={() => setForgotModalOpen(true)}
                className={classes.link}
              >
                Forgot Password?
              </button>
            </motion.div>

            {/* Login Button */}
            <motion.button
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5, duration: 0.4 }}
              type="submit"
              disabled={isLoading}
              className={classes.primaryBtn}
            >
              {isLoading ? (
                <div className="w-5 h-5 border-2 border-accent-fg/25 border-t-accent-fg rounded-full animate-spin" />
              ) : (
                <>
                  {isStaffMode ? 'Access Fee Portal' : 'Sign in to Student Portal'}
                  <ArrowRight className="w-4 h-4 text-accent-fg" />
                </>
              )}
            </motion.button>
          </form>
        </div>

        {/* Footer info */}
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.7, duration: 0.4 }}
          className="text-center text-xs text-ink-3 mt-6 font-medium"
        >
          {INSTITUTION_CONFIG.copyright}
        </motion.p>
      </motion.div>

      {/* Forgot Password Modal */}
      <AnimatePresence>
        {forgotModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setForgotModalOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ duration: 0.25 }}
              className="bg-surface border border-line rounded-[22px] max-w-sm w-full p-7 text-ink-2 shadow-[0_24px_60px_rgba(0,0,0,0.65)]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className={`w-12 h-12 rounded-[14px] ${classes.iconBadge} mb-4`}>
                <HelpCircle className="w-[22px] h-[22px] text-ink" strokeWidth={2.25} />
              </div>
              <h3 className="text-base font-bold text-ink mb-2">Password Reset Assistance</h3>
              <p className={`text-sm ${classes.mutedText} leading-relaxed mb-5`}>
                {isStaffMode
                  ? 'For security compliance, staff passwords must be reset by the IT Administrator.'
                  : 'Your first password is the mobile number registered with the college. If you changed it and forgot it, the accounts office can reset it to that number.'}
              </p>
              <div className="bg-surface-2 p-4 rounded-2xl border border-line text-xs space-y-2 mb-6 text-ink-3">
                <p><strong className="text-ink">IT Helpdesk Email:</strong> {INSTITUTION_CONFIG.contact.itEmail}</p>
                <p><strong className="text-ink">Internal Helpline:</strong> {INSTITUTION_CONFIG.contact.helpline}</p>
              </div>
              <button
                onClick={() => setForgotModalOpen(false)}
                className="w-full py-3 bg-accent hover:bg-white text-accent-fg rounded-2xl text-xs font-semibold transition-colors cursor-pointer"
              >
                Back to Login
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
