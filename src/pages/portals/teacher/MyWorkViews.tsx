import React, { useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CreditCard,
  Download,
  QrCode,
  Trash2,
} from 'lucide-react';
import { TeacherMySalaryView } from '../../../shared/payroll';
import { formatPKR, todayISO } from '../../../utils/formatters';
import { exportTablePDF } from '../../../utils/pdfExporter';
import { PersonAvatar } from '../../../components/Avatar';
import {
  formatShortDate,
  getCardClass,
  getMutedText,
  getStatusBadgeStyle,
  TeacherViewProps,
} from './types';

export const MyAttendanceView: React.FC<TeacherViewProps> = ({ db, teacher, darkMode }) => {
  const card = getCardClass(darkMode);
  const muted = getMutedText(darkMode);
  const sources = db.teacherAttendanceSources || {};
  const records = db.teacherAttendance
    .filter((a) => a.teacherId === teacher.id)
    .sort((a, b) => b.date.localeCompare(a.date));

  const presentCount = records.filter((r) => r.status === 'Present').length;
  const lateCount = records.filter((r) => r.status === 'Late').length;
  const leaveCount = records.filter((r) => r.status === 'On Leave').length;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={`${card} p-4`}>
          <p className={`text-xs font-semibold ${muted}`}>Present Days</p>
          <p className="text-2xl font-bold text-[#1E754E] tabular-nums mt-1">{presentCount}</p>
        </div>
        <div className={`${card} p-4`}>
          <p className={`text-xs font-semibold ${muted}`}>Late Arrivals</p>
          <p className="text-2xl font-bold text-[#9A6216] tabular-nums mt-1">{lateCount}</p>
        </div>
        <div className={`${card} p-4`}>
          <p className={`text-xs font-semibold ${muted}`}>On Leave</p>
          <p className="text-2xl font-bold text-[#2B5AA8] tabular-nums mt-1">{leaveCount}</p>
        </div>
        <div className={`${card} p-4`}>
          <p className={`text-xs font-semibold ${muted}`}>Attendance Rate</p>
          <p className="text-2xl font-bold text-[#4A55B5] tabular-nums mt-1">
            {records.length > 0 ? `${Math.round(((presentCount + lateCount) / records.length) * 100)}%` : '—'}
          </p>
        </div>
      </div>

      <div className={`${card} p-5`}>
        <div className="flex items-center gap-2 mb-3">
          <Calendar className="w-4 h-4 text-[#4A55B5]" />
          <h3 className="text-sm font-bold">Recent Attendance Log (3 Months)</h3>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
          {records.slice(0, 28).map((r) => {
            const src = sources[r.id] || 'Scanned';
            return (
              <div
                key={r.id}
                className={`rounded-xl border p-2.5 text-xs ${
                  darkMode ? 'border-[#243B5E] bg-[#0F203B]' : 'border-[#E3E8EE] bg-[#F6F7F9]'
                }`}
              >
                <p className="font-bold tabular-nums">{formatShortDate(r.date)}</p>
                <span
                  className={`mt-1 inline-block px-1.5 py-0.5 rounded text-[10px] font-bold ${getStatusBadgeStyle(
                    r.status === 'Present' ? 'success' : r.status === 'Late' ? 'warning' : 'info',
                    darkMode
                  )}`}
                >
                  {r.status}
                </span>
                <p className={`text-[10px] ${muted} mt-1 tabular-nums`}>{r.checkInTime} &middot; {src}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const LeaveRequestsView: React.FC<TeacherViewProps> = ({
  db,
  setDb,
  teacher,
  currentAcademicYear,
  darkMode,
  logActivity,
  notify,
}) => {
  const card = getCardClass(darkMode);
  const muted = getMutedText(darkMode);
  const today = todayISO();
  const [leaveType, setLeaveType] = useState<'Casual' | 'Sick' | 'Annual'>('Casual');
  const [fromDate, setFromDate] = useState(today);
  const [toDate, setToDate] = useState(today);
  const [substitute, setSubstitute] = useState('');
  const [reason, setReason] = useState('');

  const myLeaves = db.leaveRequests.filter(
    (l) => l.requesterType === 'Teacher' && l.requesterId === teacher.id
  );

  const balanceOf = (type: 'Casual' | 'Sick' | 'Annual') => {
    const allowed = db.leavePolicies.find((p) => p.type === type)?.daysPerYear ?? 10;
    const used = myLeaves
      .filter((l) => l.leaveType === type && l.status === 'Approved')
      .reduce((acc, l) => acc + l.days, 0);
    return { allowed, used, remaining: Math.max(0, allowed - used) };
  };

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) return;
    const diff = Math.max(
      1,
      Math.round((new Date(`${toDate}T00:00:00`).getTime() - new Date(`${fromDate}T00:00:00`).getTime()) / 86400000) + 1
    );
    setDb((prev) => ({
      ...prev,
      leaveRequests: [
        {
          id: `tlr-${Date.now()}`,
          requesterType: 'Teacher',
          requesterId: teacher.id,
          requesterName: teacher.fullName,
          subLabel: `${teacher.department}${substitute ? ` · Sub: ${substitute}` : ''}`,
          leaveType,
          fromDate,
          toDate,
          days: diff,
          reason: reason.trim(),
          academicYearId: currentAcademicYear?.id || prev.academicYears[0]?.id || 'yr-2026',
          status: 'Pending',
          createdAt: today,
        },
        ...prev.leaveRequests,
      ],
    }));
    logActivity('Teacher Leave Applied', `${teacher.fullName} requested ${diff} day(s) ${leaveType} leave.`);
    notify('Leave request submitted to Admin.', 'success');
    setReason('');
    setSubstitute('');
  };

  const cancelPending = (id: string) => {
    setDb((prev) => ({
      ...prev,
      leaveRequests: prev.leaveRequests.filter((l) => l.id !== id),
    }));
    notify('Pending leave request cancelled.', 'info');
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {(['Casual', 'Sick', 'Annual'] as const).map((t) => {
          const b = balanceOf(t);
          return (
            <div key={t} className={`${card} p-4`}>
              <p className={`text-xs font-semibold ${muted}`}>{t} Leave Balance</p>
              <p className="text-2xl font-bold text-[#4A55B5] tabular-nums mt-1">{b.remaining} days</p>
              <p className={`text-[11px] ${muted} tabular-nums mt-0.5`}>{b.used} used of {b.allowed}</p>
            </div>
          );
        })}
      </div>

      <form onSubmit={handleApply} className={`${card} p-5 space-y-3`}>
        <h3 className="text-sm font-bold">Apply for Leave</h3>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <select value={leaveType} onChange={(e) => setLeaveType(e.target.value as 'Casual' | 'Sick' | 'Annual')} className={`px-3 py-2 text-xs rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`}>
            <option value="Casual">Casual</option>
            <option value="Sick">Sick</option>
            <option value="Annual">Annual</option>
          </select>
          <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className={`px-3 py-2 text-xs rounded-lg border tabular-nums ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`} />
          <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className={`px-3 py-2 text-xs rounded-lg border tabular-nums ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`} />
          <input type="text" placeholder="Suggested substitute teacher" value={substitute} onChange={(e) => setSubstitute(e.target.value)} className={`px-3 py-2 text-xs rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`} />
        </div>
        <textarea rows={2} required placeholder="Reason for leave..." value={reason} onChange={(e) => setReason(e.target.value)} className={`w-full px-3 py-2 text-xs rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE]'}`} />
        <div className="flex justify-end">
          <button type="submit" className="px-4 py-2 rounded-full bg-[#4A55B5] text-white text-xs font-semibold cursor-pointer">Submit Request</button>
        </div>
      </form>

      <div className={`${card} p-5 space-y-2.5`}>
        <h3 className="text-sm font-bold">Leave History</h3>
        {myLeaves.length === 0 ? (
          <p className={`text-xs ${muted}`}>No leave applications submitted.</p>
        ) : (
          myLeaves.map((l) => (
            <div key={l.id} className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${darkMode ? 'border-[#243B5E] bg-[#0F203B]' : 'border-[#E3E8EE] bg-[#F6F7F9]'}`}>
              <div>
                <p className="text-xs font-bold">{l.leaveType} Leave &middot; <span className="tabular-nums">{l.days} day(s)</span></p>
                <p className={`text-[11px] ${muted} tabular-nums`}>{formatShortDate(l.fromDate)} – {formatShortDate(l.toDate)} &middot; {l.reason}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getStatusBadgeStyle(l.status === 'Approved' ? 'success' : l.status === 'Rejected' ? 'danger' : 'warning', darkMode)}`}>
                  {l.status}
                </span>
                {l.status === 'Pending' && (
                  <button type="button" onClick={() => cancelPending(l.id)} className="text-[#A8382E] hover:underline text-[11px] font-semibold inline-flex items-center gap-0.5 cursor-pointer">
                    <Trash2 className="w-3 h-3" /> Cancel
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

export const SalaryPayslipsView: React.FC<TeacherViewProps> = ({ db, teacher, darkMode }) => {
  const card = getCardClass(darkMode);
  const muted = getMutedText(darkMode);
  const slips = db.payrollRuns.filter((p) => p.staffId === teacher.id);
  const totalTax = slips.reduce((a, b) => a + (b.taxDeduction || 0), 0);
  const totalEobi = slips.reduce((a, b) => a + (b.eobiDeduction || 0), 0);
  const totalPf = slips.reduce((a, b) => a + (b.pfDeduction || 0), 0);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className={`${card} p-4`}>
          <p className={`text-xs font-semibold ${muted}`}>Income Tax Summary ({slips.length}m)</p>
          <p className="text-xl font-bold tabular-nums mt-1">{formatPKR(totalTax)}</p>
        </div>
        <div className={`${card} p-4`}>
          <p className={`text-xs font-semibold ${muted}`}>EOBI Contribution ({slips.length}m)</p>
          <p className="text-xl font-bold tabular-nums mt-1">{formatPKR(totalEobi)}</p>
        </div>
        <div className={`${card} p-4`}>
          <p className={`text-xs font-semibold ${muted}`}>Provident Fund ({slips.length}m)</p>
          <p className="text-xl font-bold text-[#4A55B5] tabular-nums mt-1">{formatPKR(totalPf)}</p>
        </div>
      </div>

      <TeacherMySalaryView teacher={teacher} />
    </div>
  );
};

export const TeacherIdCardView: React.FC<TeacherViewProps> = ({
  db,
  setDb,
  teacher,
  darkMode,
  logActivity,
  notify,
}) => {
  const card = getCardClass(darkMode);
  const muted = getMutedText(darkMode);
  const lostAt = db.teacherPortalPrefs?.[teacher.id]?.lostCardReportedAt;

  const reportLost = () => {
    setDb((prev) => ({
      ...prev,
      teacherPortalPrefs: {
        ...(prev.teacherPortalPrefs || {}),
        [teacher.id]: {
          ...(prev.teacherPortalPrefs?.[teacher.id] || {
            inAppAlerts: true,
            smsAlerts: true,
            whatsappAlerts: false,
            leaveAlerts: true,
            faceConsent: false,
            qrConsent: true,
          }),
          lostCardReportedAt: todayISO(),
        },
      },
    }));
    logActivity('Teacher ID Card Reported Lost', `${teacher.fullName} reported staff ID card lost.`);
    notify('Lost ID card reported to Admin office.', 'warning');
  };

  const downloadPdf = async () => {
    await exportTablePDF({
      filename: `faculty_id_${teacher.employeeId}.pdf`,
      school: db.settings,
      title: `Faculty ID Card — ${teacher.fullName}`,
      subtitle: `Employee ID: ${teacher.employeeId} · ${teacher.designation}`,
      headers: ['Field', 'Details'],
      rows: [
        ['Full Name', teacher.fullName],
        ['Employee ID', teacher.employeeId],
        ['Department', teacher.department],
        ['Subject', teacher.subjectSpecialty],
        ['Phone', teacher.phone],
        ['Emergency Contact', db.settings.phone],
      ],
    });
    notify('Staff ID card PDF downloaded.', 'success');
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Front */}
        <div className="spotlight-card rounded-2xl overflow-hidden border border-[#E3E8EE] bg-white text-[#1B2140] shadow-sm">
          <div className="px-5 py-4 text-white flex items-center gap-3" style={{ background: 'linear-gradient(125deg, #3B469B 0%, #4A55B5 100%)' }}>
            <img src={db.settings.logoUrl} alt="School Crest" className="w-10 h-10 rounded-lg bg-white p-1 object-contain" />
            <div className="min-w-0">
              <p className="text-sm font-bold truncate">{db.settings.schoolName}</p>
              <p className="text-[10px] uppercase tracking-widest text-white/80">Official Faculty Identity Card</p>
            </div>
          </div>
          <div className="p-5 flex items-center gap-4">
            <PersonAvatar name={teacher.fullName} photoUrl={teacher.photoUrl} size="lg" />
            <div className="min-w-0 text-xs space-y-1">
              <p className="text-base font-bold text-[#1B2140]">{teacher.fullName}</p>
              <p className="text-[#4A55B5] font-semibold">{teacher.designation} &middot; {teacher.department}</p>
              <p className="tabular-nums text-[#555E7B]">ID: <strong>{teacher.employeeId}</strong></p>
              <p className="text-[#555E7B]">Specialty: {teacher.subjectSpecialty}</p>
            </div>
          </div>
        </div>

        {/* Back */}
        <div className={`${card} p-5 flex flex-col justify-between gap-4`}>
          <div className="flex items-start justify-between gap-3">
            <div className="text-xs space-y-1.5">
              <p className="font-bold text-sm">Verification &amp; Return Info</p>
              <p className={muted}>Campus Phone: <span className="tabular-nums font-medium">{db.settings.phone}</span></p>
              <p className={muted}>Email: {db.settings.email}</p>
              <p className={muted}>Address: {db.settings.address}</p>
              <p className={muted}>Joining Date: <span className="tabular-nums">{teacher.joiningDate}</span></p>
            </div>
            <div className="w-20 h-20 rounded-xl border border-[#E3E8EE] bg-white p-2 flex items-center justify-center shrink-0">
              <QrCode className="w-14 h-14 text-[#3B469B]" />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={downloadPdf} className="px-4 py-2 rounded-full bg-[#4A55B5] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
              <Download className="w-3.5 h-3.5" /> Download PDF
            </button>
            <button type="button" onClick={reportLost} className="px-4 py-2 rounded-full border border-[#D4574B]/40 text-[#A8382E] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
              <CreditCard className="w-3.5 h-3.5" /> Report Lost
            </button>
          </div>
          {lostAt && (
            <div className={`rounded-lg px-3 py-2 text-xs flex items-center gap-2 ${getStatusBadgeStyle('warning', darkMode)}`}>
              <AlertTriangle className="w-3.5 h-3.5" /> Lost card reported on {lostAt}. Replacement pending Admin review.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
