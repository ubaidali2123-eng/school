import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Lock,
  PhoneCall,
  Search,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import { MissedScanAlert, SchoolDatabase, Student } from '../../types/school';
import { todayISO } from '../../utils/formatters';
import { exportTablePDF } from '../../utils/pdfExporter';

export const ConsentAndDataLockCards: React.FC<{
  compact?: boolean;
  onManageConsent?: () => void;
  consentStatus?: 'Consented' | 'Consent pending' | 'Withdrawn';
}> = ({ compact = false, onManageConsent, consentStatus }) => (
  <div className={`grid grid-cols-1 ${compact ? 'md:grid-cols-2' : 'lg:grid-cols-2'} gap-4`}>
    {/* "Ijazat se" Card — non-pink soft indigo/teal */}
    <div className="fan-card-shell spotlight-card rounded-2xl border border-[#BFDBFE] bg-white p-5 space-y-2.5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-[#0F1F3D]">Ijazat se (Parent Consent)</h4>
            <p className="text-[11px] text-[#555E7B]">Signature &amp; date required before alerts</p>
          </div>
        </div>
        {consentStatus && (
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
              consentStatus === 'Consented'
                ? 'bg-[#E6F6EE] text-[#1E754E] border border-[#BCE5D1]'
                : 'bg-[#FDF3E3] text-[#9A6216] border border-[#F0D3A1]'
            }`}
          >
            {consentStatus}
          </span>
        )}
      </div>
      <p className="text-xs text-[#555E7B] leading-relaxed">
        Parents opt in to missed gate scan alerts at admission or inside Settings &amp; Privacy with e-signature and
        date. No alert is sent without consent; Admin sees <strong>Consent pending</strong> until collected. Parents
        can withdraw consent anytime.
      </p>
      {onManageConsent && (
        <button
          type="button"
          onClick={onManageConsent}
          className="px-3.5 py-1.5 rounded-full bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer hover:opacity-95"
        >
          Manage Consent
        </button>
      )}
    </div>

    {/* "Data lock" Card — non-pink navy/slate */}
    <div className="fan-card-shell spotlight-card rounded-2xl border border-[#CBD5E1] bg-white p-5 space-y-2.5">
      <div className="flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-[#EAF1FC] text-[#2B5AA8] flex items-center justify-center shrink-0">
          <Lock className="w-4 h-4" />
        </div>
        <div>
          <h4 className="text-sm font-bold text-[#0F1F3D]">Data lock (Access Protection)</h4>
          <p className="text-[11px] text-[#555E7B]">Strict need-to-know school access only</p>
        </div>
      </div>
      <p className="text-xs text-[#555E7B] leading-relaxed">
        Scan times, parent replies, and emergency notes are visible only to Admin, Principal, and the student&apos;s
        class teacher. Never shared outside school, never used in Social Media posts, and excluded from exports unless
        Admin explicitly enables it.
      </p>
    </div>
  </div>
);

export const ParentSchoolAlertCard: React.FC<{
  db: SchoolDatabase;
  setDb: React.Dispatch<React.SetStateAction<SchoolDatabase>>;
  student: Student;
  isUrdu: boolean;
  darkMode?: boolean;
  logActivity: (action: string, details: string) => void;
  notify: (msg: string, tone?: 'success' | 'info' | 'warning' | 'danger') => void;
}> = ({ db, setDb, student, isUrdu, darkMode = false, logActivity, notify }) => {
  const today = todayISO();
  const alert = (db.missedScanAlerts || []).find(
    (a) => a.studentId === student.id && a.date === today && a.status !== 'Resolved'
  );
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [reason, setReason] = useState<'Bimaar' | 'Family kaam' | 'Safar' | 'Other'>('Bimaar');
  const [note, setNote] = useState('');
  const [medFile, setMedFile] = useState('');
  const [emergencyNote, setEmergencyNote] = useState('');
  const [emergencyOpen, setEmergencyOpen] = useState(false);

  if (!alert) return null;

  const submitLeaveReply = () => {
    const timeLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setDb((prev) => ({
      ...prev,
      missedScanAlerts: (prev.missedScanAlerts || []).map((a) =>
        a.id === alert.id
          ? {
              ...a,
              status: 'Leave informed',
              parentReply: 'Haan, bimaar hai',
              parentReplyReason: reason,
              parentReplyNote: note.trim() || `Informed via portal (${reason}).`,
              parentReplyAt: timeLabel,
              medicalNoteName: medFile || undefined,
              teacherNotified: true,
            }
          : a
      ),
      commLogs: [
        {
          id: `msa-lv-${Date.now()}`,
          recipientLabel: 'Class Teacher & Admin',
          channel: 'in-app',
          templateName: 'Parent Leave Reply',
          message: `${student.fullName} marked Leave (informed by parent) — ${reason}.`,
          sentAt: timeLabel,
          status: 'Delivered',
        },
        ...prev.commLogs,
      ],
    }));
    logActivity('Missed Scan — Leave Informed', `Parent of ${student.fullName} replied "Haan, bimaar hai" (${reason}).`);
    notify('Leave (informed by parent) recorded and class teacher notified.', 'success');
    setLeaveOpen(false);
  };

  const submitEmergency = () => {
    const timeLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setDb((prev) => ({
      ...prev,
      missedScanAlerts: (prev.missedScanAlerts || []).map((a) =>
        a.id === alert.id
          ? {
              ...a,
              status: 'Emergency',
              parentReply: 'Nahi! Gaya tha',
              parentReplyNote: emergencyNote.trim() || 'Child left home for school; not scanned at gate.',
              parentReplyAt: timeLabel,
              emergencyStage: 'Called',
              principalNotified: true,
              teacherNotified: true,
            }
          : a
      ),
      commLogs: [
        {
          id: `msa-em-${Date.now()}`,
          recipientLabel: 'Admin, Principal & Class Teacher',
          channel: 'SMS',
          templateName: 'EMERGENCY: Student Not At School',
          message: `URGENT: Parent of ${student.fullName} (${alert.classLabel}) pressed "Nahi! Gaya tha". Please call ${alert.guardianPhone} immediately.`,
          sentAt: timeLabel,
          status: 'Delivered',
        },
        ...prev.commLogs,
      ],
    }));
    logActivity('EMERGENCY Missed Scan Escalation', `Parent of ${student.fullName} reported "Nahi! Gaya tha" — Admin & Principal alerted!`);
    notify('Emergency alert sent immediately to Admin, Principal, and Class Teacher.', 'danger');
    setEmergencyOpen(false);
  };

  const isEmergency = alert.status === 'Emergency';
  const isLeave = alert.status === 'Leave informed';

  return (
    <div
      className={`fan-card-shell spotlight-card rounded-2xl border p-5 space-y-3 shadow-sm ${
        isEmergency
          ? 'border-[#D4574B] bg-[#FDECEA] text-[#7A2018]'
          : isLeave
          ? 'border-[#BCE5D1] bg-[#E6F6EE] text-[#1E754E]'
          : darkMode
          ? 'border-[#D9902F]/60 bg-[#3B2A12] text-[#FDE68A]'
          : 'border-[#F0D3A1] bg-[#FDF3E3] text-[#7A4B0E]'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <AlertTriangle className={`w-5 h-5 shrink-0 ${isEmergency ? 'text-[#D4574B]' : isLeave ? 'text-[#2E9E6B]' : 'text-[#D9902F]'}`} />
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.08em]">SCHOOL ALERTS</p>
            <h3 className={`text-base font-bold mt-0.5 ${isUrdu ? 'font-urdu text-right' : ''}`}>
              {isUrdu
                ? `کیا ${student.fullName} آج چھٹی پر ہے؟`
                : `Kya ${student.fullName} aaj chhutti par hai?`}
            </h3>
          </div>
        </div>
        <span className="text-xs font-semibold tabular-nums">
          {isUrdu ? `گیٹ اسکین نہیں ہوا · ${alert.cutoffTime}` : `Gate scan nahi hua · ${alert.cutoffTime}`}
        </span>
      </div>

      {isEmergency ? (
        <p className="text-xs font-semibold">
          Emergency escalation active ({alert.emergencyStage || 'Called'}). Admin, Principal, and Class Teacher have
          been notified and are calling <span className="tabular-nums">{alert.guardianPhone}</span>.
        </p>
      ) : isLeave ? (
        <p className="text-xs font-medium">
          Leave (informed by parent) recorded — Reason: <strong>{alert.parentReplyReason}</strong>. Class teacher
          notified.
        </p>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => {
                setLeaveOpen(true);
                setEmergencyOpen(false);
              }}
              className="px-4 py-2 rounded-full bg-[#2E9E6B] text-white text-xs font-semibold cursor-pointer hover:opacity-95"
            >
              {isUrdu ? 'ہاں، بیمار ہے' : 'Haan, bimaar hai'}
            </button>
            <button
              type="button"
              onClick={() => {
                setEmergencyOpen(true);
                setLeaveOpen(false);
              }}
              className="px-4 py-2 rounded-full bg-[#D4574B] text-white text-xs font-semibold cursor-pointer hover:opacity-95"
            >
              {isUrdu ? 'نہیں! گیا تھا' : 'Nahi! Gaya tha'}
            </button>
          </div>

          {leaveOpen && (
            <div className="rounded-xl bg-white text-[#0F1F3D] border border-[#E3E8EE] p-4 space-y-2.5">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(['Bimaar', 'Family kaam', 'Safar', 'Other'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setReason(r)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                      reason === r ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]' : 'border-[#E3E8EE] hover:bg-[#F6F7F9]'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Optional note for class teacher..."
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#E3E8EE]"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-[11px] font-medium text-[#1D4ED8] cursor-pointer">
                  Attach medical note (optional):{' '}
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    onChange={(e) => setMedFile(e.target.files?.[0]?.name || '')}
                    className="ml-1 text-[11px]"
                  />
                </label>
                <button
                  type="button"
                  onClick={submitLeaveReply}
                  className="px-4 py-1.5 rounded-full bg-[#2E9E6B] text-white text-xs font-semibold cursor-pointer"
                >
                  Confirm Leave
                </button>
              </div>
            </div>
          )}

          {emergencyOpen && (
            <div className="rounded-xl bg-white text-[#7A2018] border border-[#D4574B] p-4 space-y-2.5">
              <p className="text-xs font-bold">
                Emergency Escalation: Confirm that {student.fullName} left home for school today.
              </p>
              <input
                type="text"
                value={emergencyNote}
                onChange={(e) => setEmergencyNote(e.target.value)}
                placeholder="Time left home / van stop / details..."
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#F2C0BB]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEmergencyOpen(false)}
                  className="px-3 py-1.5 rounded-lg border border-[#E3E8EE] text-xs font-semibold text-[#0F1F3D] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={submitEmergency}
                  className="px-4 py-1.5 rounded-full bg-[#D4574B] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" /> Send Emergency Alert
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const TeacherMissedScanPanel: React.FC<{
  db: SchoolDatabase;
  setDb: React.Dispatch<React.SetStateAction<SchoolDatabase>>;
  teacherName: string;
  myStudentIds: Set<string>;
  darkMode?: boolean;
  logActivity: (action: string, details: string) => void;
  notify: (msg: string, tone?: 'success' | 'info' | 'warning' | 'danger') => void;
}> = ({ db, setDb, teacherName, myStudentIds, darkMode = false, logActivity, notify }) => {
  const today = todayISO();
  const [remarks, setRemarks] = useState<Record<string, string>>({});
  const alerts = (db.missedScanAlerts || []).filter(
    (a) => a.date === today && myStudentIds.has(a.studentId)
  );

  if (alerts.length === 0) return null;

  const saveRemark = (alert: MissedScanAlert) => {
    const text = (remarks[alert.id] ?? alert.teacherRemark ?? '').trim();
    if (!text) return;
    setDb((prev) => ({
      ...prev,
      missedScanAlerts: (prev.missedScanAlerts || []).map((a) =>
        a.id === alert.id ? { ...a, teacherRemark: text } : a
      ),
    }));
    logActivity('Teacher Missed Scan Remark', `${teacherName} added remark for ${alert.studentName}.`);
    notify('Remark saved (read-only alert result preserved).', 'success');
  };

  return (
    <div
      className={`spotlight-card rounded-[14px] border p-5 space-y-3 ${
        darkMode ? 'bg-[#132645] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE] text-[#0F1F3D]'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold">Missed Gate Scan Alerts (My Class Only)</h3>
          <p className="text-xs text-[#64748B]">View parent reply status and add a remark. Alert outcome is Admin-only.</p>
        </div>
        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EFF6FF] text-[#1D4ED8]">
          {alerts.length} today
        </span>
      </div>
      <div className="space-y-2">
        {alerts.map((a) => (
          <div
            key={a.id}
            className={`rounded-xl border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
              a.status === 'Emergency'
                ? 'border-[#D4574B] bg-[#FDECEA] text-[#7A2018]'
                : darkMode
                ? 'border-[#243B5E] bg-[#0F203B]'
                : 'border-[#E3E8EE] bg-[#F6F7F9]'
            }`}
          >
            <div className="text-xs">
              <p className="font-bold">
                {a.studentName} <span className="font-normal opacity-75">({a.classLabel})</span>
              </p>
              <p className="opacity-80 mt-0.5">
                Status: <strong>{a.status}</strong> &middot; Parent reply: <strong>{a.parentReply || 'Pending'}</strong>
                {a.parentReplyReason ? ` (${a.parentReplyReason})` : ''}
              </p>
            </div>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={remarks[a.id] ?? a.teacherRemark ?? ''}
                onChange={(e) => setRemarks((p) => ({ ...p, [a.id]: e.target.value }))}
                placeholder="Add class remark..."
                className="px-2.5 py-1 text-xs rounded-lg border border-[#E3E8EE] bg-white text-[#0F1F3D]"
              />
              <button
                type="button"
                onClick={() => saveRemark(a)}
                className="px-3 py-1 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer"
              >
                Save
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const MissedScanAdminPanel: React.FC<{
  db: SchoolDatabase;
  setDb: React.Dispatch<React.SetStateAction<SchoolDatabase>>;
  logActivity: (action: string, details: string) => void;
}> = ({ db, setDb, logActivity }) => {
  const today = todayISO();
  const [classFilter, setClassFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'All' | MissedScanAlert['status']>('All');
  const [query, setQuery] = useState('');
  const [resolving, setResolving] = useState<MissedScanAlert | null>(null);
  const [resReason, setResReason] = useState('Confirmed with parent by phone');
  const [resBy, setResBy] = useState('Admin Office');
  const [resOutcome, setResOutcome] = useState('Student safe at home.');
  const [noteModal, setNoteModal] = useState<MissedScanAlert | null>(null);
  const [noteText, setNoteText] = useState('');
  const [feedback, setFeedback] = useState('');

  const allToday = useMemo(
    () => (db.missedScanAlerts || []).filter((a) => a.date === today),
    [db.missedScanAlerts, today]
  );

  const counts = {
    total: allToday.length,
    leave: allToday.filter((a) => a.status === 'Leave informed').length,
    awaiting: allToday.filter((a) => a.status === 'Awaiting').length,
    emergency: allToday.filter((a) => a.status === 'Emergency').length,
    resolved: allToday.filter((a) => a.status === 'Resolved').length,
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allToday
      .filter((a) => {
        if (classFilter !== 'All' && a.classId !== classFilter) return false;
        if (statusFilter !== 'All' && a.status !== statusFilter) return false;
        if (q && !`${a.studentName} ${a.classLabel} ${a.guardianPhone}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => (a.status === 'Emergency' ? -1 : b.status === 'Emergency' ? 1 : 0));
  }, [allToday, classFilter, statusFilter, query]);

  const setEmergencyStage = (alert: MissedScanAlert, stage: NonNullable<MissedScanAlert['emergencyStage']>) => {
    setDb((prev) => ({
      ...prev,
      missedScanAlerts: (prev.missedScanAlerts || []).map((a) =>
        a.id === alert.id ? { ...a, emergencyStage: stage } : a
      ),
    }));
    logActivity('Emergency Call Update', `${alert.studentName}: marked "${stage}".`);
    setFeedback(`${alert.studentName} marked "${stage}".`);
    setTimeout(() => setFeedback(''), 2800);
  };

  const handleResolveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolving) return;
    const t = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setDb((prev) => ({
      ...prev,
      missedScanAlerts: (prev.missedScanAlerts || []).map((a) =>
        a.id === resolving.id
          ? {
              ...a,
              status: 'Resolved',
              resolvedReason: resReason,
              resolvedBy: resBy,
              resolvedAt: t,
              resolvedOutcome: resOutcome,
            }
          : a
      ),
    }));
    logActivity('Missed Scan Resolved', `${resolving.studentName} resolved by ${resBy}: ${resOutcome}`);
    setResolving(null);
    setFeedback('Alert resolved and recorded in Activity Log.');
    setTimeout(() => setFeedback(''), 2800);
  };

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteModal) return;
    setDb((prev) => ({
      ...prev,
      missedScanAlerts: (prev.missedScanAlerts || []).map((a) =>
        a.id === noteModal.id ? { ...a, notes: noteText.trim(), emergencyNotes: noteText.trim() } : a
      ),
    }));
    logActivity('Missed Scan Note Added', `Note added for ${noteModal.studentName}.`);
    setNoteModal(null);
  };

  const handleExport = async () => {
    if (!db.missedScanSettings?.allowInExports) {
      setFeedback('Export blocked by Data lock. Enable "Allow in exports" in Settings > Notification & Gate.');
      setTimeout(() => setFeedback(''), 3500);
      return;
    }
    await exportTablePDF({
      filename: `missed_gate_scan_${today}.pdf`,
      school: db.settings,
      title: 'Missed Gate Scan Alerts',
      subtitle: `Date: ${today} · Total: ${filtered.length}`,
      headers: ['Student', 'Class', 'Phone', 'Sent', 'Reply', 'Status'],
      rows: filtered.map((a) => [
        a.studentName,
        a.classLabel,
        a.guardianPhone,
        a.alertSentAt,
        a.parentReply || 'Pending',
        a.status,
      ]),
    });
    logActivity('Missed Scan Export', `Exported ${filtered.length} missed gate scan rows.`);
  };

  const emergencies = allToday.filter((a) => a.status === 'Emergency');

  return (
    <div className="space-y-5">
      {emergencies.length > 0 && (
        <div className="rounded-2xl border-2 border-[#D4574B] bg-[#FDECEA] p-5 space-y-3">
          {emergencies.map((em) => (
            <div key={em.id} className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="text-[#7A2018]">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
                  <AlertTriangle className="w-4 h-4 text-[#D4574B]" />
                  Student not at school — EMERGENCY ESCALATION
                </div>
                <p className="text-base font-bold mt-1">
                  {em.studentName} &middot; {em.classLabel} &middot;{' '}
                  <span className="tabular-nums">{em.guardianPhone}</span>
                </p>
                <p className="text-xs mt-0.5">
                  Last gate scan: {em.lastGateScan || '—'} &middot; Replied: {em.parentReplyAt || '—'} &middot;{' '}
                  {em.parentReplyNote}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(['Called', 'Reached parent', 'Student located', 'Escalated to principal'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setEmergencyStage(em, st)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                      em.emergencyStage === st
                        ? 'bg-[#D4574B] text-white'
                        : 'bg-white border border-[#F2C0BB] text-[#7A2018]'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {feedback && (
        <div className="rounded-xl bg-[#E6F6EE] border border-[#BCE5D1] px-4 py-2.5 text-xs font-semibold text-[#1E754E] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {feedback}
        </div>
      )}

      {/* 5 Number Cards with non-pink fan-out hover effect */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { label: 'Not arrived', value: counts.total, bg: 'bg-[#EEF2F5] text-[#0F1F3D] border-[#D7DFE4]' },
          { label: 'Parent informed (leave)', value: counts.leave, bg: 'bg-[#E6F6EE] text-[#1E754E] border-[#BCE5D1]' },
          { label: 'Awaiting reply', value: counts.awaiting, bg: 'bg-[#FDF3E3] text-[#9A6216] border-[#F0D3A1]' },
          { label: 'Emergency (Nahi pressed)', value: counts.emergency, bg: 'bg-[#FDECEA] text-[#A8382E] border-[#F2C0BB]' },
          { label: 'Resolved today', value: counts.resolved, bg: 'bg-[#EAF1FC] text-[#2B5AA8] border-[#C0D4F4]' },
        ].map((k) => (
          <div key={k.label} className={`fan-card-shell spotlight-card rounded-2xl border p-4 ${k.bg}`}>
            <p className="text-[11px] font-bold uppercase tracking-wider opacity-85">{k.label}</p>
            <p className="text-3xl font-bold tabular-nums mt-1">{k.value}</p>
          </div>
        ))}
      </div>

      {/* Filters & Export */}
      <div className="spotlight-card rounded-2xl border border-[#E3E8EE] bg-white p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2 items-center">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search student or phone..."
              className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-[#E3E8EE]"
            />
          </div>
          <select value={classFilter} onChange={(e) => setClassFilter(e.target.value)} className="px-3 py-1.5 text-xs rounded-lg border border-[#E3E8EE]">
            <option value="All">All classes</option>
            {db.classes.filter((c) => !c.archived).map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as 'All' | MissedScanAlert['status'])} className="px-3 py-1.5 text-xs rounded-lg border border-[#E3E8EE]">
            <option value="All">All statuses</option>
            <option value="Emergency">Emergency</option>
            <option value="Awaiting">Awaiting</option>
            <option value="Leave informed">Leave informed</option>
            <option value="Resolved">Resolved</option>
          </select>
        </div>
        <button
          type="button"
          onClick={handleExport}
          className="px-3.5 py-1.5 rounded-lg bg-[#0F1F3D] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" /> Export PDF
        </button>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-[#E3E8EE] bg-white overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-[#F6F7F9] text-[#555E7B]">
            <tr>
              <th className="text-left px-4 py-3 font-semibold">Student</th>
              <th className="text-left px-4 py-3 font-semibold">Class</th>
              <th className="text-left px-4 py-3 font-semibold">Guardian Phone</th>
              <th className="text-left px-4 py-3 font-semibold">Alert Sent</th>
              <th className="text-left px-4 py-3 font-semibold">Parent Reply</th>
              <th className="text-left px-4 py-3 font-semibold">Status</th>
              <th className="text-right px-4 py-3 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E3E8EE]">
            {filtered.map((a) => (
              <tr key={a.id} className={a.status === 'Emergency' ? 'bg-[#FDECEA]/70' : 'hover:bg-[#F6F7F9]/60'}>
                <td className="px-4 py-3 font-semibold">
                  <div>{a.studentName}</div>
                  {a.consentStatus === 'Consent pending' && (
                    <span className="text-[10px] font-bold text-[#9A6216]">Consent pending</span>
                  )}
                  {a.arrivedLaterAt && (
                    <span className="text-[10px] font-bold text-[#1E754E] block">Arrived {a.arrivedLaterAt}</span>
                  )}
                </td>
                <td className="px-4 py-3">{a.classLabel}</td>
                <td className="px-4 py-3 tabular-nums">{a.guardianPhone}</td>
                <td className="px-4 py-3 tabular-nums">
                  {a.alertSentAt}
                  {a.noReplyAfterReminder && (
                    <span className="block text-[10px] font-semibold text-[#9A6216]">No reply from parent</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <span className="font-medium">{a.parentReply || 'Pending'}</span>
                  {a.parentReplyReason && <span className="block text-[10px] text-[#555E7B]">{a.parentReplyReason}</span>}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      a.status === 'Emergency'
                        ? 'bg-[#D4574B] text-white'
                        : a.status === 'Leave informed'
                        ? 'bg-[#E6F6EE] text-[#1E754E]'
                        : a.status === 'Resolved'
                        ? 'bg-[#EAF1FC] text-[#2B5AA8]'
                        : 'bg-[#FDF3E3] text-[#9A6216]'
                    }`}
                  >
                    {a.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                  <button
                    type="button"
                    onClick={() => setEmergencyStage(a, 'Called')}
                    className="px-2 py-1 rounded border border-[#E3E8EE] hover:bg-[#EFF6FF] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <PhoneCall className="w-3 h-3" /> Call
                  </button>
                  <button
                    type="button"
                    onClick={() => setResolving(a)}
                    className="px-2 py-1 rounded bg-[#1D4ED8] text-white font-semibold cursor-pointer"
                  >
                    Resolve
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNoteModal(a);
                      setNoteText(a.notes || '');
                    }}
                    className="px-2 py-1 rounded border border-[#E3E8EE] hover:bg-[#F6F7F9] cursor-pointer"
                  >
                    Note
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Consent & Data Lock Cards */}
      <ConsentAndDataLockCards />

      {/* Resolve Modal */}
      {resolving && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45">
          <form onSubmit={handleResolveSubmit} className="w-full max-w-md rounded-2xl bg-white border border-[#E3E8EE] p-6 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Resolve Alert — {resolving.studentName}</h3>
              <button type="button" onClick={() => setResolving(null)}><X className="w-4 h-4" /></button>
            </div>
            <input type="text" required value={resReason} onChange={(e) => setResReason(e.target.value)} placeholder="Reason" className="w-full px-3 py-2 text-xs rounded-lg border border-[#E3E8EE]" />
            <input type="text" required value={resBy} onChange={(e) => setResBy(e.target.value)} placeholder="Who spoke to the parent" className="w-full px-3 py-2 text-xs rounded-lg border border-[#E3E8EE]" />
            <textarea rows={2} required value={resOutcome} onChange={(e) => setResOutcome(e.target.value)} placeholder="Outcome details" className="w-full px-3 py-2 text-xs rounded-lg border border-[#E3E8EE]" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setResolving(null)} className="px-4 py-1.5 rounded-lg border border-[#E3E8EE] text-xs font-semibold">Cancel</button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#2E9E6B] text-white text-xs font-semibold">Mark Resolved</button>
            </div>
          </form>
        </div>
      )}

      {/* Note Modal */}
      {noteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45">
          <form onSubmit={handleSaveNote} className="w-full max-w-sm rounded-2xl bg-white border border-[#E3E8EE] p-6 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">Call Note — {noteModal.studentName}</h3>
              <button type="button" onClick={() => setNoteModal(null)}><X className="w-4 h-4" /></button>
            </div>
            <textarea rows={3} value={noteText} onChange={(e) => setNoteText(e.target.value)} className="w-full px-3 py-2 text-xs rounded-lg border border-[#E3E8EE]" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setNoteModal(null)} className="px-3 py-1.5 rounded-lg border border-[#E3E8EE] text-xs">Cancel</button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold">Save Note</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
