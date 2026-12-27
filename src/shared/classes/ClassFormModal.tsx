import React, { useState, useEffect, useRef } from 'react';
import { AlertTriangle, ImagePlus, Plus, Trash2, X } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { SchoolClass, ClassSubjectConfig } from '../../types/school';
import { Modal } from '../../components/CommonUI';
import { formatPKR } from '../../utils/formatters';
import { ClassLevelPicture } from './ClassIllustrations';

const PRESET_CLASS_NAMES = [
  'Playgroup',
  'Nursery',
  'KG',
  'Class 1',
  'Class 2',
  'Class 3',
  'Class 4',
  'Class 5',
  'Class 6',
  'Class 7',
  'Class 8',
  'Class 9',
  'Class 10',
  '1st Year',
  '2nd Year',
];

const STANDARD_SECTIONS = ['A', 'B', 'C', 'D', 'E'];

interface ClassFormModalProps {
  open: boolean;
  editingClass: SchoolClass | null;
  onClose: () => void;
  onSaved: (createdOrUpdatedId: string, keepOpenForAnother: boolean) => void;
}

export const ClassFormModal: React.FC<ClassFormModalProps> = ({
  open,
  editingClass,
  onClose,
  onSaved,
}) => {
  const { db, setDb, currentAcademicYear, logActivity } = useSchool();
  const defaultSession = currentAcademicYear?.name || db.settings.academicSessionLabel || '2026-2027';

  const [presetMode, setPresetMode] = useState<string>('Class 1');
  const [customName, setCustomName] = useState('');
  const [selectedSections, setSelectedSections] = useState<string[]>(['A']);
  const [customSection, setCustomSection] = useState('');
  const [sessionName, setSessionName] = useState(defaultSession);
  const [capacity, setCapacity] = useState<number>(35);
  const [room, setRoom] = useState('');
  const [classTeacherId, setClassTeacherId] = useState('');
  const [feeStructureId, setFeeStructureId] = useState('set-later');
  const [medium, setMedium] = useState<'English' | 'Urdu'>('English');
  const [shift, setShift] = useState<'Morning' | 'Evening'>('Morning');
  const [subjects, setSubjects] = useState<ClassSubjectConfig[]>([]);
  const [imageUrl, setImageUrl] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const enrolledCount = editingClass
    ? db.students.filter((s) => s.classId === editingClass.id).length
    : 0;
  const lockIdentity = Boolean(editingClass && enrolledCount > 0);

  useEffect(() => {
    if (!open) return;
    setErrorMsg('');
    if (editingClass) {
      const isPreset = PRESET_CLASS_NAMES.includes(editingClass.name);
      setPresetMode(isPreset ? editingClass.name : '__custom__');
      setCustomName(isPreset ? '' : editingClass.name);
      const initialSecs = editingClass.section
        ? [editingClass.section]
        : editingClass.sections?.length
          ? editingClass.sections
          : ['A'];
      setSelectedSections(initialSecs);
      setCustomSection('');
      setSessionName(editingClass.session || defaultSession);
      setCapacity(editingClass.capacity || 35);
      setRoom(editingClass.room || '');
      setClassTeacherId(editingClass.classTeacherId || '');
      setFeeStructureId(editingClass.feeStructureId || 'set-later');
      setMedium(editingClass.medium || 'English');
      setShift(editingClass.shift || 'Morning');
      setImageUrl(editingClass.imageUrl || '');
      setSubjects(
        editingClass.subjects?.length
          ? editingClass.subjects
          : [
              {
                id: `sub-${Date.now()}`,
                subjectName: 'English',
                teacherId: db.teachers[0]?.id || '',
                lecturesPerWeek: 5,
              },
            ]
      );
    } else {
      setPresetMode('Class 1');
      setCustomName('');
      setSelectedSections(['A']);
      setImageUrl('');
      setCustomSection('');
      setSessionName(defaultSession);
      setCapacity(35);
      setRoom('Block B-205');
      setClassTeacherId('');
      setFeeStructureId('set-later');
      setMedium('English');
      setShift('Morning');
      setSubjects([
        {
          id: `sub-${Date.now()}`,
          subjectName: 'English',
          teacherId: db.teachers[0]?.id || '',
          lecturesPerWeek: 5,
        },
        {
          id: `sub-${Date.now() + 1}`,
          subjectName: 'Mathematics',
          teacherId: db.teachers[1]?.id || db.teachers[0]?.id || '',
          lecturesPerWeek: 6,
        },
      ]);
    }
  }, [open, editingClass, defaultSession, db.teachers]);

  const resolvedClassName = (presetMode === '__custom__' ? customName : presetMode).trim();

  const teacherConflicts = db.classes.filter(
    (c) =>
      !c.archived &&
      classTeacherId &&
      c.classTeacherId === classTeacherId &&
      c.id !== editingClass?.id
  );

  const toggleSection = (sec: string) => {
    setSelectedSections((prev) =>
      prev.includes(sec) ? prev.filter((x) => x !== sec) : [...prev, sec]
    );
  };

  const addCustomSection = () => {
    const clean = customSection.trim().toUpperCase();
    if (!clean) return;
    if (!selectedSections.includes(clean)) {
      setSelectedSections((prev) => [...prev, clean]);
    }
    setCustomSection('');
  };

  const saveForm = (addAnother: boolean) => {
    setErrorMsg('');
    if (!resolvedClassName) {
      setErrorMsg('Please enter a valid Class Name.');
      return;
    }
    if (selectedSections.length === 0) {
      setErrorMsg('Select at least one section (for example A).');
      return;
    }
    if (!Number.isFinite(capacity) || capacity <= 0) {
      setErrorMsg('Capacity per section must be a positive number.');
      return;
    }

    const activeOrAllSameSession = db.classes.filter(
      (c) =>
        !c.archived &&
        c.id !== editingClass?.id &&
        c.name.trim().toLowerCase() === resolvedClassName.toLowerCase() &&
        (c.session || defaultSession) === sessionName
    );

    const existingSectionsSet = new Set<string>();
    activeOrAllSameSession.forEach((c) => {
      if (c.section) existingSectionsSet.add(c.section.toUpperCase());
      else (c.sections || []).forEach((s) => existingSectionsSet.add(s.toUpperCase()));
    });

    const duplicateFound = selectedSections.some((sec) =>
      existingSectionsSet.has(sec.toUpperCase())
    );
    if (duplicateFound) {
      setErrorMsg('This class and section already exist');
      return;
    }

    const cleanSubjects = subjects
      .filter((s) => s.subjectName.trim().length > 0)
      .map((s) => ({ ...s, subjectName: s.subjectName.trim(), lecturesPerWeek: Math.max(1, Number(s.lecturesPerWeek) || 1) }));

    if (editingClass) {
      const updatedId = editingClass.id;
      setDb((prev) => ({
        ...prev,
        classes: prev.classes.map((c) =>
          c.id === updatedId
            ? {
                ...c,
                name: lockIdentity ? c.name : resolvedClassName,
                section: selectedSections.length === 1 ? selectedSections[0] : undefined,
                sections: selectedSections,
                session: lockIdentity ? c.session || defaultSession : sessionName,
                capacity: Number(capacity),
                room: room.trim(),
                classTeacherId,
                feeStructureId: feeStructureId === 'set-later' ? '' : feeStructureId,
                medium,
                shift,
                imageUrl: imageUrl || undefined,
                subjects: cleanSubjects,
              }
            : c
        ),
        teachers: prev.teachers.map((t) =>
          t.id === classTeacherId ? { ...t, classTeacherOf: updatedId } : t
        ),
      }));
      logActivity('Class Updated', `Updated ${resolvedClassName} (${selectedSections.join(', ')})`);
      onSaved(updatedId, false);
      return;
    }

    // Create individual entries per selected section
    const baseTime = Date.now();
    const createdClasses: SchoolClass[] = selectedSections.map((sec, idx) => ({
      id: `cls-${baseTime}-${idx}-${sec.toLowerCase()}`,
      name: resolvedClassName,
      order: db.classes.length + idx + 1,
      section: sec,
      sections: [sec],
      session: sessionName,
      capacity: Number(capacity),
      room: room.trim() || `Room ${sec}`,
      classTeacherId: idx === 0 ? classTeacherId : '',
      feeStructureId: feeStructureId === 'set-later' ? '' : feeStructureId,
      medium,
      shift,
      imageUrl: imageUrl || undefined,
      subjects: cleanSubjects.map((s, sIdx) => ({ ...s, id: `sub-${baseTime}-${idx}-${sIdx}` })),
      archived: false,
      hasHistory: false,
    }));

    setDb((prev) => ({
      ...prev,
      classes: [...prev.classes, ...createdClasses],
      teachers: prev.teachers.map((t) =>
        classTeacherId && t.id === classTeacherId
          ? { ...t, classTeacherOf: createdClasses[0].id }
          : t
      ),
    }));

    logActivity(
      'Class Created',
      `Created ${resolvedClassName} (${selectedSections.join(', ')}) for session ${sessionName}`
    );

    if (addAnother) {
      setCustomName('');
      setSelectedSections(['A']);
      setRoom('');
      setClassTeacherId('');
      setErrorMsg('');
      onSaved(createdClasses[0].id, true);
    } else {
      onSaved(createdClasses[0].id, false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingClass ? `Edit Class · ${editingClass.name}` : 'Add Class'}
      maxWidth="max-w-3xl"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveForm(false);
        }}
        className="space-y-4"
      >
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

        {lockIdentity && (
          <div
            className="p-2.5 rounded-[10px] border text-xs"
            style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
          >
            Class Name and Session are locked because {enrolledCount} students are currently enrolled.
          </div>
        )}

        {/* Class picture upload */}
        <div
          className="flex flex-col sm:flex-row sm:items-center gap-4 p-3.5 rounded-[12px] border"
          style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
        >
          <ClassLevelPicture
            classNameLabel={resolvedClassName || 'Class 1'}
            imageUrl={imageUrl || undefined}
            accentColor="#2563EB"
          />
          <div className="flex-1 min-w-0">
            <label className="block text-xs font-semibold mb-0.5" style={{ color: 'var(--text-main)' }}>
              Class picture (optional)
            </label>
            <p className="text-[11px] mb-2" style={{ color: 'var(--text-secondary)' }}>
              Upload a JPG or PNG image (max 2MB). If left empty, the level illustration is shown on the class card.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  if (!['image/jpeg', 'image/png'].includes(file.type)) {
                    setErrorMsg('Please upload a JPG or PNG image for the class picture.');
                    return;
                  }
                  if (file.size > 2 * 1024 * 1024) {
                    setErrorMsg('Class picture must be 2MB or smaller.');
                    return;
                  }
                  setErrorMsg('');
                  const reader = new FileReader();
                  reader.onload = () => {
                    if (typeof reader.result === 'string') setImageUrl(reader.result);
                  };
                  reader.readAsDataURL(file);
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                {imageUrl ? 'Change picture' : 'Upload picture'}
              </button>
              {imageUrl && (
                <button
                  type="button"
                  onClick={() => setImageUrl('')}
                  className="btn-secondary px-2.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1"
                  style={{ color: 'var(--status-danger)' }}
                >
                  <X className="w-3.5 h-3.5" />
                  Use illustration
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Class Name *</label>
            <select
              disabled={lockIdentity}
              value={presetMode}
              onChange={(e) => setPresetMode(e.target.value)}
              className="themed-input w-full px-3 py-2 text-sm disabled:bg-[#F3F3F0]"
            >
              {PRESET_CLASS_NAMES.map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
              <option value="__custom__">Custom Class Name...</option>
            </select>
            {presetMode === '__custom__' && (
              <input
                disabled={lockIdentity}
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="e.g. O-Level Year 1"
                className="themed-input w-full px-3 py-2 text-sm mt-2 disabled:bg-[#F3F3F0]"
              />
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Academic Session *</label>
            <select
              disabled={lockIdentity}
              value={sessionName}
              onChange={(e) => setSessionName(e.target.value)}
              className="themed-input w-full px-3 py-2 text-sm disabled:bg-[#F3F3F0]"
            >
              {db.academicYears.map((ay) => (
                <option key={ay.id} value={ay.name}>
                  {ay.name} {ay.isCurrent ? '(Current)' : ''}
                </option>
              ))}
              {!db.academicYears.some((y) => y.name === sessionName) && (
                <option value={sessionName}>{sessionName}</option>
              )}
            </select>
          </div>
        </div>

        {/* Multi-section checkboxes */}
        <div>
          <label className="block text-xs font-semibold mb-1.5">
            Sections * {editingClass ? '' : '(Multiple selections create separate entries per section)'}
          </label>
          <div className="flex flex-wrap items-center gap-2">
            {Array.from(new Set([...STANDARD_SECTIONS, ...selectedSections])).map((sec) => {
              const checked = selectedSections.includes(sec);
              return (
                <button
                  key={sec}
                  type="button"
                  onClick={() => toggleSection(sec)}
                  className="px-3 py-1.5 rounded-[8px] text-xs font-semibold border transition-colors"
                  style={
                    checked
                      ? { backgroundColor: 'var(--btn-primary-bg)', color: '#FFFFFF', borderColor: 'var(--btn-primary-bg)' }
                      : { backgroundColor: '#FFFFFF', color: 'var(--text-main)', borderColor: 'var(--border-control)' }
                  }
                >
                  Section {sec}
                </button>
              );
            })}
            <div className="flex items-center gap-1.5">
              <input
                value={customSection}
                onChange={(e) => setCustomSection(e.target.value)}
                placeholder="Other (e.g. F)"
                className="themed-input w-28 px-2.5 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={addCustomSection}
                className="btn-secondary px-2.5 py-1.5 text-xs font-semibold"
              >
                Add
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Capacity per section *</label>
            <input
              type="number"
              min={1}
              value={capacity}
              onChange={(e) => setCapacity(Number(e.target.value))}
              className="themed-input w-full px-3 py-2 text-sm font-mono-num"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Room (optional)</label>
            <input
              value={room}
              onChange={(e) => setRoom(e.target.value)}
              placeholder="e.g. Block B-205"
              className="themed-input w-full px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Medium</label>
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
            <label className="block text-xs font-semibold mb-1">Shift</label>
            <select
              value={shift}
              onChange={(e) => setShift(e.target.value as 'Morning' | 'Evening')}
              className="themed-input w-full px-3 py-2 text-sm"
            >
              <option value="Morning">Morning</option>
              <option value="Evening">Evening</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.fullName} ({t.department})
                  </option>
                ))}
            </select>
            {teacherConflicts.length > 0 && (
              <p className="text-[11px] mt-1 font-medium" style={{ color: 'var(--status-warning)' }}>
                Note: This teacher is already Class Teacher of{' '}
                {teacherConflicts.map((c) => `${c.name}${c.section ? `-${c.section}` : ''}`).join(', ')}.
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Fee setup</label>
            <select
              value={feeStructureId}
              onChange={(e) => setFeeStructureId(e.target.value)}
              className="themed-input w-full px-3 py-2 text-sm"
            >
              <option value="set-later">Set later</option>
              {db.feeStructures.map((fs) => {
                const refCls = db.classes.find((c) => c.id === fs.classId);
                const monthly = fs.tuition + fs.labExam + fs.other;
                return (
                  <option key={fs.id} value={fs.id}>
                    {refCls?.name || fs.classId} ({formatPKR(monthly)}/mo)
                  </option>
                );
              })}
            </select>
          </div>
        </div>

        {/* Subjects & Teachers */}
        <div className="border-t pt-3" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-semibold">Subjects, Teachers &amp; Weekly Lectures</label>
            <button
              type="button"
              onClick={() =>
                setSubjects((prev) => [
                  ...prev,
                  {
                    id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                    subjectName: '',
                    teacherId: db.teachers[0]?.id || '',
                    lecturesPerWeek: 4,
                  },
                ])
              }
              className="text-xs font-semibold inline-flex items-center gap-1 hover:underline"
              style={{ color: 'var(--portal-accent)' }}
            >
              <Plus className="w-3.5 h-3.5" /> Add Subject
            </button>
          </div>
          <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
            {subjects.map((sub, i) => (
              <div key={sub.id} className="grid grid-cols-12 gap-2 items-center">
                <input
                  className="themed-input col-span-5 px-2.5 py-1.5 text-xs"
                  placeholder="Subject name"
                  value={sub.subjectName}
                  onChange={(e) => {
                    const next = [...subjects];
                    next[i] = { ...sub, subjectName: e.target.value };
                    setSubjects(next);
                  }}
                />
                <select
                  className="themed-input col-span-4 px-2 py-1.5 text-xs"
                  value={sub.teacherId}
                  onChange={(e) => {
                    const next = [...subjects];
                    next[i] = { ...sub, teacherId: e.target.value };
                    setSubjects(next);
                  }}
                >
                  {db.teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.fullName}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  className="themed-input col-span-2 px-2 py-1.5 text-xs font-mono-num"
                  value={sub.lecturesPerWeek}
                  onChange={(e) => {
                    const next = [...subjects];
                    next[i] = { ...sub, lecturesPerWeek: Number(e.target.value) };
                    setSubjects(next);
                  }}
                />
                <button
                  type="button"
                  onClick={() => setSubjects((prev) => prev.filter((_, idx) => idx !== i))}
                  aria-label="Remove subject"
                  className="col-span-1 p-1.5 rounded hover:bg-black/5 flex items-center justify-center"
                  style={{ color: 'var(--status-danger)' }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap justify-end gap-2 pt-3 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <button
            type="button"
            onClick={onClose}
            className="btn-secondary px-4 py-2 text-xs font-semibold"
          >
            Cancel
          </button>
          {!editingClass && (
            <button
              type="button"
              onClick={() => saveForm(true)}
              className="btn-secondary px-4 py-2 text-xs font-semibold"
            >
              Save and add another
            </button>
          )}
          <button type="submit" className="btn-primary px-4 py-2 text-xs font-semibold">
            Save
          </button>
        </div>
      </form>
    </Modal>
  );
};
