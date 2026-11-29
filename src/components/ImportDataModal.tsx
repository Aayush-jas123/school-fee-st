import { useState, useRef, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  Upload, FileText, FileSpreadsheet, X, ChevronRight, ChevronLeft,
  CheckCircle2, AlertCircle, Loader2, Users, BookOpen, GraduationCap,
  Calendar, Tag, Trash2, Eye, Lock,
} from 'lucide-react';
import type { Student, CourseType } from '../types/feeSystem';
import { DEFAULT_ACADEMIC_SESSIONS } from '../types/feeSystem';
import { parseAdmissionPDF, parseAdmissionExcel, computeImportSummary } from '../utils/importUtils';
import type { ImportSummary } from '../utils/importUtils';

interface ImportDataModalProps {
  onClose: () => void;
  onImport: (students: Student[]) => void;
  existingStudentIds?: Set<string>;
  /** Program of the active portal: files can only be imported into this course. */
  lockedCourse?: CourseType;
}

type ImportStep = 'upload' | 'configure' | 'preview' | 'importing';

const SESSION_OPTIONS = DEFAULT_ACADEMIC_SESSIONS;

const COURSE_OPTIONS: { value: CourseType; label: string; icon: typeof BookOpen }[] = [
  { value: 'B.Ed', label: 'B.Ed', icon: BookOpen },
  { value: 'JBT', label: 'JBT', icon: GraduationCap },
];

// Mirrors the portal's own naming so "D.El.Ed" spreadsheets land in the JBT program
const detectCourseFromFileName = (fileName: string): CourseType | null => {
  if (/d\.?el\.?ed|jbt/i.test(fileName)) return 'JBT';
  if (/b\.?ed/i.test(fileName)) return 'B.Ed';
  return null;
};

export function ImportDataModal({ onClose, onImport, existingStudentIds, lockedCourse }: ImportDataModalProps) {
  const [step, setStep] = useState<ImportStep>('upload');
  const [file, setFile] = useState<File | null>(null);
  const [fileType, setFileType] = useState<'pdf' | 'excel' | null>(null);
  const [course, setCourse] = useState<CourseType>(lockedCourse ?? 'B.Ed');
  const [session, setSession] = useState<string>('2024-2025');
  const [parsedStudents, setParsedStudents] = useState<Student[]>([]);
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [previewPage, setPreviewPage] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const PREVIEW_PER_PAGE = 15;

  // Detect file type and auto-detect course/session from file name
  const handleFileSelect = useCallback((f: File) => {
    setError(null);
    const ext = f.name.split('.').pop()?.toLowerCase();

    // Auto-detect course from filename (e.g. D.El.Ed, JBT, B.Ed)
    const detectedCourse = detectCourseFromFileName(f.name);
    if (lockedCourse) {
      // Never re-tag records into another program: block a mismatched file instead.
      if (detectedCourse && detectedCourse !== lockedCourse) {
        setError(
          `This file looks like ${detectedCourse} data. Switch to the ${detectedCourse} portal to import it — ${lockedCourse} imports can only create ${lockedCourse} students.`
        );
        return;
      }
      setCourse(lockedCourse);
    } else if (detectedCourse) {
      setCourse(detectedCourse);
    }

    // Auto-detect session from filename (e.g. 24-26 -> 2024-2026, 2024-2026, 2024-25, etc.)
    const sessMatch = f.name.match(/(20\d{2}|\d{2})\s*[-_–]\s*(20\d{2}|\d{2})/);
    if (sessMatch) {
      const y1 = sessMatch[1].length === 2 ? `20${sessMatch[1]}` : sessMatch[1];
      const y2 = sessMatch[2].length === 2 ? `20${sessMatch[2]}` : sessMatch[2];
      const candidateSess = `${y1}-${y2}`;
      if (SESSION_OPTIONS.includes(candidateSess)) {
        setSession(candidateSess);
      }
    }

    if (ext === 'pdf') {
      setFileType('pdf');
      setFile(f);
      setStep('configure');
    } else if (ext === 'xlsx' || ext === 'xls' || ext === 'csv') {
      setFileType('excel');
      setFile(f);
      setStep('configure');
    } else {
      setError('Please select a PDF, Excel (.xlsx/.xls), or CSV file.');
    }
  }, [lockedCourse]);

  // Drag & Drop handlers
  const handleDragOver = (e: React.DragEvent) => { e.preventDefault(); setIsDragging(true); };
  const handleDragLeave = () => setIsDragging(false);
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const f = e.dataTransfer.files[0];
    if (f) handleFileSelect(f);
  };

  // Parse the file
  const handleParse = async () => {
    if (!file) return;
    setStep('importing');
    setError(null);

    try {
      let students: Student[];
      let detectedSession = session;

      if (fileType === 'pdf') {
        const result = await parseAdmissionPDF(file, course, session);
        students = result.students;
        if (result.detectedSession) {
          detectedSession = result.detectedSession;
          setSession(detectedSession);
        }
      } else {
        students = await parseAdmissionExcel(file, course, session);
      }

      if (students.length === 0) {
        setError('No student records found in the file. Please check the file format.');
        setStep('configure');
        return;
      }

      // Mark duplicates
      if (existingStudentIds) {
        for (const s of students) {
          if (existingStudentIds.has(s.registrationNo)) {
            s.notes = (s.notes || '') + ' [DUPLICATE]';
          }
        }
      }

      setParsedStudents(students);
      setSummary(computeImportSummary(students, detectedSession));
      setStep('preview');
    } catch (err) {
      console.error('Import parse error:', err);
      setError(`Failed to parse file: ${err instanceof Error ? err.message : 'Unknown error'}`);
      setStep('configure');
    }
  };

  // Confirm import
  const handleConfirmImport = () => {
    if (parsedStudents.length === 0) return;
    onImport(parsedStudents);
  };

  // Remove a student from preview
  const handleRemoveStudent = (idx: number) => {
    setParsedStudents(prev => {
      const updated = prev.filter((_, i) => i !== idx);
      setSummary(computeImportSummary(updated, session));
      return updated;
    });
  };

  const previewTotalPages = Math.ceil(parsedStudents.length / PREVIEW_PER_PAGE);
  const previewSlice = parsedStudents.slice(
    previewPage * PREVIEW_PER_PAGE,
    (previewPage + 1) * PREVIEW_PER_PAGE,
  );

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="bg-white border border-stone-200 rounded-3xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-stone-100 text-stone-700 flex items-center justify-center border border-stone-200">
              <Upload className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-stone-900">Import Student Data</h2>
              <p className="text-xs text-stone-500">Import admission records from PDF or Excel files</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl hover:bg-stone-200 text-stone-500 hover:text-stone-900 transition-colors cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step Indicator */}
        <div className="px-6 py-3 border-b border-stone-200 flex items-center gap-2">
          {(['upload', 'configure', 'preview'] as const).map((s, i) => (
            <div key={s} className="flex items-center gap-2">
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                step === s || (i === 0 && step === 'importing') || (i === 1 && step === 'preview')
                  ? 'bg-rose-800 text-stone-50'
                  : ['upload', 'configure', 'preview'].indexOf(step) > i
                    ? 'bg-stone-100 text-stone-700 border border-stone-300'
                    : 'bg-white text-stone-600 border border-stone-200'
              }`}>
                {['upload', 'configure', 'preview'].indexOf(step) > i || (i <= 1 && step === 'preview') ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  i + 1
                )}
              </div>
              <span className={`text-xs font-medium capitalize ${step === s ? 'text-stone-900' : 'text-stone-600'}`}>
                {s === 'upload' ? 'Upload' : s === 'configure' ? 'Configure' : 'Preview & Import'}
              </span>
              {i < 2 && <ChevronRight className="w-3.5 h-3.5 text-stone-600" />}
            </div>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {/* STEP 1: UPLOAD */}
          {step === 'upload' && (
            <div className="space-y-4">
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer transition-all duration-200 ${
                  isDragging
                    ? 'border-stone-400 bg-stone-50'
                    : 'border-stone-300 hover:border-stone-300 bg-white hover:bg-stone-50'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.xlsx,.xls,.csv"
                  className="hidden"
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFileSelect(f); }}
                />
                <Upload className={`w-12 h-12 mx-auto mb-4 ${isDragging ? 'text-stone-700' : 'text-stone-600'}`} />
                <h3 className="text-lg font-bold text-stone-900 mb-1">
                  {isDragging ? 'Drop your file here' : 'Drag & drop or click to browse'}
                </h3>
                <p className="text-sm text-stone-500 mb-4">
                  Supports PDF admission reports, Excel (.xlsx/.xls), and CSV files
                </p>
                <div className="flex items-center justify-center gap-4">
                  <div className="flex items-center gap-1.5 text-xs text-stone-500 bg-stone-100 px-3 py-1.5 rounded-lg">
                    <FileText className="w-3.5 h-3.5 text-stone-700" /> PDF
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-stone-500 bg-stone-100 px-3 py-1.5 rounded-lg">
                    <FileSpreadsheet className="w-3.5 h-3.5 text-stone-700" /> Excel
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-stone-500 bg-stone-100 px-3 py-1.5 rounded-lg">
                    <FileSpreadsheet className="w-3.5 h-3.5 text-stone-700" /> CSV
                  </div>
                </div>
              </div>

              {error && (
                <div className="flex items-center gap-2 text-stone-600 bg-stone-100 border border-stone-200 rounded-xl px-4 py-3 text-sm">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {error}
                </div>
              )}
            </div>
          )}

          {/* STEP 2: CONFIGURE */}
          {step === 'configure' && (
            <div className="space-y-5">
              {/* File Info */}
              <div className="flex items-center gap-3 bg-stone-50 border border-stone-200 rounded-2xl p-4">
                {fileType === 'pdf' ? (
                  <FileText className="w-8 h-8 text-stone-700" />
                ) : (
                  <FileSpreadsheet className="w-8 h-8 text-stone-700" />
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-stone-900 truncate">{file?.name}</p>
                  <p className="text-xs text-stone-500">
                    {fileType === 'pdf' ? 'PDF Document' : 'Excel Spreadsheet'} •{' '}
                    {file ? `${(file.size / 1024).toFixed(1)} KB` : ''}
                  </p>
                </div>
                <button
                  onClick={() => { setStep('upload'); setFile(null); setFileType(null); setError(null); }}
                  className="text-xs text-stone-500 hover:text-stone-900 px-3 py-1.5 rounded-lg hover:bg-stone-200 transition-colors cursor-pointer"
                >
                  Change
                </button>
              </div>

              {/* Course Selection — pinned to the active program portal */}
              <div>
                <label className="text-xs font-bold text-stone-500 uppercase tracking-wider mb-2 block">
                  {lockedCourse ? `Program / Course (${lockedCourse} Portal)` : 'Program / Course'}
                </label>
                <div className={`grid gap-3 ${lockedCourse ? 'grid-cols-1' : 'grid-cols-2'}`}>
                  {(lockedCourse
                    ? COURSE_OPTIONS.filter((opt) => opt.value === lockedCourse)
                    : COURSE_OPTIONS
                  ).map(opt => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => { if (!lockedCourse) setCourse(opt.value); }}
                      disabled={!!lockedCourse}
                      className={`flex items-center gap-3 p-4 rounded-2xl border transition-all ${
                        lockedCourse ? 'cursor-not-allowed opacity-90' : 'cursor-pointer'
                      } ${
                        course === opt.value
                          ? 'border-stone-400 bg-stone-100 text-stone-900'
                          : 'border-stone-200 bg-stone-50 text-stone-500 hover:border-stone-300'
                      }`}
                    >
                      <opt.icon className={`w-5 h-5 ${course === opt.value ? 'text-stone-700' : 'text-stone-600'}`} />
                      <span className="font-semibold text-sm">{opt.label}</span>
                      {lockedCourse && course === opt.value && (
                        <span className="ml-auto inline-flex items-center gap-1 text-[10px] font-bold text-stone-600 uppercase tracking-wider">
                          <Lock className="w-3 h-3" /> Locked to this portal
                        </span>
                      )}
                    </button>
                  ))}
                </div>
                {lockedCourse && (
                  <p className="text-[11px] text-stone-500 mt-2">
                    Records from a {lockedCourse} file are tagged {lockedCourse}. Importing another program's file requires switching portals.
                  </p>
                )}
              </div>

              {/* Session Selection */}
              <div>
                <label className="text-xs font-bold text-stone-500 uppercase tracking-wider mb-2 block">Academic Session / Year</label>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                  {SESSION_OPTIONS.map(s => (
                    <button
                      key={s}
                      onClick={() => setSession(s)}
                      className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                        session === s
                          ? 'border-stone-400 bg-stone-100 text-stone-700'
                          : 'border-stone-200 bg-stone-50 text-stone-500 hover:border-stone-300'
                      }`}
                    >
                      <Calendar className="w-3 h-3" />
                      {s}
                    </button>
                  ))}
                </div>
                {fileType === 'pdf' && (
                  <p className="text-[11px] text-stone-600 mt-2 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> Session will be auto-detected from PDF header
                  </p>
                )}
              </div>

              {/* Import Mode */}
              <div>
                <label className="text-xs font-bold text-stone-500 uppercase tracking-wider mb-2 block">Import Mode</label>
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl border border-stone-200 bg-stone-50">
                    <p className="text-xs font-semibold text-stone-700">Append (Recommended)</p>
                    <p className="text-[11px] text-stone-500 mt-0.5">Add to existing student records</p>
                  </div>
                  <div className="p-3 rounded-xl border border-stone-200 bg-stone-50 opacity-50">
                    <p className="text-xs font-semibold text-stone-500">Replace All</p>
                    <p className="text-[11px] text-stone-600 mt-0.5">Coming soon</p>
                  </div>
                </div>
              </div>

              {error && (
                <div className="flex items-center gap-2 text-stone-600 bg-stone-100 border border-stone-200 rounded-xl px-4 py-3 text-sm">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {error}
                </div>
              )}
            </div>
          )}

          {/* STEP 3: PREVIEW */}
          {step === 'preview' && summary && (
            <div className="space-y-4">
              {/* Summary Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-stone-50 border border-stone-200 rounded-2xl p-3">
                  <div className="flex items-center gap-2 mb-1">
                    <Users className="w-4 h-4 text-stone-700" />
                    <span className="text-[11px] text-stone-500 font-medium">Total Records</span>
                  </div>
                  <p className="text-2xl font-bold text-stone-900">{summary.totalRecords}</p>
                </div>
                <div className="bg-stone-50 border border-stone-200 rounded-2xl p-3">
                  <div className="flex items-center gap-2 mb-1">
                    <Calendar className="w-4 h-4 text-stone-700" />
                    <span className="text-[11px] text-stone-500 font-medium">Session</span>
                  </div>
                  <p className="text-lg font-bold text-stone-900">{summary.session}</p>
                </div>
                <div className="bg-stone-50 border border-stone-200 rounded-2xl p-3">
                  <div className="flex items-center gap-2 mb-1">
                    <BookOpen className="w-4 h-4 text-stone-700" />
                    <span className="text-[11px] text-stone-500 font-medium">Streams</span>
                  </div>
                  <p className="text-sm font-bold text-stone-900">
                    {Object.entries(summary.byStream).map(([k, v]) => `${k}: ${v}`).join(', ')}
                  </p>
                </div>
                <div className="bg-stone-50 border border-stone-200 rounded-2xl p-3">
                  <div className="flex items-center gap-2 mb-1">
                    <Tag className="w-4 h-4 text-stone-700" />
                    <span className="text-[11px] text-stone-500 font-medium">Categories</span>
                  </div>
                  <p className="text-sm font-bold text-stone-900">
                    {Object.entries(summary.byCategory).map(([k, v]) => `${k}: ${v}`).join(', ')}
                  </p>
                </div>
              </div>

              {/* Preview Table */}
              <div className="bg-stone-50 border border-stone-200 rounded-2xl overflow-hidden">
                <div className="px-4 py-3 border-b border-stone-200 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Eye className="w-4 h-4 text-stone-700" />
                    <span className="text-xs font-bold text-stone-700">Data Preview</span>
                    <span className="text-[11px] text-stone-600">
                      Showing {previewPage * PREVIEW_PER_PAGE + 1}–{Math.min((previewPage + 1) * PREVIEW_PER_PAGE, parsedStudents.length)} of {parsedStudents.length}
                    </span>
                  </div>
                  {previewTotalPages > 1 && (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => setPreviewPage(p => Math.max(0, p - 1))}
                        disabled={previewPage === 0}
                        className="p-1.5 rounded-lg hover:bg-stone-200 text-stone-500 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <span className="text-[11px] text-stone-500 px-2">
                        Page {previewPage + 1} / {previewTotalPages}
                      </span>
                      <button
                        onClick={() => setPreviewPage(p => Math.min(previewTotalPages - 1, p + 1))}
                        disabled={previewPage >= previewTotalPages - 1}
                        className="p-1.5 rounded-lg hover:bg-stone-200 text-stone-500 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-stone-100">
                        <th className="px-3 py-2.5 text-left text-[10px] font-bold text-stone-500 uppercase tracking-wider">#</th>
                        <th className="px-3 py-2.5 text-left text-[10px] font-bold text-stone-500 uppercase tracking-wider">Reg. No</th>
                        <th className="px-3 py-2.5 text-left text-[10px] font-bold text-stone-500 uppercase tracking-wider">Roll No</th>
                        <th className="px-3 py-2.5 text-left text-[10px] font-bold text-stone-500 uppercase tracking-wider">Student Name</th>
                        <th className="px-3 py-2.5 text-left text-[10px] font-bold text-stone-500 uppercase tracking-wider">Father's Name</th>
                        <th className="px-3 py-2.5 text-left text-[10px] font-bold text-stone-500 uppercase tracking-wider">Stream</th>
                        <th className="px-3 py-2.5 text-left text-[10px] font-bold text-stone-500 uppercase tracking-wider">Seat Type</th>
                        <th className="px-3 py-2.5 text-left text-[10px] font-bold text-stone-500 uppercase tracking-wider">Category</th>
                        <th className="px-3 py-2.5 text-right text-[10px] font-bold text-stone-500 uppercase tracking-wider">Fee</th>
                        <th className="px-3 py-2.5 text-center text-[10px] font-bold text-stone-500 uppercase tracking-wider">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {previewSlice.map((student, idx) => {
                        const globalIdx = previewPage * PREVIEW_PER_PAGE + idx;
                        const isDuplicate = student.notes?.includes('[DUPLICATE]');
                        return (
                          <tr
                            key={student.id}
                            className={`border-t border-stone-200 ${isDuplicate ? 'bg-stone-50' : 'hover:bg-stone-50'}`}
                          >
                            <td className="px-3 py-2 text-stone-600 font-mono">{globalIdx + 1}</td>
                            <td className="px-3 py-2 text-stone-700 font-mono font-semibold">{student.registrationNo}</td>
                            <td className="px-3 py-2 text-stone-700 font-mono">{student.rollNo || '—'}</td>
                            <td className="px-3 py-2 text-stone-900 font-semibold">{student.name}</td>
                            <td className="px-3 py-2 text-stone-500">{student.fatherName || '—'}</td>
                            <td className="px-3 py-2">
                              <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                                student.stream === 'Non-Medical' ? 'bg-stone-100 text-stone-700' :
                                student.stream === 'Medical' ? 'bg-stone-100 text-stone-700' :
                                student.stream === 'Commerce' ? 'bg-stone-100 text-stone-700' :
                                student.stream === 'D.El.Ed' ? 'bg-stone-100 text-stone-800' :
                                'bg-stone-50 text-stone-500'
                              }`}>
                                {student.stream || 'Arts'}
                              </span>
                            </td>
                            <td className="px-3 py-2">
                              {student.seatType ? (
                                <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-stone-100 text-stone-700">
                                  {student.seatType}
                                </span>
                              ) : (
                                <span className="text-[10px] text-stone-400 italic">—</span>
                              )}
                            </td>
                            <td className="px-3 py-2">
                              <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                                student.category === 'SC' ? 'bg-stone-100 text-stone-700' :
                                student.category === 'ST' ? 'bg-stone-100 text-stone-700' :
                                student.category === 'OBC' ? 'bg-stone-100 text-stone-700' :
                                'bg-stone-50 text-stone-500'
                              }`}>
                                {student.category}
                              </span>
                            </td>
                            <td className="px-3 py-2 text-right text-stone-700 font-mono font-semibold">
                              {student.totalFees > 0 ? `₹${student.totalFees.toLocaleString('en-IN')}` : <span className="text-stone-400 italic font-normal text-[10px]">₹0 (Set Later)</span>}
                            </td>
                            <td className="px-3 py-2 text-center">
                              <button
                                onClick={() => handleRemoveStudent(globalIdx)}
                                className="p-1 rounded-lg hover:bg-stone-200 text-stone-600 hover:text-stone-900 transition-colors cursor-pointer"
                                title="Remove this record"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Informative Note for missing columns */}
              <div className="flex items-start gap-2.5 text-stone-700 bg-stone-100/80 border border-stone-200 rounded-2xl p-3.5 text-xs">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-stone-600" />
                <div className="space-y-0.5">
                  <p className="font-bold text-stone-800">Note on Blank / Missing Fields</p>
                  <p className="text-stone-600 leading-relaxed">
                    Unspecified data (such as WhatsApp numbers, seat types, or fee amounts) will remain blank. After creating the directory, you can easily complete or update each student's details manually using the <strong>Edit Student</strong> feature in the Student Directory.
                  </p>
                </div>
              </div>

              {parsedStudents.some(s => s.notes?.includes('[DUPLICATE]')) && (
                <div className="flex items-start gap-2 text-stone-700 bg-stone-100 border border-stone-200 rounded-xl px-4 py-3 text-xs">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">Duplicate records detected</p>
                    <p className="text-stone-700/70 mt-0.5">
                      Some students already exist in the database (highlighted in yellow). They will be imported with new IDs.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* IMPORTING STATE */}
          {step === 'importing' && (
            <div className="flex flex-col items-center justify-center py-16 space-y-4">
              <Loader2 className="w-10 h-10 text-stone-700 animate-spin" />
              <p className="text-sm text-stone-500 font-medium">Parsing file and extracting student records...</p>
              <p className="text-xs text-stone-600">This may take a moment for large files</p>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        {step !== 'importing' && (
          <div className="px-6 py-4 border-t border-stone-200 flex items-center justify-between">
            <button
              onClick={() => {
                if (step === 'configure') setStep('upload');
                else if (step === 'preview') setStep('configure');
                else onClose();
              }}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold text-stone-500 hover:text-stone-900 hover:bg-stone-200 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              {step === 'upload' ? 'Cancel' : 'Back'}
            </button>

            <div className="flex items-center gap-3">
              {step === 'configure' && (
                <button
                  onClick={handleParse}
                  disabled={!file}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-800 hover:bg-rose-700 text-stone-50 text-xs font-bold shadow-lg shadow-rose-800/10 cursor-pointer transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <FileText className="w-4 h-4" />
                  Parse & Preview
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}

              {step === 'preview' && (
                <button
                  onClick={handleConfirmImport}
                  disabled={parsedStudents.length === 0}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-800 hover:bg-rose-700 text-stone-50 text-xs font-bold shadow-lg shadow-rose-800/10 cursor-pointer transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Import {parsedStudents.length} Student{parsedStudents.length !== 1 ? 's' : ''}
                </button>
              )}
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}
