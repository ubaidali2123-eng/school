import React, { useState, useEffect } from 'react';
import { AlertTriangle, Archive, CheckCircle2, Trash2, Users } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { SchoolClass } from '../../types/school';
import { Modal } from '../../components/CommonUI';
import { todayISO } from '../../utils/formatters';

interface SafeRemoveClassModalProps {
  target: SchoolClass | null;
  onClose: () => void;
  onArchived: (classId: string, className: string, previousTeacherId?: string) => void;
  onDeleted: (classId: string) => void;
}

export const SafeRemoveClassModal: React.FC<SafeRemoveClassModalProps> = ({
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
  const [destClassId, setDestClassId] = useState('');
  const [destSection, setDestSection] = useState('A');
  const [renumberRolls, setRenumberRolls] = useState(true);
  const [removeMode, setRemoveMode] = useState<'archive' | 'permanent'>('archive');
  const [confirmName, setConfirmName] = useState('');

  const today = todayISO();
  const activeOtherClasses = db.classes.filter((c) => !c.archived && c.id !== target?.id);
  const enrolledStudents = target
    ? db.students.filter((s) => s.classId === target.id)
    : [];

  useEffect(() => {
    if (!target) return;
    const count = db.students.filter((s) => s.classId === target.id).length;
    setStep(count > 0 ? 1 : 2);
    setMoveOpen(false);
    setMoveMode('all');
    setSelectedStudentIds(db.students.filter((s) => s.classId === target.id).map((s) => s.id));
    const firstDest = db.classes.find((c) => !c.archived && c.id !== target.id);
    setDestClassId(firstDest?.id || '');
    setDestSection(firstDest?.section || firstDest?.sections?.[0] || 'A');
    setRenumberRolls(true);
    setRemoveMode('archive');
    setConfirmName('');
  }, [target, db.classes, db.students]);

  if (!target) return null;

  const displayTitle = target.section ? `${target.name} (${target.section})` : target.name;
  const destClassObj = activeOtherClasses.find((c) => c.id === destClassId);
  const destSections = destClassObj?.section
    ? [destClassObj.section]
    : destClassObj?.sections?.length
      ? destClassObj.sections
      : ['A'];

  const handleMoveStudents = () => {
    if (!destClassId) return;
    const movingIds = new Set(
      moveMode === 'all' ? enrolledStudents.map((s) => s.id) : selectedStudentIds
    );
    if (movingIds.size === 0) return;

    setDb((prev) => {
      let existingDestCount = prev.students.filter(
        (s) => s.classId === destClassId && s.section === destSection && !movingIds.has(s.id)
      ).length;

      const updatedStudents = prev.students.map((s) => {
        if (!movingIds.has(s.id)) return s;
        existingDestCount += 1;
        return {
          ...s,
          classId: destClassId,
          section: destSection,
          rollNo: renumberRolls ? String(existingDestCount).padStart(2, '0') : s.rollNo,
        };
      });
      return { ...prev, students: updatedStudents };
    });

    logActivity(
      'Students Moved',
      `Moved ${movingIds.size} students from ${displayTitle} to ${destClassObj?.name || destClassId}-${destSection}`
    );

    setMoveOpen(false);
    const remaining = enrolledStudents.length - movingIds.size;
    if (remaining <= 0) {
      setStep(2);
    }
  };

  const executeRemoval = () => {
    if (confirmName.trim() !== target.name) return;
    const targetId = target.id;
    const prevTeacherId = target.classTeacherId || '';
    const affectedTeacher = db.teachers.find((t) => t.id === prevTeacherId || t.classTeacherOf === targetId);

    if (removeMode === 'permanent' && !target.hasHistory) {
      setDb((prev) => ({
        ...prev,
        classes: prev.classes.filter((c) => c.id !== targetId),
        teachers: prev.teachers.map((t) =>
          t.classTeacherOf === targetId ? { ...t, classTeacherOf: '' } : t
        ),
        notices: affectedTeacher
          ? [
              {
                id: `ntc-cls-${Date.now()}`,
                title: `Class Removed: ${displayTitle}`,
                body: `${displayTitle} was permanently removed by Administration. Homeroom assignment for ${affectedTeacher.fullName} has been cleared.`,
                audience: 'Teachers',
                scheduledFor: today,
                readCount: 0,
                createdAt: today,
              },
              ...prev.notices,
            ]
          : prev.notices,
      }));
      logActivity('Class Deleted', `Permanently deleted ${displayTitle} (no historical records)`);
      onDeleted(targetId);
      onClose();
      return;
    }

    setDb((prev) => ({
      ...prev,
      classes: prev.classes.map((c) =>
        c.id === targetId ? { ...c, archived: true, archivedAt: today } : c
      ),
      teachers: prev.teachers.map((t) =>
        t.classTeacherOf === targetId ? { ...t, classTeacherOf: '' } : t
      ),
      notices: affectedTeacher
        ? [
            {
              id: `ntc-cls-${Date.now()}`,
              title: `Class Archived: ${displayTitle}`,
              body: `${displayTitle} has been archived and hidden from parent portal. Homeroom link for ${affectedTeacher.fullName} was cleared.`,
              audience: 'Teachers',
              scheduledFor: today,
              readCount: 0,
              createdAt: today,
            },
            ...prev.notices,
          ]
        : prev.notices,
    }));

    logActivity(
      'Class Archived',
      `Archived ${displayTitle}${affectedTeacher ? ` and notified ${affectedTeacher.fullName}` : ''}`
    );
    onArchived(targetId, displayTitle, prevTeacherId);
    onClose();
  };

  return (
    <Modal open={!!target} onClose={onClose} title={`Remove Class · ${displayTitle}`} maxWidth="max-w-xl">
      <div className="space-y-4">
        {/* Step indicator text */}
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
                  This class has {enrolledStudents.length} students. Move them to another class first.
                </p>
                <p className="text-xs">
                  Removing or archiving a class while active students are assigned is blocked to prevent orphaned attendance, fee, and exam records.
                </p>
              </div>
            </div>

            {!moveOpen ? (
              <div className="flex justify-end gap-2">
                <button type="button" onClick={onClose} className="btn-secondary px-4 py-2 text-xs font-semibold">
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => setMoveOpen(true)}
                  disabled={activeOtherClasses.length === 0}
                  className="btn-primary px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Users className="w-3.5 h-3.5" />
                  Move students
                </button>
              </div>
            ) : (
              <div className="p-4 rounded-[10px] border space-y-3" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-subtle)' }}>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Destination Class</label>
                    <select
                      value={destClassId}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        setDestClassId(nextId);
                        const dc = activeOtherClasses.find((x) => x.id === nextId);
                        setDestSection(dc?.section || dc?.sections?.[0] || 'A');
                      }}
                      className="themed-input w-full px-3 py-1.5 text-xs"
                    >
                      {activeOtherClasses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}{c.section ? ` (${c.section})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Destination Section</label>
                    <select
                      value={destSection}
                      onChange={(e) => setDestSection(e.target.value)}
                      className="themed-input w-full px-3 py-1.5 text-xs"
                    >
                      {destSections.map((sec) => (
                        <option key={sec} value={sec}>Section {sec}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex items-center gap-4 text-xs">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      checked={moveMode === 'all'}
                      onChange={() => setMoveMode('all')}
                    />
                    <span>Move all {enrolledStudents.length} students</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      checked={moveMode === 'selected'}
                      onChange={() => setMoveMode('selected')}
                    />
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

                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={renumberRolls}
                    onChange={(e) => setRenumberRolls(e.target.checked)}
                  />
                  <span>Renumber roll numbers cleanly in destination class</span>
                </label>

                <div className="flex justify-end gap-2 pt-1">
                  <button type="button" onClick={() => setMoveOpen(false)} className="btn-secondary px-3 py-1.5 text-xs font-semibold">
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={handleMoveStudents}
                    disabled={moveMode === 'selected' && selectedStudentIds.length === 0}
                    className="btn-primary px-3.5 py-1.5 text-xs font-semibold disabled:opacity-40"
                  >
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
                <p className="font-semibold" style={{ color: 'var(--text-main)' }}>
                  0 enrolled students remain in {displayTitle}.
                </p>
                <p className="mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                  {target.hasHistory
                    ? 'This class has fee, exam, or attendance history. Archiving is enforced to preserve historical reports.'
                    : 'This class has no historical records. You can archive it (recommended) or delete it permanently.'}
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              <label
                className="flex items-start gap-3 p-3.5 rounded-[10px] border cursor-pointer"
                style={{
                  borderColor: removeMode === 'archive' ? 'var(--btn-primary-bg)' : 'var(--border-subtle)',
                  backgroundColor: '#FFFFFF',
                }}
              >
                <input
                  type="radio"
                  name="removeMode"
                  className="mt-1"
                  checked={removeMode === 'archive'}
                  onChange={() => setRemoveMode('archive')}
                />
                <div className="text-xs">
                  <p className="font-semibold text-sm flex items-center gap-1.5">
                    <Archive className="w-3.5 h-3.5" /> Archive class (Recommended)
                  </p>
                  <p className="mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                    Hides from active classes and parent portal, preserves all history, and allows instant Restore or Undo.
                  </p>
                </div>
              </label>

              {!target.hasHistory && (
                <label
                  className="flex items-start gap-3 p-3.5 rounded-[10px] border cursor-pointer"
                  style={{
                    borderColor: removeMode === 'permanent' ? 'var(--status-danger)' : 'var(--border-subtle)',
                    backgroundColor: '#FFFFFF',
                  }}
                >
                  <input
                    type="radio"
                    name="removeMode"
                    className="mt-1"
                    checked={removeMode === 'permanent'}
                    onChange={() => setRemoveMode('permanent')}
                  />
                  <div className="text-xs">
                    <p className="font-semibold text-sm flex items-center gap-1.5" style={{ color: 'var(--status-danger)' }}>
                      <Trash2 className="w-3.5 h-3.5" /> Delete permanently
                    </p>
                    <p className="mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                      Available only because this class has zero history. Cannot be undone.
                    </p>
                  </div>
                </label>
              )}
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={onClose} className="btn-secondary px-4 py-2 text-xs font-semibold">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="btn-primary px-4 py-2 text-xs font-semibold"
              >
                Continue to Confirmation
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div
              className="p-3.5 rounded-[10px] border text-xs space-y-1"
              style={{
                backgroundColor: removeMode === 'permanent' ? 'var(--status-danger-soft)' : 'var(--status-warning-soft)',
                borderColor: removeMode === 'permanent' ? '#F2B8B5' : '#EBD39D',
              }}
            >
              <p className="font-semibold text-sm" style={{ color: 'var(--text-main)' }}>
                {removeMode === 'permanent'
                  ? `Confirm permanent deletion of ${displayTitle}`
                  : `Confirm archiving ${displayTitle}`}
              </p>
              <p style={{ color: 'var(--text-secondary)' }}>
                Any assigned Class Teacher link will be cleared and notified in campus notices.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                Type <span className="font-mono font-bold" style={{ color: 'var(--status-danger)' }}>{target.name}</span> to confirm:
              </label>
              <input
                value={confirmName}
                onChange={(e) => setConfirmName(e.target.value)}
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
                disabled={confirmName.trim() !== target.name}
                onClick={executeRemoval}
                className={`${removeMode === 'permanent' ? 'btn-danger' : 'btn-primary'} px-4 py-2 text-xs font-semibold disabled:opacity-40`}
              >
                {removeMode === 'permanent' ? 'Delete Permanently' : 'Archive Class'}
              </button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
