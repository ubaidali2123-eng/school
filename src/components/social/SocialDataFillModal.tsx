import React, { useMemo, useState } from 'react';
import { X, ShieldAlert, CheckCircle2, Users, Sparkles, Layers } from 'lucide-react';
import { SchoolDatabase, SocialCategory, SocialDesignRecord, Student } from '../../types/school';
import { formatClassSection } from '../../utils/sections';
import { formatPKR } from '../../utils/formatters';

export interface DataFillPayload {
  title: string;
  category: SocialCategory;
  headline: string;
  subheadline: string;
  bodyText: string;
  urduHeadline?: string;
  urduBody?: string;
  badgeText?: string;
  photoUrl?: string;
  studentIds?: string[];
  folder: string;
  tags: string[];
  caption: string;
  whatsappText: string;
}

type DataSourceTab =
  | 'toppers'
  | 'student-month'
  | 'admissions'
  | 'datesheet'
  | 'holiday'
  | 'ptm'
  | 'teacher'
  | 'fee';

export const SocialDataFillModal: React.FC<{
  db: SchoolDatabase;
  onClose: () => void;
  onApplyPayload: (payload: DataFillPayload) => void;
  onBulkCreateToppers: (payloads: DataFillPayload[]) => void;
}> = ({ db, onClose, onApplyPayload, onBulkCreateToppers }) => {
  const [sourceTab, setSourceTab] = useState<DataSourceTab>('toppers');
  const [selectedClassId, setSelectedClassId] = useState<string>('cls-8');
  const [includeMarksOption, setIncludeMarksOption] = useState<boolean>(false);
  const [holidayTitle, setHolidayTitle] = useState('Kashmir Solidarity Day Holiday');
  const [holidayDate, setHolidayDate] = useState('2026-02-05');

  const activeStudents = useMemo(
    () => db.students.filter((s) => s.status === 'Active'),
    [db.students]
  );

  // Compute class toppers from db.examMarks
  const rankedToppers = useMemo(() => {
    const classStudents = activeStudents.filter((s) => s.classId === selectedClassId);
    const scored = classStudents.map((stu) => {
      const marks = db.examMarks.filter((m) => m.studentId === stu.id);
      const obtained = marks.reduce((acc, m) => acc + m.obtainedMarks, 0);
      const total = marks.reduce((acc, m) => acc + m.totalMarks, 0);
      const pct = total > 0 ? Math.round((obtained / total) * 100) : 0;
      return { stu, obtained, total, pct };
    });
    return scored
      .filter((r) => r.total > 0)
      .sort((a, b) => b.pct - a.pct)
      .slice(0, 5);
  }, [activeStudents, db.examMarks, selectedClassId]);

  const buildTopperPayload = (stu: Student, rankIndex: number, pct: number): DataFillPayload => {
    const cls = db.classes.find((c) => c.id === stu.classId);
    const label = formatClassSection(cls?.name, stu.section);
    const ordinal = rankIndex === 0 ? '1st Position' : rankIndex === 1 ? '2nd Position' : rankIndex === 2 ? '3rd Position' : `Position #${rankIndex + 1}`;
    const scoreText = includeMarksOption ? ` (${pct}% overall distinction)` : '';
    return {
      title: `${stu.fullName} — ${ordinal} (${label})`,
      category: 'Results & Toppers',
      badgeText: ordinal.toUpperCase(),
      headline: `${stu.fullName}`,
      subheadline: `${ordinal} · ${label}${scoreText}`,
      bodyText: `Congratulations to ${stu.fullName} on achieving ${ordinal} in ${label} Term Examinations at ${db.settings.schoolName}.`,
      urduHeadline: 'شاندار تعلیمی کامیابی پر مبارکباد',
      urduBody: `${stu.fullName} کو سالانہ امتحانات میں نمایاں پوزیشن حاصل کرنے پر دلی مبارکباد۔`,
      photoUrl: stu.photoUrl,
      studentIds: [stu.id],
      folder: 'Results',
      tags: ['topper', label.toLowerCase().replace(/\s+/g, '-')],
      caption: `Proud moment! Warmest congratulations to ${stu.fullName} (${label}) for securing ${ordinal}!`,
      whatsappText: `*Position Holder Spotlight:* ${stu.fullName} (${label}) secured *${ordinal}*!`,
    };
  };

  const handleBulkToppers = () => {
    const consented = rankedToppers.filter((r) => r.stu.parentConsent === true);
    if (consented.length === 0) return;
    const payloads = consented.map((r, idx) => buildTopperPayload(r.stu, idx, r.pct));
    onBulkCreateToppers(payloads);
  };

  const selectedClass = db.classes.find((c) => c.id === selectedClassId);
  const classSections = (db.sections || []).filter((s) => s.classId === selectedClassId && s.status === 'Active');
  const totalCap = classSections.reduce((a, s) => a + s.capacity, 0) || selectedClass?.capacity || 35;
  const enrolledCount = activeStudents.filter((s) => s.classId === selectedClassId).length;
  const seatsLeft = Math.max(0, totalCap - enrolledCount);

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-[16px] border border-[#CBD5E1] shadow-2xl w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E3E8EE] flex items-center justify-between bg-[#F8FAFC]">
          <div>
            <h3 className="text-base font-bold text-[#0F1F3D] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#1D4ED8]" />
              Auto-Fill Post From Live School Data
            </h3>
            <p className="text-xs text-[#64748B]">
              Student photos &amp; names require verified Parent Consent (parentConsent === true).
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-[8px] hover:bg-[#E3E8EE] text-[#334155]">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-2.5 border-b border-[#E3E8EE] flex gap-1.5 overflow-x-auto bg-white">
          {[
            { id: 'toppers', label: 'Toppers & Results' },
            { id: 'student-month', label: 'Student of Month' },
            { id: 'admissions', label: 'Admission Countdown' },
            { id: 'datesheet', label: 'Exam Datesheet' },
            { id: 'holiday', label: 'Holiday Notice' },
            { id: 'ptm', label: 'Event / PTM Invite' },
            { id: 'teacher', label: 'Teacher Spotlight' },
            { id: 'fee', label: 'Fee Reminder' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSourceTab(t.id as DataSourceTab)}
              className={`px-3 py-1.5 rounded-[8px] text-xs font-semibold whitespace-nowrap shrink-0 ${
                sourceTab === t.id ? 'bg-[#0F1F3D] text-white' : 'bg-[#F1F5F9] text-[#334155] hover:bg-[#E3E8EE]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {sourceTab === 'toppers' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <select
                    value={selectedClassId}
                    onChange={(e) => setSelectedClassId(e.target.value)}
                    className="px-3 py-1.5 text-xs border border-[#CBD5E1] rounded-[8px] bg-white text-[#0F1F3D]"
                  >
                    {db.classes.filter((c) => !c.archived).map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                  <label className="flex items-center gap-1.5 text-xs text-[#334155] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeMarksOption}
                      onChange={(e) => setIncludeMarksOption(e.target.checked)}
                    />
                    Include % summary (recommended OFF: show position only)
                  </label>
                </div>
                <button
                  type="button"
                  onClick={handleBulkToppers}
                  disabled={rankedToppers.filter((r) => r.stu.parentConsent).length === 0}
                  className="px-3.5 py-2 rounded-[10px] text-xs font-semibold bg-[#059669] text-white hover:opacity-90 disabled:opacity-40 inline-flex items-center gap-1.5"
                >
                  <Layers className="w-3.5 h-3.5" />
                  Bulk Create Toppers Cards ({rankedToppers.filter((r) => r.stu.parentConsent).length})
                </button>
              </div>

              {rankedToppers.length === 0 ? (
                <p className="text-xs text-[#64748B]">No exam marks recorded for this class yet.</p>
              ) : (
                <div className="space-y-2">
                  {rankedToppers.map((item, idx) => {
                    const consented = item.stu.parentConsent === true;
                    return (
                      <div
                        key={item.stu.id}
                        className="p-3 rounded-[12px] border border-[#E3E8EE] flex flex-wrap items-center justify-between gap-3 bg-[#F8FAFC]"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-7 h-7 rounded-full bg-[#0F1F3D] text-white text-xs font-bold flex items-center justify-center shrink-0">
                            #{idx + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-[#0F1F3D] truncate">{item.stu.fullName}</p>
                            <p className="text-xs text-[#64748B]">
                              Admission {item.stu.admissionNo} · Section {item.stu.section}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {consented ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-[#DCFCE7] text-[#15803D]">
                              <CheckCircle2 className="w-3 h-3" /> Consent OK
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-[#FEE2E2] text-[#D4574B]">
                              <ShieldAlert className="w-3 h-3" /> No Parent Consent
                            </span>
                          )}
                          <button
                            type="button"
                            disabled={!consented}
                            onClick={() => onApplyPayload(buildTopperPayload(item.stu, idx, item.pct))}
                            className="px-3 py-1.5 rounded-[8px] text-xs font-semibold bg-[#1D4ED8] text-white disabled:opacity-40"
                          >
                            Use in Studio
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {sourceTab === 'student-month' && (
            <div className="space-y-2">
              <p className="text-xs text-[#64748B]">Showing students with verified Parent Consent only:</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {activeStudents
                  .filter((s) => s.parentConsent)
                  .slice(0, 8)
                  .map((stu) => {
                    const cls = db.classes.find((c) => c.id === stu.classId);
                    const secLabel = formatClassSection(cls?.name, stu.section);
                    return (
                      <button
                        key={stu.id}
                        type="button"
                        onClick={() =>
                          onApplyPayload({
                            title: `Student of the Month — ${stu.fullName}`,
                            category: 'Achievements',
                            badgeText: 'STUDENT OF THE MONTH',
                            headline: stu.fullName,
                            subheadline: `${secLabel} · Exemplary Conduct & Punctuality`,
                            bodyText: `Honoring ${stu.fullName} for outstanding classroom participation, neat work, and respectful leadership.`,
                            photoUrl: stu.photoUrl,
                            studentIds: [stu.id],
                            folder: 'Results',
                            tags: ['student-of-month', secLabel.toLowerCase()],
                            caption: `Congratulations to our Student of the Month, ${stu.fullName} (${secLabel})!`,
                            whatsappText: `*Student of the Month:* ${stu.fullName} (${secLabel})!`,
                          })
                        }
                        className="p-3 rounded-[10px] border border-[#E3E8EE] hover:border-[#1D4ED8] text-left flex items-center gap-3 bg-white"
                      >
                        <img src={stu.photoUrl} alt={stu.fullName} className="w-10 h-10 rounded-full object-cover border" />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#0F1F3D] truncate">{stu.fullName}</p>
                          <p className="text-[11px] text-[#64748B]">{secLabel} · Consent Verified</p>
                        </div>
                      </button>
                    );
                  })}
              </div>
            </div>
          )}

          {sourceTab === 'admissions' && (
            <div className="p-4 rounded-[12px] border border-[#E3E8EE] bg-[#F8FAFC] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-[#0F1F3D]">{selectedClass?.name} Live Seat Availability</p>
                  <p className="text-xs text-[#64748B]">
                    {enrolledCount} enrolled / {totalCap} total capacity · {seatsLeft} seats remaining
                  </p>
                </div>
                <select
                  value={selectedClassId}
                  onChange={(e) => setSelectedClassId(e.target.value)}
                  className="px-3 py-1.5 text-xs border border-[#CBD5E1] rounded-[8px] bg-white text-[#0F1F3D]"
                >
                  {db.classes.filter((c) => !c.archived).map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() =>
                  onApplyPayload({
                    title: `Admissions Countdown — ${selectedClass?.name}`,
                    category: 'Admissions',
                    badgeText: seatsLeft > 0 ? `ONLY ${seatsLeft} SEATS LEFT` : 'ADMISSIONS OPEN',
                    headline: `Admissions Open · ${selectedClass?.name}`,
                    subheadline: `Session ${db.settings.academicSessionLabel} · ${seatsLeft} Seats Remaining`,
                    bodyText: `Enroll now at ${db.settings.schoolName}. Experienced faculty, STEM labs, and daily QR Gate Scan parent alerts.`,
                    urduHeadline: 'داخلے جاری ہیں — محدود نشستیں',
                    folder: 'Admissions',
                    tags: ['admissions', 'countdown'],
                    caption: `Limited seats available for ${selectedClass?.name} (${seatsLeft} left) in Session ${db.settings.academicSessionLabel}. Visit the Campus Desk today!`,
                    whatsappText: `*Admissions Update:* Only *${seatsLeft} seats* remaining in ${selectedClass?.name} for ${db.settings.academicSessionLabel}!`,
                  })
                }
                className="px-4 py-2 rounded-[10px] text-xs font-semibold bg-[#1D4ED8] text-white"
              >
                Generate Admission Seat Countdown Post
              </button>
            </div>
          )}

          {sourceTab === 'datesheet' && (
            <div className="space-y-2.5">
              {db.exams.map((ex) => {
                const cls = db.classes.find((c) => c.id === ex.classId);
                return (
                  <div key={ex.id} className="p-3 rounded-[10px] border border-[#E3E8EE] flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-[#0F1F3D]">{ex.title} — {cls?.name}</p>
                      <p className="text-xs text-[#64748B]">Starts {ex.date} · Total Marks: {ex.totalMarks} · {ex.status}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onApplyPayload({
                          title: `${ex.title} (${cls?.name})`,
                          category: 'Notices & Holidays',
                          badgeText: 'EXAM DATESHEET',
                          headline: `${ex.title}`,
                          subheadline: `${cls?.name} · Commencing ${ex.date}`,
                          bodyText: 'Roll number slips are available in Student Portal. Students must bring geometry & stationery kits by 8:15 AM.',
                          urduHeadline: 'امتحانی ڈیٹ شیٹ کا اعلان',
                          folder: 'Notices',
                          tags: ['exams', 'datesheet'],
                          caption: `${ex.title} for ${cls?.name} begins on ${ex.date}. Best of luck to all students!`,
                          whatsappText: `*Exam Datesheet:* ${ex.title} for ${cls?.name} starts ${ex.date}.`,
                        })
                      }
                      className="px-3 py-1.5 rounded-[8px] text-xs font-semibold bg-[#1D4ED8] text-white"
                    >
                      Fill Post
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {sourceTab === 'holiday' && (
            <div className="p-4 rounded-[12px] border border-[#E3E8EE] space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#0F1F3D] mb-1">Holiday / Notice Title</label>
                  <input
                    value={holidayTitle}
                    onChange={(e) => setHolidayTitle(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-[#CBD5E1] rounded-[8px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F1F3D] mb-1">Date</label>
                  <input
                    type="date"
                    value={holidayDate}
                    onChange={(e) => setHolidayDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-[#CBD5E1] rounded-[8px]"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  onApplyPayload({
                    title: holidayTitle,
                    category: 'Notices & Holidays',
                    badgeText: 'OFFICIAL NOTICE',
                    headline: holidayTitle,
                    subheadline: `Campus Closed on ${holidayDate}`,
                    bodyText: `Parents and students are informed that ${db.settings.schoolName} will remain closed on ${holidayDate}. Regular classes resume the next working day.`,
                    urduHeadline: 'تعطیل کا اعلان',
                    urduBody: `تمام والدین کو مطلع کیا جاتا ہے کہ ${holidayDate} کو اسکول بند رہے گا۔`,
                    folder: 'Notices',
                    tags: ['holiday', 'notice'],
                    caption: `Official Notice: Campus will remain closed on ${holidayDate} (${holidayTitle}).`,
                    whatsappText: `*School Holiday Notice:* ${holidayTitle} on ${holidayDate}.`,
                  })
                }
                className="px-4 py-2 rounded-[10px] text-xs font-semibold bg-[#0F1F3D] text-white"
              >
                Create Holiday Notice
              </button>
            </div>
          )}

          {sourceTab === 'ptm' && (
            <div className="space-y-2.5">
              {db.meetings.map((m) => (
                <div key={m.id} className="p-3 rounded-[10px] border border-[#E3E8EE] flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-[#0F1F3D]">{m.title}</p>
                    <p className="text-xs text-[#64748B]">{m.date} · {m.time} · {m.venue}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onApplyPayload({
                        title: m.title,
                        category: 'Events',
                        badgeText: 'CAMPUS EVENT',
                        headline: m.title,
                        subheadline: `${m.date} at ${m.time} · ${m.venue}`,
                        bodyText: m.agenda,
                        folder: 'Events',
                        tags: ['event', 'meeting'],
                        caption: `Save the date! ${m.title} on ${m.date} at ${m.time} (${m.venue}).`,
                        whatsappText: `*Event Invite:* ${m.title} on ${m.date} at ${m.time}.`,
                      })
                    }
                    className="px-3 py-1.5 rounded-[8px] text-xs font-semibold bg-[#1D4ED8] text-white"
                  >
                    Fill Post
                  </button>
                </div>
              ))}
            </div>
          )}

          {sourceTab === 'teacher' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {db.teachers.filter((t) => t.status !== 'Archived').map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() =>
                    onApplyPayload({
                      title: `Faculty Spotlight — ${t.fullName}`,
                      category: 'Achievements',
                      badgeText: 'MEET OUR FACULTY',
                      headline: t.fullName,
                      subheadline: `${t.designation} · ${t.department}`,
                      bodyText: `${t.qualification}. Dedicated mentor specializing in ${t.subjectSpecialty} with ${t.studentFeedbackScore}/5 student feedback.`,
                      photoUrl: t.photoUrl,
                      folder: 'Templates',
                      tags: ['teacher', 'faculty-spotlight'],
                      caption: `Faculty Spotlight: Meet ${t.fullName}, our ${t.designation} (${t.qualification})!`,
                      whatsappText: `*Faculty Spotlight:* ${t.fullName} — ${t.designation} (${t.subjectSpecialty}).`,
                    })
                  }
                  className="p-3 rounded-[10px] border border-[#E3E8EE] hover:border-[#1D4ED8] text-left flex items-center gap-3 bg-white"
                >
                  <div className="w-10 h-10 rounded-full bg-[#EAF3FE] flex items-center justify-center overflow-hidden shrink-0">
                    {t.photoUrl ? (
                      <img src={t.photoUrl} alt={t.fullName} className="w-full h-full object-cover" />
                    ) : (
                      <Users className="w-4 h-4 text-[#1D4ED8]" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0F1F3D] truncate">{t.fullName}</p>
                    <p className="text-[11px] text-[#64748B] truncate">{t.designation}</p>
                  </div>
                </button>
              ))}
            </div>
          )}

          {sourceTab === 'fee' && (
            <div className="p-4 rounded-[12px] border border-[#E3E8EE] bg-[#F8FAFC] space-y-3">
              <p className="text-sm font-bold text-[#0F1F3D]">Monthly Fee Reminder Generator</p>
              <p className="text-xs text-[#64748B]">
                Uses live Fee Rules: Grace period {db.settings.graceDaysAfterDue} days · Late fee {formatPKR(db.settings.lateFeePerDay)}/day.
              </p>
              <button
                type="button"
                onClick={() =>
                  onApplyPayload({
                    title: 'Monthly Fee Submission Reminder',
                    category: "Parents' Info",
                    badgeText: 'FEE REMINDER',
                    headline: 'Monthly Fee Due Reminder',
                    subheadline: `Grace Period: ${db.settings.graceDaysAfterDue} Days · Avoid Late Fine`,
                    bodyText: `Submit monthly challan via Bank, JazzCash, Easypaisa, or Campus Accounts Office. Late fee after due date is ${formatPKR(db.settings.lateFeePerDay)}/day.`,
                    urduHeadline: 'ماہانہ فیس جمع کروانے کی یاددہانی',
                    folder: 'Notices',
                    tags: ['fee', 'reminder'],
                    caption: 'Polite reminder to parents: Please clear monthly tuition challans before the due date to avoid late fee charges.',
                    whatsappText: `*Fee Reminder:* Please clear monthly dues via Bank or JazzCash within ${db.settings.graceDaysAfterDue} grace days.`,
                  })
                }
                className="px-4 py-2 rounded-[10px] text-xs font-semibold bg-[#1D4ED8] text-white"
              >
                Create Fee Reminder Post
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
