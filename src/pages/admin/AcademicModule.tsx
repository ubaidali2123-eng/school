import React, { useState } from 'react';
import {
  Plus,
  AlertTriangle,
  Lock,
  Unlock,
  Printer,
  Download,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { TimetableSlot, ExamAssessment } from '../../types/school';
import { todayISO, computeGradeAndGPA } from '../../utils/formatters';
import { formatClassSection, getActiveSectionsForClass } from '../../utils/sections';
import { StatusLabel } from '../../components/CommonUI';
import { PaperManagementAdmin } from '../../shared/paper-management';
import { exportReportCardPDF, exportTablePDF } from '../../utils/pdfExporter';

export type AcademicSection =
  | 'timetable-school'
  | 'timetable-classes'
  | 'timetable-teacher'
  | 'exam-dashboard'
  | 'exam-types'
  | 'results'
  | 'report-card'
  | 'paper-management';

const DAYS: TimetableSlot['day'][] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const AcademicModule: React.FC<{ section: AcademicSection }> = ({ section }) => {
  const { db, setDb, currentAcademicYear, logActivity } = useSchool();
  const activeClasses = db.classes.filter((c) => !c.archived);

  // Timetable state
  const defaultTtClassId = activeClasses.find((c) => c.id === 'cls-8')?.id || activeClasses[0]?.id || '';
  const [ttClassId, setTtClassId] = useState(defaultTtClassId);
  const [ttSection, setTtSection] = useState('A');
  const [ttTeacherId, setTtTeacherId] = useState(db.teachers[0]?.id || '');
  const [ttDay, setTtDay] = useState<TimetableSlot['day']>('Monday');
  const [ttStart, setTtStart] = useState('08:00');
  const [ttEnd, setTtEnd] = useState('08:45');
  const [ttSubject, setTtSubject] = useState('Mathematics');
  const [ttRoom, setTtRoom] = useState('C-302');
  const [clashError, setClashError] = useState('');

  // Exam Dashboard state
  const [exTitle, setExTitle] = useState('');
  const [exTypeId, setExTypeId] = useState(db.examTypes[0]?.id || '');
  const [exClassId, setExClassId] = useState('cls-8');
  const [exDate, setExDate] = useState(todayISO());
  const [exTotal, setExTotal] = useState(100);

  // Exam Type creation state
  const [newExamTypeName, setNewExamTypeName] = useState('');
  const [newExamTypeWeight, setNewExamTypeWeight] = useState(10);

  // Results & Report Card state
  const [resTab, setResTab] = useState<'enter' | 'card'>(section === 'report-card' ? 'card' : 'enter');
  const [resExamId, setResExamId] = useState(db.exams[0]?.id || '');
  const [resSection, setResSection] = useState('ALL');
  const [resSubject, setResSubject] = useState('Mathematics');
  const [cardStudentId, setCardStudentId] = useState(db.students[0]?.id || '');

  // ==================== TIMETABLE ====================
  if (section.startsWith('timetable')) {
    const ttSections = getActiveSectionsForClass(db, ttClassId, currentAcademicYear?.id);
    const activeTtSec = ttSections.some((s) => s.name === ttSection) ? ttSection : ttSections[0]?.name || 'A';

    const handleAddSlot = (e: React.FormEvent) => {
      e.preventDefault();
      setClashError('');
      const clash = db.timetable.find(
        (slot) =>
          slot.day === ttDay &&
          slot.startTime === ttStart &&
          (slot.teacherId === ttTeacherId || slot.room.toLowerCase() === ttRoom.trim().toLowerCase())
      );
      if (clash) {
        const who = db.teachers.find((t) => t.id === clash.teacherId)?.fullName;
        setClashError(
          `Clash detected on ${ttDay} at ${ttStart}: ${who} or Room ${clash.room} is already scheduled!`
        );
        return;
      }

      const newSlot: TimetableSlot = {
        id: `tt-${Date.now()}`,
        classId: ttClassId,
        section: activeTtSec,
        day: ttDay,
        periodNumber: db.timetable.length + 1,
        startTime: ttStart,
        endTime: ttEnd,
        subject: ttSubject.trim(),
        teacherId: ttTeacherId,
        room: ttRoom.trim(),
      };
      setDb((prev) => ({ ...prev, timetable: [...prev.timetable, newSlot] }));
      const clsName = db.classes.find((c) => c.id === ttClassId)?.name;
      logActivity(
        'Timetable Updated',
        `Added ${ttSubject} for ${formatClassSection(clsName, activeTtSec)} on ${ttDay} ${ttStart}`
      );
    };

    const filteredSlots =
      section === 'timetable-classes'
        ? db.timetable.filter((t) => t.classId === ttClassId && t.section === activeTtSec)
        : section === 'timetable-teacher'
        ? db.timetable.filter((t) => t.teacherId === ttTeacherId)
        : db.timetable;

    return (
      <div className="space-y-5">
        {section === 'timetable-school' && (
          <div className="surface-card p-5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-[10px] border" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Assembly</span>
              <p className="font-bold font-mono-num mt-0.5">07:45 – 08:00</p>
            </div>
            <div className="p-3 rounded-[10px] border" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Morning Periods (1–4)</span>
              <p className="font-bold font-mono-num mt-0.5">08:00 – 11:00</p>
            </div>
            <div className="p-3 rounded-[10px] border" style={{ backgroundColor: 'var(--status-warning-soft)', borderColor: '#EBD39D' }}>
              <span style={{ color: 'var(--status-warning)' }}>Recess Break</span>
              <p className="font-bold font-mono-num mt-0.5">11:00 – 11:30</p>
            </div>
            <div className="p-3 rounded-[10px] border" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}>
              <span style={{ color: 'var(--text-secondary)' }}>Afternoon Periods (5–7)</span>
              <p className="font-bold font-mono-num mt-0.5">11:30 – 13:45</p>
            </div>
          </div>
        )}

        {/* Add Slot with Clash Detection */}
        <form onSubmit={handleAddSlot} className="surface-card p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="section-title">Add / Schedule Period (Teacher &amp; Room Clash Detection)</h3>
            {section === 'timetable-classes' && (
              <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Filtering: {formatClassSection(activeClasses.find((c) => c.id === ttClassId)?.name, activeTtSec)}
              </span>
            )}
            {section === 'timetable-teacher' && (
              <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Filtering: {db.teachers.find((t) => t.id === ttTeacherId)?.fullName}
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                const scope =
                  section === 'timetable-classes'
                    ? formatClassSection(activeClasses.find((c) => c.id === ttClassId)?.name, activeTtSec)
                    : section === 'timetable-teacher'
                    ? db.teachers.find((t) => t.id === ttTeacherId)?.fullName || 'Teacher'
                    : 'Master School Timetable';
                void exportTablePDF({
                  filename: `timetable_${scope}_${todayISO()}`,
                  school: db.settings,
                  title: 'WEEKLY ACADEMIC TIMETABLE',
                  subtitle: `${scope} · ${filteredSlots.length} scheduled periods`,
                  headers: ['Day', 'Time Range', 'Class & Section', 'Subject', 'Teacher', 'Room'],
                  rows: filteredSlots.map((slot) => [
                    slot.day,
                    `${slot.startTime} - ${slot.endTime}`,
                    formatClassSection(db.classes.find((c) => c.id === slot.classId)?.name, slot.section),
                    slot.subject,
                    db.teachers.find((t) => t.id === slot.teacherId)?.fullName || 'TBA',
                    slot.room,
                  ]),
                });
              }}
              className="btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Download PDF
            </button>
          </div>
          {clashError && (
            <div
              className="p-3 rounded-[10px] border text-xs font-semibold flex items-center gap-2"
              style={{
                backgroundColor: 'var(--status-danger-soft)',
                borderColor: '#F2B8B5',
                color: 'var(--status-danger)',
              }}
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {clashError}
            </div>
          )}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
            <select
              value={ttClassId}
              onChange={(e) => {
                const nextCls = e.target.value;
                setTtClassId(nextCls);
                const secs = getActiveSectionsForClass(db, nextCls, currentAcademicYear?.id);
                setTtSection(secs[0]?.name || 'A');
              }}
              className="themed-input px-2.5 py-2 text-xs"
            >
              {activeClasses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <select value={activeTtSec} onChange={(e) => setTtSection(e.target.value)} className="themed-input px-2.5 py-2 text-xs">
              {ttSections.length === 0 ? (
                <option value="A">Section A</option>
              ) : (
                ttSections.map((sec) => (
                  <option key={sec.id} value={sec.name}>
                    {formatClassSection(activeClasses.find((c) => c.id === ttClassId)?.name, sec.name)}
                  </option>
                ))
              )}
            </select>
            <select value={ttDay} onChange={(e) => setTtDay(e.target.value as TimetableSlot['day'])} className="themed-input px-2.5 py-2 text-xs">
              {DAYS.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
            <input type="time" value={ttStart} onChange={(e) => setTtStart(e.target.value)} className="themed-input px-2.5 py-2 text-xs" />
            <input type="time" value={ttEnd} onChange={(e) => setTtEnd(e.target.value)} className="themed-input px-2.5 py-2 text-xs" />
            <input value={ttSubject} onChange={(e) => setTtSubject(e.target.value)} placeholder="Subject" className="themed-input px-2.5 py-2 text-xs" />
            <select value={ttTeacherId} onChange={(e) => setTtTeacherId(e.target.value)} className="themed-input px-2.5 py-2 text-xs">
              {db.teachers.map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}
            </select>
            <div className="flex gap-1.5">
              <input value={ttRoom} onChange={(e) => setTtRoom(e.target.value)} placeholder="Room" className="themed-input w-full px-2.5 py-2 text-xs" />
              <button type="submit" className="btn-primary px-3 py-2 text-xs font-semibold shrink-0">
                Add
              </button>
            </div>
          </div>
        </form>

        <div className="surface-card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="table-header-row text-left text-xs font-semibold">
                <th className="py-2.5 px-4">Day</th>
                <th className="py-2.5 px-4">Time Range</th>
                <th className="py-2.5 px-4">Class &amp; Section</th>
                <th className="py-2.5 px-4">Subject</th>
                <th className="py-2.5 px-4">Teacher</th>
                <th className="py-2.5 px-4">Room</th>
              </tr>
            </thead>
            <tbody>
              {filteredSlots.map((slot) => (
                <tr key={slot.id} className="table-body-row">
                  <td className="py-2.5 px-4 font-semibold">{slot.day}</td>
                  <td className="py-2.5 px-4 font-mono-num text-xs">{slot.startTime} – {slot.endTime}</td>
                  <td className="py-2.5 px-4 text-xs">
                    {formatClassSection(db.classes.find((c) => c.id === slot.classId)?.name, slot.section)}
                  </td>
                  <td className="py-2.5 px-4">{slot.subject}</td>
                  <td className="py-2.5 px-4 text-xs">{db.teachers.find((t) => t.id === slot.teacherId)?.fullName}</td>
                  <td className="py-2.5 px-4 text-xs font-mono">{slot.room}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // ==================== EXAM DASHBOARD ====================
  if (section === 'exam-dashboard') {
    const handleCreateExam = (e: React.FormEvent) => {
      e.preventDefault();
      if (!exTitle.trim()) return;
      const newExam: ExamAssessment = {
        id: `ex-${Date.now()}`,
        title: exTitle.trim(),
        examTypeId: exTypeId,
        classId: exClassId,
        academicYearId: currentAcademicYear?.id || 'ay-2026',
        date: exDate,
        totalMarks: exTotal,
        status: 'Scheduled',
      };
      setDb((prev) => ({ ...prev, exams: [newExam, ...prev.exams] }));
      logActivity('Exam Created', `Created assessment "${newExam.title}"`);
      setExTitle('');
    };

    const publishExam = (id: string, title: string) => {
      setDb((prev) => ({
        ...prev,
        exams: prev.exams.map((ex) => (ex.id === id ? { ...ex, status: 'Published' } : ex)),
      }));
      logActivity('Results Published', `Published "${title}" results to Parent & Student Portal`);
    };

    return (
      <div className="space-y-5">
        {/* Horizontal Inline Create Assessment Bar */}
        <form onSubmit={handleCreateExam} className="surface-card p-5 space-y-3">
          <h3 className="section-title">Create Assessment</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
            <div className="lg:col-span-2">
              <label className="block text-xs font-semibold mb-1">Assessment Title *</label>
              <input required value={exTitle} onChange={(e) => setExTitle(e.target.value)} placeholder="e.g. Spring Mid-Term" className="themed-input w-full px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Exam Type</label>
              <select value={exTypeId} onChange={(e) => setExTypeId(e.target.value)} className="themed-input w-full px-3 py-2 text-sm">
                {db.examTypes.map((et) => <option key={et.id} value={et.id}>{et.name} ({et.weightagePct}%)</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Class</label>
              <select value={exClassId} onChange={(e) => setExClassId(e.target.value)} className="themed-input w-full px-3 py-2 text-sm">
                {activeClasses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Date · Total Marks</label>
              <div className="flex gap-1.5">
                <input type="date" value={exDate} onChange={(e) => setExDate(e.target.value)} className="themed-input w-full px-2 py-2 text-xs" />
                <input type="number" value={exTotal} onChange={(e) => setExTotal(Number(e.target.value))} className="themed-input w-20 px-2 py-2 text-xs font-mono-num" />
              </div>
            </div>
            <button type="submit" className="btn-primary w-full py-2.5 px-4 text-xs font-semibold inline-flex items-center justify-center gap-1.5">
              <Plus className="w-4 h-4" />
              Create Assessment
            </button>
          </div>
        </form>

        {/* Stacked Assessment List */}
        <div className="surface-card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="table-header-row text-left text-xs font-semibold">
                <th className="py-3 px-4">Title</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Class</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Total Marks</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {db.exams.map((ex) => (
                <tr key={ex.id} className="table-body-row">
                  <td className="py-3 px-4 font-semibold">{ex.title}</td>
                  <td className="py-3 px-4 text-xs">{db.examTypes.find((t) => t.id === ex.examTypeId)?.name}</td>
                  <td className="py-3 px-4 text-xs">{db.classes.find((c) => c.id === ex.classId)?.name}</td>
                  <td className="py-3 px-4 font-mono-num text-xs">{ex.date}</td>
                  <td className="py-3 px-4 font-mono-num text-xs">{ex.totalMarks}</td>
                  <td className="py-3 px-4">
                    <StatusLabel
                      tone={ex.status === 'Published' ? 'success' : ex.status === 'Completed' ? 'info' : 'warning'}
                      text={ex.status}
                    />
                  </td>
                  <td className="py-3 px-4 text-right">
                    {ex.status !== 'Published' && (
                      <button
                        onClick={() => publishExam(ex.id, ex.title)}
                        className="btn-primary px-3 py-1.5 text-xs font-semibold"
                      >
                        Publish Results
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // ==================== EXAM TYPES ====================
  if (section === 'exam-types') {
    const totalWeight = db.examTypes.reduce((s, t) => s + t.weightagePct, 0);

    const handleAddExamType = (e: React.FormEvent) => {
      e.preventDefault();
      if (!newExamTypeName.trim()) return;
      setDb((prev) => ({
        ...prev,
        examTypes: [
          ...prev.examTypes,
          { id: `et-${Date.now()}`, name: newExamTypeName.trim(), weightagePct: newExamTypeWeight },
        ],
      }));
      logActivity('Exam Type Added', `Added exam type "${newExamTypeName.trim()}" (${newExamTypeWeight}%)`);
      setNewExamTypeName('');
    };

    return (
      <div className="space-y-5 max-w-4xl">
        <form onSubmit={handleAddExamType} className="surface-card p-5 flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs font-semibold mb-1">Exam Type Name *</label>
            <input
              required
              value={newExamTypeName}
              onChange={(e) => setNewExamTypeName(e.target.value)}
              placeholder="e.g. Monthly Quiz / Practical"
              className="themed-input w-full px-3 py-2 text-sm"
            />
          </div>
          <div className="w-36">
            <label className="block text-xs font-semibold mb-1">Weightage (%)</label>
            <input
              type="number"
              min={1}
              max={100}
              value={newExamTypeWeight}
              onChange={(e) => setNewExamTypeWeight(Number(e.target.value))}
              className="themed-input w-full px-3 py-2 text-sm font-mono-num"
            />
          </div>
          <button type="submit" className="btn-primary px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5">
            <Plus className="w-4 h-4" />
            Add Exam Type
          </button>
        </form>

        <div className="surface-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="section-title">Exam Types &amp; Term Weightage</h2>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Configure assessment categories used in report card calculations.
              </p>
            </div>
            <span
              className="text-xs font-mono-num font-bold"
              style={{ color: totalWeight === 100 ? 'var(--status-success)' : 'var(--status-warning)' }}
            >
              Total Weightage: {totalWeight}%
            </span>
          </div>
          <div className="space-y-2.5">
            {db.examTypes.map((et) => (
              <div
                key={et.id}
                className="p-3.5 rounded-[10px] border border-[var(--border-subtle)] bg-white flex items-center justify-between gap-4"
              >
                <span className="font-semibold text-sm">{et.name}</span>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    value={et.weightagePct}
                    onChange={(e) =>
                      setDb((prev) => ({
                        ...prev,
                        examTypes: prev.examTypes.map((x) =>
                          x.id === et.id ? { ...x, weightagePct: Number(e.target.value) } : x
                        ),
                      }))
                    }
                    className="themed-input w-20 px-2.5 py-1.5 text-sm font-mono-num"
                  />
                  <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>%</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ==================== RESULTS & REPORT CARD ====================
  if (section === 'results' || section === 'report-card') {
    const selectedExam = db.exams.find((e) => e.id === resExamId) || db.exams[0];
    const examClassId = selectedExam?.classId || 'cls-8';
    const examCls = db.classes.find((c) => c.id === examClassId);
    const examSections = getActiveSectionsForClass(db, examClassId, currentAcademicYear?.id);
    const examClassStudents = db.students.filter(
      (s) => s.classId === examClassId && (resSection === 'ALL' || s.section === resSection)
    );

    const totalsByStudent = examClassStudents.map((s) => {
      const marks = db.examMarks.filter((m) => m.examId === selectedExam?.id && m.studentId === s.id);
      const sumObt = marks.reduce((a, b) => a + b.obtainedMarks, 0);
      return { studentId: s.id, sumObt };
    });
    totalsByStudent.sort((a, b) => b.sumObt - a.sumObt);

    const cardStudent = db.students.find((s) => s.id === cardStudentId) || examClassStudents[0];
    const cardMarks = db.examMarks.filter(
      (m) => m.examId === selectedExam?.id && m.studentId === cardStudent?.id
    );
    const cardAtt = db.studentAttendance.filter((a) => a.studentId === cardStudent?.id);
    const cardAttPct = cardAtt.length
      ? (cardAtt.filter((a) => a.status === 'Present' || a.status === 'Late').length / cardAtt.length) * 100
      : 100;
    const positionRank = totalsByStudent.findIndex((t) => t.studentId === cardStudent?.id) + 1;

    const toggleLockSubject = (lock: boolean) => {
      setDb((prev) => ({
        ...prev,
        examMarks: prev.examMarks.map((m) =>
          m.examId === selectedExam?.id && m.subject === resSubject ? { ...m, locked: lock } : m
        ),
      }));
      logActivity(lock ? 'Marks Locked' : 'Marks Unlocked', `${resSubject} marks for ${selectedExam?.title}`);
    };

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 no-print">
          <div
            className="flex items-center gap-1 p-1 rounded-[10px] bg-white border"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <button
              onClick={() => setResTab('enter')}
              className="px-3.5 py-1.5 rounded-[8px] text-xs font-semibold transition-colors"
              style={
                resTab === 'enter'
                  ? { backgroundColor: 'var(--btn-primary-bg)', color: '#FFFFFF' }
                  : { color: 'var(--text-secondary)' }
              }
            >
              Enter Results
            </button>
            <button
              onClick={() => setResTab('card')}
              className="px-3.5 py-1.5 rounded-[8px] text-xs font-semibold transition-colors"
              style={
                resTab === 'card'
                  ? { backgroundColor: 'var(--btn-primary-bg)', color: '#FFFFFF' }
                  : { color: 'var(--text-secondary)' }
              }
            >
              Result Card (A4)
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <select
              value={resExamId}
              onChange={(e) => {
                setResExamId(e.target.value);
                setResSection('ALL');
              }}
              className="themed-input px-3 py-1.5 text-xs"
            >
              {db.exams.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.title} ({db.classes.find((c) => c.id === ex.classId)?.name})
                </option>
              ))}
            </select>
            <select value={resSection} onChange={(e) => setResSection(e.target.value)} className="themed-input px-3 py-1.5 text-xs">
              <option value="ALL">All Sections</option>
              {examSections.map((sec) => (
                <option key={sec.id} value={sec.name}>
                  {formatClassSection(examCls?.name, sec.name)}
                </option>
              ))}
            </select>
            {resTab === 'enter' ? (
              <select value={resSubject} onChange={(e) => setResSubject(e.target.value)} className="themed-input px-3 py-1.5 text-xs">
                {['Mathematics', 'Science', 'English', 'Computer Science', 'Urdu'].map((sub) => (
                  <option key={sub} value={sub}>{sub}</option>
                ))}
              </select>
            ) : (
              <select value={cardStudent?.id || ''} onChange={(e) => setCardStudentId(e.target.value)} className="themed-input px-3 py-1.5 text-xs">
                {examClassStudents.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} ({formatClassSection(examCls?.name, s.section)} · Roll {s.rollNo})
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {resTab === 'enter' ? (
          <div className="surface-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">
                {selectedExam?.title} · {resSubject} Marks Entry
              </h3>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void exportTablePDF({
                      filename: `marks_${selectedExam?.title || 'exam'}_${resSubject}`,
                      school: db.settings,
                      title: 'EXAMINATION MARKS SHEET',
                      subtitle: `${selectedExam?.title || 'Assessment'} · Subject: ${resSubject} · Class: ${examCls?.name || ''}`,
                      headers: ['Roll #', 'Student', 'Obtained', 'Total', 'Grade', 'GPA', 'Position', 'State'],
                      rows: examClassStudents.map((stu) => {
                        const mark = db.examMarks.find(
                          (m) => m.examId === selectedExam?.id && m.studentId === stu.id && m.subject === resSubject
                        );
                        const obt = mark?.obtainedMarks ?? 0;
                        const tot = mark?.totalMarks ?? selectedExam?.totalMarks ?? 100;
                        const g = computeGradeAndGPA((obt / tot) * 100);
                        const pos = totalsByStudent.findIndex((t) => t.studentId === stu.id) + 1;
                        return [stu.rollNo, stu.fullName, obt, tot, g.grade, g.gpa.toFixed(1), `#${pos}`, mark?.locked ? 'Locked' : 'Open'];
                      }),
                    });
                  }}
                  className="btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download PDF
                </button>
                <button type="button" onClick={() => toggleLockSubject(true)} className="btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5" style={{ color: 'var(--status-warning)' }} />
                  Lock Marks
                </button>
                <button type="button" onClick={() => toggleLockSubject(false)} className="btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1">
                  <Unlock className="w-3.5 h-3.5" style={{ color: 'var(--portal-accent)' }} />
                  Unlock
                </button>
              </div>
            </div>

            <div className="overflow-x-auto rounded-lg border" style={{ borderColor: 'var(--border-subtle)' }}>
              <table className="w-full text-sm">
                <thead>
                  <tr className="table-header-row text-left text-xs font-semibold">
                    <th className="py-2.5 px-4">Roll</th>
                    <th className="py-2.5 px-4">Student</th>
                    <th className="py-2.5 px-4">Obtained / {selectedExam?.totalMarks || 100}</th>
                    <th className="py-2.5 px-4">Grade</th>
                    <th className="py-2.5 px-4">GPA</th>
                    <th className="py-2.5 px-4">Position</th>
                    <th className="py-2.5 px-4">State</th>
                  </tr>
                </thead>
                <tbody>
                  {examClassStudents.map((stu) => {
                    const mark = db.examMarks.find(
                      (m) => m.examId === selectedExam?.id && m.studentId === stu.id && m.subject === resSubject
                    );
                    const obt = mark?.obtainedMarks ?? 0;
                    const tot = mark?.totalMarks ?? selectedExam?.totalMarks ?? 100;
                    const g = computeGradeAndGPA((obt / tot) * 100);
                    const pos = totalsByStudent.findIndex((t) => t.studentId === stu.id) + 1;

                    return (
                      <tr key={stu.id} className="table-body-row">
                        <td className="py-2 px-4 font-mono-num text-xs">{stu.rollNo}</td>
                        <td className="py-2 px-4 font-semibold">{stu.fullName}</td>
                        <td className="py-2 px-4">
                          <input
                            type="number"
                            disabled={mark?.locked}
                            min={0}
                            max={tot}
                            value={obt}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              setDb((prev) => {
                                const exists = prev.examMarks.some(
                                  (m) => m.examId === selectedExam?.id && m.studentId === stu.id && m.subject === resSubject
                                );
                                if (exists) {
                                  return {
                                    ...prev,
                                    examMarks: prev.examMarks.map((m) =>
                                      m.examId === selectedExam?.id && m.studentId === stu.id && m.subject === resSubject
                                        ? { ...m, obtainedMarks: val }
                                        : m
                                    ),
                                  };
                                }
                                return {
                                  ...prev,
                                  examMarks: [
                                    ...prev.examMarks,
                                    {
                                      id: `mk-${Date.now()}-${stu.id}`,
                                      examId: selectedExam.id,
                                      studentId: stu.id,
                                      classId: stu.classId,
                                      subject: resSubject,
                                      obtainedMarks: val,
                                      totalMarks: tot,
                                      locked: false,
                                    },
                                  ],
                                };
                              });
                            }}
                            className="themed-input w-20 px-2 py-1 text-xs font-mono-num disabled:bg-[#F3F3F0]"
                          />
                        </td>
                        <td className="py-2 px-4 font-bold">{g.grade}</td>
                        <td className="py-2 px-4 font-mono-num">{g.gpa.toFixed(1)}</td>
                        <td className="py-2 px-4 font-mono-num">#{pos}</td>
                        <td className="py-2 px-4">
                          <StatusLabel tone={mark?.locked ? 'info' : 'warning'} text={mark?.locked ? 'Locked' : 'Open'} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          /* A4 Report Card — plain white paper, dark text, thin borders */
          <div
            className="bg-white rounded-xl border p-6 sm:p-8 max-w-3xl mx-auto space-y-6"
            style={{ borderColor: '#D9D9D3', color: '#1E2229' }}
          >
            <div className="flex items-center justify-between border-b pb-4" style={{ borderColor: '#1E2229' }}>
              <div className="flex items-center gap-3.5">
                <img src={db.settings.logoUrl} alt={db.settings.schoolName} className="w-14 h-14 object-contain" referrerPolicy="no-referrer" />
                <div>
                  <h2 className="text-xl font-bold text-[#1E2229]">{db.settings.schoolName}</h2>
                  <p className="text-xs text-[#6B7078]">{db.settings.address} · {db.settings.tagline}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 no-print">
                <button
                  type="button"
                  disabled={!cardStudent}
                  onClick={() => {
                    if (!cardStudent) return;
                    const clsLabel = formatClassSection(
                      db.classes.find((c) => c.id === cardStudent.classId)?.name,
                      cardStudent.section
                    );
                    void exportReportCardPDF({
                      school: db.settings,
                      student: cardStudent,
                      classLabel: clsLabel,
                      examTitle: selectedExam?.title || 'Term Examination',
                      marks: cardMarks.map((m) => ({
                        subject: m.subject,
                        totalMarks: m.totalMarks,
                        obtainedMarks: m.obtainedMarks,
                        remarks: m.remarks,
                      })),
                      attendancePct: cardAttPct,
                      positionRank,
                      published: selectedExam?.status === 'Published',
                    });
                  }}
                  className="btn-primary px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-40"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download PDF
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="btn-secondary px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print A4 Report Card
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-white p-4 rounded-xl border" style={{ borderColor: '#E6E6E1' }}>
              <div><span className="text-[#6B7078] block">Student Name</span><strong>{cardStudent?.fullName}</strong></div>
              <div><span className="text-[#6B7078] block">Father Name</span><strong>{cardStudent?.fatherName}</strong></div>
              <div><span className="text-[#6B7078] block">Class / Roll</span><strong>{formatClassSection(db.classes.find((c) => c.id === cardStudent?.classId)?.name, cardStudent?.section)} / {cardStudent?.rollNo}</strong></div>
              <div><span className="text-[#6B7078] block">Term Attendance</span><strong className="font-mono-num">{cardAttPct.toFixed(1)}%</strong></div>
            </div>

            <table className="w-full text-sm border" style={{ borderColor: '#D9D9D3' }}>
              <thead>
                <tr className="border-b text-left text-xs font-semibold bg-white text-[#1E2229]" style={{ borderColor: '#D9D9D3' }}>
                  <th className="py-2.5 px-3">Subject</th>
                  <th className="py-2.5 px-3 text-right">Total</th>
                  <th className="py-2.5 px-3 text-right">Obtained</th>
                  <th className="py-2.5 px-3 text-center">Grade</th>
                  <th className="py-2.5 px-3">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: '#E6E6E1' }}>
                {cardMarks.map((m) => {
                  const g = computeGradeAndGPA((m.obtainedMarks / m.totalMarks) * 100);
                  return (
                    <tr key={m.id}>
                      <td className="py-2.5 px-3 font-semibold">{m.subject}</td>
                      <td className="py-2.5 px-3 text-right font-mono-num">{m.totalMarks}</td>
                      <td className="py-2.5 px-3 text-right font-mono-num font-bold">{m.obtainedMarks}</td>
                      <td className="py-2.5 px-3 text-center font-bold">{g.grade}</td>
                      <td className="py-2.5 px-3 text-xs text-[#6B7078]">{m.remarks || 'Good effort'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <div className="flex flex-wrap items-center justify-between text-xs pt-4">
              <div>
                <p><strong>Class Position:</strong> #{positionRank}</p>
                <p className="text-[#6B7078] mt-1">
                  Portal Visibility: {selectedExam?.status === 'Published' ? 'Published to Parents' : 'Internal Draft Only'}
                </p>
              </div>
              <div className="flex gap-8 pt-4">
                <div className="text-center border-t border-[#1E2229] pt-1 px-4">Class Teacher</div>
                <div className="text-center border-t border-[#1E2229] pt-1 px-4">
                  {db.settings.principalSignatureText} (Principal)
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== PAPER MANAGEMENT ====================
  return <PaperManagementAdmin />;
};
