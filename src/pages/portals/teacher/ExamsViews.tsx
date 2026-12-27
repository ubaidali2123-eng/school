import React, { useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Lock,
  Save,
  Send,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { TeacherPaperView } from '../../../shared/paper-management';
import { computeGradeAndGPA, todayISO } from '../../../utils/formatters';
import { exportQuestionPaperPDF, exportReportCardPDF } from '../../../utils/pdfExporter';
import {
  formatShortDate,
  getCardClass,
  getMutedText,
  getStatusBadgeStyle,
  TeacherViewProps,
} from './types';
import { PaperGeneratorPage } from './paper-generator/PaperGeneratorPage';

export const MarksEntryView: React.FC<TeacherViewProps> = ({
  db,
  setDb,
  teacher,
  assignedSections,
  darkMode,
  logActivity,
  notify,
}) => {
  const card = getCardClass(darkMode);
  const muted = getMutedText(darkMode);
  const [sectionKey, setSectionKey] = useState(assignedSections[0]?.key || '');
  const [examId, setExamId] = useState(db.exams[0]?.id || '');
  const [subject, setSubject] = useState(assignedSections[0]?.subjects[0] || '');
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const activeSection = assignedSections.find((s) => s.key === sectionKey) || assignedSections[0];
  const activeExam = db.exams.find((e) => e.id === examId) || db.exams[0];
  const totalMarks = activeExam?.totalMarks || 100;
  const activeSubject = subject || activeSection?.subjects[0] || 'Mathematics';

  const existingByStudent = new Map<string, (typeof db.examMarks)[number]>();
  db.examMarks
    .filter((m) => m.examId === activeExam?.id && m.subject === activeSubject)
    .forEach((m) => existingByStudent.set(m.studentId, m));

  const students = activeSection?.students || [];
  const isLocked = students.some((s) => existingByStudent.get(s.id)?.locked);
  const enteredCount = students.filter((s) => {
    const d = drafts[s.id];
    if (d !== undefined && d !== '') return true;
    return existingByStudent.has(s.id);
  }).length;

  const persistMarks = (lock: boolean) => {
    if (!activeExam || !activeSection) return;
    for (const s of students) {
      const raw = drafts[s.id] ?? (existingByStudent.get(s.id)?.obtainedMarks?.toString() ?? '');
      if (raw === '') continue;
      const n = Number(raw);
      if (Number.isNaN(n) || n < 0 || n > totalMarks) {
        notify(`Invalid marks for ${s.fullName}: enter 0–${totalMarks}.`, 'warning');
        return;
      }
    }
    setDb((prev) => {
      const next = [...prev.examMarks];
      students.forEach((s) => {
        const raw = drafts[s.id] ?? (existingByStudent.get(s.id)?.obtainedMarks?.toString() ?? '');
        if (raw === '') return;
        const val = Number(raw);
        const idx = next.findIndex(
          (m) => m.examId === activeExam.id && m.studentId === s.id && m.subject === activeSubject
        );
        if (idx >= 0) {
          if (!next[idx].locked) {
            next[idx] = { ...next[idx], obtainedMarks: val, totalMarks, locked: lock };
          }
        } else {
          next.push({
            id: `mk-${activeExam.id}-${s.id}-${activeSubject}`,
            examId: activeExam.id,
            studentId: s.id,
            classId: activeSection.classId,
            subject: activeSubject,
            obtainedMarks: val,
            totalMarks,
            locked: lock,
          });
        }
      });
      return { ...prev, examMarks: next };
    });
    logActivity(lock ? 'Marks Submitted & Locked' : 'Marks Draft Saved', `${teacher.fullName} updated ${activeSubject} (${activeExam.title}) for ${activeSection.label}.`);
    notify(lock ? 'Marks submitted and locked. Admin can unlock if revisions are needed.' : 'Draft marks saved.', 'success');
  };

  return (
    <div className="space-y-5">
      <div className={`${card} p-4 sm:p-5 flex flex-col lg:flex-row lg:items-end justify-between gap-3`}>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
          <select value={sectionKey} onChange={(e) => setSectionKey(e.target.value)} className={`px-3 py-2 text-xs rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`}>
            {assignedSections.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
          <select value={examId} onChange={(e) => setExamId(e.target.value)} className={`px-3 py-2 text-xs rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`}>
            {db.exams.map((ex) => <option key={ex.id} value={ex.id}>{ex.title} ({ex.totalMarks})</option>)}
          </select>
          <input
            type="text"
            value={activeSubject}
            onChange={(e) => setSubject(e.target.value)}
            className={`px-3 py-2 text-xs rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className={`text-xs font-semibold tabular-nums ${muted}`}>
            Entered {enteredCount} of {students.length}
          </span>
          <button type="button" disabled={isLocked} onClick={() => persistMarks(false)} className="px-3.5 py-2 rounded-lg border border-[#4A55B5]/40 text-[#4A55B5] text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-50 cursor-pointer">
            <Save className="w-3.5 h-3.5" /> Save draft
          </button>
          <button type="button" disabled={isLocked} onClick={() => persistMarks(true)} className="px-4 py-2 rounded-lg bg-[#4A55B5] text-white text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-50 cursor-pointer">
            <Lock className="w-3.5 h-3.5" /> Submit
          </button>
        </div>
      </div>

      {isLocked && (
        <div className={`rounded-xl px-4 py-2.5 text-xs flex items-center gap-2 ${getStatusBadgeStyle('info', darkMode)}`}>
          <Lock className="w-4 h-4 shrink-0" />
          <span>Marks are submitted and locked. Request Admin to unlock if an adjustment is required.</span>
        </div>
      )}

      <div className={`${card} overflow-x-auto`}>
        <table className="w-full text-xs">
          <thead className={darkMode ? 'bg-[#0F203B] text-[#94A3B8]' : 'bg-[#F6F7F9] text-[#555E7B]'}>
            <tr>
              <th className="text-left px-4 py-3 font-semibold">Roll #</th>
              <th className="text-left px-4 py-3 font-semibold">Student</th>
              <th className="text-left px-4 py-3 font-semibold">Obtained / {totalMarks}</th>
              <th className="text-left px-4 py-3 font-semibold">%</th>
              <th className="text-left px-4 py-3 font-semibold">Auto Grade</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E3E8EE]/50">
            {students.map((s) => {
              const existing = existingByStudent.get(s.id);
              const valStr = drafts[s.id] ?? (existing ? String(existing.obtainedMarks) : '');
              const val = valStr === '' ? null : Number(valStr);
              const pct = val !== null && !Number.isNaN(val) ? (val / totalMarks) * 100 : null;
              const gradeInfo = pct !== null ? computeGradeAndGPA(pct) : null;
              return (
                <tr key={s.id}>
                  <td className="px-4 py-2.5 font-semibold tabular-nums">{s.rollNo}</td>
                  <td className="px-4 py-2.5 font-semibold">{s.fullName}</td>
                  <td className="px-4 py-2.5">
                    <input
                      type="number"
                      min={0}
                      max={totalMarks}
                      disabled={isLocked}
                      value={valStr}
                      onChange={(e) => setDrafts((p) => ({ ...p, [s.id]: e.target.value }))}
                      placeholder={`0–${totalMarks}`}
                      className={`w-24 px-2.5 py-1.5 text-xs rounded-lg border tabular-nums ${
                        darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'
                      }`}
                    />
                  </td>
                  <td className="px-4 py-2.5 tabular-nums font-medium">{pct === null ? '—' : `${pct.toFixed(1)}%`}</td>
                  <td className="px-4 py-2.5">
                    {gradeInfo ? (
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getStatusBadgeStyle(pct! >= 60 ? 'success' : pct! >= 40 ? 'warning' : 'danger', darkMode)}`}>
                        {gradeInfo.grade}
                      </span>
                    ) : (
                      <span className={muted}>—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const ExamScheduleView: React.FC<TeacherViewProps> = ({ db, teacher, darkMode }) => {
  const card = getCardClass(darkMode);
  const muted = getMutedText(darkMode);
  const duties = (db.examSeatingPlans || []).filter((sp) => sp.invigilatorTeacherId === teacher.id);

  return (
    <div className="space-y-5">
      <div className={`${card} p-5`}>
        <div className="flex items-center gap-2 mb-4">
          <Calendar className="w-4 h-4 text-[#4A55B5]" />
          <h3 className="text-sm font-bold">Exam Datesheet</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className={darkMode ? 'bg-[#0F203B] text-[#94A3B8]' : 'bg-[#F6F7F9] text-[#555E7B]'}>
              <tr>
                <th className="text-left px-3 py-2.5 font-semibold">Exam</th>
                <th className="text-left px-3 py-2.5 font-semibold">Class</th>
                <th className="text-left px-3 py-2.5 font-semibold">Date</th>
                <th className="text-left px-3 py-2.5 font-semibold">Marks</th>
                <th className="text-left px-3 py-2.5 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E8EE]/50">
              {db.exams.map((ex) => {
                const clsName = db.classes.find((c) => c.id === ex.classId)?.name || 'All';
                return (
                  <tr key={ex.id}>
                    <td className="px-3 py-2.5 font-semibold">{ex.title}</td>
                    <td className="px-3 py-2.5">{clsName}</td>
                    <td className="px-3 py-2.5 tabular-nums">{formatShortDate(ex.date)}</td>
                    <td className="px-3 py-2.5 tabular-nums">{ex.totalMarks}</td>
                    <td className="px-3 py-2.5">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getStatusBadgeStyle(ex.status === 'Published' ? 'success' : 'indigo', darkMode)}`}>
                        {ex.status}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className={`${card} p-5`}>
        <h3 className="text-sm font-bold mb-3">Invigilation Duty &amp; Room Assignment</h3>
        {duties.length === 0 ? (
          <p className={`text-xs ${muted}`}>No invigilation rooms assigned for upcoming exams yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {duties.map((d) => (
              <div key={d.id} className={`rounded-xl border p-3.5 ${darkMode ? 'border-[#243B5E] bg-[#0F203B]' : 'border-[#E3E8EE] bg-[#F6F7F9]'}`}>
                <p className="text-xs font-bold">{d.subject} &middot; {d.roomName}</p>
                <p className={`text-[11px] ${muted} tabular-nums mt-0.5`}>
                  {d.examDate} &middot; {d.startTime}–{d.endTime} &middot; Roll {d.rollRange}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const ReportCardsView: React.FC<TeacherViewProps> = ({
  db,
  setDb,
  teacher,
  homeroomSection,
  darkMode,
  logActivity,
  notify,
}) => {
  const card = getCardClass(darkMode);
  const muted = getMutedText(darkMode);
  const [selectedExamId, setSelectedExamId] = useState(db.exams[0]?.id || '');
  const [selectedStuId, setSelectedStuId] = useState(homeroomSection?.students[0]?.id || '');
  const [remarks, setRemarks] = useState('Consistent effort and positive classroom conduct.');
  const [behaviorGrade, setBehaviorGrade] = useState<'A+' | 'A' | 'B+' | 'B' | 'C'>('A');

  if (!homeroomSection) {
    return (
      <div className={`${card} p-10 text-center space-y-2`}>
        <ShieldAlert className="w-8 h-8 text-[#D9902F] mx-auto" />
        <h3 className="text-base font-bold">Class teacher access only</h3>
        <p className={`text-sm ${muted}`}>Report card preparation is available strictly to a class&apos;s designated homeroom teacher.</p>
      </div>
    );
  }

  const stu = homeroomSection.students.find((s) => s.id === selectedStuId) || homeroomSection.students[0];
  const exam = db.exams.find((e) => e.id === selectedExamId) || db.exams[0];
  const marks = stu && exam
    ? db.examMarks.filter((m) => m.studentId === stu.id && m.examId === exam.id)
    : [];
  const att = stu ? db.studentAttendance.filter((a) => a.studentId === stu.id) : [];
  const attPct = att.length > 0 ? Math.round((att.filter((a) => a.status === 'Present' || a.status === 'Late').length / att.length) * 100) : 92;

  const handleSendAdmin = () => {
    if (!stu || !exam) return;
    const id = `rc-${exam.id}-${stu.id}`;
    setDb((prev) => ({
      ...prev,
      teacherReportCardDrafts: [
        {
          id,
          examId: exam.id,
          studentId: stu.id,
          classId: homeroomSection.classId,
          teacherId: teacher.id,
          remarks,
          behaviorGrade,
          status: 'Submitted to Admin',
          updatedAt: todayISO(),
        },
        ...(prev.teacherReportCardDrafts || []).filter((x) => x.id !== id),
      ],
    }));
    logActivity('Report Card Submitted', `${teacher.fullName} submitted report card draft for ${stu.fullName} to Admin.`);
    notify('Report card sent to Admin for approval & publishing.', 'success');
  };

  const handlePdf = async () => {
    if (!stu || !exam) return;
    await exportReportCardPDF({
      school: db.settings,
      student: stu,
      classLabel: homeroomSection.label,
      examTitle: exam.title,
      marks: marks.length > 0 ? marks.map((m) => ({ subject: m.subject, totalMarks: m.totalMarks, obtainedMarks: m.obtainedMarks, remarks })) : [{ subject: 'Mathematics', totalMarks: exam.totalMarks, obtainedMarks: Math.round(exam.totalMarks * 0.84), remarks }],
      attendancePct: attPct,
      published: exam.status === 'Published',
    });
    notify('Report card PDF downloaded.', 'success');
  };

  return (
    <div className="space-y-5">
      <div className={`${card} p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3`}>
        <div className="flex flex-wrap gap-2">
          <select value={selectedExamId} onChange={(e) => setSelectedExamId(e.target.value)} className={`px-3 py-2 text-xs rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`}>
            {db.exams.map((ex) => <option key={ex.id} value={ex.id}>{ex.title}</option>)}
          </select>
          <select value={stu?.id || ''} onChange={(e) => setSelectedStuId(e.target.value)} className={`px-3 py-2 text-xs rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`}>
            {homeroomSection.students.map((s) => <option key={s.id} value={s.id}>{s.rollNo} — {s.fullName}</option>)}
          </select>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={handlePdf} className="px-3.5 py-2 rounded-lg border border-[#4A55B5]/40 text-[#4A55B5] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer">
            <Download className="w-3.5 h-3.5" /> Download PDF
          </button>
          <button type="button" onClick={handleSendAdmin} className="px-4 py-2 rounded-lg bg-[#4A55B5] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer">
            <Send className="w-3.5 h-3.5" /> Send to Admin
          </button>
        </div>
      </div>

      {stu && exam && (
        <div className={`${card} p-6 space-y-4`}>
          <div className="border-b border-[#E3E8EE] pb-4 flex items-center justify-between">
            <div>
              <h3 className="text-lg font-bold">{db.settings.schoolName}</h3>
              <p className={`text-xs ${muted}`}>A4 Progress Report Card &middot; {exam.title}</p>
            </div>
            <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${getStatusBadgeStyle('indigo', darkMode)}`}>
              {homeroomSection.label}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div><p className={muted}>Student</p><p className="font-bold">{stu.fullName}</p></div>
            <div><p className={muted}>Roll #</p><p className="font-bold tabular-nums">{stu.rollNo}</p></div>
            <div><p className={muted}>Attendance</p><p className="font-bold tabular-nums">{attPct}%</p></div>
            <div>
              <p className={muted}>Behavior Grade</p>
              <select value={behaviorGrade} onChange={(e) => setBehaviorGrade(e.target.value as 'A+' | 'A' | 'B+' | 'B' | 'C')} className={`mt-0.5 px-2 py-1 text-xs rounded border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`}>
                {['A+', 'A', 'B+', 'B', 'C'].map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className={`block text-xs font-semibold mb-1 ${muted}`}>Class Teacher Remarks</label>
            <textarea rows={2} value={remarks} onChange={(e) => setRemarks(e.target.value)} className={`w-full px-3 py-2 text-xs rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`} />
          </div>
        </div>
      )}
    </div>
  );
};

export const PaperGeneratorView: React.FC<TeacherViewProps> = (props) => (
  <PaperGeneratorPage {...props} />
);

export const PaperManagementWrapperView: React.FC<TeacherViewProps> = ({ teacher }) => (
  <div className="space-y-4">
    <TeacherPaperView teacher={teacher} />
  </div>
);
