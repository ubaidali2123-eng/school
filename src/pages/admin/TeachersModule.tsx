import React, { useState, useEffect } from 'react';
import {
  LayoutGrid,
  List,
  UserPlus,
  Upload,
  CheckCircle2,
  XCircle,
  CalendarDays,
  Star,
  Bell,
  FileText,
  Download,
  UserMinus,
  RotateCcw,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { Teacher, LeaveRequest, StudentDocument } from '../../types/school';
import { formatPKR, todayISO, exportToCSV } from '../../utils/formatters';
import { StatusLabel, EmptyState, Modal } from '../../components/CommonUI';
import { PersonAvatar } from '../../components/Avatar';
import { ProfilePhotoPicker } from '../../components/ProfilePhotoPicker';
import {
  TeacherProfileModal,
  RemoveTeacherConfirmModal,
  TeacherRemovalUndoSnapshot,
} from '../../components/PersonProfileModals';
import { formatClassSection, getAllActiveSections } from '../../utils/sections';
import { exportTablePDF } from '../../utils/pdfExporter';

export type TeachersSection = 'profile' | 'add' | 'leave' | 'attendance' | 'efficiency' | 'meeting';

export const TeachersModule: React.FC<{ section: TeachersSection }> = ({ section }) => {
  const { db, setDb, session, currentAcademicYear, logActivity } = useSchool();
  const today = todayISO();

  const canManageTeachers =
    session?.portal === 'admin' &&
    (session.subRoleLabel === 'Admin' ||
      session.subRoleLabel === 'Principal' ||
      session.permissions.includes('manage_teachers'));

  // Profile state
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [statusTab, setStatusTab] = useState<'active' | 'archived'>('active');
  const [deptFilter, setDeptFilter] = useState('All');
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>(db.teachers[0]?.id || '');
  const [profileDetailTab, setProfileDetailTab] = useState<'overview' | 'subjects' | 'credentials'>('overview');
  const [modalTeacher, setModalTeacher] = useState<Teacher | null>(null);
  const [removeTeacherTarget, setRemoveTeacherTarget] = useState<Teacher | null>(null);
  const [removalNotice, setRemovalNotice] = useState<{
    message: string;
    snapshot: TeacherRemovalUndoSnapshot;
  } | null>(null);

  useEffect(() => {
    if (!removalNotice) return;
    const timer = window.setTimeout(() => setRemovalNotice(null), 10000);
    return () => window.clearTimeout(timer);
  }, [removalNotice]);

  // Add Teacher state (existing fields + Login ID creation preserved + new fields)
  const [tPhoto, setTPhoto] = useState('');
  const [tName, setTName] = useState('');
  const [tDept, setTDept] = useState('Mathematics');
  const [tSubject, setTSubject] = useState('');
  const [tPhone, setTPhone] = useState('');
  const [tEmail, setTEmail] = useState('');
  const [tDesignation, setTDesignation] = useState('Subject Lecturer');
  const [tEmpType, setTEmpType] = useState<Teacher['employmentType']>('Full-Time');
  const [tClassOf, setTClassOf] = useState('');
  const [tCnic, setTCnic] = useState('');
  const [tQual, setTQual] = useState('');
  const [tJoinDate, setTJoinDate] = useState(today);
  const [tBasicSalary, setTBasicSalary] = useState(55000);
  const [tDocs, setTDocs] = useState<StudentDocument[]>([]);
  const [tLoginId, setTLoginId] = useState('');
  const [tPassword, setTPassword] = useState('');
  const [tLoginManual, setTLoginManual] = useState(false);
  const [tSavedMsg, setTSavedMsg] = useState('');

  useEffect(() => {
    if (tLoginManual) return;
    const slug = tName.trim().split(/\s+/)[0]?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'teacher';
    const num = 101 + db.teachers.length;
    setTLoginId(`tch.${slug}${num}`);
    setTPassword(`Tch@${num}`);
  }, [tName, db.teachers.length, tLoginManual]);

  // Leave Approval state
  const [leaveTab, setLeaveTab] = useState<'requests' | 'policies'>('requests');
  const [leaveFilter, setLeaveFilter] = useState<'All' | 'Pending' | 'Approved' | 'Rejected'>('All');
  const [commentByReq, setCommentByReq] = useState<Record<string, string>>({});
  const [newLeaveOpen, setNewLeaveOpen] = useState(false);
  const [nlTeacherId, setNlTeacherId] = useState(db.teachers[0]?.id || '');
  const [nlType, setNlType] = useState<'Casual' | 'Sick' | 'Annual'>('Casual');
  const [nlFrom, setNlFrom] = useState(today);
  const [nlTo, setNlTo] = useState(today);
  const [nlReason, setNlReason] = useState('');

  // Teacher Attendance state
  const [attDate, setAttDate] = useState(today);
  const [attView, setAttView] = useState<'daily' | 'monthly'>('daily');

  // Efficiency Evaluation state
  const [evalTeacherId, setEvalTeacherId] = useState(db.teachers[0]?.id || '');
  const [evalRating, setEvalRating] = useState(4.8);
  const [evalFeedback, setEvalFeedback] = useState(4.8);
  const [evalSaved, setEvalSaved] = useState('');

  // Meeting state
  const [mTitle, setMTitle] = useState('');
  const [mDate, setMDate] = useState(today);
  const [mTime, setMTime] = useState('14:00');
  const [mVenue, setMVenue] = useState('Conference Room');
  const [mAgenda, setMAgenda] = useState('');
  const [minutesDraft, setMinutesDraft] = useState<Record<string, string>>({});

  const resolveTeacherSectionLabel = (t: Teacher) => {
    const sec = (db.sections || []).find(
      (s) =>
        s.id === t.classTeacherSectionId ||
        (s.classTeacherId === t.id && s.status === 'Active')
    );
    if (sec) {
      const cls = db.classes.find((c) => c.id === sec.classId);
      return formatClassSection(cls?.name, sec.name);
    }
    return db.classes.find((c) => c.id === t.classTeacherOf)?.name || 'Unassigned';
  };

  // ---------- HANDLERS ----------
  const handleAddTeacher = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tName.trim()) return;
    const empNum = 101 + db.teachers.length;
    const newId = `tch-${Date.now()}`;
    const assignedSec = tClassOf
      ? (db.sections || []).find((s) => s.id === tClassOf)
      : undefined;
    const newTeacher: Teacher = {
      id: newId,
      employeeId: `EMP-${empNum}`,
      photoUrl: tPhoto,
      fullName: tName.trim(),
      department: tDept,
      subjectSpecialty: tSubject.trim() || tDept,
      phone: tPhone.trim(),
      email: tEmail.trim(),
      designation: tDesignation.trim(),
      employmentType: tEmpType,
      classTeacherOf: assignedSec?.classId || '',
      classTeacherSectionId: assignedSec?.id || '',
      loginId: tLoginId.trim(),
      password: tPassword.trim(),
      cnic: tCnic.trim(),
      qualification: tQual.trim(),
      joiningDate: tJoinDate,
      documents: tDocs,
      rating: 4.5,
      periodsPerWeek: 20,
      resultsAverage: 85,
      studentFeedbackScore: 4.5,
      status: 'Active',
    };

    setDb((prev) => ({
      ...prev,
      teachers: [
        ...prev.teachers.map((t) =>
          assignedSec && (t.classTeacherSectionId === assignedSec.id || t.id === assignedSec.classTeacherId)
            ? { ...t, classTeacherOf: '', classTeacherSectionId: '' }
            : t
        ),
        newTeacher,
      ],
      sections: assignedSec
        ? (prev.sections || []).map((s) =>
            s.id === assignedSec.id ? { ...s, classTeacherId: newId } : s
          )
        : prev.sections,
      salarySetups: [
        ...prev.salarySetups,
        {
          id: `ss-${Date.now()}`,
          staffId: newId,
          staffName: newTeacher.fullName,
          role: newTeacher.designation,
          department: newTeacher.department,
          joiningDate: newTeacher.joiningDate,
          employmentType: newTeacher.employmentType,
          status: 'Active',
          photoUrl: newTeacher.photoUrl,
          basicSalary: Number(tBasicSalary) || 50000,
          allowances: 5000,
          deductions: 1000,
          advanceLoanInstallment: 0,
          salaryType: 'Monthly',
          archived: false,
          incrementHistory: [],
        },
      ],
    }));

    logActivity('Teacher Added', `Added ${newTeacher.fullName} (${newTeacher.employeeId}) with Login ID ${newTeacher.loginId}`);
    setTSavedMsg(`Added ${newTeacher.fullName} · Employee ${newTeacher.employeeId} · Login ID: ${newTeacher.loginId}`);
    setTPhoto('');
    setTName('');
    setTSubject('');
    setTPhone('');
    setTEmail('');
    setTClassOf('');
    setTCnic('');
    setTQual('');
    setTDocs([]);
    setTLoginManual(false);
  };

  const handleLeaveDecision = (reqId: string, status: 'Approved' | 'Rejected') => {
    const req = db.leaveRequests.find((r) => r.id === reqId);
    const comment = commentByReq[reqId] || (status === 'Approved' ? 'Approved' : 'Declined');
    setDb((prev) => ({
      ...prev,
      leaveRequests: prev.leaveRequests.map((l) =>
        l.id === reqId ? { ...l, status, adminComment: comment } : l
      ),
    }));
    logActivity(`Leave ${status}`, `${status} leave for ${req?.requesterName || reqId}: ${comment}`);
  };

  const handleCreateLeave = (e: React.FormEvent) => {
    e.preventDefault();
    const tch = db.teachers.find((t) => t.id === nlTeacherId);
    if (!tch || !nlReason.trim()) return;
    const req: LeaveRequest = {
      id: `lr-${Date.now()}`,
      requesterType: 'Teacher',
      requesterId: tch.id,
      requesterName: tch.fullName,
      subLabel: tch.department,
      leaveType: nlType,
      fromDate: nlFrom,
      toDate: nlTo,
      days: 1,
      reason: nlReason.trim(),
      academicYearId: currentAcademicYear?.id || 'ay-2026',
      status: 'Pending',
      createdAt: today,
    };
    setDb((prev) => ({ ...prev, leaveRequests: [req, ...prev.leaveRequests] }));
    setNewLeaveOpen(false);
    setNlReason('');
  };

  const handleEditTeacherAtt = (teacherId: string, status: 'Present' | 'Late' | 'On Leave') => {
    setDb((prev) => {
      const next = [...prev.teacherAttendance];
      const idx = next.findIndex((a) => a.teacherId === teacherId && a.date === attDate);
      const time = status === 'On Leave' ? '-' : status === 'Late' ? '08:10' : '07:45';
      if (idx >= 0) {
        next[idx] = { ...next[idx], status, checkInTime: time };
      } else {
        next.push({
          id: `ta-${attDate}-${teacherId}`,
          teacherId,
          date: attDate,
          academicYearId: currentAcademicYear?.id || 'ay-2026',
          checkInTime: time,
          status,
        });
      }
      return { ...prev, teacherAttendance: next };
    });
  };

  const handleSubmitEvaluation = (e: React.FormEvent) => {
    e.preventDefault();
    setDb((prev) => ({
      ...prev,
      teachers: prev.teachers.map((t) =>
        t.id === evalTeacherId
          ? { ...t, rating: Number(evalRating), studentFeedbackScore: Number(evalFeedback) }
          : t
      ),
    }));
    const tch = db.teachers.find((t) => t.id === evalTeacherId);
    logActivity('Teacher Evaluated', `Updated evaluation rating for ${tch?.fullName} to ${evalRating}/5.0`);
    setEvalSaved(`Evaluation saved for ${tch?.fullName}.`);
  };

  const handleScheduleMeeting = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mTitle.trim()) return;
    setDb((prev) => ({
      ...prev,
      meetings: [
        {
          id: `mtg-${Date.now()}`,
          title: mTitle.trim(),
          date: mDate,
          time: mTime,
          venue: mVenue.trim(),
          agenda: mAgenda.trim(),
          status: 'Scheduled',
          minutes: '',
          notified: true,
        },
        ...prev.meetings,
      ],
    }));
    logActivity('Teacher Meeting Scheduled', `Scheduled "${mTitle.trim()}" on ${mDate} at ${mTime}`);
    setMTitle('');
    setMAgenda('');
  };

  // ==================== VIEWS ====================
  if (section === 'profile') {
    const activeCount = db.teachers.filter((t) => t.status !== 'Archived').length;
    const archivedCount = db.teachers.filter((t) => t.status === 'Archived').length;
    const scopedByStatus = db.teachers.filter((t) =>
      statusTab === 'active' ? t.status !== 'Archived' : t.status === 'Archived'
    );
    const depts = ['All', ...Array.from(new Set(scopedByStatus.map((t) => t.department)))];
    const filtered = scopedByStatus.filter((t) => deptFilter === 'All' || t.department === deptFilter);

    const handleTeacherRemoved = (message: string, snapshot: TeacherRemovalUndoSnapshot) => {
      setRemovalNotice({ message, snapshot });
      setModalTeacher(null);
      setRemoveTeacherTarget(null);
    };

    const handleUndoRemoval = () => {
      if (!removalNotice) return;
      const snap = removalNotice.snapshot;
      setDb((prev) => ({
        ...prev,
        teachers: snap.teachers,
        sections: snap.sections,
        timetable: snap.timetable,
        salarySetups: snap.salarySetups,
      }));
      logActivity('Teacher Removal Undone', `Restored ${snap.teacherName} after removal`);
      setRemovalNotice(null);
    };

    const handleRestoreTeacher = (t: Teacher) => {
      setDb((prev) => ({
        ...prev,
        teachers: prev.teachers.map((row) =>
          row.id === t.id ? { ...row, status: 'Active' } : row
        ),
        salarySetups: prev.salarySetups.map((s) =>
          s.staffId === t.id ? { ...s, status: 'Active', archived: false } : s
        ),
      }));
      logActivity('Teacher Restored', `Restored ${t.fullName} (${t.employeeId}) to active directory`);
    };

    return (
      <div className="space-y-5">
        {removalNotice && (
          <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#78350F]">
            <span className="font-medium">{removalNotice.message}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleUndoRemoval}
                className="px-3 py-1 rounded-lg bg-[#0F1F3D] text-white font-semibold hover:bg-[#1D3A70] transition-colors cursor-pointer"
              >
                Undo
              </button>
              <button
                type="button"
                onClick={() => setRemovalNotice(null)}
                className="px-2 py-1 text-[#78350F] hover:underline cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="flex items-center gap-1 p-1 rounded-[10px] bg-white border"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <button
                type="button"
                onClick={() => {
                  setStatusTab('active');
                  setDeptFilter('All');
                }}
                className="px-3 py-1.5 rounded-[8px] text-xs font-semibold transition-colors cursor-pointer"
                style={
                  statusTab === 'active'
                    ? { backgroundColor: 'var(--btn-primary-bg)', color: '#FFFFFF' }
                    : { color: 'var(--text-secondary)' }
                }
              >
                Active ({activeCount})
              </button>
              <button
                type="button"
                onClick={() => {
                  setStatusTab('archived');
                  setDeptFilter('All');
                }}
                className="px-3 py-1.5 rounded-[8px] text-xs font-semibold transition-colors cursor-pointer"
                style={
                  statusTab === 'archived'
                    ? { backgroundColor: 'var(--btn-primary-bg)', color: '#FFFFFF' }
                    : { color: 'var(--text-secondary)' }
                }
              >
                Archived ({archivedCount})
              </button>
            </div>
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="themed-input px-3 py-2 text-xs font-medium"
            >
              {depts.map((d) => (
                <option key={d} value={d}>
                  Department: {d}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void exportTablePDF({
                  filename: `teachers_directory_${today}`,
                  school: db.settings,
                  title: 'FACULTY DIRECTORY',
                  subtitle: `Department: ${deptFilter} · Total Teachers: ${filtered.length}`,
                  headers: ['Employee ID', 'Name', 'Designation', 'Department', 'Subject', 'Class Teacher', 'Status'],
                  rows: filtered.map((t) => [
                    t.employeeId,
                    t.fullName,
                    t.designation,
                    t.department,
                    t.subjectSpecialty,
                    resolveTeacherSectionLabel(t),
                    t.status,
                  ]),
                });
              }}
              className="btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Download PDF
            </button>
            <div
              className="flex items-center gap-1 p-1 rounded-[10px] bg-white border"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className="px-3 py-1.5 rounded-[8px] text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                style={
                  viewMode === 'cards'
                    ? { backgroundColor: 'var(--btn-primary-bg)', color: '#FFFFFF' }
                    : { color: 'var(--text-secondary)' }
                }
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Cards
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className="px-3 py-1.5 rounded-[8px] text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                style={
                  viewMode === 'table'
                    ? { backgroundColor: 'var(--btn-primary-bg)', color: '#FFFFFF' }
                    : { color: 'var(--text-secondary)' }
                }
              >
                <List className="w-3.5 h-3.5" />
                Table
              </button>
            </div>
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState title="No teachers found" description="Try another department filter." />
        ) : viewMode === 'cards' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left Directory List */}
            <div className="lg:col-span-5 surface-card p-3 space-y-1.5 h-fit max-h-[600px] overflow-y-auto">
              {filtered.map((t) => {
                const active = (selectedTeacherId || filtered[0]?.id) === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => setSelectedTeacherId(t.id)}
                    className="w-full p-3 rounded-[10px] text-left flex items-center justify-between gap-3 transition-colors"
                    style={
                      active
                        ? { backgroundColor: 'var(--bg-nav-active)', border: '1px solid var(--border-subtle)' }
                        : { border: '1px solid transparent' }
                    }
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <PersonAvatar name={t.fullName} photoUrl={t.photoUrl} size="md" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate" style={{ color: 'var(--text-main)' }}>
                          {t.fullName}
                        </p>
                        <p className="text-xs truncate" style={{ color: 'var(--text-secondary)' }}>
                          {t.designation} · {t.subjectSpecialty}
                        </p>
                      </div>
                    </div>
                    <StatusLabel tone={t.status === 'Active' ? 'success' : 'warning'} text={t.employeeId} />
                  </button>
                );
              })}
            </div>

            {/* Right 3-Tab Detail Pane */}
            {(() => {
              const activeT = filtered.find((t) => t.id === selectedTeacherId) || filtered[0];
              if (!activeT) return null;
              const clsName = resolveTeacherSectionLabel(activeT);
              return (
                <div className="lg:col-span-7 surface-card p-6 space-y-5 h-fit">
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4" style={{ borderColor: 'var(--border-subtle)' }}>
                    <div className="flex items-center gap-4">
                      <button
                        type="button"
                        onClick={() => setModalTeacher(activeT)}
                        className="rounded-full focus:outline-none"
                        title="Open profile & photo options"
                      >
                        <PersonAvatar name={activeT.fullName} photoUrl={activeT.photoUrl} size="xl" />
                      </button>
                      <div>
                        <h3 className="text-lg font-semibold" style={{ color: 'var(--text-main)' }}>{activeT.fullName}</h3>
                        <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                          {activeT.designation} · {activeT.department} · {activeT.employmentType}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setModalTeacher(activeT)}
                        className="btn-secondary px-3 py-1.5 text-xs"
                      >
                        Profile &amp; Photo
                      </button>
                      {canManageTeachers && activeT.status !== 'Archived' && (
                        <button
                          type="button"
                          onClick={() => setRemoveTeacherTarget(activeT)}
                          className="px-3 py-1.5 rounded-[9px] border border-[#FECACA] bg-[#FEF2F2] text-[#D4574B] hover:bg-[#D4574B] hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <UserMinus className="w-3.5 h-3.5" />
                          Remove Teacher
                        </button>
                      )}
                      {canManageTeachers && activeT.status === 'Archived' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleRestoreTeacher(activeT)}
                            className="px-3 py-1.5 rounded-[9px] border border-[#B8E0CE] bg-[#E8F6EF] text-[#2E9E6B] hover:bg-[#2E9E6B] hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Restore
                          </button>
                          <button
                            type="button"
                            onClick={() => setRemoveTeacherTarget(activeT)}
                            className="px-3 py-1.5 rounded-[9px] border border-[#FECACA] bg-[#FEF2F2] text-[#D4574B] hover:bg-[#D4574B] hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <UserMinus className="w-3.5 h-3.5" />
                            Delete
                          </button>
                        </>
                      )}
                      <StatusLabel tone={activeT.status === 'Active' ? 'success' : activeT.status === 'Archived' ? 'danger' : 'warning'} text={activeT.status} />
                    </div>
                  </div>

                  <div className="flex items-center gap-1 p-1 rounded-[10px] bg-[var(--bg-subtle)] border w-fit" style={{ borderColor: 'var(--border-subtle)' }}>
                    {(['overview', 'subjects', 'credentials'] as const).map((dt) => (
                      <button
                        key={dt}
                        onClick={() => setProfileDetailTab(dt)}
                        className="px-3.5 py-1.5 rounded-[8px] text-xs font-semibold capitalize transition-colors"
                        style={
                          profileDetailTab === dt
                            ? { backgroundColor: 'var(--btn-primary-bg)', color: '#FFFFFF' }
                            : { color: 'var(--text-secondary)' }
                        }
                      >
                        {dt === 'subjects' ? 'Subjects & Workload' : dt === 'credentials' ? 'Portal Login ID' : 'Overview'}
                      </button>
                    ))}
                  </div>

                  {profileDetailTab === 'overview' && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
                      <div className="p-3 rounded-[10px] bg-[var(--bg-subtle)]">
                        <span className="block text-[var(--text-secondary)]">Employee ID</span>
                        <strong className="font-mono-num text-sm">{activeT.employeeId}</strong>
                      </div>
                      <div className="p-3 rounded-[10px] bg-[var(--bg-subtle)]">
                        <span className="block text-[var(--text-secondary)]">Phone</span>
                        <strong className="font-mono-num text-sm">{activeT.phone || '—'}</strong>
                      </div>
                      <div className="p-3 rounded-[10px] bg-[var(--bg-subtle)]">
                        <span className="block text-[var(--text-secondary)]">CNIC</span>
                        <strong className="font-mono-num text-sm">{activeT.cnic || '—'}</strong>
                      </div>
                      <div className="p-3 rounded-[10px] bg-[var(--bg-subtle)]">
                        <span className="block text-[var(--text-secondary)]">Qualification</span>
                        <strong className="text-sm">{activeT.qualification || '—'}</strong>
                      </div>
                      <div className="p-3 rounded-[10px] bg-[var(--bg-subtle)]">
                        <span className="block text-[var(--text-secondary)]">Joining Date</span>
                        <strong className="font-mono-num text-sm">{activeT.joiningDate}</strong>
                      </div>
                      <div className="p-3 rounded-[10px] bg-[var(--bg-subtle)]">
                        <span className="block text-[var(--text-secondary)]">Email</span>
                        <strong className="text-sm truncate block">{activeT.email || '—'}</strong>
                      </div>
                    </div>
                  )}

                  {profileDetailTab === 'subjects' && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
                      <div className="p-3 rounded-[10px] bg-[var(--bg-subtle)]">
                        <span className="block text-[var(--text-secondary)]">Primary Subject</span>
                        <strong className="text-sm">{activeT.subjectSpecialty}</strong>
                      </div>
                      <div className="p-3 rounded-[10px] bg-[var(--bg-subtle)]">
                        <span className="block text-[var(--text-secondary)]">Class Teacher Of</span>
                        <strong className="text-sm">{clsName}</strong>
                      </div>
                      <div className="p-3 rounded-[10px] bg-[var(--bg-subtle)]">
                        <span className="block text-[var(--text-secondary)]">Weekly Periods</span>
                        <strong className="font-mono-num text-sm">{activeT.periodsPerWeek} periods/wk</strong>
                      </div>
                      <div className="p-3 rounded-[10px] bg-[var(--bg-subtle)]">
                        <span className="block text-[var(--text-secondary)]">Results Avg</span>
                        <strong className="font-mono-num text-sm text-[var(--status-success)]">{activeT.resultsAverage}%</strong>
                      </div>
                      <div className="p-3 rounded-[10px] bg-[var(--bg-subtle)]">
                        <span className="block text-[var(--text-secondary)]">Rating</span>
                        <strong className="font-mono-num text-sm">{activeT.rating.toFixed(2)} / 5.0</strong>
                      </div>
                    </div>
                  )}

                  {profileDetailTab === 'credentials' && (
                    <div className="p-4 rounded-xl border bg-[var(--bg-subtle)] grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
                      <div>
                        <span className="block text-[var(--text-secondary)]">Teacher Portal Login ID</span>
                        <strong className="font-mono text-sm text-[var(--text-main)]">{activeT.loginId}</strong>
                      </div>
                      <div>
                        <span className="block text-[var(--text-secondary)]">Default / Assigned Password</span>
                        <strong className="font-mono text-sm text-[var(--text-main)]">{activeT.password}</strong>
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        ) : (
          <div className="surface-card overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="table-header-row text-left text-xs font-semibold">
                  <th className="py-3 px-4">ID</th>
                  <th className="py-3 px-4">Teacher</th>
                  <th className="py-3 px-4">Designation</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4">Subject</th>
                  <th className="py-3 px-4">Class Teacher</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((t) => (
                  <tr
                    key={t.id}
                    onClick={() => setModalTeacher(t)}
                    className="table-body-row cursor-pointer"
                    title="Click to open Teacher Profile & Photo"
                  >
                    <td className="py-2.5 px-4 font-mono-num text-xs">{t.employeeId}</td>
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <PersonAvatar name={t.fullName} photoUrl={t.photoUrl} size="sm" />
                        <span className="font-semibold">{t.fullName}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-xs">{t.designation}</td>
                    <td className="py-2.5 px-4 text-xs">{t.department}</td>
                    <td className="py-2.5 px-4 text-xs">{t.subjectSpecialty}</td>
                    <td className="py-2.5 px-4 text-xs">
                      {resolveTeacherSectionLabel(t)}
                    </td>
                    <td className="py-2.5 px-4">
                      <StatusLabel tone={t.status === 'Active' ? 'success' : 'warning'} text={t.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {modalTeacher && (
          <TeacherProfileModal
            teacher={modalTeacher}
            onClose={() => setModalTeacher(null)}
            onRemoved={handleTeacherRemoved}
          />
        )}
        {removeTeacherTarget && (
          <RemoveTeacherConfirmModal
            teacher={removeTeacherTarget}
            onClose={() => setRemoveTeacherTarget(null)}
            onRemoved={handleTeacherRemoved}
          />
        )}
      </div>
    );
  }

  if (section === 'add') {
    return (
      <div className="max-w-4xl mx-auto space-y-5">
        {tSavedMsg && (
          <div
            className="rounded-xl border p-4 text-sm font-semibold"
            style={{
              backgroundColor: 'var(--status-success-soft)',
              borderColor: '#B8E0CE',
              color: 'var(--status-success)',
            }}
          >
            {tSavedMsg}
          </div>
        )}
        <form onSubmit={handleAddTeacher} className="surface-card p-6 space-y-5">
          <div className="border-b pb-3" style={{ borderColor: 'var(--border-subtle)' }}>
            <h2 className="text-lg font-semibold" style={{ color: 'var(--text-main)' }}>
              Add Teacher / Faculty Member
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Includes preserved Login ID creation, CNIC, qualification, joining date, salary setup, and documents.
            </p>
          </div>

          <ProfilePhotoPicker
            name={tName || 'New Teacher'}
            photoUrl={tPhoto}
            label="Teacher Profile Photo"
            sampleCategory="teacher"
            variant="form"
            onChange={setTPhoto}
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Full Name *</label>
              <input required value={tName} onChange={(e) => setTName(e.target.value)} className="themed-input w-full px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Department *</label>
              <input required value={tDept} onChange={(e) => setTDept(e.target.value)} className="themed-input w-full px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Subject Specialty *</label>
              <input required value={tSubject} onChange={(e) => setTSubject(e.target.value)} className="themed-input w-full px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Phone *</label>
              <input required value={tPhone} onChange={(e) => setTPhone(e.target.value)} className="themed-input w-full px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Email *</label>
              <input type="email" required value={tEmail} onChange={(e) => setTEmail(e.target.value)} className="themed-input w-full px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Designation *</label>
              <input required value={tDesignation} onChange={(e) => setTDesignation(e.target.value)} className="themed-input w-full px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Employment Type</label>
              <select value={tEmpType} onChange={(e) => setTEmpType(e.target.value as Teacher['employmentType'])} className="themed-input w-full px-3 py-2 text-sm">
                <option value="Full-Time">Full-Time</option>
                <option value="Part-Time">Part-Time</option>
                <option value="Contract">Contract</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Class Teacher Of (Section)</label>
              <select value={tClassOf} onChange={(e) => setTClassOf(e.target.value)} className="themed-input w-full px-3 py-2 text-sm">
                <option value="">None</option>
                {getAllActiveSections(db, currentAcademicYear?.id).map((entry) => {
                  const cur = db.teachers.find((t) => t.id === entry.section.classTeacherId);
                  return (
                    <option key={entry.section.id} value={entry.section.id}>
                      {entry.label}{cur ? ` (currently ${cur.fullName})` : ''}
                    </option>
                  );
                })}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">CNIC Number *</label>
              <input required value={tCnic} onChange={(e) => setTCnic(e.target.value)} placeholder="35202-1234567-1" className="themed-input w-full px-3 py-2 text-sm font-mono-num" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Qualification *</label>
              <input required value={tQual} onChange={(e) => setTQual(e.target.value)} placeholder="e.g. M.Phil Physics" className="themed-input w-full px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Joining Date *</label>
              <input type="date" required value={tJoinDate} onChange={(e) => setTJoinDate(e.target.value)} className="themed-input w-full px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Linked Basic Salary (PKR)</label>
              <input type="number" value={tBasicSalary} onChange={(e) => setTBasicSalary(Number(e.target.value))} className="themed-input w-full px-3 py-2 text-sm font-mono-num" />
            </div>
          </div>

          <div>
            <label
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-[10px] border border-dashed text-xs font-semibold cursor-pointer"
              style={{ borderColor: 'var(--border-control)', color: 'var(--portal-accent)', backgroundColor: 'var(--bg-subtle)' }}
            >
              <FileText className="w-4 h-4" />
              Upload Qualification / CNIC Documents ({tDocs.length} attached)
              <input
                type="file"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) setTDocs((prev) => [...prev, { id: `td-${Date.now()}`, title: f.name, fileName: f.name, uploadedAt: today }]);
                }}
                className="hidden"
              />
            </label>
          </div>

          {/* Preserved Login ID creation */}
          <div
            className="p-4 rounded-xl border grid grid-cols-1 sm:grid-cols-2 gap-4"
            style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
          >
            <div>
              <label className="block text-xs font-semibold mb-1">Teacher Login ID *</label>
              <input
                required
                value={tLoginId}
                onChange={(e) => {
                  setTLoginManual(true);
                  setTLoginId(e.target.value);
                }}
                className="themed-input w-full px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Password *</label>
              <input
                required
                value={tPassword}
                onChange={(e) => {
                  setTLoginManual(true);
                  setTPassword(e.target.value);
                }}
                className="themed-input w-full px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="btn-primary px-5 py-2.5 text-sm font-semibold inline-flex items-center gap-2"
            >
              <UserPlus className="w-4 h-4" />
              Save Teacher &amp; Link Payroll
            </button>
          </div>
        </form>
      </div>
    );
  }

  if (section === 'leave') {
    const filteredReqs = db.leaveRequests.filter(
      (r) => leaveFilter === 'All' || r.status === leaveFilter
    );

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            className="flex items-center gap-1 p-1 rounded-[10px] bg-white border"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <button
              onClick={() => setLeaveTab('requests')}
              className="px-4 py-1.5 rounded-[8px] text-xs font-semibold transition-colors"
              style={
                leaveTab === 'requests'
                  ? { backgroundColor: 'var(--btn-primary-bg)', color: '#FFFFFF' }
                  : { color: 'var(--text-secondary)' }
              }
            >
              Leave Requests ({db.leaveRequests.length})
            </button>
            <button
              onClick={() => setLeaveTab('policies')}
              className="px-4 py-1.5 rounded-[8px] text-xs font-semibold transition-colors"
              style={
                leaveTab === 'policies'
                  ? { backgroundColor: 'var(--btn-primary-bg)', color: '#FFFFFF' }
                  : { color: 'var(--text-secondary)' }
              }
            >
              Leave Policies
            </button>
          </div>

          {leaveTab === 'requests' && (
            <div className="flex flex-wrap gap-2">
              {(['All', 'Pending', 'Approved', 'Rejected'] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setLeaveFilter(f)}
                  className="px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors"
                  style={
                    leaveFilter === f
                      ? { backgroundColor: 'var(--btn-primary-bg)', color: '#FFFFFF', borderColor: 'var(--btn-primary-bg)' }
                      : { backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-control)', color: 'var(--text-secondary)' }
                  }
                >
                  {f}
                </button>
              ))}
              <button
                onClick={() => setNewLeaveOpen(true)}
                className="btn-primary px-3.5 py-1.5 text-xs font-semibold"
              >
                + New Request
              </button>
            </div>
          )}
        </div>

        {leaveTab === 'requests' ? (
          <div className="space-y-4">
            {/* Leave Balance Per Teacher */}
            <div className="surface-card p-4">
              <h3 className="text-xs font-semibold mb-3" style={{ color: 'var(--text-secondary)' }}>
                Teacher Leave Balances · Session {currentAcademicYear?.name}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                {db.teachers.map((t) => {
                  const used = db.leaveRequests
                    .filter((l) => l.requesterId === t.id && l.status === 'Approved')
                    .reduce((s, l) => s + l.days, 0);
                  const totalAllowed = db.leavePolicies.reduce((s, p) => s + p.daysPerYear, 0);
                  return (
                    <div
                      key={t.id}
                      className="p-3 rounded-[10px] border text-xs"
                      style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
                    >
                      <p className="font-semibold truncate">{t.fullName}</p>
                      <p className="font-mono-num mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                        {totalAllowed - used} / {totalAllowed} days left
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {filteredReqs.length === 0 ? (
              <EmptyState title="No leave requests" description="No teacher or parent leave requests match this filter." />
            ) : (
              <div className="space-y-3">
                {filteredReqs.map((r) => (
                  <div
                    key={r.id}
                    className="surface-card p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-semibold text-sm" style={{ color: 'var(--text-main)' }}>
                          {r.requesterName}
                        </span>
                        <span style={{ color: 'var(--text-secondary)' }}>· {r.requesterType} ({r.subLabel})</span>
                        <span className="font-semibold" style={{ color: 'var(--portal-accent)' }}>· {r.leaveType}</span>
                      </div>
                      <p className="text-xs font-mono-num" style={{ color: 'var(--text-secondary)' }}>
                        {r.fromDate} to {r.toDate} ({r.days} day{r.days > 1 ? 's' : ''})
                      </p>
                      <p className="text-xs" style={{ color: 'var(--text-main)' }}>{r.reason}</p>
                      {r.adminComment && (
                        <p className="text-xs italic" style={{ color: 'var(--text-secondary)' }}>Note: {r.adminComment}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {r.status === 'Pending' ? (
                        <>
                          <span className="badge-warning px-2.5 py-1 rounded-full text-[11px] font-semibold">
                            Pending
                          </span>
                          <input
                            value={commentByReq[r.id] || ''}
                            onChange={(e) => setCommentByReq((p) => ({ ...p, [r.id]: e.target.value }))}
                            placeholder="Approval comment..."
                            className="themed-input px-2.5 py-1.5 text-xs w-44"
                          />
                          <button
                            onClick={() => handleLeaveDecision(r.id, 'Approved')}
                            className="btn-success px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Approve
                          </button>
                          <button
                            onClick={() => handleLeaveDecision(r.id, 'Rejected')}
                            className="btn-danger px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Reject
                          </button>
                        </>
                      ) : (
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                            r.status === 'Approved' ? 'badge-success' : 'badge-danger'
                          }`}
                        >
                          {r.status}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          /* Policies Tab */
          <div className="surface-card p-5 space-y-4">
            <h3 className="text-base font-semibold">Annual Leave Policies</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {db.leavePolicies.map((pol) => (
                <div
                  key={pol.id}
                  className="p-4 rounded-xl border space-y-3"
                  style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-subtle)' }}
                >
                  <p className="text-sm font-semibold">{pol.type} Leave</p>
                  <div>
                    <label className="block text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>Days per Year</label>
                    <input
                      type="number"
                      value={pol.daysPerYear}
                      onChange={(e) =>
                        setDb((prev) => ({
                          ...prev,
                          leavePolicies: prev.leavePolicies.map((p) =>
                            p.id === pol.id ? { ...p, daysPerYear: Number(e.target.value) } : p
                          ),
                        }))
                      }
                      className="themed-input w-full px-3 py-1.5 text-sm font-mono-num"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pol.carryForward}
                      onChange={(e) =>
                        setDb((prev) => ({
                          ...prev,
                          leavePolicies: prev.leavePolicies.map((p) =>
                            p.id === pol.id ? { ...p, carryForward: e.target.checked } : p
                          ),
                        }))
                      }
                    />
                    Carry forward unused balance
                  </label>
                </div>
              ))}
            </div>
          </div>
        )}

        <Modal open={newLeaveOpen} onClose={() => setNewLeaveOpen(false)} title="Create Staff Leave Request">
          <form onSubmit={handleCreateLeave} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Teacher</label>
              <select value={nlTeacherId} onChange={(e) => setNlTeacherId(e.target.value)} className="themed-input w-full px-3 py-2 text-sm">
                {db.teachers.map((t) => (
                  <option key={t.id} value={t.id}>{t.fullName}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Type</label>
                <select value={nlType} onChange={(e) => setNlType(e.target.value as 'Casual' | 'Sick' | 'Annual')} className="themed-input w-full px-3 py-2 text-sm">
                  <option value="Casual">Casual</option>
                  <option value="Sick">Sick</option>
                  <option value="Annual">Annual</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">From</label>
                <input type="date" value={nlFrom} onChange={(e) => setNlFrom(e.target.value)} className="themed-input w-full px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">To</label>
                <input type="date" value={nlTo} onChange={(e) => setNlTo(e.target.value)} className="themed-input w-full px-3 py-2 text-sm" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Reason</label>
              <textarea rows={2} required value={nlReason} onChange={(e) => setNlReason(e.target.value)} className="themed-input w-full px-3 py-2 text-sm" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setNewLeaveOpen(false)} className="btn-secondary px-4 py-2 text-xs font-semibold">Cancel</button>
              <button type="submit" className="btn-primary px-4 py-2 text-xs font-semibold">Submit</button>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  if (section === 'attendance') {
    const dayRecords = db.teacherAttendance.filter((a) => a.date === attDate);
    const presentCnt = dayRecords.filter((a) => a.status === 'Present').length;
    const lateCnt = dayRecords.filter((a) => a.status === 'Late').length;
    const leaveCnt = dayRecords.filter((a) => a.status === 'On Leave').length;

    return (
      <div className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="surface-card p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em]" style={{ color: 'var(--text-secondary)' }}>Present</p>
            <p className="text-2xl font-bold font-mono-num mt-1" style={{ color: 'var(--status-success)' }}>{presentCnt}</p>
          </div>
          <div className="surface-card p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em]" style={{ color: 'var(--text-secondary)' }}>Late Check-In</p>
            <p className="text-2xl font-bold font-mono-num mt-1" style={{ color: 'var(--status-warning)' }}>{lateCnt}</p>
          </div>
          <div className="surface-card p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em]" style={{ color: 'var(--text-secondary)' }}>On Leave</p>
            <p className="text-2xl font-bold font-mono-num mt-1" style={{ color: 'var(--status-danger)' }}>{leaveCnt}</p>
          </div>
        </div>

        <div className="surface-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              className="flex gap-1.5 p-1 rounded-[10px] border"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
            >
              <button
                onClick={() => setAttView('daily')}
                className="px-3 py-1 rounded-[8px] text-xs font-semibold transition-colors"
                style={
                  attView === 'daily'
                    ? { backgroundColor: 'var(--btn-primary-bg)', color: '#FFFFFF' }
                    : { color: 'var(--text-secondary)' }
                }
              >
                Daily Check-In Log
              </button>
              <button
                onClick={() => setAttView('monthly')}
                className="px-3 py-1 rounded-[8px] text-xs font-semibold transition-colors"
                style={
                  attView === 'monthly'
                    ? { backgroundColor: 'var(--btn-primary-bg)', color: '#FFFFFF' }
                    : { color: 'var(--text-secondary)' }
                }
              >
                Monthly Report
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={attDate}
                onChange={(e) => setAttDate(e.target.value)}
                className="themed-input px-3 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  if (attView === 'daily') {
                    void exportTablePDF({
                      filename: `teacher_attendance_daily_${attDate}`,
                      school: db.settings,
                      title: 'FACULTY DAILY ATTENDANCE',
                      subtitle: `Date: ${attDate} · Present: ${presentCnt} · Late: ${lateCnt} · On Leave: ${leaveCnt}`,
                      headers: ['Employee ID', 'Name', 'Role', 'Check-In Time', 'Status'],
                      rows: db.teachers.map((t) => {
                        const rec = dayRecords.find((a) => a.teacherId === t.id);
                        return [t.employeeId, t.fullName, t.designation, rec?.checkInTime || '07:45', rec?.status || 'Present'];
                      }),
                    });
                  } else {
                    void exportTablePDF({
                      filename: `teacher_attendance_monthly_${attDate.slice(0, 7)}`,
                      school: db.settings,
                      title: 'FACULTY MONTHLY ATTENDANCE SUMMARY',
                      subtitle: `Month Cycle: ${attDate.slice(0, 7)}`,
                      headers: ['Employee ID', 'Teacher', 'Working Days', 'Present Days', 'Attendance %'],
                      rows: db.teachers.map((t, i) => {
                        const pct = 96 - i * 2;
                        return [t.employeeId, t.fullName, 24, Math.round((24 * pct) / 100), `${pct}%`];
                      }),
                    });
                  }
                }}
                className="btn-primary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                Download PDF
              </button>
              <button
                type="button"
                onClick={() =>
                  exportToCSV(
                    `teacher_attendance_${attDate}`,
                    ['Employee ID', 'Name', 'Role', 'Check-In Time', 'Status'],
                    db.teachers.map((t) => {
                      const rec = dayRecords.find((a) => a.teacherId === t.id);
                      return [t.employeeId, t.fullName, t.designation, rec?.checkInTime || '07:45', rec?.status || 'Present'];
                    })
                  )
                }
                className="btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
            </div>
          </div>

          {attView === 'daily' ? (
            <div className="overflow-x-auto rounded-lg border" style={{ borderColor: 'var(--border-subtle)' }}>
              <table className="w-full text-sm">
                <thead>
                  <tr className="table-header-row text-left text-xs font-semibold">
                    <th className="py-2.5 px-4">Employee ID</th>
                    <th className="py-2.5 px-4">Name</th>
                    <th className="py-2.5 px-4">Role</th>
                    <th className="py-2.5 px-4">Check-In Time</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4">Manual Edit</th>
                  </tr>
                </thead>
                <tbody>
                  {db.teachers.map((t) => {
                    const rec = dayRecords.find((a) => a.teacherId === t.id);
                    const st = rec?.status || 'Present';
                    return (
                      <tr key={t.id} className="table-body-row">
                        <td className="py-2.5 px-4 font-mono-num text-xs">{t.employeeId}</td>
                        <td className="py-2.5 px-4">
                          <div className="flex items-center gap-2.5">
                            <PersonAvatar name={t.fullName} photoUrl={t.photoUrl} size="sm" />
                            <span className="font-semibold">{t.fullName}</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-4 text-xs">{t.designation}</td>
                        <td className="py-2.5 px-4 font-mono-num text-xs">{rec?.checkInTime || '07:45'}</td>
                        <td className="py-2.5 px-4">
                          <StatusLabel
                            tone={st === 'Present' ? 'success' : st === 'Late' ? 'warning' : 'danger'}
                            text={st}
                          />
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="flex gap-1.5">
                            {(['Present', 'Late', 'On Leave'] as const).map((opt) => (
                              <button
                                key={opt}
                                onClick={() => handleEditTeacherAtt(t.id, opt)}
                                className="px-2.5 py-1 rounded-[8px] text-[11px] font-semibold border transition-colors"
                                style={
                                  st === opt
                                    ? opt === 'Present'
                                      ? { backgroundColor: 'var(--btn-success-bg)', color: '#FFFFFF', borderColor: 'transparent' }
                                      : opt === 'Late'
                                      ? { backgroundColor: 'var(--status-warning-soft)', color: 'var(--status-warning)', borderColor: '#EBD39D' }
                                      : { backgroundColor: 'var(--status-danger)', color: '#FFFFFF', borderColor: 'transparent' }
                                    : { borderColor: 'var(--border-control)', color: 'var(--text-secondary)' }
                                }
                              >
                                {opt}
                              </button>
                            ))}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border" style={{ borderColor: 'var(--border-subtle)' }}>
              <table className="w-full text-sm">
                <thead>
                  <tr className="table-header-row text-left text-xs font-semibold">
                    <th className="py-2.5 px-4">Employee ID</th>
                    <th className="py-2.5 px-4">Teacher</th>
                    <th className="py-2.5 px-4">Working Days</th>
                    <th className="py-2.5 px-4">Present</th>
                    <th className="py-2.5 px-4">Attendance %</th>
                  </tr>
                </thead>
                <tbody>
                  {db.teachers.map((t, i) => {
                    const pct = 96 - i * 2;
                    return (
                      <tr key={t.id} className="table-body-row">
                        <td className="py-2.5 px-4 font-mono-num text-xs">{t.employeeId}</td>
                        <td className="py-2.5 px-4">
                          <div className="flex items-center gap-2.5">
                            <PersonAvatar name={t.fullName} photoUrl={t.photoUrl} size="sm" />
                            <span className="font-semibold">{t.fullName}</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-4 font-mono-num">24</td>
                        <td className="py-2.5 px-4 font-mono-num">{Math.round((24 * pct) / 100)}</td>
                        <td className="py-2.5 px-4 font-mono-num font-bold" style={{ color: 'var(--portal-accent)' }}>{pct}%</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (section === 'efficiency') {
    const avgRating =
      db.teachers.reduce((s, t) => s + t.rating, 0) / Math.max(db.teachers.length, 1);
    const avgResults =
      db.teachers.reduce((s, t) => s + t.resultsAverage, 0) / Math.max(db.teachers.length, 1);
    const totalPeriods = db.teachers.reduce((s, t) => s + t.periodsPerWeek, 0);

    return (
      <div className="space-y-5">
        {/* 3-Metric Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="surface-card p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em]" style={{ color: 'var(--text-secondary)' }}>
              Faculty Efficiency Index
            </p>
            <p className="text-2xl font-bold font-mono-num mt-1" style={{ color: 'var(--text-main)' }}>
              {avgRating.toFixed(2)} <span className="text-sm font-normal text-[var(--text-secondary)]">/ 5.0</span>
            </p>
          </div>
          <div className="surface-card p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em]" style={{ color: 'var(--text-secondary)' }}>
              Results Average
            </p>
            <p className="text-2xl font-bold font-mono-num mt-1" style={{ color: 'var(--status-success)' }}>
              {avgResults.toFixed(1)}%
            </p>
          </div>
          <div className="surface-card p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em]" style={{ color: 'var(--text-secondary)' }}>
              Weekly Teaching Load
            </p>
            <p className="text-2xl font-bold font-mono-num mt-1" style={{ color: 'var(--text-main)' }}>
              {totalPeriods} <span className="text-sm font-normal text-[var(--text-secondary)]">periods</span>
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 surface-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="section-title">Performance &amp; Score Breakdown</h3>
              <Star className="w-4 h-4" style={{ color: 'var(--portal-accent)' }} />
            </div>

            <div className="space-y-3">
              {db.teachers.map((t, i) => {
                const effPct = Math.round((t.rating / 5) * 100);
                return (
                  <div key={t.id} className="p-3.5 rounded-[10px] border border-[var(--border-subtle)] bg-white space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div>
                        <span className="font-semibold text-sm text-[var(--text-main)]">{t.fullName}</span>
                        <span className="ml-2 text-[var(--text-secondary)]">· {t.department}</span>
                      </div>
                      <div className="flex items-center gap-4 font-mono-num">
                        <span>Att: <strong>{96 - i * 2}%</strong></span>
                        <span>Periods: <strong>{t.periodsPerWeek}</strong></span>
                        <span>Results: <strong>{t.resultsAverage}%</strong></span>
                        <span className="font-bold text-[var(--portal-accent)]">{t.rating.toFixed(2)}/5</span>
                      </div>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-[var(--bg-table-head)] overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${effPct}%`, backgroundColor: 'var(--gauge-green)' }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <form onSubmit={handleSubmitEvaluation} className="lg:col-span-4 surface-card p-5 space-y-4 h-fit">
            <h3 className="section-title">Faculty Evaluation Form</h3>
            {evalSaved && (
              <p
                className="text-xs font-semibold p-2.5 rounded-[10px]"
                style={{ backgroundColor: 'var(--status-success-soft)', color: 'var(--status-success)' }}
              >
                {evalSaved}
              </p>
            )}
            <div>
              <label className="block text-xs font-semibold mb-1">Teacher</label>
              <select value={evalTeacherId} onChange={(e) => setEvalTeacherId(e.target.value)} className="themed-input w-full px-3 py-2 text-sm">
                {db.teachers.map((t) => (
                  <option key={t.id} value={t.id}>{t.fullName}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Overall Score (1.0 - 5.0)</label>
              <input type="number" step="0.05" min="1" max="5" value={evalRating} onChange={(e) => setEvalRating(Number(e.target.value))} className="themed-input w-full px-3 py-2 text-sm font-mono-num" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Student Feedback Score (1.0 - 5.0)</label>
              <input type="number" step="0.05" min="1" max="5" value={evalFeedback} onChange={(e) => setEvalFeedback(Number(e.target.value))} className="themed-input w-full px-3 py-2 text-sm font-mono-num" />
            </div>
            <button type="submit" className="btn-primary w-full py-2.5 text-xs font-semibold">
              Save Evaluation
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Teacher Meeting — Horizontal inline bar above stacked meeting cards
  return (
    <div className="space-y-5">
      <form onSubmit={handleScheduleMeeting} className="surface-card p-5 space-y-3">
        <h3 className="section-title flex items-center gap-2">
          <CalendarDays className="w-4 h-4" style={{ color: 'var(--portal-accent)' }} />
          Schedule Meeting
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
          <div className="lg:col-span-2">
            <label className="block text-xs font-semibold mb-1">Meeting Title *</label>
            <input required value={mTitle} onChange={(e) => setMTitle(e.target.value)} placeholder="e.g. Term Exam Preparation" className="themed-input w-full px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Date</label>
            <input type="date" value={mDate} onChange={(e) => setMDate(e.target.value)} className="themed-input w-full px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Time</label>
            <input type="time" value={mTime} onChange={(e) => setMTime(e.target.value)} className="themed-input w-full px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Venue</label>
            <input value={mVenue} onChange={(e) => setMVenue(e.target.value)} placeholder="Conference Room" className="themed-input w-full px-3 py-2 text-sm" />
          </div>
          <button type="submit" className="btn-primary w-full py-2.5 px-4 text-xs font-semibold inline-flex items-center justify-center gap-1.5">
            <Bell className="w-3.5 h-3.5" />
            Schedule Meeting
          </button>
        </div>
        <input
          value={mAgenda}
          onChange={(e) => setMAgenda(e.target.value)}
          placeholder="Meeting agenda & discussion points..."
          className="themed-input w-full px-3 py-2 text-sm"
        />
      </form>

      <div className="space-y-3">
        {db.meetings.map((m) => (
          <div key={m.id} className="surface-card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-base font-semibold">{m.title}</h4>
                <p className="text-xs font-mono-num" style={{ color: 'var(--text-secondary)' }}>
                  {m.date} at {m.time} · {m.venue}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <StatusLabel tone={m.status === 'Completed' ? 'success' : 'info'} text={m.status} />
                <button
                  onClick={() =>
                    setDb((prev) => ({
                      ...prev,
                      meetings: prev.meetings.map((x) =>
                        x.id === m.id ? { ...x, status: x.status === 'Completed' ? 'Scheduled' : 'Completed' } : x
                      ),
                    }))
                  }
                  className="btn-secondary px-3 py-1 text-xs font-semibold"
                >
                  {m.status === 'Completed' ? 'Reopen' : 'Complete'}
                </button>
              </div>
            </div>
            {m.agenda && <p className="text-xs" style={{ color: 'var(--text-main)' }}>{m.agenda}</p>}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>Invited Faculty:</span>
              <div className="flex items-center -space-x-1.5">
                {db.teachers.filter((t) => t.status !== 'Archived').slice(0, 6).map((t) => (
                  <div key={t.id} title={t.fullName}>
                    <PersonAvatar name={t.fullName} photoUrl={t.photoUrl} size="xs" />
                  </div>
                ))}
              </div>
            </div>
            <div className="pt-2 border-t space-y-2" style={{ borderColor: 'var(--border-subtle)' }}>
              <label className="block text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>
                Minutes of Meeting
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  value={minutesDraft[m.id] ?? m.minutes}
                  onChange={(e) => setMinutesDraft((p) => ({ ...p, [m.id]: e.target.value }))}
                  placeholder="Record decisions and action items..."
                  className="themed-input flex-1 px-3 py-2 text-xs"
                />
                <button
                  onClick={() => {
                    const text = minutesDraft[m.id] ?? m.minutes;
                    setDb((prev) => ({
                      ...prev,
                      meetings: prev.meetings.map((x) =>
                        x.id === m.id ? { ...x, minutes: text, status: 'Completed' } : x
                      ),
                    }));
                    logActivity('Meeting Minutes Saved', `Completed meeting "${m.title}"`);
                  }}
                  className="btn-primary px-3.5 py-2 text-xs font-semibold shrink-0"
                >
                  Save Minutes
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
