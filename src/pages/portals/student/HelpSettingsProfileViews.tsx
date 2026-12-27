import React, { useRef, useState } from 'react';
import {
  Camera,
  Download,
  Lock,
  Mic,
  MicOff,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { computeGradeAndGPA, todayISO } from '../../../utils/formatters';
import {
  getCardClass,
  getMutedText,
  getStatusBadgeStyle,
  getSubtleClass,
  StudentViewProps,
} from './types';
import { ConsentAndDataLockCards } from '../../../shared/missed-scan/MissedScanModule';

/* -------------------------------------------------------------------------- */
/* 15) AI STUDY ASSISTANT                                                     */
/* -------------------------------------------------------------------------- */
export const AiStudyAssistantView: React.FC<StudentViewProps> = ({
  db,
  setDb,
  student,
  sectionLabel,
  currentAcademicYear,
  isUrdu,
  darkMode,
  logActivity,
  notify,
}) => {
  const [messages, setMessages] = useState<{ id: string; role: 'user' | 'assistant'; text: string; leaveDraft?: string }[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: `Assalam o Alaikum ${student.fullName}! I am your AI Study Assistant. I can explain syllabus topics, create revision quizzes, build a study timetable, summarize your own attendance & marks, or draft a leave application for you. I will guide you step-by-step instead of handing out direct answers for graded assignments.`,
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);

  const myAtt = db.studentAttendance.filter((a) => a.studentId === student.id);
  const attPct = myAtt.length
    ? (myAtt.filter((a) => a.status === 'Present' || a.status === 'Late').length / myAtt.length) * 100
    : 100;
  const pubIds = new Set(db.exams.filter((e) => e.status === 'Published').map((e) => e.id));
  const myMarks = db.examMarks.filter((m) => m.studentId === student.id && pubIds.has(m.examId));
  const totalObt = myMarks.reduce((s, m) => s + m.obtainedMarks, 0);
  const totalMax = myMarks.reduce((s, m) => s + m.totalMarks, 0);
  const avgPct = totalMax ? (totalObt / totalMax) * 100 : 0;

  const startVoice = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      notify('Voice input is not supported in this browser.', 'warning');
      return;
    }
    const rec = new SR();
    rec.lang = isUrdu ? 'ur-PK' : 'en-US';
    rec.onstart = () => setListening(true);
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    rec.onresult = (ev: any) => {
      const txt = ev.results?.[0]?.[0]?.transcript;
      if (txt) setInput((prev) => `${prev} ${txt}`.trim());
    };
    rec.start();
  };

  const confirmLeaveDraft = (draft: string) => {
    const today = todayISO();
    setDb((prev) => ({
      ...prev,
      leaveRequests: [
        {
          id: `lr-${Date.now()}`,
          requesterType: 'Parent',
          requesterId: student.id,
          requesterName: student.fullName,
          subLabel: sectionLabel,
          leaveType: 'Student Chhutti',
          fromDate: today,
          toDate: today,
          days: 1,
          reason: draft,
          academicYearId: currentAcademicYear?.id || 'ay-2026',
          status: 'Pending',
          createdAt: today,
        },
        ...prev.leaveRequests,
      ],
    }));
    logActivity('AI-Drafted Leave Submitted', `${student.fullName} confirmed & sent leave application`);
    notify('Leave application sent to Admin & Class Teacher!', 'success');
  };

  const sendPrompt = async (raw: string) => {
    const text = raw.trim();
    if (!text || loading) return;
    setInput('');
    const next = [...messages, { id: `u-${Date.now()}`, role: 'user' as const, text }];
    setMessages(next);
    setLoading(true);

    // Check if user requested a leave application draft
    const wantsLeave = /leave|chhutti|sick|absent/i.test(text);
    const localDraft = wantsLeave
      ? `Respected Principal / Class Teacher, kindly grant ${student.fullName} (${sectionLabel}, Roll #${student.rollNo}) one day of leave today due to health/personal reasons. Thank you.`
      : undefined;

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: next.map((m) => ({ role: m.role, content: m.text })),
          schoolContext: {
            role: 'Student Study Tutor',
            studentName: student.fullName,
            classLabel: sectionLabel,
            attendanceRate: `${attPct.toFixed(1)}%`,
            averageMarks: totalMax ? `${avgPct.toFixed(1)}% (${computeGradeAndGPA(avgPct).grade})` : 'Not yet published',
            rules:
              'Answer ONLY using this student’s own data. Never share other students’ data. Explain concepts and give hints, never direct final answers for graded assignments.',
          },
        }),
      });
      const data = await res.json().catch(() => ({}));
      const reply = res.ok && data?.reply
        ? String(data.reply)
        : wantsLeave
        ? 'I prepared a leave application draft below. Review it carefully and click "Confirm & Send" to submit it.'
        : /attendance|hazri/i.test(text)
        ? `Your attendance rate is currently ${attPct.toFixed(1)}% across ${myAtt.length} recorded days. Keep it above 75% to stay on track!`
        : /marks|result|gpa|grade/i.test(text)
        ? `Across your published exams, your overall score is ${avgPct.toFixed(1)}% (${computeGradeAndGPA(avgPct).grade}, GPA ${computeGradeAndGPA(avgPct).gpa.toFixed(2)}). Would you like a revision plan for your lowest-scoring subject?`
        : /quiz|revision|test/i.test(text)
        ? `Here is a quick 3-question revision check:\n1. What is the first step when isolating x in 2x + 5 = 15?\n2. Name two key organs of the human digestive system and their roles.\n3. Convert "The teacher praised the class" into passive voice.\nReply with your attempt and I will guide you!`
        : `Great question! Here is how to break it down step by step:\n1. Identify the core rule or definition from your textbook.\n2. Work through one simple example first.\n3. Check your units or grammar carefully.\n(Tip: Ask me to explain a specific topic or generate a practice quiz!)`;

      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: 'assistant', text: reply, leaveDraft: localDraft },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text:
            localDraft
              ? 'Here is a draft leave application. Click "Confirm & Send" below when ready.'
              : `Your attendance is ${attPct.toFixed(1)}% and your published exam average is ${avgPct.toFixed(1)}%. Ask me for a revision quiz or study plan anytime!`,
          leaveDraft: localDraft,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`${getCardClass(darkMode)} flex flex-col h-[580px] overflow-hidden`}>
      <div className="px-5 py-3.5 border-b border-[#E3E8EE]/70 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-full bg-[#E5F5F3] text-[#139A8A] flex items-center justify-center">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <p className="text-sm font-bold">AI Study Assistant</p>
            <p className={`text-[11px] ${getMutedText(darkMode)}`}>
              Private to {student.fullName} · Explains concepts, never gives direct graded answers
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMessages(messages.slice(0, 1))}
          className="px-2.5 py-1 rounded-[8px] text-xs font-semibold border border-[#E3E8EE] inline-flex items-center gap-1"
        >
          <Trash2 className="w-3.5 h-3.5" /> Clear
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map((m) => {
          const isMe = m.role === 'user';
          return (
            <div key={m.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[85%] rounded-[14px] px-4 py-2.5 text-xs sm:text-sm space-y-2 ${
                  isMe
                    ? 'bg-[#139A8A] text-white'
                    : darkMode
                    ? 'bg-[#0F203B] text-[#F1F5F9] border border-[#243B5E]'
                    : 'bg-[#F6F7F9] text-[#14323A] border border-[#E3E8EE]'
                }`}
              >
                <p className="whitespace-pre-wrap leading-relaxed">{m.text}</p>
                {m.leaveDraft && (
                  <div className="rounded-[10px] bg-white text-[#14323A] border border-[#BCE5D1] p-3 space-y-2">
                    <p className="text-[11px] font-bold text-[#139A8A] uppercase">Draft Leave Application</p>
                    <p className="text-xs italic">{m.leaveDraft}</p>
                    <button
                      type="button"
                      onClick={() => confirmLeaveDraft(m.leaveDraft!)}
                      className="px-3 py-1.5 rounded-[8px] text-xs font-semibold bg-[#139A8A] text-white"
                    >
                      Confirm &amp; Send to School
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
        {loading && <p className={`text-xs ${getMutedText(darkMode)}`}>Thinking...</p>}
      </div>

      <div className="px-4 py-2 border-t border-[#E3E8EE]/70 flex gap-2 overflow-x-auto">
        {[
          'Summarize my marks & attendance',
          'Make a 3-question revision quiz',
          'Help me plan my study week',
          'Draft a sick leave application',
        ].map((chip) => (
          <button
            key={chip}
            type="button"
            onClick={() => sendPrompt(chip)}
            className="px-3 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap border border-[#B8E3DD] text-[#139A8A] hover:bg-[#E5F5F3]"
          >
            {chip}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendPrompt(input);
        }}
        className="p-3.5 border-t border-[#E3E8EE]/70 flex items-center gap-2"
      >
        <button
          type="button"
          onClick={startVoice}
          title="Voice input (English / Urdu)"
          className={`p-2.5 rounded-[10px] border ${
            listening ? 'bg-[#D4574B] text-white border-[#D4574B]' : 'border-[#CBD5E1] text-[#14323A] bg-white'
          }`}
        >
          {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
        </button>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={isUrdu ? 'سوال پوچھیں یا مائیک استعمال کریں...' : 'Ask about syllabus topics, study plans, or leave draft...'}
          className={`flex-1 px-3.5 py-2 text-sm rounded-[10px] border ${
            darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-[#F6F7F9] border-[#CBD5E1]'
          }`}
        />
        <button
          type="submit"
          disabled={loading}
          className="px-4 py-2 rounded-[10px] bg-[#0A7B66] text-white text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <Send className="w-3.5 h-3.5" /> Send
        </button>
      </form>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 16) SETTINGS & PRIVACY                                                     */
/* -------------------------------------------------------------------------- */
export const SettingsPrivacyView: React.FC<
  StudentViewProps & { setUiLanguage: (l: 'en' | 'ur') => void; toggleDarkMode: () => void }
> = ({ db, setDb, student, isUrdu, darkMode, setUiLanguage, toggleDarkMode, logActivity, notify }) => {
  const prefs = db.studentPortalPrefs?.[student.id] || {
    inAppAlerts: true,
    smsAlerts: true,
    whatsappAlerts: false,
    activeSessions: [],
  };
  const [newPassword, setNewPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');

  const updatePref = (patch: Partial<typeof prefs>) => {
    setDb((prev) => ({
      ...prev,
      studentPortalPrefs: {
        ...(prev.studentPortalPrefs || {}),
        [student.id]: { ...prefs, ...patch },
      },
    }));
  };

  const handlePasswordChange = (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      notify('Password must be at least 6 characters.', 'warning');
      return;
    }
    if (newPassword !== confirmPw) {
      notify('Passwords do not match.', 'danger');
      return;
    }
    setDb((prev) => ({
      ...prev,
      students: prev.students.map((st) => (st.id === student.id ? { ...st, password: newPassword } : st)),
    }));
    logActivity('Student Password Changed', `${student.fullName} updated portal password`);
    notify('Password updated successfully.', 'success');
    setNewPassword('');
    setConfirmPw('');
  };

  const handleWithdrawConsent = () => {
    setDb((prev) => ({
      ...prev,
      students: prev.students.map((st) =>
        st.id === student.id
          ? { ...st, parentConsent: false, parentConsentDate: '', faceDescriptor: undefined, faceEnrolledAt: undefined }
          : st
      ),
    }));
    logActivity('Biometric Consent Withdrawn', `${student.fullName} withdrew face/QR consent and cleared face data`);
    notify('Consent withdrawn and face recognition vector removed.', 'warning');
  };

  const handleDownloadData = () => {
    const summary = {
      student: {
        fullName: student.fullName,
        admissionNo: student.admissionNo,
        rollNo: student.rollNo,
        fatherName: student.fatherName,
      },
      attendanceCount: db.studentAttendance.filter((a) => a.studentId === student.id).length,
      vouchersCount: db.fees.filter((f) => f.studentId === student.id).length,
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(summary, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `my_school_data_${student.admissionNo}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Data summary downloaded.', 'success');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <div className={`${getCardClass(darkMode)} p-5 space-y-4`}>
        <h2 className="text-base font-bold">Display &amp; Alerts</h2>
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">Language</span>
          <div className="inline-flex gap-1.5">
            <button
              type="button"
              onClick={() => setUiLanguage('en')}
              className={`px-3 py-1 rounded-[8px] text-xs font-semibold border ${!isUrdu ? 'bg-[#139A8A] text-white border-[#139A8A]' : 'bg-white text-[#14323A] border-[#CBD5E1]'}`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setUiLanguage('ur')}
              className={`px-3 py-1 rounded-[8px] text-xs font-semibold border font-urdu ${isUrdu ? 'bg-[#139A8A] text-white border-[#139A8A]' : 'bg-white text-[#14323A] border-[#CBD5E1]'}`}
            >
              اردو
            </button>
          </div>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">Dark Mode</span>
          <button
            type="button"
            onClick={toggleDarkMode}
            className="px-3 py-1.5 rounded-[8px] text-xs font-semibold border border-[#CBD5E1] bg-white text-[#14323A]"
          >
            {darkMode ? 'Dark On' : 'Light On'}
          </button>
        </div>
        <div className="pt-3 border-t border-[#E3E8EE]/70 space-y-2.5 text-sm">
          <p className="text-xs font-bold uppercase text-[#139A8A]">Notification Preferences</p>
          {[
            { key: 'inAppAlerts' as const, label: 'In-app Alerts & Bell' },
            { key: 'smsAlerts' as const, label: 'SMS Alerts (mock)' },
            { key: 'whatsappAlerts' as const, label: 'WhatsApp Alerts (mock)' },
          ].map((opt) => (
            <label key={opt.key} className="flex items-center justify-between cursor-pointer">
              <span>{opt.label}</span>
              <input
                type="checkbox"
                checked={Boolean(prefs[opt.key])}
                onChange={(e) => updatePref({ [opt.key]: e.target.checked })}
                className="w-4 h-4 accent-[#139A8A]"
              />
            </label>
          ))}
        </div>
      </div>

      <form onSubmit={handlePasswordChange} className={`${getCardClass(darkMode)} p-5 space-y-3`}>
        <h2 className="text-base font-bold flex items-center gap-2">
          <Lock className="w-4 h-4 text-[#139A8A]" /> Change Password
        </h2>
        <input
          type="password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          placeholder="New password (min 6 characters)"
          className={`w-full px-3.5 py-2 text-sm rounded-[10px] border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#CBD5E1]'}`}
        />
        <input
          type="password"
          value={confirmPw}
          onChange={(e) => setConfirmPw(e.target.value)}
          placeholder="Confirm new password"
          className={`w-full px-3.5 py-2 text-sm rounded-[10px] border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#CBD5E1]'}`}
        />
        <button type="submit" className="px-4 py-2 rounded-[10px] text-xs font-semibold bg-[#0A7B66] text-white">
          Update Password
        </button>
      </form>

      <div className={`${getCardClass(darkMode)} p-5 space-y-3`}>
        <h2 className="text-base font-bold flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#139A8A]" /> Face / QR Attendance Consent
        </h2>
        <p className={`text-xs ${getMutedText(darkMode)}`}>
          Status:{' '}
          <strong className={student.parentConsent ? 'text-[#2E9E6B]' : 'text-[#D9902F]'}>
            {student.parentConsent ? `Granted (${student.parentConsentDate || 'Active'})` : 'Withdrawn / Pending'}
          </strong>
        </p>
        <div className="flex flex-wrap gap-2">
          {student.parentConsent ? (
            <button
              type="button"
              onClick={handleWithdrawConsent}
              className="px-3.5 py-2 rounded-[8px] text-xs font-semibold bg-[#FDECEA] text-[#A8382E] border border-[#F2C0BB]"
            >
              Withdraw Consent &amp; Delete Face Data
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setDb((prev) => ({
                  ...prev,
                  students: prev.students.map((st) =>
                    st.id === student.id ? { ...st, parentConsent: true, parentConsentDate: todayISO() } : st
                  ),
                }));
                notify('Attendance consent granted.', 'success');
              }}
              className="px-3.5 py-2 rounded-[8px] text-xs font-semibold bg-[#139A8A] text-white"
            >
              Grant Consent
            </button>
          )}
          <button
            type="button"
            onClick={handleDownloadData}
            className="px-3.5 py-2 rounded-[8px] text-xs font-semibold border border-[#CBD5E1] bg-white text-[#14323A] inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Download My Data
          </button>
        </div>
      </div>

      <div className={`${getCardClass(darkMode)} p-5 space-y-3`}>
        <h2 className="text-base font-bold">Active Sessions</h2>
        {(prefs.activeSessions || []).map((s) => (
          <div key={s.id} className={`${getSubtleClass(darkMode)} p-3 flex items-center justify-between text-xs`}>
            <div>
              <p className="font-bold">{s.device}</p>
              <p className={getMutedText(darkMode)}>{s.location} · {s.lastActive}</p>
            </div>
            {s.current && (
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getStatusBadgeStyle('success', darkMode)}`}>
                Current
              </span>
            )}
          </div>
        ))}
      </div>
      <div className="lg:col-span-2">
        <ConsentAndDataLockCards
          compact
          consentStatus={student.parentConsent ? 'Consented' : 'Consent pending'}
        />
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 17) PROFILE                                                                */
/* -------------------------------------------------------------------------- */
export const ProfileView: React.FC<StudentViewProps> = ({
  db,
  setDb,
  student,
  sectionLabel,
  classTeacher,
  darkMode,
  logActivity,
  notify,
  updateSessionAvatar,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [corrField, setCorrField] = useState('Full Name');
  const [corrValue, setCorrValue] = useState('');
  const [corrReason, setCorrReason] = useState('');

  const handlePhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      notify('Please choose a JPG or PNG image.', 'danger');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      notify('Maximum photo size is 2 MB.', 'danger');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result || '');
      setDb((prev) => ({
        ...prev,
        students: prev.students.map((st) => (st.id === student.id ? { ...st, photoUrl: url } : st)),
      }));
      updateSessionAvatar(url);
      logActivity('Student Photo Updated', `${student.fullName} updated profile photo`);
      notify('Photo updated.', 'success');
    };
    reader.readAsDataURL(file);
  };

  const handleRemovePhoto = () => {
    setDb((prev) => ({
      ...prev,
      students: prev.students.map((st) => (st.id === student.id ? { ...st, photoUrl: '' } : st)),
    }));
    updateSessionAvatar('');
    notify('Photo removed. Initials fallback active.', 'info');
  };

  const handleCorrection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!corrValue.trim()) return;
    setDb((prev) => ({
      ...prev,
      studentCorrectionRequests: [
        {
          id: `corr-${Date.now()}`,
          studentId: student.id,
          studentName: student.fullName,
          fieldLabel: corrField,
          currentValue:
            corrField === 'Full Name'
              ? student.fullName
              : corrField === "Father's Name"
              ? student.fatherName
              : corrField === 'B-Form'
              ? student.bFormCnic
              : student.dob,
          requestedValue: corrValue.trim(),
          reason: corrReason.trim() || 'Requested from Student Portal',
          status: 'Pending',
          createdAt: todayISO(),
        },
        ...(prev.studentCorrectionRequests || []),
      ],
    }));
    logActivity('Profile Correction Requested', `${student.fullName} requested change to ${corrField}`);
    notify('Correction request sent to Admin.', 'success');
    setCorrValue('');
    setCorrReason('');
  };

  const myCorrections = (db.studentCorrectionRequests || []).filter((c) => c.studentId === student.id);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className={`${getCardClass(darkMode)} lg:col-span-7 p-6 space-y-5`}>
        <div className="flex flex-wrap items-center gap-4">
          <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-[#139A8A] bg-[#139A8A] text-white flex items-center justify-center text-2xl font-bold shrink-0">
            {student.photoUrl ? (
              <img src={student.photoUrl} alt={student.fullName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
            ) : (
              student.fullName.charAt(0)
            )}
          </div>
          <div className="space-y-2">
            <div>
              <h2 className="text-lg font-bold">{student.fullName}</h2>
              <p className={`text-xs ${getMutedText(darkMode)}`}>
                {sectionLabel} · Roll #{student.rollNo} · {student.admissionNo}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="px-3 py-1.5 rounded-[8px] text-xs font-semibold bg-[#139A8A] text-white inline-flex items-center gap-1.5"
              >
                <Camera className="w-3.5 h-3.5" /> Upload / Replace
              </button>
              {student.photoUrl && (
                <button
                  type="button"
                  onClick={handleRemovePhoto}
                  className="px-3 py-1.5 rounded-[8px] text-xs font-semibold border border-[#CBD5E1] bg-white text-[#14323A]"
                >
                  Remove
                </button>
              )}
              <input ref={fileRef} type="file" accept="image/jpeg,image/png" onChange={handlePhoto} className="hidden" />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          {[
            ['Full Name (Admin-locked)', student.fullName],
            ["Father's Name (Admin-locked)", student.fatherName],
            ['B-Form / CNIC (Admin-locked)', student.bFormCnic || '—'],
            ['Date of Birth', student.dob || '—'],
            ['Blood Group', db.studentPortalPrefs?.[student.id]?.bloodGroup || 'B+'],
            ['Admission Date', student.admissionDate || '—'],
            ['Class & Section', sectionLabel],
            ['Class Teacher', classTeacher?.fullName || 'Assigned Faculty'],
            ['Contact Number', student.contact || '—'],
            ['Emergency Contact', student.emergencyContact || student.contact || '—'],
            ['Address', student.address || db.settings.address],
            ['Transport Route', student.transportRoute || 'None'],
          ].map(([label, val]) => (
            <div key={label} className={`${getSubtleClass(darkMode)} p-3`}>
              <p className={`text-[10px] font-semibold uppercase tracking-wide ${getMutedText(darkMode)}`}>{label}</p>
              <p className="text-xs font-bold mt-1">{val}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="lg:col-span-5 space-y-5">
        <form onSubmit={handleCorrection} className={`${getCardClass(darkMode)} p-5 space-y-3`}>
          <h3 className="text-sm font-bold">Request Profile Correction</h3>
          <p className={`text-xs ${getMutedText(darkMode)}`}>
            Official identity fields are edited only by Admin. Send a correction request below.
          </p>
          <select
            value={corrField}
            onChange={(e) => setCorrField(e.target.value)}
            className={`w-full px-3 py-2 text-xs rounded-[10px] border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#CBD5E1]'}`}
          >
            <option>Full Name</option>
            <option>Father&apos;s Name</option>
            <option>B-Form</option>
            <option>Date of Birth</option>
            <option>Emergency Contact</option>
          </select>
          <input
            type="text"
            value={corrValue}
            onChange={(e) => setCorrValue(e.target.value)}
            placeholder="Correct value..."
            className={`w-full px-3 py-2 text-sm rounded-[10px] border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#CBD5E1]'}`}
          />
          <textarea
            rows={2}
            value={corrReason}
            onChange={(e) => setCorrReason(e.target.value)}
            placeholder="Brief reason / supporting note..."
            className={`w-full px-3 py-2 text-xs rounded-[10px] border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#CBD5E1]'}`}
          />
          <button type="submit" className="w-full py-2 rounded-[10px] text-xs font-semibold bg-[#0A7B66] text-white">
            Send Request to Admin
          </button>
        </form>

        {myCorrections.length > 0 && (
          <div className={`${getCardClass(darkMode)} p-5 space-y-2`}>
            <h4 className="text-xs font-bold uppercase text-[#139A8A]">Submitted Corrections</h4>
            {myCorrections.map((c) => (
              <div key={c.id} className={`${getSubtleClass(darkMode)} p-3 flex items-center justify-between gap-2 text-xs`}>
                <div>
                  <p className="font-bold">{c.fieldLabel} → {c.requestedValue}</p>
                  <p className={getMutedText(darkMode)}>{c.createdAt}</p>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getStatusBadgeStyle('warning', darkMode)}`}>
                  {c.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
