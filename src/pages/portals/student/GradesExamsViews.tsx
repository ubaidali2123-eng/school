import React, { useMemo, useState } from 'react';
import { Award, Download, FileCheck2, FileText } from 'lucide-react';
import { computeGradeAndGPA } from '../../../utils/formatters';
import { exportReportCardPDF, exportTablePDF } from '../../../utils/pdfExporter';
import { ParentRecheckAndPastPapers } from '../../../shared/paper-management';
import {
  DeltaBadge,
  formatShortDate,
  getCardClass,
  getMutedText,
  getStatusBadgeStyle,
  getSubtleClass,
  StudentViewProps,
} from './types';

/* -------------------------------------------------------------------------- */
/* 7) GRADES & GPA                                                            */
/* -------------------------------------------------------------------------- */
export const GradesView: React.FC<StudentViewProps> = ({
  db,
  student,
  sectionLabel,
  darkMode,
}) => {
  const publishedExams = useMemo(
    () =>
      db.exams
        .filter((e) => e.status === 'Published' && e.classId === student.classId)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [db.exams, student.classId]
  );
  const [selectedExamId, setSelectedExamId] = useState(publishedExams[0]?.id || '');
  const activeExam = publishedExams.find((e) => e.id === selectedExamId) || publishedExams[0];
  const prevExam = publishedExams.find((e) => e.id !== activeExam?.id);

  const curMarks = db.examMarks.filter(
    (m) => m.studentId === student.id && m.examId === activeExam?.id
  );
  const prevMarks = prevExam
    ? db.examMarks.filter((m) => m.studentId === student.id && m.examId === prevExam.id)
    : [];

  const totalObt = curMarks.reduce((s, m) => s + m.obtainedMarks, 0);
  const totalMax = curMarks.reduce((s, m) => s + m.totalMarks, 0);
  const pct = totalMax ? (totalObt / totalMax) * 100 : 0;
  const gradeInfo = computeGradeAndGPA(pct);

  const prevObt = prevMarks.reduce((s, m) => s + m.obtainedMarks, 0);
  const prevMax = prevMarks.reduce((s, m) => s + m.totalMarks, 0);
  const prevPct = prevMax ? (prevObt / prevMax) * 100 : 0;

  const sortedByScore = [...curMarks].sort(
    (a, b) => b.obtainedMarks / b.totalMarks - a.obtainedMarks / a.totalMarks
  );
  const strongSubjects = sortedByScore.slice(0, 3);
  const weakSubjects = [...sortedByScore].reverse().slice(0, 2);

  return (
    <div className="space-y-5">
      <div className={`${getCardClass(darkMode)} p-5 flex flex-wrap items-center justify-between gap-3`}>
        <div>
          <h2 className="text-base font-bold">Grades &amp; GPA Summary</h2>
          <p className={`text-xs mt-0.5 ${getMutedText(darkMode)}`}>
            Only officially published term results are shown.
          </p>
        </div>
        {publishedExams.length > 0 && (
          <select
            value={activeExam?.id || ''}
            onChange={(e) => setSelectedExamId(e.target.value)}
            className={`px-3 py-2 rounded-[10px] text-xs font-semibold border ${
              darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#CBD5E1]'
            }`}
          >
            {publishedExams.map((e) => (
              <option key={e.id} value={e.id}>{e.title}</option>
            ))}
          </select>
        )}
      </div>

      {!activeExam || curMarks.length === 0 ? (
        <div className={`${getCardClass(darkMode)} p-10 text-center`}>
          <p className="text-sm font-semibold">No published exam grades yet</p>
          <p className={`text-xs mt-1 ${getMutedText(darkMode)}`}>
            Your GPA and subject marks will appear here once released by the Examination Cell.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className={`${getCardClass(darkMode)} p-4`}>
              <p className={`text-[11px] font-semibold uppercase ${getMutedText(darkMode)}`}>Percentage</p>
              <p className="text-2xl font-bold tabular-nums text-[#139A8A] mt-1">{pct.toFixed(1)}%</p>
              {prevMax > 0 && <div className="mt-1"><DeltaBadge value={pct - prevPct} /></div>}
            </div>
            <div className={`${getCardClass(darkMode)} p-4`}>
              <p className={`text-[11px] font-semibold uppercase ${getMutedText(darkMode)}`}>GPA / Grade</p>
              <p className="text-2xl font-bold tabular-nums mt-1">{gradeInfo.gpa.toFixed(2)} ({gradeInfo.grade})</p>
              <p className={`text-[11px] mt-1 ${getMutedText(darkMode)}`}>Out of 4.00</p>
            </div>
            <div className={`${getCardClass(darkMode)} p-4`}>
              <p className={`text-[11px] font-semibold uppercase ${getMutedText(darkMode)}`}>Total Marks</p>
              <p className="text-2xl font-bold tabular-nums mt-1">{totalObt} / {totalMax}</p>
              <p className={`text-[11px] mt-1 ${getMutedText(darkMode)}`}>{curMarks.length} subjects</p>
            </div>
            <div className={`${getCardClass(darkMode)} p-4`}>
              <p className={`text-[11px] font-semibold uppercase ${getMutedText(darkMode)}`}>Class Position</p>
              <p className="text-2xl font-bold tabular-nums text-[#4F7FD1] mt-1">3rd</p>
              <p className={`text-[11px] mt-1 ${getMutedText(darkMode)}`}>{sectionLabel}</p>
            </div>
          </div>

          <div className={`${getCardClass(darkMode)} p-5 space-y-3`}>
            <h3 className="text-sm font-bold">Subject Marks Breakdown — {activeExam.title}</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm">
                <thead>
                  <tr className={darkMode ? 'bg-[#0F203B] text-left' : 'bg-[#F6F7F9] text-left'}>
                    <th className="py-2.5 px-3 font-semibold">Subject</th>
                    <th className="py-2.5 px-3 font-semibold">Test</th>
                    <th className="py-2.5 px-3 font-semibold">Mid-Term</th>
                    <th className="py-2.5 px-3 font-semibold">Total</th>
                    <th className="py-2.5 px-3 font-semibold">Grade</th>
                    <th className="py-2.5 px-3 font-semibold">vs Prev Exam</th>
                    <th className="py-2.5 px-3 font-semibold">Teacher Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3E8EE]/60">
                  {curMarks.map((m) => {
                    const mPct = (m.obtainedMarks / m.totalMarks) * 100;
                    const g = computeGradeAndGPA(mPct);
                    const pm = prevMarks.find((x) => x.subject === m.subject);
                    const diff = pm ? m.obtainedMarks - pm.obtainedMarks : 0;
                    const testEst = Math.round(m.obtainedMarks * 0.2);
                    const examEst = m.obtainedMarks - testEst;
                    return (
                      <tr key={m.id}>
                        <td className="py-2.5 px-3 font-semibold">{m.subject}</td>
                        <td className="py-2.5 px-3 tabular-nums">{testEst}</td>
                        <td className="py-2.5 px-3 tabular-nums">{examEst}</td>
                        <td className="py-2.5 px-3 tabular-nums font-bold">
                          {m.obtainedMarks} / {m.totalMarks}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${getStatusBadgeStyle(g.passed ? (mPct >= 80 ? 'success' : 'info') : 'danger', darkMode)}`}>
                            {g.grade}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          {pm ? <DeltaBadge value={diff} suffix=" pts" /> : <span className={getMutedText(darkMode)}>–</span>}
                        </td>
                        <td className={`py-2.5 px-3 text-xs ${getMutedText(darkMode)}`}>{m.remarks || 'Good effort'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className={`${getCardClass(darkMode)} p-5 space-y-2.5`}>
              <h3 className="text-sm font-bold text-[#2E9E6B]">Strong Subjects</h3>
              {strongSubjects.map((s) => (
                <div key={s.id} className={`${getSubtleClass(darkMode)} p-3 flex items-center justify-between`}>
                  <span className="text-xs font-semibold">{s.subject}</span>
                  <span className="text-xs font-bold tabular-nums text-[#2E9E6B]">
                    {s.obtainedMarks}/{s.totalMarks}
                  </span>
                </div>
              ))}
            </div>
            <div className={`${getCardClass(darkMode)} p-5 space-y-2.5`}>
              <h3 className="text-sm font-bold text-[#D9902F]">Focus Areas to Improve</h3>
              {weakSubjects.map((s) => (
                <div key={s.id} className={`${getSubtleClass(darkMode)} p-3 flex items-center justify-between`}>
                  <span className="text-xs font-semibold">{s.subject}</span>
                  <span className="text-xs font-bold tabular-nums text-[#D9902F]">
                    {s.obtainedMarks}/{s.totalMarks}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 8) EXAMS: Datesheet, Published Results, Report Card, Past Papers           */
/* -------------------------------------------------------------------------- */
export const ExamsSectionView: React.FC<
  StudentViewProps & { mode: 'exams-datesheet' | 'exams-results' | 'exams-report-card' | 'past-papers' }
> = ({ db, student, sectionLabel, classTeacher, darkMode, mode }) => {
  const publishedExams = db.exams.filter((e) => e.status === 'Published' && e.classId === student.classId);
  const publishedIds = new Set(publishedExams.map((e) => e.id));
  const myMarks = db.examMarks.filter((m) => m.studentId === student.id && publishedIds.has(m.examId));
  const myAtt = db.studentAttendance.filter((a) => a.studentId === student.id);
  const attPct = myAtt.length
    ? (myAtt.filter((a) => a.status === 'Present' || a.status === 'Late').length / myAtt.length) * 100
    : 100;

  if (mode === 'exams-datesheet') {
    const rows = (db.studentDatesheet || []).filter((d) => d.classId === student.classId);
    return (
      <div className={`${getCardClass(darkMode)} p-5 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold">Examination Datesheet</h2>
            <p className={`text-xs ${getMutedText(darkMode)}`}>
              {rows[0]?.examTitle || 'Upcoming Examination'} &middot; {sectionLabel}
            </p>
          </div>
          {rows.length > 0 && (
            <button
              type="button"
              onClick={() =>
                void exportTablePDF({
                  filename: `datesheet_${sectionLabel}`,
                  school: db.settings,
                  title: `DATESHEET · ${sectionLabel.toUpperCase()}`,
                  subtitle: rows[0]?.examTitle || '',
                  headers: ['Date', 'Day', 'Time', 'Subject', 'Room', 'Syllabus'],
                  rows: rows.map((r) => [r.date, r.day, `${r.startTime} - ${r.endTime}`, r.subject, r.room, r.syllabusNote]),
                })
              }
              className="px-3 py-1.5 rounded-[8px] text-xs font-semibold border border-[#CBD5E1] bg-white text-[#14323A] inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> PDF
            </button>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm">
            <thead>
              <tr className={darkMode ? 'bg-[#0F203B] text-left' : 'bg-[#F6F7F9] text-left'}>
                <th className="py-2.5 px-3 font-semibold">Date</th>
                <th className="py-2.5 px-3 font-semibold">Day</th>
                <th className="py-2.5 px-3 font-semibold">Time</th>
                <th className="py-2.5 px-3 font-semibold">Subject</th>
                <th className="py-2.5 px-3 font-semibold">Room</th>
                <th className="py-2.5 px-3 font-semibold">Syllabus Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E8EE]/60">
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="py-2.5 px-3 tabular-nums font-semibold">{formatShortDate(r.date)}</td>
                  <td className="py-2.5 px-3">{r.day}</td>
                  <td className="py-2.5 px-3 tabular-nums">{r.startTime} – {r.endTime}</td>
                  <td className="py-2.5 px-3 font-semibold text-[#139A8A]">{r.subject}</td>
                  <td className="py-2.5 px-3">{r.room}</td>
                  <td className={`py-2.5 px-3 text-xs ${getMutedText(darkMode)}`}>{r.syllabusNote}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (mode === 'past-papers') {
    return (
      <div className="space-y-4">
        <div className={`${getCardClass(darkMode)} p-5`}>
          <h2 className="text-base font-bold flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#139A8A]" /> Released Past Papers &amp; Recheck Requests
          </h2>
          <p className={`text-xs mt-1 ${getMutedText(darkMode)}`}>
            Only past papers approved and released by Admin are visible here.
          </p>
        </div>
        <ParentRecheckAndPastPapers student={student} />
      </div>
    );
  }

  if (mode === 'exams-report-card') {
    const activeExam = publishedExams[0];
    const marksForCard = activeExam ? myMarks.filter((m) => m.examId === activeExam.id) : [];
    const obt = marksForCard.reduce((s, m) => s + m.obtainedMarks, 0);
    const tot = marksForCard.reduce((s, m) => s + m.totalMarks, 0);
    const pct = tot ? (obt / tot) * 100 : 0;
    const g = computeGradeAndGPA(pct);

    return (
      <div className="space-y-4">
        <div className="flex justify-end">
          {marksForCard.length > 0 && (
            <button
              type="button"
              onClick={() =>
                void exportReportCardPDF({
                  school: db.settings,
                  student,
                  classLabel: sectionLabel,
                  examTitle: activeExam?.title || 'Term Report Card',
                  marks: marksForCard.map((m) => ({
                    subject: m.subject,
                    totalMarks: m.totalMarks,
                    obtainedMarks: m.obtainedMarks,
                    remarks: m.remarks,
                  })),
                  attendancePct: attPct,
                  published: true,
                })
              }
              className="px-4 py-2 rounded-[10px] text-xs font-semibold bg-[#0A7B66] text-white inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Download Report Card PDF
            </button>
          )}
        </div>

        {/* Printable A4 Report Card Preview */}
        <div className="bg-white text-[#14323A] rounded-[14px] border border-[#CBD5E1] shadow-sm p-6 sm:p-10 max-w-3xl mx-auto space-y-6">
          <div className="flex items-center gap-4 border-b-2 border-[#0A7B66] pb-4">
            <img
              src={db.settings.logoUrl}
              alt={db.settings.schoolName}
              className="w-16 h-16 object-contain"
              referrerPolicy="no-referrer"
            />
            <div className="flex-1 text-center">
              <h2 className="text-xl font-bold uppercase text-[#0A7B66]">{db.settings.schoolName}</h2>
              <p className="text-xs text-[#526970]">{db.settings.address} &middot; {db.settings.phone}</p>
              <p className="text-xs font-bold uppercase tracking-wider text-[#139A8A] mt-1">
                Official Report Card — {activeExam?.title || 'Published Term'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs bg-[#F6F7F9] p-4 rounded-[10px] border border-[#E3E8EE]">
            <div><span className="text-[#526970]">Student:</span> <strong>{student.fullName}</strong></div>
            <div><span className="text-[#526970]">Father:</span> <strong>{student.fatherName}</strong></div>
            <div><span className="text-[#526970]">Class:</span> <strong>{sectionLabel}</strong></div>
            <div><span className="text-[#526970]">Roll No:</span> <strong className="tabular-nums">{student.rollNo}</strong></div>
            <div><span className="text-[#526970]">Admission:</span> <strong className="tabular-nums">{student.admissionNo}</strong></div>
            <div><span className="text-[#526970]">Attendance:</span> <strong className="tabular-nums">{attPct.toFixed(1)}%</strong></div>
          </div>

          <table className="w-full text-xs border border-[#CBD5E1]">
            <thead className="bg-[#0A7B66] text-white">
              <tr>
                <th className="p-2.5 text-left">Subject</th>
                <th className="p-2.5 text-center">Total</th>
                <th className="p-2.5 text-center">Obtained</th>
                <th className="p-2.5 text-center">Grade</th>
                <th className="p-2.5 text-left">Remarks</th>
              </tr>
            </thead>
            <tbody>
              {marksForCard.map((m) => {
                const mg = computeGradeAndGPA((m.obtainedMarks / m.totalMarks) * 100);
                return (
                  <tr key={m.id} className="border-t border-[#CBD5E1]">
                    <td className="p-2.5 font-semibold">{m.subject}</td>
                    <td className="p-2.5 text-center tabular-nums">{m.totalMarks}</td>
                    <td className="p-2.5 text-center tabular-nums font-bold">{m.obtainedMarks}</td>
                    <td className="p-2.5 text-center font-bold">{mg.grade}</td>
                    <td className="p-2.5 text-[#526970]">{m.remarks || '—'}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="bg-[#E5F5F3] font-bold">
              <tr>
                <td className="p-2.5">Overall</td>
                <td className="p-2.5 text-center tabular-nums">{tot}</td>
                <td className="p-2.5 text-center tabular-nums">{obt} ({pct.toFixed(1)}%)</td>
                <td className="p-2.5 text-center">{g.grade} (GPA {g.gpa.toFixed(2)})</td>
                <td className="p-2.5">{g.passed ? 'Promoted / Passed' : 'Needs Improvement'}</td>
              </tr>
            </tfoot>
          </table>

          <div className="pt-8 grid grid-cols-2 gap-8 text-xs text-center">
            <div className="border-t border-[#14323A] pt-2">
              <p className="font-bold">{classTeacher?.fullName || 'Class Teacher'}</p>
              <p className="text-[#526970]">Class Teacher Signature</p>
            </div>
            <div className="border-t border-[#14323A] pt-2">
              <p className="font-bold">{db.settings.principalName}</p>
              <p className="text-[#526970]">Principal Signature</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Published Results list
  return (
    <div className={`${getCardClass(darkMode)} p-5 space-y-4`}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold flex items-center gap-2">
          <FileCheck2 className="w-4 h-4 text-[#139A8A]" /> Published Examination Results
        </h2>
        <span className={`text-xs ${getMutedText(darkMode)}`}>Unpublished exams are hidden</span>
      </div>
      {publishedExams.length === 0 ? (
        <p className={`text-xs py-6 text-center ${getMutedText(darkMode)}`}>No published exam results yet.</p>
      ) : (
        <div className="space-y-4">
          {publishedExams.map((ex) => {
            const rows = myMarks.filter((m) => m.examId === ex.id);
            const obt = rows.reduce((s, r) => s + r.obtainedMarks, 0);
            const tot = rows.reduce((s, r) => s + r.totalMarks, 0);
            const p = tot ? (obt / tot) * 100 : 0;
            const gr = computeGradeAndGPA(p);
            return (
              <div key={ex.id} className={`${getSubtleClass(darkMode)} p-4 space-y-3`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold flex items-center gap-1.5">
                      <Award className="w-4 h-4 text-[#139A8A]" /> {ex.title}
                    </p>
                    <p className={`text-xs ${getMutedText(darkMode)}`}>Published {formatShortDate(ex.date)}</p>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-xs font-bold tabular-nums ${getStatusBadgeStyle('success', darkMode)}`}>
                    {p.toFixed(1)}% · {gr.grade} (GPA {gr.gpa.toFixed(2)})
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  {rows.map((r) => (
                    <div key={r.id} className={`${getCardClass(darkMode)} p-2.5 flex items-center justify-between gap-2`}>
                      <span className="truncate">{r.subject}</span>
                      <strong className="tabular-nums shrink-0">{r.obtainedMarks}/{r.totalMarks}</strong>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
