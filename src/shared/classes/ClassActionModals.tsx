import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  FolderOpen,
  GraduationCap,
  Search,
  Trash2,
  UserMinus,
  Users,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { ClassSection, SchoolClass, Student } from '../../types/school';
import { Modal, StatusLabel } from '../../components/CommonUI';
import { formatPKR, todayISO } from '../../utils/formatters';
import {
  formatClassSection,
  getActiveSectionsForClass,
  getAllActiveSections,
  getSectionStudents,
} from '../../utils/sections';
import { ClassCardGradientTheme, ClassLevelPicture } from './ClassIllustrations';

const LEAVE_REASONS = [
  'Left school',
  'Moved to another school',
  'Moved to another section',
  'Admission cancelled',
  'Other',
] as const;

function nextRollNumber(students: Student[]): string {
  const nums = students
    .map((s) => parseInt(String(s.rollNo).replace(/\D/g, ''), 10))
    .filter((n) => Number.isFinite(n));
  const max = nums.length > 0 ? Math.max(...nums) : 0;
  return String(max + 1).padStart(2, '0');
}

function getPendingFeeBalance(dbFees: { studentId: string; totalAmount: number; paidAmount: number; status: string }[], studentId: string): number {
  return dbFees
    .filter((f) => f.studentId === studentId && f.status !== 'Paid')
    .reduce((sum, f) => sum + Math.max(0, (f.totalAmount || 0) - (f.paidAmount || 0)), 0);
}

// ============================================================================
// 1. CLASS DETAIL MODAL (clicking the class card header)
// ============================================================================
interface ClassDetailModalProps {
  cls: SchoolClass | null;
  theme: ClassCardGradientTheme | null;
  onClose: () => void;
  onOpenSection: (sectionId: string) => void;
  onAddSection: (classId: string) => void;
  onEditClass: (cls: SchoolClass) => void;
  onViewTimetable: () => void;
}

export const ClassDetailModal: React.FC<ClassDetailModalProps> = ({
  cls,
  theme,
  onClose,
  onOpenSection,
  onAddSection,
  onEditClass,
  onViewTimetable,
}) => {
  const { db, currentAcademicYear } = useSchool();
  const [tab, setTab] = useState<'sections' | 'students' | 'teachers' | 'timetable'>('sections');

  useEffect(() => {
    if (cls) setTab('sections');
  }, [cls]);

  if (!cls || !theme) return null;

  const sections = getActiveSectionsForClass(db, cls.id, currentAcademicYear?.id);
  const activeStudents = db.students.filter((s) => s.classId === cls.id && s.status !== 'Withdrawn');
  const withdrawnStudents = db.students.filter((s) => s.classId === cls.id && s.status === 'Withdrawn');
  const totalCap = sections.reduce((sum, s) => sum + s.capacity, 0) || cls.capacity || 0;
  const fillPct = totalCap > 0 ? Math.round((activeStudents.length / totalCap) * 100) : 0;
  const timetableSlots = db.timetable.filter((t) => t.classId === cls.id);

  const teacherIds = new Set<string>();
  if (cls.classTeacherId) teacherIds.add(cls.classTeacherId);
  sections.forEach((s) => {
    if (s.classTeacherId) teacherIds.add(s.classTeacherId);
  });
  cls.subjects.forEach((sub) => {
    if (sub.teacherId) teacherIds.add(sub.teacherId);
  });
  const classTeachers = Array.from(teacherIds)
    .map((id) => db.teachers.find((t) => t.id === id))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));

  return (
    <Modal open={Boolean(cls)} onClose={onClose} title={`${cls.name} — Class Details`} maxWidth="max-w-3xl">
      <div className="space-y-4">
        <div
          className="rounded-[14px] border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          style={{
            background: `linear-gradient(135deg, ${theme.from}, ${theme.to})`,
            borderColor: theme.border,
          }}
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <ClassLevelPicture
              classNameLabel={cls.name}
              imageUrl={cls.imageUrl}
              accentColor={theme.accent}
            />
            <div className="min-w-0">
              <h3 className="text-xl font-bold text-[#0F1F3D] truncate">{cls.name}</h3>
              <p className="text-xs font-medium text-[#1E3A5F]">
                Session {cls.session || currentAcademicYear?.name || db.settings.academicSessionLabel}
              </p>
              <div className="flex flex-wrap items-center gap-2 mt-2 text-[11px] font-semibold text-[#0F1F3D]">
                <span className="px-2 py-0.5 rounded-md bg-white/75 border border-white/80">
                  {sections.length} Section{sections.length === 1 ? '' : 's'}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-white/75 border border-white/80 font-mono-num">
                  {activeStudents.length} / {totalCap} students ({fillPct}% full)
                </span>
                {withdrawnStudents.length > 0 && (
                  <span className="px-2 py-0.5 rounded-md bg-white/75 border border-white/80 font-mono-num text-[#64748B]">
                    {withdrawnStudents.length} left
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                onClose();
                onAddSection(cls.id);
              }}
              className="btn-primary px-3 py-1.5 text-xs font-semibold"
            >
              + Add Section
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onEditClass(cls);
              }}
              className="btn-secondary px-3 py-1.5 text-xs font-semibold bg-white"
            >
              Edit Class
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1 border-b pb-2" style={{ borderColor: 'var(--border-subtle)' }}>
          {(
            [
              { id: 'sections', label: `Sections (${sections.length})` },
              { id: 'students', label: `Students (${activeStudents.length})` },
              { id: 'teachers', label: `Teachers (${classTeachers.length})` },
              { id: 'timetable', label: `Timetable (${timetableSlots.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className="px-3 py-1.5 rounded-[8px] text-xs font-semibold transition-colors"
              style={
                tab === t.id
                  ? { backgroundColor: '#0F1F3D', color: '#FFFFFF' }
                  : { color: 'var(--text-secondary)', backgroundColor: 'var(--bg-subtle)' }
              }
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'sections' && (
          sections.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#64748B] flex flex-col items-center gap-2">
              <FolderOpen className="w-6 h-6 opacity-60" />
              <span>No sections yet in {cls.name}.</span>
            </div>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {sections.map((sec) => {
                const secStudents = getSectionStudents(db, cls.id, sec.name);
                const teacher = db.teachers.find((t) => t.id === sec.classTeacherId);
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenSection(sec.id);
                    }}
                    className="w-full p-3 rounded-[10px] border bg-white hover:bg-slate-50 flex items-center justify-between gap-3 text-left transition-colors"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#0F1F3D]">
                        {formatClassSection(cls.name, sec.name)}
                      </p>
                      <p className="text-xs text-[#64748B] truncate">
                        {teacher?.fullName || 'No teacher assigned'} · {sec.room || 'No room'} · {sec.medium} · {sec.shift || 'Morning'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-mono-num font-semibold text-[#0F1F3D]">
                        {secStudents.length} / {sec.capacity}
                      </span>
                      <ArrowRight className="w-4 h-4 text-[#64748B]" />
                    </div>
                  </button>
                );
              })}
            </div>
          )
        )}

        {tab === 'students' && (
          activeStudents.length === 0 && withdrawnStudents.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#64748B]">No students in this class</div>
          ) : (
            <div className="max-h-72 overflow-y-auto border rounded-[10px]" style={{ borderColor: 'var(--border-subtle)' }}>
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-slate-50 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                  <tr className="text-left font-semibold text-[#4B5875]">
                    <th className="py-2 px-3">Roll</th>
                    <th className="py-2 px-3">Student</th>
                    <th className="py-2 px-3">Section</th>
                    <th className="py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                  {[...activeStudents, ...withdrawnStudents].map((st) => (
                    <tr key={st.id}>
                      <td className="py-2 px-3 font-mono-num">{st.rollNo}</td>
                      <td className="py-2 px-3">
                        <div className="font-semibold text-[#0F1F3D]">{st.fullName}</div>
                        <div className="text-[11px] text-[#64748B]">S/O {st.fatherName}</div>
                      </td>
                      <td className="py-2 px-3">{st.section}</td>
                      <td className="py-2 px-3">
                        {st.status === 'Withdrawn' ? (
                          <StatusLabel tone="warning" text={`Left${st.leaveReason ? ` · ${st.leaveReason}` : ''}`} />
                        ) : (
                          <StatusLabel tone="success" text={st.status} />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}

        {tab === 'teachers' && (
          classTeachers.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#64748B]">No teacher assigned</div>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {classTeachers.map((t) => {
                const isClassTch =
                  cls.classTeacherId === t.id ||
                  sections.some((s) => s.classTeacherId === t.id);
                const taughtSubjects = cls.subjects
                  .filter((sub) => sub.teacherId === t.id)
                  .map((sub) => sub.subjectName);
                return (
                  <div
                    key={t.id}
                    className="p-3 rounded-[10px] border bg-white flex items-center justify-between gap-3"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#0F1F3D]">{t.fullName}</p>
                      <p className="text-xs text-[#64748B]">
                        {t.department} · {taughtSubjects.length > 0 ? taughtSubjects.join(', ') : t.subjectSpecialty}
                      </p>
                    </div>
                    <StatusLabel tone={isClassTch ? 'info' : 'success'} text={isClassTch ? 'Class Teacher' : 'Subject Teacher'} />
                  </div>
                );
              })}
            </div>
          )
        )}

        {tab === 'timetable' && (
          <div className="space-y-3">
            {timetableSlots.length === 0 ? (
              <div className="py-6 text-center text-xs text-[#64748B]">
                No timetable periods configured for {cls.name} yet.
              </div>
            ) : (
              <div className="max-h-60 overflow-y-auto border rounded-[10px]" style={{ borderColor: 'var(--border-subtle)' }}>
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-slate-50 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                    <tr className="text-left font-semibold text-[#4B5875]">
                      <th className="py-2 px-3">Day</th>
                      <th className="py-2 px-3">Period</th>
                      <th className="py-2 px-3">Subject</th>
                      <th className="py-2 px-3">Teacher</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                    {timetableSlots.slice(0, 20).map((slot) => (
                      <tr key={slot.id}>
                        <td className="py-2 px-3 font-medium">{slot.day}</td>
                        <td className="py-2 px-3 font-mono-num">
                          P{slot.periodNumber} ({slot.startTime}–{slot.endTime})
                        </td>
                        <td className="py-2 px-3 font-semibold text-[#0F1F3D]">{slot.subject}</td>
                        <td className="py-2 px-3 text-[#4B5875]">
                          {db.teachers.find((t) => t.id === slot.teacherId)?.fullName || 'Unassigned'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onViewTimetable();
                }}
                className="btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <CalendarClock className="w-3.5 h-3.5" />
                Open Full Timetable
              </button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};

// ============================================================================
// 2. QUICK ADD STUDENT MODAL
// ============================================================================
interface QuickAddStudentModalProps {
  open: boolean;
  cls: SchoolClass | null;
  section?: ClassSection | null;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export const QuickAddStudentModal: React.FC<QuickAddStudentModalProps> = ({
  open,
  cls,
  section,
  onClose,
  onSuccess,
}) => {
  const { db, setDb, currentAcademicYear, logActivity } = useSchool();
  const [targetSection, setTargetSection] = useState('A');
  const [fullName, setFullName] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [gender, setGender] = useState<'Male' | 'Female'>('Male');
  const [contact, setContact] = useState('');
  const [dob, setDob] = useState('2015-01-01');
  const [error, setError] = useState('');

  const sections = cls ? getActiveSectionsForClass(db, cls.id, currentAcademicYear?.id) : [];

  useEffect(() => {
    if (!open || !cls) return;
    setError('');
    setFullName('');
    setFatherName('');
    setContact('');
    setTargetSection(section?.name || sections[0]?.name || 'A');
  }, [open, cls, section]);

  if (!cls) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !fatherName.trim()) {
      setError('Student full name and father/guardian name are required.');
      return;
    }
    const existingInSection = getSectionStudents(db, cls.id, targetSection);
    const secObj = sections.find((s) => s.name === targetSection);
    if (secObj && existingInSection.length >= secObj.capacity) {
      setError(`Section ${formatClassSection(cls.name, targetSection)} is at full capacity (${secObj.capacity}). Increase capacity or choose another section.`);
      return;
    }
    const stamp = Date.now();
    const admNum = `ADM-${String(stamp).slice(-5)}`;
    const rollNo = nextRollNumber(existingInSection);
    const cleanPhone = contact.trim() || '0300-0000000';
    const newStudent: Student = {
      id: `stu-${stamp}`,
      admissionNo: admNum,
      rollNo,
      classId: cls.id,
      section: targetSection,
      fullName: fullName.trim(),
      fatherName: fatherName.trim(),
      gender,
      dob,
      admissionDate: todayISO(),
      contact: cleanPhone,
      emergencyContact: cleanPhone,
      address: db.settings.address || 'Campus Area',
      photoUrl: '',
      loginId: `stu.${String(stamp).slice(-4)}`,
      password: `Pass@${String(stamp).slice(-4)}`,
      bFormCnic: '',
      previousSchool: '',
      siblingIds: [],
      siblingDiscountPct: 0,
      transportRoute: 'None',
      hostelOpted: false,
      medicalNotes: '',
      documents: [],
      parentConsent: true,
      parentConsentDate: todayISO(),
      status: 'Active',
      hasWhatsApp: true,
      whatsappConsent: true,
    };

    setDb((prev) => ({
      ...prev,
      students: [...prev.students, newStudent],
    }));
    logActivity(
      'Student Added',
      `Added ${newStudent.fullName} (Roll ${rollNo}) to ${formatClassSection(cls.name, targetSection)}`
    );
    onSuccess(`Added ${newStudent.fullName} to ${formatClassSection(cls.name, targetSection)} (Roll #${rollNo}).`);
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={`Add Student · ${formatClassSection(cls.name, targetSection)}`} maxWidth="max-w-lg">
      <form onSubmit={handleSave} className="space-y-3.5">
        <div className="rounded-[10px] border p-3 text-xs bg-[#F0F9FF] border-[#BAE6FD] text-[#0F1F3D]">
          <strong>What changes:</strong> A new active student profile and login ID will be added to {cls.name}.
          <br />
          <strong>What is kept:</strong> Existing students and roll numbers remain unchanged.
        </div>

        {error && (
          <div className="p-2.5 rounded-[8px] border text-xs font-medium bg-[#FEF2F2] border-[#FECACA] text-[#D4574B]">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Full Name *</label>
            <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="themed-input w-full px-3 py-2 text-sm" placeholder="e.g. Bilal Ahmed" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Father / Guardian Name *</label>
            <input value={fatherName} onChange={(e) => setFatherName(e.target.value)} className="themed-input w-full px-3 py-2 text-sm" placeholder="e.g. Tariq Mahmood" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Section</label>
            <select value={targetSection} onChange={(e) => setTargetSection(e.target.value)} className="themed-input w-full px-3 py-2 text-sm">
              {sections.length > 0 ? (
                sections.map((s) => (
                  <option key={s.id} value={s.name}>Section {s.name}</option>
                ))
              ) : (
                <option value="A">Section A</option>
              )}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Gender</label>
            <select value={gender} onChange={(e) => setGender(e.target.value as 'Male' | 'Female')} className="themed-input w-full px-3 py-2 text-sm">
              <option value="Male">Male</option>
              <option value="Female">Female</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Date of Birth</label>
            <input type="date" value={dob} onChange={(e) => setDob(e.target.value)} className="themed-input w-full px-3 py-2 text-sm" />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">Guardian Phone</label>
          <input value={contact} onChange={(e) => setContact(e.target.value)} className="themed-input w-full px-3 py-2 text-sm font-mono-num" placeholder="0300-1234567" />
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <button type="button" onClick={onClose} className="btn-secondary px-4 py-2 text-xs font-semibold">Cancel</button>
          <button type="submit" className="btn-primary px-4 py-2 text-xs font-semibold">Add Student</button>
        </div>
      </form>
    </Modal>
  );
};

// ============================================================================
// 3. REMOVE STUDENT MODAL (sets Withdrawn / Left + 10-second Undo)
// ============================================================================
interface RemoveStudentModalProps {
  open: boolean;
  cls: SchoolClass | null;
  section?: ClassSection | null;
  onClose: () => void;
  onRemoved: (payload: { studentIds: string[]; previousStatuses: Record<string, Student['status']>; label: string; reason: string }) => void;
}

export const RemoveStudentModal: React.FC<RemoveStudentModalProps> = ({
  open,
  cls,
  section,
  onClose,
  onRemoved,
}) => {
  const { db, setDb, logActivity } = useSchool();
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [reason, setReason] = useState<string>(LEAVE_REASONS[0]);
  const [leaveDate, setLeaveDate] = useState(todayISO());
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setSearch('');
    setSelectedIds([]);
    setReason(LEAVE_REASONS[0]);
    setLeaveDate(todayISO());
    setError('');
  }, [open, cls, section]);

  const classStudents = useMemo(() => {
    if (!cls) return [];
    return db.students
      .filter(
        (s) =>
          s.classId === cls.id &&
          s.status !== 'Withdrawn' &&
          (!section || s.section === section.name)
      )
      .sort((a, b) => a.rollNo.localeCompare(b.rollNo, undefined, { numeric: true }));
  }, [db.students, cls, section]);

  const filtered = classStudents.filter((s) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      s.fullName.toLowerCase().includes(q) ||
      s.rollNo.toLowerCase().includes(q) ||
      s.admissionNo.toLowerCase().includes(q)
    );
  });

  if (!cls) return null;

  const selectedPendingFeesTotal = selectedIds.reduce(
    (sum, id) => sum + getPendingFeeBalance(db.fees, id),
    0
  );

  const toggle = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleConfirm = () => {
    if (selectedIds.length === 0) {
      setError('Please select at least one student to remove.');
      return;
    }
    const previousStatuses: Record<string, Student['status']> = {};
    const names: string[] = [];
    selectedIds.forEach((id) => {
      const st = db.students.find((s) => s.id === id);
      if (st) {
        previousStatuses[id] = st.status;
        names.push(st.fullName);
      }
    });

    setDb((prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        selectedIds.includes(s.id)
          ? { ...s, status: 'Withdrawn', leaveReason: reason, leftDate: leaveDate }
          : s
      ),
    }));

    const scopeLabel = section ? formatClassSection(cls.name, section.name) : cls.name;
    logActivity(
      'Student Removed',
      `Marked ${names.join(', ')} as Withdrawn / Left from ${scopeLabel}. Reason: ${reason} (${leaveDate})`
    );
    onRemoved({
      studentIds: selectedIds,
      previousStatuses,
      label: selectedIds.length === 1 ? names[0] : `${selectedIds.length} students`,
      reason,
    });
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={`Remove Student · ${section ? formatClassSection(cls.name, section.name) : cls.name}`} maxWidth="max-w-2xl">
      <div className="space-y-4">
        <div className="rounded-[10px] border p-3 text-xs bg-[#FFFBEB] border-[#FDE68A] text-[#78350F]">
          <strong>What changes:</strong> Selected student(s) are marked <strong>Withdrawn / Left</strong> and removed from the active class count.
          <br />
          <strong>What is kept:</strong> Student profiles, attendance history, exam marks, and fee records are safely preserved. You will have 10 seconds to undo.
        </div>

        {selectedPendingFeesTotal > 0 && (
          <div className="rounded-[10px] border p-3 text-xs flex items-start gap-2 bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              <strong>Pending fee warning:</strong> Selected student(s) have{' '}
              <strong className="font-mono-num">{formatPKR(selectedPendingFeesTotal)}</strong> in unpaid fees. Fee vouchers remain preserved for follow-up.
            </span>
          </div>
        )}

        {error && (
          <div className="p-2.5 rounded-[8px] border text-xs font-medium bg-[#FEF2F2] border-[#FECACA] text-[#D4574B]">
            {error}
          </div>
        )}

        {classStudents.length === 0 ? (
          <div className="py-10 text-center text-sm text-[#64748B] flex flex-col items-center gap-2">
            <Users className="w-6 h-6 opacity-50" />
            <span>No students in this class</span>
          </div>
        ) : (
          <>
            <div className="relative">
              <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, roll number, or admission no..."
                className="themed-input w-full pl-9 pr-3 py-2 text-xs"
              />
            </div>

            <div className="max-h-56 overflow-y-auto border rounded-[10px] divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {filtered.map((st) => {
                const checked = selectedIds.includes(st.id);
                const pending = getPendingFeeBalance(db.fees, st.id);
                return (
                  <label
                    key={st.id}
                    className={`flex items-center justify-between gap-3 px-3 py-2.5 cursor-pointer text-xs transition-colors ${
                      checked ? 'bg-[#FEF2F2]' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggle(st.id)}
                        className="rounded border-slate-300"
                      />
                      <div className="min-w-0">
                        <div className="font-semibold text-[#0F1F3D] truncate">{st.fullName}</div>
                        <div className="text-[11px] text-[#64748B] font-mono-num">
                          Roll #{st.rollNo} · Sec {st.section} · {st.admissionNo}
                        </div>
                      </div>
                    </div>
                    {pending > 0 && (
                      <span className="shrink-0 px-2 py-0.5 rounded bg-[#FEF3C7] text-[#92400E] text-[10px] font-semibold font-mono-num">
                        Due {formatPKR(pending)}
                      </span>
                    )}
                  </label>
                );
              })}
              {filtered.length === 0 && (
                <div className="py-6 text-center text-xs text-[#64748B]">No matching students found.</div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Reason for removal *</label>
                <select value={reason} onChange={(e) => setReason(e.target.value)} className="themed-input w-full px-3 py-2 text-xs">
                  {LEAVE_REASONS.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Date *</label>
                <input type="date" value={leaveDate} onChange={(e) => setLeaveDate(e.target.value)} className="themed-input w-full px-3 py-2 text-xs" />
              </div>
            </div>
          </>
        )}

        <div className="flex justify-end gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <button type="button" onClick={onClose} className="btn-secondary px-4 py-2 text-xs font-semibold">Cancel</button>
          <button
            type="button"
            disabled={classStudents.length === 0 || selectedIds.length === 0}
            onClick={handleConfirm}
            className="px-4 py-2 rounded-[9px] text-xs font-semibold text-white bg-[#D4574B] hover:bg-[#B9463B] disabled:opacity-45 inline-flex items-center gap-1.5"
          >
            <UserMinus className="w-3.5 h-3.5" />
            Remove{selectedIds.length > 0 ? ` (${selectedIds.length})` : ''}
          </button>
        </div>
      </div>
    </Modal>
  );
};

// ============================================================================
// 4. MOVE OR PROMOTE STUDENTS MODAL
// ============================================================================
interface TransferStudentsModalProps {
  open: boolean;
  mode: 'move' | 'promote';
  cls: SchoolClass | null;
  section?: ClassSection | null;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export const TransferStudentsModal: React.FC<TransferStudentsModalProps> = ({
  open,
  mode,
  cls,
  section,
  onClose,
  onSuccess,
}) => {
  const { db, setDb, currentAcademicYear, logActivity } = useSchool();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [targetSectionId, setTargetSectionId] = useState('');
  const [error, setError] = useState('');

  const allActiveSections = getAllActiveSections(db, currentAcademicYear?.id);
  const candidates = useMemo(() => {
    if (!cls) return [];
    if (mode === 'promote') {
      return allActiveSections.filter((e) => e.cls.id !== cls.id);
    }
    return allActiveSections.filter(
      (e) => !(e.cls.id === cls.id && section && e.section.name === section.name)
    );
  }, [allActiveSections, cls, section, mode]);

  const classStudents = useMemo(() => {
    if (!cls) return [];
    return db.students
      .filter(
        (s) =>
          s.classId === cls.id &&
          s.status !== 'Withdrawn' &&
          (!section || s.section === section.name)
      )
      .sort((a, b) => a.rollNo.localeCompare(b.rollNo, undefined, { numeric: true }));
  }, [db.students, cls, section]);

  useEffect(() => {
    if (!open || !cls) return;
    setError('');
    setSelectedIds(mode === 'promote' ? classStudents.map((s) => s.id) : []);
    if (mode === 'promote') {
      const nextCls = db.classes
        .filter((c) => !c.archived && c.order > cls.order)
        .sort((a, b) => a.order - b.order)[0];
      const preferred = candidates.find((c) => nextCls && c.cls.id === nextCls.id) || candidates[0];
      setTargetSectionId(preferred?.section.id || '');
    } else {
      setTargetSectionId(candidates[0]?.section.id || '');
    }
  }, [open, cls, mode]);

  if (!cls) return null;

  const targetEntry = candidates.find((c) => c.section.id === targetSectionId);

  const handleConfirm = () => {
    if (selectedIds.length === 0) {
      setError('Please select at least one student.');
      return;
    }
    if (!targetEntry) {
      setError('Please select a target class and section.');
      return;
    }
    if (targetEntry.enrolledCount + selectedIds.length > targetEntry.section.capacity) {
      setError(
        `Capacity exceeded: ${targetEntry.label} has only ${targetEntry.capacityLeft} seat(s) left (${targetEntry.enrolledCount}/${targetEntry.section.capacity}).`
      );
      return;
    }

    setDb((prev) => {
      const targetExisting = prev.students.filter(
        (s) =>
          s.classId === targetEntry.cls.id &&
          s.section === targetEntry.section.name &&
          s.status !== 'Withdrawn' &&
          !selectedIds.includes(s.id)
      );
      let rollCounter = targetExisting.length;
      const movedMap = new Map<string, string>();
      selectedIds.forEach((id) => {
        rollCounter += 1;
        movedMap.set(id, String(rollCounter).padStart(2, '0'));
      });

      const nextStudents = prev.students.map((s) =>
        selectedIds.includes(s.id)
          ? {
              ...s,
              classId: targetEntry.cls.id,
              section: targetEntry.section.name,
              rollNo: movedMap.get(s.id) || s.rollNo,
            }
          : s
      );

      // Re-number remaining active students in the source section so roll numbers stay tidy
      const sourceSections = new Set(
        prev.students.filter((s) => selectedIds.includes(s.id)).map((s) => `${s.classId}::${s.section}`)
      );
      sourceSections.forEach((key) => {
        const [cid, secName] = key.split('::');
        const remaining = nextStudents
          .filter((s) => s.classId === cid && s.section === secName && s.status !== 'Withdrawn')
          .sort((a, b) => a.rollNo.localeCompare(b.rollNo, undefined, { numeric: true }));
        remaining.forEach((st, idx) => {
          st.rollNo = String(idx + 1).padStart(2, '0');
        });
      });

      return { ...prev, students: nextStudents };
    });

    const actionTitle = mode === 'promote' ? 'Students Promoted' : 'Students Moved';
    logActivity(
      actionTitle,
      `${mode === 'promote' ? 'Promoted' : 'Moved'} ${selectedIds.length} student(s) from ${section ? formatClassSection(cls.name, section.name) : cls.name} to ${targetEntry.label}. Roll numbers updated automatically.`
    );
    onSuccess(
      `${mode === 'promote' ? 'Promoted' : 'Moved'} ${selectedIds.length} student(s) to ${targetEntry.label}. Roll numbers updated.`
    );
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={mode === 'promote' ? `Promote Students · ${cls.name}` : `Move Student · ${section ? formatClassSection(cls.name, section.name) : cls.name}`}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4">
        <div className="rounded-[10px] border p-3 text-xs bg-[#F0F9FF] border-[#BAE6FD] text-[#0F1F3D]">
          <strong>What changes:</strong> Selected students move to the chosen destination section and roll numbers are auto-updated.
          <br />
          <strong>What is kept:</strong> All past attendance, fee vouchers, and exam results remain attached to each student.
        </div>

        {error && (
          <div className="p-2.5 rounded-[8px] border text-xs font-medium bg-[#FEF2F2] border-[#FECACA] text-[#D4574B]">
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold mb-1">
            Target {mode === 'promote' ? 'Next Class & Section' : 'Class & Section'} *
          </label>
          <select
            value={targetSectionId}
            onChange={(e) => setTargetSectionId(e.target.value)}
            className="themed-input w-full px-3 py-2 text-xs"
          >
            {candidates.map((c) => (
              <option key={c.section.id} value={c.section.id}>
                {c.label} — {c.enrolledCount}/{c.section.capacity} ({c.capacityLeft} seats left)
              </option>
            ))}
          </select>
          {candidates.length === 0 && (
            <p className="text-xs text-[#D9902F] mt-1">Create a target section first before moving or promoting students.</p>
          )}
        </div>

        {classStudents.length === 0 ? (
          <div className="py-8 text-center text-sm text-[#64748B]">No students in this class</div>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#0F1F3D]">
                Select students ({selectedIds.length} / {classStudents.length})
              </span>
              <button
                type="button"
                onClick={() =>
                  setSelectedIds(
                    selectedIds.length === classStudents.length ? [] : classStudents.map((s) => s.id)
                  )
                }
                className="font-semibold text-[#2563EB] hover:underline"
              >
                {selectedIds.length === classStudents.length ? 'Clear all' : 'Select all'}
              </button>
            </div>
            <div className="max-h-56 overflow-y-auto border rounded-[10px] divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {classStudents.map((st) => {
                const checked = selectedIds.includes(st.id);
                return (
                  <label key={st.id} className="flex items-center justify-between gap-3 px-3 py-2 cursor-pointer text-xs hover:bg-slate-50">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedIds((prev) =>
                            prev.includes(st.id) ? prev.filter((x) => x !== st.id) : [...prev, st.id]
                          )
                        }
                      />
                      <span className="font-semibold text-[#0F1F3D] truncate">{st.fullName}</span>
                    </div>
                    <span className="text-[11px] text-[#64748B] font-mono-num">
                      Roll #{st.rollNo} · Sec {st.section}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <button type="button" onClick={onClose} className="btn-secondary px-4 py-2 text-xs font-semibold">Cancel</button>
          <button
            type="button"
            disabled={selectedIds.length === 0 || !targetEntry}
            onClick={handleConfirm}
            className="btn-primary px-4 py-2 text-xs font-semibold disabled:opacity-45 inline-flex items-center gap-1.5"
          >
            <GraduationCap className="w-3.5 h-3.5" />
            {mode === 'promote' ? 'Promote Students' : 'Move Students'}
          </button>
        </div>
      </div>
    </Modal>
  );
};

// ============================================================================
// 5. ASSIGN TEACHER / CHANGE CLASS TEACHER MODAL (with conflict check)
// ============================================================================
interface AssignTeacherModalProps {
  open: boolean;
  mode: 'subject' | 'class-teacher';
  cls: SchoolClass | null;
  section?: ClassSection | null;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export const AssignTeacherModal: React.FC<AssignTeacherModalProps> = ({
  open,
  mode,
  cls,
  section,
  onClose,
  onSuccess,
}) => {
  const { db, setDb, currentAcademicYear, logActivity } = useSchool();
  const [teacherId, setTeacherId] = useState('');
  const [subjectName, setSubjectName] = useState('');
  const [lecturesPerWeek, setLecturesPerWeek] = useState(5);
  const [targetSectionId, setTargetSectionId] = useState('');
  const [error, setError] = useState('');

  const activeTeachers = db.teachers.filter((t) => t.status !== 'Archived');
  const classSections = cls ? getActiveSectionsForClass(db, cls.id, currentAcademicYear?.id) : [];

  useEffect(() => {
    if (!open || !cls) return;
    setError('');
    setTeacherId(activeTeachers[0]?.id || '');
    setSubjectName('');
    setLecturesPerWeek(5);
    setTargetSectionId(section?.id || classSections[0]?.id || '');
  }, [open, cls, section, mode]);

  if (!cls) return null;

  const chosenTeacher = activeTeachers.find((t) => t.id === teacherId);
  const classPeriods = db.timetable.filter((slot) => slot.classId === cls.id);
  const teacherOtherSlots = db.timetable.filter(
    (slot) => slot.teacherId === teacherId && slot.classId !== cls.id
  );
  const conflictingPeriods = classPeriods.filter((cp) =>
    teacherOtherSlots.some((os) => os.day === cp.day && os.periodNumber === cp.periodNumber)
  );
  const otherClassTeacherOf = (db.sections || []).filter(
    (s) => s.status === 'Active' && s.classTeacherId === teacherId && s.id !== targetSectionId
  );

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!teacherId) {
      setError('Please select a teacher.');
      return;
    }
    if (mode === 'subject' && !subjectName.trim()) {
      setError('Please enter a subject name.');
      return;
    }

    if (mode === 'class-teacher') {
      setDb((prev) => {
        const nextSections = targetSectionId
          ? (prev.sections || []).map((s) =>
              s.id === targetSectionId ? { ...s, classTeacherId: teacherId } : s
            )
          : prev.sections || [];
        return {
          ...prev,
          sections: nextSections,
          classes: prev.classes.map((c) =>
            c.id === cls.id ? { ...c, classTeacherId: teacherId } : c
          ),
          teachers: prev.teachers.map((t) =>
            t.id === teacherId
              ? { ...t, classTeacherOf: cls.id, classTeacherSectionId: targetSectionId || t.classTeacherSectionId }
              : t
          ),
        };
      });
      logActivity(
        'Class Teacher Changed',
        `Assigned ${chosenTeacher?.fullName || 'teacher'} as Class Teacher of ${cls.name}${targetSectionId ? ` (${classSections.find((s) => s.id === targetSectionId)?.name || ''})` : ''}.`
      );
      onSuccess(`${chosenTeacher?.fullName || 'Teacher'} is now Class Teacher of ${cls.name}.`);
      onClose();
      return;
    }

    setDb((prev) => ({
      ...prev,
      classes: prev.classes.map((c) =>
        c.id === cls.id
          ? {
              ...c,
              subjects: [
                ...c.subjects,
                {
                  id: `sub-${Date.now()}`,
                  subjectName: subjectName.trim(),
                  teacherId,
                  lecturesPerWeek: Math.max(1, Number(lecturesPerWeek) || 1),
                },
              ],
            }
          : c
      ),
    }));
    logActivity(
      'Teacher Assigned',
      `Assigned ${chosenTeacher?.fullName || 'teacher'} to teach ${subjectName.trim()} in ${cls.name}.`
    );
    onSuccess(`Assigned ${chosenTeacher?.fullName || 'teacher'} to ${subjectName.trim()} in ${cls.name}.`);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={mode === 'class-teacher' ? `Change Class Teacher · ${cls.name}` : `Assign Teacher · ${cls.name}`}
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSave} className="space-y-4">
        <div className="rounded-[10px] border p-3 text-xs bg-[#F0F9FF] border-[#BAE6FD] text-[#0F1F3D]">
          <strong>What changes:</strong> {mode === 'class-teacher' ? 'Class teacher responsibility updates immediately.' : 'The selected teacher is added as a subject teacher for this class.'}
          <br />
          <strong>What is kept:</strong> All other classes, attendance records, and teacher employment data remain unchanged.
        </div>

        {error && (
          <div className="p-2.5 rounded-[8px] border text-xs font-medium bg-[#FEF2F2] border-[#FECACA] text-[#D4574B]">
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold mb-1">Select Teacher *</label>
          <select value={teacherId} onChange={(e) => setTeacherId(e.target.value)} className="themed-input w-full px-3 py-2 text-sm">
            {activeTeachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.fullName} — {t.subjectSpecialty} ({t.department})
              </option>
            ))}
          </select>
        </div>

        {mode === 'class-teacher' && classSections.length > 0 && (
          <div>
            <label className="block text-xs font-semibold mb-1">Section</label>
            <select value={targetSectionId} onChange={(e) => setTargetSectionId(e.target.value)} className="themed-input w-full px-3 py-2 text-sm">
              {classSections.map((s) => (
                <option key={s.id} value={s.id}>
                  {formatClassSection(cls.name, s.name)}
                </option>
              ))}
            </select>
          </div>
        )}

        {mode === 'subject' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">Subject Name *</label>
              <input value={subjectName} onChange={(e) => setSubjectName(e.target.value)} placeholder="e.g. Science, Urdu, Math" className="themed-input w-full px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Lectures / wk</label>
              <input type="number" min={1} max={12} value={lecturesPerWeek} onChange={(e) => setLecturesPerWeek(Number(e.target.value))} className="themed-input w-full px-3 py-2 text-sm font-mono-num" />
            </div>
          </div>
        )}

        {(conflictingPeriods.length > 0 || otherClassTeacherOf.length > 0) && (
          <div className="rounded-[10px] border p-3 text-xs bg-[#FFFBEB] border-[#FDE68A] text-[#92400E] space-y-1">
            {conflictingPeriods.length > 0 && (
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Timetable period conflict detected: {chosenTeacher?.fullName} overlaps on{' '}
                  {conflictingPeriods.slice(0, 3).map((p) => `${p.day} P${p.periodNumber}`).join(', ')}
                  {conflictingPeriods.length > 3 ? ` (+${conflictingPeriods.length - 3} more)` : ''}.
                </span>
              </div>
            )}
            {otherClassTeacherOf.length > 0 && (
              <p>
                Note: Already Class Teacher of{' '}
                {otherClassTeacherOf
                  .map((s) => {
                    const c = db.classes.find((x) => x.id === s.classId);
                    return formatClassSection(c?.name, s.name);
                  })
                  .join(', ')}.
              </p>
            )}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <button type="button" onClick={onClose} className="btn-secondary px-4 py-2 text-xs font-semibold">Cancel</button>
          <button type="submit" className="btn-primary px-4 py-2 text-xs font-semibold">
            {mode === 'class-teacher' ? 'Save Class Teacher' : 'Assign Teacher'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

// ============================================================================
// 6. REMOVE TEACHER FROM CLASS MODAL (teacher stays in school)
// ============================================================================
interface RemoveTeacherModalProps {
  open: boolean;
  cls: SchoolClass | null;
  section?: ClassSection | null;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export const RemoveTeacherModal: React.FC<RemoveTeacherModalProps> = ({
  open,
  cls,
  section,
  onClose,
  onSuccess,
}) => {
  const { db, setDb, currentAcademicYear, logActivity } = useSchool();
  const [selectedTeacherId, setSelectedTeacherId] = useState('');
  const [replacementId, setReplacementId] = useState('__unassigned__');
  const [reason, setReason] = useState('Schedule rebalancing');

  const sections = cls ? getActiveSectionsForClass(db, cls.id, currentAcademicYear?.id) : [];

  const assignedTeachers = useMemo(() => {
    if (!cls) return [];
    const map = new Map<string, { id: string; name: string; roles: string[]; periodsCount: number; isClassTeacher: boolean }>();
    const ensure = (tid: string) => {
      const t = db.teachers.find((x) => x.id === tid);
      if (!t) return null;
      if (!map.has(tid)) {
        const periodsCount = db.timetable.filter((s) => s.classId === cls.id && s.teacherId === tid).length;
        map.set(tid, { id: tid, name: t.fullName, roles: [], periodsCount, isClassTeacher: false });
      }
      return map.get(tid)!;
    };

    if (cls.classTeacherId) {
      const entry = ensure(cls.classTeacherId);
      if (entry) {
        entry.isClassTeacher = true;
        entry.roles.push('Class Teacher');
      }
    }
    sections.forEach((sec) => {
      if (section && sec.id !== section.id) return;
      if (sec.classTeacherId) {
        const entry = ensure(sec.classTeacherId);
        if (entry) {
          entry.isClassTeacher = true;
          const lbl = `Class Teacher (${sec.name})`;
          if (!entry.roles.includes(lbl)) entry.roles.push(lbl);
        }
      }
    });
    cls.subjects.forEach((sub) => {
      if (!sub.teacherId) return;
      const entry = ensure(sub.teacherId);
      if (entry) entry.roles.push(sub.subjectName);
    });
    return Array.from(map.values());
  }, [cls, section, sections, db.teachers, db.timetable]);

  useEffect(() => {
    if (!open) return;
    setSelectedTeacherId(assignedTeachers[0]?.id || '');
    setReplacementId('__unassigned__');
    setReason('Schedule rebalancing');
  }, [open, cls, section]);

  if (!cls) return null;

  const chosen = assignedTeachers.find((a) => a.id === selectedTeacherId);
  const needsReplacementPrompt = Boolean(chosen && (chosen.isClassTeacher || chosen.periodsCount > 0));
  const replacementOptions = db.teachers.filter((t) => t.status !== 'Archived' && t.id !== selectedTeacherId);

  const handleConfirm = () => {
    if (!chosen) return;
    const nextTid = replacementId === '__unassigned__' ? '' : replacementId;
    const replacementName = nextTid
      ? db.teachers.find((t) => t.id === nextTid)?.fullName || 'Unassigned'
      : 'No teacher assigned';

    setDb((prev) => ({
      ...prev,
      classes: prev.classes.map((c) =>
        c.id === cls.id
          ? {
              ...c,
              classTeacherId: c.classTeacherId === chosen.id ? nextTid : c.classTeacherId,
              subjects: c.subjects.map((sub) =>
                sub.teacherId === chosen.id ? { ...sub, teacherId: nextTid } : sub
              ),
            }
          : c
      ),
      sections: (prev.sections || []).map((s) =>
        s.classId === cls.id && (!section || s.id === section.id) && s.classTeacherId === chosen.id
          ? { ...s, classTeacherId: nextTid }
          : s
      ),
      timetable: prev.timetable.map((slot) =>
        slot.classId === cls.id && slot.teacherId === chosen.id ? { ...slot, teacherId: nextTid } : slot
      ),
      teachers: prev.teachers.map((t) => {
        if (t.id === chosen.id && t.classTeacherOf === cls.id) {
          return { ...t, classTeacherOf: '', classTeacherSectionId: '' };
        }
        if (nextTid && t.id === nextTid && chosen.isClassTeacher) {
          return { ...t, classTeacherOf: cls.id };
        }
        return t;
      }),
    }));

    logActivity(
      'Teacher Removed from Class',
      `Removed ${chosen.name} from ${cls.name}. Replacement: ${replacementName}. Reason: ${reason}`
    );
    onSuccess(`Removed ${chosen.name} from ${cls.name}. Teacher remains active in school (${replacementName}).`);
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={`Remove Teacher · ${cls.name}`} maxWidth="max-w-lg">
      <div className="space-y-4">
        <div className="rounded-[10px] border p-3 text-xs bg-[#FFFBEB] border-[#FDE68A] text-[#78350F]">
          <strong>What changes:</strong> Only this class assignment is removed from the teacher.
          <br />
          <strong>What is kept:</strong> The teacher stays active in the school directory, payroll, and other classes.
        </div>

        {assignedTeachers.length === 0 ? (
          <div className="py-8 text-center text-sm text-[#64748B]">No teacher assigned</div>
        ) : (
          <>
            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {assignedTeachers.map((entry) => {
                const selected = entry.id === selectedTeacherId;
                return (
                  <label
                    key={entry.id}
                    className={`flex items-start justify-between gap-3 p-3 rounded-[10px] border cursor-pointer text-xs transition-colors ${
                      selected ? 'bg-[#FEF2F2] border-[#FCA5A5]' : 'bg-white border-[#E3E8EE] hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <input
                        type="radio"
                        name="remove-teacher"
                        checked={selected}
                        onChange={() => setSelectedTeacherId(entry.id)}
                        className="mt-0.5"
                      />
                      <div>
                        <p className="font-semibold text-[#0F1F3D]">{entry.name}</p>
                        <p className="text-[11px] text-[#64748B]">{entry.roles.join(' · ')}</p>
                      </div>
                    </div>
                    {entry.periodsCount > 0 && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[#FEF3C7] text-[#92400E] shrink-0 font-mono-num">
                        {entry.periodsCount} periods
                      </span>
                    )}
                  </label>
                );
              })}
            </div>

            {needsReplacementPrompt && (
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Replacement Teacher (for Class Teacher / timetable periods)
                </label>
                <select value={replacementId} onChange={(e) => setReplacementId(e.target.value)} className="themed-input w-full px-3 py-2 text-xs">
                  <option value="__unassigned__">No teacher assigned (assign later)</option>
                  {replacementOptions.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.fullName} ({t.subjectSpecialty})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold mb-1">Reason (saved in Activity Log)</label>
              <input value={reason} onChange={(e) => setReason(e.target.value)} className="themed-input w-full px-3 py-2 text-xs" placeholder="e.g. Timetable change" />
            </div>
          </>
        )}

        <div className="flex justify-end gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <button type="button" onClick={onClose} className="btn-secondary px-4 py-2 text-xs font-semibold">Cancel</button>
          <button
            type="button"
            disabled={!chosen}
            onClick={handleConfirm}
            className="px-4 py-2 rounded-[9px] text-xs font-semibold text-white bg-[#D4574B] hover:bg-[#B9463B] disabled:opacity-45 inline-flex items-center gap-1.5"
          >
            <UserMinus className="w-3.5 h-3.5" />
            Remove
          </button>
        </div>
      </div>
    </Modal>
  );
};

// ============================================================================
// 7. STRICT REMOVE CLASS MODAL (only allowed with 0 students; type class name)
// ============================================================================
interface StrictRemoveClassModalProps {
  cls: SchoolClass | null;
  onClose: () => void;
  onArchiveInstead: (cls: SchoolClass) => void;
  onDeleted: (className: string) => void;
}

export const StrictRemoveClassModal: React.FC<StrictRemoveClassModalProps> = ({
  cls,
  onClose,
  onArchiveInstead,
  onDeleted,
}) => {
  const { db, setDb, logActivity } = useSchool();
  const [typedName, setTypedName] = useState('');

  useEffect(() => {
    setTypedName('');
  }, [cls]);

  if (!cls) return null;

  const activeStudentsCount = db.students.filter((s) => s.classId === cls.id && s.status !== 'Withdrawn').length;
  const canDelete = activeStudentsCount === 0 && typedName.trim() === cls.name.trim();

  const handleDelete = () => {
    if (!canDelete) return;
    setDb((prev) => ({
      ...prev,
      classes: prev.classes.filter((c) => c.id !== cls.id),
      sections: (prev.sections || []).filter((s) => s.classId !== cls.id),
      teachers: prev.teachers.map((t) =>
        t.classTeacherOf === cls.id ? { ...t, classTeacherOf: '', classTeacherSectionId: '' } : t
      ),
    }));
    logActivity('Class Removed', `Permanently removed empty class ${cls.name}.`);
    onDeleted(cls.name);
    onClose();
  };

  return (
    <Modal open={Boolean(cls)} onClose={onClose} title={`Remove Class · ${cls.name}`} maxWidth="max-w-lg">
      <div className="space-y-4">
        {activeStudentsCount > 0 ? (
          <>
            <div className="rounded-[12px] border p-4 bg-[#FEF2F2] border-[#FECACA] text-[#991B1B] space-y-1.5">
              <div className="flex items-center gap-2 font-semibold text-sm">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Move or remove the students first</span>
              </div>
              <p className="text-xs leading-relaxed">
                <strong>{cls.name}</strong> currently has <strong className="font-mono-num">{activeStudentsCount}</strong> active student
                {activeStudentsCount === 1 ? '' : 's'}. You can only remove a class when it has 0 students. You may archive the class instead to preserve records safely.
              </p>
            </div>
            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
              <button type="button" onClick={onClose} className="btn-secondary px-4 py-2 text-xs font-semibold">Close</button>
              <button
                type="button"
                onClick={() => {
                  const target = cls;
                  onClose();
                  onArchiveInstead(target);
                }}
                className="btn-primary px-4 py-2 text-xs font-semibold"
              >
                Archive Class Instead
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="rounded-[10px] border p-3 text-xs bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]">
              <strong>What changes:</strong> Class <strong>{cls.name}</strong> and its empty sections will be permanently removed.
              <br />
              <strong>What is kept:</strong> Historical withdrawn student profiles, fees, and teachers remain safe in the school database.
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Type <span className="font-mono bg-slate-100 px-1.5 py-0.5 rounded">{cls.name}</span> to confirm removal:
              </label>
              <input
                value={typedName}
                onChange={(e) => setTypedName(e.target.value)}
                placeholder={cls.name}
                className="themed-input w-full px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
              <button type="button" onClick={onClose} className="btn-secondary px-4 py-2 text-xs font-semibold">Cancel</button>
              <button
                type="button"
                disabled={!canDelete}
                onClick={handleDelete}
                className="px-4 py-2 rounded-[9px] text-xs font-semibold text-white bg-[#D4574B] hover:bg-[#B9463B] disabled:opacity-45 inline-flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove Class
              </button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
};

// Simple inline success toast helper component
export const ActionFeedbackBanner: React.FC<{ message: string; onDismiss: () => void }> = ({ message, onDismiss }) => {
  if (!message) return null;
  return (
    <div
      className="rounded-xl border px-4 py-3 flex items-center justify-between gap-3 text-xs font-medium"
      style={{
        backgroundColor: '#ECFDF5',
        borderColor: '#A7F3D0',
        color: '#065F46',
      }}
    >
      <div className="flex items-center gap-2">
        <CheckCircle2 className="w-4 h-4 shrink-0 text-[#2E9E6B]" />
        <span>{message}</span>
      </div>
      <button type="button" onClick={onDismiss} className="text-[#065F46] hover:underline font-semibold shrink-0">
        Dismiss
      </button>
    </div>
  );
};
