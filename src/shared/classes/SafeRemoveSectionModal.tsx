import React, { useState, useEffect } from 'react';
import { AlertTriangle, Archive, CheckCircle2, Trash2, Users } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { ClassSection } from '../../types/school';
import { Modal } from '../../components/CommonUI';
import { todayISO } from '../../utils/formatters';
import {
  formatClassSection,
  getAllActiveSections,
  getSectionStudents,
  syncClassesWithSections,
} from '../../utils/sections';

interface SafeRemoveSectionModalProps {
  target: ClassSection | null;
  onClose: () => void;
  onArchived: (section: ClassSection, label: string, previousTeacherId?: string) => void;
  onDeleted: (sectionId: string) => void;
}

export const SafeRemoveSectionModal: React.FC<SafeRemoveSectionModalProps> = ({
  target,
  onClose,
  onArchived,
  onDeleted,
}) => {
  const { db, setDb, logActivity } = useSchool();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [moveOpen, setMoveOpen] = useState(false);
  const [moveMode, setMoveMode] = useState<'all' | 'selected'>('all');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [destSectionId, setDestSectionId] = useState('');
  const [moveError, setMoveError] = useState('');
  const [removeMode, setRemoveMode] = useState<'archive' | 'permanent'>('archive');
  const [confirmInput, setConfirmInput] = useState('');

  const today = todayISO();
  const enrolledStudents = target ? getSectionStudents(db, target.classId, target.name) : [];
  const otherSections = getAllActiveSections(db).filter((e) => e.section.id !== target?.id);

  useEffect(() => {
    if (!target) return;
    const stus = getSectionStudents(db, target.classId, target.name);
    setStep(stus.length > 0 ? 1 : 2);
    setMoveOpen(false);
    setMoveMode('all');
    setSelectedStudentIds(stus.map((s) => s.id));
    setDestSectionId(otherSections[0]?.section.id || '');
    setMoveError('');
    setRemoveMode('archive');
    setConfirmInput('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  if (!target) return null;

  const targetCls = db.classes.find((c) => c.id === target.classId);
  const displayTitle = formatClassSection(targetCls?.name, target.name);
  const destEntry = otherSections.find((e) => e.section.id === destSectionId);

  const handleMoveStudents = () => {
    setMoveError('');
    if (!destEntry) {
      setMoveError('Please select a destination section.');
      return;
    }
    const movingIds = new Set(
      moveMode === 'all' ? enrolledStudents.map((s) => s.id) : selectedStudentIds
    );
    if (movingIds.size === 0) {
      setMoveError('Select at least one student to move.');
      return;
    }
    if (movingIds.size > destEntry.capacityLeft) {
      setMoveError(
        `Capacity exceeded: ${destEntry.label} only has ${destEntry.capacityLeft} seat(s) left for ${movingIds.size} students.`
      );
      return;
    }

    setDb((prev) => {
      let nextRoll =
        prev.students.filter(
          (s) => s.classId === destEntry.cls.id && s.section === destEntry.section.name && !movingIds.has(s.id)
        ).length + 1;

      const nextStudents = prev.students.map((s) => {
        if (!movingIds.has(s.id)) return s;
        const assignedRoll = String(nextRoll).padStart(2, '0');
        nextRoll += 1;
        return {
          ...s,
          classId: destEntry.cls.id,
          section: destEntry.section.name,
          rollNo: assignedRoll,
        };
      });

      return { ...prev, students: nextStudents };
    });

    logActivity(
      'Students Moved',
      `Moved ${movingIds.size} students from ${displayTitle} to ${destEntry.label}`
    );

    setMoveOpen(false);
    if (enrolledStudents.length - movingIds.size <= 0) {
      setStep(2);
    }
  };

  const isConfirmMatch =
    confirmInput.trim() === target.name || confirmInput.trim() === displayTitle;

  const executeRemoval = () => {
    if (!isConfirmMatch) return;
    const targetId = target.id;
    const prevTeacherId = target.classTeacherId || '';

    if (removeMode === 'permanent' && !target.hasHistory) {
      setDb((prev) => {
        const nextSections = (prev.sections || []).filter((s) => s.id !== targetId);
        return {
          ...prev,
          sections: nextSections,
          classes: syncClassesWithSections(prev.classes, nextSections),
          teachers: prev.teachers.map((t) =>
            t.classTeacherSectionId === targetId
              ? { ...t, classTeacherOf: '', classTeacherSectionId: '' }
              : t
          ),
        };
      });
      logActivity('Section Deleted', `Permanently removed empty section ${displayTitle}`);
      onDeleted(targetId);
      onClose();
      return;
    }

    setDb((prev) => {
      const nextSections = (prev.sections || []).map((s) =>
        s.id === targetId
          ? { ...s, status: 'Archived' as const, archivedAt: today, classTeacherId: '' }
          : s
      );
      return {
        ...prev,
        sections: nextSections,
        classes: syncClassesWithSections(prev.classes, nextSections),
        teachers: prev.teachers.map((t) =>
          t.classTeacherSectionId === targetId
            ? { ...t, classTeacherOf: '', classTeacherSectionId: '' }
            : t
        ),
      };
    });

    logActivity('Section Archived', `Archived section ${displayTitle} (history preserved)`);
    onArchived(target, displayTitle, prevTeacherId);
    onClose();
  };

  return (
    <Modal open={!!target} onClose={onClose} title={`Archive / Remove · ${displayTitle}`} maxWidth="max-w-xl">
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-xs pb-2 border-b" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
          <span className={step === 1 ? 'font-semibold text-[var(--text-main)]' : ''}>1. Student Check</span>
          <span>·</span>
          <span className={step === 2 ? 'font-semibold text-[var(--text-main)]' : ''}>2. Archive or Delete</span>
          <span>·</span>
          <span className={step === 3 ? 'font-semibold text-[var(--text-main)]' : ''}>3. Confirmation</span>
        </div>

        {step === 1 && (
          <div className="space-y-4">
            <div
              className="p-4 rounded-[10px] border flex items-start gap-3"
              style={{ backgroundColor: 'var(--status-danger-soft)', borderColor: '#F2B8B5', color: 'var(--status-danger)' }}
            >
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-sm font-semibold">
                  Move the students first
                </p>
                <p className="text-xs">
                  {displayTitle} currently has {enrolledStudents.length} enrolled student(s). You cannot remove or archive a section while students belong to it.
                </p>
              </div>
            </div>

            {!moveOpen ? (
              <div className="flex justify-end gap-2">
                <button type="button" onClick={onClose} className="btn-secondary px-4 py-2 text-xs font-semibold">
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => setMoveOpen(true)}
                  disabled={otherSections.length === 0}
                  className="btn-primary px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Users className="w-3.5 h-3.5" />
                  Move Students
                </button>
              </div>
            ) : (
              <div className="p-4 rounded-[10px] border space-y-3" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-subtle)' }}>
                {moveError && (
                  <p className="text-xs font-semibold p-2.5 rounded-[8px]" style={{ backgroundColor: 'var(--status-danger-soft)', color: 'var(--status-danger)' }}>
                    {moveError}
                  </p>
                )}
                <div>
                  <label className="block text-xs font-semibold mb-1">Destination Section *</label>
                  <select
                    value={destSectionId}
                    onChange={(e) => setDestSectionId(e.target.value)}
                    className="themed-input w-full px-3 py-2 text-xs"
                  >
                    {otherSections.map((e) => (
                      <option key={e.section.id} value={e.section.id}>
                        {e.label} ({e.enrolledCount}/{e.section.capacity} · {e.capacityLeft} seats left)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-4 text-xs">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="radio" checked={moveMode === 'all'} onChange={() => setMoveMode('all')} />
                    <span>Move all {enrolledStudents.length} students</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="radio" checked={moveMode === 'selected'} onChange={() => setMoveMode('selected')} />
                    <span>Select specific students</span>
                  </label>
                </div>

                {moveMode === 'selected' && (
                  <div className="max-h-36 overflow-y-auto rounded-[8px] border bg-white divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                    {enrolledStudents.map((s) => {
                      const checked = selectedStudentIds.includes(s.id);
                      return (
                        <label key={s.id} className="flex items-center justify-between px-3 py-1.5 text-xs cursor-pointer hover:bg-[#F9F9F7]">
                          <span className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setSelectedStudentIds((prev) =>
                                  checked ? prev.filter((x) => x !== s.id) : [...prev, s.id]
                                )
                              }
                            />
                            <span className="font-medium">{s.fullName}</span>
                          </span>
                          <span className="font-mono-num text-[var(--text-secondary)]">Roll #{s.rollNo}</span>
                        </label>
                      );
                    })}
                  </div>
                )}

                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setMoveOpen(false)} className="btn-secondary px-3 py-1.5 text-xs font-semibold">
                    Back
                  </button>
                  <button type="button" onClick={handleMoveStudents} className="btn-primary px-3.5 py-1.5 text-xs font-semibold">
                    Move {moveMode === 'all' ? enrolledStudents.length : selectedStudentIds.length} Students
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div
              className="p-3.5 rounded-[10px] border text-xs flex items-start gap-2.5"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--status-success)' }} />
              <div>
                <p className="font-semibold text-[var(--text-main)]">0 students remain in {displayTitle}.</p>
                <p className="mt-0.5 text-[var(--text-secondary)]">
                  Default action is Archive (attendance, fee, and exam history is preserved and can be restored anytime).
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              <label
                className="flex items-start gap-3 p-3.5 rounded-[10px] border cursor-pointer bg-white"
                style={{ borderColor: removeMode === 'archive' ? 'var(--btn-primary-bg)' : 'var(--border-subtle)' }}
              >
                <input type="radio" className="mt-1" checked={removeMode === 'archive'} onChange={() => setRemoveMode('archive')} />
                <div className="text-xs">
                  <p className="font-semibold text-sm flex items-center gap-1.5">
                    <Archive className="w-3.5 h-3.5" /> Archive section (Recommended)
                  </p>
                  <p className="mt-0.5 text-[var(--text-secondary)]">
                    Keeps all history intact with 10-second Undo and Archived filter Restore.
                  </p>
                </div>
              </label>

              {!target.hasHistory && (
                <label
                  className="flex items-start gap-3 p-3.5 rounded-[10px] border cursor-pointer bg-white"
                  style={{ borderColor: removeMode === 'permanent' ? 'var(--status-danger)' : 'var(--border-subtle)' }}
                >
                  <input type="radio" className="mt-1" checked={removeMode === 'permanent'} onChange={() => setRemoveMode('permanent')} />
                  <div className="text-xs">
                    <p className="font-semibold text-sm flex items-center gap-1.5" style={{ color: 'var(--status-danger)' }}>
                      <Trash2 className="w-3.5 h-3.5" /> Delete permanently
                    </p>
                    <p className="mt-0.5 text-[var(--text-secondary)]">
                      Section has no historical records. Permanent deletion cannot be undone.
                    </p>
                  </div>
                </label>
              )}
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={onClose} className="btn-secondary px-4 py-2 text-xs font-semibold">
                Cancel
              </button>
              <button type="button" onClick={() => setStep(3)} className="btn-primary px-4 py-2 text-xs font-semibold">
                Continue
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div
              className="p-3.5 rounded-[10px] border text-xs"
              style={{
                backgroundColor: removeMode === 'permanent' ? 'var(--status-danger-soft)' : 'var(--status-warning-soft)',
                borderColor: removeMode === 'permanent' ? '#F2B8B5' : '#EBD39D',
              }}
            >
              <p className="font-semibold text-sm text-[var(--text-main)]">
                {removeMode === 'permanent' ? `Delete ${displayTitle} permanently?` : `Archive ${displayTitle}?`}
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                Type <span className="font-mono font-bold" style={{ color: 'var(--status-danger)' }}>{target.name}</span> (or{' '}
                <span className="font-mono font-bold">{displayTitle}</span>) to confirm:
              </label>
              <input
                value={confirmInput}
                onChange={(e) => setConfirmInput(e.target.value)}
                placeholder={target.name}
                className="themed-input w-full px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setStep(2)} className="btn-secondary px-4 py-2 text-xs font-semibold">
                Back
              </button>
              <button
                type="button"
                disabled={!isConfirmMatch}
                onClick={executeRemoval}
                className={`${removeMode === 'permanent' ? 'btn-danger' : 'btn-primary'} px-4 py-2 text-xs font-semibold disabled:opacity-40`}
              >
                {removeMode === 'permanent' ? 'Delete Section' : 'Archive Section'}
              </button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
