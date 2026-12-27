import React, { useState, useEffect } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { ClassSection, Student } from '../../types/school';
import { Modal } from '../../components/CommonUI';
import { ProfilePhotoPicker } from '../../components/ProfilePhotoPicker';
import { todayISO } from '../../utils/formatters';
import {
  formatClassSection,
  getAllActiveSections,
  getSectionStudents,
  syncClassesWithSections,
} from '../../utils/sections';

// ==================== 1. MOVE STUDENTS MODAL ====================
export const MoveStudentsModal: React.FC<{
  open: boolean;
  sourceSection: ClassSection;
  preselectedIds?: string[];
  onClose: () => void;
}> = ({ open, sourceSection, preselectedIds, onClose }) => {
  const { db, setDb, logActivity } = useSchool();
  const sourceCls = db.classes.find((c) => c.id === sourceSection.classId);
  const sourceLabel = formatClassSection(sourceCls?.name, sourceSection.name);
  const sourceStudents = getSectionStudents(db, sourceSection.classId, sourceSection.name);
  const otherSections = getAllActiveSections(db).filter((e) => e.section.id !== sourceSection.id);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [destSectionId, setDestSectionId] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setErrorMsg('');
    setSelectedIds(
      preselectedIds && preselectedIds.length > 0
        ? preselectedIds
        : sourceStudents.map((s) => s.id)
    );
    setDestSectionId(otherSections[0]?.section.id || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, sourceSection.id]);

  const destEntry = otherSections.find((e) => e.section.id === destSectionId);

  const handleMove = () => {
    setErrorMsg('');
    if (!destEntry) {
      setErrorMsg('Please choose a destination section.');
      return;
    }
    if (selectedIds.length === 0) {
      setErrorMsg('Select at least one student to move.');
      return;
    }
    if (selectedIds.length > destEntry.capacityLeft) {
      setErrorMsg(
        `Capacity check failed: ${destEntry.label} only has ${destEntry.capacityLeft} seat(s) left for ${selectedIds.length} selected student(s).`
      );
      return;
    }

    const movingSet = new Set(selectedIds);
    setDb((prev) => {
      const existingDestCount = prev.students.filter(
        (s) => s.classId === destEntry.cls.id && s.section === destEntry.section.name && !movingSet.has(s.id)
      ).length;
      let nextDestRoll = existingDestCount + 1;

      const movedStudents = prev.students.map((s) => {
        if (!movingSet.has(s.id)) return s;
        const roll = String(nextDestRoll).padStart(2, '0');
        nextDestRoll += 1;
        return {
          ...s,
          classId: destEntry.cls.id,
          section: destEntry.section.name,
          rollNo: roll,
        };
      });

      // Renumber remaining students cleanly in source section
      let nextSrcRoll = 1;
      const renumbered = movedStudents.map((s) => {
        if (s.classId === sourceSection.classId && s.section === sourceSection.name) {
          const roll = String(nextSrcRoll).padStart(2, '0');
          nextSrcRoll += 1;
          return { ...s, rollNo: roll };
        }
        return s;
      });

      return { ...prev, students: renumbered };
    });

    logActivity(
      'Students Moved',
      `Moved ${selectedIds.length} student(s) from ${sourceLabel} to ${destEntry.label} (roll numbers reassigned)`
    );
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={`Move Students · ${sourceLabel}`} maxWidth="max-w-xl">
      <div className="space-y-4">
        {errorMsg && (
          <div
            className="p-3 rounded-[10px] border text-xs font-semibold flex items-center gap-2"
            style={{ backgroundColor: 'var(--status-danger-soft)', borderColor: '#F2B8B5', color: 'var(--status-danger)' }}
          >
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold mb-1">Destination Section *</label>
          <select
            value={destSectionId}
            onChange={(e) => setDestSectionId(e.target.value)}
            className="themed-input w-full px-3 py-2 text-sm"
          >
            {otherSections.length === 0 ? (
              <option value="">No other active sections available</option>
            ) : (
              otherSections.map((e) => (
                <option key={e.section.id} value={e.section.id}>
                  {e.label} ({e.enrolledCount}/{e.section.capacity} · {e.capacityLeft} seats left)
                </option>
              ))
            )}
          </select>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold">Select Students ({selectedIds.length}/{sourceStudents.length})</span>
            <button
              type="button"
              onClick={() =>
                setSelectedIds(
                  selectedIds.length === sourceStudents.length ? [] : sourceStudents.map((s) => s.id)
                )
              }
              className="font-semibold hover:underline"
              style={{ color: 'var(--portal-accent)' }}
            >
              {selectedIds.length === sourceStudents.length ? 'Clear All' : 'Select All'}
            </button>
          </div>
          <div className="max-h-56 overflow-y-auto border rounded-lg divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {sourceStudents.map((s) => {
              const checked = selectedIds.includes(s.id);
              return (
                <label key={s.id} className="flex items-center justify-between px-3 py-2 text-xs cursor-pointer hover:bg-[#F9F9F7]">
                  <span className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setSelectedIds((prev) => (checked ? prev.filter((x) => x !== s.id) : [...prev, s.id]))
                      }
                    />
                    <span className="font-semibold">{s.fullName}</span>
                  </span>
                  <span className="font-mono-num text-[var(--text-secondary)]">Roll #{s.rollNo}</span>
                </label>
              );
            })}
          </div>
        </div>

        <p className="text-[11px] text-[var(--text-secondary)]">
          Roll numbers in both {sourceLabel} and {destEntry?.label || 'destination'} will be reassigned automatically.
        </p>

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn-secondary px-4 py-2 text-xs font-semibold">
            Cancel
          </button>
          <button
            type="button"
            onClick={handleMove}
            disabled={!destEntry || selectedIds.length === 0}
            className="btn-primary px-4 py-2 text-xs font-semibold disabled:opacity-40"
          >
            Move {selectedIds.length} Student(s)
          </button>
        </div>
      </div>
    </Modal>
  );
};

// ==================== 2. ASSIGN ROLL NUMBERS MODAL ====================
export const AssignRollNumbersModal: React.FC<{
  open: boolean;
  section: ClassSection;
  onClose: () => void;
}> = ({ open, section, onClose }) => {
  const { db, setDb, logActivity } = useSchool();
  const [orderBy, setOrderBy] = useState<'name' | 'admission'>('name');

  const cls = db.classes.find((c) => c.id === section.classId);
  const label = formatClassSection(cls?.name, section.name);
  const students = getSectionStudents(db, section.classId, section.name);

  const sortedPreview = [...students].sort((a, b) => {
    if (orderBy === 'name') {
      return a.fullName.localeCompare(b.fullName);
    }
    const dateCmp = (a.admissionDate || '').localeCompare(b.admissionDate || '');
    return dateCmp !== 0 ? dateCmp : a.admissionNo.localeCompare(b.admissionNo);
  });

  const handleSaveRolls = () => {
    const rollMap = new Map<string, string>();
    sortedPreview.forEach((s, idx) => {
      rollMap.set(s.id, String(idx + 1).padStart(2, '0'));
    });

    setDb((prev) => ({
      ...prev,
      students: prev.students.map((s) => (rollMap.has(s.id) ? { ...s, rollNo: rollMap.get(s.id)! } : s)),
    }));
    logActivity(
      'Roll Numbers Assigned',
      `Reassigned ${sortedPreview.length} roll numbers in ${label} (${orderBy === 'name' ? 'By Name' : 'By Admission Order'})`
    );
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={`Assign Roll Numbers · ${label}`} maxWidth="max-w-2xl">
      <div className="space-y-4">
        <div className="flex flex-wrap gap-3">
          <label
            className="flex items-center gap-2 px-3.5 py-2 rounded-[10px] border text-xs font-semibold cursor-pointer"
            style={{
              borderColor: orderBy === 'name' ? 'var(--btn-primary-bg)' : 'var(--border-subtle)',
              backgroundColor: orderBy === 'name' ? 'var(--bg-subtle)' : '#FFFFFF',
            }}
          >
            <input type="radio" checked={orderBy === 'name'} onChange={() => setOrderBy('name')} />
            By Name Order (A–Z)
          </label>
          <label
            className="flex items-center gap-2 px-3.5 py-2 rounded-[10px] border text-xs font-semibold cursor-pointer"
            style={{
              borderColor: orderBy === 'admission' ? 'var(--btn-primary-bg)' : 'var(--border-subtle)',
              backgroundColor: orderBy === 'admission' ? 'var(--bg-subtle)' : '#FFFFFF',
            }}
          >
            <input type="radio" checked={orderBy === 'admission'} onChange={() => setOrderBy('admission')} />
            By Admission Order
          </label>
        </div>

        <div className="max-h-64 overflow-y-auto border rounded-lg" style={{ borderColor: 'var(--border-subtle)' }}>
          <table className="w-full text-xs">
            <thead>
              <tr className="table-header-row text-left">
                <th className="py-2 px-3">Student</th>
                <th className="py-2 px-3">Admission No / Date</th>
                <th className="py-2 px-3">Current Roll</th>
                <th className="py-2 px-3">New Roll Preview</th>
              </tr>
            </thead>
            <tbody>
              {sortedPreview.map((s, idx) => (
                <tr key={s.id} className="table-body-row">
                  <td className="py-2 px-3 font-semibold">{s.fullName}</td>
                  <td className="py-2 px-3 font-mono-num text-[var(--text-secondary)]">
                    {s.admissionNo} · {s.admissionDate}
                  </td>
                  <td className="py-2 px-3 font-mono-num">{s.rollNo}</td>
                  <td className="py-2 px-3 font-mono-num font-bold" style={{ color: 'var(--portal-accent)' }}>
                    {String(idx + 1).padStart(2, '0')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn-secondary px-4 py-2 text-xs font-semibold">
            Cancel
          </button>
          <button
            type="button"
            disabled={sortedPreview.length === 0}
            onClick={handleSaveRolls}
            className="btn-primary px-4 py-2 text-xs font-semibold disabled:opacity-40"
          >
            Save Roll Numbers
          </button>
        </div>
      </div>
    </Modal>
  );
};

// ==================== 3. MERGE SECTIONS MODAL ====================
export const MergeSectionModal: React.FC<{
  open: boolean;
  sourceSection: ClassSection;
  onClose: () => void;
  onMerged: (targetSectionId: string) => void;
}> = ({ open, sourceSection, onClose, onMerged }) => {
  const { db, setDb, logActivity } = useSchool();
  const sourceCls = db.classes.find((c) => c.id === sourceSection.classId);
  const sourceLabel = formatClassSection(sourceCls?.name, sourceSection.name);
  const sourceStudents = getSectionStudents(db, sourceSection.classId, sourceSection.name);
  const candidateTargets = getAllActiveSections(db).filter((e) => e.section.id !== sourceSection.id);

  const sameClassTarget = candidateTargets.find((e) => e.cls.id === sourceSection.classId) || candidateTargets[0];
  const [targetId, setTargetId] = useState(sameClassTarget?.section.id || '');
  const [expandCapacity, setExpandCapacity] = useState(true);
  const [confirmed, setConfirmed] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTargetId(sameClassTarget?.section.id || '');
    setExpandCapacity(true);
    setConfirmed(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, sourceSection.id]);

  const targetEntry = candidateTargets.find((e) => e.section.id === targetId);
  const combinedCount = (targetEntry?.enrolledCount || 0) + sourceStudents.length;
  const overCapacity = targetEntry ? combinedCount > targetEntry.section.capacity : false;
  const canProceed = Boolean(targetEntry && confirmed && (!overCapacity || expandCapacity));

  const handleMerge = () => {
    if (!targetEntry || !canProceed) return;
    const today = todayISO();

    setDb((prev) => {
      let nextRoll = targetEntry.enrolledCount + 1;
      const nextStudents = prev.students.map((s) => {
        if (s.classId === sourceSection.classId && s.section === sourceSection.name) {
          const roll = String(nextRoll).padStart(2, '0');
          nextRoll += 1;
          return { ...s, classId: targetEntry.cls.id, section: targetEntry.section.name, rollNo: roll };
        }
        return s;
      });

      const nextSections = (prev.sections || []).map((sec) => {
        if (sec.id === sourceSection.id) {
          return { ...sec, status: 'Archived' as const, archivedAt: today, classTeacherId: '', hasHistory: true };
        }
        if (sec.id === targetEntry.section.id && overCapacity && expandCapacity) {
          return { ...sec, capacity: combinedCount };
        }
        return sec;
      });

      return {
        ...prev,
        students: nextStudents,
        sections: nextSections,
        classes: syncClassesWithSections(prev.classes, nextSections),
        teachers: prev.teachers.map((t) =>
          t.classTeacherSectionId === sourceSection.id
            ? { ...t, classTeacherOf: '', classTeacherSectionId: '' }
            : t
        ),
      };
    });

    logActivity(
      'Sections Merged',
      `Merged ${sourceLabel} (${sourceStudents.length} students) into ${targetEntry.label}`
    );
    onMerged(targetEntry.section.id);
  };

  return (
    <Modal open={open} onClose={onClose} title={`Merge Section · ${sourceLabel}`} maxWidth="max-w-lg">
      <div className="space-y-4">
        <p className="text-xs text-[var(--text-secondary)]">
          Move all {sourceStudents.length} student(s) from <strong>{sourceLabel}</strong> into the target section and archive {sourceLabel}.
        </p>

        <div>
          <label className="block text-xs font-semibold mb-1">Merge Into Section *</label>
          <select value={targetId} onChange={(e) => setTargetId(e.target.value)} className="themed-input w-full px-3 py-2 text-sm">
            {candidateTargets.map((e) => (
              <option key={e.section.id} value={e.section.id}>
                {e.label} ({e.enrolledCount}/{e.section.capacity})
              </option>
            ))}
          </select>
        </div>

        {targetEntry && overCapacity && (
          <div className="p-3 rounded-[10px] border text-xs space-y-2" style={{ backgroundColor: 'var(--status-warning-soft)', borderColor: '#EBD39D' }}>
            <p className="font-semibold text-[#8A5A00]">
              Combined strength ({combinedCount}) exceeds {targetEntry.label} capacity ({targetEntry.section.capacity}).
            </p>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={expandCapacity} onChange={(e) => setExpandCapacity(e.target.checked)} />
              <span>Automatically increase {targetEntry.label} capacity to {combinedCount}</span>
            </label>
          </div>
        )}

        <label className="flex items-start gap-2.5 p-3 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs cursor-pointer">
          <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-0.5" />
          <span>
            Confirm merging <strong>{sourceLabel}</strong> into <strong>{targetEntry?.label}</strong>. Roll numbers will be reassigned automatically.
          </span>
        </label>

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn-secondary px-4 py-2 text-xs font-semibold">
            Cancel
          </button>
          <button
            type="button"
            disabled={!canProceed}
            onClick={handleMerge}
            className="btn-primary px-4 py-2 text-xs font-semibold disabled:opacity-40"
          >
            Confirm Merge
          </button>
        </div>
      </div>
    </Modal>
  );
};

// ==================== 4. DIVIDE SECTION MODAL ====================
export const DivideSectionModal: React.FC<{
  open: boolean;
  sourceSection: ClassSection;
  onClose: () => void;
}> = ({ open, sourceSection, onClose }) => {
  const { db, setDb, logActivity } = useSchool();
  const cls = db.classes.find((c) => c.id === sourceSection.classId);
  const sourceLabel = formatClassSection(cls?.name, sourceSection.name);
  const sourceStudents = getSectionStudents(db, sourceSection.classId, sourceSection.name);

  const [newSecName, setNewSecName] = useState('B');
  const [newRoom, setNewRoom] = useState('');
  const [newCap, setNewCap] = useState(sourceSection.capacity || 35);
  const [moveIds, setMoveIds] = useState<string[]>([]);
  const [confirmed, setConfirmed] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setErrorMsg('');
    const existingNames = new Set(
      (db.sections || [])
        .filter((s) => s.classId === sourceSection.classId && s.status === 'Active')
        .map((s) => s.name.toUpperCase())
    );
    const suggestion = ['A', 'B', 'C', 'D', 'E'].find((l) => !existingNames.has(l)) || 'C';
    setNewSecName(suggestion);
    setNewRoom(`${sourceSection.room || 'Room'}-2`);
    setNewCap(sourceSection.capacity || 35);
    setMoveIds(sourceStudents.filter((_, i) => i % 2 === 1).map((s) => s.id));
    setConfirmed(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, sourceSection.id]);

  const cleanNew = newSecName.trim().toUpperCase();
  const newLabel = formatClassSection(cls?.name, cleanNew || '?');

  const handleDivide = () => {
    setErrorMsg('');
    if (!cleanNew) {
      setErrorMsg('Please provide the new section name.');
      return;
    }
    if (moveIds.length === 0 || moveIds.length >= sourceStudents.length) {
      setErrorMsg('Select some (but not all) students to move into the split section.');
      return;
    }
    if (moveIds.length > newCap) {
      setErrorMsg(`Selected ${moveIds.length} students exceed new section capacity (${newCap}).`);
      return;
    }
    const duplicate = (db.sections || []).some(
      (s) =>
        s.classId === sourceSection.classId &&
        s.name.toUpperCase() === cleanNew &&
        s.academicYearId === sourceSection.academicYearId
    );
    if (duplicate) {
      setErrorMsg(`${newLabel} already exists for this academic year.`);
      return;
    }

    const moveSet = new Set(moveIds);
    const createdSection: ClassSection = {
      id: `sec-${sourceSection.classId}-${cleanNew.toLowerCase()}-${Date.now()}`,
      classId: sourceSection.classId,
      name: cleanNew,
      academicYearId: sourceSection.academicYearId,
      academicYearName: sourceSection.academicYearName,
      classTeacherId: '',
      room: newRoom.trim() || `Room ${cleanNew}`,
      capacity: Number(newCap),
      medium: sourceSection.medium,
      shift: sourceSection.shift,
      status: 'Active',
      hasHistory: false,
    };

    setDb((prev) => {
      let srcRoll = 1;
      let dstRoll = 1;
      const nextStudents = prev.students.map((s) => {
        if (s.classId === sourceSection.classId && s.section === sourceSection.name) {
          if (moveSet.has(s.id)) {
            const r = String(dstRoll).padStart(2, '0');
            dstRoll += 1;
            return { ...s, section: cleanNew, rollNo: r };
          }
          const r = String(srcRoll).padStart(2, '0');
          srcRoll += 1;
          return { ...s, rollNo: r };
        }
        return s;
      });
      const nextSections = [...(prev.sections || []), createdSection];
      return {
        ...prev,
        students: nextStudents,
        sections: nextSections,
        classes: syncClassesWithSections(prev.classes, nextSections),
      };
    });

    logActivity(
      'Section Divided',
      `Divided ${sourceLabel}: moved ${moveIds.length} student(s) into new section ${newLabel}`
    );
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={`Divide Section · ${sourceLabel}`} maxWidth="max-w-xl">
      <div className="space-y-4">
        {errorMsg && (
          <div
            className="p-3 rounded-[10px] border text-xs font-semibold flex items-center gap-2"
            style={{ backgroundColor: 'var(--status-danger-soft)', borderColor: '#F2B8B5', color: 'var(--status-danger)' }}
          >
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">New Section Name *</label>
            <input
              value={newSecName}
              onChange={(e) => setNewSecName(e.target.value.toUpperCase())}
              className="themed-input w-full px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Room</label>
            <input value={newRoom} onChange={(e) => setNewRoom(e.target.value)} className="themed-input w-full px-3 py-2 text-xs" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Capacity</label>
            <input
              type="number"
              min={1}
              value={newCap}
              onChange={(e) => setNewCap(Number(e.target.value))}
              className="themed-input w-full px-3 py-2 text-xs font-mono-num"
            />
          </div>
        </div>

        <div className="flex items-center justify-between text-xs">
          <span>
            Remaining in <strong>{sourceLabel}</strong>: <strong>{sourceStudents.length - moveIds.length}</strong> · Moving to{' '}
            <strong>{newLabel}</strong>: <strong>{moveIds.length}</strong>
          </span>
          <button
            type="button"
            onClick={() => setMoveIds(sourceStudents.filter((_, i) => i % 2 === 1).map((s) => s.id))}
            className="font-semibold hover:underline"
            style={{ color: 'var(--portal-accent)' }}
          >
            Select Alternate Half
          </button>
        </div>

        <div className="max-h-48 overflow-y-auto border rounded-lg divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
          {sourceStudents.map((s) => {
            const checked = moveIds.includes(s.id);
            return (
              <label key={s.id} className="flex items-center justify-between px-3 py-1.5 text-xs cursor-pointer hover:bg-[#F9F9F7]">
                <span className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setMoveIds((prev) => (checked ? prev.filter((x) => x !== s.id) : [...prev, s.id]))
                    }
                  />
                  <span className="font-medium">{s.fullName}</span>
                </span>
                <span className="text-[11px]" style={{ color: checked ? 'var(--portal-accent)' : 'var(--text-secondary)' }}>
                  {checked ? `→ ${newLabel}` : `Stay in ${sourceLabel}`}
                </span>
              </label>
            );
          })}
        </div>

        <label className="flex items-start gap-2.5 p-3 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs cursor-pointer">
          <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-0.5" />
          <span>Confirm dividing {sourceLabel} into {sourceLabel} and {newLabel}.</span>
        </label>

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn-secondary px-4 py-2 text-xs font-semibold">
            Cancel
          </button>
          <button
            type="button"
            disabled={!confirmed}
            onClick={handleDivide}
            className="btn-primary px-4 py-2 text-xs font-semibold disabled:opacity-40"
          >
            Divide Section
          </button>
        </div>
      </div>
    </Modal>
  );
};

// ==================== 5. PROMOTE SECTION MODAL ====================
export const PromoteSectionModal: React.FC<{
  open: boolean;
  sourceSection: ClassSection;
  onClose: () => void;
}> = ({ open, sourceSection, onClose }) => {
  const { db, setDb, logActivity } = useSchool();
  const sourceCls = db.classes.find((c) => c.id === sourceSection.classId);
  const sourceLabel = formatClassSection(sourceCls?.name, sourceSection.name);
  const sourceStudents = getSectionStudents(db, sourceSection.classId, sourceSection.name);

  const higherSections = getAllActiveSections(db).filter(
    (e) => e.cls.order > (sourceCls?.order || 0)
  );
  const allTargets = higherSections.length > 0 ? higherSections : getAllActiveSections(db).filter((e) => e.section.id !== sourceSection.id);

  const [targetSectionId, setTargetSectionId] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState('');

  const isPassed = (stId: string) => {
    const marks = db.examMarks.filter((m) => m.studentId === stId);
    if (marks.length === 0) return { passed: true, avg: null as number | null };
    const avg = marks.reduce((acc, m) => acc + (m.obtainedMarks / m.totalMarks) * 100, 0) / marks.length;
    return { passed: avg >= 40, avg };
  };

  useEffect(() => {
    if (!open) return;
    setErrorMsg('');
    setTargetSectionId(allTargets[0]?.section.id || '');
    setSelectedIds(sourceStudents.filter((s) => isPassed(s.id).passed).map((s) => s.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, sourceSection.id]);

  const targetEntry = allTargets.find((e) => e.section.id === targetSectionId);

  const handlePromote = () => {
    setErrorMsg('');
    if (!targetEntry || selectedIds.length === 0) return;
    if (selectedIds.length > targetEntry.capacityLeft) {
      setErrorMsg(
        `Capacity check failed: ${targetEntry.label} has ${targetEntry.capacityLeft} seat(s) left for ${selectedIds.length} students.`
      );
      return;
    }

    const promoSet = new Set(selectedIds);
    setDb((prev) => {
      let nextRoll = targetEntry.enrolledCount + 1;
      const nextStudents = prev.students.map((s) => {
        if (!promoSet.has(s.id)) return s;
        const r = String(nextRoll).padStart(2, '0');
        nextRoll += 1;
        return { ...s, classId: targetEntry.cls.id, section: targetEntry.section.name, rollNo: r };
      });
      return { ...prev, students: nextStudents };
    });

    logActivity(
      'Section Promoted',
      `Promoted ${selectedIds.length} passed student(s) from ${sourceLabel} to ${targetEntry.label}`
    );
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={`Promote Section · ${sourceLabel}`} maxWidth="max-w-xl">
      <div className="space-y-4">
        <p className="text-xs text-[var(--text-secondary)]">
          Passed students (40%+ average) are selected by default.
        </p>

        {errorMsg && (
          <div
            className="p-3 rounded-[10px] border text-xs font-semibold flex items-center gap-2"
            style={{ backgroundColor: 'var(--status-danger-soft)', borderColor: '#F2B8B5', color: 'var(--status-danger)' }}
          >
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold mb-1">Promote To Section *</label>
          <select value={targetSectionId} onChange={(e) => setTargetSectionId(e.target.value)} className="themed-input w-full px-3 py-2 text-sm">
            {allTargets.map((e) => (
              <option key={e.section.id} value={e.section.id}>
                {e.label} ({e.enrolledCount}/{e.section.capacity} · {e.capacityLeft} seats left)
              </option>
            ))}
          </select>
        </div>

        <div className="max-h-56 overflow-y-auto border rounded-lg divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
          {sourceStudents.map((s) => {
            const { passed, avg } = isPassed(s.id);
            const checked = selectedIds.includes(s.id);
            return (
              <label key={s.id} className="flex items-center justify-between px-3 py-2 text-xs cursor-pointer hover:bg-[#F9F9F7]">
                <span className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setSelectedIds((prev) => (checked ? prev.filter((x) => x !== s.id) : [...prev, s.id]))
                    }
                  />
                  <span className="font-semibold">{s.fullName}</span>
                </span>
                <span className="font-mono-num" style={{ color: passed ? 'var(--status-success)' : 'var(--status-danger)' }}>
                  {avg !== null ? `${avg.toFixed(0)}% · ` : ''}
                  {passed ? 'Passed' : 'Hold Back'}
                </span>
              </label>
            );
          })}
        </div>

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn-secondary px-4 py-2 text-xs font-semibold">
            Cancel
          </button>
          <button
            type="button"
            disabled={!targetEntry || selectedIds.length === 0}
            onClick={handlePromote}
            className="btn-primary px-4 py-2 text-xs font-semibold disabled:opacity-40"
          >
            Promote {selectedIds.length} Student(s)
          </button>
        </div>
      </div>
    </Modal>
  );
};

// ==================== 6. QUICK ADD STUDENT (PRE-SELECTED CLASS & SECTION) ====================
export const SectionAddStudentModal: React.FC<{
  open: boolean;
  section: ClassSection;
  onClose: () => void;
}> = ({ open, section, onClose }) => {
  const { db, setDb, logActivity } = useSchool();
  const cls = db.classes.find((c) => c.id === section.classId);
  const label = formatClassSection(cls?.name, section.name);
  const currentCount = getSectionStudents(db, section.classId, section.name).length;
  const capacityLeft = Math.max(0, section.capacity - currentCount);

  const [fullName, setFullName] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [gender, setGender] = useState<'Male' | 'Female'>('Male');
  const [contact, setContact] = useState('');
  const [bFormCnic, setBFormCnic] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [loginManual, setLoginManual] = useState(false);
  const [consent, setConsent] = useState(true);
  const [errMsg, setErrMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setErrMsg('');
    setFullName('');
    setFatherName('');
    setContact('');
    setBFormCnic('');
    setPhotoUrl('');
    setLoginManual(false);
    setConsent(true);
  }, [open, section.id]);

  // Preserve exact student login ID auto-generation logic
  useEffect(() => {
    if (loginManual) return;
    const cleanFirst = fullName.trim().split(/\s+/)[0]?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'student';
    const num = db.students.length + 1001;
    setLoginId(`stu.${cleanFirst}${num}`);
    setPassword(`Stu@${num}`);
  }, [fullName, db.students.length, loginManual]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setErrMsg('');
    if (capacityLeft <= 0) {
      setErrMsg(`Section ${label} has reached full capacity (${section.capacity}/${section.capacity}).`);
      return;
    }
    if (!fullName.trim() || !fatherName.trim() || !contact.trim()) {
      setErrMsg('Student name, father name, and contact are required.');
      return;
    }
    const seq = 1001 + db.students.length;
    const admissionNo = `ADM-2026-${seq}`;
    const nextRoll = String(currentCount + 1).padStart(2, '0');
    const newStu: Student = {
      id: `stu-${Date.now()}`,
      admissionNo,
      rollNo: nextRoll,
      classId: section.classId,
      section: section.name,
      fullName: fullName.trim(),
      fatherName: fatherName.trim(),
      gender,
      dob: '2012-05-15',
      admissionDate: todayISO(),
      contact: contact.trim(),
      emergencyContact: contact.trim(),
      address: db.settings.address || 'Lahore',
      photoUrl,
      loginId: loginId.trim(),
      password: password.trim(),
      bFormCnic: bFormCnic.trim() || `35202-${1400000 + seq}-1`,
      previousSchool: '',
      siblingIds: [],
      siblingDiscountPct: 0,
      transportRoute: 'None',
      hostelOpted: false,
      medicalNotes: 'None',
      documents: [],
      parentConsent: consent,
      parentConsentDate: consent ? todayISO() : '',
      status: 'Active',
    };

    setDb((prev) => ({ ...prev, students: [newStu, ...prev.students] }));
    logActivity('Student Admitted', `Admitted ${newStu.fullName} (${admissionNo}) directly into ${label}`);
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={`Add Student to ${label}`} maxWidth="max-w-xl">
      <form onSubmit={handleSave} className="space-y-4">
        <div
          className="px-3.5 py-2.5 rounded-[10px] border text-xs flex items-center justify-between"
          style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
        >
          <span>
            Placing in: <strong>{label}</strong> · Next Roll <strong>#{String(currentCount + 1).padStart(2, '0')}</strong>
          </span>
          <span className="font-mono-num font-semibold" style={{ color: capacityLeft > 0 ? 'var(--status-success)' : 'var(--status-danger)' }}>
            {capacityLeft} seats left
          </span>
        </div>

        {errMsg && (
          <div className="p-3 rounded-[10px] border text-xs font-semibold flex items-center gap-2" style={{ backgroundColor: 'var(--status-danger-soft)', borderColor: '#F2B8B5', color: 'var(--status-danger)' }}>
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errMsg}</span>
          </div>
        )}

        <ProfilePhotoPicker
          name={fullName || 'New Student'}
          photoUrl={photoUrl}
          label="Student Photo"
          sampleCategory="student"
          variant="form"
          onChange={setPhotoUrl}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Full Name *</label>
            <input required value={fullName} onChange={(e) => setFullName(e.target.value)} className="themed-input w-full px-3 py-2 text-xs" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Father Name *</label>
            <input required value={fatherName} onChange={(e) => setFatherName(e.target.value)} className="themed-input w-full px-3 py-2 text-xs" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Contact Number *</label>
            <input required value={contact} onChange={(e) => setContact(e.target.value)} placeholder="0300-1234567" className="themed-input w-full px-3 py-2 text-xs" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Gender *</label>
            <select value={gender} onChange={(e) => setGender(e.target.value as 'Male' | 'Female')} className="themed-input w-full px-3 py-2 text-xs">
              <option value="Male">Male</option>
              <option value="Female">Female</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">B-Form / CNIC</label>
            <input value={bFormCnic} onChange={(e) => setBFormCnic(e.target.value)} placeholder="35202-1234567-1" className="themed-input w-full px-3 py-2 text-xs font-mono-num" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Portal Login ID / Password</label>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                value={loginId}
                onChange={(e) => {
                  setLoginManual(true);
                  setLoginId(e.target.value);
                }}
                className="themed-input px-2 py-2 text-xs font-mono"
              />
              <input
                value={password}
                onChange={(e) => {
                  setLoginManual(true);
                  setPassword(e.target.value);
                }}
                className="themed-input px-2 py-2 text-xs font-mono"
              />
            </div>
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs cursor-pointer">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>Parent alert consent confirmed</span>
        </label>

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn-secondary px-4 py-2 text-xs font-semibold">
            Cancel
          </button>
          <button type="submit" disabled={capacityLeft <= 0} className="btn-primary px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-40">
            <CheckCircle2 className="w-3.5 h-3.5" /> Save Student
          </button>
        </div>
      </form>
    </Modal>
  );
};
