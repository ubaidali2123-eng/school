import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CreditCard,
  Download,
  Eye,
  MessageSquare,
  Printer,
  Send,
} from 'lucide-react';
import { CertificateTemplate, IssuedCertificate } from '../../../types/school';
import { todayISO } from '../../../utils/formatters';
import { exportCertificatePDF, exportIdCardsPDF } from '../../../utils/pdfExporter';
import { CertificateArtwork } from '../../../components/CertificateArtwork';
import {
  formatShortDate,
  getCardClass,
  getMutedText,
  getStatusBadgeStyle,
  getSubtleClass,
  StudentViewProps,
} from './types';

function SimpleQrSvg({ value }: { value: string }) {
  // Deterministic crisp SVG matrix representing student admission QR code
  const seed = value.split('').reduce((acc, ch) => acc + ch.charCodeAt(0) * 17, 13);
  const cells: boolean[] = [];
  for (let i = 0; i < 49; i++) {
    const r = Math.floor(i / 7);
    const c = i % 7;
    const corner = (r < 2 && c < 2) || (r < 2 && c > 4) || (r > 4 && c < 2);
    cells.push(corner || ((seed + i * 31 + r * 7 + c * 13) % 3 === 0));
  }
  return (
    <svg width="70" height="70" viewBox="0 0 70 70" className="bg-white p-1 rounded-[6px] border border-[#CBD5E1]" aria-label={`QR ${value}`}>
      {cells.map((on, i) =>
        on ? (
          <rect key={i} x={(i % 7) * 10} y={Math.floor(i / 7) * 10} width="8.5" height="8.5" rx="1" fill="#0A7B66" />
        ) : null
      )}
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/* 13) ID CARD                                                                */
/* -------------------------------------------------------------------------- */
export const IdCardView: React.FC<StudentViewProps> = ({
  db,
  setDb,
  student,
  studentClass,
  sectionLabel,
  currentAcademicYear,
  darkMode,
  logActivity,
  notify,
}) => {
  const lostDate = db.studentPortalPrefs?.[student.id]?.lostCardReportedAt;

  const handleReportLost = () => {
    const today = todayISO();
    setDb((prev) => ({
      ...prev,
      studentPortalPrefs: {
        ...(prev.studentPortalPrefs || {}),
        [student.id]: {
          inAppAlerts: true,
          smsAlerts: true,
          whatsappAlerts: false,
          ...(prev.studentPortalPrefs?.[student.id] || {}),
          lostCardReportedAt: today,
        },
      },
    }));
    logActivity('Lost ID Card Reported', `${student.fullName} (${student.admissionNo}) reported lost student ID card`);
    notify('Lost ID card reported to Admin Office. Replacement request logged.', 'warning');
  };

  return (
    <div className="space-y-5">
      <div className={`${getCardClass(darkMode)} p-5 flex flex-wrap items-center justify-between gap-3 no-print`}>
        <div>
          <h2 className="text-base font-bold flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-[#139A8A]" /> Digital Student ID Card
          </h2>
          <p className={`text-xs mt-0.5 ${getMutedText(darkMode)}`}>
            Front &amp; back preview with gate scan QR code
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 rounded-[10px] text-xs font-semibold border border-[#139A8A] text-[#0A7B66] bg-white hover:bg-[#E5F5F3] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" /> Print ID Card
          </button>
          <button
            type="button"
            onClick={() =>
              void exportIdCardsPDF({
                school: db.settings,
                students: [student],
                classes: studentClass ? [studentClass] : db.classes,
                palette: { header: '#0A7B66', accent: '#139A8A', badge: '#E5F5F3' },
                academicYear: currentAcademicYear?.name || db.settings.academicSessionLabel,
              })
            }
            className="px-3.5 py-2 rounded-[10px] text-xs font-semibold bg-[#0A7B66] text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Download PDF
          </button>
          <button
            type="button"
            onClick={handleReportLost}
            className="px-3.5 py-2 rounded-[10px] text-xs font-semibold border border-[#F2C0BB] bg-[#FDECEA] text-[#A8382E] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <AlertTriangle className="w-3.5 h-3.5" /> {lostDate ? 'Lost Reported' : 'Report Lost Card'}
          </button>
        </div>
      </div>

      {lostDate && (
        <div className="rounded-[12px] border border-[#F0D3A1] bg-[#FDF3E3] px-4 py-3 text-xs text-[#9A6216] no-print">
          You reported your ID card lost on <strong>{lostDate}</strong>. Admin Office has been notified for replacement.
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl">
        {/* Front Side */}
        <div className="rounded-[16px] overflow-hidden shadow-lg border border-[#CBD5E1] bg-white text-[#14323A] break-inside-avoid print:shadow-none">
          <div className="bg-[#0A7B66] text-white p-4 flex items-center gap-3">
            <img src={db.settings.logoUrl} alt={db.settings.schoolName} className="w-10 h-10 object-contain bg-white rounded-lg p-1" referrerPolicy="no-referrer" />
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase truncate">{db.settings.schoolName}</p>
              <p className="text-[10px] text-[#19B29F] uppercase tracking-wider">Student Identity Card</p>
            </div>
          </div>
          <div className="p-5 flex items-center gap-4">
            <div className="w-20 h-24 rounded-[10px] overflow-hidden border-2 border-[#139A8A] bg-[#E5F5F3] flex items-center justify-center text-2xl font-bold text-[#139A8A] shrink-0">
              {student.photoUrl ? (
                <img src={student.photoUrl} alt={student.fullName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
              ) : (
                student.fullName.charAt(0)
              )}
            </div>
            <div className="space-y-1 text-xs min-w-0">
              <p className="text-base font-bold text-[#0A7B66] truncate">{student.fullName}</p>
              <p><strong>Father:</strong> {student.fatherName}</p>
              <p><strong>Class:</strong> {sectionLabel} · Roll #{student.rollNo}</p>
              <p><strong>Adm #:</strong> <span className="tabular-nums">{student.admissionNo}</span></p>
              <p><strong>Session:</strong> {currentAcademicYear?.name || db.settings.academicSessionLabel}</p>
            </div>
          </div>
          <div className="bg-[#139A8A] h-2" />
        </div>

        {/* Back Side */}
        <div className="rounded-[16px] overflow-hidden shadow-lg border border-[#CBD5E1] bg-white text-[#14323A] p-5 flex flex-col justify-between break-inside-avoid print:shadow-none">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1.5 text-xs">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#139A8A]">Gate Verification</p>
              <p><strong>Emergency:</strong> <span className="tabular-nums">{student.emergencyContact || student.contact}</span></p>
              <p><strong>Blood Group:</strong> {db.studentPortalPrefs?.[student.id]?.bloodGroup || 'B+'}</p>
              <p><strong>Address:</strong> {student.address || db.settings.address}</p>
            </div>
            <SimpleQrSvg value={student.admissionNo} />
          </div>
          <div className="pt-4 mt-4 border-t border-[#E3E8EE] text-[11px] text-[#526970] flex items-center justify-between gap-2">
            <span>If found, return to school office.</span>
            <strong className="text-[#0A7B66] tabular-nums">{db.settings.phone}</strong>
          </div>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 13B) CERTIFICATES                                                          */
/* -------------------------------------------------------------------------- */
export const CertificatesView: React.FC<StudentViewProps> = ({
  db,
  setDb,
  student,
  sectionLabel,
  currentAcademicYear,
  darkMode,
  logActivity,
  notify,
}) => {
  const [certType, setCertType] = useState<'Bonafide' | 'Character' | 'Leaving'>('Bonafide');
  const [reason, setReason] = useState('');
  const [copies, setCopies] = useState(1);
  const [previewCert, setPreviewCert] = useState<IssuedCertificate | null>(null);
  const [downloadingCert, setDownloadingCert] = useState<IssuedCertificate | null>(null);
  const printRef = useRef<HTMLDivElement>(null);

  const myIssued = (db.issuedCertificates || []).filter((c) => c.studentId === student.id);
  const myRequests = (db.studentCertRequests || []).filter((r) => r.studentId === student.id);

  const resolveTpl = (cert: IssuedCertificate): CertificateTemplate =>
    db.certificateTemplates.find((t) => t.id === cert.templateId) ||
    db.certificateTemplates[0] || {
      id: 'ct-fallback',
      name: cert.templateName || 'Certificate',
      forRole: 'Students',
      layout: '4x4 Square',
      bodyTemplate: 'Awarded to {studentName} of {className} at {schoolName}.',
      accentColor: '#139A8A',
      designStyle: 'classic-crest',
    };

  const formatBody = (tpl: CertificateTemplate) =>
    (tpl.bodyTemplate || '')
      .replace('{studentName}', student.fullName)
      .replace('{fatherName}', student.fatherName)
      .replace('{admissionNo}', student.admissionNo)
      .replace('{className}', sectionLabel)
      .replace('{schoolName}', db.settings.schoolName)
      .replace('{session}', currentAcademicYear?.name || db.settings.academicSessionLabel);

  useEffect(() => {
    if (!downloadingCert) return;
    const tpl = resolveTpl(downloadingCert);
    const t = window.setTimeout(() => {
      void exportCertificatePDF({
        school: db.settings,
        template: tpl,
        recipientName: student.fullName,
        bodyText: formatBody(tpl),
        remarks: downloadingCert.remarks,
        serialNo: downloadingCert.serialNo,
        admissionNo: student.admissionNo,
        className: downloadingCert.className || sectionLabel,
        academicYear: currentAcademicYear?.name || db.settings.academicSessionLabel,
        issueDate: downloadingCert.issuedDate,
        containerEl: printRef.current,
      }).finally(() => setDownloadingCert(null));
    }, 60);
    return () => window.clearTimeout(t);
  }, [downloadingCert]);

  const handleRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) {
      notify('Please enter the reason for this certificate.', 'warning');
      return;
    }
    const today = todayISO();
    setDb((prev) => ({
      ...prev,
      studentCertRequests: [
        {
          id: `creq-${Date.now()}`,
          studentId: student.id,
          studentName: student.fullName,
          classLabel: sectionLabel,
          certType,
          reason: reason.trim(),
          copies,
          status: 'Requested',
          requestedAt: today,
          updatedAt: today,
        },
        ...(prev.studentCertRequests || []),
      ],
    }));
    logActivity('Certificate Requested', `${student.fullName} requested ${certType} Certificate (${copies} copy)`);
    notify(`${certType} Certificate request submitted.`, 'success');
    setReason('');
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form onSubmit={handleRequest} className={`${getCardClass(darkMode)} lg:col-span-5 p-5 space-y-4`}>
          <h2 className="text-base font-bold flex items-center gap-2">
            <Award className="w-4 h-4 text-[#139A8A]" /> Request Certificate
          </h2>
          <div>
            <label className="block text-xs font-semibold mb-1">Certificate Type</label>
            <select
              value={certType}
              onChange={(e) => setCertType(e.target.value as typeof certType)}
              className={`w-full px-3 py-2 text-sm rounded-[10px] border ${
                darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#CBD5E1]'
              }`}
            >
              <option value="Bonafide">Bonafide Certificate</option>
              <option value="Character">Character Certificate</option>
              <option value="Leaving">School Leaving Certificate</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Copies Needed</label>
            <input
              type="number"
              min={1}
              max={5}
              value={copies}
              onChange={(e) => setCopies(Math.max(1, Math.min(5, Number(e.target.value) || 1)))}
              className={`w-full px-3 py-2 text-sm rounded-[10px] border ${
                darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#CBD5E1]'
              }`}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Purpose / Reason</label>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Scholarship form, passport, or transfer..."
              className={`w-full px-3 py-2 text-sm rounded-[10px] border ${
                darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#CBD5E1]'
              }`}
            />
          </div>
          <button type="submit" className="w-full py-2.5 rounded-[10px] text-sm font-semibold bg-[#139A8A] text-white">
            Submit Request
          </button>
        </form>

        <div className="lg:col-span-7 space-y-5">
          <div className={`${getCardClass(darkMode)} p-5 space-y-3`}>
            <h3 className="text-sm font-bold">Tracked Requests ({myRequests.length})</h3>
            {myRequests.length === 0 ? (
              <p className={`text-xs ${getMutedText(darkMode)}`}>No certificate requests submitted yet.</p>
            ) : (
              myRequests.map((r) => (
                <div key={r.id} className={`${getSubtleClass(darkMode)} p-3.5 flex items-center justify-between gap-3`}>
                  <div>
                    <p className="text-sm font-bold">{r.certType} Certificate ({r.copies}×)</p>
                    <p className={`text-xs ${getMutedText(darkMode)}`}>{r.reason} · {formatShortDate(r.requestedAt)}</p>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeStyle(r.status === 'Ready' || r.status === 'Issued' ? 'success' : r.status === 'Approved' ? 'info' : 'warning', darkMode)}`}>
                    {r.status}
                  </span>
                </div>
              ))
            )}
          </div>

          <div className={`${getCardClass(darkMode)} p-5 space-y-3`}>
            <h3 className="text-sm font-bold">Issued Certificates ({myIssued.length})</h3>
            {myIssued.length === 0 ? (
              <p className={`text-xs ${getMutedText(darkMode)}`}>Issued certificates will appear here for download.</p>
            ) : (
              myIssued.map((c) => (
                <div key={c.id} className={`${getSubtleClass(darkMode)} p-3.5 flex flex-wrap items-center justify-between gap-3`}>
                  <div>
                    <p className="text-sm font-bold">{c.templateName}</p>
                    <p className={`text-xs tabular-nums ${getMutedText(darkMode)}`}>{c.serialNo} · Issued {c.issuedDate}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewCert(c)}
                      className="px-2.5 py-1.5 rounded-[8px] text-xs font-semibold border border-[#CBD5E1] bg-white text-[#14323A] inline-flex items-center gap-1"
                    >
                      <Eye className="w-3.5 h-3.5" /> View
                    </button>
                    <button
                      type="button"
                      onClick={() => setDownloadingCert(c)}
                      className="px-2.5 py-1.5 rounded-[8px] text-xs font-semibold bg-[#0A7B66] text-white inline-flex items-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" /> PDF
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {downloadingCert && (
        <div ref={printRef} className="fixed -left-[9999px] top-0 pointer-events-none" aria-hidden="true">
          <CertificateArtwork
            template={resolveTpl(downloadingCert)}
            schoolName={db.settings.schoolName}
            logoUrl={db.settings.logoUrl}
            tagline={db.settings.tagline}
            address={db.settings.address}
            registrationNumber={db.settings.registrationNumber}
            principalName={db.settings.principalName}
            principalSignatureText={db.settings.principalSignatureText}
            principalSignatureImage={db.settings.principalSignatureImage}
            recipientName={student.fullName}
            bodyText={formatBody(resolveTpl(downloadingCert))}
            remarks={downloadingCert.remarks}
            serialNo={downloadingCert.serialNo}
            admissionNo={student.admissionNo}
            className={downloadingCert.className || sectionLabel}
            academicYear={currentAcademicYear?.name || db.settings.academicSessionLabel}
            issueDate={downloadingCert.issuedDate}
          />
        </div>
      )}

      {previewCert && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-[16px] max-w-3xl w-full p-5 space-y-3 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#14323A]">{previewCert.templateName}</h3>
              <button type="button" onClick={() => setPreviewCert(null)} className="px-3 py-1 rounded-lg bg-[#F6F7F9] text-xs font-semibold">
                Close
              </button>
            </div>
            <div className="flex justify-center overflow-x-auto">
              <CertificateArtwork
                template={resolveTpl(previewCert)}
                schoolName={db.settings.schoolName}
                logoUrl={db.settings.logoUrl}
                tagline={db.settings.tagline}
                address={db.settings.address}
                registrationNumber={db.settings.registrationNumber}
                principalName={db.settings.principalName}
                principalSignatureText={db.settings.principalSignatureText}
                principalSignatureImage={db.settings.principalSignatureImage}
                recipientName={student.fullName}
                bodyText={formatBody(resolveTpl(previewCert))}
                remarks={previewCert.remarks}
                serialNo={previewCert.serialNo}
                admissionNo={student.admissionNo}
                className={previewCert.className || sectionLabel}
                academicYear={currentAcademicYear?.name || db.settings.academicSessionLabel}
                issueDate={previewCert.issuedDate}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 14) MESSAGES                                                               */
/* -------------------------------------------------------------------------- */
export const MessagesView: React.FC<StudentViewProps> = ({
  db,
  setDb,
  student,
  classTeacher,
  darkMode,
  logActivity,
  notify,
}) => {
  const [channel, setChannel] = useState<'Class Teacher' | 'School Office' | 'Complaint / Suggestion'>('Class Teacher');
  const [draft, setDraft] = useState('');

  const myMessages = (db.studentMessages || []).filter(
    (m) => m.studentId === student.id && m.channel === channel
  );

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    const stamp = new Date().toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
    setDb((prev) => ({
      ...prev,
      studentMessages: [
        ...(prev.studentMessages || []),
        {
          id: `msg-${Date.now()}`,
          studentId: student.id,
          channel,
          sender: 'student',
          senderName: student.fullName,
          text: draft.trim(),
          timestamp: stamp,
          read: true,
        },
      ],
    }));
    logActivity('Student Message Sent', `${student.fullName} sent message to ${channel}`);
    notify(`Message sent to ${channel}.`, 'success');
    setDraft('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className={`${getCardClass(darkMode)} lg:col-span-4 p-4 space-y-2`}>
        <h2 className="text-sm font-bold px-2 pb-1 flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-[#139A8A]" /> Channels
        </h2>
        {(['Class Teacher', 'School Office', 'Complaint / Suggestion'] as const).map((ch) => (
          <button
            key={ch}
            type="button"
            onClick={() => setChannel(ch)}
            className={`w-full text-left px-3.5 py-2.5 rounded-[10px] text-xs sm:text-sm font-semibold transition-colors ${
              channel === ch
                ? 'bg-[#E5F5F3] text-[#139A8A]'
                : darkMode
                ? 'hover:bg-[#1A3155] text-[#CBD5E1]'
                : 'hover:bg-[#F6F7F9] text-[#14323A]'
            }`}
          >
            {ch}
            {ch === 'Class Teacher' && (
              <span className={`block text-[11px] font-normal ${getMutedText(darkMode)}`}>
                {classTeacher?.fullName || 'Assigned Faculty'}
              </span>
            )}
          </button>
        ))}
      </div>

      <div className={`${getCardClass(darkMode)} lg:col-span-8 flex flex-col h-[500px]`}>
        <div className="px-5 py-3.5 border-b border-[#E3E8EE]/70 flex items-center justify-between">
          <div>
            <p className="text-sm font-bold">{channel}</p>
            <p className={`text-[11px] ${getMutedText(darkMode)}`}>
              {channel === 'Complaint / Suggestion'
                ? 'Confidential feedback reviewed directly by School Administration'
                : 'School-verified conversation thread'}
            </p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {myMessages.length === 0 ? (
            <p className={`text-xs text-center py-10 ${getMutedText(darkMode)}`}>
              Start a conversation with {channel}. Messages are logged for school follow-up.
            </p>
          ) : (
            myMessages.map((m) => {
              const isMe = m.sender === 'student';
              return (
                <div key={m.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[82%] rounded-[14px] px-4 py-2.5 text-xs sm:text-sm ${
                      isMe
                        ? 'bg-[#139A8A] text-white rounded-br-[4px]'
                        : darkMode
                        ? 'bg-[#0F203B] text-[#F1F5F9] border border-[#243B5E]'
                        : 'bg-[#F6F7F9] text-[#14323A] border border-[#E3E8EE]'
                    }`}
                  >
                    <p className="font-bold text-[11px] opacity-85 mb-0.5">{m.senderName}</p>
                    <p className="leading-relaxed">{m.text}</p>
                    <p className="text-[10px] opacity-75 mt-1 tabular-nums">
                      {m.timestamp} {isMe ? (m.read ? '· Read' : '· Sent') : ''}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <form onSubmit={handleSend} className="p-3.5 border-t border-[#E3E8EE]/70 flex gap-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={`Write to ${channel}...`}
            className={`flex-1 px-3.5 py-2 text-sm rounded-[10px] border ${
              darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-[#F6F7F9] border-[#CBD5E1]'
            }`}
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-[10px] bg-[#0A7B66] text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" /> Send
          </button>
        </form>
      </div>
    </div>
  );
};
