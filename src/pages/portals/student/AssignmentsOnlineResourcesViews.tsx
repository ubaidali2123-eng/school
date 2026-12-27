import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Hand,
  MessageSquare,
  Mic,
  MicOff,
  Paperclip,
  Search,
  Send,
  Upload,
  Video,
  VideoOff,
} from 'lucide-react';
import { OnlineClassSession, StudentAssignment } from '../../../types/school';
import { todayISO } from '../../../utils/formatters';
import {
  formatShortDate,
  getCardClass,
  getMutedText,
  getStatusBadgeStyle,
  getSubtleClass,
  StudentViewProps,
} from './types';

/* -------------------------------------------------------------------------- */
/* 4) ASSIGNMENTS                                                             */
/* -------------------------------------------------------------------------- */
export const AssignmentsView: React.FC<StudentViewProps> = ({
  db,
  setDb,
  student,
  isUrdu,
  darkMode,
  logActivity,
  notify,
  pendingAssignmentId,
  clearPendingAssignment,
}) => {
  const today = todayISO();
  const [tab, setTab] = useState<'Pending' | 'Submitted' | 'Graded' | 'Overdue'>('Pending');
  const [selectedId, setSelectedId] = useState<string | null>(pendingAssignmentId || null);
  const [textAnswer, setTextAnswer] = useState('');
  const [pickedFile, setPickedFile] = useState<{ name: string; sizeLabel: string; dataUrl: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (pendingAssignmentId) {
      setSelectedId(pendingAssignmentId);
      clearPendingAssignment?.();
    }
  }, [pendingAssignmentId, clearPendingAssignment]);

  const myAssignments = useMemo(
    () =>
      (db.studentAssignments || []).filter(
        (a) => a.classId === student.classId && (!a.section || a.section === student.section)
      ),
    [db.studentAssignments, student.classId, student.section]
  );

  const getBucket = (a: StudentAssignment): 'Pending' | 'Submitted' | 'Graded' | 'Overdue' => {
    const sub = a.submissions?.[student.id];
    if (sub?.status === 'Graded') return 'Graded';
    if (sub) return 'Submitted';
    return a.dueDate < today ? 'Overdue' : 'Pending';
  };

  const counts = {
    Pending: myAssignments.filter((a) => getBucket(a) === 'Pending').length,
    Submitted: myAssignments.filter((a) => getBucket(a) === 'Submitted').length,
    Graded: myAssignments.filter((a) => getBucket(a) === 'Graded').length,
    Overdue: myAssignments.filter((a) => getBucket(a) === 'Overdue').length,
  };

  const visibleList = myAssignments.filter((a) => getBucket(a) === tab);
  const selected = myAssignments.find((a) => a.id === selectedId) || null;
  const selectedSub = selected?.submissions?.[student.id];

  const handleOpenDetail = (a: StudentAssignment) => {
    setSelectedId(a.id);
    const existing = a.submissions?.[student.id];
    setTextAnswer(existing?.textAnswer || '');
    setPickedFile(
      existing?.fileName
        ? {
            name: existing.fileName,
            sizeLabel: existing.fileSizeLabel || 'Uploaded',
            dataUrl: existing.fileDataUrl || '',
          }
        : null
    );
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const allowed = ['image/jpeg', 'image/png', 'application/pdf'];
    if (!allowed.includes(file.type)) {
      notify('Only JPG, PNG, or PDF files are allowed.', 'danger');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      notify('Maximum file size is 10 MB.', 'danger');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const sizeKb = file.size / 1024;
      setPickedFile({
        name: file.name,
        sizeLabel: sizeKb > 1024 ? `${(sizeKb / 1024).toFixed(1)} MB` : `${Math.round(sizeKb)} KB`,
        dataUrl: String(reader.result || ''),
      });
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitWork = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    if (!textAnswer.trim() && !pickedFile) {
      notify('Please add a written answer or attach a file before submitting.', 'warning');
      return;
    }
    const isLate = selected.dueDate < today;
    const stamp = new Date().toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });

    setDb((prev) => ({
      ...prev,
      studentAssignments: (prev.studentAssignments || []).map((a) =>
        a.id === selected.id
          ? {
              ...a,
              submissions: {
                ...(a.submissions || {}),
                [student.id]: {
                  submittedAt: stamp,
                  status: isLate ? 'Late' : 'Submitted',
                  textAnswer: textAnswer.trim(),
                  fileName: pickedFile?.name,
                  fileSizeLabel: pickedFile?.sizeLabel,
                  fileDataUrl: pickedFile?.dataUrl,
                },
              },
            }
          : a
      ),
    }));
    logActivity(
      isLate ? 'Late Assignment Submitted' : 'Assignment Submitted',
      `${student.fullName} submitted "${selected.title}" (${selected.subject})`
    );
    notify(
      isLate
        ? 'Assignment submitted and marked Late (past deadline).'
        : 'Assignment submitted successfully!',
      isLate ? 'warning' : 'success'
    );
    setTab('Submitted');
  };

  if (selected) {
    const canResubmit = !selectedSub || (selectedSub.status !== 'Graded' && selected.dueDate >= today);
    const isLateNow = selected.dueDate < today;
    return (
      <div className="space-y-5">
        <button
          type="button"
          onClick={() => setSelectedId(null)}
          className="text-xs font-semibold text-[#139A8A] hover:underline inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Assignments
        </button>

        <div className={`${getCardClass(darkMode)} p-5 sm:p-6 space-y-4`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeStyle('info', darkMode)}`}>
                {selected.subject}
              </span>
              <h2 className="text-xl font-bold mt-2">{selected.title}</h2>
              <p className={`text-xs mt-1 ${getMutedText(darkMode)}`}>
                Teacher: {selected.teacherName} &middot; Due: {formatShortDate(selected.dueDate)} &middot; Marks:{' '}
                <strong className="tabular-nums">{selected.totalMarks}</strong>
              </p>
            </div>
            <span
              className={`px-3 py-1 rounded-full text-xs font-bold ${getStatusBadgeStyle(
                selectedSub?.status === 'Graded'
                  ? 'success'
                  : selectedSub?.status === 'Late'
                  ? 'warning'
                  : selectedSub
                  ? 'info'
                  : isLateNow
                  ? 'danger'
                  : 'warning',
                darkMode
              )}`}
            >
              {selectedSub?.status || (isLateNow ? 'Overdue' : 'Pending')}
            </span>
          </div>

          <div className={`${getSubtleClass(darkMode)} p-4 text-sm leading-relaxed`}>
            <p className="text-xs font-bold uppercase tracking-wide mb-1.5 text-[#139A8A]">Instructions</p>
            <p>{selected.instructions}</p>
          </div>

          {selected.attachments.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-bold">Teacher Attachments</p>
              <div className="flex flex-wrap gap-2">
                {selected.attachments.map((att) => (
                  <button
                    key={att.name}
                    type="button"
                    onClick={() => notify(`Downloaded ${att.name}`, 'info')}
                    className={`${getSubtleClass(darkMode)} px-3 py-2 text-xs font-medium inline-flex items-center gap-2 hover:border-[#139A8A]`}
                  >
                    <Paperclip className="w-3.5 h-3.5 text-[#139A8A]" />
                    <span>{att.name}</span>
                    <span className={getMutedText(darkMode)}>({att.sizeLabel})</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Teacher Feedback after grading */}
          {selectedSub?.status === 'Graded' && (
            <div className="rounded-[12px] border border-[#BCE5D1] bg-[#E6F6EE] p-4 text-[#14323A] space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wide text-[#1E754E]">
                  Teacher Feedback &amp; Marks
                </p>
                <span className="text-sm font-bold tabular-nums text-[#1E754E]">
                  {selectedSub.marks} / {selected.totalMarks}
                </span>
              </div>
              <p className="text-sm">{selectedSub.feedback || 'Great job on your submission.'}</p>
              <p className="text-[11px] text-[#3E6553]">Graded on {selectedSub.gradedAt}</p>
            </div>
          )}

          {/* Submission Form */}
          <form onSubmit={handleSubmitWork} className="pt-3 border-t border-[#E3E8EE]/70 space-y-4">
            <h3 className="text-sm font-bold">
              {selectedSub ? 'Your Submission' : 'Submit Your Work'}
              {isLateNow && !selectedSub && (
                <span className="ml-2 text-xs font-semibold text-[#D4574B]">(Will be marked Late)</span>
              )}
            </h3>

            <div>
              <label className="block text-xs font-semibold mb-1.5">Written Answer / Notes</label>
              <textarea
                rows={4}
                disabled={!canResubmit}
                value={textAnswer}
                onChange={(e) => setTextAnswer(e.target.value)}
                placeholder="Write your response or add notes for your teacher..."
                className={`w-full px-3.5 py-2.5 text-sm rounded-[10px] border disabled:opacity-65 ${
                  darkMode
                    ? 'bg-[#0F203B] border-[#243B5E] text-white'
                    : 'bg-white border-[#CBD5E1] text-[#14323A]'
                }`}
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {canResubmit && (
                <>
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="px-3.5 py-2 rounded-[10px] text-xs font-semibold border border-[#CBD5E1] bg-white text-[#14323A] hover:bg-[#F6F7F9] inline-flex items-center gap-1.5"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#139A8A]" />
                    Upload File / Photo (JPG, PNG, PDF · max 10 MB)
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/jpeg,image/png,application/pdf"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </>
              )}
              {pickedFile && (
                <span className={`${getSubtleClass(darkMode)} px-3 py-1.5 text-xs font-medium inline-flex items-center gap-1.5`}>
                  <FileText className="w-3.5 h-3.5 text-[#139A8A]" />
                  {pickedFile.name} ({pickedFile.sizeLabel})
                </span>
              )}
            </div>

            {selectedSub && (
              <p className={`text-xs ${getMutedText(darkMode)}`}>
                Last submitted: {selectedSub.submittedAt}
              </p>
            )}

            {canResubmit && (
              <button
                type="submit"
                className="px-5 py-2.5 rounded-[10px] text-xs sm:text-sm font-semibold bg-[#139A8A] text-white hover:opacity-90 inline-flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                {selectedSub ? 'Resubmit Assignment' : 'Submit Assignment'}
              </button>
            )}
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className={`${getCardClass(darkMode)} p-4 flex flex-wrap items-center justify-between gap-3`}>
        <div className="flex flex-wrap gap-2">
          {(['Pending', 'Submitted', 'Graded', 'Overdue'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-3.5 py-2 rounded-[10px] text-xs font-semibold transition-colors inline-flex items-center gap-1.5 ${
                tab === t
                  ? 'bg-[#139A8A] text-white'
                  : darkMode
                  ? 'bg-[#0F203B] text-[#CBD5E1] hover:bg-[#193055]'
                  : 'bg-[#F6F7F9] text-[#14323A] hover:bg-[#E5F5F3]'
              }`}
            >
              {t}
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                  tab === t ? 'bg-white/25 text-white' : 'bg-white text-[#14323A]'
                }`}
              >
                {counts[t]}
              </span>
            </button>
          ))}
        </div>
        <p className={`text-xs ${getMutedText(darkMode)}`}>
          {isUrdu ? `کل ${myAssignments.length} اسائنمنٹس` : `${myAssignments.length} total assignments`}
        </p>
      </div>

      {visibleList.length === 0 ? (
        <div className={`${getCardClass(darkMode)} p-10 text-center`}>
          <p className="text-sm font-semibold">No {tab.toLowerCase()} assignments</p>
          <p className={`text-xs mt-1 ${getMutedText(darkMode)}`}>
            You’re all caught up in this category.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleList.map((a) => {
            const sub = a.submissions?.[student.id];
            return (
              <div key={a.id} className={`${getCardClass(darkMode)} p-5 flex flex-col justify-between gap-3`}>
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeStyle('info', darkMode)}`}>
                      {a.subject}
                    </span>
                    <span className={`text-xs font-bold tabular-nums ${getMutedText(darkMode)}`}>
                      {sub?.status === 'Graded' ? `${sub.marks}/${a.totalMarks} marks` : `${a.totalMarks} marks`}
                    </span>
                  </div>
                  <h3 className="text-sm sm:text-base font-bold mt-2">{a.title}</h3>
                  <p className={`text-xs mt-1 ${getMutedText(darkMode)}`}>
                    {a.teacherName} &middot; Due {formatShortDate(a.dueDate)}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[#E3E8EE]/60">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeStyle(
                      sub?.status === 'Graded'
                        ? 'success'
                        : sub?.status === 'Late'
                        ? 'warning'
                        : sub
                        ? 'info'
                        : a.dueDate < today
                        ? 'danger'
                        : 'warning',
                      darkMode
                    )}`}
                  >
                    {sub?.status || (a.dueDate < today ? 'Overdue' : 'Pending')}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleOpenDetail(a)}
                    className="px-3 py-1.5 rounded-[8px] text-xs font-semibold bg-[#0A7B66] text-white hover:bg-[#19305C]"
                  >
                    {sub?.status === 'Graded' ? 'View Feedback' : sub ? 'View / Edit' : 'Open & Submit'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 5) ONLINE CLASSES                                                          */
/* -------------------------------------------------------------------------- */
export const OnlineClassesView: React.FC<StudentViewProps> = ({
  db,
  setDb,
  student,
  sectionLabel,
  darkMode,
  logActivity,
  notify,
}) => {
  const [stage, setStage] = useState<'list' | 'prejoin' | 'live'>('list');
  const [activeClass, setActiveClass] = useState<OnlineClassSession | null>(null);
  const [camOn, setCamOn] = useState(true);
  const [micOn, setMicOn] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<{ sender: string; text: string; time: string }[]>([]);

  const myClasses = useMemo(
    () =>
      db.onlineClasses.filter(
        (o) => o.classId === student.classId && (!o.section || o.section === student.section)
      ),
    [db.onlineClasses, student.classId, student.section]
  );

  const upcoming = myClasses.filter((o) => o.status !== 'Ended');
  const past = myClasses.filter((o) => o.status === 'Ended');
  const attendedIds = new Set(db.studentOnlineAttendance?.[student.id] || []);

  const handleOpenPrejoin = (oc: OnlineClassSession) => {
    setActiveClass(oc);
    setHandRaised(false);
    setChatMessages([
      {
        sender: db.teachers.find((t) => t.id === oc.teacherId)?.fullName || 'Teacher',
        text: `Welcome to ${oc.title}! Please keep your microphone muted until called on.`,
        time: new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
      },
    ]);
    setStage('prejoin');
  };

  const handleEnterLiveRoom = () => {
    if (!activeClass) return;
    setDb((prev) => {
      const existing = prev.studentOnlineAttendance?.[student.id] || [];
      const nextAttIds = existing.includes(activeClass.id) ? existing : [...existing, activeClass.id];
      const nextClasses = prev.onlineClasses.map((o) =>
        o.id === activeClass.id && !o.joinedStudentIds.includes(student.id)
          ? { ...o, joinedStudentIds: [...o.joinedStudentIds, student.id] }
          : o
      );
      return {
        ...prev,
        onlineClasses: nextClasses,
        studentOnlineAttendance: {
          ...(prev.studentOnlineAttendance || {}),
          [student.id]: nextAttIds,
        },
      };
    });
    logActivity('Online Class Joined', `${student.fullName} joined "${activeClass.title}"`);
    notify('Attendance recorded for this online class.', 'success');
    setStage('live');
  };

  const sendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    setChatMessages((prev) => [
      ...prev,
      {
        sender: student.fullName,
        text: chatInput.trim(),
        time: new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
      },
    ]);
    setChatInput('');
  };

  if (stage === 'prejoin' && activeClass) {
    return (
      <div className="max-w-2xl mx-auto space-y-5">
        <button
          type="button"
          onClick={() => setStage('list')}
          className="text-xs font-semibold text-[#139A8A] hover:underline inline-flex items-center gap-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Online Classes
        </button>
        <div className={`${getCardClass(darkMode)} p-6 space-y-5`}>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#139A8A]">Pre-join Device Check</p>
            <h2 className="text-xl font-bold mt-1">{activeClass.title}</h2>
            <p className={`text-xs mt-0.5 ${getMutedText(darkMode)}`}>
              {activeClass.subject} &middot; {sectionLabel} &middot; Room Code: <strong className="tabular-nums">{activeClass.roomCode}</strong>
            </p>
          </div>
          <div className="rounded-[14px] bg-[#0A7B66] text-white h-56 flex flex-col items-center justify-center gap-2 relative overflow-hidden">
            {camOn ? (
              <>
                <div className="w-16 h-16 rounded-full bg-[#139A8A] text-white flex items-center justify-center text-xl font-bold">
                  {student.fullName.charAt(0)}
                </div>
                <p className="text-sm font-medium">Camera Preview Ready</p>
              </>
            ) : (
              <>
                <VideoOff className="w-8 h-8 text-[#94A3B8]" />
                <p className="text-xs text-[#CBD5E1]">Camera is turned off</p>
              </>
            )}
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-2">
              <button
                type="button"
                onClick={() => setMicOn((v) => !v)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 ${
                  micOn ? 'bg-[#139A8A] text-white' : 'bg-[#D4574B] text-white'
                }`}
              >
                {micOn ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
                {micOn ? 'Mic On' : 'Mic Off'}
              </button>
              <button
                type="button"
                onClick={() => setCamOn((v) => !v)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 ${
                  camOn ? 'bg-[#139A8A] text-white' : 'bg-[#D4574B] text-white'
                }`}
              >
                {camOn ? <Video className="w-3.5 h-3.5" /> : <VideoOff className="w-3.5 h-3.5" />}
                {camOn ? 'Cam On' : 'Cam Off'}
              </button>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className={`text-xs ${getMutedText(darkMode)}`}>
              Participant mode: screen sharing &amp; muting others are disabled. Chat and raise hand are enabled.
            </p>
            <button
              type="button"
              onClick={handleEnterLiveRoom}
              className="px-5 py-2.5 rounded-[10px] text-sm font-semibold bg-[#139A8A] text-white hover:opacity-90"
            >
              Join Class Now
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (stage === 'live' && activeClass) {
    const teacherName = db.teachers.find((t) => t.id === activeClass.teacherId)?.fullName || 'Teacher';
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 space-y-4">
          <div className="rounded-[14px] bg-[#0A7B66] text-white p-6 min-h-[340px] flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#2E9E6B] text-white">LIVE</span>
                <h2 className="text-lg font-bold mt-1">{activeClass.title}</h2>
                <p className="text-xs text-[#CBD5E1]">Host: {teacherName} · Participant View</p>
              </div>
              {handRaised && (
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#D9902F] text-white inline-flex items-center gap-1">
                  <Hand className="w-3.5 h-3.5" /> Hand Raised
                </span>
              )}
            </div>

            <div className="my-8 text-center space-y-2">
              <div className="w-20 h-20 mx-auto rounded-full bg-[#19305C] border-2 border-[#139A8A] flex items-center justify-center text-2xl font-bold">
                {teacherName.charAt(0)}
              </div>
              <p className="text-sm font-semibold">{teacherName} is presenting</p>
              <p className="text-xs text-[#94A3B8]">Attendance automatically marked for {student.fullName}</p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setMicOn((v) => !v)}
                className={`px-3.5 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 ${
                  micOn ? 'bg-[#139A8A]' : 'bg-[#334155]'
                }`}
              >
                {micOn ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
                {micOn ? 'Mute' : 'Unmute'}
              </button>
              <button
                type="button"
                onClick={() => setCamOn((v) => !v)}
                className={`px-3.5 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 ${
                  camOn ? 'bg-[#139A8A]' : 'bg-[#334155]'
                }`}
              >
                {camOn ? <Video className="w-3.5 h-3.5" /> : <VideoOff className="w-3.5 h-3.5" />}
                {camOn ? 'Stop Video' : 'Start Video'}
              </button>
              <button
                type="button"
                onClick={() => setHandRaised((v) => !v)}
                className={`px-3.5 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 ${
                  handRaised ? 'bg-[#D9902F]' : 'bg-[#334155]'
                }`}
              >
                <Hand className="w-3.5 h-3.5" /> {handRaised ? 'Lower Hand' : 'Raise Hand'}
              </button>
              <button
                type="button"
                onClick={() => setStage('list')}
                className="px-4 py-2 rounded-full text-xs font-semibold bg-[#D4574B] text-white"
              >
                Leave Class
              </button>
            </div>
          </div>
        </div>

        <div className={`${getCardClass(darkMode)} lg:col-span-4 flex flex-col h-[340px]`}>
          <div className="px-4 py-3 border-b border-[#E3E8EE]/70 flex items-center gap-2 text-sm font-bold">
            <MessageSquare className="w-4 h-4 text-[#139A8A]" /> Class Chat
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-2.5 text-xs">
            {chatMessages.map((m, i) => (
              <div key={i} className={`${getSubtleClass(darkMode)} p-2.5`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold">{m.sender}</span>
                  <span className={`text-[10px] ${getMutedText(darkMode)}`}>{m.time}</span>
                </div>
                <p className="mt-0.5">{m.text}</p>
              </div>
            ))}
          </div>
          <form onSubmit={sendChat} className="p-2.5 border-t border-[#E3E8EE]/70 flex gap-2">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ask a question..."
              className={`flex-1 px-3 py-1.5 text-xs rounded-[8px] border ${
                darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-[#F6F7F9] border-[#CBD5E1]'
              }`}
            />
            <button type="submit" className="px-3 py-1.5 rounded-[8px] bg-[#139A8A] text-white">
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className={`${getCardClass(darkMode)} p-5 space-y-4`}>
        <h2 className="text-base font-bold">Upcoming &amp; Live Online Classes</h2>
        {upcoming.length === 0 ? (
          <p className={`text-xs py-6 text-center ${getMutedText(darkMode)}`}>
            No upcoming online classes scheduled for {sectionLabel}.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {upcoming.map((oc) => (
              <div key={oc.id} className={`${getSubtleClass(darkMode)} p-4 space-y-3`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold">{oc.title}</p>
                    <p className={`text-xs mt-0.5 ${getMutedText(darkMode)}`}>
                      {oc.subject} &middot; {oc.scheduledDate} at {oc.scheduledTime}
                    </p>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeStyle(oc.status === 'Live' ? 'success' : 'info', darkMode)}`}>
                    {oc.status}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-[11px] ${getMutedText(darkMode)}`}>
                    {attendedIds.has(oc.id) ? '✓ Attendance marked' : 'Join opens 10 mins before start'}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleOpenPrejoin(oc)}
                    className="px-3.5 py-1.5 rounded-[8px] text-xs font-semibold bg-[#139A8A] text-white hover:opacity-90"
                  >
                    Join Class
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className={`${getCardClass(darkMode)} p-5 space-y-3`}>
        <h2 className="text-base font-bold">Past Classes &amp; Recordings</h2>
        {past.length === 0 ? (
          <p className={`text-xs py-4 ${getMutedText(darkMode)}`}>
            Recorded lessons and notes from completed sessions will appear here.
          </p>
        ) : (
          <div className="space-y-2.5">
            {past.map((oc) => (
              <div key={oc.id} className={`${getSubtleClass(darkMode)} p-3.5 flex flex-wrap items-center justify-between gap-3`}>
                <div>
                  <p className="text-sm font-semibold">{oc.title}</p>
                  <p className={`text-xs ${getMutedText(darkMode)}`}>{oc.subject} · {oc.scheduledDate}</p>
                </div>
                <button
                  type="button"
                  onClick={() => notify(`Opening notes for ${oc.title}`, 'info')}
                  className="px-3 py-1.5 rounded-[8px] text-xs font-semibold border border-[#CBD5E1] bg-white text-[#14323A]"
                >
                  View Notes &amp; Recording
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 6) RESOURCE LIBRARY                                                        */
/* -------------------------------------------------------------------------- */
export const ResourceLibraryView: React.FC<StudentViewProps> = ({
  db,
  student,
  darkMode,
  notify,
}) => {
  const [query, setQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');

  const allResources = useMemo(
    () =>
      (db.studentResources || []).filter(
        (r) => r.classId === student.classId && (!r.section || r.section === student.section)
      ),
    [db.studentResources, student.classId, student.section]
  );

  const subjects = ['All', ...Array.from(new Set(allResources.map((r) => r.subject)))];
  const filtered = allResources.filter((r) => {
    const matchQ =
      !query.trim() ||
      r.title.toLowerCase().includes(query.toLowerCase()) ||
      r.description.toLowerCase().includes(query.toLowerCase()) ||
      r.subject.toLowerCase().includes(query.toLowerCase());
    const matchS = subjectFilter === 'All' || r.subject === subjectFilter;
    const matchT = typeFilter === 'All' || r.type === typeFilter;
    return matchQ && matchS && matchT;
  });

  const recentlyAdded = [...allResources]
    .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt))
    .slice(0, 3);

  return (
    <div className="space-y-5">
      {/* Recently Added */}
      <div className={`${getCardClass(darkMode)} p-5 space-y-3`}>
        <h2 className="text-sm font-bold flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-[#139A8A]" /> Recently Added
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {recentlyAdded.map((r) => (
            <div key={r.id} className={`${getSubtleClass(darkMode)} p-3.5 space-y-1.5`}>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getStatusBadgeStyle('info', darkMode)}`}>
                {r.type} · {r.subject}
              </span>
              <p className="text-xs font-bold leading-snug">{r.title}</p>
              <p className={`text-[11px] ${getMutedText(darkMode)}`}>Added {formatShortDate(r.uploadedAt)}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Filters */}
      <div className={`${getCardClass(darkMode)} p-4 flex flex-wrap items-center gap-3`}>
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search notes, syllabus, worksheets..."
            className={`w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded-[10px] border ${
              darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-[#F6F7F9] border-[#CBD5E1]'
            }`}
          />
        </div>
        <select
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value)}
          className={`px-3 py-2 text-xs font-semibold rounded-[10px] border ${
            darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#CBD5E1]'
          }`}
        >
          {subjects.map((s) => (
            <option key={s} value={s}>{s === 'All' ? 'All Subjects' : s}</option>
          ))}
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className={`px-3 py-2 text-xs font-semibold rounded-[10px] border ${
            darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#CBD5E1]'
          }`}
        >
          {['All', 'Notes', 'Syllabus', 'Worksheet', 'Video'].map((t) => (
            <option key={t} value={t}>{t === 'All' ? 'All Types' : t}</option>
          ))}
        </select>
      </div>

      {/* Resource List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.length === 0 ? (
          <div className={`${getCardClass(darkMode)} md:col-span-2 p-8 text-center text-xs ${getMutedText(darkMode)}`}>
            No study resources match your search.
          </div>
        ) : (
          filtered.map((r) => (
            <div key={r.id} className={`${getCardClass(darkMode)} p-5 flex flex-col justify-between gap-3`}>
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeStyle(r.type === 'Video' ? 'warning' : 'success', darkMode)}`}>
                    {r.type}
                  </span>
                  <span className={`text-[11px] ${getMutedText(darkMode)}`}>{r.sizeLabel}</span>
                </div>
                <h3 className="text-sm font-bold mt-2">{r.title}</h3>
                <p className={`text-xs mt-1 ${getMutedText(darkMode)}`}>{r.description}</p>
                <p className={`text-[11px] mt-1.5 ${getMutedText(darkMode)}`}>
                  {r.subject} &middot; {r.uploadedBy} &middot; {formatShortDate(r.uploadedAt)}
                </p>
              </div>
              <div className="flex justify-end">
                {r.type === 'Video' ? (
                  <button
                    type="button"
                    onClick={() => notify(`Video link ready: ${r.title}`, 'info')}
                    className="px-3.5 py-1.5 rounded-[8px] text-xs font-semibold bg-[#0A7B66] text-white inline-flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Open Video
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => notify(`Downloaded ${r.fileName || r.title}`, 'success')}
                    className="px-3.5 py-1.5 rounded-[8px] text-xs font-semibold bg-[#139A8A] text-white inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" /> Download
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
