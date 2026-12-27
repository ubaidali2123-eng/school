import React, { useEffect, useState } from 'react';
import { CheckCheck, Save, AlertTriangle, Download } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { AttendanceStatus } from '../../types/school';
import { todayISO, exportToCSV } from '../../utils/formatters';
import { formatClassSection, getActiveSectionsForClass } from '../../utils/sections';
import { AttendanceGauge, StatusLabel, EmptyState } from '../../components/CommonUI';
import { exportTablePDF } from '../../utils/pdfExporter';

export const AttendancePage: React.FC = () => {
  const { db, setDb, currentAcademicYear, logActivity, pendingSearchFilter, setPendingSearchFilter } = useSchool();
  const [tab, setTab] = useState<'mark' | 'report'>('mark');
  const activeClasses = db.classes
    .filter((c) => !c.archived)
    .slice()
    .sort((a, b) => a.order - b.order);
  const [classId, setClassId] = useState(activeClasses.find((c) => c.id === 'cls-8')?.id || activeClasses[0]?.id || '');
  const selectedClass = db.classes.find((c) => c.id === classId);
  const classSections = getActiveSectionsForClass(db, classId, currentAcademicYear?.id);
  const [section, setSection] = useState('All');
  const [date, setDate] = useState(todayISO());
  const [savedBanner, setSavedBanner] = useState('');

  useEffect(() => {
    if (!pendingSearchFilter) return;
    if (pendingSearchFilter.classId) setClassId(pendingSearchFilter.classId);
    if (pendingSearchFilter.attendanceFilter === 'Absent') setTab('report');
    setPendingSearchFilter(null);
  }, [pendingSearchFilter, setPendingSearchFilter]);
  const displayLabel =
    section !== 'All'
      ? formatClassSection(selectedClass?.name, section)
      : selectedClass?.name || 'Class';

  const classStudents = db.students.filter(
    (s) => s.classId === classId && (section === 'All' || s.section === section)
  );

  // Local draft overrides until Save
  const [draftStatuses, setDraftStatuses] = useState<Record<string, AttendanceStatus>>({});

  const getStatus = (studentId: string): AttendanceStatus => {
    if (draftStatuses[studentId]) return draftStatuses[studentId];
    const rec = db.studentAttendance.find((a) => a.studentId === studentId && a.date === date);
    return rec?.status || 'Present';
  };

  const setStatus = (studentId: string, status: AttendanceStatus) => {
    setDraftStatuses((prev) => ({ ...prev, [studentId]: status }));
    setSavedBanner('');
  };

  const markAllPresent = () => {
    const next: Record<string, AttendanceStatus> = {};
    classStudents.forEach((s) => {
      next[s.id] = 'Present';
    });
    setDraftStatuses(next);
    setSavedBanner('');
  };

  const saveAttendance = () => {
    const absentStudents: string[] = [];
    setDb((prev) => {
      const updated = [...prev.studentAttendance];
      classStudents.forEach((s) => {
        const st = getStatus(s.id);
        if (st === 'Absent') absentStudents.push(s.fullName);
        const idx = updated.findIndex((a) => a.studentId === s.id && a.date === date);
        if (idx >= 0) {
          updated[idx] = { ...updated[idx], status: st, source: 'Manual' };
        } else {
          updated.push({
            id: `att-${date}-${s.id}`,
            studentId: s.id,
            classId: s.classId,
            section: s.section,
            date,
            academicYearId: currentAcademicYear?.id || 'ay-2026',
            status: st,
            source: 'Manual',
          });
        }
      });

      // Auto parent alert on absence
      const newCommLogs = absentStudents.map((name, i) => ({
        id: `cl-abs-${Date.now()}-${i}`,
        recipientLabel: `Parent of ${name}`,
        channel: prev.gateSettings.defaultChannel,
        templateName: 'Auto Absence Alert',
        message: `Absence notice: ${name} was marked Absent on ${date}. Please inform the office if on leave.`,
        sentAt: `${date} ${new Date().toTimeString().slice(0, 5)}`,
        status: 'Delivered' as const,
      }));

      return {
        ...prev,
        studentAttendance: updated,
        commLogs: [...newCommLogs, ...prev.commLogs],
      };
    });

    logActivity(
      'Attendance Saved',
      `Saved ${classStudents.length} records for ${displayLabel} on ${date}. ${absentStudents.length} parent absence alert(s) dispatched.`
    );
    setDraftStatuses({});
    setSavedBanner(
      `Attendance saved for ${classStudents.length} students.${
        absentStudents.length > 0 ? ` Auto parent alerts sent for ${absentStudents.length} absent student(s).` : ''
      }`
    );
  };

  // Breakdown counters for current filtered list
  const counts = { Present: 0, Absent: 0, Late: 0, Leave: 0 };
  classStudents.forEach((s) => {
    counts[getStatus(s.id)]++;
  });
  const totalCount = Math.max(classStudents.length, 1);
  const presentOrLatePct = ((counts.Present + counts.Late) / totalCount) * 100;

  return (
    <div className="space-y-5">
      {/* Tabs & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="flex items-center gap-1 p-1 rounded-[10px] bg-white border"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <button
            onClick={() => setTab('mark')}
            className="px-4 py-1.5 rounded-[8px] text-xs font-semibold transition-colors"
            style={
              tab === 'mark'
                ? { backgroundColor: 'var(--btn-primary-bg)', color: '#FFFFFF' }
                : { color: 'var(--text-secondary)' }
            }
          >
            Mark Attendance
          </button>
          <button
            onClick={() => setTab('report')}
            className="px-4 py-1.5 rounded-[8px] text-xs font-semibold transition-colors"
            style={
              tab === 'report'
                ? { backgroundColor: 'var(--btn-primary-bg)', color: '#FFFFFF' }
                : { color: 'var(--text-secondary)' }
            }
          >
            Monthly Report
          </button>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={classId}
            onChange={(e) => {
              setClassId(e.target.value);
              setSection('All');
              setDraftStatuses({});
            }}
            className="themed-input px-3 py-2 text-xs font-medium"
          >
            {activeClasses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={section}
            onChange={(e) => {
              setSection(e.target.value);
              setDraftStatuses({});
            }}
            className="themed-input px-3 py-2 text-xs font-medium"
          >
            <option value="All">All Sections</option>
            {classSections.map((sec) => (
              <option key={sec.id} value={sec.name}>
                {formatClassSection(selectedClass?.name, sec.name)}
              </option>
            ))}
          </select>

          {tab === 'mark' && (
            <input
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setDraftStatuses({});
              }}
              className="themed-input px-3 py-2 text-xs font-medium"
            />
          )}
        </div>
      </div>

      {savedBanner && (
        <div
          className="rounded-xl border px-4 py-2.5 text-xs font-semibold"
          style={{
            backgroundColor: 'var(--status-success-soft)',
            borderColor: '#B8E0CE',
            color: 'var(--status-success)',
          }}
        >
          {savedBanner}
        </div>
      )}

      {tab === 'mark' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Student List */}
          <div className="lg:col-span-2 surface-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-semibold" style={{ color: 'var(--text-main)' }}>
                  {displayLabel} · {date}
                </h2>
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  {classStudents.length} students listed
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {classStudents.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      void exportTablePDF({
                        filename: `daily_attendance_${displayLabel}_${date}`,
                        school: db.settings,
                        title: 'DAILY ATTENDANCE SHEET',
                        subtitle: `${displayLabel} · Date: ${date} · Compliance: ${presentOrLatePct.toFixed(1)}%`,
                        summaryItems: [
                          { label: 'Present', value: String(counts.Present) },
                          { label: 'Absent', value: String(counts.Absent) },
                          { label: 'Late', value: String(counts.Late) },
                          { label: 'Leave', value: String(counts.Leave) },
                        ],
                        headers: ['Roll #', 'Student Name', 'Section', 'Status'],
                        rows: classStudents.map((s) => [s.rollNo, s.fullName, s.section, getStatus(s.id)]),
                      });
                    }}
                    className="btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download PDF
                  </button>
                )}
                <button
                  type="button"
                  onClick={markAllPresent}
                  className="btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <CheckCheck className="w-3.5 h-3.5" style={{ color: 'var(--status-success)' }} />
                  Mark all present
                </button>
                <button
                  type="button"
                  onClick={saveAttendance}
                  className="btn-primary px-3.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save Attendance
                </button>
              </div>
            </div>

            {classStudents.length === 0 ? (
              <EmptyState title="No students found" description="Enroll students in this class to mark attendance." />
            ) : (
              <div className="overflow-x-auto rounded-lg border" style={{ borderColor: 'var(--border-subtle)' }}>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="table-header-row text-left text-xs font-semibold">
                      <th className="py-2.5 px-3">Roll</th>
                      <th className="py-2.5 px-3">Student</th>
                      <th className="py-2.5 px-3">Sec</th>
                      <th className="py-2.5 px-3">Attendance Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {classStudents.map((s) => {
                      const st = getStatus(s.id);
                      return (
                        <tr key={s.id} className="table-body-row">
                          <td className="py-2.5 px-3 font-mono-num text-xs">{s.rollNo}</td>
                          <td className="py-2.5 px-3 font-medium" style={{ color: 'var(--text-main)' }}>
                            {s.fullName}
                          </td>
                          <td className="py-2.5 px-3 text-xs" style={{ color: 'var(--text-secondary)' }}>
                            {s.section}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex flex-wrap gap-1.5">
                              {(['Present', 'Absent', 'Late', 'Leave'] as const).map((opt) => {
                                const active = st === opt;
                                const activeStyle: React.CSSProperties | undefined = active
                                  ? opt === 'Present'
                                    ? { backgroundColor: 'var(--btn-success-bg)', color: '#FFFFFF', borderColor: 'transparent' }
                                    : opt === 'Absent'
                                    ? { backgroundColor: 'var(--status-danger)', color: '#FFFFFF', borderColor: 'transparent' }
                                    : opt === 'Late'
                                    ? { backgroundColor: 'var(--status-warning-soft)', color: 'var(--status-warning)', borderColor: '#EBD39D' }
                                    : { backgroundColor: 'var(--btn-info-bg)', color: '#FFFFFF', borderColor: 'transparent' }
                                  : { borderColor: 'var(--border-control)', color: 'var(--text-secondary)' };
                                return (
                                  <button
                                    key={opt}
                                    onClick={() => setStatus(s.id, opt)}
                                    className="px-2.5 py-1 rounded-[8px] text-xs font-semibold border transition-colors"
                                    style={activeStyle}
                                  >
                                    {opt}
                                  </button>
                                );
                              })}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Right Side: Attendance Gauge & Status Breakdown Bar */}
          <div className="space-y-4">
            <div className="surface-card p-5">
              <h3 className="section-title mb-3">
                Attendance Gauge
              </h3>
              <AttendanceGauge
                percentage={presentOrLatePct}
                deltaVsLastMonth={1.4}
                label={`${displayLabel} Today`}
              />
            </div>

            <div className="surface-card p-5 space-y-3">
              <h3 className="section-title">
                Status Breakdown
              </h3>
              <div className="h-3 w-full rounded-full overflow-hidden flex" style={{ backgroundColor: 'var(--bg-table-head)' }}>
                <div style={{ width: `${(counts.Present / totalCount) * 100}%`, backgroundColor: 'var(--gauge-green)' }} />
                <div style={{ width: `${(counts.Late / totalCount) * 100}%`, backgroundColor: '#D9902F' }} />
                <div style={{ width: `${(counts.Leave / totalCount) * 100}%`, backgroundColor: 'var(--status-info)' }} />
                <div style={{ width: `${(counts.Absent / totalCount) * 100}%`, backgroundColor: 'var(--bar-danger)' }} />
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                <div className="flex items-center justify-between p-2.5 rounded-[10px]" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                  <span>Present</span>
                  <strong className="font-mono-num" style={{ color: 'var(--status-success)' }}>
                    {counts.Present}
                  </strong>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-[10px]" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                  <span>Absent</span>
                  <strong className="font-mono-num" style={{ color: 'var(--status-danger)' }}>
                    {counts.Absent}
                  </strong>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-[10px]" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                  <span>Late</span>
                  <strong className="font-mono-num" style={{ color: 'var(--status-warning)' }}>
                    {counts.Late}
                  </strong>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-[10px]" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                  <span>Leave</span>
                  <strong className="font-mono-num" style={{ color: 'var(--status-info)' }}>
                    {counts.Leave}
                  </strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Monthly Report with <75% Highlighted */
        <div className="surface-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="section-title">
                Monthly Attendance Report · {displayLabel}
              </h2>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Students below 75% attendance are flagged for parent follow-up
              </p>
            </div>
            {classStudents.length > 0 && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void exportTablePDF({
                      filename: `attendance_monthly_${displayLabel}_${date}`,
                      school: db.settings,
                      title: 'MONTHLY ATTENDANCE REPORT',
                      subtitle: `${displayLabel} · Generated on ${date}`,
                      headers: ['Roll #', 'Student', 'Present', 'Absent', 'Late', 'Rate %', 'Standing'],
                      rows: classStudents.map((s) => {
                        const recs = db.studentAttendance.filter((a) => a.studentId === s.id);
                        const p = recs.filter((a) => a.status === 'Present').length;
                        const ab = recs.filter((a) => a.status === 'Absent').length;
                        const lt = recs.filter((a) => a.status === 'Late').length;
                        const pct = recs.length ? ((p + lt) / recs.length) * 100 : 100;
                        return [s.rollNo, s.fullName, p, ab, lt, `${pct.toFixed(1)}%`, pct < 75 ? 'Below 75% Alert' : 'Satisfactory'];
                      }),
                    });
                  }}
                  className="btn-primary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download PDF
                </button>
                <button
                  type="button"
                  onClick={() =>
                    exportToCSV(
                      `attendance_report_${selectedClass?.name || 'class'}_${date}`,
                      ['Roll', 'Student', 'Present', 'Absent', 'Late', 'Rate (%)'],
                      classStudents.map((s) => {
                        const recs = db.studentAttendance.filter((a) => a.studentId === s.id);
                        const p = recs.filter((a) => a.status === 'Present').length;
                        const ab = recs.filter((a) => a.status === 'Absent').length;
                        const lt = recs.filter((a) => a.status === 'Late').length;
                        const pct = recs.length ? ((p + lt) / recs.length) * 100 : 100;
                        return [s.rollNo, s.fullName, p, ab, lt, pct.toFixed(1)];
                      })
                    )
                  }
                  className="btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export CSV
                </button>
              </div>
            )}
          </div>
          {classStudents.length === 0 ? (
            <EmptyState title="No student records" description="Select a class with enrolled students." />
          ) : (
            <div className="overflow-x-auto rounded-lg border" style={{ borderColor: 'var(--border-subtle)' }}>
              <table className="w-full text-sm">
                <thead>
                  <tr className="table-header-row text-left text-xs font-semibold">
                    <th className="py-2.5 px-4">Roll</th>
                    <th className="py-2.5 px-4">Student</th>
                    <th className="py-2.5 px-4">Present</th>
                    <th className="py-2.5 px-4">Absent</th>
                    <th className="py-2.5 px-4">Late</th>
                    <th className="py-2.5 px-4">Rate</th>
                    <th className="py-2.5 px-4">Standing</th>
                  </tr>
                </thead>
                <tbody>
                  {classStudents.map((s) => {
                    const recs = db.studentAttendance.filter((a) => a.studentId === s.id);
                    const p = recs.filter((a) => a.status === 'Present').length;
                    const ab = recs.filter((a) => a.status === 'Absent').length;
                    const lt = recs.filter((a) => a.status === 'Late').length;
                    const pct = recs.length ? ((p + lt) / recs.length) * 100 : 100;
                    const below75 = pct < 75;

                    return (
                      <tr
                        key={s.id}
                        className="table-body-row"
                        style={below75 ? { backgroundColor: 'var(--status-danger-soft)' } : undefined}
                      >
                        <td className="py-2.5 px-4 font-mono-num text-xs">{s.rollNo}</td>
                        <td className="py-2.5 px-4 font-semibold" style={{ color: 'var(--text-main)' }}>
                          {s.fullName}
                        </td>
                        <td className="py-2.5 px-4 font-mono-num">{p}</td>
                        <td className="py-2.5 px-4 font-mono-num" style={{ color: 'var(--status-danger)' }}>
                          {ab}
                        </td>
                        <td className="py-2.5 px-4 font-mono-num">{lt}</td>
                        <td className="py-2.5 px-4 font-mono-num font-bold">
                          <span style={{ color: below75 ? 'var(--status-danger)' : 'var(--status-success)' }}>
                            {pct.toFixed(1)}%
                          </span>
                        </td>
                        <td className="py-2.5 px-4">
                          {below75 ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold" style={{ color: 'var(--status-danger)' }}>
                              <AlertTriangle className="w-3.5 h-3.5" />
                              Below 75% Alert
                            </span>
                          ) : (
                            <StatusLabel tone="success" text="Satisfactory" />
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
