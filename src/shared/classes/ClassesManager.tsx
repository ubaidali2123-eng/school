import React, { useEffect, useState } from 'react';
import {
  Plus,
  Edit3,
  RotateCcw,
  Download,
  Users,
  FolderOpen,
  ArrowRight,
  Layers,
  UserCheck,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { ClassSection, SchoolClass, Student } from '../../types/school';
import { todayISO, exportToCSV, exportToExcelXLS } from '../../utils/formatters';
import {
  formatClassSection,
  getActiveSectionsForClass,
  getAllActiveSections,
  getSectionStudents,
  syncClassesWithSections,
} from '../../utils/sections';
import { EmptyState } from '../../components/CommonUI';
import { ClassFormModal } from './ClassFormModal';
import { SafeRemoveClassModal } from './SafeRemoveClassModal';
import { SectionFormModal } from './SectionFormModal';
import { SafeRemoveSectionModal } from './SafeRemoveSectionModal';
import { SectionDetailPage } from './SectionDetailPage';
import { exportTablePDF } from '../../utils/pdfExporter';
import { CLASS_CARD_GRADIENTS, ClassLevelPicture } from './ClassIllustrations';
import { ClassOptionAction, ClassOptionsMenu } from './ClassOptionsMenu';
import {
  ActionFeedbackBanner,
  AssignTeacherModal,
  ClassDetailModal,
  QuickAddStudentModal,
  RemoveStudentModal,
  RemoveTeacherModal,
  StrictRemoveClassModal,
  TransferStudentsModal,
} from './ClassActionModals';

interface ClassesManagerProps {
  onNavigateRoute?: (route: '/admin/timetable-classes' | '/admin/attendance') => void;
}

export const ClassesManager: React.FC<ClassesManagerProps> = ({ onNavigateRoute }) => {
  const {
    db,
    setDb,
    session,
    hasPermission,
    currentAcademicYear,
    logActivity,
    pendingSearchFilter,
    setPendingSearchFilter,
  } = useSchool();

  const canManage =
    session?.portal === 'admin' &&
    (hasPermission('manage_students') || hasPermission('manage_academics'));

  // Options menu & destructive actions strictly for Admin and Principal
  const isAdminOrPrincipal =
    session?.portal === 'admin' &&
    (session.subRoleLabel === 'Admin' || session.subRoleLabel === 'Principal');

  const [viewMode, setViewMode] = useState<'active' | 'archived'>('active');
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const [expandedCardIds, setExpandedCardIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!pendingSearchFilter) return;
    if (pendingSearchFilter.sectionId) {
      setSelectedSectionId(pendingSearchFilter.sectionId);
    }
    setPendingSearchFilter(null);
  }, [pendingSearchFilter, setPendingSearchFilter]);

  const [classFormOpen, setClassFormOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<SchoolClass | null>(null);
  const [archiveClassTarget, setArchiveClassTarget] = useState<SchoolClass | null>(null);
  const [strictRemoveClassTarget, setStrictRemoveClassTarget] = useState<SchoolClass | null>(null);

  const [sectionFormOpen, setSectionFormOpen] = useState(false);
  const [sectionDefaultClassId, setSectionDefaultClassId] = useState<string | undefined>(undefined);
  const [editingSection, setEditingSection] = useState<ClassSection | null>(null);
  const [removeSectionTarget, setRemoveSectionTarget] = useState<ClassSection | null>(null);

  // Action modal targets
  const [detailTarget, setDetailTarget] = useState<{ cls: SchoolClass; idx: number } | null>(null);
  const [addStudentTarget, setAddStudentTarget] = useState<{ cls: SchoolClass; sec?: ClassSection | null } | null>(null);
  const [removeStudentTarget, setRemoveStudentTarget] = useState<{ cls: SchoolClass; sec?: ClassSection | null } | null>(null);
  const [transferTarget, setTransferTarget] = useState<{ mode: 'move' | 'promote'; cls: SchoolClass; sec?: ClassSection | null } | null>(null);
  const [assignTeacherTarget, setAssignTeacherTarget] = useState<{ mode: 'subject' | 'class-teacher'; cls: SchoolClass; sec?: ClassSection | null } | null>(null);
  const [removeTeacherTarget, setRemoveTeacherTarget] = useState<{ cls: SchoolClass; sec?: ClassSection | null } | null>(null);

  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [restoreError, setRestoreError] = useState('');
  const [undoToast, setUndoToast] = useState<{
    kind: 'section' | 'class' | 'students';
    id: string;
    label: string;
    previousTeacherId?: string;
    studentIds?: string[];
    previousStatuses?: Record<string, Student['status']>;
    reason?: string;
    timerId: number;
  } | null>(null);

  const today = todayISO();
  const activeClasses = db.classes
    .filter((c) => !c.archived)
    .slice()
    .sort((a, b) => a.order - b.order);
  const archivedClasses = db.classes.filter((c) => c.archived);

  const activeSectionsAll = getAllActiveSections(db, currentAcademicYear?.id);
  const archivedSections = (db.sections || []).filter((s) => s.status === 'Archived');

  const showSuccess = (msg: string) => {
    setFeedbackMsg(msg);
  };

  const openAddClass = () => {
    if (!canManage) return;
    setEditingClass(null);
    setClassFormOpen(true);
  };

  const openEditClass = (c: SchoolClass) => {
    if (!canManage) return;
    setEditingClass(c);
    setClassFormOpen(true);
  };

  const openAddSection = (classId?: string) => {
    if (!canManage) return;
    setEditingSection(null);
    setSectionDefaultClassId(classId);
    setSectionFormOpen(true);
  };

  const openEditSection = (sec: ClassSection) => {
    if (!canManage) return;
    setEditingSection(sec);
    setSectionDefaultClassId(sec.classId);
    setSectionFormOpen(true);
  };

  const handleExportClassStudents = (cls: SchoolClass, sec?: ClassSection | null) => {
    const list = db.students.filter(
      (s) =>
        s.classId === cls.id &&
        s.status !== 'Withdrawn' &&
        (!sec || s.section === sec.name)
    );
    const label = sec ? formatClassSection(cls.name, sec.name) : cls.name;
    if (list.length === 0) {
      showSuccess(`No students in ${label} to export.`);
      return;
    }
    const rows = list.map((s) => [
      s.rollNo,
      s.admissionNo,
      s.fullName,
      s.fatherName,
      s.section,
      s.contact || '—',
      s.status,
    ]);
    void exportTablePDF({
      filename: `${label.replace(/[^a-z0-9]+/gi, '_').toLowerCase()}_students_${today}`,
      school: db.settings,
      title: `STUDENT LIST — ${label.toUpperCase()}`,
      subtitle: `Session ${cls.session || currentAcademicYear?.name || db.settings.academicSessionLabel} · ${list.length} Active Students`,
      headers: ['Roll No', 'Adm No', 'Student Name', 'Father Name', 'Section', 'Phone', 'Status'],
      rows,
    });
    logActivity('Student List Exported', `Exported student list for ${label} (${list.length} students).`);
    showSuccess(`Student list for ${label} exported (${list.length} students).`);
  };

  const handleOptionAction = (action: ClassOptionAction, cls: SchoolClass, sec?: ClassSection | null) => {
    switch (action) {
      case 'add-student':
        setAddStudentTarget({ cls, sec });
        break;
      case 'remove-student':
        setRemoveStudentTarget({ cls, sec });
        break;
      case 'move-student':
        setTransferTarget({ mode: 'move', cls, sec });
        break;
      case 'promote-students':
        setTransferTarget({ mode: 'promote', cls, sec });
        break;
      case 'export-students':
        handleExportClassStudents(cls, sec);
        break;
      case 'assign-teacher':
        setAssignTeacherTarget({ mode: 'subject', cls, sec });
        break;
      case 'remove-teacher':
        setRemoveTeacherTarget({ cls, sec });
        break;
      case 'change-class-teacher':
        setAssignTeacherTarget({ mode: 'class-teacher', cls, sec });
        break;
      case 'add-section':
        openAddSection(cls.id);
        break;
      case 'edit-class':
        openEditClass(cls);
        break;
      case 'view-timetable':
        onNavigateRoute?.('/admin/timetable-classes');
        break;
      case 'mark-attendance':
        onNavigateRoute?.('/admin/attendance');
        break;
      case 'archive-class':
        setArchiveClassTarget(cls);
        break;
      case 'remove-class':
        setStrictRemoveClassTarget(cls);
        break;
    }
  };

  const handleRestoreSection = (sec: ClassSection, previousTeacherId?: string) => {
    if (!canManage) return;
    setRestoreError('');
    const cls = db.classes.find((c) => c.id === sec.classId);
    const label = formatClassSection(cls?.name, sec.name);

    const duplicate = (db.sections || []).some(
      (existing) =>
        existing.id !== sec.id &&
        existing.status === 'Active' &&
        existing.classId === sec.classId &&
        existing.name.toUpperCase() === sec.name.toUpperCase() &&
        existing.academicYearId === sec.academicYearId
    );
    if (duplicate) {
      setRestoreError(`Cannot restore ${label}: an active section with the same name already exists for ${sec.academicYearName}.`);
      return;
    }

    setDb((prev) => {
      const targetTeacher =
        previousTeacherId &&
        !(prev.sections || []).some(
          (s) => s.status === 'Active' && s.classTeacherId === previousTeacherId && s.id !== sec.id
        )
          ? previousTeacherId
          : '';

      const nextSections = (prev.sections || []).map((s) =>
        s.id === sec.id
          ? {
              ...s,
              status: 'Active' as const,
              archivedAt: undefined,
              classTeacherId: s.classTeacherId || targetTeacher,
            }
          : s
      );

      const nextTeachers = targetTeacher
        ? prev.teachers.map((t) =>
            t.id === targetTeacher
              ? { ...t, classTeacherOf: sec.classId, classTeacherSectionId: sec.id }
              : t
          )
        : prev.teachers;

      return {
        ...prev,
        sections: nextSections,
        classes: syncClassesWithSections(prev.classes, nextSections),
        teachers: nextTeachers,
      };
    });

    logActivity('Section Restored', `Restored archived section ${label}`);
    if (undoToast?.kind === 'section' && undoToast.id === sec.id) {
      window.clearTimeout(undoToast.timerId);
      setUndoToast(null);
    }
  };

  const handleRestoreClass = (classId: string, name: string, previousTeacherId?: string) => {
    if (!canManage) return;
    setDb((prev) => ({
      ...prev,
      classes: prev.classes.map((c) =>
        c.id === classId ? { ...c, archived: false, archivedAt: undefined } : c
      ),
      teachers: previousTeacherId
        ? prev.teachers.map((t) =>
            t.id === previousTeacherId && !t.classTeacherOf
              ? { ...t, classTeacherOf: classId }
              : t
          )
        : prev.teachers,
    }));
    logActivity('Class Restored', `Restored archived class ${name}`);
    if (undoToast?.kind === 'class' && undoToast.id === classId) {
      window.clearTimeout(undoToast.timerId);
      setUndoToast(null);
    }
  };

  const handleUndoStudents = () => {
    if (!undoToast || undoToast.kind !== 'students' || !undoToast.studentIds?.length) return;
    const ids = new Set(undoToast.studentIds);
    const prevMap = undoToast.previousStatuses || {};
    setDb((prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        ids.has(s.id)
          ? { ...s, status: prevMap[s.id] || 'Active', leaveReason: undefined, leftDate: undefined }
          : s
      ),
    }));
    logActivity('Student Removal Undone', `Restored ${undoToast.label} back to active class roster.`);
    window.clearTimeout(undoToast.timerId);
    setUndoToast(null);
    showSuccess(`${undoToast.label} restored to active roster.`);
  };

  // ==================== SECTION DETAIL SCREEN ====================
  if (selectedSectionId) {
    return (
      <>
        <SectionDetailPage
          sectionId={selectedSectionId}
          onBack={() => setSelectedSectionId(null)}
          onSelectSection={(nextId) => setSelectedSectionId(nextId)}
          onEditSection={(sec) => openEditSection(sec)}
          onRemoveSection={(sec) => setRemoveSectionTarget(sec)}
        />

        <SectionFormModal
          open={sectionFormOpen}
          defaultClassId={sectionDefaultClassId}
          editingSection={editingSection}
          onClose={() => setSectionFormOpen(false)}
          onSaved={(savedId) => {
            setSectionFormOpen(false);
            setSelectedSectionId(savedId);
          }}
        />

        <SafeRemoveSectionModal
          target={removeSectionTarget}
          onClose={() => setRemoveSectionTarget(null)}
          onArchived={(sec, label, prevTeacherId) => {
            setSelectedSectionId(null);
            if (undoToast) window.clearTimeout(undoToast.timerId);
            const timerId = window.setTimeout(() => setUndoToast(null), 10000);
            setUndoToast({
              kind: 'section',
              id: sec.id,
              label,
              previousTeacherId: prevTeacherId,
              timerId,
            });
          }}
          onDeleted={() => setSelectedSectionId(null)}
        />
      </>
    );
  }

  const exportRows = activeSectionsAll.map((e) => {
    const teacherName = db.teachers.find((t) => t.id === e.section.classTeacherId)?.fullName || 'Unassigned';
    return [
      e.label,
      e.section.academicYearName,
      teacherName,
      e.section.room || '—',
      `${e.enrolledCount}/${e.section.capacity}`,
      e.section.medium,
      e.section.shift || '—',
    ];
  });

  // ==================== MAIN CLASSES & SECTIONS COLOURFUL GRID ====================
  return (
    <div className="space-y-5">
      {/* 10s Undo Banner */}
      {undoToast && (
        <div
          className="rounded-xl border px-4 py-3 flex flex-wrap items-center justify-between gap-2"
          style={{
            backgroundColor: 'var(--status-success-soft)',
            borderColor: '#B8DEC9',
            color: 'var(--text-main)',
          }}
        >
          <span className="text-sm font-medium">
            {undoToast.kind === 'students' ? (
              <>
                <strong>{undoToast.label}</strong> marked as Withdrawn / Left
                {undoToast.reason ? ` (${undoToast.reason})` : ''}. Profile and history preserved.
              </>
            ) : (
              <>
                {undoToast.kind === 'section' ? 'Section' : 'Class'}{' '}
                <strong>{undoToast.label}</strong> archived. Attendance, fee, and exam history preserved.
              </>
            )}
          </span>
          <button
            type="button"
            onClick={() => {
              if (undoToast.kind === 'students') {
                handleUndoStudents();
              } else if (undoToast.kind === 'section') {
                const target = (db.sections || []).find((s) => s.id === undoToast.id);
                if (target) handleRestoreSection(target, undoToast.previousTeacherId);
              } else {
                handleRestoreClass(undoToast.id, undoToast.label, undoToast.previousTeacherId);
              }
            }}
            className="btn-secondary px-3 py-1 text-xs font-semibold inline-flex items-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Undo
          </button>
        </div>
      )}

      {feedbackMsg && (
        <ActionFeedbackBanner message={feedbackMsg} onDismiss={() => setFeedbackMsg('')} />
      )}

      {restoreError && (
        <div
          className="rounded-xl border px-4 py-2.5 text-xs font-medium"
          style={{
            backgroundColor: 'var(--status-danger-soft)',
            borderColor: '#F2B8B5',
            color: 'var(--status-danger)',
          }}
        >
          {restoreError}
        </div>
      )}

      {/* Top Controls (Active / Archived tabs + Exports + Add Class) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          className="flex items-center gap-1 p-1 rounded-[10px] bg-white border w-fit"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <button
            type="button"
            onClick={() => setViewMode('active')}
            className="px-3.5 py-1.5 rounded-[8px] text-xs font-semibold transition-colors"
            style={
              viewMode === 'active'
                ? { backgroundColor: 'var(--btn-primary-bg)', color: '#FFFFFF' }
                : { color: 'var(--text-secondary)' }
            }
          >
            Active Classes & Sections ({activeSectionsAll.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode('archived')}
            className="px-3.5 py-1.5 rounded-[8px] text-xs font-semibold transition-colors"
            style={
              viewMode === 'archived'
                ? { backgroundColor: 'var(--btn-primary-bg)', color: '#FFFFFF' }
                : { color: 'var(--text-secondary)' }
            }
          >
            Archived ({archivedSections.length + archivedClasses.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              exportToCSV(
                `sections_${today}`,
                ['Section', 'Academic Year', 'Class Teacher', 'Room', 'Students / Capacity', 'Medium', 'Shift'],
                exportRows
              )
            }
            className="btn-secondary px-3 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() =>
              exportToExcelXLS(
                `sections_${today}`,
                `${db.settings.schoolName} - Active Sections`,
                ['Section', 'Academic Year', 'Class Teacher', 'Room', 'Students / Capacity', 'Medium', 'Shift'],
                exportRows
              )
            }
            className="btn-success px-3 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            Export Excel
          </button>
          <button
            type="button"
            onClick={() => {
              void exportTablePDF({
                filename: `sections_${today}`,
                school: db.settings,
                title: 'ACTIVE CLASSES & SECTIONS DIRECTORY',
                subtitle: `Session ${currentAcademicYear?.name || db.settings.academicSessionLabel} · ${activeSectionsAll.length} Active Sections`,
                headers: ['Section', 'Academic Year', 'Class Teacher', 'Room', 'Enrolled / Cap', 'Medium', 'Shift'],
                rows: exportRows,
              });
            }}
            className="btn-secondary px-3 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            Export PDF
          </button>
          {canManage && (
            <button
              type="button"
              onClick={openAddClass}
              className="btn-primary px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 w-fit"
            >
              <Plus className="w-4 h-4" />
              Add Class
            </button>
          )}
        </div>
      </div>

      {/* Active Classes Colourful Card Grid */}
      {viewMode === 'active' ? (
        activeClasses.length === 0 ? (
          <EmptyState
            title="No active classes configured"
            description="Create a class and add sections, room numbers, capacity, and class teachers."
            actionLabel={canManage ? '+ Add Class' : undefined}
            onAction={canManage ? openAddClass : undefined}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
            {activeClasses.map((cls, idx) => {
              const theme = CLASS_CARD_GRADIENTS[idx % CLASS_CARD_GRADIENTS.length];
              const clsSections = getActiveSectionsForClass(db, cls.id, currentAcademicYear?.id);
              const totalClsStudents = db.students.filter(
                (s) => s.classId === cls.id && s.status !== 'Withdrawn'
              ).length;
              const totalClsCapacity =
                clsSections.reduce((sum, s) => sum + s.capacity, 0) || cls.capacity || 0;
              const capacityPct =
                totalClsCapacity > 0 ? Math.round((totalClsStudents / totalClsCapacity) * 100) : 0;

              const primaryTeacherId =
                cls.classTeacherId || clsSections.find((s) => s.classTeacherId)?.classTeacherId || '';
              const primaryTeacherName =
                db.teachers.find((t) => t.id === primaryTeacherId)?.fullName || '';

              const isExpanded = Boolean(expandedCardIds[cls.id]);
              const visibleSections = isExpanded ? clsSections : clsSections.slice(0, 3);
              const hiddenCount = clsSections.length - visibleSections.length;

              return (
                <article
                  key={cls.id}
                  className="spotlight-card rounded-[16px] border p-5 flex flex-col h-full transition-shadow hover:shadow-md relative"
                  style={{
                    background: `linear-gradient(145deg, ${theme.from} 0%, ${theme.to} 100%)`,
                    borderColor: theme.border,
                    color: '#0F1F3D',
                  }}
                >
                  {/* Top-right Options Menu (Admin & Principal only) */}
                  {isAdminOrPrincipal && (
                    <div className="absolute top-3.5 right-3.5 z-10">
                      <ClassOptionsMenu
                        title={cls.name}
                        variant="icon"
                        onSelect={(action) => handleOptionAction(action, cls)}
                      />
                    </div>
                  )}

                  {/* Clickable Card Header (opens Class Detail Modal) */}
                  <button
                    type="button"
                    onClick={() => setDetailTarget({ cls, idx })}
                    className="flex items-start gap-3.5 text-left pr-9 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F1F3D]/30 rounded-[12px]"
                  >
                    <ClassLevelPicture
                      classNameLabel={cls.name}
                      imageUrl={cls.imageUrl}
                      accentColor={theme.accent}
                    />
                    <div className="min-w-0 flex-1 pt-0.5">
                      <h3 className="text-[20px] leading-tight font-semibold tracking-tight text-[#0F1F3D] truncate">
                        {cls.name}
                      </h3>
                      <p className="text-xs font-medium text-[#1E3A5F] mt-0.5">
                        {cls.session || currentAcademicYear?.name || db.settings.academicSessionLabel}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-2">
                        <span className="text-[11px] font-semibold font-mono-num px-2 py-0.5 rounded-md bg-white/70 text-[#0F1F3D] border border-white/80">
                          {capacityPct}% full
                        </span>
                        {capacityPct > 100 ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#FEE2E2] text-[#991B1B] border border-[#FCA5A5]">
                            Over capacity
                          </span>
                        ) : capacityPct > 90 ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#FEF3C7] text-[#92400E] border border-[#FCD34D]">
                            Almost full
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </button>

                  {/* Three Small Info Chips */}
                  <div className="flex flex-wrap items-center gap-1.5 mt-4">
                    <span
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/70 text-[#0F1F3D]"
                      style={{ border: `1px solid ${theme.chipBorder}` }}
                    >
                      <Layers className="w-3 h-3 opacity-80" style={{ color: theme.accent }} />
                      <span className="font-mono-num">
                        {clsSections.length} Section{clsSections.length === 1 ? '' : 's'}
                      </span>
                    </span>
                    <span
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/70 text-[#0F1F3D]"
                      style={{ border: `1px solid ${theme.chipBorder}` }}
                    >
                      <Users className="w-3 h-3 opacity-80" style={{ color: theme.accent }} />
                      <span className="font-mono-num">
                        {totalClsStudents}
                        {totalClsCapacity > 0 ? ` / ${totalClsCapacity} students` : ' students'}
                      </span>
                    </span>
                    <span
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/70 text-[#0F1F3D] max-w-full"
                      style={{ border: `1px solid ${theme.chipBorder}` }}
                    >
                      <UserCheck className="w-3 h-3 shrink-0 opacity-80" style={{ color: theme.accent }} />
                      <span className="truncate">
                        {primaryTeacherName || 'No teacher yet'}
                      </span>
                    </span>
                  </div>

                  {/* Sections Inside Card (white pill rows, max 3) */}
                  <div className="mt-4 flex-1 flex flex-col">
                    {clsSections.length === 0 ? (
                      <div className="flex-1 rounded-[12px] bg-white/60 border border-white/80 px-3.5 py-4 flex flex-col items-center justify-center text-center gap-2">
                        <FolderOpen className="w-5 h-5 text-[#4B5875]" />
                        <span className="text-xs font-medium text-[#334155]">No sections yet</span>
                        {canManage && (
                          <button
                            type="button"
                            onClick={() => openAddSection(cls.id)}
                            className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-semibold bg-white text-[#0F1F3D] border border-[#CBD5E1] hover:bg-slate-50 shadow-sm"
                          >
                            <Plus className="w-3 h-3" />
                            Add Section
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {visibleSections.map((sec) => {
                          const secStudents = getSectionStudents(db, cls.id, sec.name);
                          const teacher = db.teachers.find((t) => t.id === sec.classTeacherId);
                          const label = formatClassSection(cls.name, sec.name);
                          const line2Parts = [
                            teacher?.fullName || 'No teacher yet',
                            sec.room || 'Room —',
                            `${secStudents.length} / ${sec.capacity}`,
                            sec.medium,
                            sec.shift || 'Morning',
                          ];

                          return (
                            <div
                              key={sec.id}
                              className="group rounded-[12px] bg-white/90 hover:bg-white border border-white px-3 py-2 shadow-sm flex items-center justify-between gap-2 transition-colors"
                            >
                              <button
                                type="button"
                                onClick={() => setSelectedSectionId(sec.id)}
                                className="flex-1 min-w-0 text-left focus:outline-none"
                              >
                                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] leading-snug text-[#0F1F3D]">
                                  <span className="font-semibold text-xs">{label}</span>
                                  <span className="text-[#94A3B8]">·</span>
                                  <span className="text-[#334155] font-medium truncate">
                                    {line2Parts[0]}
                                  </span>
                                </div>
                                <div className="text-[11px] leading-snug text-[#4B5875] mt-0.5 font-mono-num">
                                  {line2Parts.slice(1).join(' · ')}
                                </div>
                              </button>
                              <div className="flex items-center gap-1 shrink-0">
                                {isAdminOrPrincipal && (
                                  <ClassOptionsMenu
                                    title={label}
                                    variant="row-icon"
                                    onSelect={(action) => handleOptionAction(action, cls, sec)}
                                  />
                                )}
                                <button
                                  type="button"
                                  onClick={() => setSelectedSectionId(sec.id)}
                                  aria-label={`Open ${label}`}
                                  className="w-6 h-6 rounded-full flex items-center justify-center text-[#0F1F3D] hover:bg-slate-100 transition-transform group-hover:translate-x-0.5"
                                >
                                  <ArrowRight className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}

                        {clsSections.length > 3 && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedCardIds((prev) => ({ ...prev, [cls.id]: !prev[cls.id] }))
                            }
                            className="w-full text-center text-[11px] font-semibold text-[#0F1F3D] hover:underline py-1"
                          >
                            {isExpanded
                              ? 'Show fewer sections'
                              : `View all sections (+${hiddenCount} more)`}
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Card Footer */}
                  {(canManage || isAdminOrPrincipal) && (
                    <div
                      className="mt-4 pt-3 border-t flex flex-wrap items-center justify-between gap-2"
                      style={{ borderColor: 'rgba(15, 31, 61, 0.12)' }}
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        {canManage && (
                          <>
                            <button
                              type="button"
                              onClick={() => openAddSection(cls.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[9px] text-xs font-semibold bg-[#0F1F3D] hover:bg-[#1A2F58] text-white transition-colors shadow-sm"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              Add Section
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditClass(cls)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[9px] text-xs font-semibold bg-white/85 hover:bg-white border border-white/90 text-[#0F1F3D] transition-colors shadow-sm"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              Edit
                            </button>
                          </>
                        )}
                      </div>
                      {isAdminOrPrincipal && (
                        <ClassOptionsMenu
                          title={cls.name}
                          variant="button"
                          onSelect={(action) => handleOptionAction(action, cls)}
                        />
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )
      ) : (
        /* Archived Sections & Archived Classes (kept intact) */
        <div className="space-y-4">
          {archivedSections.length === 0 && archivedClasses.length === 0 ? (
            <EmptyState
              title="No archived sections or classes"
              description="Archived sections preserve student, fee, and attendance history and can be restored anytime."
            />
          ) : (
            <>
              {archivedSections.length > 0 && (
                <div className="surface-card overflow-hidden">
                  <div
                    className="px-5 py-3 border-b text-xs font-semibold"
                    style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-subtle)' }}
                  >
                    Archived Sections ({archivedSections.length})
                  </div>
                  <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                    {archivedSections.map((sec) => {
                      const cls = db.classes.find((c) => c.id === sec.classId);
                      const label = formatClassSection(cls?.name, sec.name);
                      return (
                        <div key={sec.id} className="p-4 flex items-center justify-between gap-3">
                          <div>
                            <p className="font-semibold text-sm">{label}</p>
                            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                              Archived on {sec.archivedAt || 'N/A'} · Session {sec.academicYearName} · Room {sec.room || '—'}
                            </p>
                          </div>
                          {canManage && (
                            <button
                              type="button"
                              onClick={() => handleRestoreSection(sec)}
                              className="btn-primary px-3.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              Restore
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {archivedClasses.length > 0 && (
                <div className="surface-card overflow-hidden">
                  <div
                    className="px-5 py-3 border-b text-xs font-semibold"
                    style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-subtle)' }}
                  >
                    Archived Classes ({archivedClasses.length})
                  </div>
                  <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                    {archivedClasses.map((c) => (
                      <div key={c.id} className="p-4 flex items-center justify-between gap-3">
                        <div>
                          <p className="font-semibold text-sm">{c.name}</p>
                          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                            Archived on {c.archivedAt || 'N/A'} · Session {c.session || db.settings.academicSessionLabel}
                          </p>
                        </div>
                        {canManage && (
                          <button
                            type="button"
                            onClick={() => handleRestoreClass(c.id, c.name)}
                            className="btn-primary px-3.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Restore
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Existing Modals */}
      <ClassFormModal
        open={classFormOpen}
        editingClass={editingClass}
        onClose={() => setClassFormOpen(false)}
        onSaved={(_savedId, keepOpen) => {
          if (!keepOpen) setClassFormOpen(false);
        }}
      />

      <SafeRemoveClassModal
        target={archiveClassTarget}
        onClose={() => setArchiveClassTarget(null)}
        onArchived={(cid, cname, prevTchId) => {
          if (undoToast) window.clearTimeout(undoToast.timerId);
          const timerId = window.setTimeout(() => setUndoToast(null), 10000);
          setUndoToast({
            kind: 'class',
            id: cid,
            label: cname,
            previousTeacherId: prevTchId,
            timerId,
          });
        }}
        onDeleted={(cname) => showSuccess(`Removed class ${cname}.`)}
      />

      <SectionFormModal
        open={sectionFormOpen}
        defaultClassId={sectionDefaultClassId}
        editingSection={editingSection}
        onClose={() => setSectionFormOpen(false)}
        onSaved={(savedId) => {
          setSectionFormOpen(false);
          setSelectedSectionId(savedId);
        }}
      />

      <SafeRemoveSectionModal
        target={removeSectionTarget}
        onClose={() => setRemoveSectionTarget(null)}
        onArchived={(sec, label, prevTeacherId) => {
          if (undoToast) window.clearTimeout(undoToast.timerId);
          const timerId = window.setTimeout(() => setUndoToast(null), 10000);
          setUndoToast({
            kind: 'section',
            id: sec.id,
            label,
            previousTeacherId: prevTeacherId,
            timerId,
          });
        }}
        onDeleted={() => {}}
      />

      {/* New Options Menu Action Modals */}
      <ClassDetailModal
        cls={detailTarget?.cls || null}
        theme={detailTarget ? CLASS_CARD_GRADIENTS[detailTarget.idx % CLASS_CARD_GRADIENTS.length] : null}
        onClose={() => setDetailTarget(null)}
        onOpenSection={(secId) => setSelectedSectionId(secId)}
        onAddSection={(classId) => openAddSection(classId)}
        onEditClass={(c) => openEditClass(c)}
        onViewTimetable={() => onNavigateRoute?.('/admin/timetable-classes')}
      />

      <QuickAddStudentModal
        open={Boolean(addStudentTarget)}
        cls={addStudentTarget?.cls || null}
        section={addStudentTarget?.sec || null}
        onClose={() => setAddStudentTarget(null)}
        onSuccess={showSuccess}
      />

      <RemoveStudentModal
        open={Boolean(removeStudentTarget)}
        cls={removeStudentTarget?.cls || null}
        section={removeStudentTarget?.sec || null}
        onClose={() => setRemoveStudentTarget(null)}
        onRemoved={({ studentIds, previousStatuses, label, reason }) => {
          if (undoToast) window.clearTimeout(undoToast.timerId);
          const timerId = window.setTimeout(() => setUndoToast(null), 10000);
          setUndoToast({
            kind: 'students',
            id: `stu-rem-${Date.now()}`,
            label,
            studentIds,
            previousStatuses,
            reason,
            timerId,
          });
        }}
      />

      <TransferStudentsModal
        open={Boolean(transferTarget)}
        mode={transferTarget?.mode || 'move'}
        cls={transferTarget?.cls || null}
        section={transferTarget?.sec || null}
        onClose={() => setTransferTarget(null)}
        onSuccess={showSuccess}
      />

      <AssignTeacherModal
        open={Boolean(assignTeacherTarget)}
        mode={assignTeacherTarget?.mode || 'subject'}
        cls={assignTeacherTarget?.cls || null}
        section={assignTeacherTarget?.sec || null}
        onClose={() => setAssignTeacherTarget(null)}
        onSuccess={showSuccess}
      />

      <RemoveTeacherModal
        open={Boolean(removeTeacherTarget)}
        cls={removeTeacherTarget?.cls || null}
        section={removeTeacherTarget?.sec || null}
        onClose={() => setRemoveTeacherTarget(null)}
        onSuccess={showSuccess}
      />

      <StrictRemoveClassModal
        cls={strictRemoveClassTarget}
        onClose={() => setStrictRemoveClassTarget(null)}
        onArchiveInstead={(c) => setArchiveClassTarget(c)}
        onDeleted={(className) => showSuccess(`Class ${className} permanently removed.`)}
      />
    </div>
  );
};
