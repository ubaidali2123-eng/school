import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRightLeft,
  ArrowUpRight,
  Download,
  Edit3,
  GitMerge,
  ListOrdered,
  Plus,
  Printer,
  Split,
  Trash2,
  UserMinus,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { ClassSection, Student, Teacher } from '../../types/school';
import {
  computeGradeAndGPA,
  exportToCSV,
  exportToExcelXLS,
  formatPKR,
  todayISO,
} from '../../utils/formatters';
import { formatClassSection, getSectionStudents } from '../../utils/sections';
import { EmptyState, Modal, StatusLabel } from '../../components/CommonUI';
import { PersonAvatar } from '../../components/Avatar';
import { StudentProfileModal, TeacherProfileModal } from '../../components/PersonProfileModals';
import { exportTablePDF } from '../../utils/pdfExporter';
import {
  AssignRollNumbersModal,
  DivideSectionModal,
  MergeSectionModal,
  MoveStudentsModal,
  PromoteSectionModal,
  SectionAddStudentModal,
} from './SectionOperationsModals';

type SectionTab =
  | 'Students'
  | 'Subjects and Teachers'
  | 'Timetable'
  | 'Attendance'
  | 'Fee'
  | 'Results'
  | 'Homework'
  | 'Notices';

interface SectionDetailPageProps {
  sectionId: string;
  onBack: () => void;
  onSelectSection: (nextSectionId: string) => void;
  onEditSection: (sec: ClassSection) => void;
  onRemoveSection: (sec: ClassSection) => void;
}

export const SectionDetailPage: React.FC<SectionDetailPageProps> = ({
  sectionId,
  onBack,
  onSelectSection,
  onEditSection,
  onRemoveSection,
}) => {
  const { db, setDb, session, hasPermission, currentAcademicYear, logActivity } = useSchool();
  const canManage =
    session?.portal === 'admin' &&
    (hasPermission('manage_students') || hasPermission('manage_academics'));

  const [activeTab, setActiveTab] = useState<SectionTab>('Students');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [moveOpen, setMoveOpen] = useState(false);
  const [movePreselected, setMovePreselected] = useState<string[] | undefined>(undefined);
  const [rollOpen, setRollOpen] = useState(false);
  const [mergeOpen, setMergeOpen] = useState(false);
  const [divideOpen, setDivideOpen] = useState(false);
  const [promoteOpen, setPromoteOpen] = useState(false);
  const [addStudentOpen, setAddStudentOpen] = useState(false);
  const [printExportOpen, setPrintExportOpen] = useState(false);
  const [removeStudentTarget, setRemoveStudentTarget] = useState<Student | null>(null);

  const [profileStudent, setProfileStudent] = useState<Student | null>(null);
  const [profileTeacher, setProfileTeacher] = useState<Teacher | null>(null);

  const section = (db.sections || []).find((s) => s.id === sectionId);
  const cls = section ? db.classes.find((c) => c.id === section.classId) : undefined;
  const today = todayISO();

  const students = useMemo(() => {
    if (!section) return [];
    return getSectionStudents(db, section.classId, section.name);
  }, [db, section]);

  if (!section || !cls) {
    return (
      <EmptyState
        title="Section not found"
        description="This section may have been permanently removed."
        actionLabel="Back to Classes"
        onAction={onBack}
      />
    );
  }

  const displayName = formatClassSection(cls.name, section.name);
  const classTeacher = db.teachers.find((t) => t.id === section.classTeacherId);
  const boys = students.filter((s) => s.gender === 'Male').length;
  const girls = students.filter((s) => s.gender === 'Female').length;
  const capacityLeft = Math.max(0, section.capacity - students.length);

  const studentIdSet = new Set(students.map((s) => s.id));
  const sectionAttAll = db.studentAttendance.filter((a) => studentIdSet.has(a.studentId));
  const todayAttRecs = sectionAttAll.filter((a) => a.date === today);
  const todayPresentCount = todayAttRecs.filter(
    (a) => a.status === 'Present' || a.status === 'Late'
  ).length;
  const todayAttPct =
    todayAttRecs.length > 0 ? Math.round((todayPresentCount / todayAttRecs.length) * 100) : null;

  const priorDates = Array.from(
    new Set(sectionAttAll.filter((a) => a.date < today).map((a) => a.date))
  ).sort((a, b) => b.localeCompare(a));
  const prevAttRecs =
    priorDates.length > 0 ? sectionAttAll.filter((a) => a.date === priorDates[0]) : [];
  const prevPresentCount = prevAttRecs.filter(
    (a) => a.status === 'Present' || a.status === 'Late'
  ).length;
  const prevAttPct =
    prevAttRecs.length > 0 ? Math.round((prevPresentCount / prevAttRecs.length) * 100) : null;
  const attDelta =
    todayAttPct !== null && prevAttPct !== null ? todayAttPct - prevAttPct : null;

  const sectionFees = db.fees.filter((f) => studentIdSet.has(f.studentId));
  const pendingFees = sectionFees.filter((f) => f.status !== 'Paid');
  const pendingFeeAmount = pendingFees.reduce(
    (sum, f) => sum + Math.max(0, f.totalAmount - f.paidAmount),
    0
  );

  const sectionTimetable = db.timetable.filter(
    (t) => t.classId === section.classId && (!t.section || t.section === section.name)
  );
  const sectionMarks = db.examMarks.filter((m) => studentIdSet.has(m.studentId));
  const sectionHomework = db.homeworkDigests.filter(
    (h) => h.classId === section.classId && (!h.section || h.section === section.name)
  );
  const sectionNotices = db.notices.filter(
    (n) => n.audience === 'All' || n.audience === section.classId || n.audience === section.id
  );

  const getStudentAttendancePct = (studentId: string) => {
    const recs = sectionAttAll.filter((a) => a.studentId === studentId);
    if (recs.length === 0) return '—';
    const pres = recs.filter((a) => a.status === 'Present' || a.status === 'Late').length;
    return `${Math.round((pres / recs.length) * 100)}%`;
  };

  const getStudentFeeStatus = (studentId: string): 'Paid' | 'Partial' | 'Pending' | 'No Challan' => {
    const recs = sectionFees.filter((f) => f.studentId === studentId);
    if (recs.length === 0) return 'No Challan';
    if (recs.some((f) => f.status === 'Pending')) return 'Pending';
    if (recs.some((f) => f.status === 'Partial')) return 'Partial';
    return 'Paid';
  };

  const handleConfirmRemoveStudentFromSection = () => {
    if (!removeStudentTarget || !canManage) return;
    setDb((prev) => {
      const updated = prev.students.map((s) =>
        s.id === removeStudentTarget.id
          ? { ...s, section: '', rollNo: '', status: 'Withdrawn' as const }
          : s
      );
      let roll = 1;
      const renumbered = updated.map((s) => {
        if (s.classId === section.classId && s.section === section.name) {
          const r = String(roll).padStart(2, '0');
          roll += 1;
          return { ...s, rollNo: r };
        }
        return s;
      });
      return { ...prev, students: renumbered };
    });
    logActivity(
      'Removed Student from Section',
      `Removed ${removeStudentTarget.fullName} (Roll #${removeStudentTarget.rollNo}) from ${displayName}`
    );
    setSelectedStudentIds((prev) => prev.filter((id) => id !== removeStudentTarget.id));
    setRemoveStudentTarget(null);
  };

  const exportRows = students.map((s) => [s.rollNo, s.fullName, s.fatherName, s.contact]);

  const tabs: SectionTab[] = [
    'Students',
    'Subjects and Teachers',
    'Timetable',
    'Attendance',
    'Fee',
    'Results',
    'Homework',
    'Notices',
  ];

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="surface-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="text-xs font-semibold hover:underline mb-1 inline-flex items-center gap-1"
            style={{ color: 'var(--portal-accent)' }}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Classes & Sections
          </button>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-xl font-semibold" style={{ color: 'var(--text-main)' }}>
              {displayName}
            </h2>
            <StatusLabel
              tone={section.status === 'Active' ? 'success' : 'warning'}
              text={section.status}
            />
          </div>
          <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
            Session {section.academicYearName || currentAcademicYear?.name || db.settings.academicSessionLabel} · Room{' '}
            {section.room || 'TBA'} · {section.medium} Medium
            {section.shift ? ` · ${section.shift} Shift` : ''} · Capacity {students.length}/{section.capacity}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canManage && (
            <>
              <button
                type="button"
                onClick={() => setRollOpen(true)}
                className="btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <ListOrdered className="w-3.5 h-3.5" />
                Assign Roll Numbers
              </button>
              <button
                type="button"
                onClick={() => {
                  setMovePreselected(undefined);
                  setMoveOpen(true);
                }}
                disabled={students.length === 0}
                className="btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-40"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
                Move Students
              </button>
              <button
                type="button"
                onClick={() => setMergeOpen(true)}
                className="btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <GitMerge className="w-3.5 h-3.5" />
                Merge
              </button>
              <button
                type="button"
                onClick={() => setDivideOpen(true)}
                disabled={students.length < 2}
                className="btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-40"
              >
                <Split className="w-3.5 h-3.5" />
                Divide
              </button>
              <button
                type="button"
                onClick={() => setPromoteOpen(true)}
                disabled={students.length === 0}
                className="btn-primary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-40"
              >
                <ArrowUpRight className="w-3.5 h-3.5" />
                Promote
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setPrintExportOpen(true)}
            className="btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" />
            Print / Export
          </button>
          {canManage && (
            <>
              <button
                type="button"
                onClick={() => onEditSection(section)}
                className="btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit
              </button>
              <button
                type="button"
                onClick={() => onRemoveSection(section)}
                className="btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1"
                style={{ color: 'var(--status-danger)' }}
              >
                <Trash2 className="w-3.5 h-3.5" />
                Archive / Remove
              </button>
            </>
          )}
        </div>
      </div>

      {/* 5 Number Tiles (No Charts / Graphs) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="surface-card p-4">
          <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            Students
          </p>
          <p className="text-2xl font-bold font-mono-num mt-1" style={{ color: 'var(--text-main)' }}>
            {students.length} <span className="text-sm font-normal text-[var(--text-secondary)]">/ {section.capacity}</span>
          </p>
          <p className="text-[11px] mt-1" style={{ color: capacityLeft > 0 ? 'var(--status-success)' : 'var(--status-danger)' }}>
            {capacityLeft} seats left
          </p>
        </div>

        <div className="surface-card p-4">
          <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            Boys / Girls
          </p>
          <p className="text-2xl font-bold font-mono-num mt-1" style={{ color: 'var(--text-main)' }}>
            {boys} <span className="text-sm font-normal text-[var(--text-secondary)]">/</span> {girls}
          </p>
          <p className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>
            {boys} Boys · {girls} Girls
          </p>
        </div>

        <div className="surface-card p-4">
          <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            Class Teacher
          </p>
          {classTeacher ? (
            <button
              type="button"
              onClick={() => setProfileTeacher(classTeacher)}
              className="mt-1.5 flex items-center gap-2 text-left hover:underline"
            >
              <PersonAvatar name={classTeacher.fullName} photoUrl={classTeacher.photoUrl} size="xs" />
              <span className="text-sm font-semibold truncate" style={{ color: 'var(--portal-accent)' }}>
                {classTeacher.fullName}
              </span>
            </button>
          ) : (
            <p className="text-sm font-semibold mt-2" style={{ color: 'var(--text-secondary)' }}>
              Unassigned
            </p>
          )}
          <p className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>
            {classTeacher ? classTeacher.subjectSpecialty : 'Assign in Edit Section'}
          </p>
        </div>

        <div className="surface-card p-4">
          <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            Today&apos;s Attendance
          </p>
          <div className="flex items-baseline gap-2 mt-1">
            <p className="text-2xl font-bold font-mono-num" style={{ color: 'var(--text-main)' }}>
              {todayAttPct !== null ? `${todayAttPct}%` : '—'}
            </p>
            {attDelta !== null && (
              <span
                className="text-xs font-semibold font-mono-num"
                style={{ color: attDelta >= 0 ? 'var(--status-success)' : 'var(--status-danger)' }}
              >
                {attDelta >= 0 ? `▲ ${attDelta}%` : `▼ ${Math.abs(attDelta)}%`}
              </span>
            )}
          </div>
          <p className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>
            {todayAttRecs.length > 0
              ? `${todayPresentCount}/${todayAttRecs.length} present today`
              : 'Not marked today'}
          </p>
        </div>

        <div className="surface-card p-4">
          <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            Pending Fee
          </p>
          <p
            className="text-2xl font-bold font-mono-num mt-1"
            style={{ color: pendingFeeAmount > 0 ? 'var(--status-danger)' : 'var(--status-success)' }}
          >
            {formatPKR(pendingFeeAmount)}
          </p>
          <p className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>
            {pendingFees.length} pending challan(s)
          </p>
        </div>
      </div>

      {/* 8 Section Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {tabs.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`px-3.5 py-2 rounded-[10px] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              activeTab === tab ? '' : 'border bg-white hover:bg-[#F9F9F7]'
            }`}
            style={
              activeTab === tab
                ? { backgroundColor: 'var(--btn-primary-bg)', color: '#FFFFFF' }
                : { borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }
            }
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Tab Body */}
      <div className="surface-card p-5">
        {activeTab === 'Students' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                Enrolled in {displayName}: <strong style={{ color: 'var(--text-main)' }}>{students.length}</strong> / {section.capacity}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {canManage && selectedStudentIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setMovePreselected(selectedStudentIds);
                      setMoveOpen(true);
                    }}
                    className="btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <ArrowRightLeft className="w-3.5 h-3.5" />
                    Move Selected ({selectedStudentIds.length})
                  </button>
                )}
                {canManage && (
                  <button
                    type="button"
                    onClick={() => setAddStudentOpen(true)}
                    className="btn-primary px-3.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Student
                  </button>
                )}
              </div>
            </div>

            {students.length === 0 ? (
              <EmptyState
                title={`No students in ${displayName}`}
                description="Add a new student directly into this section or move students from another section."
                actionLabel={canManage ? '+ Add Student' : undefined}
                onAction={canManage ? () => setAddStudentOpen(true) : undefined}
              />
            ) : (
              <div className="overflow-x-auto rounded-lg border" style={{ borderColor: 'var(--border-subtle)' }}>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="table-header-row text-left text-xs font-semibold">
                      {canManage && (
                        <th className="py-2.5 px-3 w-9">
                          <input
                            type="checkbox"
                            aria-label="Select all section students"
                            checked={selectedStudentIds.length === students.length && students.length > 0}
                            onChange={(e) =>
                              setSelectedStudentIds(e.target.checked ? students.map((s) => s.id) : [])
                            }
                          />
                        </th>
                      )}
                      <th className="py-2.5 px-3">Roll No.</th>
                      <th className="py-2.5 px-3">Photo</th>
                      <th className="py-2.5 px-3">Name</th>
                      <th className="py-2.5 px-3">Father&apos;s Name</th>
                      <th className="py-2.5 px-3">Attendance %</th>
                      <th className="py-2.5 px-3">Fee Status</th>
                      {canManage && <th className="py-2.5 px-3 text-right">Actions</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {students.map((s) => {
                      const feeStat = getStudentFeeStatus(s.id);
                      const checked = selectedStudentIds.includes(s.id);
                      return (
                        <tr key={s.id} className="table-body-row">
                          {canManage && (
                            <td className="py-2.5 px-3">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setSelectedStudentIds((prev) =>
                                    checked ? prev.filter((x) => x !== s.id) : [...prev, s.id]
                                  )
                                }
                              />
                            </td>
                          )}
                          <td className="py-2.5 px-3 font-mono-num font-semibold">{s.rollNo || '—'}</td>
                          <td className="py-2.5 px-3">
                            <PersonAvatar name={s.fullName} photoUrl={s.photoUrl} size="xs" />
                          </td>
                          <td className="py-2.5 px-3">
                            <button
                              type="button"
                              onClick={() => setProfileStudent(s)}
                              className="font-semibold hover:underline text-left"
                              style={{ color: 'var(--text-main)' }}
                            >
                              {s.fullName}
                            </button>
                            <div className="text-[11px] font-mono-num" style={{ color: 'var(--text-secondary)' }}>
                              {s.admissionNo}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-xs">{s.fatherName}</td>
                          <td className="py-2.5 px-3 font-mono-num font-semibold" style={{ color: 'var(--portal-accent)' }}>
                            {getStudentAttendancePct(s.id)}
                          </td>
                          <td className="py-2.5 px-3">
                            <StatusLabel
                              tone={
                                feeStat === 'Paid'
                                  ? 'success'
                                  : feeStat === 'Pending'
                                  ? 'danger'
                                  : feeStat === 'Partial'
                                  ? 'warning'
                                  : 'neutral'
                              }
                              text={feeStat}
                            />
                          </td>
                          {canManage && (
                            <td className="py-2.5 px-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setMovePreselected([s.id]);
                                    setMoveOpen(true);
                                  }}
                                  className="px-2 py-1 rounded-[8px] text-xs font-semibold hover:bg-black/5"
                                  style={{ color: 'var(--portal-accent)' }}
                                >
                                  Move
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setRemoveStudentTarget(s)}
                                  className="px-2 py-1 rounded-[8px] text-xs font-semibold hover:bg-black/5 inline-flex items-center gap-1"
                                  style={{ color: 'var(--status-danger)' }}
                                >
                                  <UserMinus className="w-3.5 h-3.5" />
                                  Remove from section
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'Subjects and Teachers' && (
          <div className="overflow-x-auto rounded-lg border" style={{ borderColor: 'var(--border-subtle)' }}>
            <table className="w-full text-sm">
              <thead>
                <tr className="table-header-row text-left text-xs font-semibold">
                  <th className="py-2.5 px-4">Subject</th>
                  <th className="py-2.5 px-4">Assigned Teacher</th>
                  <th className="py-2.5 px-4">Lectures / Week</th>
                </tr>
              </thead>
              <tbody>
                {cls.subjects.map((sub) => {
                  const tObj = db.teachers.find((t) => t.id === sub.teacherId);
                  return (
                    <tr key={sub.id} className="table-body-row">
                      <td className="py-2.5 px-4 font-semibold">{sub.subjectName}</td>
                      <td className="py-2.5 px-4">
                        {tObj ? (
                          <button
                            type="button"
                            onClick={() => setProfileTeacher(tObj)}
                            className="inline-flex items-center gap-2 hover:underline"
                          >
                            <PersonAvatar name={tObj.fullName} photoUrl={tObj.photoUrl} size="xs" />
                            <span>{tObj.fullName}</span>
                          </button>
                        ) : (
                          'Unassigned'
                        )}
                      </td>
                      <td className="py-2.5 px-4 font-mono-num">{sub.lecturesPerWeek}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'Timetable' &&
          (sectionTimetable.length === 0 ? (
            <EmptyState
              title={`No timetable slots for ${displayName}`}
              description="Assign periods for this section under Academic > Time Table."
            />
          ) : (
            <div className="overflow-x-auto rounded-lg border" style={{ borderColor: 'var(--border-subtle)' }}>
              <table className="w-full text-sm">
                <thead>
                  <tr className="table-header-row text-left text-xs font-semibold">
                    <th className="py-2.5 px-4">Day</th>
                    <th className="py-2.5 px-4">Period</th>
                    <th className="py-2.5 px-4">Subject</th>
                    <th className="py-2.5 px-4">Teacher</th>
                    <th className="py-2.5 px-4">Room</th>
                  </tr>
                </thead>
                <tbody>
                  {sectionTimetable.map((slot) => (
                    <tr key={slot.id} className="table-body-row">
                      <td className="py-2.5 px-4 font-medium">{slot.day}</td>
                      <td className="py-2.5 px-4 font-mono-num">
                        {slot.startTime}–{slot.endTime}
                      </td>
                      <td className="py-2.5 px-4">{slot.subject}</td>
                      <td className="py-2.5 px-4">
                        {db.teachers.find((t) => t.id === slot.teacherId)?.fullName || 'TBA'}
                      </td>
                      <td className="py-2.5 px-4">{slot.room}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}

        {activeTab === 'Attendance' && (
          <div className="space-y-3">
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Today ({today}): {todayPresentCount} present/late out of {todayAttRecs.length} marked in {displayName}.
            </p>
            {sectionAttAll.length === 0 ? (
              <EmptyState
                title="No attendance records yet"
                description="Mark attendance in the Attendance page for this section."
              />
            ) : (
              <div className="overflow-x-auto rounded-lg border" style={{ borderColor: 'var(--border-subtle)' }}>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="table-header-row text-left text-xs font-semibold">
                      <th className="py-2.5 px-4">Date</th>
                      <th className="py-2.5 px-4">Student</th>
                      <th className="py-2.5 px-4">Source</th>
                      <th className="py-2.5 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sectionAttAll.slice(0, 40).map((a) => (
                      <tr key={a.id} className="table-body-row">
                        <td className="py-2.5 px-4 font-mono-num text-xs">{a.date}</td>
                        <td className="py-2.5 px-4 font-medium">
                          {db.students.find((s) => s.id === a.studentId)?.fullName || 'Student'}
                        </td>
                        <td className="py-2.5 px-4 text-xs" style={{ color: 'var(--text-secondary)' }}>
                          {a.source}
                        </td>
                        <td className="py-2.5 px-4">
                          <StatusLabel
                            tone={a.status === 'Present' ? 'success' : a.status === 'Absent' ? 'danger' : 'warning'}
                            text={a.status}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'Fee' &&
          (sectionFees.length === 0 ? (
            <EmptyState
              title={`No fee vouchers for ${displayName}`}
              description="Generate vouchers for this section under Fees Management."
            />
          ) : (
            <div className="overflow-x-auto rounded-lg border" style={{ borderColor: 'var(--border-subtle)' }}>
              <table className="w-full text-sm">
                <thead>
                  <tr className="table-header-row text-left text-xs font-semibold">
                    <th className="py-2.5 px-4">Voucher No.</th>
                    <th className="py-2.5 px-4">Student</th>
                    <th className="py-2.5 px-4">Period</th>
                    <th className="py-2.5 px-4">Total</th>
                    <th className="py-2.5 px-4">Paid</th>
                    <th className="py-2.5 px-4">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {sectionFees.map((f) => (
                    <tr key={f.id} className="table-body-row">
                      <td className="py-2.5 px-4 font-mono-num">{f.voucherNo}</td>
                      <td className="py-2.5 px-4 font-medium">
                        {db.students.find((s) => s.id === f.studentId)?.fullName}
                      </td>
                      <td className="py-2.5 px-4 text-xs" style={{ color: 'var(--text-secondary)' }}>
                        {f.period}
                      </td>
                      <td className="py-2.5 px-4 font-mono-num">{formatPKR(f.totalAmount)}</td>
                      <td className="py-2.5 px-4 font-mono-num">{formatPKR(f.paidAmount)}</td>
                      <td className="py-2.5 px-4">
                        <StatusLabel
                          tone={f.status === 'Paid' ? 'success' : f.status === 'Partial' ? 'warning' : 'danger'}
                          text={f.status}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}

        {activeTab === 'Results' &&
          (sectionMarks.length === 0 ? (
            <EmptyState
              title={`No exam marks recorded for ${displayName}`}
              description="Enter marks under Examination > Marks Entry."
            />
          ) : (
            <div className="overflow-x-auto rounded-lg border" style={{ borderColor: 'var(--border-subtle)' }}>
              <table className="w-full text-sm">
                <thead>
                  <tr className="table-header-row text-left text-xs font-semibold">
                    <th className="py-2.5 px-4">Student</th>
                    <th className="py-2.5 px-4">Subject</th>
                    <th className="py-2.5 px-4">Score</th>
                    <th className="py-2.5 px-4">Grade</th>
                  </tr>
                </thead>
                <tbody>
                  {sectionMarks.slice(0, 40).map((m) => {
                    const g = computeGradeAndGPA((m.obtainedMarks / m.totalMarks) * 100);
                    return (
                      <tr key={m.id} className="table-body-row">
                        <td className="py-2.5 px-4 font-medium">
                          {db.students.find((s) => s.id === m.studentId)?.fullName}
                        </td>
                        <td className="py-2.5 px-4">{m.subject}</td>
                        <td className="py-2.5 px-4 font-mono-num">
                          {m.obtainedMarks}/{m.totalMarks}
                        </td>
                        <td className="py-2.5 px-4 font-semibold">{g.grade}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ))}

        {activeTab === 'Homework' &&
          (sectionHomework.length === 0 ? (
            <EmptyState
              title={`No homework entries for ${displayName}`}
              description="Teachers can post daily homework digests for this section."
            />
          ) : (
            <div className="space-y-3">
              {sectionHomework.map((hd) => (
                <div
                  key={hd.id}
                  className="p-4 rounded-xl border"
                  style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
                >
                  <p className="text-xs font-semibold mb-2" style={{ color: 'var(--portal-accent)' }}>
                    {hd.date} · {displayName}
                  </p>
                  <ul className="space-y-1 text-sm">
                    {hd.entries.map((e, i) => (
                      <li key={i}>
                        <strong>{e.subject}:</strong> {e.task}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ))}

        {activeTab === 'Notices' &&
          (sectionNotices.length === 0 ? (
            <EmptyState
              title="No notices for this section"
              description="Targeted and school-wide notices will appear here."
            />
          ) : (
            <div className="space-y-3">
              {sectionNotices.map((n) => (
                <div key={n.id} className="p-3.5 rounded-[10px] border" style={{ borderColor: 'var(--border-subtle)' }}>
                  <p className="text-sm font-semibold">{n.title}</p>
                  <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                    {n.body}
                  </p>
                </div>
              ))}
            </div>
          ))}
      </div>

      {/* Print / Export Modal */}
      <Modal
        open={printExportOpen}
        onClose={() => setPrintExportOpen(false)}
        title={`Section List · ${displayName}`}
        maxWidth="max-w-2xl"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 no-print">
            <p className="text-xs text-[var(--text-secondary)]">
              Includes Roll No., Name, Father&apos;s Name, and Contact for {students.length} students.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  exportToCSV(
                    `section_${displayName.replace(/\s+/g, '_')}_${today}`,
                    ['Roll No.', 'Name', "Father's Name", 'Contact'],
                    exportRows
                  )
                }
                className="btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={() =>
                  exportToExcelXLS(
                    `section_${displayName.replace(/\s+/g, '_')}_${today}`,
                    `${db.settings.schoolName} - ${displayName}`,
                    ['Roll No.', 'Name', "Father's Name", 'Contact'],
                    exportRows
                  )
                }
                className="btn-success px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                Export Excel
              </button>
              <button
                type="button"
                onClick={() => {
                  void exportTablePDF({
                    filename: `section_${displayName.replace(/\s+/g, '_')}_${today}`,
                    school: db.settings,
                    title: `SECTION ROSTER · ${displayName.toUpperCase()}`,
                    subtitle: `Class Teacher: ${classTeacher?.fullName || 'Unassigned'} · Room: ${section.room || 'TBA'} · Enrolled: ${students.length}/${section.capacity}`,
                    headers: ['Roll No.', 'Student Name', "Father's Name", 'Contact'],
                    rows: exportRows,
                  });
                }}
                className="btn-primary px-3.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                Download PDF
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="btn-secondary px-3.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                Print
              </button>
            </div>
          </div>

          <div className="border rounded-xl p-4 bg-white" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="mb-3 pb-2 border-b flex items-center justify-between" style={{ borderColor: 'var(--border-subtle)' }}>
              <div>
                <p className="text-sm font-bold">{db.settings.schoolName}</p>
                <p className="text-xs text-[var(--text-secondary)]">
                  Section List: <strong>{displayName}</strong> · Class Teacher:{' '}
                  {classTeacher?.fullName || 'Unassigned'}
                </p>
              </div>
              <span className="text-xs font-mono-num text-[var(--text-secondary)]">
                Total: {students.length}
              </span>
            </div>
            <table className="w-full text-xs">
              <thead>
                <tr className="table-header-row text-left font-semibold">
                  <th className="py-2 px-3">Roll No.</th>
                  <th className="py-2 px-3">Name</th>
                  <th className="py-2 px-3">Father&apos;s Name</th>
                  <th className="py-2 px-3">Contact</th>
                </tr>
              </thead>
              <tbody>
                {students.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-4 text-center text-[var(--text-secondary)]">
                      No students enrolled in {displayName}.
                    </td>
                  </tr>
                ) : (
                  students.map((s) => (
                    <tr key={s.id} className="table-body-row">
                      <td className="py-2 px-3 font-mono-num font-semibold">{s.rollNo}</td>
                      <td className="py-2 px-3 font-semibold">{s.fullName}</td>
                      <td className="py-2 px-3">{s.fatherName}</td>
                      <td className="py-2 px-3 font-mono-num">{s.contact}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </Modal>

      {/* Remove Student from Section Confirmation Modal */}
      <Modal
        open={Boolean(removeStudentTarget)}
        onClose={() => setRemoveStudentTarget(null)}
        title="Remove Student from Section"
        maxWidth="max-w-md"
      >
        {removeStudentTarget && (
          <div className="space-y-4">
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Remove <strong>{removeStudentTarget.fullName}</strong> (Roll #{removeStudentTarget.rollNo}) from{' '}
              <strong>{displayName}</strong>? Their student history is preserved and remaining students will be renumbered automatically.
              Use <strong>Move</strong> instead if transferring to another section.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRemoveStudentTarget(null)}
                className="btn-secondary px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const sid = removeStudentTarget.id;
                  setRemoveStudentTarget(null);
                  setMovePreselected([sid]);
                  setMoveOpen(true);
                }}
                className="btn-secondary px-4 py-2 text-xs font-semibold"
              >
                Move to Another Section
              </button>
              <button
                type="button"
                onClick={handleConfirmRemoveStudentFromSection}
                className="btn-primary px-4 py-2 text-xs font-semibold"
                style={{ backgroundColor: 'var(--status-danger)' }}
              >
                Confirm Remove
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Section Operation Modals */}
      <MoveStudentsModal
        open={moveOpen}
        sourceSection={section}
        preselectedIds={movePreselected}
        onClose={() => {
          setMoveOpen(false);
          setSelectedStudentIds([]);
        }}
      />
      <AssignRollNumbersModal open={rollOpen} section={section} onClose={() => setRollOpen(false)} />
      <MergeSectionModal
        open={mergeOpen}
        sourceSection={section}
        onClose={() => setMergeOpen(false)}
        onMerged={(targetId) => {
          setMergeOpen(false);
          onSelectSection(targetId);
        }}
      />
      <DivideSectionModal open={divideOpen} sourceSection={section} onClose={() => setDivideOpen(false)} />
      <PromoteSectionModal open={promoteOpen} sourceSection={section} onClose={() => setPromoteOpen(false)} />
      <SectionAddStudentModal open={addStudentOpen} section={section} onClose={() => setAddStudentOpen(false)} />

      {profileStudent && (
        <StudentProfileModal student={profileStudent} onClose={() => setProfileStudent(null)} />
      )}
      {profileTeacher && (
        <TeacherProfileModal teacher={profileTeacher} onClose={() => setProfileTeacher(null)} />
      )}
    </div>
  );
};
