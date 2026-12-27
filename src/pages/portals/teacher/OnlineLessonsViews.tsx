import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Hand,
  MessageSquare,
  Mic,
  MicOff,
  MonitorUp,
  PhoneOff,
  Plus,
  Send,
  Upload,
  UserMinus,
  Video,
  VideoOff,
  VolumeX,
} from 'lucide-react';
import { OnlineClassSession, StudentResourceItem, TeacherLessonPlan } from '../../../types/school';
import { todayISO } from '../../../utils/formatters';
import {
  formatShortDate,
  getCardClass,
  getMutedText,
  getStatusBadgeStyle,
  TeacherViewProps,
} from './types';

export const OnlineClassesView: React.FC<TeacherViewProps> = ({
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

  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState('');
  const [sectionKey, setSectionKey] = useState(assignedSections[0]?.key || '');
  const [subject, setSubject] = useState(assignedSections[0]?.subjects[0] || '');
  const [date, setDate] = useState(today);
  const [time, setTime] = useState('11:00');
  const [preJoinSession, setPreJoinSession] = useState<OnlineClassSession | null>(null);
  const [liveSession, setLiveSession] = useState<OnlineClassSession | null>(null);
  const [camOn, setCamOn] = useState(true);
  const [micOn, setMicOn] = useState(true);
  const [sharing, setSharing] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<{ sender: string; text: string; time: string }[]>([
    { sender: 'System', text: 'Live moderator room initialized.', time: 'Now' },
  ]);
  const [raisedHands, setRaisedHands] = useState<string[]>([]);
  const [mutedStudents, setMutedStudents] = useState<string[]>([]);
  const [recordingInput, setRecordingInput] = useState<Record<string, string>>({});

  const mySessions = db.onlineClasses.filter((oc) => oc.teacherId === teacher.id);
  const recordings = db.teacherOnlineRecordings || {};

  const handleSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    const sec = assignedSections.find((s) => s.key === sectionKey);
    if (!sec || !title.trim()) return;
    const roomCode = `CLS-${Math.floor(1000 + Math.random() * 9000)}`;
    const next: OnlineClassSession = {
      id: `oc-${Date.now()}`,
      title: title.trim(),
      classId: sec.classId,
      section: sec.section,
      subject: subject || sec.subjects[0] || 'General',
      teacherId: teacher.id,
      scheduledDate: date,
      scheduledTime: time,
      roomCode,
      status: 'Scheduled',
      joinedStudentIds: [],
    };
    setDb((prev) => ({
      ...prev,
      onlineClasses: [next, ...prev.onlineClasses],
    }));
    logActivity('Online Class Scheduled', `${teacher.fullName} scheduled "${next.title}" (${next.roomCode}).`);
    notify('Online class scheduled and visible in Student Portal.', 'success');
    setCreating(false);
    setTitle('');
  };

  const enterLiveRoom = (oc: OnlineClassSession) => {
    const classStudents = db.students
      .filter((s) => s.status === 'Active' && s.classId === oc.classId && (!oc.section || s.section === oc.section))
      .slice(0, 6);
    const joinedIds = oc.joinedStudentIds.length > 0 ? oc.joinedStudentIds : classStudents.map((s) => s.id);
    setDb((prev) => ({
      ...prev,
      onlineClasses: prev.onlineClasses.map((x) =>
        x.id === oc.id ? { ...x, status: 'Live', joinedStudentIds: joinedIds } : x
      ),
      teacherOnlineAttendees: { ...(prev.teacherOnlineAttendees || {}), [oc.id]: joinedIds },
    }));
    setLiveSession({ ...oc, status: 'Live', joinedStudentIds: joinedIds });
    setPreJoinSession(null);
    setRaisedHands(classStudents[0] ? [classStudents[0].id] : []);
    logActivity('Online Class Started', `${teacher.fullName} started live room ${oc.roomCode}.`);
  };

  const endLiveRoom = () => {
    if (!liveSession) return;
    setDb((prev) => ({
      ...prev,
      onlineClasses: prev.onlineClasses.map((x) =>
        x.id === liveSession.id ? { ...x, status: 'Ended' } : x
      ),
    }));
    logActivity('Online Class Ended', `${teacher.fullName} ended live room ${liveSession.roomCode}. Attendance auto-saved.`);
    notify('Live class ended and attendance auto-saved.', 'success');
    setLiveSession(null);
    setSharing(false);
  };

  const removeParticipant = (stuId: string) => {
    if (!liveSession) return;
    const nextIds = liveSession.joinedStudentIds.filter((id) => id !== stuId);
    setLiveSession({ ...liveSession, joinedStudentIds: nextIds });
    setDb((prev) => ({
      ...prev,
      onlineClasses: prev.onlineClasses.map((x) =>
        x.id === liveSession.id ? { ...x, joinedStudentIds: nextIds } : x
      ),
    }));
    notify('Participant removed from room.', 'info');
  };

  const saveRecording = (id: string) => {
    const url = (recordingInput[id] || '').trim();
    if (!url) return;
    setDb((prev) => ({
      ...prev,
      teacherOnlineRecordings: { ...(prev.teacherOnlineRecordings || {}), [id]: url },
    }));
    notify('Recording link saved for students.', 'success');
  };

  if (liveSession) {
    const participants = liveSession.joinedStudentIds
      .map((id) => db.students.find((s) => s.id === id))
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    return (
      <div className="space-y-4">
        <div className="rounded-2xl bg-[#3B469B] text-white p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-full bg-[#2E9E6B] text-white text-[10px] font-bold uppercase">
                  Live Moderator Room
                </span>
                <span className="text-xs text-white/75 tabular-nums">{liveSession.roomCode}</span>
              </div>
              <h3 className="text-lg font-bold mt-1">{liveSession.title}</h3>
              <p className="text-xs text-white/80">{liveSession.subject} &middot; {participants.length} joined</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setMutedStudents(participants.map((p) => p.id))}
                className="px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <VolumeX className="w-3.5 h-3.5" /> Mute all
              </button>
              <button
                type="button"
                onClick={() => setSharing((s) => !s)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                  sharing ? 'bg-[#4A55B5]' : 'bg-white/15 hover:bg-white/25'
                }`}
              >
                <MonitorUp className="w-3.5 h-3.5" /> {sharing ? 'Stop share' : 'Share screen'}
              </button>
              <button
                type="button"
                onClick={endLiveRoom}
                className="px-3.5 py-1.5 rounded-full bg-[#D4574B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <PhoneOff className="w-3.5 h-3.5" /> End meeting
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 rounded-xl bg-[#16294D] border border-white/10 p-6 min-h-[260px] flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs text-white/80">
                <span>{sharing ? 'Screen sharing active (live lecture board)' : 'Moderator stage preview'}</span>
                <span>{camOn ? 'Camera On' : 'Camera Off'} &middot; {micOn ? 'Mic On' : 'Mic Muted'}</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 my-4">
                {participants.map((p) => (
                  <div key={p.id} className="rounded-xl bg-white/10 border border-white/15 p-3 flex flex-col justify-between gap-2">
                    <div className="flex items-start justify-between gap-1">
                      <span className="text-xs font-semibold truncate">{p.fullName}</span>
                      {raisedHands.includes(p.id) && (
                        <Hand className="w-3.5 h-3.5 text-[#FBB03B] shrink-0" />
                      )}
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-white/70">
                      <span>{mutedStudents.includes(p.id) ? 'Muted' : 'Active'}</span>
                      <button
                        type="button"
                        onClick={() => removeParticipant(p.id)}
                        title="Remove participant"
                        className="hover:text-[#FCA5A5] cursor-pointer"
                      >
                        <UserMinus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setMicOn((m) => !m)}
                  className={`p-2.5 rounded-full cursor-pointer ${micOn ? 'bg-white/15' : 'bg-[#D4574B]'}`}
                >
                  {micOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setCamOn((c) => !c)}
                  className={`p-2.5 rounded-full cursor-pointer ${camOn ? 'bg-white/15' : 'bg-[#D4574B]'}`}
                >
                  {camOn ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Room Chat */}
            <div className="rounded-xl bg-white text-[#1B2140] p-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold mb-3">
                  <MessageSquare className="w-4 h-4 text-[#4A55B5]" />
                  <span>Class Chat &amp; Attendance</span>
                </div>
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {chatMessages.map((m, idx) => (
                    <div key={idx} className="rounded-lg bg-[#F6F7F9] px-3 py-2 text-xs">
                      <p className="font-semibold text-[#4A55B5]">{m.sender}</p>
                      <p className="mt-0.5">{m.text}</p>
                    </div>
                  ))}
                </div>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!chatInput.trim()) return;
                  setChatMessages((prev) => [
                    ...prev,
                    { sender: teacher.fullName, text: chatInput.trim(), time: 'Now' },
                  ]);
                  setChatInput('');
                }}
                className="flex gap-2 mt-3"
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Type message..."
                  className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-[#E3E8EE]"
                />
                <button type="submit" className="px-3 py-1.5 rounded-lg bg-[#4A55B5] text-white cursor-pointer">
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className={`${card} p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
        <div>
          <h3 className="text-sm font-bold">Online Classes &amp; Live Moderator Rooms</h3>
          <p className={`text-xs ${muted}`}>Schedules sync instantly with the Student Portal. Attendance auto-saves on exit.</p>
        </div>
        <button
          type="button"
          onClick={() => setCreating((v) => !v)}
          className="px-4 py-2 rounded-full bg-[#4A55B5] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Schedule Class
        </button>
      </div>

      {creating && (
        <form onSubmit={handleSchedule} className={`${card} p-5 space-y-3`}>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <select
              value={sectionKey}
              onChange={(e) => setSectionKey(e.target.value)}
              className={`px-3 py-2 text-xs rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`}
            >
              {assignedSections.map((s) => (
                <option key={s.key} value={s.key}>{s.label}</option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className={`px-3 py-2 text-xs rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`}
            />
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={`px-3 py-2 text-xs rounded-lg border tabular-nums ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`}
            />
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className={`px-3 py-2 text-xs rounded-lg border tabular-nums ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`}
            />
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              required
              placeholder="Session title (e.g., Chapter 4 Live Problem Solving)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={`flex-1 px-3 py-2 text-xs rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`}
            />
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#4A55B5] text-white text-xs font-semibold cursor-pointer">
              Save Session
            </button>
          </div>
        </form>
      )}

      {preJoinSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45">
          <div className={`${card} w-full max-w-md p-6 space-y-4 shadow-2xl`}>
            <h3 className="text-base font-bold">Pre-Join Camera &amp; Mic Check</h3>
            <p className={`text-xs ${muted}`}>{preJoinSession.title} &middot; Room {preJoinSession.roomCode}</p>
            <div className="rounded-xl bg-[#3B469B] text-white p-6 text-center space-y-3">
              <p className="text-xs text-white/80">
                {camOn ? 'Camera ready' : 'Camera muted'} &middot; {micOn ? 'Microphone ready' : 'Microphone muted'}
              </p>
              <div className="flex justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setMicOn((m) => !m)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                    micOn ? 'bg-white/15' : 'bg-[#D4574B]'
                  }`}
                >
                  {micOn ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />} Mic
                </button>
                <button
                  type="button"
                  onClick={() => setCamOn((c) => !c)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                    camOn ? 'bg-white/15' : 'bg-[#D4574B]'
                  }`}
                >
                  {camOn ? <Video className="w-3.5 h-3.5" /> : <VideoOff className="w-3.5 h-3.5" />} Cam
                </button>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPreJoinSession(null)}
                className="px-4 py-2 rounded-lg border border-[#E3E8EE] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => enterLiveRoom(preJoinSession)}
                className="px-4 py-2 rounded-lg bg-[#4A55B5] text-white text-xs font-semibold cursor-pointer"
              >
                Start Live Class
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {mySessions.length === 0 ? (
          <div className={`${card} p-8 text-center text-xs ${muted} md:col-span-2`}>
            No online classes scheduled yet. Click &ldquo;Schedule Class&rdquo; to create your first session.
          </div>
        ) : (
          mySessions.map((oc) => {
            const clsName = db.classes.find((c) => c.id === oc.classId)?.name || oc.classId;
            return (
              <div key={oc.id} className={`${card} p-5 space-y-3`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold">{oc.title}</h4>
                    <p className={`text-xs ${muted} mt-0.5`}>
                      {clsName} - {oc.section} &middot; {oc.subject}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getStatusBadgeStyle(
                      oc.status === 'Live' ? 'success' : oc.status === 'Ended' ? 'neutral' : 'indigo',
                      darkMode
                    )}`}
                  >
                    {oc.status}
                  </span>
                </div>
                <p className={`text-xs ${muted} tabular-nums`}>
                  {formatShortDate(oc.scheduledDate)} at {oc.scheduledTime} &middot; Room {oc.roomCode} &middot;{' '}
                  {oc.joinedStudentIds.length} joined
                </p>
                {oc.status !== 'Ended' ? (
                  <button
                    type="button"
                    onClick={() => setPreJoinSession(oc)}
                    className="px-4 py-1.5 rounded-full bg-[#4A55B5] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Video className="w-3.5 h-3.5" /> Start class
                  </button>
                ) : (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={recordingInput[oc.id] ?? recordings[oc.id] ?? ''}
                      onChange={(e) => setRecordingInput((p) => ({ ...p, [oc.id]: e.target.value }))}
                      placeholder="Paste recording link..."
                      className={`flex-1 px-2.5 py-1.5 text-xs rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`}
                    />
                    <button
                      type="button"
                      onClick={() => saveRecording(oc.id)}
                      className="px-3 py-1.5 rounded-lg border border-[#4A55B5]/40 text-[#4A55B5] text-xs font-semibold cursor-pointer"
                    >
                      Save
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export const LessonPlansResourcesView: React.FC<TeacherViewProps> = ({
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

  const [tab, setTab] = useState<'plans' | 'resources'>('plans');
  const [topic, setTopic] = useState('');
  const [sectionKey, setSectionKey] = useState(assignedSections[0]?.key || '');
  const [subject, setSubject] = useState(assignedSections[0]?.subjects[0] || '');
  const [periodType, setPeriodType] = useState<'Weekly' | 'Monthly'>('Weekly');
  const [syllabusPct, setSyllabusPct] = useState(65);

  const [resTitle, setResTitle] = useState('');
  const [resType, setResType] = useState<StudentResourceItem['type']>('Notes');
  const [resUrl, setResUrl] = useState('');
  const [resDesc, setResDesc] = useState('');

  const myPlans = (db.teacherLessonPlans || []).filter((p) => p.teacherId === teacher.id);
  const myResources = (db.studentResources || []).filter((r) => r.uploadedBy === teacher.fullName);

  const avgSyllabus =
    myPlans.length > 0
      ? Math.round(myPlans.reduce((acc, p) => acc + p.syllabusPct, 0) / myPlans.length)
      : 0;

  const handleAddPlan = (e: React.FormEvent) => {
    e.preventDefault();
    const sec = assignedSections.find((s) => s.key === sectionKey);
    if (!sec || !topic.trim()) return;
    const plan: TeacherLessonPlan = {
      id: `lp-${Date.now()}`,
      teacherId: teacher.id,
      classId: sec.classId,
      section: sec.section,
      subject: subject || sec.subjects[0] || 'General',
      weekLabel: periodType === 'Weekly' ? 'Current Week' : 'Monthly Plan',
      periodType,
      topic: topic.trim(),
      objectives: 'Aligned with term syllabus milestones.',
      syllabusPct: Number(syllabusPct) || 50,
      status: 'Planned',
      approvalStatus: 'Draft',
      updatedAt: today,
    };
    setDb((prev) => ({
      ...prev,
      teacherLessonPlans: [plan, ...(prev.teacherLessonPlans || [])],
    }));
    logActivity('Lesson Plan Added', `${teacher.fullName} added lesson plan "${plan.topic}".`);
    notify('Lesson plan added.', 'success');
    setTopic('');
  };

  const handleSendForApproval = (planId: string) => {
    setDb((prev) => ({
      ...prev,
      teacherLessonPlans: (prev.teacherLessonPlans || []).map((p) =>
        p.id === planId ? { ...p, approvalStatus: 'Pending Approval' } : p
      ),
    }));
    notify('Lesson plan sent to Admin for approval.', 'success');
  };

  const handleAddResource = (e: React.FormEvent) => {
    e.preventDefault();
    const sec = assignedSections.find((s) => s.key === sectionKey);
    if (!sec || !resTitle.trim()) return;
    const item: StudentResourceItem = {
      id: `res-${Date.now()}`,
      classId: sec.classId,
      section: sec.section,
      subject: subject || sec.subjects[0] || 'General',
      title: resTitle.trim(),
      type: resType,
      url: resUrl.trim(),
      description: resDesc.trim() || `${resType} uploaded for ${sec.label}.`,
      uploadedBy: teacher.fullName,
      uploadedAt: today,
      sizeLabel: resUrl.trim() ? 'Link' : 'PDF',
    };
    setDb((prev) => ({
      ...prev,
      studentResources: [item, ...(prev.studentResources || [])],
    }));
    logActivity('Resource Uploaded', `${teacher.fullName} uploaded "${item.title}" to Student Resource Library.`);
    notify('Resource shared to Student Portal.', 'success');
    setResTitle('');
    setResUrl('');
    setResDesc('');
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className={`${card} p-4`}>
          <p className={`text-xs font-semibold ${muted}`}>Average Syllabus Progress</p>
          <p className="text-3xl font-bold text-[#4A55B5] tabular-nums mt-1">{avgSyllabus}%</p>
        </div>
        <div className={`${card} p-4`}>
          <p className={`text-xs font-semibold ${muted}`}>Lesson Plans</p>
          <p className="text-3xl font-bold tabular-nums mt-1">{myPlans.length}</p>
        </div>
        <div className={`${card} p-4`}>
          <p className={`text-xs font-semibold ${muted}`}>Shared Resources</p>
          <p className="text-3xl font-bold tabular-nums mt-1">{myResources.length}</p>
        </div>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab('plans')}
          className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
            tab === 'plans' ? 'bg-[#4A55B5] text-white' : darkMode ? 'bg-[#132645] text-[#CBD5E1]' : 'bg-white border border-[#E3E8EE] text-[#555E7B]'
          }`}
        >
          Lesson Plans
        </button>
        <button
          type="button"
          onClick={() => setTab('resources')}
          className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
            tab === 'resources' ? 'bg-[#4A55B5] text-white' : darkMode ? 'bg-[#132645] text-[#CBD5E1]' : 'bg-white border border-[#E3E8EE] text-[#555E7B]'
          }`}
        >
          Notes, Worksheets &amp; Videos
        </button>
      </div>

      {tab === 'plans' ? (
        <div className="space-y-4">
          <form onSubmit={handleAddPlan} className={`${card} p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end`}>
            <select value={sectionKey} onChange={(e) => setSectionKey(e.target.value)} className={`px-3 py-2 text-xs rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`}>
              {assignedSections.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
            <select value={periodType} onChange={(e) => setPeriodType(e.target.value as 'Weekly' | 'Monthly')} className={`px-3 py-2 text-xs rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`}>
              <option value="Weekly">Weekly</option>
              <option value="Monthly">Monthly</option>
            </select>
            <input type="text" required placeholder="Topic title" value={topic} onChange={(e) => setTopic(e.target.value)} className={`px-3 py-2 text-xs rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`} />
            <input type="number" min={0} max={100} value={syllabusPct} onChange={(e) => setSyllabusPct(Number(e.target.value))} placeholder="Syllabus %" className={`px-3 py-2 text-xs rounded-lg border tabular-nums ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`} />
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#4A55B5] text-white text-xs font-semibold cursor-pointer">Add Plan</button>
          </form>

          <div className="space-y-3">
            {myPlans.map((p) => {
              const clsName = db.classes.find((c) => c.id === p.classId)?.name || p.classId;
              return (
                <div key={p.id} className={`${card} p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <BookOpen className="w-4 h-4 text-[#4A55B5]" />
                      <p className="text-sm font-bold">{p.topic}</p>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getStatusBadgeStyle(p.status === 'Done' ? 'success' : p.status === 'Delayed' ? 'danger' : 'info', darkMode)}`}>
                        {p.status}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getStatusBadgeStyle(p.approvalStatus === 'Approved' ? 'success' : p.approvalStatus === 'Pending Approval' ? 'warning' : 'neutral', darkMode)}`}>
                        {p.approvalStatus}
                      </span>
                    </div>
                    <p className={`text-xs ${muted} mt-1 tabular-nums`}>
                      {clsName} - {p.section} &middot; {p.subject} &middot; {p.periodType} &middot; Syllabus: {p.syllabusPct}%
                    </p>
                  </div>
                  {p.approvalStatus === 'Draft' ? (
                    <button
                      type="button"
                      onClick={() => handleSendForApproval(p.id)}
                      className="px-3.5 py-1.5 rounded-full bg-[#4A55B5] text-white text-xs font-semibold shrink-0 cursor-pointer"
                    >
                      Send for Approval
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E754E]">
                      <CheckCircle2 className="w-3.5 h-3.5" /> {p.approvalStatus}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <form onSubmit={handleAddResource} className={`${card} p-5 space-y-3`}>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <select value={sectionKey} onChange={(e) => setSectionKey(e.target.value)} className={`px-3 py-2 text-xs rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`}>
                {assignedSections.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
              </select>
              <input type="text" placeholder="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} className={`px-3 py-2 text-xs rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`} />
              <select value={resType} onChange={(e) => setResType(e.target.value as StudentResourceItem['type'])} className={`px-3 py-2 text-xs rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`}>
                <option value="Notes">Notes</option>
                <option value="Worksheet">Worksheet</option>
                <option value="Syllabus">Syllabus</option>
                <option value="Video">Video</option>
              </select>
              <input type="text" required placeholder="Resource title" value={resTitle} onChange={(e) => setResTitle(e.target.value)} className={`px-3 py-2 text-xs rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input type="text" placeholder="Optional video/document URL" value={resUrl} onChange={(e) => setResUrl(e.target.value)} className={`px-3 py-2 text-xs rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`} />
              <input type="text" placeholder="Short description" value={resDesc} onChange={(e) => setResDesc(e.target.value)} className={`px-3 py-2 text-xs rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`} />
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#4A55B5] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" /> Share to Students
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {myResources.map((r) => (
              <div key={r.id} className={`${card} p-4 flex items-start justify-between gap-2`}>
                <div>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getStatusBadgeStyle('indigo', darkMode)}`}>{r.type}</span>
                  <p className="text-sm font-bold mt-1.5">{r.title}</p>
                  <p className={`text-xs ${muted} mt-0.5`}>{r.subject} &middot; {r.description}</p>
                </div>
                <span className={`text-[11px] ${muted} tabular-nums shrink-0`}>{formatShortDate(r.uploadedAt)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
