import React, { useState } from 'react';
import { Printer, Plus, AlertTriangle, Download } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { ExamSeatingPlan, ExamDayIncident, PaperPrintRecord } from '../../types/school';
import { StatusLabel, Modal } from '../../components/CommonUI';
import { todayISO } from '../../utils/formatters';
import { exportTablePDF } from '../../utils/pdfExporter';

export const PaperPrintingTab: React.FC = () => {
  const { db, setDb, session, logActivity } = useSchool();
  const [packetPreview, setPacketPreview] = useState<PaperPrintRecord | null>(null);

  const printablePapers = db.examPapers.filter(
    (p) => p.status === 'Locked' || p.status === 'Printed' || p.status === 'Released'
  );

  const recordPrint = (paperId: string) => {
    const p = db.examPapers.find((x) => x.id === paperId);
    if (!p) return;
    const enrolled = db.students.filter((s) => s.classId === p.classId).length || 30;
    const copies = enrolled + 2;
    const cls = db.classes.find((c) => c.id === p.classId);
    const ts = `${todayISO()} ${new Date().toTimeString().slice(0, 5)}`;
    const label = `PKT-${(cls?.name || p.classId).replace(/\s+/g, '').toUpperCase()}-${p.subject.slice(0, 4).toUpperCase()}-${(p.setVariant || 'Set A').slice(-1)}`;

    const newRec: PaperPrintRecord = {
      id: `ppr-${Date.now()}`,
      paperId: p.id,
      classId: p.classId,
      subject: p.subject,
      copiesNeeded: enrolled,
      copiesPrinted: copies,
      packetLabel: label,
      printedBy: session?.displayName || 'Admin',
      printedAt: ts,
      status: 'Printed',
    };

    setDb((prev) => ({
      ...prev,
      paperPrintRecords: [newRec, ...(prev.paperPrintRecords || [])],
      examPapers: prev.examPapers.map((x) =>
        x.id === p.id ? { ...x, status: 'Printed', printCount: x.printCount + copies } : x
      ),
      paperAccessLogs: [
        {
          id: `pal-${Date.now()}`,
          paperId: p.id,
          paperLabel: `${cls?.name || ''} — ${p.subject}`,
          actor: session?.displayName || 'Admin',
          role: session?.subRoleLabel || 'Admin',
          action: 'Printed',
          timestamp: ts,
          note: `Printed ${copies} copies (${label})`,
        },
        ...(prev.paperAccessLogs || []),
      ],
    }));
    logActivity('Exam Copies Printed', `Printed ${copies} copies for ${cls?.name} ${p.subject}`);
  };

  const markDispatched = (recId: string) => {
    setDb((prev) => ({
      ...prev,
      paperPrintRecords: (prev.paperPrintRecords || []).map((r) =>
        r.id === recId ? { ...r, status: 'Dispatched' } : r
      ),
    }));
  };

  return (
    <div className="space-y-5">
      <div className="surface-card overflow-x-auto">
        <div className="px-4 py-3 border-b border-[var(--border-subtle)]">
          <h3 className="text-sm font-semibold">Print Queue &amp; Copy Requirements</h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Automatically calculates enrolled class strength plus 2 reserve copies per sealed packet.
          </p>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="table-header-row border-b border-[var(--border-subtle)] text-left text-xs">
              <th className="py-2.5 px-4">Class &amp; Subject</th>
              <th className="py-2.5 px-4 text-right">Enrolled</th>
              <th className="py-2.5 px-4 text-right">Printed Total</th>
              <th className="py-2.5 px-4">Status</th>
              <th className="py-2.5 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {printablePapers.map((p) => {
              const cls = db.classes.find((c) => c.id === p.classId);
              const enrolled = db.students.filter((s) => s.classId === p.classId).length || 30;
              return (
                <tr key={p.id} className="table-body-row">
                  <td className="py-2.5 px-4 font-semibold">
                    {cls?.name} · {p.subject} ({p.setVariant || 'Set A'})
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono-num">{enrolled}</td>
                  <td className="py-2.5 px-4 text-right font-mono-num font-bold">{p.printCount}</td>
                  <td className="py-2.5 px-4">
                    <StatusLabel tone={p.printCount > 0 ? 'success' : 'info'} text={p.status} />
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => recordPrint(p.id)}
                      className="btn-primary px-3 py-1 text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <Printer className="w-3.5 h-3.5" /> Record Print Batch
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Sealed Packet Log */}
      <div className="surface-card overflow-x-auto">
        <div className="px-4 py-3 border-b border-[var(--border-subtle)]">
          <h3 className="text-sm font-semibold">Sealed Packet Register</h3>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="table-header-row border-b border-[var(--border-subtle)] text-left text-xs">
              <th className="py-2.5 px-4">Packet Label</th>
              <th className="py-2.5 px-4">Class &amp; Subject</th>
              <th className="py-2.5 px-4 text-right">Copies</th>
              <th className="py-2.5 px-4">Printed By</th>
              <th className="py-2.5 px-4">Status</th>
              <th className="py-2.5 px-4 text-right">Dispatch / Slip</th>
            </tr>
          </thead>
          <tbody>
            {(db.paperPrintRecords || []).map((rec) => (
              <tr key={rec.id} className="table-body-row">
                <td className="py-2.5 px-4 font-mono font-semibold text-xs">{rec.packetLabel}</td>
                <td className="py-2.5 px-4">
                  {db.classes.find((c) => c.id === rec.classId)?.name} · {rec.subject}
                </td>
                <td className="py-2.5 px-4 text-right font-mono-num">{rec.copiesPrinted}</td>
                <td className="py-2.5 px-4 text-xs text-[var(--text-secondary)]">
                  {rec.printedBy} · {rec.printedAt}
                </td>
                <td className="py-2.5 px-4">
                  <StatusLabel tone={rec.status === 'Dispatched' ? 'success' : 'info'} text={rec.status} />
                </td>
                <td className="py-2.5 px-4 text-right space-x-1.5 whitespace-nowrap">
                  {rec.status !== 'Dispatched' && (
                    <button type="button" onClick={() => markDispatched(rec.id)} className="btn-success px-2.5 py-1 text-[11px] font-semibold">
                      Mark Dispatched
                    </button>
                  )}
                  <button type="button" onClick={() => setPacketPreview(rec)} className="btn-secondary px-2.5 py-1 text-[11px] font-semibold">
                    Packet Label
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={!!packetPreview} onClose={() => setPacketPreview(null)} title="Sealed Exam Packet Cover Label" maxWidth="max-w-md">
        {packetPreview && (
          <div className="bg-white border-2 border-[#1E2229] p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-[#D9D9D3] pb-2">
              <span className="font-bold text-sm">{db.settings.schoolName}</span>
              <span className="font-mono font-bold">{packetPreview.packetLabel}</span>
            </div>
            <p><strong>Class:</strong> {db.classes.find((c) => c.id === packetPreview.classId)?.name}</p>
            <p><strong>Subject:</strong> {packetPreview.subject}</p>
            <p><strong>Sealed Copies:</strong> {packetPreview.copiesPrinted} (Needed: {packetPreview.copiesNeeded})</p>
            <p><strong>Printed By:</strong> {packetPreview.printedBy} on {packetPreview.printedAt}</p>
            <div className="pt-2 flex justify-end gap-2 no-print">
              <button
                type="button"
                onClick={() => {
                  const clsName = db.classes.find((c) => c.id === packetPreview.classId)?.name || packetPreview.classId;
                  void exportTablePDF({
                    filename: `packet_label_${packetPreview.packetLabel}`,
                    school: db.settings,
                    title: 'SEALED EXAM PACKET COVER LABEL',
                    subtitle: `Packet Reference: ${packetPreview.packetLabel}`,
                    headers: ['Packet Field', 'Details'],
                    rows: [
                      ['Packet Code', packetPreview.packetLabel],
                      ['Class', clsName],
                      ['Subject', packetPreview.subject],
                      ['Sealed Copies', `${packetPreview.copiesPrinted} (Needed: ${packetPreview.copiesNeeded})`],
                      ['Printed By', `${packetPreview.printedBy} on ${packetPreview.printedAt}`],
                      ['Dispatch Status', packetPreview.status],
                    ],
                  });
                }}
                className="btn-secondary px-3 py-1.5 font-semibold inline-flex items-center gap-1"
              >
                <Download className="w-3.5 h-3.5" /> Download PDF
              </button>
              <button type="button" onClick={() => window.print()} className="btn-primary px-3 py-1.5 font-semibold inline-flex items-center gap-1">
                <Printer className="w-3.5 h-3.5" /> Print Label
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export const ExamDayOperationsTab: React.FC = () => {
  const { db, setDb, session, logActivity } = useSchool();
  const activeClasses = db.classes.filter((c) => !c.archived);

  // Add seating slot
  const [seatingOpen, setSeatingOpen] = useState(false);
  const [sDate, setSDate] = useState(todayISO());
  const [sStart, setSStart] = useState('09:00');
  const [sEnd, setSEnd] = useState('11:00');
  const [sClassId, setSClassId] = useState('cls-8');
  const [sSubject, setSSubject] = useState('English');
  const [sRoom, setSRoom] = useState('Exam Hall A');
  const [sRollRange, setSRollRange] = useState('Roll 01 - 16');
  const [sInvigId, setSInvigId] = useState(db.teachers[0]?.id || '');

  // Log incident
  const [incRoom, setIncRoom] = useState('Exam Hall A');
  const [incSeverity, setIncSeverity] = useState<ExamDayIncident['severity']>('Low');
  const [incDesc, setIncDesc] = useState('');
  const [incAction, setIncAction] = useState('');

  const handleAddSeating = (e: React.FormEvent) => {
    e.preventDefault();
    const slot: ExamSeatingPlan = {
      id: `esp-${Date.now()}`,
      planId: db.paperPlans?.[0]?.id || 'pp-winter-2026',
      examDate: sDate,
      startTime: sStart,
      endTime: sEnd,
      classId: sClassId,
      subject: sSubject,
      roomName: sRoom,
      rollRange: sRollRange,
      capacity: 24,
      invigilatorTeacherId: sInvigId,
      attendancePresent: 16,
      attendanceAbsent: 0,
      answerSheetsIssued: 18,
      answerSheetsCollected: 16,
    };
    setDb((prev) => ({ ...prev, examSeatingPlans: [slot, ...(prev.examSeatingPlans || [])] }));
    logActivity('Exam Seating Added', `Scheduled ${sSubject} in ${sRoom} (${sDate})`);
    setSeatingOpen(false);
  };

  const updateSeatingCounts = (
    id: string,
    field: 'attendancePresent' | 'attendanceAbsent' | 'answerSheetsIssued' | 'answerSheetsCollected',
    val: number
  ) => {
    setDb((prev) => ({
      ...prev,
      examSeatingPlans: (prev.examSeatingPlans || []).map((sp) =>
        sp.id === id ? { ...sp, [field]: Math.max(0, val) } : sp
      ),
    }));
  };

  const handleAddIncident = (e: React.FormEvent) => {
    e.preventDefault();
    if (!incDesc.trim()) return;
    const rec: ExamDayIncident = {
      id: `inc-${Date.now()}`,
      planId: db.paperPlans?.[0]?.id || 'pp-winter-2026',
      examDate: todayISO(),
      roomName: incRoom,
      severity: incSeverity,
      description: incDesc.trim(),
      actionTaken: incAction.trim() || 'Recorded by Exam Cell',
      reportedBy: session?.displayName || 'Admin',
      reportedAt: `${todayISO()} ${new Date().toTimeString().slice(0, 5)}`,
    };
    setDb((prev) => ({ ...prev, examIncidents: [rec, ...(prev.examIncidents || [])] }));
    logActivity('Exam Day Incident Logged', `${incRoom}: ${incDesc.trim()}`);
    setIncDesc('');
    setIncAction('');
  };

  return (
    <div className="space-y-5">
      <div className="surface-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">Datesheet, Seating Plans &amp; Answer Sheet Reconciliation</h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Track room invigilators, attendance counts, and issued vs collected answer scripts.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setSeatingOpen(true)}
          className="btn-primary px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" /> Add Room Roster
        </button>
      </div>

      <div className="surface-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="table-header-row border-b border-[var(--border-subtle)] text-left text-xs">
              <th className="py-2.5 px-4">Date &amp; Time</th>
              <th className="py-2.5 px-4">Class &amp; Subject</th>
              <th className="py-2.5 px-4">Hall / Roll Range</th>
              <th className="py-2.5 px-4">Invigilator</th>
              <th className="py-2.5 px-4">Present / Absent</th>
              <th className="py-2.5 px-4">Sheets Issued / Collected</th>
            </tr>
          </thead>
          <tbody>
            {(db.examSeatingPlans || []).map((sp) => {
              const cls = db.classes.find((c) => c.id === sp.classId);
              const invig = db.teachers.find((t) => t.id === sp.invigilatorTeacherId);
              return (
                <tr key={sp.id} className="table-body-row">
                  <td className="py-2.5 px-4 text-xs font-mono-num">
                    {sp.examDate} · {sp.startTime}–{sp.endTime}
                  </td>
                  <td className="py-2.5 px-4 font-semibold">{cls?.name} · {sp.subject}</td>
                  <td className="py-2.5 px-4 text-xs">
                    {sp.roomName} ({sp.rollRange})
                  </td>
                  <td className="py-2.5 px-4 text-xs">{invig?.fullName || 'TBA'}</td>
                  <td className="py-2.5 px-4">
                    <div className="flex items-center gap-1 text-xs">
                      <input
                        type="number"
                        className="themed-input w-14 px-1.5 py-1 font-mono-num"
                        value={sp.attendancePresent ?? 0}
                        onChange={(e) => updateSeatingCounts(sp.id, 'attendancePresent', Number(e.target.value))}
                      />
                      <span>/</span>
                      <input
                        type="number"
                        className="themed-input w-14 px-1.5 py-1 font-mono-num"
                        value={sp.attendanceAbsent ?? 0}
                        onChange={(e) => updateSeatingCounts(sp.id, 'attendanceAbsent', Number(e.target.value))}
                      />
                    </div>
                  </td>
                  <td className="py-2.5 px-4">
                    <div className="flex items-center gap-1 text-xs">
                      <input
                        type="number"
                        className="themed-input w-14 px-1.5 py-1 font-mono-num"
                        value={sp.answerSheetsIssued ?? 0}
                        onChange={(e) => updateSeatingCounts(sp.id, 'answerSheetsIssued', Number(e.target.value))}
                      />
                      <span>/</span>
                      <input
                        type="number"
                        className="themed-input w-14 px-1.5 py-1 font-mono-num"
                        value={sp.answerSheetsCollected ?? 0}
                        onChange={(e) => updateSeatingCounts(sp.id, 'answerSheetsCollected', Number(e.target.value))}
                      />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Incident Reporting */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <form onSubmit={handleAddIncident} className="surface-card p-4 space-y-3 text-xs">
          <h4 className="text-sm font-semibold flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4" style={{ color: 'var(--status-warning)' }} /> Log Exam Day Incident
          </h4>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-semibold mb-1">Room / Hall</label>
              <input value={incRoom} onChange={(e) => setIncRoom(e.target.value)} className="themed-input w-full px-2.5 py-1.5" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Severity</label>
              <select value={incSeverity} onChange={(e) => setIncSeverity(e.target.value as ExamDayIncident['severity'])} className="themed-input w-full px-2.5 py-1.5">
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block font-semibold mb-1">Incident Description *</label>
            <input required value={incDesc} onChange={(e) => setIncDesc(e.target.value)} placeholder="e.g., Late arrival, extra time granted, or misconduct..." className="themed-input w-full px-2.5 py-1.5" />
          </div>
          <div>
            <label className="block font-semibold mb-1">Action Taken</label>
            <input value={incAction} onChange={(e) => setIncAction(e.target.value)} placeholder="Action taken by invigilator / principal" className="themed-input w-full px-2.5 py-1.5" />
          </div>
          <button type="submit" className="btn-primary px-3.5 py-1.5 font-semibold">Record Incident</button>
        </form>

        <div className="surface-card p-4 space-y-3">
          <h4 className="text-sm font-semibold">Logged Incidents ({(db.examIncidents || []).length})</h4>
          {(db.examIncidents || []).length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">No incidents reported during this exam cycle.</p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)] text-xs">
              {(db.examIncidents || []).map((inc) => (
                <div key={inc.id} className="py-2.5 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">{inc.roomName} · {inc.reportedAt}</span>
                    <StatusLabel tone={inc.severity === 'High' ? 'danger' : 'warning'} text={inc.severity} />
                  </div>
                  <p>{inc.description}</p>
                  <p className="text-[var(--text-secondary)]">Action: {inc.actionTaken}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <Modal open={seatingOpen} onClose={() => setSeatingOpen(false)} title="Add Datesheet & Room Seating Plan" maxWidth="max-w-lg">
        <form onSubmit={handleAddSeating} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Class</label>
              <select value={sClassId} onChange={(e) => setSClassId(e.target.value)} className="themed-input w-full px-2.5 py-1.5">
                {activeClasses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Subject</label>
              <input value={sSubject} onChange={(e) => setSSubject(e.target.value)} className="themed-input w-full px-2.5 py-1.5" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Exam Date</label>
              <input type="date" value={sDate} onChange={(e) => setSDate(e.target.value)} className="themed-input w-full px-2.5 py-1.5" />
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <div>
                <label className="block font-semibold mb-1">Start</label>
                <input type="time" value={sStart} onChange={(e) => setSStart(e.target.value)} className="themed-input w-full px-2 py-1.5" />
              </div>
              <div>
                <label className="block font-semibold mb-1">End</label>
                <input type="time" value={sEnd} onChange={(e) => setSEnd(e.target.value)} className="themed-input w-full px-2 py-1.5" />
              </div>
            </div>
            <div>
              <label className="block font-semibold mb-1">Room / Hall</label>
              <input value={sRoom} onChange={(e) => setSRoom(e.target.value)} className="themed-input w-full px-2.5 py-1.5" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Roll Range</label>
              <input value={sRollRange} onChange={(e) => setSRollRange(e.target.value)} className="themed-input w-full px-2.5 py-1.5" />
            </div>
            <div className="col-span-2">
              <label className="block font-semibold mb-1">Invigilator Teacher</label>
              <select value={sInvigId} onChange={(e) => setSInvigId(e.target.value)} className="themed-input w-full px-2.5 py-1.5">
                {db.teachers.filter((t) => t.status !== 'Archived').map((t) => (
                  <option key={t.id} value={t.id}>{t.fullName}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setSeatingOpen(false)} className="btn-secondary px-4 py-2 font-semibold">Cancel</button>
            <button type="submit" className="btn-primary px-4 py-2 font-semibold">Save Slot</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
