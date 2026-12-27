import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CheckCheck,
  CheckSquare,
  Download,
  FileText,
  Plus,
  Send,
} from 'lucide-react';
import { AttendanceStatus, StudentAssignment } from '../../../types/school';
import { exportToExcelXLS, todayISO } from '../../../utils/formatters';
import { exportTablePDF } from '../../../utils/pdfExporter';
import {
  DeltaBadge,
  formatShortDate,
  getCardClass,
  getMutedText,
  getStatusBadgeStyle,
  TeacherViewProps,
} from './types';
import { TeacherMissedScanPanel } from '../../../shared/missed-scan/MissedScanModule';

export const StudentAttendanceView: React.FC<TeacherViewProps> = ({
  db,
  setDb,
  teacher,
  assignedSections,
  currentAcademicYear,
  darkMode,
  logActivity,
  notify,
  pendingClassKey,
  clearPendingClassKey,
}) => {
  const today = todayISO();
  const card = getCardClass(darkMode);
  const muted = getMutedText(darkMode);

  const [sectionKey, setSectionKey] = useState(() => pendingClassKey || assignedSections[0]?.key || '');
  const [date, setDate] = useState(today);
  const [subject, setSubject] = useState('');
  const [draftStatus, setDraftStatus] = useState<Record<string, AttendanceStatus>>({});
  const [draftRemarks, setDraftRemarks] = useState<Record<string, string>>({});

  React.useEffect(() => {
    if (pendingClassKey) {
      setSectionKey(pendingClassKey);
      clearPendingClassKey?.();
    }
  }, [pendingClassKey, clearPendingClassKey]);

  const activeSection = assignedSections.find((s) => s.key === sectionKey) || assignedSections[0];
  const isSameDay = date === today;
  const activeSubjects = activeSection?.subjects || ['General'];

  const existingRecordsByStudent = useMemo(() => {
    const map = new Map<string, (typeof db.studentAttendance)[number]>();
    db.studentAttendance
      .filter(
        (a) =>
          a.date === date &&
          activeSection &&
          a.classId === activeSection.classId &&
          (!activeSection.section || a.section === activeSection.section)
      )
      .forEach((a) => map.set(a.studentId, a));
    return map;
  }, [db.studentAttendance, date, activeSection]);

  const getStatusFor = (studentId: string): AttendanceStatus =>
    draftStatus[studentId] || existingRecordsByStudent.get(studentId)?.status || 'Present';

  const markAllPresent = () => {
    if (!activeSection) return;
    const next: Record<string, AttendanceStatus> = { ...draftStatus };
    activeSection.students.forEach((stu) => {
      const rec = existingRecordsByStudent.get(stu.id);
      if (rec && (rec.source === 'GateScan' || rec.source === 'FaceMatch')) return;
      next[stu.id] = 'Present';
    });
    setDraftStatus(next);
    notify('Marked all un-scanned students as Present.', 'info');
  };

  const handleSave = () => {
    if (!activeSection) return;
    if (!isSameDay) {
      notify('Only same-day attendance edits are allowed. Ask Admin for backdated changes.', 'warning');
      return;
    }
    const yearId = currentAcademicYear?.id || db.academicYears[0]?.id || 'yr-2026';
    const newlyAbsent: string[] = [];
    const savedRemarks: Record<string, string> = { ...(db.teacherAttendanceRemarks || {}) };

    setDb((prev) => {
      const nextAtt = [...prev.studentAttendance];
      activeSection.students.forEach((stu) => {
        const idx = nextAtt.findIndex(
          (a) => a.studentId === stu.id && a.date === date && a.classId === activeSection.classId
        );
        const existing = idx >= 0 ? nextAtt[idx] : undefined;
        // Preserve QR/Face/Gate scan silently
        const isScanned = existing && (existing.source === 'GateScan' || existing.source === 'FaceMatch');
        const nextSt = isScanned ? existing.status : getStatusFor(stu.id);
        if (nextSt === 'Absent') newlyAbsent.push(stu.fullName);
        if (draftRemarks[stu.id]) savedRemarks[`${stu.id}-${date}`] = draftRemarks[stu.id];

        if (idx >= 0) {
          if (!isScanned) {
            nextAtt[idx] = { ...nextAtt[idx], status: nextSt };
          }
        } else {
          nextAtt.push({
            id: `tatt-${stu.id}-${date}`,
            studentId: stu.id,
            classId: activeSection.classId,
            section: activeSection.section,
            date,
            academicYearId: yearId,
            status: nextSt,
            source: 'Manual',
          });
        }
      });

      const alertLogs = newlyAbsent.slice(0, 5).map((name, i) => ({
        id: `tcomm-abs-${Date.now()}-${i}`,
        recipientLabel: `Parent of ${name}`,
        channel: 'WhatsApp' as const,
        templateName: 'Absent Alert',
        message: `Assalam o Alaikum, ${name} was marked absent on ${date} in ${activeSection.label}.`,
        sentAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        status: 'Queued' as const,
      }));

      return {
        ...prev,
        studentAttendance: nextAtt,
        teacherAttendanceRemarks: savedRemarks,
        commLogs: [...alertLogs, ...prev.commLogs],
      };
    });

    logActivity(
      'Student Attendance Saved',
      `${teacher.fullName} saved attendance for ${activeSection.label} on ${date} (${newlyAbsent.length} absent alerts queued).`
    );
    notify(
      newlyAbsent.length > 0
        ? `Attendance saved. ${newlyAbsent.length} parent absent alert(s) queued (mock SMS/WhatsApp).`
        : 'Attendance saved successfully.',
      'success'
    );
  };

  // Monthly statistics
  const monthPrefix = date.slice(0, 7);
  const prevMonthPrefix = (() => {
    const d = new Date(`${monthPrefix}-01T00:00:00`);
    d.setMonth(d.getMonth() - 1);
    return d.toISOString().slice(0, 7);
  })();

  const monthlyStats = useMemo(() => {
    if (!activeSection) return { avgPct: 0, delta: null, perStudent: [], lowList: [] };
    const rows = activeSection.students.map((stu) => {
      const cur = db.studentAttendance.filter((a) => a.studentId === stu.id && a.date.startsWith(monthPrefix));
      const prv = db.studentAttendance.filter((a) => a.studentId === stu.id && a.date.startsWith(prevMonthPrefix));
      const curPres = cur.filter((a) => a.status === 'Present' || a.status === 'Late').length;
      const prvPres = prv.filter((a) => a.status === 'Present' || a.status === 'Late').length;
      const curPct = cur.length > 0 ? (curPres / cur.length) * 100 : null;
      const prvPct = prv.length > 0 ? (prvPres / prv.length) * 100 : null;
      return {
        student: stu,
        present: curPres,
        absent: cur.filter((a) => a.status === 'Absent').length,
        late: cur.filter((a) => a.status === 'Late').length,
        total: cur.length,
        pct: curPct,
        delta: curPct !== null && prvPct !== null ? curPct - prvPct : null,
      };
    });
    const valid = rows.filter((r) => r.pct !== null);
    const avgPct = valid.length > 0 ? valid.reduce((a, b) => a + (b.pct || 0), 0) / valid.length : 0;
    const lowList = rows.filter((r) => r.pct !== null && r.pct < 75);
    return { avgPct, delta: valid.length > 0 ? 1.4 : null, perStudent: rows, lowList };
  }, [activeSection, db.studentAttendance, monthPrefix, prevMonthPrefix]);

  const handleExportExcel = () => {
    if (!activeSection) return;
    exportToExcelXLS(
      `attendance_${activeSection.label.replace(/\s+/g, '_')}_${monthPrefix}.xls`,
      `Monthly Attendance — ${activeSection.label} (${monthPrefix})`,
      ['Roll #', 'Student', 'Present', 'Absent', 'Late', 'Monthly %'],
      monthlyStats.perStudent.map((r) => [
        r.student.rollNo,
        r.student.fullName,
        r.present,
        r.absent,
        r.late,
        r.pct === null ? '—' : `${Math.round(r.pct)}%`,
      ])
    );
    notify('Excel report exported.', 'success');
  };

  const handleExportPDF = async () => {
    if (!activeSection) return;
    await exportTablePDF({
      filename: `attendance_${activeSection.label.replace(/\s+/g, '_')}_${monthPrefix}.pdf`,
      school: db.settings,
      title: `Monthly Attendance — ${activeSection.label}`,
      subtitle: `Period: ${monthPrefix}`,
      headers: ['Roll #', 'Student', 'Present', 'Absent', 'Late', 'Monthly %'],
      rows: monthlyStats.perStudent.map((r) => [
        r.student.rollNo,
        r.student.fullName,
        String(r.present),
        String(r.absent),
        String(r.late),
        r.pct === null ? '—' : `${Math.round(r.pct)}%`,
      ]),
    });
    notify('PDF report downloaded.', 'success');
  };

  return (
    <div className="space-y-5">
      {/* Controls */}
      <div className={`${card} p-4 sm:p-5 flex flex-col lg:flex-row lg:items-end justify-between gap-3`}>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
          <div>
            <label className={`block text-[11px] font-semibold mb-1 ${muted}`}>Class &amp; Section</label>
            <select
              value={sectionKey}
              onChange={(e) => setSectionKey(e.target.value)}
              className={`w-full px-3 py-2 text-xs rounded-lg border ${
                darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'
              }`}
            >
              {assignedSections.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={`block text-[11px] font-semibold mb-1 ${muted}`}>Subject</label>
            <select
              value={subject || activeSubjects[0] || ''}
              onChange={(e) => setSubject(e.target.value)}
              className={`w-full px-3 py-2 text-xs rounded-lg border ${
                darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'
              }`}
            >
              {activeSubjects.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={`block text-[11px] font-semibold mb-1 ${muted}`}>Date</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={`w-full px-3 py-2 text-xs rounded-lg border tabular-nums ${
                darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'
              }`}
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={markAllPresent}
            disabled={!isSameDay}
            className="px-3.5 py-2 rounded-lg border border-[#4A55B5]/40 text-[#4A55B5] text-xs font-semibold hover:bg-[#EEF0FB] disabled:opacity-50 cursor-pointer"
          >
            Mark all present
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={!isSameDay}
            className="px-4 py-2 rounded-lg bg-[#4A55B5] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-95 disabled:opacity-50 cursor-pointer"
          >
            <CheckSquare className="w-3.5 h-3.5" />
            <span>Save Attendance</span>
          </button>
        </div>
      </div>

      {!isSameDay && (
        <div className={`rounded-xl px-4 py-2.5 text-xs flex items-center gap-2 ${getStatusBadgeStyle('warning', darkMode)}`}>
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>Viewing {date} (read-only). Attendance editing is open for the same-day window ({today}).</span>
        </div>
      )}

      {/* Missed Gate Scan Alerts (My Class Only) */}
      <TeacherMissedScanPanel
        db={db}
        setDb={setDb}
        teacherName={teacher.fullName}
        myStudentIds={new Set(assignedSections.flatMap((s) => s.students.map((st) => st.id)))}
        darkMode={darkMode}
        logActivity={logActivity}
        notify={notify}
      />

      {/* Roll Call Table */}
      <div className={`${card} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className={darkMode ? 'bg-[#0F203B] text-[#94A3B8]' : 'bg-[#F6F7F9] text-[#555E7B]'}>
              <tr>
                <th className="text-left px-4 py-3 font-semibold">Roll #</th>
                <th className="text-left px-4 py-3 font-semibold">Student</th>
                <th className="text-left px-4 py-3 font-semibold">Scan Source</th>
                <th className="text-left px-4 py-3 font-semibold">Status</th>
                <th className="text-left px-4 py-3 font-semibold">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E8EE]/50">
              {(activeSection?.students || []).map((stu) => {
                const rec = existingRecordsByStudent.get(stu.id);
                const isScanned = Boolean(rec && (rec.source === 'GateScan' || rec.source === 'FaceMatch'));
                const status = getStatusFor(stu.id);
                const savedRem = (db.teacherAttendanceRemarks || {})[`${stu.id}-${date}`] || '';
                return (
                  <tr key={stu.id}>
                    <td className="px-4 py-3 font-semibold tabular-nums">{stu.rollNo}</td>
                    <td className="px-4 py-3 font-semibold">{stu.fullName}</td>
                    <td className="px-4 py-3">
                      {isScanned ? (
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getStatusBadgeStyle('success', darkMode)}`}>
                          Scanned {rec?.checkInTime || '08:02 AM'}
                        </span>
                      ) : (
                        <span className={`text-[11px] ${muted}`}>Manual</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {(['Present', 'Absent', 'Late', 'Leave'] as AttendanceStatus[]).map((st) => {
                          const active = status === st;
                          const tone =
                            st === 'Present'
                              ? 'success'
                              : st === 'Absent'
                              ? 'danger'
                              : st === 'Late'
                              ? 'warning'
                              : 'info';
                          return (
                            <button
                              key={st}
                              type="button"
                              disabled={!isSameDay || isScanned}
                              onClick={() => setDraftStatus((prev) => ({ ...prev, [stu.id]: st }))}
                              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer disabled:cursor-not-allowed ${
                                active
                                  ? getStatusBadgeStyle(tone, darkMode)
                                  : darkMode
                                  ? 'border border-[#243B5E] text-[#94A3B8]'
                                  : 'border border-[#E3E8EE] text-[#555E7B] hover:bg-[#F6F7F9]'
                              }`}
                            >
                              {st}
                            </button>
                          );
                        })}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <input
                        type="text"
                        disabled={!isSameDay}
                        value={draftRemarks[stu.id] ?? savedRem}
                        onChange={(e) => setDraftRemarks((prev) => ({ ...prev, [stu.id]: e.target.value }))}
                        placeholder="Optional remark..."
                        className={`w-full min-w-[140px] px-2.5 py-1 text-xs rounded-lg border ${
                          darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'
                        }`}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Monthly Summary Tiles + Export */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className={`${card} p-4`}>
          <p className={`text-xs font-semibold ${muted}`}>Monthly Average ({monthPrefix})</p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-bold tabular-nums">{monthlyStats.avgPct.toFixed(1)}%</span>
            <DeltaBadge value={monthlyStats.delta} />
          </div>
        </div>
        <div className={`${card} p-4`}>
          <p className={`text-xs font-semibold ${muted}`}>Students Below 75%</p>
          <p className="text-2xl font-bold text-[#A8382E] tabular-nums mt-1">{monthlyStats.lowList.length}</p>
        </div>
        <div className={`${card} p-4 flex items-center justify-between gap-2`}>
          <div>
            <p className={`text-xs font-semibold ${muted}`}>Export Monthly Register</p>
            <p className={`text-[11px] ${muted} mt-0.5`}>Excel &amp; PDF formats</p>
          </div>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={handleExportExcel}
              className="px-2.5 py-1.5 rounded-lg border border-[#E3E8EE] text-xs font-semibold hover:bg-[#EEF0FB] inline-flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Excel
            </button>
            <button
              type="button"
              onClick={handleExportPDF}
              className="px-2.5 py-1.5 rounded-lg bg-[#4A55B5] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              PDF
            </button>
          </div>
        </div>
      </div>

      {/* Per-student monthly summary + <75% highlight */}
      {monthlyStats.lowList.length > 0 && (
        <div className={`${card} p-4 sm:p-5`}>
          <h3 className="text-sm font-bold text-[#A8382E] mb-2">Below 75% Attendance Watchlist</h3>
          <div className="flex flex-wrap gap-2">
            {monthlyStats.lowList.map((r) => (
              <span
                key={r.student.id}
                className={`px-3 py-1 rounded-full text-xs font-semibold tabular-nums ${getStatusBadgeStyle('danger', darkMode)}`}
              >
                {r.student.fullName} ({Math.round(r.pct || 0)}%)
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export const HomeworkView: React.FC<TeacherViewProps> = ({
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
  const today = todayISO();

  const [activeTab, setActiveTab] = useState<'Active' | 'To check' | 'Checked' | 'Overdue'>('Active');
  const [creating, setCreating] = useState(false);
  const [selectedId, setSelectedId] = useState<string>('');
  const [newSectionKey, setNewSectionKey] = useState(assignedSections[0]?.key || '');
  const [newSubject, setNewSubject] = useState(assignedSections[0]?.subjects[0] || '');
  const [newTitle, setNewTitle] = useState('');
  const [newDue, setNewDue] = useState(today);
  const [newMarks, setNewMarks] = useState(20);
  const [newInstructions, setNewInstructions] = useState('');
  const [gradeDrafts, setGradeDrafts] = useState<Record<string, { marks: string; feedback: string }>>({});

  const myAssignments = (db.studentAssignments || []).filter((a) => a.teacherId === teacher.id);
  const metaMap = db.teacherAssignmentMeta || {};

  const filtered = myAssignments.filter((a) => {
    const subs = Object.values(a.submissions);
    const hasUnchecked = subs.some((s) => s.status !== 'Graded');
    const allChecked = subs.length > 0 && subs.every((s) => s.status === 'Graded');
    const isOverdue = a.dueDate < today;
    if (activeTab === 'To check') return hasUnchecked;
    if (activeTab === 'Checked') return allChecked || metaMap[a.id]?.status === 'Checked';
    if (activeTab === 'Overdue') return isOverdue && !allChecked;
    return !isOverdue && !allChecked;
  });

  const activeAssignment =
    myAssignments.find((a) => a.id === selectedId) || filtered[0] || myAssignments[0];

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const sec = assignedSections.find((s) => s.key === newSectionKey);
    if (!sec || !newTitle.trim()) return;
    const item: StudentAssignment = {
      id: `asg-${Date.now()}`,
      classId: sec.classId,
      section: sec.section,
      subject: newSubject || sec.subjects[0] || 'General',
      title: newTitle.trim(),
      teacherId: teacher.id,
      teacherName: teacher.fullName,
      dueDate: newDue,
      totalMarks: Number(newMarks) || 20,
      instructions: newInstructions.trim() || 'Complete and submit before the due date.',
      attachments: [],
      createdAt: today,
      submissions: {},
    };
    setDb((prev) => ({
      ...prev,
      studentAssignments: [item, ...(prev.studentAssignments || [])],
    }));
    logActivity('Homework Created', `${teacher.fullName} posted "${item.title}" for ${sec.label}.`);
    notify('Homework published to Student Portal.', 'success');
    setCreating(false);
    setNewTitle('');
    setNewInstructions('');
    setSelectedId(item.id);
  };

  const handleGrade = (asg: StudentAssignment, stuId: string) => {
    const draft = gradeDrafts[`${asg.id}-${stuId}`];
    const score = Number(draft?.marks ?? asg.submissions[stuId]?.marks ?? 0);
    if (score < 0 || score > asg.totalMarks) {
      notify(`Marks must be between 0 and ${asg.totalMarks}.`, 'warning');
      return;
    }
    setDb((prev) => ({
      ...prev,
      studentAssignments: (prev.studentAssignments || []).map((item) => {
        if (item.id !== asg.id) return item;
        const sub = item.submissions[stuId];
        if (!sub) return item;
        return {
          ...item,
          submissions: {
            ...item.submissions,
            [stuId]: {
              ...sub,
              status: 'Graded',
              marks: score,
              feedback: draft?.feedback ?? sub.feedback ?? 'Reviewed.',
              gradedAt: today,
            },
          },
        };
      }),
    }));
    logActivity('Homework Graded', `${teacher.fullName} graded submission on "${asg.title}".`);
    notify('Grade & feedback saved.', 'success');
  };

  const handleMarkNotSubmitted = (asg: StudentAssignment, stuId: string) => {
    setDb((prev) => {
      const existingMeta = prev.teacherAssignmentMeta?.[asg.id] || {};
      const nextIds = Array.from(new Set([...(existingMeta.notSubmittedIds || []), stuId]));
      return {
        ...prev,
        teacherAssignmentMeta: {
          ...(prev.teacherAssignmentMeta || {}),
          [asg.id]: { ...existingMeta, notSubmittedIds: nextIds },
        },
      };
    });
    notify('Marked as Not Submitted.', 'info');
  };

  const handleBulkRemind = (asg: StudentAssignment) => {
    const secStudents = db.students.filter(
      (s) => s.status === 'Active' && s.classId === asg.classId && (!asg.section || s.section === asg.section)
    );
    const missing = secStudents.filter((s) => !asg.submissions[s.id]);
    setDb((prev) => ({
      ...prev,
      commLogs: [
        ...missing.slice(0, 6).map((s, i) => ({
          id: `hwrem-${Date.now()}-${i}`,
          recipientLabel: `${s.fullName} (${s.contact})`,
          channel: 'in-app' as const,
          templateName: 'Homework Reminder',
          message: `Reminder: "${asg.title}" (${asg.subject}) is due ${asg.dueDate}.`,
          sentAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          status: 'Delivered' as const,
        })),
        ...prev.commLogs,
      ],
    }));
    notify(`Sent reminders to ${missing.length} student(s) with pending submissions.`, 'success');
  };

  const handlePublishResults = (asg: StudentAssignment) => {
    setDb((prev) => ({
      ...prev,
      teacherAssignmentMeta: {
        ...(prev.teacherAssignmentMeta || {}),
        [asg.id]: { ...(prev.teacherAssignmentMeta?.[asg.id] || {}), status: 'Checked', published: true },
      },
    }));
    logActivity('Homework Results Published', `${teacher.fullName} published results for "${asg.title}".`);
    notify('Checked homework results published to students.', 'success');
  };

  return (
    <div className="space-y-5">
      <div className={`${card} p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
        <div className="flex flex-wrap gap-2">
          {(['Active', 'To check', 'Checked', 'Overdue'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setActiveTab(t)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                activeTab === t
                  ? 'bg-[#4A55B5] text-white'
                  : darkMode
                  ? 'bg-[#0F203B] text-[#CBD5E1]'
                  : 'bg-[#F6F7F9] text-[#555E7B]'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setCreating((v) => !v)}
          className="px-4 py-2 rounded-full bg-[#4A55B5] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-95 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Create Homework</span>
        </button>
      </div>

      {creating && (
        <form onSubmit={handleCreate} className={`${card} p-5 space-y-4`}>
          <h3 className="text-sm font-bold">Post New Homework / Assignment (syncs to Student Portal)</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className={`block text-[11px] font-semibold mb-1 ${muted}`}>Class &amp; Section</label>
              <select
                value={newSectionKey}
                onChange={(e) => {
                  setNewSectionKey(e.target.value);
                  const found = assignedSections.find((s) => s.key === e.target.value);
                  if (found?.subjects[0]) setNewSubject(found.subjects[0]);
                }}
                className={`w-full px-3 py-2 text-xs rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`}
              >
                {assignedSections.map((s) => (
                  <option key={s.key} value={s.key}>{s.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={`block text-[11px] font-semibold mb-1 ${muted}`}>Subject</label>
              <input
                type="text"
                required
                value={newSubject}
                onChange={(e) => setNewSubject(e.target.value)}
                className={`w-full px-3 py-2 text-xs rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`}
              />
            </div>
            <div>
              <label className={`block text-[11px] font-semibold mb-1 ${muted}`}>Due Date</label>
              <input
                type="date"
                required
                value={newDue}
                onChange={(e) => setNewDue(e.target.value)}
                className={`w-full px-3 py-2 text-xs rounded-lg border tabular-nums ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`}
              />
            </div>
            <div>
              <label className={`block text-[11px] font-semibold mb-1 ${muted}`}>Total Marks</label>
              <input
                type="number"
                min={1}
                max={100}
                value={newMarks}
                onChange={(e) => setNewMarks(Number(e.target.value))}
                className={`w-full px-3 py-2 text-xs rounded-lg border tabular-nums ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`}
              />
            </div>
          </div>
          <input
            type="text"
            required
            placeholder="Assignment title (e.g., Exercise 4.2 Quadratic Formula)"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            className={`w-full px-3 py-2 text-xs rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`}
          />
          <textarea
            rows={2}
            placeholder="Instructions for students..."
            value={newInstructions}
            onChange={(e) => setNewInstructions(e.target.value)}
            className={`w-full px-3 py-2 text-xs rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`}
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreating(false)} className="px-4 py-1.5 rounded-lg border border-[#E3E8EE] text-xs font-semibold cursor-pointer">
              Cancel
            </button>
            <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#4A55B5] text-white text-xs font-semibold cursor-pointer">
              Publish
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Assignment List */}
        <div className="space-y-2.5">
          {filtered.length === 0 ? (
            <div className={`${card} p-8 text-center text-xs ${muted}`}>No homework items in &ldquo;{activeTab}&rdquo;.</div>
          ) : (
            filtered.map((a) => {
              const clsName = db.classes.find((c) => c.id === a.classId)?.name || a.classId;
              const selected = activeAssignment?.id === a.id;
              const subCount = Object.keys(a.submissions).length;
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setSelectedId(a.id)}
                  className={`${card} w-full p-4 text-left transition-all cursor-pointer ${
                    selected ? 'ring-2 ring-[#4A55B5] border-[#4A55B5]' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-bold">{a.title}</p>
                    {metaMap[a.id]?.published && (
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getStatusBadgeStyle('success', darkMode)}`}>
                        Published
                      </span>
                    )}
                  </div>
                  <p className={`text-[11px] ${muted} mt-1`}>
                    {clsName} - {a.section} &middot; {a.subject}
                  </p>
                  <div className="flex items-center justify-between text-[11px] mt-2 tabular-nums">
                    <span className={muted}>Due {formatShortDate(a.dueDate)}</span>
                    <span className="font-semibold text-[#4A55B5]">{subCount} submitted</span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Submission Grading Table */}
        <div className={`${card} p-5 lg:col-span-2`}>
          {!activeAssignment ? (
            <p className={`text-xs ${muted}`}>Select a homework item to review submissions.</p>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold">{activeAssignment.title}</h3>
                  <p className={`text-xs ${muted} mt-0.5`}>
                    {activeAssignment.subject} &middot; Due {activeAssignment.dueDate} &middot; Total {activeAssignment.totalMarks} marks
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleBulkRemind(activeAssignment)}
                    className="px-3 py-1.5 rounded-lg border border-[#4A55B5]/40 text-[#4A55B5] text-xs font-semibold inline-flex items-center gap-1 hover:bg-[#EEF0FB] cursor-pointer"
                  >
                    <BellRing className="w-3.5 h-3.5" />
                    Remind Missing
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePublishResults(activeAssignment)}
                    className="px-3 py-1.5 rounded-lg bg-[#2E9E6B] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    Publish Results
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className={darkMode ? 'bg-[#0F203B] text-[#94A3B8]' : 'bg-[#F6F7F9] text-[#555E7B]'}>
                    <tr>
                      <th className="text-left px-3 py-2.5 font-semibold">Student</th>
                      <th className="text-left px-3 py-2.5 font-semibold">Status &amp; File</th>
                      <th className="text-left px-3 py-2.5 font-semibold w-24">Marks</th>
                      <th className="text-left px-3 py-2.5 font-semibold">Feedback</th>
                      <th className="text-right px-3 py-2.5 font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E3E8EE]/50">
                    {db.students
                      .filter(
                        (s) =>
                          s.status === 'Active' &&
                          s.classId === activeAssignment.classId &&
                          (!activeAssignment.section || s.section === activeAssignment.section)
                      )
                      .slice(0, 8)
                      .map((stu) => {
                        const sub = activeAssignment.submissions[stu.id];
                        const key = `${activeAssignment.id}-${stu.id}`;
                        const draft = gradeDrafts[key];
                        const markedNotSub = metaMap[activeAssignment.id]?.notSubmittedIds?.includes(stu.id);
                        return (
                          <tr key={stu.id}>
                            <td className="px-3 py-2.5 font-semibold">{stu.fullName}</td>
                            <td className="px-3 py-2.5">
                              {sub ? (
                                <div>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getStatusBadgeStyle(
                                      sub.status === 'Graded'
                                        ? 'success'
                                        : sub.status === 'Late'
                                        ? 'warning'
                                        : 'info',
                                      darkMode
                                    )}`}
                                  >
                                    {sub.status}
                                  </span>
                                  {sub.fileName && (
                                    <p className={`text-[10px] ${muted} mt-0.5 truncate max-w-[140px]`}>
                                      {sub.fileName}
                                    </p>
                                  )}
                                </div>
                              ) : (
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${getStatusBadgeStyle(
                                    markedNotSub ? 'danger' : 'neutral',
                                    darkMode
                                  )}`}
                                >
                                  {markedNotSub ? 'Not submitted' : 'Pending'}
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2.5">
                              {sub ? (
                                <input
                                  type="number"
                                  min={0}
                                  max={activeAssignment.totalMarks}
                                  value={draft?.marks ?? (sub.marks !== undefined ? String(sub.marks) : '')}
                                  onChange={(e) =>
                                    setGradeDrafts((prev) => ({
                                      ...prev,
                                      [key]: { marks: e.target.value, feedback: prev[key]?.feedback ?? sub.feedback ?? '' },
                                    }))
                                  }
                                  placeholder={`/${activeAssignment.totalMarks}`}
                                  className={`w-16 px-2 py-1 text-xs rounded border tabular-nums ${
                                    darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'
                                  }`}
                                />
                              ) : (
                                <span className={muted}>—</span>
                              )}
                            </td>
                            <td className="px-3 py-2.5">
                              {sub ? (
                                <input
                                  type="text"
                                  value={draft?.feedback ?? sub.feedback ?? ''}
                                  onChange={(e) =>
                                    setGradeDrafts((prev) => ({
                                      ...prev,
                                      [key]: {
                                        marks: prev[key]?.marks ?? (sub.marks !== undefined ? String(sub.marks) : ''),
                                        feedback: e.target.value,
                                      },
                                    }))
                                  }
                                  placeholder="Add feedback..."
                                  className={`w-full min-w-[120px] px-2 py-1 text-xs rounded border ${
                                    darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'
                                  }`}
                                />
                              ) : (
                                <span className={muted}>—</span>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              {sub ? (
                                <button
                                  type="button"
                                  onClick={() => handleGrade(activeAssignment, stu.id)}
                                  className="px-2.5 py-1 rounded bg-[#4A55B5] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Send className="w-3 h-3" />
                                  Save
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleMarkNotSubmitted(activeAssignment, stu.id)}
                                  className="text-[11px] font-semibold text-[#A8382E] hover:underline cursor-pointer"
                                >
                                  Mark missing
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
