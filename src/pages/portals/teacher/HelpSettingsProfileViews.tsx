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
  UserCircle,
} from 'lucide-react';
import { PersonAvatar } from '../../../components/Avatar';
import { todayISO } from '../../../utils/formatters';
import {
  getCardClass,
  getMutedText,
  getStatusBadgeStyle,
  TeacherViewProps,
} from './types';

export const AiTeachingAssistantView: React.FC<TeacherViewProps> = ({
  db,
  teacher,
  assignedSections,
  myStudents,
  mySubjects,
  isUrdu,
  darkMode,
  onNavigate,
  notify,
}) => {
  const card = getCardClass(darkMode);
  const muted = getMutedText(darkMode);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [draftParentMsg, setDraftParentMsg] = useState('');
  const [messages, setMessages] = useState<{ role: 'user' | 'assistant'; text: string }[]>([
    {
      role: 'assistant',
      text: isUrdu
        ? `السلام علیکم ${teacher.fullName}! میں آپ کے صرف تفویض کردہ کلاسز (${assignedSections.map((s) => s.label).join(', ')}) کے لیے سبق کی منصوبہ بندی، کوئز اور والدین کے پیغامات تیار کر سکتا ہوں۔`
        : `Assalam o Alaikum ${teacher.fullName}! I can help with lesson plans, quizzes + answer keys, weak-student support plans, report card remarks, and parent message drafts strictly for your assigned classes (${assignedSections.map((s) => s.label).join(', ')}). I never modify marks or attendance.`,
    },
  ]);

  const sendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || loading) return;
    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setInput('');
    setLoading(true);

    const contextSummary = `Teacher: ${teacher.fullName}. Assigned classes: ${assignedSections
      .map((s) => `${s.label} (${s.students.length} students)`)
      .join(', ')}. Subjects: ${mySubjects.join(', ')}. Total own students: ${myStudents.length}. Rule: NEVER modify marks or attendance; answer strictly as a teaching assistant for these assigned classes.`;

    try {
      const resp = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          context: contextSummary,
          systemInstruction:
            'You are a concise, practical school teaching assistant. Provide structured lesson plans, quizzes with answer keys, weak-student study plans, report card remarks, or polite parent message drafts. Never claim to edit marks or attendance.',
        }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as { reply?: string; text?: string; error?: string };
        const reply =
          data.reply ||
          data.text ||
          'Draft ready. You can review and copy it into Messages or Lesson Plans.';
        setMessages((prev) => [...prev, { role: 'assistant', text: reply }]);
        if (/parent|message|والدین/i.test(trimmed)) {
          setDraftParentMsg(reply);
        }
      } else {
        throw new Error('fallback');
      }
    } catch {
      const fallback = /quiz|کوئز/i.test(trimmed)
        ? `Quick 3-Question Quiz (${mySubjects[0] || 'General'}):\n1. Define the core concept with one example.\n2. Solve a two-step practice problem from today's chapter.\n3. Write one real-life application.\n\nAnswer Key:\n1. Concept + accurate example (2 marks).\n2. Correct formula & final value (4 marks).\n3. Valid practical scenario (4 marks).`
        : /parent|والدین|message/i.test(trimmed)
        ? `Assalam o Alaikum, I would like to share a quick classroom update regarding your child's progress in ${mySubjects[0] || 'class'}. Please ensure daily homework revision and let me know a convenient time for a brief PTM follow-up.`
        : `Lesson Plan Outline (${assignedSections[0]?.label || 'Class'} — ${mySubjects[0] || 'Subject'}):\n• Warm-up (5 mins): Recap prior exercise.\n• Concept Walkthrough (15 mins): Worked examples on board.\n• Guided Practice (15 mins): Pair worksheet.\n• Exit Ticket (5 mins): 2 quick verbal checks.`;
      setMessages((prev) => [...prev, { role: 'assistant', text: fallback }]);
      if (/parent|والدین|message/i.test(trimmed)) {
        setDraftParentMsg(fallback);
      }
    } finally {
      setLoading(false);
    }
  };

  const toggleVoice = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;
    if (!SpeechRec) {
      notify('Voice input is not supported in this browser.', 'warning');
      return;
    }
    try {
      const rec = new SpeechRec() as {
        lang: string;
        onresult: (e: { results: { [k: number]: { [k: number]: { transcript: string } } } }) => void;
        onend: () => void;
        onerror: () => void;
        start: () => void;
      };
      rec.lang = isUrdu ? 'ur-PK' : 'en-US';
      setListening(true);
      rec.onresult = (e) => {
        const transcript = e.results?.[0]?.[0]?.transcript || '';
        if (transcript) setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      };
      rec.onend = () => setListening(false);
      rec.onerror = () => setListening(false);
      rec.start();
    } catch {
      setListening(false);
      notify('Unable to access microphone.', 'warning');
    }
  };

  const quickChips = [
    'Draft a 40-min lesson plan',
    'Create a 3-question quiz + answer key',
    'Weak-student revision plan',
    'Draft polite parent message',
    'Write 3 report card remarks',
  ];

  return (
    <div className="space-y-4">
      <div className={`${card} p-5 space-y-4`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-[#EEF0FB] text-[#4A55B5] flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold">AI Teaching Assistant</h3>
              <p className={`text-xs ${muted}`}>Scoped to your own classes &middot; Read-only helper (never edits marks or attendance)</p>
            </div>
          </div>
          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${getStatusBadgeStyle('indigo', darkMode)}`}>
            EN / UR Voice
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {quickChips.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => sendPrompt(chip)}
              className="px-3 py-1 rounded-full border border-[#4A55B5]/30 text-[11px] font-semibold text-[#4A55B5] hover:bg-[#EEF0FB] cursor-pointer"
            >
              {chip}
            </button>
          ))}
        </div>

        <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`rounded-xl px-4 py-3 text-xs whitespace-pre-line leading-relaxed ${
                m.role === 'user'
                  ? 'bg-[#4A55B5] text-white ml-auto max-w-[85%]'
                  : darkMode
                  ? 'bg-[#0F203B] border border-[#243B5E] max-w-[90%]'
                  : 'bg-[#F6F7F9] border border-[#E3E8EE] max-w-[90%]'
              }`}
            >
              {m.text}
            </div>
          ))}
          {loading && <p className={`text-xs ${muted}`}>Preparing response...</p>}
        </div>

        {draftParentMsg && (
          <div className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${getStatusBadgeStyle('info', darkMode)}`}>
            <p className="text-xs font-medium">Parent message draft ready. Review before sending.</p>
            <button
              type="button"
              onClick={() => onNavigate('messages', { messageDraft: draftParentMsg })}
              className="px-3.5 py-1.5 rounded-full bg-[#4A55B5] text-white text-xs font-semibold shrink-0 cursor-pointer"
            >
              Confirm &amp; Open in Messages
            </button>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendPrompt(input);
          }}
          className="flex gap-2"
        >
          <button
            type="button"
            onClick={toggleVoice}
            title="Voice input (EN/UR)"
            className={`p-2.5 rounded-xl border cursor-pointer ${
              listening
                ? 'bg-[#D4574B] text-white border-[#D4574B]'
                : darkMode
                ? 'bg-[#0F203B] border-[#243B5E]'
                : 'bg-[#F6F7F9] border-[#E3E8EE]'
            }`}
          >
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={isUrdu ? 'اپنا سوال لکھیں یا بولیں...' : 'Ask for a lesson plan, quiz, or parent message draft...'}
            className={`flex-1 px-3.5 py-2 text-xs rounded-xl border ${
              darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'
            }`}
          />
          <button
            type="submit"
            disabled={loading}
            className="px-4 py-2 rounded-xl bg-[#4A55B5] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" /> Send
          </button>
        </form>
      </div>
    </div>
  );
};

export const SettingsPrivacyView: React.FC<TeacherViewProps> = ({
  db,
  setDb,
  teacher,
  darkMode,
  logActivity,
  notify,
}) => {
  const card = getCardClass(darkMode);
  const muted = getMutedText(darkMode);
  const prefs = db.teacherPortalPrefs?.[teacher.id] || {
    inAppAlerts: true,
    smsAlerts: true,
    whatsappAlerts: false,
    leaveAlerts: true,
    faceConsent: Boolean(teacher.faceDescriptor?.length),
    qrConsent: true,
    activeSessions: [
      { id: 'curr', device: 'Chrome Desktop', location: 'Campus', lastActive: 'Active now', current: true },
    ],
  };

  const [newPassword, setNewPassword] = useState('');

  const updatePref = (patch: Partial<typeof prefs>) => {
    setDb((prev) => ({
      ...prev,
      teacherPortalPrefs: {
        ...(prev.teacherPortalPrefs || {}),
        [teacher.id]: { ...prefs, ...patch },
      },
    }));
  };

  const withdrawFaceConsent = () => {
    setDb((prev) => ({
      ...prev,
      teachers: prev.teachers.map((t) =>
        t.id === teacher.id ? { ...t, faceDescriptor: undefined, faceEnrolledAt: undefined } : t
      ),
      teacherPortalPrefs: {
        ...(prev.teacherPortalPrefs || {}),
        [teacher.id]: { ...prefs, faceConsent: false },
      },
    }));
    logActivity('Face Consent Withdrawn', `${teacher.fullName} withdrew face recognition consent and cleared vector.`);
    notify('Face consent withdrawn and numeric face vector removed.', 'info');
  };

  const handlePasswordChange = (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.trim().length < 6) {
      notify('Password must be at least 6 characters.', 'warning');
      return;
    }
    setDb((prev) => ({
      ...prev,
      teachers: prev.teachers.map((t) =>
        t.id === teacher.id ? { ...t, password: newPassword.trim() } : t
      ),
    }));
    setNewPassword('');
    logActivity('Teacher Password Updated', `${teacher.fullName} changed portal password.`);
    notify('Password updated.', 'success');
  };

  const handleDownloadSummary = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      teacher: {
        fullName: teacher.fullName,
        employeeId: teacher.employeeId,
        department: teacher.department,
        subjectSpecialty: teacher.subjectSpecialty,
        email: teacher.email,
      },
      preferences: prefs,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `teacher_data_${teacher.employeeId}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Personal data summary downloaded.', 'success');
  };

  return (
    <div className="space-y-5">
      <div className={`${card} p-5 space-y-3`}>
        <h3 className="text-sm font-bold">Notification Preferences</h3>
        {(
          [
            ['inAppAlerts', 'In-app alerts & notices'],
            ['smsAlerts', 'SMS attendance & leave updates'],
            ['whatsappAlerts', 'WhatsApp school circulars'],
            ['leaveAlerts', 'Leave approval notifications'],
          ] as const
        ).map(([key, label]) => (
          <label key={key} className="flex items-center justify-between text-xs cursor-pointer">
            <span>{label}</span>
            <input
              type="checkbox"
              checked={prefs[key]}
              onChange={(e) => updatePref({ [key]: e.target.checked })}
              className="accent-[#4A55B5] w-4 h-4"
            />
          </label>
        ))}
      </div>

      <div className={`${card} p-5 space-y-3`}>
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#4A55B5]" />
          <h3 className="text-sm font-bold">Face &amp; QR Attendance Consent</h3>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <span>QR Staff Gate Scanning Consent</span>
          <input
            type="checkbox"
            checked={prefs.qrConsent}
            onChange={(e) => updatePref({ qrConsent: e.target.checked })}
            className="accent-[#4A55B5] w-4 h-4"
          />
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <span>Face Verification Consent ({prefs.faceConsent ? 'Active' : 'Withdrawn'})</span>
          <button
            type="button"
            onClick={withdrawFaceConsent}
            className="px-3 py-1.5 rounded-lg border border-[#D4574B]/40 text-[#A8382E] font-semibold cursor-pointer"
          >
            Withdraw &amp; Remove Vector
          </button>
        </div>
      </div>

      <form onSubmit={handlePasswordChange} className={`${card} p-5 space-y-3`}>
        <div className="flex items-center gap-2">
          <Lock className="w-4 h-4 text-[#4A55B5]" />
          <h3 className="text-sm font-bold">Change Password</h3>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password (min 6 characters)"
            className={`flex-1 px-3 py-2 text-xs rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`}
          />
          <button type="submit" className="px-4 py-2 rounded-full bg-[#4A55B5] text-white text-xs font-semibold cursor-pointer">
            Update Password
          </button>
        </div>
      </form>

      <div className={`${card} p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
        <div>
          <h3 className="text-sm font-bold">Active Sessions &amp; Data Export</h3>
          <p className={`text-xs ${muted}`}>
            {(prefs.activeSessions || []).length} active device(s) signed in.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadSummary}
          className="px-4 py-2 rounded-full border border-[#4A55B5]/40 text-[#4A55B5] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" /> Download Data Summary
        </button>
      </div>
    </div>
  );
};

export const ProfileView: React.FC<TeacherViewProps> = ({
  db,
  setDb,
  teacher,
  darkMode,
  logActivity,
  notify,
  updateSessionAvatar,
}) => {
  const card = getCardClass(darkMode);
  const muted = getMutedText(darkMode);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [corrField, setCorrField] = useState('Phone / Contact');
  const [corrValue, setCorrValue] = useState('');
  const [corrReason, setCorrReason] = useState('');

  const handlePhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notify('Please upload a JPG or PNG image.', 'warning');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      notify('File must be 2 MB or smaller.', 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const url = typeof reader.result === 'string' ? reader.result : '';
      if (!url) return;
      setDb((prev) => ({
        ...prev,
        teachers: prev.teachers.map((t) => (t.id === teacher.id ? { ...t, photoUrl: url } : t)),
      }));
      updateSessionAvatar(url);
      logActivity('Teacher Photo Updated', `${teacher.fullName} updated profile photo.`);
      notify('Profile photo saved.', 'success');
    };
    reader.readAsDataURL(file);
  };

  const removePhoto = () => {
    setDb((prev) => ({
      ...prev,
      teachers: prev.teachers.map((t) => (t.id === teacher.id ? { ...t, photoUrl: '' } : t)),
    }));
    updateSessionAvatar('');
    notify('Profile photo removed (initials fallback active).', 'info');
  };

  const submitCorrection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!corrValue.trim()) return;
    setDb((prev) => ({
      ...prev,
      teacherCorrectionRequests: [
        {
          id: `tcor-${Date.now()}`,
          teacherId: teacher.id,
          teacherName: teacher.fullName,
          fieldLabel: corrField,
          currentValue: corrField === 'Phone / Contact' ? teacher.phone : teacher.designation,
          requestedValue: corrValue.trim(),
          reason: corrReason.trim() || 'Requested update from Teacher Portal.',
          status: 'Pending',
          createdAt: todayISO(),
        },
        ...(prev.teacherCorrectionRequests || []),
      ],
    }));
    logActivity('Teacher Profile Correction Requested', `${teacher.fullName} requested correction for ${corrField}.`);
    notify('Correction request sent to Admin.', 'success');
    setCorrValue('');
    setCorrReason('');
  };

  return (
    <div className="space-y-5">
      <div className={`${card} p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
        <div className="flex items-center gap-4">
          <PersonAvatar name={teacher.fullName} photoUrl={teacher.photoUrl} size="lg" />
          <div>
            <h3 className="text-lg font-bold">{teacher.fullName}</h3>
            <p className={`text-xs ${muted}`}>{teacher.designation} &middot; {teacher.department}</p>
            <p className={`text-xs ${muted} tabular-nums mt-0.5`}>Employee ID: {teacher.employeeId}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="px-3.5 py-2 rounded-full bg-[#4A55B5] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" /> Upload / Replace
          </button>
          {teacher.photoUrl && (
            <button
              type="button"
              onClick={removePhoto}
              className="px-3.5 py-2 rounded-full border border-[#D4574B]/40 text-[#A8382E] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" /> Remove
            </button>
          )}
          <input ref={fileRef} type="file" accept="image/png,image/jpeg" onChange={handlePhoto} className="hidden" />
        </div>
      </div>

      <div className={`${card} p-5`}>
        <div className="flex items-center gap-2 mb-3">
          <UserCircle className="w-4 h-4 text-[#4A55B5]" />
          <h3 className="text-sm font-bold">Personal &amp; Employment Details (Read-Only)</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {[
            ['Qualification', teacher.qualification],
            ['Subjects', teacher.subjectSpecialty],
            ['Joining Date', teacher.joiningDate],
            ['Employment Type', teacher.employmentType],
            ['Phone', teacher.phone],
            ['Email', teacher.email],
          ].map(([label, val]) => (
            <div key={label} className={`rounded-xl border p-3 ${darkMode ? 'border-[#243B5E] bg-[#0F203B]' : 'border-[#E3E8EE] bg-[#F6F7F9]'}`}>
              <p className={muted}>{label}</p>
              <p className="font-semibold mt-0.5 tabular-nums">{val || '—'}</p>
            </div>
          ))}
        </div>
      </div>

      <form onSubmit={submitCorrection} className={`${card} p-5 space-y-3`}>
        <h3 className="text-sm font-bold">Request Correction (Sent to Admin)</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select value={corrField} onChange={(e) => setCorrField(e.target.value)} className={`px-3 py-2 text-xs rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`}>
            <option>Phone / Contact</option>
            <option>Qualification</option>
            <option>Designation</option>
            <option>Email Address</option>
          </select>
          <input type="text" required placeholder="Requested correct value" value={corrValue} onChange={(e) => setCorrValue(e.target.value)} className={`px-3 py-2 text-xs rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`} />
          <input type="text" placeholder="Short reason" value={corrReason} onChange={(e) => setCorrReason(e.target.value)} className={`px-3 py-2 text-xs rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`} />
        </div>
        <div className="flex justify-end">
          <button type="submit" className="px-4 py-2 rounded-full bg-[#4A55B5] text-white text-xs font-semibold cursor-pointer">
            Submit Correction Request
          </button>
        </div>
      </form>
    </div>
  );
};
