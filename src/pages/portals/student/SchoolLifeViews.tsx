import React, { useMemo, useState } from 'react';
import {
  Bell,
  Calendar,
  CheckCheck,
  Search,
  Send,
  Trash2,
  Upload,
} from 'lucide-react';
import { formatPKR, todayISO } from '../../../utils/formatters';
import {
  formatShortDate,
  getCardClass,
  getMutedText,
  getStatusBadgeStyle,
  getSubtleClass,
  StudentViewProps,
} from './types';

/* -------------------------------------------------------------------------- */
/* 10) NOTICES & ALERTS                                                       */
/* -------------------------------------------------------------------------- */
export const NoticesView: React.FC<StudentViewProps> = ({
  db,
  setDb,
  student,
  darkMode,
  notify,
}) => {
  const [tab, setTab] = useState<'All' | 'School notices' | 'Class notices' | 'Alerts'>('All');
  const [query, setQuery] = useState('');

  const readIds = new Set(db.studentPortalReadNotices?.[student.id] || []);

  const feed = useMemo(() => {
    const items: { id: string; title: string; body: string; date: string; category: 'School notices' | 'Class notices' | 'Alerts'; badge: string }[] = [];

    db.notices
      .filter((n) => n.audience === 'All' || n.audience === 'Parents' || n.audience === student.classId)
      .forEach((n) => {
        items.push({
          id: n.id,
          title: n.title,
          body: n.body,
          date: n.createdAt,
          category: n.audience === student.classId ? 'Class notices' : 'School notices',
          badge: n.audience === student.classId ? 'Class Notice' : 'School Notice',
        });
      });

    // Dynamic smart alerts strictly for this student
    const today = todayISO();
    const todayAtt = db.studentAttendance.find((a) => a.studentId === student.id && a.date === today);
    if (todayAtt?.checkInTime) {
      items.push({
        id: `alert-gate-${today}`,
        title: `Gate Scan: Arrived at school ${todayAtt.checkInTime}`,
        body: `Your morning arrival scan was recorded via ${todayAtt.source}.`,
        date: today,
        category: 'Alerts',
        badge: 'Gate Scan',
      });
    } else if (todayAtt?.status === 'Absent') {
      items.push({
        id: `alert-abs-${today}`,
        title: 'Absence Alert Recorded Today',
        body: 'You are marked absent today. Guardians may submit a leave application if planned.',
        date: today,
        category: 'Alerts',
        badge: 'Absence',
      });
    }

    const pendingFees = db.fees.filter((f) => f.studentId === student.id && f.totalAmount > f.paidAmount);
    pendingFees.forEach((f) => {
      items.push({
        id: `alert-fee-${f.id}`,
        title: `Fee Due: ${f.period} (${formatPKR(f.totalAmount - f.paidAmount)})`,
        body: `Voucher ${f.voucherNo} is due on ${f.dueDate}.`,
        date: f.dueDate,
        category: 'Alerts',
        badge: 'Fee Due',
      });
    });

    const pubExam = db.exams.find((e) => e.status === 'Published' && e.classId === student.classId);
    if (pubExam) {
      items.push({
        id: `alert-res-${pubExam.id}`,
        title: `Result Published: ${pubExam.title}`,
        body: 'Your subject marks, grade, and report card are ready to view.',
        date: pubExam.date,
        category: 'Alerts',
        badge: 'Result',
      });
    }

    const nextAsg = (db.studentAssignments || []).find(
      (a) => a.classId === student.classId && !a.submissions?.[student.id] && a.dueDate >= today
    );
    if (nextAsg) {
      items.push({
        id: `alert-asg-${nextAsg.id}`,
        title: `New Assignment: ${nextAsg.title}`,
        body: `${nextAsg.subject} · Due ${formatShortDate(nextAsg.dueDate)}.`,
        date: nextAsg.createdAt,
        category: 'Alerts',
        badge: 'Assignment',
      });
    }

    const digest = db.homeworkDigests.find(
      (h) => h.classId === student.classId && (!h.section || h.section === student.section)
    );
    if (digest?.entries?.length) {
      items.push({
        id: `alert-hw-${digest.id}`,
        title: 'Daily Homework Digest Posted',
        body: digest.entries.map((e) => `${e.subject}: ${e.task}`).join(' · '),
        date: digest.date,
        category: 'Alerts',
        badge: 'Homework',
      });
    }

    return items.sort((a, b) => b.date.localeCompare(a.date));
  }, [db, student]);

  const filtered = feed.filter((item) => {
    const matchTab = tab === 'All' || item.category === tab;
    const matchQ =
      !query.trim() ||
      item.title.toLowerCase().includes(query.toLowerCase()) ||
      item.body.toLowerCase().includes(query.toLowerCase());
    return matchTab && matchQ;
  });

  const unreadCount = feed.filter((f) => !readIds.has(f.id)).length;

  const markRead = (id: string) => {
    setDb((prev) => {
      const existing = prev.studentPortalReadNotices?.[student.id] || [];
      if (existing.includes(id)) return prev;
      return {
        ...prev,
        studentPortalReadNotices: {
          ...(prev.studentPortalReadNotices || {}),
          [student.id]: [...existing, id],
        },
      };
    });
  };

  const markAllRead = () => {
    setDb((prev) => ({
      ...prev,
      studentPortalReadNotices: {
        ...(prev.studentPortalReadNotices || {}),
        [student.id]: feed.map((f) => f.id),
      },
    }));
    notify('All notices and alerts marked as read.', 'success');
  };

  return (
    <div className="space-y-5">
      <div className={`${getCardClass(darkMode)} p-4 flex flex-wrap items-center justify-between gap-3`}>
        <div className="flex flex-wrap gap-2">
          {(['All', 'School notices', 'Class notices', 'Alerts'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-3 py-1.5 rounded-[10px] text-xs font-semibold transition-colors ${
                tab === t
                  ? 'bg-[#139A8A] text-white'
                  : darkMode
                  ? 'bg-[#0F203B] text-[#CBD5E1]'
                  : 'bg-[#F6F7F9] text-[#14323A] hover:bg-[#E5F5F3]'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={markAllRead}
          disabled={unreadCount === 0}
          className="px-3 py-1.5 rounded-[8px] text-xs font-semibold border border-[#CBD5E1] bg-white text-[#14323A] inline-flex items-center gap-1.5 disabled:opacity-50"
        >
          <CheckCheck className="w-3.5 h-3.5 text-[#139A8A]" /> Mark all read ({unreadCount})
        </button>
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search notices, alerts, fee reminders..."
          className={`w-full pl-9 pr-3 py-2.5 text-sm rounded-[12px] border ${
            darkMode ? 'bg-[#132645] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'
          }`}
        />
      </div>

      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className={`${getCardClass(darkMode)} p-8 text-center text-xs ${getMutedText(darkMode)}`}>
            No notices or alerts found.
          </div>
        ) : (
          filtered.map((item) => {
            const isRead = readIds.has(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => markRead(item.id)}
                className={`${getCardClass(darkMode)} w-full p-4 text-left flex items-start gap-3 transition-colors ${
                  !isRead ? 'border-[#139A8A]' : ''
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                    !isRead ? 'bg-[#E5F5F3] text-[#139A8A]' : 'bg-[#F6F7F9] text-[#64748B]'
                  }`}
                >
                  <Bell className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {!isRead && <span className="w-2 h-2 rounded-full bg-[#139A8A] shrink-0" />}
                      <p className="text-sm font-bold truncate">{item.title}</p>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getStatusBadgeStyle(item.category === 'Alerts' ? 'warning' : 'info', darkMode)}`}>
                      {item.badge}
                    </span>
                  </div>
                  <p className={`text-xs mt-1 ${getMutedText(darkMode)}`}>{item.body}</p>
                  <p className={`text-[11px] mt-1.5 tabular-nums ${getMutedText(darkMode)}`}>
                    {formatShortDate(item.date)} &middot; {isRead ? 'Read' : 'Click to mark read'}
                  </p>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 11) LEAVE REQUESTS                                                         */
/* -------------------------------------------------------------------------- */
export const LeaveView: React.FC<StudentViewProps> = ({
  db,
  setDb,
  student,
  sectionLabel,
  currentAcademicYear,
  darkMode,
  logActivity,
  notify,
  pendingLeaveDraft,
  clearPendingLeaveDraft,
}) => {
  const [leaveType, setLeaveType] = useState<'Sick' | 'Casual' | 'Student Chhutti'>('Student Chhutti');
  const [fromDate, setFromDate] = useState(todayISO());
  const [toDate, setToDate] = useState(todayISO());
  const [reason, setReason] = useState(pendingLeaveDraft || '');
  const [attachmentName, setAttachmentName] = useState('');

  React.useEffect(() => {
    if (pendingLeaveDraft) {
      setReason(pendingLeaveDraft);
      clearPendingLeaveDraft?.();
    }
  }, [pendingLeaveDraft, clearPendingLeaveDraft]);

  const myRequests = db.leaveRequests.filter((l) => l.requesterId === student.id);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) {
      notify('Please provide a reason for leave.', 'warning');
      return;
    }
    const start = new Date(`${fromDate}T00:00:00`);
    const end = new Date(`${toDate}T00:00:00`);
    const days = Math.max(1, Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1);

    setDb((prev) => ({
      ...prev,
      leaveRequests: [
        {
          id: `lr-${Date.now()}`,
          requesterType: 'Parent',
          requesterId: student.id,
          requesterName: student.fullName,
          subLabel: sectionLabel,
          leaveType,
          fromDate,
          toDate,
          days,
          reason: attachmentName ? `${reason.trim()} [Attachment: ${attachmentName}]` : reason.trim(),
          academicYearId: currentAcademicYear?.id || 'ay-2026',
          status: 'Pending',
          createdAt: todayISO(),
        },
        ...prev.leaveRequests,
      ],
    }));
    logActivity('Leave Request Submitted', `${student.fullName} requested ${days} day(s) ${leaveType} leave`);
    notify('Leave application submitted to Admin & Class Teacher.', 'success');
    setReason('');
    setAttachmentName('');
  };

  const handleCancel = (id: string) => {
    setDb((prev) => ({
      ...prev,
      leaveRequests: prev.leaveRequests.filter((l) => l.id !== id),
    }));
    logActivity('Leave Request Cancelled', `${student.fullName} cancelled pending leave ${id}`);
    notify('Pending leave request cancelled.', 'info');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <form onSubmit={handleSubmit} className={`${getCardClass(darkMode)} lg:col-span-5 p-5 space-y-4`}>
        <h2 className="text-base font-bold">Apply for Leave (Chhutti)</h2>
        <div>
          <label className="block text-xs font-semibold mb-1">Leave Type</label>
          <select
            value={leaveType}
            onChange={(e) => setLeaveType(e.target.value as typeof leaveType)}
            className={`w-full px-3 py-2 text-sm rounded-[10px] border ${
              darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#CBD5E1]'
            }`}
          >
            <option value="Student Chhutti">Student Chhutti (General)</option>
            <option value="Sick">Sick / Medical Leave</option>
            <option value="Casual">Urgent / Family Leave</option>
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">From Date</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className={`w-full px-3 py-2 text-xs rounded-[10px] border ${
                darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#CBD5E1]'
              }`}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">To Date</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className={`w-full px-3 py-2 text-xs rounded-[10px] border ${
                darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#CBD5E1]'
              }`}
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Reason</label>
          <textarea
            rows={4}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Briefly state the reason for leave..."
            className={`w-full px-3 py-2 text-sm rounded-[10px] border ${
              darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#CBD5E1]'
            }`}
          />
        </div>
        <div className="flex items-center gap-2">
          <label className="px-3 py-2 rounded-[8px] text-xs font-semibold border border-[#CBD5E1] bg-white text-[#14323A] cursor-pointer inline-flex items-center gap-1.5">
            <Upload className="w-3.5 h-3.5 text-[#139A8A]" />
            Attach note (optional)
            <input
              type="file"
              accept="image/jpeg,image/png,application/pdf"
              className="hidden"
              onChange={(e) => setAttachmentName(e.target.files?.[0]?.name || '')}
            />
          </label>
          {attachmentName && <span className={`text-xs truncate ${getMutedText(darkMode)}`}>{attachmentName}</span>}
        </div>
        <button
          type="submit"
          className="w-full py-2.5 rounded-[10px] text-sm font-semibold bg-[#139A8A] text-white hover:opacity-90 inline-flex items-center justify-center gap-2"
        >
          <Send className="w-4 h-4" /> Submit Leave Request
        </button>
        <p className={`text-[11px] ${getMutedText(darkMode)}`}>
          Approved leave requests are automatically reflected in Attendance.
        </p>
      </form>

      <div className={`${getCardClass(darkMode)} lg:col-span-7 p-5 space-y-3`}>
        <h2 className="text-base font-bold">Leave History ({myRequests.length})</h2>
        {myRequests.length === 0 ? (
          <p className={`text-xs py-8 text-center ${getMutedText(darkMode)}`}>No leave applications submitted yet.</p>
        ) : (
          <div className="space-y-3">
            {myRequests.map((l) => (
              <div key={l.id} className={`${getSubtleClass(darkMode)} p-4 space-y-2`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold">
                      {l.leaveType} · {l.fromDate} to {l.toDate} ({l.days}d)
                    </p>
                    <p className={`text-xs mt-1 ${getMutedText(darkMode)}`}>{l.reason}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeStyle(
                        l.status === 'Approved' ? 'success' : l.status === 'Rejected' ? 'danger' : 'warning',
                        darkMode
                      )}`}
                    >
                      {l.status}
                    </span>
                    {l.status === 'Pending' && (
                      <button
                        type="button"
                        onClick={() => handleCancel(l.id)}
                        title="Cancel pending request"
                        className="p-1.5 rounded-lg text-[#D4574B] hover:bg-[#FDECEA]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                {l.adminComment && (
                  <p className="text-xs px-3 py-1.5 rounded-[8px] bg-white border border-[#E3E8EE] text-[#14323A]">
                    <strong>Approver comment:</strong> {l.adminComment}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 12) MEETINGS                                                               */
/* -------------------------------------------------------------------------- */
export const MeetingsView: React.FC<StudentViewProps> = ({
  db,
  setDb,
  student,
  sectionLabel,
  classTeacher,
  darkMode,
  logActivity,
  notify,
}) => {
  const [date, setDate] = useState('2026-12-28');
  const [slot, setSlot] = useState('10:00 AM – 10:15 AM');
  const [mode, setMode] = useState<'In-Person' | 'Online'>('In-Person');
  const [topic, setTopic] = useState('');

  const myMeetings = (db.studentMeetings || []).filter((m) => m.studentId === student.id);
  const upcoming = myMeetings.filter((m) => m.status === 'Pending' || m.status === 'Confirmed');
  const past = myMeetings.filter((m) => m.status === 'Completed' || m.status === 'Cancelled');

  const handleRequestSlot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) {
      notify('Please enter a meeting topic.', 'warning');
      return;
    }
    setDb((prev) => ({
      ...prev,
      studentMeetings: [
        {
          id: `mtg-stu-${Date.now()}`,
          studentId: student.id,
          studentName: student.fullName,
          classLabel: sectionLabel,
          teacherId: classTeacher?.id || 'tch-1',
          teacherName: classTeacher?.fullName || 'Class Teacher',
          date,
          timeSlot: slot,
          topic: topic.trim(),
          mode,
          status: 'Pending',
          createdAt: todayISO(),
        },
        ...(prev.studentMeetings || []),
      ],
    }));
    logActivity('PTM Slot Requested', `${student.fullName} requested ${mode} meeting on ${date}`);
    notify('Meeting request sent to Class Teacher.', 'success');
    setTopic('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <form onSubmit={handleRequestSlot} className={`${getCardClass(darkMode)} lg:col-span-5 p-5 space-y-4`}>
        <h2 className="text-base font-bold flex items-center gap-2">
          <Calendar className="w-4 h-4 text-[#139A8A]" /> Request Parent-Teacher Meeting
        </h2>
        <p className={`text-xs ${getMutedText(darkMode)}`}>
          With {classTeacher?.fullName || 'Class Teacher'} ({sectionLabel})
        </p>
        <div>
          <label className="block text-xs font-semibold mb-1">Preferred Date</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={`w-full px-3 py-2 text-xs rounded-[10px] border ${
              darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#CBD5E1]'
            }`}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Time Slot</label>
            <select
              value={slot}
              onChange={(e) => setSlot(e.target.value)}
              className={`w-full px-2.5 py-2 text-xs rounded-[10px] border ${
                darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#CBD5E1]'
              }`}
            >
              <option>09:30 AM – 09:45 AM</option>
              <option>10:00 AM – 10:15 AM</option>
              <option>10:30 AM – 10:45 AM</option>
              <option>11:30 AM – 11:45 AM</option>
              <option>01:00 PM – 01:15 PM</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Mode</label>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as 'In-Person' | 'Online')}
              className={`w-full px-2.5 py-2 text-xs rounded-[10px] border ${
                darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#CBD5E1]'
              }`}
            >
              <option value="In-Person">In-Person</option>
              <option value="Online">Online</option>
            </select>
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Discussion Topic</label>
          <textarea
            rows={3}
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g., Term result review, attendance or subject guidance..."
            className={`w-full px-3 py-2 text-sm rounded-[10px] border ${
              darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#CBD5E1]'
            }`}
          />
        </div>
        <button type="submit" className="w-full py-2.5 rounded-[10px] text-sm font-semibold bg-[#139A8A] text-white">
          Request Meeting Slot
        </button>
      </form>

      <div className="lg:col-span-7 space-y-5">
        <div className={`${getCardClass(darkMode)} p-5 space-y-3`}>
          <h3 className="text-sm font-bold">Upcoming Meetings ({upcoming.length})</h3>
          {upcoming.length === 0 ? (
            <p className={`text-xs ${getMutedText(darkMode)}`}>No upcoming meetings scheduled.</p>
          ) : (
            upcoming.map((m) => (
              <div key={m.id} className={`${getSubtleClass(darkMode)} p-3.5 flex flex-wrap items-start justify-between gap-2`}>
                <div>
                  <p className="text-sm font-bold">{m.topic}</p>
                  <p className={`text-xs ${getMutedText(darkMode)}`}>
                    {m.teacherName} &middot; {formatShortDate(m.date)} · {m.timeSlot} ({m.mode})
                  </p>
                  {m.remarks && <p className="text-[11px] text-[#139A8A] mt-1">{m.remarks}</p>}
                </div>
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeStyle(m.status === 'Confirmed' ? 'success' : 'warning', darkMode)}`}>
                  {m.status}
                </span>
              </div>
            ))
          )}
        </div>

        <div className={`${getCardClass(darkMode)} p-5 space-y-3`}>
          <h3 className="text-sm font-bold">Past Meetings ({past.length})</h3>
          {past.length === 0 ? (
            <p className={`text-xs ${getMutedText(darkMode)}`}>No past meetings on record.</p>
          ) : (
            past.map((m) => (
              <div key={m.id} className={`${getSubtleClass(darkMode)} p-3.5`}>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold">{m.topic}</p>
                  <span className={`text-[11px] tabular-nums ${getMutedText(darkMode)}`}>{formatShortDate(m.date)}</span>
                </div>
                <p className={`text-[11px] mt-0.5 ${getMutedText(darkMode)}`}>{m.remarks || 'Completed'}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
