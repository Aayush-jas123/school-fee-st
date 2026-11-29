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
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-stone-100 text-stone-700 border border-stone-200">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Paid
          </span>
        );
      case 'Partly Paid':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-stone-100 text-stone-700 border border-stone-200">
            <AlertTriangle className="w-3.5 h-3.5" />
            Partly Paid
          </span>
        );
      case 'Unpaid':
      case 'Overdue':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-stone-100 text-stone-700 border border-stone-300">
            <XCircle className="w-3.5 h-3.5" />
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
    <div className="bg-white border border-stone-200 rounded-2xl shadow-lg overflow-hidden backdrop-blur-sm">
      {/* Table Top Controls & Filters */}
      <div className="p-4 md:p-6 border-b border-stone-200 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-bold text-stone-900 flex items-center gap-2">
              Student Fee Management Directory
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-stone-100 text-stone-700 border border-stone-200 uppercase tracking-wider">
                {getScopeLabel(courseScope)}
              </span>
            </h3>
            <p className="text-xs text-stone-500 mt-0.5">
              Showing {sortedStudents.length} of {students.length} {courseScope === 'ALL' ? 'student records across all programs' : `${courseScope} student records`}
            </p>
          </div>

          {/* Search Bar & Export Actions */}
          <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
            {/* Direct Table Search Bar */}
            <div className="relative flex-1 md:w-64 min-w-[200px]">
              <Search className="w-4 h-4 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search Name, Reg No, Roll No, Sem..."
                className="w-full pl-9 pr-8 py-2 bg-stone-50/60 border border-stone-200 rounded-xl text-xs text-stone-900 placeholder-stone-500 focus:outline-none focus:border-rose-800/50 transition-all shadow-inner font-medium"
              />
              {searchTerm && (
                <button
                  onClick={() => onSearchChange('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-500 hover:text-stone-900 p-0.5 rounded-full"
                  title="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              onClick={exportCSV}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 border border-stone-200 text-xs font-semibold text-stone-800 transition-all"
            >
              <Download className="w-4 h-4 text-stone-700" />
              Export CSV
            </button>
          </div>
        </div>

        {/* Filter Pills Bar */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-stone-200/60">
          <div className="flex items-center gap-1.5 text-xs text-stone-500 font-semibold mr-1">
            <Filter className="w-3.5 h-3.5 text-stone-700" /> Filter By:
          </div>

          {/* Course Filter — offered only in the combined overview */}
          {courseScope === 'ALL' ? (
            <div className="flex items-center gap-1 bg-stone-100 p-1 rounded-xl border border-stone-200 text-xs">
              <span className="text-stone-500 px-2 font-medium">Course:</span>
              {(['ALL', 'JBT', 'B.Ed'] as const).map((c) => (
                <button
                  key={c}
                  onClick={() => setOverviewCourseFilter(c)}
                  className={`px-3 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                    selectedCourseFilter === c
                      ? 'bg-rose-800 text-stone-50 shadow-sm'
                      : 'text-stone-500 hover:text-stone-800 hover:bg-stone-200/50'
                  }`}
                >
                  {c === 'ALL' ? 'All Courses' : c}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-2 bg-stone-100 px-3 py-1.5 rounded-xl border border-stone-200 text-xs">
              <span className="text-stone-500 font-medium">Course:</span>
              <span className="font-bold text-stone-800">{courseScope} Program</span>
            </div>
          )}

          {/* Seat Type Filter */}
          {selectedCourseFilter !== 'ALL' && (
            <div className="flex items-center gap-1 bg-stone-100 p-1 rounded-xl border border-stone-200 text-xs">
              <span className="text-stone-500 px-2 font-medium">Seat:</span>
              <button
                onClick={() => setSelectedSeatFilter('ALL')}
                className={`px-3 py-1 rounded-lg font-semibold transition-all ${
                  selectedSeatFilter === 'ALL'
                    ? 'bg-rose-800 text-stone-50 shadow-sm'
                    : 'text-stone-500 hover:text-stone-800 hover:bg-stone-200/50'
                }`}
              >
                All Seats
              </button>
              {getSeatTypesForCourse(selectedCourseFilter).map((st) => (
                <button
                  key={st}
                  onClick={() => setSelectedSeatFilter(st)}
                  className={`px-3 py-1 rounded-lg font-semibold transition-all ${
                    selectedSeatFilter === st
                      ? 'bg-rose-800 text-stone-50 shadow-sm'
                      : 'text-stone-500 hover:text-stone-800 hover:bg-stone-200/50'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          )}

          {/* Status Filter */}
          <div className="flex items-center gap-1 bg-stone-100 p-1 rounded-xl border border-stone-200 text-xs">
            <span className="text-stone-500 px-2 font-medium">Status:</span>
            {(['ALL', 'Paid', 'Partly Paid', 'Unpaid'] as const).map((st) => (
              <button
                key={st}
                onClick={() => onStatusFilterChange(st)}
                className={`px-3 py-1 rounded-lg font-semibold transition-all ${
                  selectedStatusFilter === st
                    ? st === 'Paid'
                      ? 'bg-rose-800 text-stone-50 shadow-sm'
                      : st === 'Partly Paid'
                      ? 'bg-stone-800 text-white shadow-sm'
                      : st === 'Unpaid'
                      ? 'bg-stone-700 text-white shadow-sm'
                      : 'bg-rose-800 text-stone-50 shadow-sm'
                    : 'text-stone-500 hover:text-stone-800 hover:bg-stone-200/50'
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
        <table className="w-full text-left text-xs text-stone-700">
          {/* Table Header */}
          <thead className="bg-stone-50/80 text-stone-500 font-bold uppercase tracking-wider border-b border-stone-200">
            <tr>
              <th className="py-3.5 px-4 cursor-pointer hover:text-stone-900" onClick={() => handleSort('registrationNo')}>
                <div className="flex items-center gap-1">
                  Reg Number <ArrowUpDown className="w-3 h-3 text-stone-600" />
                </div>
              </th>
              <th className="py-3.5 px-4 cursor-pointer hover:text-stone-900" onClick={() => handleSort('name')}>
                <div className="flex items-center gap-1">
                  Student Name <ArrowUpDown className="w-3 h-3 text-stone-600" />
                </div>
              </th>
              <th className="py-3.5 px-4">Father / Guardian</th>
              <th className="py-3.5 px-4">Phone & WhatsApp</th>
              <th className="py-3.5 px-4">Course & Stream</th>
              <th className="py-3.5 px-4 text-center">Seat Type</th>
              <th className="py-3.5 px-4 cursor-pointer hover:text-stone-900" onClick={() => handleSort('rollNo')}>
                <div className="flex items-center gap-1">
                  Roll No (Editable) <ArrowUpDown className="w-3 h-3 text-stone-600" />
                </div>
              </th>
              <th className="py-3.5 px-4 text-right cursor-pointer hover:text-stone-900" onClick={() => handleSort('totalFees')}>
                <div className="flex items-center justify-end gap-1">
                  Total Fees (Editable) <ArrowUpDown className="w-3 h-3 text-stone-600" />
                </div>
              </th>
              <th className="py-3.5 px-4 text-right cursor-pointer hover:text-stone-900" onClick={() => handleSort('paidTillNow')}>
                <div className="flex items-center justify-end gap-1">
                  Paid Till Now (Editable) <ArrowUpDown className="w-3 h-3 text-stone-600" />
                </div>
              </th>
              <th className="py-3.5 px-4 text-right cursor-pointer hover:text-stone-900" onClick={() => handleSort('remainingFees')}>
                <div className="flex items-center justify-end gap-1">
                  Remaining <ArrowUpDown className="w-3 h-3 text-stone-600" />
                </div>
              </th>
              <th className="py-3.5 px-4 text-center cursor-pointer hover:text-stone-900" onClick={() => handleSort('feeStatus')}>
                <div className="flex items-center justify-center gap-1">
                  Fee Status <ArrowUpDown className="w-3 h-3 text-stone-600" />
                </div>
              </th>
              <th className="py-3.5 px-4 text-center">Actions</th>
            </tr>
          </thead>

          {/* Table Body */}
          <tbody className="divide-y divide-stone-200 font-medium">
            {paginatedStudents.length === 0 ? (
              <tr>
                <td colSpan={12} className="py-12 text-center text-stone-600">
                  <div className="max-w-xs mx-auto space-y-2">
                    <Search className="w-8 h-8 text-stone-600 mx-auto mb-2" />
                    <p className="text-sm font-semibold text-stone-500">No matching student records found</p>
                    <p className="text-xs text-stone-600">Try clearing search filters or selecting another course.</p>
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
                  <tr key={student.id} className="hover:bg-stone-50 transition-colors group">
                    {/* Registration No */}
                    <td className="py-3.5 px-4 font-mono font-bold text-stone-700">
                      {student.registrationNo}
                    </td>

                    {/* Student Name */}
                    <td className="py-3.5 px-4 text-stone-900 font-bold whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-stone-100 text-stone-700 border border-stone-200 flex items-center justify-center font-bold text-xs shrink-0">
                          {student.name.charAt(0)}
                        </div>
                        <div>
                          <span>{student.name}</span>
                          <span className="block text-[10px] text-stone-500 font-normal">{student.category} Category</span>
                        </div>
                      </div>
                    </td>

                    {/* Father / Guardian */}
                    <td className="py-3.5 px-4 text-stone-700 whitespace-nowrap">
                      {student.fatherName || '—'}
                    </td>

                    {/* Phone & WhatsApp Direct Chat */}
                    <td className="py-3.5 px-4 text-stone-700 whitespace-nowrap">
                      {student.phone ? (
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] flex items-center gap-1 text-stone-700">
                            <Phone className="w-3 h-3 text-stone-600" />
                            {student.phone}
                          </span>
                          {cleanPhone.length >= 10 && (
                            <a
                              href={waLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={`Chat on WhatsApp with ${student.name}`}
                              className="px-2 py-0.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 border border-stone-200 flex items-center gap-1 text-[10px] font-bold transition-all"
                            >
                              <MessageSquare className="w-3 h-3" />
                              <span>WhatsApp</span>
                            </a>
                          )}
                        </div>
                      ) : (
                        <span className="text-[11px] text-stone-400 italic">—</span>
                      )}
                    </td>

                    {/* Course, Stream & Semester */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-stone-100 text-stone-700 border border-stone-200">
                          {student.course}
                        </span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-stone-100 text-stone-700 border border-stone-200">
                          {student.currentSemester || (student.course === 'JBT' ? 'Session 1' : 'Sem 1')}
                        </span>
                        {student.stream && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-stone-100 text-stone-700 border border-stone-200">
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
                            ? 'bg-stone-100 text-stone-700 border-stone-200'
                            : student.seatType === 'Normal'
                            ? 'bg-stone-50 text-stone-700 border-stone-200'
                            : student.seatType === 'Subsidised'
                            ? 'bg-stone-100 text-stone-700 border-stone-200'
                            : 'bg-stone-50 text-stone-700 border-stone-200'
                        }`}>
                          {student.seatType === 'Management' && '★ '}
                          {student.seatType}
                        </span>
                      ) : (
                        <span className="text-[10px] text-stone-500 font-medium">—</span>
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
                            className="w-24 bg-stone-50/60 border border-stone-200 rounded px-2 py-0.5 text-xs text-stone-900 font-mono"
                            autoFocus
                          />
                          <button
                            onClick={() => handleSaveRollNumber(student)}
                            title="Save Roll No"
                            className="p-1 rounded bg-rose-800 text-stone-50 hover:bg-rose-700"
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
                          className={`inline-flex items-center gap-1.5 font-mono text-[11px] px-2 py-1 rounded-lg border transition-all ${
                            student.rollNo
                              ? 'bg-stone-100 border-stone-200 text-stone-900 hover:border-stone-200 cursor-pointer'
                              : 'bg-stone-100 border-stone-200 text-stone-700 hover:bg-stone-100 cursor-pointer'
                          }`}
                        >
                          <span>{student.rollNo || '+ Set Roll No'}</span>
                          {!isReadOnly && <Edit2 className="w-3 h-3 text-stone-500 group-hover:text-stone-700" />}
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
                            className="w-24 bg-stone-50/60 border border-stone-200 rounded px-2 py-0.5 text-xs text-stone-900 font-mono text-right font-bold"
                            autoFocus
                          />
                          <button
                            onClick={() => handleSaveTotalFee(student)}
                            title="Save Total Fee"
                            className="p-1 rounded bg-rose-800 text-stone-50 hover:bg-rose-700"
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
                          className={`inline-flex items-center gap-1.5 font-mono text-xs px-2 py-1 rounded-lg border transition-all ${
                            student.totalFees > 0
                              ? 'bg-stone-100 border-stone-200 text-stone-900 hover:border-stone-200 cursor-pointer font-bold'
                              : 'bg-stone-100 border-stone-200 text-stone-700 hover:bg-stone-100 cursor-pointer font-bold'
                          }`}
                        >
                          <span>{student.totalFees > 0 ? formatINR(student.totalFees) : 'NIL / TBD (+Set Fee)'}</span>
                          {!isReadOnly && <Edit2 className="w-3 h-3 text-stone-500 group-hover:text-stone-700" />}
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
                            className="w-24 bg-stone-50/60 border border-stone-200 rounded px-2 py-0.5 text-xs text-stone-700 font-mono text-right font-bold"
                            autoFocus
                          />
                          <button
                            onClick={() => handleSavePaidAmount(student)}
                            title="Save Paid Amount"
                            className="p-1 rounded bg-rose-800 text-stone-50 hover:bg-rose-700"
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
                          className={`inline-flex items-center gap-1.5 font-mono text-xs px-2 py-1 rounded-lg border transition-all ${
                            student.paidTillNow > 0
                              ? 'bg-stone-100 border-stone-200 text-stone-700 hover:border-stone-300 cursor-pointer font-bold'
                              : 'bg-white border-stone-200 text-stone-500 hover:border-stone-200 cursor-pointer'
                          }`}
                        >
                          <span>{formatINR(student.paidTillNow)}</span>
                          {!isReadOnly && <Edit2 className="w-3 h-3 text-stone-600 group-hover:text-stone-700" />}
                        </div>
                      )}
                    </td>

                    {/* Remaining Fees */}
                    <td className="py-3.5 px-4 text-right font-bold whitespace-nowrap">
                      <span className={student.remainingFees > 0 ? 'text-stone-700' : 'text-stone-500'}>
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
                            className="px-2.5 py-1.5 rounded-lg bg-rose-800 hover:bg-rose-700 text-stone-50 font-semibold text-[11px] flex items-center gap-1 transition-all cursor-pointer shadow-sm"
                          >
                            Pay
                          </button>
                        )}
                        {!isReadOnly && onSendReminder && student.remainingFees > 0 && (
                          <button
                            onClick={() => onSendReminder(student)}
                            title="Send Fee Reminder / Notice"
                            className="p-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 hover:text-stone-900 border border-stone-200 transition-all cursor-pointer"
                          >
                            Notice
                          </button>
                        )}
                        {onGenerateReceipt && (
                          <button
                            onClick={() => onGenerateReceipt(student)}
                            title="Generate Fee Receipt"
                            className="px-2.5 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 hover:text-stone-900 border border-stone-200 transition-all cursor-pointer flex items-center gap-1 font-semibold text-[11px]"
                          >
                            <Receipt className="w-3.5 h-3.5" />
                            <span>Receipt</span>
                          </button>
                        )}
                        <button
                          onClick={() => onViewStudent(student)}
                          title="View Full Profile & Fee Details"
                          className="px-2.5 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 hover:text-stone-900 border border-stone-200 transition-all cursor-pointer flex items-center gap-1 font-semibold text-[11px]"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View</span>
                        </button>
                        {!isReadOnly && (
                          <button
                            onClick={() => onEditStudent(student)}
                            title="Edit Full Profile Record"
                            className="p-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 border border-stone-200 transition-all cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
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
      <div className="p-4 border-t border-stone-200 bg-stone-50/60 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-stone-500">
        <div>
          Showing <strong className="text-stone-900">{(currentPage - 1) * itemsPerPage + 1}</strong> to{' '}
          <strong className="text-stone-900">{Math.min(currentPage * itemsPerPage, sortedStudents.length)}</strong> of{' '}
          <strong className="text-stone-900">{sortedStudents.length}</strong> records
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
            disabled={currentPage === 1}
            className="p-2 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <span className="px-3 py-1 rounded-lg bg-stone-100 border border-stone-200 text-stone-900 font-semibold">
            Page {currentPage} of {totalPages}
          </span>

          <button
            onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
            disabled={currentPage === totalPages}
            className="p-2 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
