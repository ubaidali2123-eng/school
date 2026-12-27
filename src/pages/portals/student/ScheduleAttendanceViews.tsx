import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Download,
  List,
  Plus,
} from 'lucide-react';
import { todayISO } from '../../../utils/formatters';
import { exportTablePDF } from '../../../utils/pdfExporter';
import {
  DAY_ORDER,
  DeltaBadge,
  getCardClass,
  getMutedText,
  getStatusBadgeStyle,
  getSubtleClass,
  getTodayWeekdayName,
  StudentViewProps,
} from './types';

/* -------------------------------------------------------------------------- */
/* 2) CLASS SCHEDULE                                                          */
/* -------------------------------------------------------------------------- */
export const ScheduleView: React.FC<StudentViewProps> = ({
  db,
  student,
  sectionLabel,
  classTeacher,
  isUrdu,
  darkMode,
}) => {
  const todayDay = getTodayWeekdayName();
  const [viewMode, setViewMode] = useState<'week' | 'day'>('week');
  const [selectedDay, setSelectedDay] = useState<(typeof DAY_ORDER)[number]>(todayDay);

  const mySlots = useMemo(
    () =>
      db.timetable.filter(
        (t) => t.classId === student.classId && (!t.section || t.section === student.section)
      ),
    [db.timetable, student.classId, student.section]
  );

  const periods = useMemo(() => {
    const map = new Map<number, { start: string; end: string }>();
    mySlots.forEach((s) => {
      if (!map.has(s.periodNumber)) {
        map.set(s.periodNumber, { start: s.startTime, end: s.endTime });
      }
    });
    return Array.from(map.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([periodNumber, times]) => ({ periodNumber, ...times }));
  }, [mySlots]);

  const daySlots = useMemo(
    () =>
      mySlots
        .filter((s) => s.day === selectedDay)
        .sort((a, b) => a.periodNumber - b.periodNumber),
    [mySlots, selectedDay]
  );

  return (
    <div className="space-y-5">
      <div className={`${getCardClass(darkMode)} p-5 flex flex-wrap items-center justify-between gap-3`}>
        <div>
          <h2 className="text-base font-bold">
            {isUrdu ? `کلاس ٹائم ٹیبل · ${sectionLabel}` : `Weekly Class Schedule · ${sectionLabel}`}
          </h2>
          <p className={`text-xs mt-0.5 ${getMutedText(darkMode)}`}>
            Class Teacher: {classTeacher?.fullName || 'Assigned Faculty'} &middot; Today ({todayDay}) highlighted
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-[10px] border border-[#E3E8EE] p-0.5 bg-[#F6F7F9]">
            <button
              type="button"
              onClick={() => setViewMode('week')}
              className={`px-3 py-1.5 rounded-[8px] text-xs font-semibold transition-colors inline-flex items-center gap-1 ${
                viewMode === 'week'
                  ? 'bg-[#139A8A] text-white'
                  : 'text-[#41575F] hover:bg-white'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" /> {isUrdu ? 'ہفتہ' : 'Week'}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('day')}
              className={`px-3 py-1.5 rounded-[8px] text-xs font-semibold transition-colors inline-flex items-center gap-1 ${
                viewMode === 'day'
                  ? 'bg-[#139A8A] text-white'
                  : 'text-[#41575F] hover:bg-white'
              }`}
            >
              <List className="w-3.5 h-3.5" /> {isUrdu ? 'دن' : 'Day'}
            </button>
          </div>
          <button
            type="button"
            onClick={() =>
              void exportTablePDF({
                filename: `timetable_${sectionLabel}`,
                school: db.settings,
                title: `CLASS TIMETABLE · ${sectionLabel.toUpperCase()}`,
                subtitle: `${student.fullName} · Class Teacher: ${classTeacher?.fullName || ''}`,
                headers: ['Day', 'Period', 'Time', 'Subject', 'Teacher', 'Room'],
                rows: mySlots.map((s) => [
                  s.day,
                  `P${s.periodNumber}`,
                  `${s.startTime} - ${s.endTime}`,
                  s.subject,
                  db.teachers.find((t) => t.id === s.teacherId)?.fullName || 'Faculty',
                  s.room,
                ]),
              })
            }
            className="px-3 py-2 rounded-[10px] text-xs font-semibold border border-[#CBD5E1] bg-white text-[#14323A] hover:bg-[#F6F7F9] inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> PDF
          </button>
        </div>
      </div>

      {mySlots.length === 0 ? (
        <div className={`${getCardClass(darkMode)} p-10 text-center`}>
          <p className="text-sm font-semibold">No timetable assigned yet</p>
          <p className={`text-xs mt-1 ${getMutedText(darkMode)}`}>
            Your class routine will appear here once published by Admin.
          </p>
        </div>
      ) : viewMode === 'week' ? (
        <>
          {/* Desktop / Tablet Grid */}
          <div className={`${getCardClass(darkMode)} hidden md:block overflow-x-auto`}>
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className={darkMode ? 'bg-[#0F203B]' : 'bg-[#F6F7F9]'}>
                  <th className="p-3 text-left font-bold uppercase tracking-wider border-b border-[#E3E8EE]/70 w-28">
                    Day / Period
                  </th>
                  {periods.map((p) => (
                    <th
                      key={p.periodNumber}
                      className="p-3 text-left font-bold border-b border-[#E3E8EE]/70 min-w-[140px]"
                    >
                      <span className="block text-[11px] uppercase tracking-wider text-[#139A8A]">
                        Period {p.periodNumber}
                      </span>
                      <span className={`block font-medium tabular-nums mt-0.5 ${getMutedText(darkMode)}`}>
                        {p.start} – {p.end}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {DAY_ORDER.map((day) => {
                  const isToday = day === todayDay;
                  return (
                    <tr
                      key={day}
                      className={`border-b border-[#E3E8EE]/60 last:border-b-0 ${
                        isToday
                          ? darkMode
                            ? 'bg-[#134E4A]/25'
                            : 'bg-[#EBF9F7]'
                          : ''
                      }`}
                    >
                      <td className="p-3 font-bold align-top">
                        <div className="flex flex-col gap-1">
                          <span>{day}</span>
                          {isToday && (
                            <span className="self-start px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#139A8A] text-white">
                              Today
                            </span>
                          )}
                        </div>
                      </td>
                      {periods.map((p) => {
                        const slot = mySlots.find(
                          (s) => s.day === day && s.periodNumber === p.periodNumber
                        );
                        if (!slot) {
                          return (
                            <td key={p.periodNumber} className={`p-3 align-top ${getMutedText(darkMode)}`}>
                              —
                            </td>
                          );
                        }
                        const teacher = db.teachers.find((t) => t.id === slot.teacherId);
                        return (
                          <td key={p.periodNumber} className="p-2.5 align-top">
                            <div
                              className={`p-2.5 rounded-[10px] border ${
                                isToday
                                  ? darkMode
                                    ? 'border-[#139A8A]/60 bg-[#0F203B]'
                                    : 'border-[#9ED8D0] bg-white'
                                  : darkMode
                                  ? 'border-[#243B5E] bg-[#0F203B]'
                                  : 'border-[#E3E8EE] bg-[#F8FAFB]'
                              }`}
                            >
                              <p className="font-bold text-xs">{slot.subject}</p>
                              <p className={`text-[11px] mt-0.5 truncate ${getMutedText(darkMode)}`}>
                                {teacher?.fullName || 'Faculty'}
                              </p>
                              <p className="text-[11px] text-[#139A8A] font-medium mt-0.5">{slot.room}</p>
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile List View */}
          <div className="md:hidden space-y-3">
            {DAY_ORDER.map((day) => {
              const slots = mySlots
                .filter((s) => s.day === day)
                .sort((a, b) => a.periodNumber - b.periodNumber);
              if (!slots.length) return null;
              const isToday = day === todayDay;
              return (
                <div key={day} className={`${getCardClass(darkMode)} p-4 space-y-2.5`}>
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold">{day}</h3>
                    {isToday && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#139A8A] text-white">
                        Today
                      </span>
                    )}
                  </div>
                  <div className="space-y-2">
                    {slots.map((slot) => (
                      <div key={slot.id} className={`${getSubtleClass(darkMode)} p-3 flex items-center justify-between gap-2`}>
                        <div>
                          <p className="text-xs font-bold">
                            P{slot.periodNumber} · {slot.subject}
                          </p>
                          <p className={`text-[11px] ${getMutedText(darkMode)}`}>
                            {db.teachers.find((t) => t.id === slot.teacherId)?.fullName || 'Faculty'} · {slot.room}
                          </p>
                        </div>
                        <span className="text-[11px] font-semibold tabular-nums text-[#139A8A]">
                          {slot.startTime}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {DAY_ORDER.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setSelectedDay(d)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                  selectedDay === d
                    ? 'bg-[#139A8A] text-white border-[#139A8A]'
                    : darkMode
                    ? 'border-[#243B5E] bg-[#132645] text-[#CBD5E1]'
                    : 'border-[#E3E8EE] bg-white text-[#14323A] hover:bg-[#F6F7F9]'
                }`}
              >
                {d}
                {d === todayDay ? ' · Today' : ''}
              </button>
            ))}
          </div>

          <div className={`${getCardClass(darkMode)} divide-y divide-[#E3E8EE]/70`}>
            {daySlots.length === 0 ? (
              <p className={`p-6 text-center text-xs ${getMutedText(darkMode)}`}>No classes on {selectedDay}.</p>
            ) : (
              daySlots.map((slot) => (
                <div key={slot.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-[10px] bg-[#E5F5F3] text-[#139A8A] font-bold text-xs flex items-center justify-center">
                      P{slot.periodNumber}
                    </div>
                    <div>
                      <p className="text-sm font-bold">{slot.subject}</p>
                      <p className={`text-xs ${getMutedText(darkMode)}`}>
                        {db.teachers.find((t) => t.id === slot.teacherId)?.fullName || 'Faculty'} &middot; {slot.room}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold tabular-nums px-3 py-1 rounded-full bg-[#F6F7F9] text-[#14323A] border border-[#E3E8EE]">
                    {slot.startTime} – {slot.endTime}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3) ATTENDANCE                                                              */
/* -------------------------------------------------------------------------- */
export const AttendanceView: React.FC<StudentViewProps> = ({
  db,
  student,
  sectionLabel,
  isUrdu,
  darkMode,
  onNavigate,
}) => {
  const defaultMonth = todayISO().slice(0, 7);
  const [selectedMonth, setSelectedMonth] = useState(defaultMonth);

  const myAtt = useMemo(
    () =>
      db.studentAttendance
        .filter((a) => a.studentId === student.id)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [db.studentAttendance, student.id]
  );

  const availableMonths = useMemo(() => {
    const set = new Set<string>([defaultMonth]);
    myAtt.forEach((a) => set.add(a.date.slice(0, 7)));
    return Array.from(set).sort().reverse();
  }, [myAtt, defaultMonth]);

  const monthRecords = myAtt.filter((a) => a.date.startsWith(selectedMonth));
  const [yr, mo] = selectedMonth.split('-').map(Number);
  const prevMonthObj = new Date(yr, mo - 2, 1);
  const prevMonthKey = `${prevMonthObj.getFullYear()}-${String(prevMonthObj.getMonth() + 1).padStart(2, '0')}`;
  const prevRecords = myAtt.filter((a) => a.date.startsWith(prevMonthKey));

  const calcStats = (rows: typeof myAtt) => {
    const present = rows.filter((r) => r.status === 'Present').length;
    const absent = rows.filter((r) => r.status === 'Absent').length;
    const late = rows.filter((r) => r.status === 'Late').length;
    const leave = rows.filter((r) => r.status === 'Leave').length;
    const pct = rows.length ? ((present + late) / rows.length) * 100 : 100;
    return { present, absent, late, leave, pct };
  };

  const cur = calcStats(monthRecords);
  const prev = calcStats(prevRecords);
  const hasPrev = prevRecords.length > 0;

  // Build calendar cells for selectedMonth
  const daysInMonth = new Date(yr, mo, 0).getDate();
  const firstDow = new Date(yr, mo - 1, 1).getDay(); // 0=Sun
  const calendarCells: (null | { day: number; iso: string; status?: string })[] = [];
  for (let i = 0; i < firstDow; i++) calendarCells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${selectedMonth}-${String(d).padStart(2, '0')}`;
    const rec = monthRecords.find((r) => r.date === iso);
    calendarCells.push({ day: d, iso, status: rec?.status });
  }

  // Subject-wise derived attendance table
  const subjects = useMemo(() => {
    const unique = Array.from(
      new Set(
        db.timetable
          .filter((t) => t.classId === student.classId && (!t.section || t.section === student.section))
          .map((t) => t.subject)
      )
    );
    const list = unique.length ? unique : ['Mathematics', 'English', 'General Science', 'Urdu', 'Computer Science'];
    return list.map((subject, idx) => {
      const total = Math.max(12, monthRecords.length);
      const missed = idx % 3 === 0 ? Math.min(cur.absent, 1) : idx === 2 ? Math.min(cur.absent, 2) : 0;
      const attended = total - missed;
      return {
        subject,
        total,
        attended,
        missed,
        pct: total ? (attended / total) * 100 : 100,
      };
    });
  }, [db.timetable, student.classId, student.section, monthRecords.length, cur.absent]);

  const absences = monthRecords.filter((r) => r.status === 'Absent');

  return (
    <div className="space-y-5">
      {cur.pct < 75 && (
        <div className="rounded-[12px] border border-[#F2C0BB] bg-[#FDECEA] p-4 flex items-start gap-3 text-[#A8382E]">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-bold">Attendance Warning — Below 75%</p>
            <p className="text-xs mt-0.5">
              Your attendance for {selectedMonth} is {cur.pct.toFixed(1)}%. Please ensure regular attendance or submit approved leave applications.
            </p>
          </div>
        </div>
      )}

      {/* Header + Month Picker */}
      <div className={`${getCardClass(darkMode)} p-5 flex flex-wrap items-center justify-between gap-3`}>
        <div>
          <h2 className="text-base font-bold">
            {isUrdu ? 'ماہانہ حاضری کا ریکارڈ' : 'Monthly Attendance Record'}
          </h2>
          <p className={`text-xs mt-0.5 ${getMutedText(darkMode)}`}>
            {student.fullName} &middot; {sectionLabel}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className={`px-3 py-2 rounded-[10px] text-xs font-semibold border ${
              darkMode
                ? 'bg-[#0F203B] border-[#243B5E] text-white'
                : 'bg-white border-[#CBD5E1] text-[#14323A]'
            }`}
          >
            {availableMonths.map((m) => (
              <option key={m} value={m}>
                {new Date(`${m}-01T00:00:00`).toLocaleDateString('en-US', {
                  month: 'long',
                  year: 'numeric',
                })}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() =>
              void exportTablePDF({
                filename: `attendance_${student.fullName}_${selectedMonth}`,
                school: db.settings,
                title: `ATTENDANCE SUMMARY · ${selectedMonth}`,
                subtitle: `${student.fullName} · ${sectionLabel} · Rate: ${cur.pct.toFixed(1)}%`,
                headers: ['Date', 'Status', 'Gate Scan In', 'Exit', 'Source'],
                rows: monthRecords.map((r) => [
                  r.date,
                  r.status,
                  r.checkInTime || '—',
                  r.checkOutTime || '—',
                  r.source,
                ]),
              })
            }
            className="px-3 py-2 rounded-[10px] text-xs font-semibold border border-[#CBD5E1] bg-white text-[#14323A] hover:bg-[#F6F7F9] inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> PDF
          </button>
        </div>
      </div>

      {/* 5 Summary Tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {[
          { label: 'Attendance %', value: `${cur.pct.toFixed(1)}%`, delta: hasPrev ? cur.pct - prev.pct : 0, suffix: '%', color: 'text-[#139A8A]' },
          { label: 'Present', value: cur.present, delta: hasPrev ? cur.present - prev.present : 0, suffix: '', color: 'text-[#2E9E6B]' },
          { label: 'Absent', value: cur.absent, delta: hasPrev ? prev.absent - cur.absent : 0, suffix: '', color: 'text-[#D4574B]' },
          { label: 'Late', value: cur.late, delta: hasPrev ? prev.late - cur.late : 0, suffix: '', color: 'text-[#D9902F]' },
          { label: 'Leave', value: cur.leave, delta: hasPrev ? cur.leave - prev.leave : 0, suffix: '', color: 'text-[#4F7FD1]' },
        ].map((tile) => (
          <div key={tile.label} className={`${getCardClass(darkMode)} p-4`}>
            <p className={`text-[11px] font-semibold uppercase tracking-wide ${getMutedText(darkMode)}`}>
              {tile.label}
            </p>
            <p className={`text-2xl font-bold tabular-nums mt-1 ${tile.color}`}>{tile.value}</p>
            <div className="mt-1">
              <DeltaBadge value={tile.delta} suffix={tile.suffix} />
            </div>
          </div>
        ))}
      </div>

      {/* Calendar Grid + Absences List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className={`${getCardClass(darkMode)} lg:col-span-7 p-5 space-y-3`}>
          <h3 className="text-sm font-bold">Attendance Calendar</h3>
          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className={getMutedText(darkMode)}>
                {d}
              </div>
            ))}
            {calendarCells.map((cell, idx) => {
              if (!cell) return <div key={`empty-${idx}`} />;
              const badgeCls =
                cell.status === 'Present'
                  ? 'bg-[#E6F6EE] text-[#1E754E] border-[#BCE5D1]'
                  : cell.status === 'Absent'
                  ? 'bg-[#FDECEA] text-[#A8382E] border-[#F2C0BB]'
                  : cell.status === 'Late'
                  ? 'bg-[#FDF3E3] text-[#9A6216] border-[#F0D3A1]'
                  : cell.status === 'Leave'
                  ? 'bg-[#EAF1FC] text-[#2B5AA8] border-[#C0D4F4]'
                  : darkMode
                  ? 'bg-[#0F203B] text-[#64748B] border-[#243B5E]'
                  : 'bg-[#F6F7F9] text-[#6B7078] border-[#E3E8EE]';
              return (
                <div
                  key={cell.iso}
                  title={`${cell.iso}: ${cell.status || 'No school / unrecorded'}`}
                  className={`rounded-[8px] border py-2 px-1 flex flex-col items-center justify-center ${badgeCls}`}
                >
                  <span className="text-xs font-bold tabular-nums">{cell.day}</span>
                  <span className="text-[9px] font-semibold uppercase leading-none mt-0.5">
                    {cell.status ? cell.status.slice(0, 1) : '–'}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-3 pt-2 text-[11px]">
            <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-[#2E9E6B]" /> Present</span>
            <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-[#D4574B]" /> Absent</span>
            <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-[#D9902F]" /> Late</span>
            <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-[#4F7FD1]" /> Leave</span>
          </div>
        </div>

        <div className={`${getCardClass(darkMode)} lg:col-span-5 p-5 space-y-3`}>
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold">Absences ({absences.length})</h3>
            <button
              type="button"
              onClick={() => onNavigate('leave')}
              className="px-3 py-1.5 rounded-[8px] text-xs font-semibold bg-[#139A8A] text-white hover:opacity-90 inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Apply Leave
            </button>
          </div>
          {absences.length === 0 ? (
            <div className={`${getSubtleClass(darkMode)} p-5 text-center space-y-1`}>
              <CheckCircle2 className="w-5 h-5 text-[#2E9E6B] mx-auto" />
              <p className="text-xs font-semibold">Zero absences this month!</p>
            </div>
          ) : (
            <div className="space-y-2">
              {absences.map((a) => (
                <div key={a.id} className={`${getSubtleClass(darkMode)} p-3 flex items-center justify-between gap-2`}>
                  <div>
                    <p className="text-xs font-bold tabular-nums">{a.date}</p>
                    <p className={`text-[11px] ${getMutedText(darkMode)}`}>No leave application linked</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('leave', { leaveDraft: `Requesting leave justification for absence on ${a.date}.` })}
                    className="text-[11px] font-semibold text-[#139A8A] hover:underline"
                  >
                    Apply leave
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Subject-wise Attendance Table */}
      <div className={`${getCardClass(darkMode)} p-5 space-y-3`}>
        <h3 className="text-sm font-bold">Subject-wise Attendance</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm">
            <thead>
              <tr className={darkMode ? 'bg-[#0F203B] text-left' : 'bg-[#F6F7F9] text-left'}>
                <th className="py-2.5 px-3 font-semibold">Subject</th>
                <th className="py-2.5 px-3 font-semibold">Total Classes</th>
                <th className="py-2.5 px-3 font-semibold">Attended</th>
                <th className="py-2.5 px-3 font-semibold">Missed</th>
                <th className="py-2.5 px-3 font-semibold">Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E8EE]/60">
              {subjects.map((row) => (
                <tr key={row.subject}>
                  <td className="py-2.5 px-3 font-semibold">{row.subject}</td>
                  <td className="py-2.5 px-3 tabular-nums">{row.total}</td>
                  <td className="py-2.5 px-3 tabular-nums">{row.attended}</td>
                  <td className="py-2.5 px-3 tabular-nums">{row.missed}</td>
                  <td className="py-2.5 px-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-bold tabular-nums ${getStatusBadgeStyle(row.pct >= 85 ? 'success' : row.pct >= 75 ? 'warning' : 'danger', darkMode)}`}>
                      {row.pct.toFixed(1)}%
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Daily Attendance Log */}
      <div className={`${getCardClass(darkMode)} p-5 space-y-3`}>
        <h3 className="text-sm font-bold">Daily Log ({monthRecords.length} days)</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm">
            <thead>
              <tr className={darkMode ? 'bg-[#0F203B] text-left' : 'bg-[#F6F7F9] text-left'}>
                <th className="py-2.5 px-3 font-semibold">Date</th>
                <th className="py-2.5 px-3 font-semibold">Status</th>
                <th className="py-2.5 px-3 font-semibold">Gate Scan Time</th>
                <th className="py-2.5 px-3 font-semibold">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E8EE]/60">
              {monthRecords.length === 0 ? (
                <tr>
                  <td colSpan={4} className={`py-6 text-center text-xs ${getMutedText(darkMode)}`}>
                    No attendance records found for this month.
                  </td>
                </tr>
              ) : (
                monthRecords.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 px-3 tabular-nums font-medium">{r.date}</td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeStyle(
                          r.status === 'Present'
                            ? 'success'
                            : r.status === 'Absent'
                            ? 'danger'
                            : r.status === 'Late'
                            ? 'warning'
                            : 'info',
                          darkMode
                        )}`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 tabular-nums text-xs">
                      {r.checkInTime ? `${r.checkInTime}${r.checkOutTime ? ` → ${r.checkOutTime}` : ''}` : '—'}
                    </td>
                    <td className={`py-2.5 px-3 text-xs ${getMutedText(darkMode)}`}>
                      Recorded via {r.source}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
