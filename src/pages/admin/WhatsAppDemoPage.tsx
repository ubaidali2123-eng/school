import React, { useMemo, useState } from 'react';
import {
  CheckCheck,
  CheckCircle2,
  Eye,
  Info,
  MessageCircle,
  MessageSquare,
  Phone,
  Plus,
  Search,
  Send,
  ShieldCheck,
  UserCheck,
  UserX,
  Users,
  XCircle,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { Modal, StatusLabel } from '../../components/CommonUI';
import { Student } from '../../types/school';
import { formatClassSection, getAllActiveSections } from '../../utils/sections';

type LogStatus = 'Sent' | 'Delivered' | 'Read' | 'Failed';
type TemplateKey =
  | 'Absent today'
  | 'Fee reminder'
  | 'Result published'
  | 'Notice'
  | 'Meeting'
  | 'Holiday';

interface DemoLogRow {
  id: string;
  time: string;
  studentName: string;
  classLabel: string;
  maskedPhone: string;
  messageType: TemplateKey;
  status: LogStatus;
  language: 'English' | 'Urdu';
}

const TEMPLATES: Record<TemplateKey, { en: string; ur: string }> = {
  'Absent today': {
    en: 'Assalam-o-Alaikum, {{name}} ({{class}}) was marked absent today. Please contact the school office if this is unexpected.',
    ur: 'السلام علیکم، {{name}} ({{class}}) آج غیر حاضر رہے ہیں۔ کسی بھی صورت میں برائے مہربانی اسکول دفتر سے رابطہ کریں۔',
  },
  'Fee reminder': {
    en: 'Assalam-o-Alaikum, gentle reminder that the monthly school fee voucher for {{name}} ({{class}}) is due soon. Thank you.',
    ur: 'السلام علیکم، یاد دہانی کرائی جاتی ہے کہ {{name}} ({{class}}) کی ماہانہ فیس واؤچر کی آخری تاریخ قریب ہے۔ شکریہ۔',
  },
  'Result published': {
    en: 'Assalam-o-Alaikum, examination results for {{name}} ({{class}}) are now published in the Student Portal.',
    ur: 'السلام علیکم، {{name}} ({{class}}) کے امتحانی نتائج اسٹوڈنٹ پورٹل پر جاری کر دیے گئے ہیں۔',
  },
  Notice: {
    en: 'Important School Notice for {{name}} ({{class}}): Please review the latest circular shared on the school portal.',
    ur: 'اہم اسکول نوٹس برائے {{name}} ({{class}}): برائے مہربانی اسکول پورٹل پر تازہ ترین سرکلر ملاحظہ فرمائیں۔',
  },
  Meeting: {
    en: 'Parent-Teacher Meeting invitation for {{name}} ({{class}}): Kindly visit campus this Saturday between 9:00 AM and 12:00 PM.',
    ur: 'والدین و اساتذہ میٹنگ کی دعوت برائے {{name}} ({{class}}): برائے مہربانی ہفتہ کو صبح 9 تا 12 بجے اسکول تشریف لائیں۔',
  },
  Holiday: {
    en: 'School Holiday Announcement: Classes for {{name}} ({{class}}) will remain closed tomorrow as per the academic calendar.',
    ur: 'چھٹی کا اعلان: تعلیمی کیلنڈر کے مطابق {{name}} ({{class}}) کے لیے کل اسکول بند رہے گا۔',
  },
};

const TEMPLATE_KEYS = Object.keys(TEMPLATES) as TemplateKey[];

const DEMO_NAMES = [
  'Ayesha Khan', 'Bilal Ahmed', 'Hina Tariq', 'Usman Ali', 'Zainab Fatima', 'Hamza Raza',
  'Sana Malik', 'Saad Hussain', 'Mahnoor Iqbal', 'Danish Siddiqui', 'Anum Shah', 'Fahad Qureshi',
  'Nimra Asif', 'Talha Nawaz', 'Iqra Nadeem', 'Omar Farooq', 'Laiba Javed', 'Zeeshan Akhtar',
  'Eman Khalid', 'Hassan Mehmood', 'Maryam Butt', 'Adeel Mirza', 'Rida Sajid', 'Salman Sheikh',
];

const DEMO_CLASSES = [
  'Playgroup - A', 'KG - A', 'Class 1 - A', 'Class 2 - A', 'Class 3 - A',
  'Class 4 - A', 'Class 5 - A', 'Class 6 - A', 'Class 7 - A', 'Class 8 - A',
  'Class 9 - A', 'Class 10 - A',
];

function maskPhoneNumber(raw?: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (digits.length < 4) return 'No number';
  const last4 = digits.slice(-4);
  return `+92 3** *** ${last4}`;
}

function buildInitialDemoLogs(): DemoLogRow[] {
  const rows: DemoLogRow[] = [];
  const statuses: LogStatus[] = [
    'Read', 'Read', 'Read', 'Read', 'Read',
    'Delivered', 'Delivered', 'Delivered',
    'Sent',
    'Failed',
  ];
  for (let i = 0; i < 120; i++) {
    const name = DEMO_NAMES[i % DEMO_NAMES.length];
    const cls = DEMO_CLASSES[i % DEMO_CLASSES.length];
    const mType = TEMPLATE_KEYS[i % TEMPLATE_KEYS.length];
    const status = statuses[(i * 3 + 1) % statuses.length];
    const day = Math.max(1, 19 - Math.floor(i / 7));
    const hour = 8 + (i % 10);
    const min = String((i * 11) % 60).padStart(2, '0');
    const last4 = String(1000 + ((i * 373) % 8999));
    rows.push({
      id: `wa-demo-${i + 1}`,
      time: `Dec ${day}, ${String(hour).padStart(2, '0')}:${min}`,
      studentName: name,
      classLabel: cls,
      maskedPhone: `+92 3** *** ${last4}`,
      messageType: mType,
      status,
      language: i % 4 === 0 ? 'Urdu' : 'English',
    });
  }
  return rows;
}

export const WhatsAppDemoPage: React.FC = () => {
  const { db, setDb, session, currentAcademicYear, logActivity } = useSchool();
  const isAdminOrPrincipal =
    session?.portal === 'admin' &&
    (session.subRoleLabel === 'Admin' || session.subRoleLabel === 'Principal');

  const [activeTab, setActiveTab] = useState<'overview' | 'send' | 'log' | 'numbers'>('overview');
  const [logs, setLogs] = useState<DemoLogRow[]>(() => buildInitialDemoLogs());

  // Sample sender state
  const [audience, setAudience] = useState<string>('All parents');
  const [templateKey, setTemplateKey] = useState<TemplateKey>('Absent today');
  const [lang, setLang] = useState<'English' | 'Urdu'>('English');
  const [sentBanner, setSentBanner] = useState<string>('');

  // Log filters
  const [logSearch, setLogSearch] = useState('');
  const [logStatusFilter, setLogStatusFilter] = useState<'All' | LogStatus>('All');
  const [logTypeFilter, setLogTypeFilter] = useState<'All' | TemplateKey>('All');

  // Parent numbers state
  const [numSearch, setNumSearch] = useState('');
  const [addNumberStudent, setAddNumberStudent] = useState<Student | null>(null);
  const [newPhone, setNewPhone] = useState('');
  const [newOnWa, setNewOnWa] = useState(true);
  const [newConsent, setNewConsent] = useState(true);
  const [phoneError, setPhoneError] = useState('');

  const activeStudents = useMemo(
    () => db.students.filter((s) => s.status !== 'Withdrawn'),
    [db.students]
  );
  const activeSections = useMemo(
    () => getAllActiveSections(db, currentAcademicYear?.id),
    [db, currentAcademicYear?.id]
  );
  const activeClasses = useMemo(
    () => db.classes.filter((c) => !c.archived).sort((a, b) => a.order - b.order),
    [db.classes]
  );

  // Use baseline of 64 students (52 on WhatsApp, 12 not on WhatsApp) when live data is smaller,
  // while Total Students always displays the live active student count from db.students.
  const hasRealCount = activeStudents.length > 0;
  const liveOnWaCount = activeStudents.filter((s) => s.hasWhatsApp !== false && Boolean((s.contact || '').replace(/\D/g, '').length >= 7)).length;
  const parentsOnWa = activeStudents.length >= 64 ? liveOnWaCount : 52;
  const notOnWa = activeStudents.length >= 64 ? Math.max(0, activeStudents.length - liveOnWaCount) : 12;

  const sentThisMonth = logs.length;
  const deliveredCount = logs.filter((l) => l.status === 'Delivered' || l.status === 'Read').length;
  const readCount = logs.filter((l) => l.status === 'Read').length;
  const failedCount = logs.filter((l) => l.status === 'Failed').length;
  const repliesCount = 19;

  const classWiseRows = useMemo(() => {
    return activeSections.map((entry, idx) => {
      const studentsInSec = entry.enrolledCount;
      const onWaDemo =
        studentsInSec > 0
          ? Math.max(0, Math.min(studentsInSec, studentsInSec - (idx % 3 === 0 ? 1 : 0)))
          : 0;
      const notOnWaDemo = Math.max(0, studentsInSec - onWaDemo);
      const pct = studentsInSec > 0 ? Math.round((onWaDemo / studentsInSec) * 100) : 0;
      return {
        id: entry.section.id,
        className: entry.cls.name,
        sectionName: entry.section.name,
        students: studentsInSec,
        onWa: onWaDemo,
        notOnWa: notOnWaDemo,
        pct,
      };
    });
  }, [activeSections]);

  if (!isAdminOrPrincipal) {
    return (
      <div className="surface-card p-8 text-center space-y-2">
        <ShieldCheck className="w-8 h-8 mx-auto text-[#64748B]" />
        <h2 className="text-base font-semibold text-[#0F1F3D]">Admin & Principal Only</h2>
        <p className="text-xs text-[#64748B]">
          This WhatsApp preview page is restricted to Admin and Principal accounts.
        </p>
      </div>
    );
  }

  const getAudienceTargets = (): Student[] => {
    if (audience === 'All parents') return activeStudents;
    if (audience === 'Absent today') {
      const absentIds = new Set(
        db.studentAttendance.filter((a) => a.status === 'Absent').map((a) => a.studentId)
      );
      const matched = activeStudents.filter((s) => absentIds.has(s.id));
      return matched.length > 0 ? matched : activeStudents.slice(0, 6);
    }
    if (audience === 'Fee pending') {
      const dueIds = new Set(db.fees.filter((f) => f.status !== 'Paid').map((f) => f.studentId));
      const matched = activeStudents.filter((s) => dueIds.has(s.id));
      return matched.length > 0 ? matched : activeStudents.slice(0, 8);
    }
    return activeStudents.filter((s) => s.classId === audience);
  };

  const sampleTargets = getAudienceTargets();
  const sampleStudent = sampleTargets[0] || activeStudents[0];
  const sampleClassLabel = sampleStudent
    ? formatClassSection(
        db.classes.find((c) => c.id === sampleStudent.classId)?.name,
        sampleStudent.section
      )
    : 'Class 5 - A';
  const sampleName = sampleStudent?.fullName || 'Ayesha Khan';

  const renderTemplateText = (tplLang: 'English' | 'Urdu') => {
    const raw = tplLang === 'Urdu' ? TEMPLATES[templateKey].ur : TEMPLATES[templateKey].en;
    return raw.replace('{{name}}', sampleName).replace('{{class}}', sampleClassLabel);
  };

  const handleSendDemo = () => {
    const targets = sampleTargets;
    const recipientCount = targets.length > 0 ? targets.length : 1;
    const now = new Date();
    const timeLabel = `Today, ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    const newRows: DemoLogRow[] = (targets.length > 0 ? targets : [null]).slice(0, 25).map((st, idx) => {
      const clsName = st ? db.classes.find((c) => c.id === st.classId)?.name : undefined;
      return {
        id: `wa-sim-${Date.now()}-${idx}`,
        time: timeLabel,
        studentName: st?.fullName || 'Sample Student',
        classLabel: st ? formatClassSection(clsName, st.section) : 'Class 5 - A',
        maskedPhone: maskPhoneNumber(st?.contact || '03001234521'),
        messageType: templateKey,
        status: idx % 7 === 6 ? 'Sent' : 'Delivered',
        language: lang,
      };
    });

    setLogs((prev) => [...newRows, ...prev]);
    const msg = `Sent to ${recipientCount} parent${recipientCount === 1 ? '' : 's'} (demo)`;
    setSentBanner(msg);
    logActivity(
      'WhatsApp Message (demo)',
      `${msg} · Template: ${templateKey} (${lang}) · Audience: ${audience}`
    );
  };

  const filteredLogs = logs.filter((row) => {
    if (logStatusFilter !== 'All' && row.status !== logStatusFilter) return false;
    if (logTypeFilter !== 'All' && row.messageType !== logTypeFilter) return false;
    const q = logSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      row.studentName.toLowerCase().includes(q) ||
      row.classLabel.toLowerCase().includes(q) ||
      row.maskedPhone.toLowerCase().includes(q) ||
      row.messageType.toLowerCase().includes(q)
    );
  });

  const filteredStudentsForNumbers = activeStudents.filter((st) => {
    const q = numSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      st.fullName.toLowerCase().includes(q) ||
      st.fatherName.toLowerCase().includes(q) ||
      (st.contact || '').toLowerCase().includes(q)
    );
  });

  const handleSavePhone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!addNumberStudent) return;
    const digits = newPhone.replace(/\D/g, '');
    if (digits.length < 10) {
      setPhoneError('Please enter a valid mobile number (at least 10 digits).');
      return;
    }
    setDb((prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        s.id === addNumberStudent.id
          ? {
              ...s,
              contact: newPhone.trim(),
              hasWhatsApp: newOnWa,
              whatsappConsent: newConsent,
            }
          : s
      ),
    }));
    logActivity(
      'Parent Number Updated (demo)',
      `Updated WhatsApp contact for ${addNumberStudent.fullName} (demo preview).`
    );
    setAddNumberStudent(null);
    setNewPhone('');
    setPhoneError('');
  };

  const summaryCards = [
    {
      label: 'Total Students',
      value: hasRealCount ? activeStudents.length : 64,
      note: 'Live active enrollment',
      bg: '#E8F2FE',
      border: '#C5DDFB',
      accent: '#2563EB',
      icon: <Users className="w-4 h-4" />,
    },
    {
      label: 'Parents on WhatsApp',
      value: parentsOnWa,
      note: 'Sample baseline (64)',
      bg: '#E3F5EA',
      border: '#BBE4CB',
      accent: '#15803D',
      icon: <MessageCircle className="w-4 h-4" />,
    },
    {
      label: 'Not on WhatsApp',
      value: notOnWa,
      note: 'Missing or opted out',
      bg: '#FEF3C7',
      border: '#FDE09B',
      accent: '#B45309',
      icon: <UserX className="w-4 h-4" />,
    },
    {
      label: 'Messages Sent This Month',
      value: sentThisMonth,
      note: 'Simulated log count',
      bg: '#ECE9FC',
      border: '#D5CEF7',
      accent: '#5B46C8',
      icon: <Send className="w-4 h-4" />,
    },
    {
      label: 'Delivered',
      value: deliveredCount,
      note: `${Math.round((deliveredCount / Math.max(1, sentThisMonth)) * 100)}% delivery rate`,
      bg: '#DCF5F0',
      border: '#B0E3D9',
      accent: '#0F766E',
      icon: <CheckCheck className="w-4 h-4" />,
    },
    {
      label: 'Read',
      value: readCount,
      note: `${Math.round((readCount / Math.max(1, sentThisMonth)) * 100)}% read rate`,
      bg: '#E0EEFF',
      border: '#C2DBFA',
      accent: '#1D4ED8',
      icon: <Eye className="w-4 h-4" />,
    },
    {
      label: 'Failed',
      value: failedCount,
      note: 'Simulated failures',
      bg: '#FEEAEA',
      border: '#F5C4C4',
      accent: '#D4574B',
      icon: <XCircle className="w-4 h-4" />,
    },
    {
      label: 'Replies',
      value: repliesCount,
      note: 'Parent demo replies',
      bg: '#FDEBDA',
      border: '#F7D2AE',
      accent: '#C25E12',
      icon: <MessageSquare className="w-4 h-4" />,
    },
  ];

  const statusTone = (status: LogStatus): 'success' | 'info' | 'warning' | 'danger' => {
    if (status === 'Read') return 'success';
    if (status === 'Delivered') return 'info';
    if (status === 'Sent') return 'warning';
    return 'danger';
  };

  return (
    <div className="space-y-5">
      {/* Mandatory Demo Banner */}
      <div
        className="rounded-[10px] border px-3.5 py-2 flex items-center gap-2 text-xs font-medium"
        style={{
          backgroundColor: '#F1F5F9',
          borderColor: '#CBD5E1',
          color: '#4B5875',
        }}
      >
        <Info className="w-3.5 h-3.5 shrink-0" />
        <span>Example only: messages are simulated, nothing is sent.</span>
      </div>

      {/* Section Tabs */}
      <div
        className="flex flex-wrap items-center gap-1 p-1 rounded-[10px] bg-white border w-fit"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        {(
          [
            { id: 'overview', label: '1. Overview' },
            { id: 'send', label: '2. Send a Sample Message' },
            { id: 'log', label: `3. Message Log (${logs.length})` },
            { id: 'numbers', label: `4. Parent Numbers (${activeStudents.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className="px-3.5 py-1.5 rounded-[8px] text-xs font-semibold transition-colors"
            style={
              activeTab === tab.id
                ? { backgroundColor: '#0F1F3D', color: '#FFFFFF' }
                : { color: 'var(--text-secondary)' }
            }
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 1) OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {summaryCards.map((card) => (
              <div
                key={card.label}
                className="rounded-[16px] border p-4 flex flex-col justify-between"
                style={{
                  backgroundColor: card.bg,
                  borderColor: card.border,
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#0F1F3D]">{card.label}</span>
                  <span
                    className="w-8 h-8 rounded-full bg-white/80 flex items-center justify-center shrink-0"
                    style={{ color: card.accent }}
                  >
                    {card.icon}
                  </span>
                </div>
                <div className="mt-3">
                  <p className="text-2xl font-bold font-mono-num text-[#0F1F3D]">{card.value}</p>
                  <p className="text-[11px] font-medium text-[#4B5875] mt-0.5">{card.note}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="surface-card overflow-hidden">
            <div
              className="px-5 py-3.5 border-b flex items-center justify-between"
              style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-subtle)' }}
            >
              <h3 className="text-sm font-semibold text-[#0F1F3D]">Class-wise Reach</h3>
              <span className="text-[11px] font-medium text-[#64748B]">
                Live sections with simulated reach %
              </span>
            </div>
            {classWiseRows.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#64748B]">
                No active class sections available yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="table-header-row text-left font-semibold">
                      <th className="py-2.5 px-5">Class</th>
                      <th className="py-2.5 px-4">Section</th>
                      <th className="py-2.5 px-4 text-right">Students</th>
                      <th className="py-2.5 px-4 text-right">On WhatsApp</th>
                      <th className="py-2.5 px-4 text-right">Not on WhatsApp</th>
                      <th className="py-2.5 px-5 text-right">Coverage</th>
                    </tr>
                  </thead>
                  <tbody>
                    {classWiseRows.map((row) => (
                      <tr key={row.id} className="table-body-row">
                        <td className="py-2.5 px-5 font-semibold text-[#0F1F3D]">{row.className}</td>
                        <td className="py-2.5 px-4">{row.sectionName}</td>
                        <td className="py-2.5 px-4 text-right font-mono-num">{row.students}</td>
                        <td className="py-2.5 px-4 text-right font-mono-num text-[#15803D] font-semibold">
                          {row.onWa}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono-num text-[#B45309]">
                          {row.notOnWa}
                        </td>
                        <td className="py-2.5 px-5 text-right font-mono-num font-bold text-[#0F1F3D]">
                          {row.pct}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2) SEND A SAMPLE MESSAGE */}
      {activeTab === 'send' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="surface-card p-5 lg:col-span-7 space-y-4">
            <div>
              <h3 className="text-base font-semibold text-[#0F1F3D]">Send a Sample Message</h3>
              <p className="text-xs text-[#64748B]">
                Preview a message and simulate sending to your selected audience.
              </p>
            </div>

            {sentBanner && (
              <div className="rounded-[10px] border p-3 bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46] text-xs font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#2E9E6B]" />
                <span>{sentBanner}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Audience</label>
                <select
                  value={audience}
                  onChange={(e) => {
                    setAudience(e.target.value);
                    setSentBanner('');
                  }}
                  className="themed-input w-full px-3 py-2 text-sm"
                >
                  <option value="All parents">All parents</option>
                  <option value="Absent today">Absent today</option>
                  <option value="Fee pending">Fee pending</option>
                  <optgroup label="By Class">
                    {activeClasses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Template</label>
                <select
                  value={templateKey}
                  onChange={(e) => {
                    setTemplateKey(e.target.value as TemplateKey);
                    setSentBanner('');
                  }}
                  className="themed-input w-full px-3 py-2 text-sm"
                >
                  {TEMPLATE_KEYS.map((tk) => (
                    <option key={tk} value={tk}>
                      {tk}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">Language Version</label>
              <div className="inline-flex rounded-[10px] border p-1 bg-[#F8FAFC]" style={{ borderColor: 'var(--border-subtle)' }}>
                {(['English', 'Urdu'] as const).map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => setLang(l)}
                    className="px-4 py-1.5 rounded-[7px] text-xs font-semibold transition-colors"
                    style={
                      lang === l
                        ? { backgroundColor: '#0F1F3D', color: '#FFFFFF' }
                        : { color: 'var(--text-secondary)' }
                    }
                  >
                    {l === 'Urdu' ? 'اردو (Urdu)' : 'English'}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="rounded-[10px] border p-3 bg-[#F8FAFC]" style={{ borderColor: 'var(--border-subtle)' }}>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] mb-1">English Version</p>
                <p className="text-xs text-[#0F1F3D] leading-relaxed">{renderTemplateText('English')}</p>
              </div>
              <div className="rounded-[10px] border p-3 bg-[#F8FAFC]" style={{ borderColor: 'var(--border-subtle)' }} dir="rtl">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] mb-1 text-right">اردو ورژن</p>
                <p className="text-xs text-[#0F1F3D] leading-loose text-right font-urdu">
                  {renderTemplateText('Urdu')}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
              <span className="text-xs text-[#64748B]">
                Simulated recipients: <strong className="font-mono-num text-[#0F1F3D]">{Math.max(1, sampleTargets.length)}</strong> parent(s)
              </span>
              <button
                type="button"
                onClick={handleSendDemo}
                className="btn-primary px-5 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                Send (demo)
              </button>
            </div>
          </div>

          {/* WhatsApp-style Preview Bubble */}
          <div className="surface-card p-5 lg:col-span-5 flex flex-col">
            <h4 className="text-sm font-semibold text-[#0F1F3D] mb-3">Preview Bubble</h4>
            <div className="flex-1 rounded-[16px] border p-4 flex flex-col justify-between bg-[#ECE5DD]" style={{ borderColor: '#D6CEC4' }}>
              <div className="flex items-center gap-2.5 pb-3 border-b border-black/10">
                <div className="w-9 h-9 rounded-full bg-[#1D4ED8] text-white flex items-center justify-center font-bold text-xs">
                  {(db.settings.schoolName || 'SC').slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#0F1F3D] truncate">{db.settings.schoolName}</p>
                  <p className="text-[10px] text-[#4B5875]">Simulated preview · {templateKey}</p>
                </div>
              </div>

              <div className="my-5">
                <div
                  className="bg-[#DCF8C6] rounded-[12px] rounded-tr-none p-3.5 shadow-sm max-w-[92%] ml-auto border border-[#C6E8AE]"
                  dir={lang === 'Urdu' ? 'rtl' : 'ltr'}
                >
                  <p className={`text-xs text-[#111827] ${lang === 'Urdu' ? 'leading-loose text-right font-urdu' : 'leading-relaxed'}`}>
                    {renderTemplateText(lang)}
                  </p>
                  <div className="mt-1.5 flex items-center justify-end gap-1 text-[10px] text-[#4B5875] font-mono-num">
                    <span>09:05 AM</span>
                    <CheckCheck className="w-3.5 h-3.5 text-[#2563EB]" />
                  </div>
                </div>
              </div>

              <p className="text-[10px] text-center text-[#4B5875] bg-white/70 rounded-full px-3 py-1 mx-auto">
                Sample filled for {sampleName} ({sampleClassLabel})
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 3) MESSAGE LOG */}
      {activeTab === 'log' && (
        <div className="surface-card overflow-hidden">
          <div className="p-4 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-subtle)' }}>
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                placeholder="Search student, class, masked number..."
                className="themed-input w-full pl-9 pr-3 py-1.5 text-xs bg-white"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={logTypeFilter}
                onChange={(e) => setLogTypeFilter(e.target.value as 'All' | TemplateKey)}
                className="themed-input px-2.5 py-1.5 text-xs bg-white"
              >
                <option value="All">All message types</option>
                {TEMPLATE_KEYS.map((tk) => (
                  <option key={tk} value={tk}>{tk}</option>
                ))}
              </select>
              <select
                value={logStatusFilter}
                onChange={(e) => setLogStatusFilter(e.target.value as 'All' | LogStatus)}
                className="themed-input px-2.5 py-1.5 text-xs bg-white"
              >
                <option value="All">All statuses</option>
                <option value="Sent">Sent</option>
                <option value="Delivered">Delivered</option>
                <option value="Read">Read</option>
                <option value="Failed">Failed</option>
              </select>
            </div>
          </div>
          <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-slate-50 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                <tr className="text-left font-semibold text-[#4B5875]">
                  <th className="py-2.5 px-4">Time</th>
                  <th className="py-2.5 px-4">Student</th>
                  <th className="py-2.5 px-4">Parent Number</th>
                  <th className="py-2.5 px-4">Message Type</th>
                  <th className="py-2.5 px-4">Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredLogs.map((row) => (
                  <tr key={row.id} className="table-body-row">
                    <td className="py-2.5 px-4 font-mono-num text-[#4B5875] whitespace-nowrap">{row.time}</td>
                    <td className="py-2.5 px-4">
                      <span className="font-semibold text-[#0F1F3D]">{row.studentName}</span>
                      <span className="block text-[10px] text-[#64748B]">{row.classLabel}</span>
                    </td>
                    <td className="py-2.5 px-4 font-mono-num text-[#334155] whitespace-nowrap">{row.maskedPhone}</td>
                    <td className="py-2.5 px-4">{row.messageType}</td>
                    <td className="py-2.5 px-4">
                      <StatusLabel tone={statusTone(row.status)} text={row.status} />
                    </td>
                  </tr>
                ))}
                {filteredLogs.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-[#64748B]">
                      No matching message log entries.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4) PARENT NUMBERS */}
      {activeTab === 'numbers' && (
        <div className="surface-card overflow-hidden">
          <div className="p-4 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-subtle)' }}>
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={numSearch}
                onChange={(e) => setNumSearch(e.target.value)}
                placeholder="Search student, guardian, or number..."
                className="themed-input w-full pl-9 pr-3 py-1.5 text-xs bg-white"
              />
            </div>
            <span className="text-[11px] font-medium text-[#64748B]">
              Demo directory — updates are stored locally for preview
            </span>
          </div>
          <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-slate-50 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                <tr className="text-left font-semibold text-[#4B5875]">
                  <th className="py-2.5 px-4">Student</th>
                  <th className="py-2.5 px-4">Guardian Name</th>
                  <th className="py-2.5 px-4">Number</th>
                  <th className="py-2.5 px-4">On WhatsApp</th>
                  <th className="py-2.5 px-4">Consent</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudentsForNumbers.map((st, idx) => {
                  const hasValidPhone = Boolean((st.contact || '').replace(/\D/g, '').length >= 7);
                  const onWa = hasValidPhone && (st.hasWhatsApp ?? idx % 5 !== 0);
                  const hasConsent = st.whatsappConsent ?? st.parentConsent;
                  const clsName = db.classes.find((c) => c.id === st.classId)?.name;

                  return (
                    <tr key={st.id} className="table-body-row">
                      <td className="py-2.5 px-4">
                        <span className="font-semibold text-[#0F1F3D]">{st.fullName}</span>
                        <span className="block text-[10px] text-[#64748B]">
                          {formatClassSection(clsName, st.section)}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-[#334155]">{st.fatherName}</td>
                      <td className="py-2.5 px-4 font-mono-num">
                        {hasValidPhone ? (
                          st.contact
                        ) : (
                          <span className="text-[#B45309] font-medium">No number</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4">
                        <StatusLabel tone={onWa ? 'success' : 'warning'} text={onWa ? 'Yes' : 'No'} />
                      </td>
                      <td className="py-2.5 px-4">
                        <StatusLabel
                          tone={hasConsent ? 'info' : 'warning'}
                          text={hasConsent ? 'Consented' : 'Pending'}
                        />
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setAddNumberStudent(st);
                            setNewPhone(hasValidPhone ? st.contact : '');
                            setNewOnWa(onWa || true);
                            setNewConsent(hasConsent);
                            setPhoneError('');
                          }}
                          className="btn-secondary px-2.5 py-1 text-[11px] font-semibold inline-flex items-center gap-1"
                        >
                          {hasValidPhone ? <Phone className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                          {hasValidPhone ? 'Edit' : 'Add number'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {filteredStudentsForNumbers.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-[#64748B]">
                      No matching students found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Inline Add/Edit Parent Number Modal */}
      <Modal
        open={Boolean(addNumberStudent)}
        onClose={() => setAddNumberStudent(null)}
        title={`Parent Number · ${addNumberStudent?.fullName || ''}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSavePhone} className="space-y-4">
          {phoneError && (
            <div className="p-2.5 rounded-[8px] border text-xs bg-[#FEF2F2] border-[#FECACA] text-[#D4574B]">
              {phoneError}
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold mb-1">Guardian Mobile Number *</label>
            <input
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              placeholder="e.g. 0300-1234567"
              className="themed-input w-full px-3 py-2 text-sm font-mono-num"
            />
          </div>
          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input type="checkbox" checked={newOnWa} onChange={(e) => setNewOnWa(e.target.checked)} />
            <span>Number is active on WhatsApp</span>
          </label>
          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input type="checkbox" checked={newConsent} onChange={(e) => setNewConsent(e.target.checked)} />
            <span>Parent consent recorded (demo)</span>
          </label>
          <div className="flex justify-end gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <button type="button" onClick={() => setAddNumberStudent(null)} className="btn-secondary px-4 py-2 text-xs font-semibold">
              Cancel
            </button>
            <button type="submit" className="btn-primary px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5" />
              Save Number
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
