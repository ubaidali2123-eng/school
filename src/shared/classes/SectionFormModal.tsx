import React, { useState, useEffect } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { ClassSection } from '../../types/school';
import { Modal } from '../../components/CommonUI';
import { formatClassSection, getSectionStudents, syncClassesWithSections } from '../../utils/sections';

interface SectionFormModalProps {
  open: boolean;
  defaultClassId?: string;
  editingSection: ClassSection | null;
  onClose: () => void;
  onSaved: (sectionId: string) => void;
}

const QUICK_NAMES = ['A', 'B', 'C', 'D', 'E'];

export const SectionFormModal: React.FC<SectionFormModalProps> = ({
  open,
  defaultClassId,
  editingSection,
  onClose,
  onSaved,
}) => {
  const { db, setDb, currentAcademicYear, logActivity } = useSchool();
  const activeClasses = db.classes.filter((c) => !c.archived).slice().sort((a, b) => a.order - b.order);

  const [classId, setClassId] = useState(defaultClassId || activeClasses[0]?.id || '');
  const [sectionName, setSectionName] = useState('A');
  const [academicYearId, setAcademicYearId] = useState(currentAcademicYear?.id || db.academicYears[0]?.id || 'ay-2026');
  const [classTeacherId, setClassTeacherId] = useState('');
  const [room, setRoom] = useState('');
  const [capacity, setCapacity] = useState(35);
  const [medium, setMedium] = useState<'English' | 'Urdu'>('English');
  const [shift, setShift] = useState<'' | 'Morning' | 'Evening'>('Morning');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setErrorMsg('');
    if (editingSection) {
      setClassId(editingSection.classId);
      setSectionName(editingSection.name);
      setAcademicYearId(editingSection.academicYearId);
      setClassTeacherId(editingSection.classTeacherId || '');
      setRoom(editingSection.room || '');
      setCapacity(editingSection.capacity || 35);
      setMedium(editingSection.medium || 'English');
      setShift(editingSection.shift || '');
    } else {
      const targetClsId = defaultClassId || activeClasses[0]?.id || '';
      setClassId(targetClsId);
      const existingNames = new Set(
        (db.sections || [])
          .filter((s) => s.classId === targetClsId && s.status === 'Active')
          .map((s) => s.name.toUpperCase())
      );
      const nextLetter = QUICK_NAMES.find((l) => !existingNames.has(l)) || 'A';
      setSectionName(nextLetter);
      setAcademicYearId(currentAcademicYear?.id || db.academicYears[0]?.id || 'ay-2026');
      setClassTeacherId('');
      setRoom('');
      setCapacity(35);
      setMedium('English');
      setShift('Morning');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editingSection, defaultClassId]);

  const cleanName = sectionName.trim().toUpperCase();
  const selectedCls = db.classes.find((c) => c.id === classId);
  const selectedAy = db.academicYears.find((y) => y.id === academicYearId) || currentAcademicYear;
  const enrolledCount = editingSection
    ? getSectionStudents(db, editingSection.classId, editingSection.name).length
    : 0;

  // One teacher can be class teacher of only one active section
  const existingTeacherSection = classTeacherId
    ? (db.sections || []).find(
        (s) =>
          s.status === 'Active' &&
          s.classTeacherId === classTeacherId &&
          s.id !== editingSection?.id
      )
    : undefined;
  const existingTeacherCls = existingTeacherSection
    ? db.classes.find((c) => c.id === existingTeacherSection.classId)
    : undefined;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!classId || !selectedCls) {
      setErrorMsg('Please choose a class.');
      return;
    }
    if (!cleanName) {
      setErrorMsg('Section name is required (for example A, B, or C).');
      return;
    }
    if (!Number.isFinite(capacity) || capacity <= 0) {
      setErrorMsg('Capacity must be a positive number.');
      return;
    }
    if (editingSection && capacity < enrolledCount) {
      setErrorMsg(
        `Capacity cannot be less than currently enrolled students (${enrolledCount}).`
      );
      return;
    }

    const ayId = selectedAy?.id || academicYearId || 'ay-2026';
    const ayName = selectedAy?.name || db.settings.academicSessionLabel || '2026-2027';

    // Unique rule: same class + section + academic year cannot exist twice
    const duplicate = (db.sections || []).find(
      (s) =>
        s.id !== editingSection?.id &&
        s.classId === classId &&
        s.name.toUpperCase() === cleanName &&
        s.academicYearId === ayId
    );
    if (duplicate) {
      setErrorMsg(
        `${formatClassSection(selectedCls.name, cleanName)} already exists for academic year ${ayName}.`
      );
      return;
    }

    const targetId = editingSection?.id || `sec-${classId}-${cleanName.toLowerCase()}-${Date.now()}`;
    const displayLabel = formatClassSection(selectedCls.name, cleanName);

    setDb((prev) => {
      const prevSections = prev.sections || [];
      let nextSections: ClassSection[];

      if (editingSection) {
        nextSections = prevSections.map((s) => {
          if (s.id === editingSection.id) {
            return {
              ...s,
              classId,
              name: cleanName,
              academicYearId: ayId,
              academicYearName: ayName,
              classTeacherId,
              room: room.trim(),
              capacity: Number(capacity),
              medium,
              shift: shift || undefined,
            };
          }
          // Enforce 1-teacher-1-section rule when reassigned
          if (classTeacherId && s.classTeacherId === classTeacherId && s.status === 'Active') {
            return { ...s, classTeacherId: '' };
          }
          return s;
        });
      } else {
        const cleaned = classTeacherId
          ? prevSections.map((s) =>
              s.classTeacherId === classTeacherId && s.status === 'Active'
                ? { ...s, classTeacherId: '' }
                : s
            )
          : prevSections;

        const created: ClassSection = {
          id: targetId,
          classId,
          name: cleanName,
          academicYearId: ayId,
          academicYearName: ayName,
          classTeacherId,
          room: room.trim() || `Room ${cleanName}`,
          capacity: Number(capacity),
          medium,
          shift: shift || undefined,
          status: 'Active',
          hasHistory: false,
        };
        nextSections = [...cleaned, created];
      }

      // If section name changed during edit, update referencing students/attendance/timetable/homework
      const oldName = editingSection?.name;
      const renamed = Boolean(editingSection && oldName && oldName !== cleanName);

      const nextStudents = renamed
        ? prev.students.map((st) =>
            st.classId === classId && st.section === oldName ? { ...st, section: cleanName } : st
          )
        : prev.students;

      const nextAttendance = renamed
        ? prev.studentAttendance.map((a) =>
            a.classId === classId && a.section === oldName ? { ...a, section: cleanName } : a
          )
        : prev.studentAttendance;

      const nextTimetable = renamed
        ? prev.timetable.map((t) =>
            t.classId === classId && t.section === oldName ? { ...t, section: cleanName } : t
          )
        : prev.timetable;

      const nextHomework = renamed
        ? prev.homeworkDigests.map((h) =>
            h.classId === classId && h.section === oldName ? { ...h, section: cleanName } : h
          )
        : prev.homeworkDigests;

      // Sync teacher classTeacherOf & classTeacherSectionId
      const nextTeachers = prev.teachers.map((t) => {
        if (classTeacherId && t.id === classTeacherId) {
          return { ...t, classTeacherOf: classId, classTeacherSectionId: targetId };
        }
        if (t.classTeacherSectionId === targetId || (editingSection && t.id === editingSection.classTeacherId && t.id !== classTeacherId)) {
          return { ...t, classTeacherOf: '', classTeacherSectionId: '' };
        }
        return t;
      });

      return {
        ...prev,
        sections: nextSections,
        classes: syncClassesWithSections(prev.classes, nextSections),
        students: nextStudents,
        studentAttendance: nextAttendance,
        timetable: nextTimetable,
        homeworkDigests: nextHomework,
        teachers: nextTeachers,
      };
    });

    logActivity(
      editingSection ? 'Section Updated' : 'Section Added',
      `${editingSection ? 'Updated' : 'Added'} section ${displayLabel} (${ayName})`
    );
    onSaved(targetId);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingSection ? `Edit Section · ${formatClassSection(selectedCls?.name, editingSection.name)}` : 'Add Section'}
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMsg && (
          <div
            className="p-3 rounded-[10px] border text-xs font-semibold flex items-center gap-2"
            style={{
              backgroundColor: 'var(--status-danger-soft)',
              borderColor: '#F2B8B5',
              color: 'var(--status-danger)',
            }}
          >
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Class *</label>
            <select
              disabled={Boolean(editingSection && enrolledCount > 0)}
              value={classId}
              onChange={(e) => setClassId(e.target.value)}
              className="themed-input w-full px-3 py-2 text-sm disabled:bg-[#F3F3F0]"
            >
              {activeClasses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Academic Year *</label>
            <select
              disabled={Boolean(editingSection && enrolledCount > 0)}
              value={academicYearId}
              onChange={(e) => setAcademicYearId(e.target.value)}
              className="themed-input w-full px-3 py-2 text-sm disabled:bg-[#F3F3F0]"
            >
              {db.academicYears.map((ay) => (
                <option key={ay.id} value={ay.id}>
                  {ay.name} {ay.isCurrent ? '(Current)' : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">Section Name *</label>
          <div className="flex flex-wrap items-center gap-2">
            {QUICK_NAMES.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setSectionName(q)}
                className="px-3 py-1.5 rounded-[8px] text-xs font-semibold border transition-colors"
                style={
                  cleanName === q
                    ? { backgroundColor: 'var(--btn-primary-bg)', color: '#FFFFFF', borderColor: 'var(--btn-primary-bg)' }
                    : { backgroundColor: '#FFFFFF', color: 'var(--text-main)', borderColor: 'var(--border-control)' }
                }
              >
                {q}
              </button>
            ))}
            <input
              required
              value={sectionName}
              onChange={(e) => setSectionName(e.target.value.toUpperCase())}
              placeholder="e.g. A, B, Green"
              className="themed-input flex-1 min-w-[110px] px-3 py-1.5 text-sm"
            />
          </div>
          <p className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>
            Preview display name: <strong style={{ color: 'var(--text-main)' }}>{formatClassSection(selectedCls?.name, cleanName || 'A')}</strong>
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">Class Teacher</label>
          <select
            value={classTeacherId}
            onChange={(e) => setClassTeacherId(e.target.value)}
            className="themed-input w-full px-3 py-2 text-sm"
          >
            <option value="">Assign later</option>
            {db.teachers
              .filter((t) => t.status !== 'Archived')
              .map((t) => {
                const assignedSec = (db.sections || []).find(
                  (s) => s.status === 'Active' && s.classTeacherId === t.id && s.id !== editingSection?.id
                );
                const assignedCls = assignedSec
                  ? db.classes.find((c) => c.id === assignedSec.classId)
                  : undefined;
                return (
                  <option key={t.id} value={t.id}>
                    {t.fullName}
                    {assignedSec
                      ? ` (Currently: ${formatClassSection(assignedCls?.name, assignedSec.name)})`
                      : ''}
                  </option>
                );
              })}
          </select>
          {existingTeacherSection && (
            <div
              className="mt-1.5 p-2.5 rounded-[8px] border text-xs flex items-start gap-2"
              style={{
                backgroundColor: 'var(--status-warning-soft)',
                borderColor: '#EBD39D',
                color: '#8A5A00',
              }}
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>
                One teacher can be class teacher of only one section. This teacher is already assigned to{' '}
                <strong>{formatClassSection(existingTeacherCls?.name, existingTeacherSection.name)}</strong>; saving will move their class teacher role here.
              </span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Room *</label>
            <input
              required
              value={room}
              onChange={(e) => setRoom(e.target.value)}
              placeholder="e.g. C-302"
              className="themed-input w-full px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Capacity *</label>
            <input
              type="number"
              min={1}
              required
              value={capacity}
              onChange={(e) => setCapacity(Number(e.target.value))}
              className="themed-input w-full px-3 py-2 text-sm font-mono-num"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Medium *</label>
            <select
              value={medium}
              onChange={(e) => setMedium(e.target.value as 'English' | 'Urdu')}
              className="themed-input w-full px-3 py-2 text-sm"
            >
              <option value="English">English</option>
              <option value="Urdu">Urdu</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Shift (Optional)</label>
            <select
              value={shift}
              onChange={(e) => setShift(e.target.value as '' | 'Morning' | 'Evening')}
              className="themed-input w-full px-3 py-2 text-sm"
            >
              <option value="">Not specified</option>
              <option value="Morning">Morning</option>
              <option value="Evening">Evening</option>
            </select>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <button type="button" onClick={onClose} className="btn-secondary px-4 py-2 text-xs font-semibold">
            Cancel
          </button>
          <button type="submit" className="btn-primary px-4 py-2 text-xs font-semibold">
            {editingSection ? 'Save Changes' : 'Create Section'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
