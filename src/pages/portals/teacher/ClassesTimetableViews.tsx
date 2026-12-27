import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Printer,
  Search,
  ShieldAlert,
  UserCheck,
  X,
} from 'lucide-react';
import { Student } from '../../../types/school';
import { PersonAvatar } from '../../../components/Avatar';
import { exportTablePDF } from '../../../utils/pdfExporter';
import {
  DAY_ORDER,
  getCardClass,
  getMutedText,
  getStatusBadgeStyle,
  getTodayWeekdayName,
  TeacherViewProps,
} from './types';

export const MyClassesView: React.FC<TeacherViewProps> = ({
  db,
  assignedSections,
  darkMode,
  pendingClassKey,
  clearPendingClassKey,
  notify,
}) => {
  const card = getCardClass(darkMode);
  const muted = getMutedText(darkMode);
  const [selectedKey, setSelectedKey] = useState<string>(() => {
    if (pendingClassKey) return pendingClassKey;
    return assignedSections[0]?.key || '';
  });
  const [search, setSearch] = useState('');
  const [profileStudent, setProfileStudent] = useState<Student | null>(null);

  React.useEffect(() => {
    if (pendingClassKey) {
      setSelectedKey(pendingClassKey);
      clearPendingClassKey?.();
    }
  }, [pendingClassKey, clearPendingClassKey]);

  const activeSection = assignedSections.find((s) => s.key === selectedKey);
  const isUnauthorizedSelection = Boolean(selectedKey) && !activeSection;

  const rosterRows = useMemo(() => {
    if (!activeSection) return [];
    const q = search.trim().toLowerCase();
    return activeSection.students
      .filter((s) => {
        if (!q) return true;
        return (
          s.fullName.toLowerCase().includes(q) ||
          s.fatherName.toLowerCase().includes(q) ||
          s.rollNo.toLowerCase().includes(q) ||
          s.admissionNo.toLowerCase().includes(q)
        );
      })
      .map((s) => {
        const att = db.studentAttendance.filter((a) => a.studentId === s.id);
        const present = att.filter((a) => a.status === 'Present' || a.status === 'Late').length;
        const attPct = att.length > 0 ? Math.round((present / att.length) * 100) : null;

        const stuMarks = db.examMarks.filter((m) => m.studentId === s.id);
        const totalOb = stuMarks.reduce((acc, m) => acc + m.obtainedMarks, 0);
        const totalMx = stuMarks.reduce((acc, m) => acc + m.totalMarks, 0);
        const lastResultPct = totalMx > 0 ? Math.round((totalOb / totalMx) * 100) : null;

        const latestFee = db.fees
          .filter((f) => f.studentId === s.id)
          .sort((a, b) => b.dueDate.localeCompare(a.dueDate))[0];

        return { student: s, attPct, lastResultPct, latestFee };
      });
  }, [activeSection, search, db.studentAttendance, db.examMarks, db.fees]);

  const handlePrintList = async () => {
    if (!activeSection) return;
    await exportTablePDF({
      filename: `class_roster_${activeSection.label.replace(/\s+/g, '_')}.pdf`,
      school: db.settings,
      title: `Class Roster — ${activeSection.label}`,
      subtitle: `Room ${activeSection.room} · ${activeSection.students.length} students`,
      headers: ['Roll #', 'Student Name', "Father's Name", 'Attendance %', 'Last Result'],
      rows: rosterRows.map((r) => [
        r.student.rollNo,
        r.student.fullName,
        r.student.fatherName,
        r.attPct === null ? '—' : `${r.attPct}%`,
        r.lastResultPct === null ? '—' : `${r.lastResultPct}%`,
      ]),
    });
    notify('Class list PDF downloaded.', 'success');
  };

  return (
    <div className="space-y-5">
      {/* Assigned Class Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {assignedSections.map((sec) => {
          const active = sec.key === activeSection?.key;
          return (
            <button
              key={sec.key}
              type="button"
              onClick={() => setSelectedKey(sec.key)}
              className={`${card} p-5 text-left transition-all cursor-pointer ${
                active ? 'ring-2 ring-[#4A55B5] border-[#4A55B5]' : 'hover:border-[#4A55B5]/50'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold">{sec.label}</h3>
                  <p className={`text-xs mt-0.5 ${muted}`}>
                    Room {sec.room} &middot; <span className="tabular-nums">{sec.students.length}</span> students
                  </p>
                </div>
                {sec.isClassTeacher ? (
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getStatusBadgeStyle('indigo', darkMode)}`}>
                    Class Teacher
                  </span>
                ) : (
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${getStatusBadgeStyle('neutral', darkMode)}`}>
                    Subject
                  </span>
                )}
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {sec.subjects.map((sub) => (
                  <span
                    key={sub}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${
                      darkMode ? 'bg-[#0F203B] text-[#CBD5E1]' : 'bg-[#F6F7F9] text-[#1B2140]'
                    }`}
                  >
                    {sub}
                  </span>
                ))}
              </div>
            </button>
          );
        })}
      </div>

      {/* Unauthorized Access Guard */}
      {isUnauthorizedSelection ? (
        <div className={`${card} p-10 text-center space-y-2`}>
          <ShieldAlert className="w-8 h-8 text-[#D4574B] mx-auto" />
          <h3 className="text-base font-bold">Access not allowed</h3>
          <p className={`text-sm ${muted}`}>
            You can only view classes, subjects, and students assigned to your teacher account.
          </p>
        </div>
      ) : !activeSection ? (
        <div className={`${card} p-10 text-center`}>
          <p className={`text-sm ${muted}`}>No assigned classes found for your profile yet.</p>
        </div>
      ) : (
        <div className={`${card} overflow-hidden`}>
          <div className="p-4 sm:p-5 border-b border-[#E3E8EE]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold">{activeSection.label} — Student Roster</h3>
                {activeSection.isClassTeacher && (
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${getStatusBadgeStyle('success', darkMode)}`}>
                    <UserCheck className="w-3 h-3" />
                    Homeroom
                  </span>
                )}
              </div>
              <p className={`text-xs mt-0.5 ${muted}`}>
                {activeSection.isClassTeacher
                  ? 'Fee status column is enabled for your homeroom class only.'
                  : 'Fee status is hidden for subject-only classes.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search roll no. or name..."
                  className={`pl-8 pr-3 py-1.5 text-xs rounded-lg border ${
                    darkMode
                      ? 'bg-[#0F203B] border-[#243B5E] text-white'
                      : 'bg-white border-[#E3E8EE] text-[#1B2140]'
                  }`}
                />
              </div>
              <button
                type="button"
                onClick={handlePrintList}
                className="px-3 py-1.5 rounded-lg bg-[#4A55B5] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-95 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Class List</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className={darkMode ? 'bg-[#0F203B] text-[#94A3B8]' : 'bg-[#F6F7F9] text-[#555E7B]'}>
                <tr>
                  <th className="text-left px-4 py-3 font-semibold">Roll #</th>
                  <th className="text-left px-4 py-3 font-semibold">Student</th>
                  <th className="text-left px-4 py-3 font-semibold">Father&apos;s Name</th>
                  <th className="text-left px-4 py-3 font-semibold">Attendance %</th>
                  <th className="text-left px-4 py-3 font-semibold">Last Result</th>
                  {activeSection.isClassTeacher && (
                    <th className="text-left px-4 py-3 font-semibold">Fee Status</th>
                  )}
                  <th className="text-right px-4 py-3 font-semibold">Profile</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3E8EE]/50">
                {rosterRows.length === 0 ? (
                  <tr>
                    <td colSpan={activeSection.isClassTeacher ? 7 : 6} className={`px-4 py-8 text-center ${muted}`}>
                      No students match your search.
                    </td>
                  </tr>
                ) : (
                  rosterRows.map(({ student, attPct, lastResultPct, latestFee }) => (
                    <tr key={student.id} className={darkMode ? 'hover:bg-[#0F203B]/60' : 'hover:bg-[#F6F7F9]/60'}>
                      <td className="px-4 py-3 font-semibold tabular-nums">{student.rollNo}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <PersonAvatar name={student.fullName} photoUrl={student.photoUrl} size="sm" />
                          <span className="font-semibold">{student.fullName}</span>
                        </div>
                      </td>
                      <td className={`px-4 py-3 ${muted}`}>{student.fatherName}</td>
                      <td className="px-4 py-3 tabular-nums">
                        {attPct === null ? (
                          <span className={muted}>—</span>
                        ) : (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${getStatusBadgeStyle(
                              attPct >= 85 ? 'success' : attPct >= 75 ? 'warning' : 'danger',
                              darkMode
                            )}`}
                          >
                            {attPct}%
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 tabular-nums font-medium">
                        {lastResultPct === null ? '—' : `${lastResultPct}%`}
                      </td>
                      {activeSection.isClassTeacher && (
                        <td className="px-4 py-3">
                          {latestFee ? (
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getStatusBadgeStyle(
                                latestFee.status === 'Paid'
                                  ? 'success'
                                  : latestFee.status === 'Partial'
                                  ? 'warning'
                                  : 'danger',
                                darkMode
                              )}`}
                            >
                              {latestFee.status}
                            </span>
                          ) : (
                            <span className={muted}>—</span>
                          )}
                        </td>
                      )}
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setProfileStudent(student)}
                          className="text-[#4A55B5] font-semibold hover:underline cursor-pointer"
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Read-only Student Profile Modal */}
      {profileStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45">
          <div className={`${card} w-full max-w-md p-6 space-y-4 shadow-2xl`}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <PersonAvatar name={profileStudent.fullName} photoUrl={profileStudent.photoUrl} size="lg" />
                <div>
                  <h3 className="text-base font-bold">{profileStudent.fullName}</h3>
                  <p className={`text-xs ${muted} tabular-nums`}>
                    Roll {profileStudent.rollNo} &middot; Adm {profileStudent.admissionNo}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setProfileStudent(null)}
                aria-label="Close student profile"
                className="p-1.5 rounded-lg hover:bg-[#EEF0FB] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className={`rounded-xl border p-4 grid grid-cols-2 gap-3 text-xs ${darkMode ? 'border-[#243B5E] bg-[#0F203B]' : 'border-[#E3E8EE] bg-[#F6F7F9]'}`}>
              <div>
                <p className={muted}>Father&apos;s Name</p>
                <p className="font-semibold mt-0.5">{profileStudent.fatherName}</p>
              </div>
              <div>
                <p className={muted}>Gender / DOB</p>
                <p className="font-semibold mt-0.5 tabular-nums">{profileStudent.gender} &middot; {profileStudent.dob}</p>
              </div>
              <div>
                <p className={muted}>Guardian Phone</p>
                <p className="font-semibold mt-0.5 tabular-nums">{profileStudent.contact}</p>
              </div>
              <div>
                <p className={muted}>Emergency</p>
                <p className="font-semibold mt-0.5 tabular-nums">{profileStudent.emergencyContact}</p>
              </div>
              <div className="col-span-2">
                <p className={muted}>Address</p>
                <p className="font-semibold mt-0.5">{profileStudent.address}</p>
              </div>
              {profileStudent.medicalNotes && (
                <div className="col-span-2">
                  <p className={muted}>Medical Notes</p>
                  <p className="font-semibold mt-0.5">{profileStudent.medicalNotes}</p>
                </div>
              )}
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setProfileStudent(null)}
                className="px-4 py-2 rounded-lg bg-[#4A55B5] text-white text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const TimetableView: React.FC<TeacherViewProps> = ({ db, myTimetable, darkMode }) => {
  const card = getCardClass(darkMode);
  const muted = getMutedText(darkMode);
  const todayDay = getTodayWeekdayName();
  const [viewMode, setViewMode] = useState<'week' | 'day'>('week');
  const [selectedDay, setSelectedDay] = useState<(typeof DAY_ORDER)[number]>(todayDay);
  const periods = [1, 2, 3, 4, 5];
  const substitutions = db.teacherTimetableSubstitutions || {};

  const classLabelOf = (classId: string, section: string) => {
    const cls = db.classes.find((c) => c.id === classId);
    return `${cls?.name || classId} - ${section}`;
  };

  const getSlot = (day: string, period: number) =>
    myTimetable.find((t) => t.day === day && t.periodNumber === period);

  const freePeriods = DAY_ORDER.slice(0, 5).flatMap((d) =>
    periods
      .filter((p) => !getSlot(d, p))
      .map((p) => ({ day: d, period: p }))
  );

  const daySlots = myTimetable
    .filter((t) => t.day === selectedDay)
    .sort((a, b) => a.periodNumber - b.periodNumber);

  return (
    <div className="space-y-5">
      <div className={`${card} p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#EEF0FB] text-[#4A55B5] flex items-center justify-center shrink-0">
            <CalendarClock className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold">Weekly Teaching Timetable</h3>
            <p className={`text-xs ${muted}`}>Read-only schedule synced from Admin Academics &middot; Today: {todayDay}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode('week')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
              viewMode === 'week'
                ? 'bg-[#4A55B5] text-white'
                : darkMode
                ? 'bg-[#0F203B] text-[#CBD5E1]'
                : 'bg-[#F6F7F9] text-[#555E7B]'
            }`}
          >
            Week
          </button>
          <button
            type="button"
            onClick={() => setViewMode('day')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
              viewMode === 'day'
                ? 'bg-[#4A55B5] text-white'
                : darkMode
                ? 'bg-[#0F203B] text-[#CBD5E1]'
                : 'bg-[#F6F7F9] text-[#555E7B]'
            }`}
          >
            Day
          </button>
        </div>
      </div>

      {viewMode === 'week' ? (
        <div className={`${card} overflow-x-auto`}>
          <table className="w-full text-xs min-w-[700px]">
            <thead className={darkMode ? 'bg-[#0F203B] text-[#94A3B8]' : 'bg-[#F6F7F9] text-[#555E7B]'}>
              <tr>
                <th className="text-left px-4 py-3 font-semibold w-28">Day</th>
                {periods.map((p) => (
                  <th key={p} className="text-left px-3 py-3 font-semibold">
                    Period {p}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E8EE]/50">
              {DAY_ORDER.slice(0, 5).map((day) => {
                const isToday = day === todayDay;
                return (
                  <tr
                    key={day}
                    className={
                      isToday
                        ? darkMode
                          ? 'bg-[#262E6E]/35'
                          : 'bg-[#EEF0FB]/55'
                        : ''
                    }
                  >
                    <td className="px-4 py-3 font-bold">
                      <span>{day}</span>
                      {isToday && (
                        <span className="block text-[10px] font-bold text-[#4A55B5] uppercase mt-0.5">
                          Today
                        </span>
                      )}
                    </td>
                    {periods.map((p) => {
                      const slot = getSlot(day, p);
                      const subNote = slot ? substitutions[slot.id] : undefined;
                      return (
                        <td key={p} className="px-3 py-3 align-top">
                          {slot ? (
                            <div
                              className={`rounded-xl border p-2.5 ${
                                darkMode ? 'border-[#243B5E] bg-[#0F203B]' : 'border-[#E3E8EE] bg-white'
                              }`}
                            >
                              <p className="font-bold text-[12px]">{slot.subject}</p>
                              <p className={`text-[11px] ${muted} mt-0.5`}>
                                {classLabelOf(slot.classId, slot.section)}
                              </p>
                              <p className={`text-[10px] ${muted} tabular-nums mt-0.5`}>
                                {slot.startTime}–{slot.endTime} &middot; {slot.room}
                              </p>
                              {subNote && (
                                <span className={`mt-1 inline-block px-1.5 py-0.5 rounded text-[10px] font-bold ${getStatusBadgeStyle('warning', darkMode)}`}>
                                  Substitution: {subNote}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className={`inline-block px-2 py-1 rounded-lg text-[11px] ${muted}`}>
                              Free Period
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {DAY_ORDER.slice(0, 5).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setSelectedDay(d)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                  selectedDay === d
                    ? 'bg-[#4A55B5] text-white'
                    : darkMode
                    ? 'bg-[#132645] text-[#CBD5E1] border border-[#243B5E]'
                    : 'bg-white text-[#555E7B] border border-[#E3E8EE]'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
          <div className={`${card} p-5 space-y-3`}>
            {daySlots.length === 0 ? (
              <p className={`text-sm ${muted}`}>No classes scheduled on {selectedDay}.</p>
            ) : (
              daySlots.map((slot) => (
                <div
                  key={slot.id}
                  className={`rounded-xl border p-4 flex items-center justify-between gap-3 ${
                    darkMode ? 'border-[#243B5E] bg-[#0F203B]' : 'border-[#E3E8EE] bg-[#F6F7F9]'
                  }`}
                >
                  <div>
                    <p className="text-sm font-bold">
                      Period {slot.periodNumber}: {slot.subject}
                    </p>
                    <p className={`text-xs ${muted}`}>
                      {classLabelOf(slot.classId, slot.section)} &middot; {slot.room}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-[#4A55B5] tabular-nums">
                    {slot.startTime} – {slot.endTime}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Free Periods List */}
      <div className={`${card} p-5`}>
        <h3 className="text-sm font-bold mb-2">Free Periods</h3>
        {freePeriods.length === 0 ? (
          <div className="flex items-center gap-2 text-xs text-[#1E754E] font-medium">
            <CheckCircle2 className="w-4 h-4" />
            <span>All 5 daily periods are assigned Monday–Friday.</span>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {freePeriods.map((fp) => (
              <span
                key={`${fp.day}-${fp.period}`}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium ${getStatusBadgeStyle('neutral', darkMode)}`}
              >
                {fp.day} &middot; P{fp.period}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
