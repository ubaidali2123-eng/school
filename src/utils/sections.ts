import { ClassSection, SchoolClass, SchoolDatabase, Student, Teacher } from '../types/school';

/**
 * Canonical section display label: always "Class 8 - A" (or class name if no section).
 */
export function formatClassSection(className?: string, sectionName?: string): string {
  const cls = (className || '').trim();
  const sec = (sectionName || '').trim();
  if (cls && sec) return `${cls} - ${sec}`;
  return cls || sec || 'Unassigned';
}

/**
 * Active sections for a given class (matching academicYearId if provided, falling back to any active sections for that class),
 * sorted alphabetically by section name.
 */
export function getActiveSectionsForClass(
  db: SchoolDatabase,
  classId: string,
  academicYearId?: string
): ClassSection[] {
  const allActive = (db.sections || []).filter(
    (s) => s.classId === classId && s.status === 'Active'
  );
  if (!academicYearId) {
    return [...allActive].sort((a, b) => a.name.localeCompare(b.name));
  }
  const forYear = allActive.filter((s) => s.academicYearId === academicYearId);
  const list = forYear.length > 0 ? forYear : allActive;
  return [...list].sort((a, b) => a.name.localeCompare(b.name));
}

export interface ActiveSectionEntry {
  section: ClassSection;
  cls: SchoolClass;
  label: string;
  enrolledCount: number;
  capacityLeft: number;
}

/**
 * Flat sorted list of all active sections across active classes (e.g. "Playgroup - A", "Class 8 - A", "Class 8 - B").
 */
export function getAllActiveSections(
  db: SchoolDatabase,
  academicYearId?: string
): ActiveSectionEntry[] {
  const activeClasses = db.classes
    .filter((c) => !c.archived)
    .slice()
    .sort((a, b) => a.order - b.order);

  const entries: ActiveSectionEntry[] = [];
  activeClasses.forEach((cls) => {
    const secs = getActiveSectionsForClass(db, cls.id, academicYearId);
    secs.forEach((sec) => {
      const enrolledCount = db.students.filter(
        (st) => st.classId === cls.id && st.section === sec.name && st.status !== 'Withdrawn'
      ).length;
      entries.push({
        section: sec,
        cls,
        label: formatClassSection(cls.name, sec.name),
        enrolledCount,
        capacityLeft: Math.max(0, sec.capacity - enrolledCount),
      });
    });
  });
  return entries;
}

export function getSectionStudents(
  db: SchoolDatabase,
  classId: string,
  sectionName: string
): Student[] {
  return db.students
    .filter((s) => s.classId === classId && s.section === sectionName && s.status !== 'Withdrawn')
    .slice()
    .sort((a, b) => a.rollNo.localeCompare(b.rollNo, undefined, { numeric: true }));
}

export function getStudentSection(
  db: SchoolDatabase,
  student?: Student | null
): ClassSection | undefined {
  if (!student) return undefined;
  return (db.sections || []).find(
    (s) => s.classId === student.classId && s.name === student.section && s.status === 'Active'
  );
}

export function getStudentSectionTeacher(
  db: SchoolDatabase,
  student?: Student | null
): Teacher | undefined {
  if (!student) return undefined;
  const sec = getStudentSection(db, student);
  if (sec?.classTeacherId) {
    return db.teachers.find((t) => t.id === sec.classTeacherId);
  }
  const cls = db.classes.find((c) => c.id === student.classId);
  return cls?.classTeacherId ? db.teachers.find((t) => t.id === cls.classTeacherId) : undefined;
}

/**
 * Sections belonging to a teacher: sections where they are Class Teacher OR assigned via subjects / timetable.
 */
export function getTeacherSections(db: SchoolDatabase, teacherId: string): ClassSection[] {
  const active = (db.sections || []).filter((s) => s.status === 'Active');
  const timetableKeys = new Set(
    db.timetable
      .filter((t) => t.teacherId === teacherId)
      .map((t) => `${t.classId}::${t.section}`)
  );
  const subjectClassIds = new Set(
    db.classes
      .filter((c) => c.subjects.some((sub) => sub.teacherId === teacherId))
      .map((c) => c.id)
  );

  return active
    .filter((sec) => {
      if (sec.classTeacherId === teacherId) return true;
      if (timetableKeys.has(`${sec.classId}::${sec.name}`)) return true;
      // Only include subject-taught classes if they have no timetable conflict OR fallback to Section A when teacher has timetable/class teacher
      return subjectClassIds.has(sec.classId) && (timetableKeys.size === 0 || sec.name === 'A');
    })
    .sort((a, b) => {
      const ca = db.classes.find((c) => c.id === a.classId)?.order ?? 99;
      const cb = db.classes.find((c) => c.id === b.classId)?.order ?? 99;
      return ca !== cb ? ca - cb : a.name.localeCompare(b.name);
    });
}

/**
 * Keeps legacy SchoolClass.sections string[] synchronized with active ClassSection records.
 */
export function syncClassesWithSections(
  classes: SchoolClass[],
  sections: ClassSection[]
): SchoolClass[] {
  return classes.map((cls) => {
    const activeNames = Array.from(
      new Set(
        sections
          .filter((s) => s.classId === cls.id && s.status === 'Active')
          .sort((a, b) => a.name.localeCompare(b.name))
          .map((s) => s.name)
      )
    );
    return {
      ...cls,
      sections: activeNames,
    };
  });
}
