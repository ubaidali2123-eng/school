import React, { useMemo, useState } from 'react';
import { AlertTriangle, Ban, Plus, Receipt, RotateCcw, Trash2, UserMinus, X } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { Teacher, Student, RoleUser, FeeRecord, ClassSection, TimetableSlot, StaffSalarySetup } from '../types/school';
import { formatClassSection, getStudentSectionTeacher } from '../utils/sections';
import { formatPKR, todayISO } from '../utils/formatters';
import { ProfilePhotoPicker } from './ProfilePhotoPicker';
import {
  AdmissionFeeCard,
  AdmissionFeeDraft,
  AdmissionFeeReceiptModal,
  buildAdmissionFeeRecord,
  computeAdmissionFeeTotals,
  createDefaultAdmissionFeeDraft,
  validateAdmissionFeeDraft,
} from './AdmissionFeeCard';

export interface TeacherRemovalUndoSnapshot {
  teacherName: string;
  mode: 'archive' | 'delete';
  teachers: Teacher[];
  sections: ClassSection[];
  timetable: TimetableSlot[];
  salarySetups: StaffSalarySetup[];
}

const REMOVAL_REASONS = [
  'Resigned',
  'Transferred',
  'Contract ended',
  'Retired',
  'Duplicate / Wrong entry',
  'Other',
];

interface RemoveTeacherConfirmModalProps {
  teacher: Teacher;
  onClose: () => void;
  onRemoved?: (message: string, snapshot: TeacherRemovalUndoSnapshot) => void;
}

export const RemoveTeacherConfirmModal: React.FC<RemoveTeacherConfirmModalProps> = ({
  teacher,
  onClose,
  onRemoved,
}) => {
  const { db, setDb, session, logActivity } = useSchool();
  const [mode, setMode] = useState<'archive' | 'delete'>(
    teacher.status === 'Archived' ? 'delete' : 'archive'
  );
  const [reason, setReason] = useState(REMOVAL_REASONS[0]);
  const [customNote, setCustomNote] = useState('');
  const [effectiveDate, setEffectiveDate] = useState(todayISO());
  const [replacementId, setReplacementId] = useState('');

  const assignedSections = useMemo(
    () =>
      (db.sections || []).filter(
        (s) => s.classTeacherId === teacher.id || s.id === teacher.classTeacherSectionId
      ),
    [db.sections, teacher.id, teacher.classTeacherSectionId]
  );

  const assignedSlots = useMemo(
    () => db.timetable.filter((slot) => slot.teacherId === teacher.id),
    [db.timetable, teacher.id]
  );

  const hasPayrollHistory = useMemo(
    () => db.payrollRuns.some((r) => r.staffId === teacher.id),
    [db.payrollRuns, teacher.id]
  );

  const replacementOptions = useMemo(
    () => db.teachers.filter((t) => t.id !== teacher.id && t.status !== 'Archived'),
    [db.teachers, teacher.id]
  );

  const handleConfirm = () => {
    const snapshot: TeacherRemovalUndoSnapshot = {
      teacherName: teacher.fullName,
      mode,
      teachers: db.teachers,
      sections: db.sections || [],
      timetable: db.timetable,
      salarySetups: db.salarySetups,
    };

    const primarySection = assignedSections[0];
    const replacementTeacher = replacementId
      ? db.teachers.find((t) => t.id === replacementId)
      : undefined;
    const reasonText = customNote.trim() ? `${reason} (${customNote.trim()})` : reason;

    setDb((prev) => {
      const nextTeachers =
        mode === 'delete'
          ? prev.teachers
              .filter((t) => t.id !== teacher.id)
              .map((t) =>
                replacementTeacher && primarySection && t.id === replacementTeacher.id
                  ? {
                      ...t,
                      classTeacherOf: primarySection.classId,
                      classTeacherSectionId: primarySection.id,
                    }
                  : t
              )
          : prev.teachers.map((t) => {
              if (t.id === teacher.id) {
                return {
                  ...t,
                  status: 'Archived' as const,
                  classTeacherOf: '',
                  classTeacherSectionId: '',
                };
              }
              if (replacementTeacher && primarySection && t.id === replacementTeacher.id) {
                return {
                  ...t,
                  classTeacherOf: primarySection.classId,
                  classTeacherSectionId: primarySection.id,
                };
              }
              return t;
            });

      const nextSections = (prev.sections || []).map((s) =>
        s.classTeacherId === teacher.id
          ? { ...s, classTeacherId: replacementTeacher?.id || '' }
          : s
      );

      const nextTimetable = prev.timetable.map((slot) =>
        slot.teacherId === teacher.id
          ? { ...slot, teacherId: replacementTeacher?.id || '' }
          : slot
      );

      const nextSalarySetups =
        mode === 'delete' && !hasPayrollHistory
          ? prev.salarySetups.filter((s) => s.staffId !== teacher.id)
          : prev.salarySetups.map((s) =>
              s.staffId === teacher.id
                ? { ...s, status: 'Left' as const, archived: true }
                : s
            );

      return {
        ...prev,
        teachers: nextTeachers,
        sections: nextSections,
        timetable: nextTimetable,
        salarySetups: nextSalarySetups,
      };
    });

    const actionTitle = mode === 'delete' ? 'Teacher Permanently Deleted' : 'Teacher Removed (Archived)';
    const replacementSummary = replacementTeacher
      ? `Replacement: ${replacementTeacher.fullName}`
      : 'Unassigned for now';
    logActivity(
      actionTitle,
      `${session?.displayName || 'Admin'} ${mode === 'delete' ? 'permanently deleted' : 'removed'} ${teacher.fullName} (${teacher.employeeId}). Effective: ${effectiveDate}. Reason: ${reasonText}. ${replacementSummary}.`
    );

    const msg =
      mode === 'delete'
        ? `Permanently deleted ${teacher.fullName} (${teacher.employeeId}).`
        : `Removed ${teacher.fullName} (${teacher.employeeId}) from active teachers. Past records are kept.`;
    onRemoved?.(msg, snapshot);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
      <div
        className="w-full max-w-lg rounded-[14px] border shadow-2xl overflow-hidden my-auto"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div
          className="px-5 py-4 border-b flex items-center justify-between"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#D4574B] flex items-center justify-center shrink-0">
              <UserMinus className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold" style={{ color: 'var(--text-main)' }}>
                Remove Teacher
              </h3>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                {teacher.fullName} · {teacher.employeeId}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close remove teacher modal"
            className="p-1.5 rounded-[8px] border hover:bg-[#F6F7F9]"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {(assignedSections.length > 0 || assignedSlots.length > 0 || hasPayrollHistory) && (
            <div className="rounded-[10px] border border-[#FDE68A] bg-[#FFFBEB] p-3 text-[#78350F] flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-[#D9902F] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold">Current assignments will be updated:</p>
                <ul className="list-disc pl-4 space-y-0.5">
                  {assignedSections.length > 0 && (
                    <li>
                      Class Teacher of{' '}
                      <strong>
                        {assignedSections
                          .map((s) => {
                            const c = db.classes.find((cl) => cl.id === s.classId);
                            return formatClassSection(c?.name, s.name);
                          })
                          .join(', ')}
                      </strong>
                    </li>
                  )}
                  {assignedSlots.length > 0 && (
                    <li>
                      <strong>{assignedSlots.length}</strong> timetable period(s) assigned
                    </li>
                  )}
                  {hasPayrollHistory && (
                    <li>Payroll history exists and will be preserved safely.</li>
                  )}
                </ul>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <label className="block font-semibold" style={{ color: 'var(--text-main)' }}>
              Removal Option
            </label>
            {teacher.status !== 'Archived' && (
              <label
                className={`flex items-start gap-2.5 p-3 rounded-[10px] border cursor-pointer transition-colors ${
                  mode === 'archive'
                    ? 'border-[#D9902F] bg-[#FFFBEB]'
                    : 'border-[#E3E8EE] hover:bg-[#F6F7F9]'
                }`}
              >
                <input
                  type="radio"
                  name="teacher-remove-mode"
                  checked={mode === 'archive'}
                  onChange={() => setMode('archive')}
                  className="mt-0.5"
                />
                <div>
                  <p className="font-semibold text-[#0F1F3D]">
                    Remove &amp; Keep Records (Recommended)
                  </p>
                  <p className="text-[11px] text-[#4B5875]">
                    Removes teacher from active directory, disables portal login, unassigns classes, and keeps attendance/marks/payroll records.
                  </p>
                </div>
              </label>
            )}
            <label
              className={`flex items-start gap-2.5 p-3 rounded-[10px] border cursor-pointer transition-colors ${
                mode === 'delete'
                  ? 'border-[#D4574B] bg-[#FEF2F2]'
                  : 'border-[#E3E8EE] hover:bg-[#F6F7F9]'
              }`}
            >
              <input
                type="radio"
                name="teacher-remove-mode"
                checked={mode === 'delete'}
                onChange={() => setMode('delete')}
                className="mt-0.5"
              />
              <div>
                <p className="font-semibold text-[#991B1B]">Delete Permanently</p>
                <p className="text-[11px] text-[#7F1D1D]">
                  Deletes the teacher profile from the directory and unassigns all classes and timetable periods.
                </p>
              </div>
            </label>
          </div>

          {(assignedSections.length > 0 || assignedSlots.length > 0) &&
            replacementOptions.length > 0 && (
              <div>
                <label className="block font-semibold mb-1" style={{ color: 'var(--text-main)' }}>
                  Assign Replacement Teacher (optional)
                </label>
                <select
                  value={replacementId}
                  onChange={(e) => setReplacementId(e.target.value)}
                  className="themed-input w-full px-3 py-2 text-xs"
                >
                  <option value="">No replacement (leave unassigned)</option>
                  {replacementOptions.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.fullName} ({t.subjectSpecialty})
                    </option>
                  ))}
                </select>
              </div>
            )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1" style={{ color: 'var(--text-main)' }}>
                Reason
              </label>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="themed-input w-full px-3 py-2 text-xs"
              >
                {REMOVAL_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1" style={{ color: 'var(--text-main)' }}>
                Effective Date
              </label>
              <input
                type="date"
                value={effectiveDate}
                onChange={(e) => setEffectiveDate(e.target.value)}
                className="themed-input w-full px-3 py-2 text-xs font-mono-num"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold mb-1" style={{ color: 'var(--text-main)' }}>
              Note (optional)
            </label>
            <input
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              placeholder="Saved in Activity Log..."
              className="themed-input w-full px-3 py-2 text-xs"
            />
          </div>
        </div>

        <div
          className="px-5 py-3 border-t flex items-center justify-end gap-2"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-page)' }}
        >
          <button type="button" onClick={onClose} className="btn-secondary px-4 py-1.5 text-xs font-semibold">
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="px-4 py-1.5 rounded-[9px] text-xs font-semibold text-white bg-[#D4574B] hover:bg-[#B9463B] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            {mode === 'delete' ? <Trash2 className="w-3.5 h-3.5" /> : <UserMinus className="w-3.5 h-3.5" />}
            {mode === 'delete' ? 'Delete Permanently' : 'Remove Teacher'}
          </button>
        </div>
      </div>
    </div>
  );
};

interface TeacherProfileModalProps {
  teacher: Teacher;
  onClose: () => void;
  onRemoved?: (message: string, snapshot: TeacherRemovalUndoSnapshot) => void;
}

export const TeacherProfileModal: React.FC<TeacherProfileModalProps> = ({
  teacher,
  onClose,
  onRemoved,
}) => {
  const { db, setDb, session, logActivity, updateSessionAvatar } = useSchool();
  const [removeConfirmOpen, setRemoveConfirmOpen] = useState(false);

  const liveTeacher = db.teachers.find((t) => t.id === teacher.id) || teacher;
  const isAdminEditor =
    session?.portal === 'admin' &&
    (session.subRoleLabel === 'Admin' ||
      session.subRoleLabel === 'Principal' ||
      session.permissions.includes('manage_teachers'));
  const isSelfTeacher = session?.portal === 'teacher' && session.userId === liveTeacher.id;
  const canEdit = isAdminEditor || isSelfTeacher;

  const assignedSection = (db.sections || []).find(
    (s) =>
      s.id === liveTeacher.classTeacherSectionId ||
      (s.classTeacherId === liveTeacher.id && s.status === 'Active')
  );
  const classObj = db.classes.find(
    (c) => c.id === (assignedSection?.classId || liveTeacher.classTeacherOf)
  );
  const assignedSectionLabel = assignedSection
    ? formatClassSection(classObj?.name, assignedSection.name)
    : classObj
    ? classObj.name
    : 'Not Assigned';

  const handlePhotoChange = (nextUrl: string) => {
    if (!canEdit) return;
    setDb((prev) => ({
      ...prev,
      teachers: prev.teachers.map((t) =>
        t.id === liveTeacher.id
          ? {
              ...t,
              photoUrl: nextUrl,
              // Explicitly preserve faceDescriptor and faceEnrolledAt
              faceDescriptor: t.faceDescriptor,
              faceEnrolledAt: t.faceEnrolledAt,
            }
          : t
      ),
      salarySetups: prev.salarySetups.map((s) =>
        s.staffId === liveTeacher.id ? { ...s, photoUrl: nextUrl } : s
      ),
    }));
    if (session?.userId === liveTeacher.id) {
      updateSessionAvatar(nextUrl);
    }
    logActivity(
      nextUrl ? 'Photo Updated' : 'Photo Removed',
      `${session?.displayName || 'User'} ${nextUrl ? 'updated' : 'removed'} profile photo for Teacher ${liveTeacher.fullName} (${liveTeacher.employeeId}) at ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 overflow-y-auto">
      <div
        className="w-full max-w-2xl rounded-[14px] border shadow-xl overflow-hidden my-auto"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div
          className="px-5 py-4 border-b flex items-center justify-between"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div>
            <h3 className="text-base font-semibold" style={{ color: 'var(--text-main)' }}>
              Teacher Profile
            </h3>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              {liveTeacher.employeeId} · {liveTeacher.designation}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close teacher profile"
            className="p-1.5 rounded-[8px] border hover:bg-[#F9F9F7]"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          <ProfilePhotoPicker
            name={liveTeacher.fullName}
            photoUrl={liveTeacher.photoUrl}
            label="Teacher Profile Photo"
            sampleCategory="teacher"
            variant="modal"
            canEdit={canEdit}
            onChange={handlePhotoChange}
          />

          <div className="border-t pt-4 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm" style={{ borderColor: 'var(--border-subtle)' }}>
            <div>
              <p className="text-[11px] uppercase tracking-wider font-medium" style={{ color: 'var(--text-secondary)' }}>Name</p>
              <p className="font-semibold" style={{ color: 'var(--text-main)' }}>{liveTeacher.fullName}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider font-medium" style={{ color: 'var(--text-secondary)' }}>Role</p>
              <p className="font-medium" style={{ color: 'var(--text-main)' }}>Teacher ({liveTeacher.designation})</p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider font-medium" style={{ color: 'var(--text-secondary)' }}>Employee ID</p>
              <p className="font-mono-num font-medium" style={{ color: 'var(--text-main)' }}>{liveTeacher.employeeId}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider font-medium" style={{ color: 'var(--text-secondary)' }}>Subject</p>
              <p className="font-medium" style={{ color: 'var(--text-main)' }}>{liveTeacher.subjectSpecialty}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider font-medium" style={{ color: 'var(--text-secondary)' }}>Class Teacher of</p>
              <p className="font-medium" style={{ color: 'var(--text-main)' }}>{assignedSectionLabel}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider font-medium" style={{ color: 'var(--text-secondary)' }}>Email</p>
              <p className="font-medium break-all" style={{ color: 'var(--text-main)' }}>{liveTeacher.email}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider font-medium" style={{ color: 'var(--text-secondary)' }}>Phone</p>
              <p className="font-mono-num font-medium" style={{ color: 'var(--text-main)' }}>{liveTeacher.phone}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider font-medium" style={{ color: 'var(--text-secondary)' }}>School</p>
              <p className="font-medium" style={{ color: 'var(--text-main)' }}>{db.settings.schoolName}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider font-medium" style={{ color: 'var(--text-secondary)' }}>Joining Date</p>
              <p className="font-mono-num font-medium" style={{ color: 'var(--text-main)' }}>{liveTeacher.joiningDate}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider font-medium" style={{ color: 'var(--text-secondary)' }}>Employment Type</p>
              <p className="font-medium" style={{ color: 'var(--text-main)' }}>{liveTeacher.employmentType}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider font-medium" style={{ color: 'var(--text-secondary)' }}>Status</p>
              <p
                className="font-semibold"
                style={{
                  color:
                    liveTeacher.status === 'Active'
                      ? '#2E8B68'
                      : liveTeacher.status === 'On Leave'
                        ? '#B7791F'
                        : '#C0392B',
                }}
              >
                {liveTeacher.status}
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider font-medium" style={{ color: 'var(--text-secondary)' }}>Login ID</p>
              <p className="font-mono-num font-medium" style={{ color: 'var(--text-main)' }}>{liveTeacher.loginId}</p>
            </div>
          </div>
        </div>

        <div className="px-5 py-3 border-t flex flex-wrap items-center justify-between gap-2" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-page)' }}>
          <div className="flex flex-wrap items-center gap-2">
            {isAdminEditor && liveTeacher.status !== 'Archived' && (
              <button
                type="button"
                onClick={() => setRemoveConfirmOpen(true)}
                className="px-3.5 py-1.5 rounded-[9px] border border-[#FECACA] bg-[#FEF2F2] text-[#D4574B] hover:bg-[#D4574B] hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <UserMinus className="w-3.5 h-3.5" />
                Remove Teacher
              </button>
            )}
            {isAdminEditor && liveTeacher.status === 'Archived' && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setDb((prev) => ({
                      ...prev,
                      teachers: prev.teachers.map((t) =>
                        t.id === liveTeacher.id ? { ...t, status: 'Active' } : t
                      ),
                      salarySetups: prev.salarySetups.map((s) =>
                        s.staffId === liveTeacher.id
                          ? { ...s, status: 'Active', archived: false }
                          : s
                      ),
                    }));
                    logActivity(
                      'Teacher Restored',
                      `Restored ${liveTeacher.fullName} (${liveTeacher.employeeId}) to active directory`
                    );
                    onClose();
                  }}
                  className="px-3.5 py-1.5 rounded-[9px] border border-[#B8E0CE] bg-[#E8F6EF] text-[#2E9E6B] hover:bg-[#2E9E6B] hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Restore Teacher
                </button>
                <button
                  type="button"
                  onClick={() => setRemoveConfirmOpen(true)}
                  className="px-3.5 py-1.5 rounded-[9px] border border-[#FECACA] bg-[#FEF2F2] text-[#D4574B] hover:bg-[#D4574B] hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Permanently
                </button>
              </>
            )}
          </div>
          <button type="button" onClick={onClose} className="btn-secondary px-4 py-1.5 text-xs">
            Close
          </button>
        </div>
      </div>

      {removeConfirmOpen && (
        <RemoveTeacherConfirmModal
          teacher={liveTeacher}
          onClose={() => setRemoveConfirmOpen(false)}
          onRemoved={(msg, snapshot) => {
            onRemoved?.(msg, snapshot);
            onClose();
          }}
        />
      )}
    </div>
  );
};

interface StudentProfileModalProps {
  student: Student;
  onClose: () => void;
}

export const StudentProfileModal: React.FC<StudentProfileModalProps> = ({ student, onClose }) => {
  const { db, setDb, session, currentAcademicYear, logActivity, updateSessionAvatar } = useSchool();
  const liveStudent = db.students.find((s) => s.id === student.id) || student;
  const classObj = db.classes.find((c) => c.id === liveStudent.classId);
  const classSectionLabel = formatClassSection(classObj?.name, liveStudent.section);
  const sectionTeacher = getStudentSectionTeacher(db, liveStudent);

  const canManageFees =
    session?.portal === 'admin' &&
    ['Admin', 'Principal', 'Accountant'].includes(session.subRoleLabel);
  const canCancelReceipt =
    session?.portal === 'admin' && ['Admin', 'Principal'].includes(session.subRoleLabel);
  const canViewFees = canManageFees || (session?.portal === 'student' && session.userId === liveStudent.id);

  const [tab, setTab] = useState<'profile' | 'fees'>('profile');
  const [showAddAdmFee, setShowAddAdmFee] = useState(false);
  const [admDraft, setAdmDraft] = useState<AdmissionFeeDraft>(() =>
    createDefaultAdmissionFeeDraft(db.feeStructures, liveStudent.classId, true)
  );
  const [admError, setAdmError] = useState('');
  const [previewFee, setPreviewFee] = useState<FeeRecord | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  const studentFees = db.fees
    .filter((f) => f.studentId === liveStudent.id)
    .sort((a, b) => b.dueDate.localeCompare(a.dueDate));
  const hasActiveAdmissionFee = studentFees.some(
    (f) => f.feeType === 'Admission Fee' && !f.cancelled
  );
  const siblingDetected =
    liveStudent.siblingIds.length > 0
      ? (() => {
          const sib = db.students.find((s) => s.id === liveStudent.siblingIds[0]);
          return sib ? { name: sib.fullName, discountPct: liveStudent.siblingDiscountPct || 15 } : null;
        })()
      : null;

  const canEdit =
    (session?.portal === 'admin' &&
      (session.subRoleLabel === 'Admin' ||
        session.subRoleLabel === 'Principal' ||
        session.permissions.includes('manage_students'))) ||
    (session?.portal === 'student' && session.userId === liveStudent.id);

  const handleSaveAdmissionFee = () => {
    setAdmError('');
    const err = validateAdmissionFeeDraft({ ...admDraft, enabled: true });
    if (err) {
      setAdmError(err);
      return;
    }
    const created = buildAdmissionFeeRecord({
      studentId: liveStudent.id,
      classId: liveStudent.classId,
      academicYearId: currentAcademicYear?.id || 'ay-2026',
      draft: { ...admDraft, enabled: true },
    });
    const totals = computeAdmissionFeeTotals({ ...admDraft, enabled: true });
    setDb((prev) => ({ ...prev, fees: [created, ...prev.fees] }));
    logActivity(
      'Admission Fee Created',
      `Added Admission Fee ${created.voucherNo} for ${liveStudent.fullName} (${formatPKR(created.totalAmount)}, ${created.status})`
    );
    if (totals.discountAmount > 0) {
      logActivity(
        'Admission Fee Discount Applied',
        `Applied ${formatPKR(totals.discountAmount)} (${admDraft.discountReason}) concession on ${created.voucherNo}`
      );
    }
    if (created.paidAmount > 0) {
      logActivity(
        'Admission Fee Collected',
        `Collected ${formatPKR(created.paidAmount)} via ${created.paymentMethod || 'Cash'} for ${liveStudent.fullName} (${created.voucherNo})`
      );
    }
    setShowAddAdmFee(false);
    setPreviewFee(created);
  };

  const handleCancelFee = (fee: FeeRecord) => {
    if (!canCancelReceipt) return;
    const reason = cancelReason.trim();
    if (!reason) return;
    setDb((prev) => ({
      ...prev,
      fees: prev.fees.map((f) =>
        f.id === fee.id
          ? {
              ...f,
              cancelled: true,
              cancelReason: reason,
              cancelledBy: session?.displayName || 'Admin',
              cancelledAt: todayISO(),
            }
          : f
      ),
    }));
    logActivity(
      'Fee Receipt Cancelled',
      `Cancelled ${fee.feeType} ${fee.voucherNo} for ${liveStudent.fullName}. Reason: ${reason}`
    );
    setCancellingId(null);
    setCancelReason('');
  };

  const handlePhotoChange = (nextUrl: string) => {
    if (!canEdit) return;
    setDb((prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        s.id === liveStudent.id
          ? {
              ...s,
              photoUrl: nextUrl,
              faceDescriptor: s.faceDescriptor,
              faceEnrolledAt: s.faceEnrolledAt,
            }
          : s
      ),
    }));
    if (session?.userId === liveStudent.id) {
      updateSessionAvatar(nextUrl);
    }
    logActivity(
      nextUrl ? 'Photo Updated' : 'Photo Removed',
      `${session?.displayName || 'User'} ${nextUrl ? 'updated' : 'removed'} profile photo for Student ${liveStudent.fullName} (${liveStudent.admissionNo})`
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 overflow-y-auto">
      <div
        className="w-full max-w-2xl rounded-[14px] border shadow-xl overflow-hidden my-auto"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div
          className="px-5 py-4 border-b flex items-center justify-between"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div>
            <h3 className="text-base font-semibold" style={{ color: 'var(--text-main)' }}>
              Student Profile
            </h3>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              {liveStudent.admissionNo} · {classSectionLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close student profile"
            className="p-1.5 rounded-[8px] border hover:bg-[#F9F9F7]"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {canViewFees && (
          <div className="px-5 pt-3 border-b flex items-center gap-2" style={{ borderColor: 'var(--border-subtle)' }}>
            <button
              type="button"
              onClick={() => setTab('profile')}
              className={`px-3 py-2 text-xs font-semibold border-b-2 transition-colors ${
                tab === 'profile'
                  ? 'border-[#0F1F3D] text-[#0F1F3D]'
                  : 'border-transparent text-[#64748B] hover:text-[#0F1F3D]'
              }`}
            >
              Profile Details
            </button>
            <button
              type="button"
              onClick={() => setTab('fees')}
              className={`px-3 py-2 text-xs font-semibold border-b-2 transition-colors inline-flex items-center gap-1.5 ${
                tab === 'fees'
                  ? 'border-[#0F1F3D] text-[#0F1F3D]'
                  : 'border-transparent text-[#64748B] hover:text-[#0F1F3D]'
              }`}
            >
              <Receipt className="w-3.5 h-3.5" />
              Fees ({studentFees.length})
            </button>
          </div>
        )}

        <div className="p-5 space-y-5 max-h-[70vh] overflow-y-auto">
          {tab === 'profile' || !canViewFees ? (
            <>
              <ProfilePhotoPicker
                name={liveStudent.fullName}
                photoUrl={liveStudent.photoUrl}
                label="Student Profile Photo"
                sampleCategory="student"
                variant="modal"
                canEdit={canEdit}
                onChange={handlePhotoChange}
              />

              <div className="border-t pt-4 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm" style={{ borderColor: 'var(--border-subtle)' }}>
                <div>
                  <p className="text-[11px] uppercase tracking-wider font-medium" style={{ color: 'var(--text-secondary)' }}>Full Name</p>
                  <p className="font-semibold" style={{ color: 'var(--text-main)' }}>{liveStudent.fullName}</p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider font-medium" style={{ color: 'var(--text-secondary)' }}>Father / Guardian</p>
                  <p className="font-medium" style={{ color: 'var(--text-main)' }}>{liveStudent.fatherName}</p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider font-medium" style={{ color: 'var(--text-secondary)' }}>Admission No &amp; Roll</p>
                  <p className="font-mono-num font-medium" style={{ color: 'var(--text-main)' }}>
                    {liveStudent.admissionNo} · Roll #{liveStudent.rollNo}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider font-medium" style={{ color: 'var(--text-secondary)' }}>Class &amp; Section</p>
                  <p className="font-medium" style={{ color: 'var(--text-main)' }}>{classSectionLabel}</p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider font-medium" style={{ color: 'var(--text-secondary)' }}>Class Teacher</p>
                  <p className="font-medium" style={{ color: 'var(--text-main)' }}>{sectionTeacher?.fullName || 'Not Assigned'}</p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider font-medium" style={{ color: 'var(--text-secondary)' }}>Contact Number</p>
                  <p className="font-mono-num font-medium" style={{ color: 'var(--text-main)' }}>{liveStudent.contact}</p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider font-medium" style={{ color: 'var(--text-secondary)' }}>School</p>
                  <p className="font-medium" style={{ color: 'var(--text-main)' }}>{db.settings.schoolName}</p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider font-medium" style={{ color: 'var(--text-secondary)' }}>Login ID</p>
                  <p className="font-mono-num font-medium" style={{ color: 'var(--text-main)' }}>{liveStudent.loginId}</p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider font-medium" style={{ color: 'var(--text-secondary)' }}>Status</p>
                  <p className="font-semibold" style={{ color: liveStudent.status === 'Active' ? '#2E8B68' : '#C0392B' }}>
                    {liveStudent.status}
                  </p>
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              {canManageFees && !hasActiveAdmissionFee && !showAddAdmFee && (
                <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-3.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-[#0F1F3D]">No Admission Fee recorded yet</p>
                    <p className="text-[11px] text-[#4B5875]">
                      Collect now or create a pending admission fee voucher in PKR.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAdmDraft(createDefaultAdmissionFeeDraft(db.feeStructures, liveStudent.classId, true));
                      setAdmError('');
                      setShowAddAdmFee(true);
                    }}
                    className="btn-primary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Admission Fee
                  </button>
                </div>
              )}

              {showAddAdmFee && (
                <div className="space-y-3">
                  <AdmissionFeeCard
                    classId={liveStudent.classId}
                    feeStructures={db.feeStructures}
                    draft={{ ...admDraft, enabled: true }}
                    onChange={(next) => {
                      setAdmDraft({ ...next, enabled: true });
                      if (admError) setAdmError('');
                    }}
                    siblingDetected={siblingDetected}
                    hideToggle
                    errorMsg={admError}
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddAdmFee(false)}
                      className="btn-secondary px-3 py-1.5 text-xs font-semibold"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveAdmissionFee}
                      className="btn-success px-4 py-1.5 text-xs font-semibold"
                    >
                      Save Admission Fee
                    </button>
                  </div>
                </div>
              )}

              {studentFees.length === 0 ? (
                <p className="text-xs text-center py-6" style={{ color: 'var(--text-secondary)' }}>
                  No fee records found for this student.
                </p>
              ) : (
                <div className="space-y-2">
                  {studentFees.map((f) => (
                    <div
                      key={f.id}
                      className={`rounded-lg border p-3 text-xs space-y-2 ${f.cancelled ? 'opacity-70 bg-[#F8FAFC]' : ''}`}
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold" style={{ color: 'var(--text-main)' }}>
                            {f.feeType} · {f.period}
                          </p>
                          <p className="font-mono-num text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                            {f.voucherNo} · Due {f.dueDate}
                            {f.paidDate ? ` · Paid ${f.paidDate}` : ''}
                          </p>
                        </div>
                        <div className="text-right font-mono-num">
                          <p className="font-bold">{formatPKR(f.totalAmount)}</p>
                          <p
                            className="text-[11px] font-semibold"
                            style={{
                              color: f.cancelled
                                ? '#D4574B'
                                : f.status === 'Paid'
                                ? '#2E9E6B'
                                : f.status === 'Partial'
                                ? '#D9902F'
                                : '#D4574B',
                            }}
                          >
                            {f.cancelled ? 'Cancelled' : `${f.status} (Paid ${formatPKR(f.paidAmount)})`}
                          </p>
                        </div>
                      </div>
                      {f.cancelled && f.cancelReason && (
                        <p className="text-[11px] text-[#991B1B]">
                          Cancelled reason: {f.cancelReason}
                        </p>
                      )}
                      <div className="flex flex-wrap justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setPreviewFee(f)}
                          className="btn-secondary px-2.5 py-1 text-[11px] font-semibold inline-flex items-center gap-1"
                        >
                          <Receipt className="w-3 h-3" />
                          {f.paidAmount > 0 ? 'Receipt' : 'Voucher'}
                        </button>
                        {canCancelReceipt && !f.cancelled && (
                          <button
                            type="button"
                            onClick={() => {
                              setCancellingId(cancellingId === f.id ? null : f.id);
                              setCancelReason('');
                            }}
                            className="px-2.5 py-1 rounded-md border border-[#FECACA] bg-[#FEF2F2] text-[#D4574B] text-[11px] font-semibold inline-flex items-center gap-1"
                          >
                            <Ban className="w-3 h-3" />
                            Cancel
                          </button>
                        )}
                      </div>
                      {cancellingId === f.id && (
                        <div className="pt-2 border-t flex flex-wrap gap-2" style={{ borderColor: 'var(--border-subtle)' }}>
                          <input
                            value={cancelReason}
                            onChange={(e) => setCancelReason(e.target.value)}
                            placeholder="Reason for cancellation (required)..."
                            className="themed-input flex-1 min-w-[180px] px-2.5 py-1 text-xs"
                          />
                          <button
                            type="button"
                            disabled={!cancelReason.trim()}
                            onClick={() => handleCancelFee(f)}
                            className="px-3 py-1 rounded-md bg-[#D4574B] text-white text-xs font-semibold disabled:opacity-50"
                          >
                            Confirm Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t flex justify-end" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-page)' }}>
          <button type="button" onClick={onClose} className="btn-secondary px-4 py-1.5 text-xs">
            Close
          </button>
        </div>
      </div>

      <AdmissionFeeReceiptModal
        open={Boolean(previewFee)}
        onClose={() => setPreviewFee(null)}
        school={db.settings}
        fee={previewFee}
        studentName={liveStudent.fullName}
        admissionNo={liveStudent.admissionNo}
        classLabel={classSectionLabel}
      />
    </div>
  );
};

interface AdminProfileModalProps {
  user: RoleUser;
  onClose: () => void;
}

export const AdminProfileModal: React.FC<AdminProfileModalProps> = ({ user, onClose }) => {
  const { db, setDb, session, logActivity, updateSessionAvatar } = useSchool();
  const liveUser = db.roleUsers.find((u) => u.id === user.id) || user;
  const canEdit = session?.portal === 'admin' && session.userId === liveUser.id;

  const handlePhotoChange = (nextUrl: string) => {
    if (!canEdit) return;
    setDb((prev) => ({
      ...prev,
      roleUsers: prev.roleUsers.map((u) => (u.id === liveUser.id ? { ...u, photoUrl: nextUrl } : u)),
    }));
    updateSessionAvatar(nextUrl);
    logActivity(
      nextUrl ? 'Photo Updated' : 'Photo Removed',
      `${liveUser.name} ${nextUrl ? 'updated' : 'removed'} admin profile photo`
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 overflow-y-auto">
      <div
        className="w-full max-w-xl rounded-[14px] border shadow-xl overflow-hidden my-auto"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div
          className="px-5 py-4 border-b flex items-center justify-between"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div>
            <h3 className="text-base font-semibold" style={{ color: 'var(--text-main)' }}>
              Administrator Profile
            </h3>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              {liveUser.role} · {db.settings.schoolName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close admin profile"
            className="p-1.5 rounded-[8px] border hover:bg-[#F9F9F7]"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          <ProfilePhotoPicker
            name={liveUser.name}
            photoUrl={liveUser.photoUrl || ''}
            label="Admin Profile Photo"
            sampleCategory="teacher"
            variant="modal"
            canEdit={canEdit}
            onChange={handlePhotoChange}
          />

          <div className="border-t pt-4 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm" style={{ borderColor: 'var(--border-subtle)' }}>
            <div>
              <p className="text-[11px] uppercase tracking-wider font-medium" style={{ color: 'var(--text-secondary)' }}>Name</p>
              <p className="font-semibold" style={{ color: 'var(--text-main)' }}>{liveUser.name}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider font-medium" style={{ color: 'var(--text-secondary)' }}>Role</p>
              <p className="font-medium" style={{ color: 'var(--text-main)' }}>{liveUser.role}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider font-medium" style={{ color: 'var(--text-secondary)' }}>Email</p>
              <p className="font-medium break-all" style={{ color: 'var(--text-main)' }}>{liveUser.email}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider font-medium" style={{ color: 'var(--text-secondary)' }}>Username</p>
              <p className="font-mono-num font-medium" style={{ color: 'var(--text-main)' }}>{liveUser.username}</p>
            </div>
          </div>
        </div>

        <div className="px-5 py-3 border-t flex justify-end" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-page)' }}>
          <button type="button" onClick={onClose} className="btn-secondary px-4 py-1.5 text-xs">
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
