import React, { useState } from 'react';
import {
  Bell,
  CalendarClock,
  CheckCircle2,
  FileCheck2,
  MessageSquare,
  Plus,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { TeacherMessageItem, TeacherStudentRemark } from '../../../types/school';
import { todayISO } from '../../../utils/formatters';
import {
  formatShortDate,
  getCardClass,
  getMutedText,
  getStatusBadgeStyle,
  TeacherViewProps,
} from './types';

export const NoticesView: React.FC<TeacherViewProps> = ({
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
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState(assignedSections[0]?.classId || 'All');

  const visibleNotices = db.notices.filter(
    (n) =>
      n.audience === 'All' ||
      n.audience === 'Teachers' ||
      assignedSections.some((s) => s.classId === n.audience)
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    setDb((prev) => ({
      ...prev,
      notices: [
        {
          id: `tnot-${Date.now()}`,
          title: title.trim(),
          body: body.trim(),
          audience,
          scheduledFor: todayISO(),
          readCount: 1,
          createdAt: todayISO(),
        },
        ...prev.notices,
      ],
    }));
    logActivity('Class Notice Posted', `${teacher.fullName} posted notice "${title.trim()}".`);
    notify('Class notice published.', 'success');
    setTitle('');
    setBody('');
  };

  return (
    <div className="space-y-5">
      <form onSubmit={handleCreate} className={`${card} p-5 space-y-3`}>
        <div className="flex items-center gap-2">
          <Plus className="w-4 h-4 text-[#4A55B5]" />
          <h3 className="text-sm font-bold">Post Class Notice</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            required
            placeholder="Notice title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={`sm:col-span-2 px-3 py-2 text-xs rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`}
          />
          <select
            value={audience}
            onChange={(e) => setAudience(e.target.value)}
            className={`px-3 py-2 text-xs rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`}
          >
            {assignedSections.map((s) => (
              <option key={s.key} value={s.classId}>{s.label}</option>
            ))}
          </select>
        </div>
        <textarea
          rows={2}
          required
          placeholder="Message for students and guardians..."
          value={body}
          onChange={(e) => setBody(e.target.value)}
          className={`w-full px-3 py-2 text-xs rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`}
        />
        <div className="flex justify-end">
          <button type="submit" className="px-4 py-2 rounded-full bg-[#4A55B5] text-white text-xs font-semibold cursor-pointer">
            Publish Notice
          </button>
        </div>
      </form>

      <div className="space-y-3">
        {visibleNotices.length === 0 ? (
          <div className={`${card} p-8 text-center text-xs ${muted}`}>No notices available.</div>
        ) : (
          visibleNotices.map((n) => (
            <div key={n.id} className={`${card} p-4 sm:p-5`}>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Bell className="w-4 h-4 text-[#4A55B5] shrink-0" />
                  <h4 className="text-sm font-bold">{n.title}</h4>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getStatusBadgeStyle(n.audience === 'Teachers' ? 'indigo' : 'info', darkMode)}`}>
                  {n.audience === 'All' || n.audience === 'Teachers' ? n.audience : db.classes.find((c) => c.id === n.audience)?.name || 'Class'}
                </span>
              </div>
              <p className={`text-xs mt-2 leading-relaxed ${muted}`}>{n.body}</p>
              <p className={`text-[11px] ${muted} mt-2 tabular-nums`}>{formatShortDate(n.scheduledFor)}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export const MeetingsView: React.FC<TeacherViewProps> = ({
  db,
  setDb,
  teacher,
  darkMode,
  logActivity,
  notify,
}) => {
  const card = getCardClass(darkMode);
  const muted = getMutedText(darkMode);
  const ptmRequests = (db.studentMeetings || []).filter((m) => m.teacherId === teacher.id);

  const updatePtm = (id: string, status: 'Confirmed' | 'Cancelled', remarks: string) => {
    setDb((prev) => ({
      ...prev,
      studentMeetings: (prev.studentMeetings || []).map((m) =>
        m.id === id ? { ...m, status, remarks } : m
      ),
    }));
    logActivity('PTM Updated', `${teacher.fullName} marked PTM request ${status}.`);
    notify(`PTM marked ${status}.`, 'success');
  };

  return (
    <div className="space-y-5">
      <div className={`${card} p-5`}>
        <div className="flex items-center gap-2 mb-3">
          <CalendarClock className="w-4 h-4 text-[#4A55B5]" />
          <h3 className="text-sm font-bold">Parent-Teacher Meeting (PTM) Requests</h3>
        </div>
        {ptmRequests.length === 0 ? (
          <p className={`text-xs ${muted}`}>No PTM requests assigned to you right now.</p>
        ) : (
          <div className="space-y-3">
            {ptmRequests.map((m) => (
              <div key={m.id} className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${darkMode ? 'border-[#243B5E] bg-[#0F203B]' : 'border-[#E3E8EE] bg-[#F6F7F9]'}`}>
                <div>
                  <p className="text-sm font-bold">{m.studentName} <span className={`font-normal text-xs ${muted}`}>({m.classLabel})</span></p>
                  <p className={`text-xs ${muted} mt-0.5`}>{m.topic}</p>
                  <p className={`text-[11px] ${muted} tabular-nums mt-1`}>{formatShortDate(m.date)} &middot; {m.timeSlot} &middot; {m.mode}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getStatusBadgeStyle(m.status === 'Confirmed' ? 'success' : m.status === 'Cancelled' ? 'danger' : 'warning', darkMode)}`}>
                    {m.status}
                  </span>
                  {m.status === 'Pending' && (
                    <>
                      <button type="button" onClick={() => updatePtm(m.id, 'Confirmed', 'Approved by teacher.')} className="px-3 py-1 rounded-full bg-[#2E9E6B] text-white text-[11px] font-semibold cursor-pointer">
                        Approve
                      </button>
                      <button type="button" onClick={() => updatePtm(m.id, 'Cancelled', 'Please pick next available Friday slot.')} className="px-3 py-1 rounded-full border border-[#D9902F]/50 text-[#9A6216] text-[11px] font-semibold cursor-pointer">
                        Reschedule
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className={`${card} p-5`}>
        <h3 className="text-sm font-bold mb-3">Staff Meetings &amp; Minutes</h3>
        {db.meetings.length === 0 ? (
          <p className={`text-xs ${muted}`}>No staff meetings scheduled.</p>
        ) : (
          <div className="space-y-3">
            {db.meetings.map((m) => (
              <div key={m.id} className={`rounded-xl border p-4 ${darkMode ? 'border-[#243B5E] bg-[#0F203B]' : 'border-[#E3E8EE] bg-[#F6F7F9]'}`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold">{m.title}</p>
                    <p className={`text-xs ${muted} tabular-nums`}>{formatShortDate(m.date)} &middot; {m.time} &middot; {m.venue}</p>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getStatusBadgeStyle(m.status === 'Completed' ? 'success' : 'indigo', darkMode)}`}>
                    {m.status}
                  </span>
                </div>
                <p className={`text-xs mt-2 ${muted}`}><strong>Agenda:</strong> {m.agenda}</p>
                {m.minutes && <p className="text-xs mt-1"><strong>Minutes:</strong> {m.minutes}</p>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const MessagesView: React.FC<TeacherViewProps> = ({
  db,
  setDb,
  teacher,
  myStudents,
  darkMode,
  logActivity,
  notify,
  pendingMessageDraft,
  clearPendingMessageDraft,
}) => {
  const card = getCardClass(darkMode);
  const muted = getMutedText(darkMode);
  const [threadType, setThreadType] = useState<'Admin Office' | 'Parent'>('Parent');
  const [selectedStuId, setSelectedStuId] = useState(myStudents[0]?.id || '');
  const [text, setText] = useState(() => pendingMessageDraft || '');

  React.useEffect(() => {
    if (pendingMessageDraft) {
      setText(pendingMessageDraft);
      clearPendingMessageDraft?.();
    }
  }, [pendingMessageDraft, clearPendingMessageDraft]);

  const templates = [
    'Assalam o Alaikum, please ensure your child completes the pending homework before tomorrow.',
    'Well done! Your child showed strong participation and improvement in class this week.',
    'Kindly contact me or book a PTM slot to discuss recent attendance and classroom progress.',
  ];

  const myMsgs = (db.teacherMessages || []).filter((m) => m.teacherId === teacher.id);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    const stu = myStudents.find((s) => s.id === selectedStuId);
    const msg: TeacherMessageItem = {
      id: `tmsg-${Date.now()}`,
      teacherId: teacher.id,
      threadType,
      studentId: threadType === 'Parent' ? stu?.id : undefined,
      recipientLabel: threadType === 'Parent' ? `Parent of ${stu?.fullName || 'Student'}` : 'Admin Office',
      sender: 'teacher',
      senderName: teacher.fullName,
      text: text.trim(),
      timestamp: `${todayISO()} ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
      read: true,
    };
    setDb((prev) => ({
      ...prev,
      teacherMessages: [msg, ...(prev.teacherMessages || [])],
    }));
    logActivity('Teacher Message Sent', `${teacher.fullName} messaged ${msg.recipientLabel}.`);
    notify('Message sent.', 'success');
    setText('');
  };

  return (
    <div className="space-y-5">
      <form onSubmit={handleSend} className={`${card} p-5 space-y-3`}>
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-[#4A55B5]" />
          <h3 className="text-sm font-bold">New Message (Own Students&apos; Parents &amp; Admin Office)</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <select value={threadType} onChange={(e) => setThreadType(e.target.value as 'Admin Office' | 'Parent')} className={`px-3 py-2 text-xs rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`}>
            <option value="Parent">Parent of own student</option>
            <option value="Admin Office">Admin Office</option>
          </select>
          {threadType === 'Parent' && (
            <select value={selectedStuId} onChange={(e) => setSelectedStuId(e.target.value)} className={`px-3 py-2 text-xs rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`}>
              {myStudents.map((s) => (
                <option key={s.id} value={s.id}>{s.fullName} ({s.fatherName})</option>
              ))}
            </select>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {templates.map((tpl, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setText(tpl)}
              className="px-2.5 py-1 rounded-full border border-[#4A55B5]/30 text-[11px] font-medium text-[#4A55B5] hover:bg-[#EEF0FB] cursor-pointer"
            >
              Template {i + 1}
            </button>
          ))}
        </div>
        <textarea
          rows={3}
          required
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Write your message (note: fee reminders are managed exclusively by Admin)..."
          className={`w-full px-3 py-2 text-xs rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`}
        />
        <div className="flex justify-end">
          <button type="submit" className="px-4 py-2 rounded-full bg-[#4A55B5] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
            <Send className="w-3.5 h-3.5" /> Send Message
          </button>
        </div>
      </form>

      <div className={`${card} p-5 space-y-2.5`}>
        <h3 className="text-sm font-bold">Recent Threads</h3>
        {myMsgs.length === 0 ? (
          <p className={`text-xs ${muted}`}>No messages yet.</p>
        ) : (
          myMsgs.map((m) => (
            <div key={m.id} className={`rounded-xl border p-3.5 ${darkMode ? 'border-[#243B5E] bg-[#0F203B]' : 'border-[#E3E8EE] bg-[#F6F7F9]'}`}>
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold">{m.recipientLabel} &middot; <span className={`font-normal ${muted}`}>{m.senderName}</span></p>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getStatusBadgeStyle(m.threadType === 'Admin Office' ? 'indigo' : 'info', darkMode)}`}>
                  {m.threadType}
                </span>
              </div>
              <p className="text-xs mt-1.5">{m.text}</p>
              <p className={`text-[10px] ${muted} mt-1 tabular-nums`}>{m.timestamp}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export const StudentRemarksView: React.FC<TeacherViewProps> = ({
  db,
  setDb,
  teacher,
  homeroomSection,
  myStudents,
  darkMode,
  logActivity,
  notify,
}) => {
  const card = getCardClass(darkMode);
  const muted = getMutedText(darkMode);
  const studentPool = homeroomSection?.students || myStudents;
  const [stuId, setStuId] = useState(studentPool[0]?.id || '');
  const [category, setCategory] = useState<TeacherStudentRemark['category']>('Achievement');
  const [visibility, setVisibility] = useState<TeacherStudentRemark['visibility']>('Class teacher only');
  const [note, setNote] = useState('');

  const remarks = (db.teacherStudentRemarks || []).filter((r) => r.teacherId === teacher.id);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const stu = studentPool.find((s) => s.id === stuId);
    if (!stu || !note.trim()) return;
    const clsName = db.classes.find((c) => c.id === stu.classId)?.name || stu.classId;
    setDb((prev) => ({
      ...prev,
      teacherStudentRemarks: [
        {
          id: `rem-${Date.now()}`,
          teacherId: teacher.id,
          studentId: stu.id,
          studentName: stu.fullName,
          classId: stu.classId,
          classLabel: `${clsName} - ${stu.section}`,
          category,
          visibility,
          note: note.trim(),
          createdAt: todayISO(),
        },
        ...(prev.teacherStudentRemarks || []),
      ],
    }));
    logActivity('Student Remark Saved', `${teacher.fullName} added ${category} remark for ${stu.fullName} (${visibility}).`);
    notify('Remark saved.', 'success');
    setNote('');
  };

  return (
    <div className="space-y-5">
      <form onSubmit={handleAdd} className={`${card} p-5 space-y-3`}>
        <h3 className="text-sm font-bold">Add Student Remark</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select value={stuId} onChange={(e) => setStuId(e.target.value)} className={`px-3 py-2 text-xs rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`}>
            {studentPool.map((s) => <option key={s.id} value={s.id}>{s.fullName}</option>)}
          </select>
          <select value={category} onChange={(e) => setCategory(e.target.value as TeacherStudentRemark['category'])} className={`px-3 py-2 text-xs rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`}>
            <option value="Achievement">Achievement</option>
            <option value="Discipline">Discipline</option>
            <option value="Health">Health</option>
            <option value="Counselling">Counselling</option>
          </select>
          <select value={visibility} onChange={(e) => setVisibility(e.target.value as TeacherStudentRemark['visibility'])} className={`px-3 py-2 text-xs rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`}>
            <option value="Private">Private</option>
            <option value="Class teacher only">Class teacher only</option>
            <option value="Admin">Admin</option>
          </select>
        </div>
        <textarea rows={2} required placeholder="Enter observation note..." value={note} onChange={(e) => setNote(e.target.value)} className={`w-full px-3 py-2 text-xs rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`} />
        <div className="flex justify-end">
          <button type="submit" className="px-4 py-2 rounded-full bg-[#4A55B5] text-white text-xs font-semibold cursor-pointer">Save Remark</button>
        </div>
      </form>

      <div className="space-y-2.5">
        {remarks.map((r) => (
          <div key={r.id} className={`${card} p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2`}>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-bold">{r.studentName}</p>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getStatusBadgeStyle(r.category === 'Achievement' ? 'success' : r.category === 'Discipline' ? 'danger' : 'warning', darkMode)}`}>
                  {r.category}
                </span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${getStatusBadgeStyle('neutral', darkMode)}`}>
                  {r.visibility}
                </span>
              </div>
              <p className={`text-xs mt-1 ${muted}`}>{r.note}</p>
            </div>
            <span className={`text-[11px] ${muted} tabular-nums shrink-0`}>{formatShortDate(r.createdAt)}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const CertRequestsView: React.FC<TeacherViewProps> = ({
  db,
  setDb,
  teacher,
  myStudentIds,
  darkMode,
  logActivity,
  notify,
}) => {
  const card = getCardClass(darkMode);
  const muted = getMutedText(darkMode);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const recs = db.teacherCertRecommendations || {};
  const list = (db.studentCertRequests || []).filter((r) => myStudentIds.has(r.studentId) || myStudentIds.size === 0);

  const forward = (reqId: string, studentName: string) => {
    const note = (notes[reqId] || 'Recommended by class teacher. Conduct and attendance satisfactory.').trim();
    setDb((prev) => ({
      ...prev,
      teacherCertRecommendations: {
        ...(prev.teacherCertRecommendations || {}),
        [reqId]: {
          requestId: reqId,
          teacherId: teacher.id,
          teacherName: teacher.fullName,
          note,
          recommendedAt: todayISO(),
          forwardedToAdmin: true,
        },
      },
      studentCertRequests: (prev.studentCertRequests || []).map((c) =>
        c.id === reqId ? { ...c, remarks: `Teacher recommendation: ${note}`, updatedAt: todayISO() } : c
      ),
    }));
    logActivity('Certificate Recommendation Forwarded', `${teacher.fullName} forwarded ${studentName}'s certificate request to Admin.`);
    notify('Recommendation forwarded to Admin.', 'success');
  };

  return (
    <div className="space-y-4">
      {list.length === 0 ? (
        <div className={`${card} p-10 text-center space-y-2`}>
          <ShieldAlert className="w-7 h-7 text-[#64748B] mx-auto" />
          <p className={`text-xs ${muted}`}>No certificate requests from your assigned classes.</p>
        </div>
      ) : (
        list.map((c) => {
          const rec = recs[c.id];
          return (
            <div key={c.id} className={`${card} p-5 space-y-3`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileCheck2 className="w-4 h-4 text-[#4A55B5]" />
                  <div>
                    <p className="text-sm font-bold">{c.studentName} — {c.certType} Certificate</p>
                    <p className={`text-xs ${muted}`}>{c.classLabel} &middot; {c.copies} copy &middot; {c.reason}</p>
                  </div>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getStatusBadgeStyle(rec?.forwardedToAdmin ? 'success' : 'warning', darkMode)}`}>
                  {rec?.forwardedToAdmin ? 'Forwarded to Admin' : c.status}
                </span>
              </div>
              {rec?.forwardedToAdmin ? (
                <div className="flex items-center gap-1.5 text-xs text-[#1E754E] font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" /> {rec.note}
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={notes[c.id] || ''}
                    onChange={(e) => setNotes((p) => ({ ...p, [c.id]: e.target.value }))}
                    placeholder="Add recommendation note..."
                    className={`flex-1 px-3 py-1.5 text-xs rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`}
                  />
                  <button
                    type="button"
                    onClick={() => forward(c.id, c.studentName)}
                    className="px-4 py-1.5 rounded-full bg-[#4A55B5] text-white text-xs font-semibold shrink-0 cursor-pointer"
                  >
                    Forward to Admin
                  </button>
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
};
