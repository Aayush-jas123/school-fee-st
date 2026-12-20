import React, { useState, useMemo } from 'react';
import type { Student, CourseScope, FeeStatusType, SeatType } from '../types/feeSystem';
import { getSeatTypesForCourse, buildPeriodFeeSlots } from '../types/feeSystem';
import { getScopeLabel } from '../utils/courseScope';
import {
  Search,
  Filter,
  ArrowUpDown,
  Eye,
  Edit2,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Phone,
  ChevronLeft,
  ChevronRight,
  Download,
  MessageSquare,
  Check,
  X,
  Receipt,
} from 'lucide-react';

interface StudentTableProps {
  students: Student[];
  onViewStudent: (student: Student) => void;
  onEditStudent: (student: Student) => void;
  onRecordPayment?: (student: Student) => void;
  onSendReminder?: (student: Student) => void;
  onGenerateReceipt?: (student: Student) => void;
  /** Program portal scope: a concrete course removes the course filter entirely. */
  courseScope: CourseScope;
  selectedStatusFilter: FeeStatusType | 'ALL';
  onStatusFilterChange: (status: FeeStatusType | 'ALL') => void;
  searchTerm: string;
  onSearchChange: (term: string) => void;
  isReadOnly?: boolean;
}

type SortField = 'registrationNo' | 'name' | 'rollNo' | 'totalFees' | 'paidTillNow' | 'remainingFees' | 'feeStatus' | 'nextDueDate';
type SortOrder = 'asc' | 'desc';

export const StudentTable: React.FC<StudentTableProps> = ({
  students,
  onViewStudent,
  onEditStudent,
  onRecordPayment,
  onSendReminder,
  onGenerateReceipt,
  courseScope,
  selectedStatusFilter,
  onStatusFilterChange,
  searchTerm,
  onSearchChange,
  isReadOnly = false,
}) => {
  const [sortField, setSortField] = useState<SortField>('registrationNo');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedSeatFilter, setSelectedSeatFilter] = useState<SeatType | 'ALL'>('ALL');
  // Only the combined overview may narrow the directory by program; a course portal is fixed.
  const [overviewCourseFilter, setOverviewCourseFilter] = useState<CourseScope>('ALL');
  const itemsPerPage = 10;

  const selectedCourseFilter: CourseScope = courseScope === 'ALL' ? overviewCourseFilter : courseScope;

  // Inline Roll Number Edit State
  const [editingRollId, setEditingRollId] = useState<string | null>(null);
  const [tempRollVal, setTempRollVal] = useState<string>('');

  // Inline Total Fee Edit State
  const [editingFeeId, setEditingFeeId] = useState<string | null>(null);
  const [tempFeeVal, setTempFeeVal] = useState<number>(0);

  // Inline Paid Amount Edit State
  const [editingPaidId, setEditingPaidId] = useState<string | null>(null);
  const [tempPaidVal, setTempPaidVal] = useState<number>(0);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  const handleSaveRollNumber = (student: Student) => {
    onEditStudent({ ...student, rollNo: tempRollVal });
    setEditingRollId(null);
  };

  const handleSaveTotalFee = (student: Student) => {
    const total = Number(tempFeeVal);
    const paid = student.paidTillNow;
    const remaining = Math.max(0, total - paid);
    const updatedSemesterFees = buildPeriodFeeSlots(student.course, total, paid);

    onEditStudent({
      ...student,
      totalFees: total,
      remainingFees: remaining,
      feeStatus: total > 0 && paid >= total ? 'Paid' : paid > 0 ? 'Partly Paid' : 'Unpaid',
      semesterFees: updatedSemesterFees,
    });
    setEditingFeeId(null);
  };

  const handleSavePaidAmount = (student: Student) => {
    const newPaid = Number(tempPaidVal);
    const total = student.totalFees;
    const remaining = Math.max(0, total - newPaid);
    const updatedSemesterFees = buildPeriodFeeSlots(student.course, total, newPaid);

    let newStatus: FeeStatusType = 'Unpaid';
    if (total > 0 && newPaid >= total) newStatus = 'Paid';
    else if (newPaid > 0) newStatus = 'Partly Paid';

    onEditStudent({
      ...student,
      paidTillNow: newPaid,
      remainingFees: remaining,
      feeStatus: newStatus,
      semesterFees: updatedSemesterFees,
    });
    setEditingPaidId(null);
  };

  // Filter students based on search, course, status, and seat type
  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      // Course Filter (portal scope wins; overview may narrow it further)
      if (selectedCourseFilter !== 'ALL' && s.course !== selectedCourseFilter) {
        return false;
      }
      // Seat Type Filter
      if (selectedSeatFilter !== 'ALL' && s.seatType !== selectedSeatFilter) {
        return false;
      }
      // Status Filter
      if (selectedStatusFilter !== 'ALL') {
        if (selectedStatusFilter === 'Unpaid' && (s.feeStatus === 'Unpaid' || s.feeStatus === 'Overdue')) {
          // match both unpaid & overdue
        } else if (s.feeStatus !== selectedStatusFilter) {
          return false;
        }
      }
      // Search term match
      if (searchTerm && searchTerm.trim() !== '') {
        const query = searchTerm.trim().toLowerCase();
        const matchesName = (s.name || '').toLowerCase().includes(query);
        const matchesReg = (s.registrationNo || '').toLowerCase().includes(query);
        const matchesRoll = (s.rollNo || '').toLowerCase().includes(query);
        const matchesPhone = (s.phone || '').toLowerCase().includes(query);
        const matchesFather = (s.fatherName || '').toLowerCase().includes(query);
        const matchesStream = (s.stream || '').toLowerCase().includes(query);
        const matchesCategory = (s.category || '').toLowerCase().includes(query);
        const matchesSem = (s.currentSemester || '').toLowerCase().includes(query);
        return matchesName || matchesReg || matchesRoll || matchesPhone || matchesFather || matchesStream || matchesCategory || matchesSem;
      }

      return true;
    });
  }, [students, selectedCourseFilter, selectedStatusFilter, selectedSeatFilter, searchTerm]);

  // Sort students
  const sortedStudents = useMemo(() => {
    return [...filteredStudents].sort((a, b) => {
      let aValue: any = a[sortField];
      let bValue: any = b[sortField];

      if (typeof aValue === 'string') {
        aValue = aValue.toLowerCase();
        bValue = bValue.toLowerCase();
      }

      if (aValue < bValue) return sortOrder === 'asc' ? -1 : 1;
      if (aValue > bValue) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });
  }, [filteredStudents, sortField, sortOrder]);

  // Pagination logic
  const totalPages = Math.ceil(sortedStudents.length / itemsPerPage) || 1;
  const paginatedStudents = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return sortedStudents.slice(start, start + itemsPerPage);
  }, [sortedStudents, currentPage]);

  const formatINR = (val: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(val);
  };

  const getStatusBadge = (status: FeeStatusType) => {
    switch (status) {
      case 'Paid':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-ok/10 text-ok border border-ok/25">
            <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={2.25} />
            Paid
          </span>
        );
      case 'Partly Paid':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-warn/10 text-warn border border-warn/25">
            <AlertTriangle className="w-3.5 h-3.5" strokeWidth={2.25} />
            Partly Paid
          </span>
        );
      case 'Unpaid':
      case 'Overdue':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-danger/10 text-danger border border-danger/25">
            <XCircle className="w-3.5 h-3.5" strokeWidth={2.25} />
            {status}
          </span>
        );
      default:
        return null;
    }
  };

  const exportCSV = () => {
    const headers = ['Registration No', 'Student Name', 'Father Name', 'Phone', 'WhatsApp', 'Course', 'Seat Type', 'Stream', 'Current Sem', 'Roll No', 'Session', 'Total Fees', 'Paid', 'Remaining', 'Status', 'Next Due Date'];
    const rows = sortedStudents.map((s) => [
      s.registrationNo,
      s.name,
      s.fatherName,
      s.phone,
      s.whatsappNo || s.phone,
      s.course,
      s.seatType || 'Normal',
      s.stream || 'Arts',
      s.currentSemester || (s.course === 'JBT' ? 'Session 1' : 'Sem 1'),
      s.rollNo,
      s.session,
      s.totalFees,
      s.paidTillNow,
      s.remainingFees,
      s.feeStatus,
      s.nextDueDate,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `college_student_fees_${selectedCourseFilter}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="bg-surface border border-line rounded-[22px] shadow-[0_14px_40px_rgba(0,0,0,0.45)] overflow-hidden backdrop-blur-sm">
      {/* Table Top Controls & Filters */}
      <div className="p-5 md:p-7 border-b border-line space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-bold text-ink flex items-center gap-2">
              Student Fee Management Directory
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-surface-2 text-ink-2 border border-line uppercase tracking-wider">
                {getScopeLabel(courseScope)}
              </span>
            </h3>
            <p className="text-xs text-ink-3 mt-0.5">
              Showing {sortedStudents.length} of {students.length} {courseScope === 'ALL' ? 'student records across all programs' : `${courseScope} student records`}
            </p>
          </div>

          {/* Search Bar & Export Actions */}
          <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
            {/* Direct Table Search Bar */}
            <div className="relative flex-1 md:w-64 min-w-[200px]">
              <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={2.25} />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search Name, Reg No, Roll No, Sem..."
                className="w-full pl-10 pr-9 py-2.5 bg-surface-2 border border-line rounded-2xl text-xs text-ink placeholder-muted focus:outline-none focus:border-line-strong focus:ring-2 focus:ring-white/[0.07] transition-all font-medium"
              />
              {searchTerm && (
                <button
                  onClick={() => onSearchChange('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink-2 p-0.5 rounded-full"
                  title="Clear search"
                >
                  <X className="w-3.5 h-3.5" strokeWidth={2.25} />
                </button>
              )}
            </div>

            <button
              onClick={exportCSV}
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-surface-2 hover:bg-surface-3 border border-line hover:border-line-strong text-xs font-semibold text-ink-2 hover:text-ink transition-all"
            >
              <Download className="w-4 h-4 text-ink-2" />
              Export CSV
            </button>
          </div>
        </div>

        {/* Filter Pills Bar */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-line">
          <div className="flex items-center gap-1.5 text-xs text-ink-3 font-semibold mr-1">
            <Filter className="w-3.5 h-3.5 text-ink-2" /> Filter By:
          </div>

          {/* Course Filter — offered only in the combined overview */}
          {courseScope === 'ALL' ? (
            <div className="flex items-center gap-1 bg-surface-2 p-1 rounded-2xl border border-line text-xs">
              <span className="text-ink-3 px-2 font-medium">Course:</span>
              {(['ALL', 'JBT', 'B.Ed'] as const).map((c) => (
                <button
                  key={c}
                  onClick={() => setOverviewCourseFilter(c)}
                  className={`px-3 py-1.5 rounded-xl font-semibold transition-all cursor-pointer ${
                    selectedCourseFilter === c
                      ? 'bg-accent text-accent-fg shadow-[0_4px_14px_rgba(0,0,0,0.45)]'
                      : 'text-ink-3 hover:text-ink hover:bg-surface-3'
                  }`}
                >
                  {c === 'ALL' ? 'All Courses' : c}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-2 bg-surface-2 px-3 py-1.5 rounded-xl border border-line text-xs">
              <span className="text-ink-3 font-medium">Course:</span>
              <span className="font-bold text-ink">{courseScope} Program</span>
            </div>
          )}

          {/* Seat Type Filter */}
          {selectedCourseFilter !== 'ALL' && (
            <div className="flex items-center gap-1 bg-surface-2 p-1 rounded-2xl border border-line text-xs">
              <span className="text-ink-3 px-2 font-medium">Seat:</span>
              <button
                onClick={() => setSelectedSeatFilter('ALL')}
                className={`px-3 py-1.5 rounded-xl font-semibold transition-all ${
                  selectedSeatFilter === 'ALL'
                    ? 'bg-accent text-accent-fg shadow-[0_4px_14px_rgba(0,0,0,0.45)]'
                    : 'text-ink-3 hover:text-ink hover:bg-surface-3'
                }`}
              >
                All Seats
              </button>
              {getSeatTypesForCourse(selectedCourseFilter).map((st) => (
                <button
                  key={st}
                  onClick={() => setSelectedSeatFilter(st)}
                  className={`px-3 py-1.5 rounded-xl font-semibold transition-all ${
                    selectedSeatFilter === st
                      ? 'bg-accent text-accent-fg shadow-[0_4px_14px_rgba(0,0,0,0.45)]'
                      : 'text-ink-3 hover:text-ink hover:bg-surface-3'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          )}

          {/* Status Filter */}
          <div className="flex items-center gap-1 bg-surface-2 p-1 rounded-2xl border border-line text-xs">
            <span className="text-ink-3 px-2 font-medium">Status:</span>
            {(['ALL', 'Paid', 'Partly Paid', 'Unpaid'] as const).map((st) => (
              <button
                key={st}
                onClick={() => onStatusFilterChange(st)}
                className={`px-3 py-1.5 rounded-xl font-semibold transition-all ${
                  selectedStatusFilter === st
                    ? 'bg-accent text-accent-fg shadow-[0_4px_14px_rgba(0,0,0,0.45)]'
                    : 'text-ink-3 hover:text-ink hover:bg-surface-3'
                }`}
              >
                {st === 'ALL' ? 'All Status' : st}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Table View */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs text-ink-2">
          {/* Table Header */}
          <thead className="bg-surface-2 text-[10px] text-ink-3 font-bold uppercase tracking-[0.08em] border-b border-line">
            <tr>
              <th className="py-3.5 px-4 whitespace-nowrap cursor-pointer hover:text-ink transition-colors" onClick={() => handleSort('registrationNo')}>
                <div className="flex items-center gap-1">
                  Reg Number <ArrowUpDown className="w-3 h-3 text-ink-2" />
                </div>
              </th>
              <th className="py-3.5 px-4 whitespace-nowrap cursor-pointer hover:text-ink transition-colors" onClick={() => handleSort('name')}>
                <div className="flex items-center gap-1">
                  Student Name <ArrowUpDown className="w-3 h-3 text-ink-2" />
                </div>
              </th>
              <th className="py-3.5 px-4 whitespace-nowrap">Father / Guardian</th>
              <th className="py-3.5 px-4 whitespace-nowrap">Phone & WhatsApp</th>
              <th className="py-3.5 px-4 whitespace-nowrap">Course & Stream</th>
              <th className="py-3.5 px-4 text-center whitespace-nowrap">Seat Type</th>
              <th className="py-3.5 px-4 whitespace-nowrap cursor-pointer hover:text-ink transition-colors" onClick={() => handleSort('rollNo')}>
                <div className="flex items-center gap-1">
                  Roll No (Editable) <ArrowUpDown className="w-3 h-3 text-ink-2" />
                </div>
              </th>
              <th className="py-3.5 px-4 text-right whitespace-nowrap cursor-pointer hover:text-ink transition-colors" onClick={() => handleSort('totalFees')}>
                <div className="flex items-center justify-end gap-1">
                  Total Fees (Editable) <ArrowUpDown className="w-3 h-3 text-ink-2" />
                </div>
              </th>
              <th className="py-3.5 px-4 text-right whitespace-nowrap cursor-pointer hover:text-ink transition-colors" onClick={() => handleSort('paidTillNow')}>
                <div className="flex items-center justify-end gap-1">
                  Paid Till Now (Editable) <ArrowUpDown className="w-3 h-3 text-ink-2" />
                </div>
              </th>
              <th className="py-3.5 px-4 text-right whitespace-nowrap cursor-pointer hover:text-ink transition-colors" onClick={() => handleSort('remainingFees')}>
                <div className="flex items-center justify-end gap-1">
                  Remaining <ArrowUpDown className="w-3 h-3 text-ink-2" />
                </div>
              </th>
              <th className="py-3.5 px-4 text-center whitespace-nowrap cursor-pointer hover:text-ink transition-colors" onClick={() => handleSort('feeStatus')}>
                <div className="flex items-center justify-center gap-1">
                  Fee Status <ArrowUpDown className="w-3 h-3 text-ink-2" />
                </div>
              </th>
              <th className="py-3.5 px-4 text-center whitespace-nowrap">Actions</th>
            </tr>
          </thead>

          {/* Table Body */}
          <tbody className="divide-y divide-line font-medium">
            {paginatedStudents.length === 0 ? (
              <tr>
                <td colSpan={12} className="py-14 text-center text-ink-2">
                  <div className="max-w-xs mx-auto space-y-2">
                    <div className="w-12 h-12 rounded-2xl bg-white/[0.06] border border-line flex items-center justify-center mx-auto mb-3">
                      <Search className="w-5 h-5 text-ink-3" strokeWidth={2.25} />
                    </div>
                    <p className="text-sm font-semibold text-ink-2">No matching student records found</p>
                    <p className="text-xs text-ink-3">Try clearing search filters or selecting another course.</p>
                  </div>
                </td>
              </tr>
            ) : (
              paginatedStudents.map((student) => {
                const whatsapp = student.whatsappNo || student.phone || '';
                const cleanPhone = whatsapp.replace(/[^0-9]/g, '');
                const waLink = cleanPhone.length >= 10 ? `https://wa.me/91${cleanPhone.slice(-10)}?text=${encodeURIComponent(
                  `Dear ${student.name}, this is an official fee update from Shanti College of Education.`
                )}` : '#';

                return (
                  <tr key={student.id} className="hover:bg-white/[0.03] transition-colors group">
                    {/* Registration No */}
                    <td className="py-3.5 px-4 font-mono tabular-nums font-bold text-ink">
                      {student.registrationNo}
                    </td>

                    {/* Student Name */}
                    <td className="py-3.5 px-4 text-ink font-bold whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-xl bg-surface-3 text-ink-2 border border-line flex items-center justify-center font-bold text-[11px] shrink-0">
                          {student.name.charAt(0)}
                        </div>
                        <div>
                          <span>{student.name}</span>
                          <span className="block text-[10px] text-ink-3 font-normal">{student.category} Category</span>
                        </div>
                      </div>
                    </td>

                    {/* Father / Guardian */}
                    <td className="py-3.5 px-4 text-ink-2 whitespace-nowrap">
                      {student.fatherName || '—'}
                    </td>

                    {/* Phone & WhatsApp Direct Chat */}
                    <td className="py-3.5 px-4 text-ink-2 whitespace-nowrap">
                      {student.phone ? (
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] flex items-center gap-1 text-ink-2">
                            <Phone className="w-3 h-3 text-ink-2" />
                            {student.phone}
                          </span>
                          {cleanPhone.length >= 10 && (
                            <a
                              href={waLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={`Chat on WhatsApp with ${student.name}`}
                              className="px-2 py-0.5 rounded-full bg-surface-2 hover:bg-surface-3 text-ink-2 border border-line flex items-center gap-1 text-[10px] font-bold transition-all"
                            >
                              <MessageSquare className="w-3 h-3" />
                              <span>WhatsApp</span>
                            </a>
                          )}
                        </div>
                      ) : (
                        <span className="text-[11px] text-muted italic">—</span>
                      )}
                    </td>

                    {/* Course, Stream & Semester */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-surface-2 text-ink-2 border border-line">
                          {student.course}
                        </span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-surface-2 text-ink-2 border border-line">
                          {student.currentSemester || (student.course === 'JBT' ? 'Session 1' : 'Sem 1')}
                        </span>
                        {student.stream && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-surface-2 text-ink-2 border border-line">
                            {student.stream}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Seat Type Badge */}
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      {student.seatType ? (
                        <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                          student.seatType === 'Management'
                            ? 'bg-white/[0.07] text-ink border-line-strong'
                            : 'bg-surface-2 text-ink-3 border-line'
                        }`}>
                          {student.seatType === 'Management' && '★ '}
                          {student.seatType}
                        </span>
                      ) : (
                        <span className="text-[10px] text-ink-3 font-medium">—</span>
                      )}
                    </td>

                    {/* Editable Roll No */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {editingRollId === student.id ? (
                        <div className="flex items-center gap-1">
                          <input
                            type="text"
                            value={tempRollVal}
                            onChange={(e) => setTempRollVal(e.target.value)}
                            placeholder="Enter Roll No"
                            className="w-24 bg-surface-2 border border-line rounded px-2 py-0.5 text-xs text-ink font-mono"
                            autoFocus
                          />
                          <button
                            onClick={() => handleSaveRollNumber(student)}
                            title="Save Roll No"
                            className="p-1.5 rounded-xl bg-accent text-accent-fg hover:bg-white"
                          >
                            <Check className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <div
                          onClick={() => {
                            if (!isReadOnly) {
                              setEditingRollId(student.id);
                              setTempRollVal(student.rollNo || '');
                            }
                          }}
                          title={isReadOnly ? 'Roll Number' : 'Click to Edit Roll Number'}
                          className={`inline-flex items-center gap-1.5 font-mono text-[11px] px-2 py-1 rounded-xl border transition-all ${
                            student.rollNo
                              ? 'bg-surface-2 border-line text-ink hover:border-line cursor-pointer'
                              : 'bg-surface-2 border-line text-ink-2 hover:bg-surface-2 cursor-pointer'
                          }`}
                        >
                          <span>{student.rollNo || '+ Set Roll No'}</span>
                          {!isReadOnly && <Edit2 className="w-3 h-3 text-ink-3 group-hover:text-ink-2" />}
                        </div>
                      )}
                    </td>

                    {/* Total Fees (Editable Live) */}
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      {editingFeeId === student.id ? (
                        <div className="flex items-center justify-end gap-1">
                          <input
                            type="number"
                            value={tempFeeVal}
                            onChange={(e) => setTempFeeVal(Number(e.target.value))}
                            placeholder="Enter Fee"
                            className="w-24 bg-surface-2 border border-line rounded px-2 py-0.5 text-xs text-ink font-mono text-right font-bold"
                            autoFocus
                          />
                          <button
                            onClick={() => handleSaveTotalFee(student)}
                            title="Save Total Fee"
                            className="p-1.5 rounded-xl bg-accent text-accent-fg hover:bg-white"
                          >
                            <Check className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <div
                          onClick={() => {
                            if (!isReadOnly) {
                              setEditingFeeId(student.id);
                              setTempFeeVal(student.totalFees || 0);
                            }
                          }}
                          title={isReadOnly ? 'Total Fee' : 'Click to Set Total Fee'}
                          className={`inline-flex items-center gap-1.5 font-mono text-xs px-2 py-1 rounded-xl border transition-all ${
                            student.totalFees > 0
                              ? 'bg-surface-2 border-line text-ink hover:border-line cursor-pointer font-bold'
                              : 'bg-surface-2 border-line text-ink-2 hover:bg-surface-2 cursor-pointer font-bold'
                          }`}
                        >
                          <span>{student.totalFees > 0 ? formatINR(student.totalFees) : 'NIL / TBD (+Set Fee)'}</span>
                          {!isReadOnly && <Edit2 className="w-3 h-3 text-ink-3 group-hover:text-ink-2" />}
                        </div>
                      )}
                    </td>

                    {/* Paid Till Now (Editable Live) */}
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      {editingPaidId === student.id ? (
                        <div className="flex items-center justify-end gap-1">
                          <input
                            type="number"
                            value={tempPaidVal}
                            onChange={(e) => setTempPaidVal(Number(e.target.value))}
                            placeholder="Enter Paid"
                            className="w-24 bg-surface-2 border border-line rounded px-2 py-0.5 text-xs text-ink-2 font-mono text-right font-bold"
                            autoFocus
                          />
                          <button
                            onClick={() => handleSavePaidAmount(student)}
                            title="Save Paid Amount"
                            className="p-1.5 rounded-xl bg-accent text-accent-fg hover:bg-white"
                          >
                            <Check className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <div
                          onClick={() => {
                            if (!isReadOnly) {
                              setEditingPaidId(student.id);
                              setTempPaidVal(student.paidTillNow || 0);
                            }
                          }}
                          title={isReadOnly ? 'Paid Till Now' : 'Click to Edit / Update Amount Paid'}
                          className={`inline-flex items-center gap-1.5 font-mono text-xs px-2 py-1 rounded-xl border transition-all ${
                            student.paidTillNow > 0
                              ? 'bg-surface-2 border-line text-ink-2 hover:border-line-strong cursor-pointer font-bold'
                              : 'bg-surface border-line text-ink-3 hover:border-line cursor-pointer'
                          }`}
                        >
                          <span>{formatINR(student.paidTillNow)}</span>
                          {!isReadOnly && <Edit2 className="w-3 h-3 text-ink-2 group-hover:text-ink-2" />}
                        </div>
                      )}
                    </td>

                    {/* Remaining Fees */}
                    <td className="py-3.5 px-4 text-right font-bold whitespace-nowrap">
                      <span className={`tabular-nums ${student.remainingFees > 0 ? 'text-ink' : 'text-ink-3'}`}>
                        {formatINR(student.remainingFees)}
                      </span>
                    </td>

                    {/* Fee Status */}
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      {getStatusBadge(student.feeStatus)}
                    </td>

                    {/* Action Column */}
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <div className="flex items-center justify-center gap-1.5">
                        {!isReadOnly && onRecordPayment && (
                          <button
                            onClick={() => onRecordPayment(student)}
                            title="Collect Fee Payment"
                            className="px-2.5 py-1.5 rounded-xl bg-accent hover:bg-white text-accent-fg font-semibold text-[11px] flex items-center gap-1 transition-all cursor-pointer shadow-[0_4px_14px_rgba(0,0,0,0.45)]"
                          >
                            Pay
                          </button>
                        )}
                        {!isReadOnly && onSendReminder && student.remainingFees > 0 && (
                          <button
                            onClick={() => onSendReminder(student)}
                            title="Send Fee Reminder / Notice"
                            className="p-1.5 rounded-xl bg-surface-2 hover:bg-surface-3 text-ink-2 hover:text-ink border border-line transition-all cursor-pointer"
                          >
                            Notice
                          </button>
                        )}
                        {onGenerateReceipt && (
                          <button
                            onClick={() => onGenerateReceipt(student)}
                            title="Generate Fee Receipt"
                            className="px-2.5 py-1.5 rounded-xl bg-surface-2 hover:bg-surface-3 hover:border-line-strong text-ink-2 hover:text-ink border border-line transition-all cursor-pointer flex items-center gap-1 font-semibold text-[11px]"
                          >
                            <Receipt className="w-3.5 h-3.5" />
                            <span>Receipt</span>
                          </button>
                        )}
                        <button
                          onClick={() => onViewStudent(student)}
                          title="View Full Profile & Fee Details"
                          className="px-2.5 py-1.5 rounded-xl bg-surface-2 hover:bg-surface-3 hover:border-line-strong text-ink-2 hover:text-ink border border-line transition-all cursor-pointer flex items-center gap-1 font-semibold text-[11px]"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View</span>
                        </button>
                        {!isReadOnly && (
                          <button
                            onClick={() => onEditStudent(student)}
                            title="Edit Full Profile Record"
                            className="p-1.5 rounded-xl bg-surface-2 hover:bg-surface-3 text-ink-2 hover:text-ink hover:border-line-strong border border-line transition-all cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" strokeWidth={2.25} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Controls */}
      <div className="p-4 md:p-5 border-t border-line bg-surface-2/60 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-ink-3">
        <div>
          Showing <strong className="text-ink">{(currentPage - 1) * itemsPerPage + 1}</strong> to{' '}
          <strong className="text-ink">{Math.min(currentPage * itemsPerPage, sortedStudents.length)}</strong> of{' '}
          <strong className="text-ink">{sortedStudents.length}</strong> records
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
            disabled={currentPage === 1}
            className="p-2 rounded-xl bg-surface-2 hover:bg-surface-3 hover:border-line-strong border border-line text-ink-2 hover:text-ink disabled:opacity-40 disabled:cursor-not-allowed transition-all"
          >
            <ChevronLeft className="w-4 h-4" strokeWidth={2.25} />
          </button>

          <span className="px-3 py-1.5 rounded-xl bg-surface-2 border border-line text-ink font-semibold tabular-nums">
            Page {currentPage} of {totalPages}
          </span>

          <button
            onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
            disabled={currentPage === totalPages}
            className="p-2 rounded-xl bg-surface-2 hover:bg-surface-3 hover:border-line-strong border border-line text-ink-2 hover:text-ink disabled:opacity-40 disabled:cursor-not-allowed transition-all"
          >
            <ChevronRight className="w-4 h-4" strokeWidth={2.25} />
          </button>
        </div>
      </div>
    </div>
  );
};
