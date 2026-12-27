import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookmarkCheck,
  CalendarClock,
  CheckCircle2,
  Edit3,
  FolderOpen,
  MessageCircle,
  Play,
  Save,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useSchool } from '../../../context/SchoolContext';
import {
  WhatsAppContact,
  WhatsAppMessageType,
  WhatsAppQueueItem,
  WhatsAppSafetySettings,
  WhatsAppSavedBatch,
} from '../../../types/whatsapp';
import {
  computeSafetyScore,
  interpolateWhatsAppTemplate,
  isChecklistComplete,
  isValidPakWhatsApp,
  maskWhatsAppNumber,
} from '../../../services/whatsappService';
import { formatPKR, todayISO } from '../../../utils/formatters';

const VARIABLE_CHIPS = [
  '{{studentName}}',
  '{{class}}',
  '{{fatherName}}',
  '{{date}}',
  '{{feeAmount}}',
  '{{month}}',
  '{{schoolName}}',
];

const ALL_TYPES: WhatsAppMessageType[] = ['Fee Reminder', 'Absent Alert', 'Notice', 'Custom Message'];

export const WhatsAppSendPage: React.FC<{
  onOpenQueue: () => void;
  onOpenSafety: () => void;
}> = ({ onOpenQueue, onOpenSafety }) => {
  const { db, setDb, session, logActivity } = useSchool();
  const wa = db.whatsapp!;
  const isAccountant = session?.subRoleLabel === 'Accountant';
  const availableTypes: WhatsAppMessageType[] = isAccountant ? ['Fee Reminder'] : ALL_TYPES;

  const [messageType, setMessageType] = useState<WhatsAppMessageType>(availableTypes[0]);
  const [language, setLanguage] = useState<'English' | 'Urdu'>('English');
  const [templateText, setTemplateText] = useState<string>(() => {
    const t = wa.templates.find((x) => x.id === availableTypes[0]);
    return t?.english || '';
  });

  // Filters
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('All');
  const [feeFilter, setFeeFilter] = useState<'All' | 'Pending' | 'Overdue' | 'Partial'>('All');
  const [monthFilter, setMonthFilter] = useState('All');
  const [absentDate, setAbsentDate] = useState(todayISO());
  const [useAbsentDateFilter, setUseAbsentDateFilter] = useState(false);

  // Selection & batches
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [batchName, setBatchName] = useState('');
  const [editingBatchId, setEditingBatchId] = useState<string | null>(null);

  // Schedule & Confirm modal
  const [confirmMode, setConfirmMode] = useState<'now' | 'schedule' | null>(null);
  const [scheduleDateTime, setScheduleDateTime] = useState(() => {
    const d = new Date(Date.now() + 30 * 60 * 1000);
    return d.toISOString().slice(0, 16);
  });
  const [feedback, setFeedback] = useState<{ msg: string; tone: 'success' | 'warning' | 'danger' } | null>(null);

  const showToast = (msg: string, tone: 'success' | 'warning' | 'danger' = 'success') => {
    setFeedback({ msg, tone });
    window.setTimeout(() => setFeedback((prev) => (prev?.msg === msg ? null : prev)), 4000);
  };

  const handleSelectType = (next: WhatsAppMessageType) => {
    setMessageType(next);
    const tpl = wa.templates.find((x) => x.id === next);
    if (tpl) setTemplateText(language === 'Urdu' ? tpl.urdu : tpl.english);
    if (next === 'Fee Reminder') {
      setUseAbsentDateFilter(false);
    } else if (next === 'Absent Alert') {
      setFeeFilter('All');
    }
  };

  const handleSelectLanguage = (next: 'English' | 'Urdu') => {
    setLanguage(next);
    const tpl = wa.templates.find((x) => x.id === messageType);
    if (tpl) setTemplateText(next === 'Urdu' ? tpl.urdu : tpl.english);
  };

  const classOptions = useMemo(() => {
    const set = new Set<string>();
    wa.contacts.forEach((c) => set.add(`${c.className} - ${c.section}`));
    return ['All', ...Array.from(set).sort()];
  }, [wa.contacts]);

  const monthOptions = useMemo(() => {
    const set = new Set<string>();
    wa.contacts.forEach((c) => {
      if (c.feeMonth) set.add(c.feeMonth);
    });
    return ['All', ...Array.from(set)];
  }, [wa.contacts]);

  // Merge attendance records from db.studentAttendance for absent date filter
  const absentFromAttendance = useMemo(() => {
    const set = new Set<string>();
    if (!absentDate) return set;
    db.studentAttendance.forEach((rec) => {
      if (rec.date === absentDate && rec.status === 'Absent') {
        set.add(rec.studentId);
      }
    });
    return set;
  }, [db.studentAttendance, absentDate]);

  const filteredContacts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return wa.contacts.filter((c) => {
      const clsLabel = `${c.className} - ${c.section}`;
      if (classFilter !== 'All' && clsLabel !== classFilter) return false;
      if (feeFilter !== 'All' && c.feeStatus !== feeFilter) return false;
      if (monthFilter !== 'All' && c.feeMonth !== monthFilter) return false;
      if (useAbsentDateFilter) {
        const isAbsent = c.absentDates.includes(absentDate) || absentFromAttendance.has(c.studentId);
        if (!isAbsent) return false;
      }
      if (q) {
        const hay = `${c.studentName} ${c.rollNo} ${c.admissionNo} ${c.fatherName} ${c.whatsappNumber}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [wa.contacts, classFilter, feeFilter, monthFilter, useAbsentDateFilter, absentDate, absentFromAttendance, search]);

  const isEligible = (c: WhatsAppContact): { ok: boolean; reason?: 'no_number' | 'no_consent' | 'invalid' } => {
    if (!c.whatsappNumber.trim()) return { ok: false, reason: 'no_number' };
    if (!isValidPakWhatsApp(c.whatsappNumber)) return { ok: false, reason: 'invalid' };
    if (wa.safety.skipOptedOut && (!c.hasConsent || c.optedOut)) return { ok: false, reason: 'no_consent' };
    return { ok: true };
  };

  const selectedContacts = useMemo(
    () => wa.contacts.filter((c) => selectedIds.includes(c.studentId)),
    [wa.contacts, selectedIds]
  );

  const selectionSummary = useMemo(() => {
    let eligible: WhatsAppContact[] = [];
    let noNumber = 0;
    let noConsent = 0;
    let invalid = 0;
    selectedContacts.forEach((c) => {
      const res = isEligible(c);
      if (res.ok) eligible.push(c);
      else if (res.reason === 'no_number') noNumber++;
      else if (res.reason === 'no_consent') noConsent++;
      else invalid++;
    });
    return { eligible, noNumber, noConsent, invalid };
  }, [selectedContacts, wa.safety.skipOptedOut]);

  const filteredSkipStats = useMemo(() => {
    let noNumber = 0;
    let noConsent = 0;
    filteredContacts.forEach((c) => {
      const res = isEligible(c);
      if (res.reason === 'no_number') noNumber++;
      if (res.reason === 'no_consent') noConsent++;
    });
    return { noNumber, noConsent };
  }, [filteredContacts, wa.safety.skipOptedOut]);

  const toggleOne = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const selectAllFilteredEligible = () => {
    const ids = filteredContacts.filter((c) => isEligible(c).ok).map((c) => c.studentId);
    setSelectedIds((prev) => Array.from(new Set([...prev, ...ids])));
  };

  const clearSelection = () => setSelectedIds([]);

  const allFilteredEligibleIds = filteredContacts.filter((c) => isEligible(c).ok).map((c) => c.studentId);
  const allFilteredChecked =
    allFilteredEligibleIds.length > 0 && allFilteredEligibleIds.every((id) => selectedIds.includes(id));

  const handleHeaderCheckbox = () => {
    if (allFilteredChecked) {
      setSelectedIds((prev) => prev.filter((id) => !allFilteredEligibleIds.includes(id)));
    } else {
      selectAllFilteredEligible();
    }
  };

  const insertVariable = (chip: string) => {
    setTemplateText((prev) => `${prev}${prev.endsWith(' ') || !prev ? '' : ' '}${chip}`);
  };

  const previewContact = selectionSummary.eligible[0] || wa.contacts.find((c) => isEligible(c).ok) || wa.contacts[0];
  const previewBody = previewContact
    ? interpolateWhatsAppTemplate(templateText, {
        studentName: previewContact.studentName,
        classLabel: `${previewContact.className} - ${previewContact.section}`,
        fatherName: previewContact.fatherName,
        date: absentDate || todayISO(),
        feeAmount: formatPKR(previewContact.feeAmountPKR),
        month: previewContact.feeMonth || 'Current Month',
        schoolName: db.settings.schoolName,
      })
    : templateText;

  const safetyScore = computeSafetyScore(wa.safety);
  const checklistOk = isChecklistComplete(wa.checklist);

  const updateSafety = (patch: Partial<WhatsAppSafetySettings>) => {
    setDb((prev) => {
      if (!prev.whatsapp) return prev;
      return {
        ...prev,
        whatsapp: {
          ...prev.whatsapp,
          safety: { ...prev.whatsapp.safety, ...patch },
        },
      };
    });
  };

  const openSaveBatchModal = () => {
    if (selectedContacts.length === 0) {
      showToast('Select at least one student first.', 'warning');
      return;
    }
    setEditingBatchId(null);
    setBatchName(`${messageType} Batch — ${todayISO()}`);
    setBatchModalOpen(true);
  };

  const handleSaveBatch = () => {
    const trimmed = batchName.trim();
    if (!trimmed) return;
    const studentsPayload = selectedContacts.map((c) => ({
      studentId: c.studentId,
      studentName: c.studentName,
      classLabel: `${c.className} - ${c.section}`,
      guardianName: c.fatherName,
      whatsappNumber: c.whatsappNumber,
      dateLabel: messageType === 'Absent Alert' ? absentDate : c.feeMonth || todayISO(),
      feeAmountPKR: c.feeAmountPKR,
    }));

    setDb((prev) => {
      if (!prev.whatsapp) return prev;
      const existing = prev.whatsapp.savedBatches;
      if (editingBatchId) {
        return {
          ...prev,
          whatsapp: {
            ...prev.whatsapp,
            savedBatches: existing.map((b) =>
              b.id === editingBatchId
                ? { ...b, name: trimmed, messageType, language, messageBody: templateText, students: studentsPayload }
                : b
            ),
          },
        };
      }
      const nextBatch: WhatsAppSavedBatch = {
        id: `wa-batch-${Date.now()}`,
        name: trimmed,
        messageType,
        language,
        messageBody: templateText,
        createdAt: new Date().toISOString(),
        createdBy: session?.displayName || 'Admin',
        students: studentsPayload,
      };
      return {
        ...prev,
        whatsapp: {
          ...prev.whatsapp,
          savedBatches: [nextBatch, ...existing],
        },
      };
    });

    logActivity('WhatsApp Batch Saved', `Saved batch "${trimmed}" (${studentsPayload.length} students) (demo)`);
    setBatchModalOpen(false);
    setEditingBatchId(null);
    showToast(`Saved batch "${trimmed}" with ${studentsPayload.length} students.`);
  };

  const handleLoadBatch = (batch: WhatsAppSavedBatch) => {
    if (isAccountant && batch.messageType !== 'Fee Reminder') {
      showToast('Accountant role can only send Fee Reminders.', 'warning');
      return;
    }
    setMessageType(batch.messageType);
    setLanguage(batch.language === 'Urdu' ? 'Urdu' : 'English');
    setTemplateText(batch.messageBody);
    setSelectedIds(batch.students.map((s) => s.studentId));
    setEditingBatchId(batch.id);
    showToast(`Loaded "${batch.name}" (${batch.students.length} students).`);
  };

  const handleDeleteBatch = (id: string, name: string) => {
    setDb((prev) => {
      if (!prev.whatsapp) return prev;
      return {
        ...prev,
        whatsapp: {
          ...prev.whatsapp,
          savedBatches: prev.whatsapp.savedBatches.filter((b) => b.id !== id),
        },
      };
    });
    logActivity('WhatsApp Batch Deleted', `Deleted saved batch "${name}" (demo)`);
    showToast(`Deleted batch "${name}".`, 'warning');
  };

  const avgDelaySec = Math.max(1, Math.round((wa.safety.delayMinSec + wa.safety.delayMaxSec) / 2));
  const estTotalSec =
    selectionSummary.eligible.length * avgDelaySec +
    Math.floor(selectionSummary.eligible.length / Math.max(1, wa.safety.batchSize)) * wa.safety.batchPauseSec;
  const estMinutes = Math.max(1, Math.ceil(estTotalSec / 60));

  const handleOpenConfirm = (mode: 'now' | 'schedule') => {
    if (!templateText.trim()) {
      showToast('Enter a message template before sending.', 'warning');
      return;
    }
    if (selectionSummary.eligible.length === 0) {
      showToast('No eligible recipients selected (check numbers and consent).', 'warning');
      return;
    }
    setConfirmMode(mode);
  };

  const handleConfirmEnqueue = () => {
    if (!confirmMode) return;
    const baseTime =
      confirmMode === 'schedule' ? new Date(scheduleDateTime).getTime() || Date.now() : Date.now();
    const minDelay = Math.max(1, wa.safety.delayMinSec);
    const maxDelay = Math.max(minDelay, wa.safety.delayMaxSec);
    const newBatchName =
      editingBatchId
        ? wa.savedBatches.find((b) => b.id === editingBatchId)?.name || `${messageType} Batch`
        : `${messageType} — ${todayISO()}`;
    const newBatchId = editingBatchId || `wa-run-${Date.now()}`;

    let cumulativeSec = 0;
    const items: WhatsAppQueueItem[] = selectionSummary.eligible.map((c, idx) => {
      const delaySec = Math.floor(minDelay + Math.random() * (maxDelay - minDelay + 1));
      cumulativeSec += delaySec;
      if (idx > 0 && idx % Math.max(1, wa.safety.batchSize) === 0) {
        cumulativeSec += wa.safety.batchPauseSec;
      }
      const scheduledAt = new Date(baseTime + cumulativeSec * 1000).toISOString();
      const body = interpolateWhatsAppTemplate(templateText, {
        studentName: c.studentName,
        classLabel: `${c.className} - ${c.section}`,
        fatherName: c.fatherName,
        date: absentDate || todayISO(),
        feeAmount: formatPKR(c.feeAmountPKR),
        month: c.feeMonth || 'Current Month',
        schoolName: db.settings.schoolName,
      });
      return {
        id: `wa-q-${Date.now()}-${idx}`,
        batchId: newBatchId,
        batchName: newBatchName,
        studentId: c.studentId,
        studentName: c.studentName,
        classLabel: `${c.className} - ${c.section}`,
        guardianName: c.fatherName,
        whatsappNumber: c.whatsappNumber,
        maskedNumber: maskWhatsAppNumber(c.whatsappNumber),
        messageType,
        language,
        messageBody: body,
        scheduledAt,
        delaySec,
        status: 'Waiting',
        attempts: 0,
        sentBy: session?.displayName || 'Admin',
      };
    });

    setDb((prev) => {
      if (!prev.whatsapp) return prev;
      return {
        ...prev,
        whatsapp: {
          ...prev.whatsapp,
          queue: [...items, ...prev.whatsapp.queue],
        },
      };
    });

    logActivity(
      'WhatsApp Queue Created',
      `Queued ${items.length} ${messageType} message(s) ${confirmMode === 'schedule' ? `for ${scheduleDateTime}` : 'now'} (demo)`
    );
    setConfirmMode(null);
    setSelectedIds([]);
    showToast(`Queued ${items.length} simulated message(s). Open Queue Status to monitor progress.`);
  };

  return (
    <div className="space-y-4">
      {feedback && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-semibold flex items-center justify-between ${
            feedback.tone === 'success'
              ? 'bg-[#E8F6EF] border-[#BBE5CF] text-[#1E754E]'
              : feedback.tone === 'danger'
              ? 'bg-[#FDECEA] border-[#F2C0BB] text-[#A8382E]'
              : 'bg-[#FDF3E3] border-[#F0D3A1] text-[#9A6216]'
          }`}
        >
          <span>{feedback.msg}</span>
          <button type="button" onClick={onOpenQueue} className="underline ml-4 whitespace-nowrap">
            View Queue Status
          </button>
        </div>
      )}

      {!checklistOk && (
        <div className="rounded-xl border border-[#F0D3A1] bg-[#FDF3E3] px-4 py-3 text-xs text-[#9A6216] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              <strong>Pre-send safety checklist incomplete.</strong> Review and confirm all 5 items before sending large batches.
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenSafety}
            className="px-3 py-1 rounded-lg bg-[#D9902F] text-white font-semibold hover:opacity-90"
          >
            Open Safety Guidelines
          </button>
        </div>
      )}

      {/* Header + Message Type Tabs */}
      <div className="surface-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold" style={{ color: 'var(--text-main)' }}>
              Send WhatsApp Message
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Compose bilingual EN/UR messages, filter parents, save batches, and queue safely.
              {isAccountant && ' (Accountant access: Fee Reminders only)'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                safetyScore.tone === 'success'
                  ? 'bg-[#E8F6EF] text-[#1E754E] border-[#BBE5CF]'
                  : safetyScore.tone === 'warning'
                  ? 'bg-[#FDF3E3] text-[#9A6216] border-[#F0D3A1]'
                  : 'bg-[#FDECEA] text-[#A8382E] border-[#F2C0BB]'
              }`}
            >
              Safety: {safetyScore.label}
            </span>
            <button
              type="button"
              onClick={onOpenQueue}
              className="px-3 py-1.5 rounded-lg border text-xs font-semibold hover:bg-[#F4F6FA]"
              style={{ borderColor: 'var(--border-control)', color: 'var(--text-main)' }}
            >
              Queue Status ({wa.queue.filter((q) => q.status === 'Waiting' || q.status === 'Sending').length})
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {availableTypes.map((type) => {
            const active = messageType === type;
            return (
              <button
                key={type}
                type="button"
                onClick={() => handleSelectType(type)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                    : 'bg-white text-[#334155] border-[#CBD5E1] hover:bg-[#F4F6FA]'
                }`}
              >
                {type}
              </button>
            );
          })}
        </div>
      </div>

      {/* Composer + Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 surface-card p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold" style={{ color: 'var(--text-main)' }}>
              Template &amp; Message ({messageType})
            </h3>
            <div className="inline-flex rounded-lg border border-[#CBD5E1] overflow-hidden text-xs font-semibold">
              {(['English', 'Urdu'] as const).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => handleSelectLanguage(lang)}
                  className={`px-3 py-1 ${
                    language === lang ? 'bg-[#0F1F3D] text-white' : 'bg-white text-[#334155] hover:bg-[#F4F6FA]'
                  }`}
                >
                  {lang === 'Urdu' ? 'اردو (Urdu)' : 'English'}
                </button>
              ))}
            </div>
          </div>

          <textarea
            rows={5}
            dir={language === 'Urdu' ? 'rtl' : 'ltr'}
            value={templateText}
            onChange={(e) => setTemplateText(e.target.value)}
            className={`w-full rounded-xl border border-[#CBD5E1] p-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 ${
              language === 'Urdu' ? 'font-urdu text-base leading-relaxed' : ''
            }`}
            placeholder="Write your WhatsApp message template here..."
          />

          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
              Insert Variable
            </p>
            <div className="flex flex-wrap gap-1.5">
              {VARIABLE_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => insertVariable(chip)}
                  className="px-2.5 py-1 rounded-md border border-[#CBD5E1] bg-[#F8FAFC] hover:bg-[#EAF2FD] hover:border-[#93C5FD] text-[11px] font-mono text-[#1E3A8A]"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Live WhatsApp-style preview */}
        <div className="surface-card p-4 space-y-3 flex flex-col">
          <div className="flex items-center gap-2 text-sm font-bold" style={{ color: 'var(--text-main)' }}>
            <MessageCircle className="w-4 h-4 text-[#139A8A]" />
            Live Preview
          </div>
          <div className="flex-1 rounded-xl border border-[#CBD5E1] bg-[#E8F3F1] p-3 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="flex items-center gap-2 pb-2 border-b border-[#B8E3DD]">
                <div className="w-7 h-7 rounded-full bg-[#0F1F3D] text-white text-[10px] font-bold flex items-center justify-center">
                  SC
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#0F1F3D] truncate">{db.settings.schoolName}</p>
                  <p className="text-[10px] text-[#0A7B66]">
                    To: {previewContact?.studentName || 'Sample Student'} ({maskWhatsAppNumber(previewContact?.whatsappNumber || '')})
                  </p>
                </div>
              </div>
              <div
                dir={language === 'Urdu' ? 'rtl' : 'ltr'}
                className={`rounded-xl bg-white p-3 text-xs text-[#1E293B] shadow-xs whitespace-pre-wrap leading-relaxed ${
                  language === 'Urdu' ? 'font-urdu text-sm' : ''
                }`}
              >
                {previewBody || 'Your formatted message preview will appear here.'}
              </div>
            </div>
            <p className="text-[10px] text-[#526970] mt-2 text-right">
              {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · Demo preview
            </p>
          </div>
        </div>
      </div>

      {/* Filters + Recipient Selection Table + Selected Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 surface-card p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold" style={{ color: 'var(--text-main)' }}>
              Select Recipients ({filteredContacts.length} shown)
            </h3>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              {filteredSkipStats.noNumber > 0 && (
                <span className="px-2 py-0.5 rounded-md bg-[#F1F5F9] border border-[#CBD5E1] text-[#475569] font-semibold">
                  {filteredSkipStats.noNumber} no number
                </span>
              )}
              {filteredSkipStats.noConsent > 0 && (
                <span className="px-2 py-0.5 rounded-md bg-[#FDF3E3] border border-[#F0D3A1] text-[#9A6216] font-semibold">
                  {filteredSkipStats.noConsent} no consent
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, roll, adm..."
                className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-[#CBD5E1] text-xs"
              />
            </div>

            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs bg-white"
            >
              {classOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt === 'All' ? 'All Classes & Sections' : opt}
                </option>
              ))}
            </select>

            <select
              value={feeFilter}
              onChange={(e) => setFeeFilter(e.target.value as 'All' | 'Pending' | 'Overdue' | 'Partial')}
              className="rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs bg-white"
            >
              <option value="All">All Fee Statuses</option>
              <option value="Pending">Pending Fees</option>
              <option value="Overdue">Overdue Fees</option>
              <option value="Partial">Partial Fees</option>
            </select>

            <select
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs bg-white"
            >
              {monthOptions.map((m) => (
                <option key={m} value={m}>
                  {m === 'All' ? 'All Fee Months' : m}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <label className="inline-flex items-center gap-2 text-[#334155]">
              <input
                type="checkbox"
                checked={useAbsentDateFilter}
                onChange={(e) => setUseAbsentDateFilter(e.target.checked)}
                className="rounded border-[#CBD5E1]"
              />
              <span>Filter absent on date:</span>
              <input
                type="date"
                value={absentDate}
                onChange={(e) => {
                  setAbsentDate(e.target.value);
                  setUseAbsentDateFilter(true);
                }}
                className="rounded-lg border border-[#CBD5E1] px-2 py-1 text-xs"
              />
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={selectAllFilteredEligible}
                className="px-2.5 py-1 rounded-lg border border-[#CBD5E1] font-semibold text-[#1D4ED8] hover:bg-[#EAF2FD]"
              >
                Select Filtered ({allFilteredEligibleIds.length})
              </button>
              <button
                type="button"
                onClick={clearSelection}
                className="px-2.5 py-1 rounded-lg border border-[#CBD5E1] font-semibold text-[#475569] hover:bg-[#F4F6FA]"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="overflow-x-auto border border-[#E3E8EE] rounded-xl max-h-[380px] overflow-y-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#F8FAFC] text-[#475569] sticky top-0 border-b border-[#E3E8EE]">
                <tr>
                  <th className="p-2.5 w-8">
                    <input
                      type="checkbox"
                      checked={allFilteredChecked}
                      onChange={handleHeaderCheckbox}
                      aria-label="Select all eligible filtered students"
                    />
                  </th>
                  <th className="p-2.5 font-semibold">Student</th>
                  <th className="p-2.5 font-semibold">Guardian</th>
                  <th className="p-2.5 font-semibold">WhatsApp</th>
                  <th className="p-2.5 font-semibold">Fee / Absent</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F6]">
                {filteredContacts.map((c) => {
                  const elig = isEligible(c);
                  const checked = selectedIds.includes(c.studentId);
                  return (
                    <tr
                      key={c.studentId}
                      className={elig.ok ? 'hover:bg-[#F8FAFC]' : 'bg-[#F8FAFC]/70 text-[#64748B]'}
                    >
                      <td className="p-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={!elig.ok}
                          onChange={() => toggleOne(c.studentId)}
                          aria-label={`Select ${c.studentName}`}
                        />
                      </td>
                      <td className="p-2.5">
                        <p className="font-semibold text-[#0F1F3D]">{c.studentName}</p>
                        <p className="text-[11px] text-[#64748B]">
                          {c.className} - {c.section} · Roll {c.rollNo}
                        </p>
                      </td>
                      <td className="p-2.5">{c.fatherName}</td>
                      <td className="p-2.5">
                        {elig.reason === 'no_number' ? (
                          <span className="px-2 py-0.5 rounded-md bg-[#F1F5F9] border border-[#CBD5E1] text-[#475569] text-[10px] font-bold">
                            No number
                          </span>
                        ) : elig.reason === 'no_consent' ? (
                          <div className="space-y-0.5">
                            <span className="block font-mono text-[11px]">{maskWhatsAppNumber(c.whatsappNumber)}</span>
                            <span className="inline-block px-2 py-0.5 rounded-md bg-[#FDF3E3] border border-[#F0D3A1] text-[#9A6216] text-[10px] font-bold">
                              No consent
                            </span>
                          </div>
                        ) : (
                          <div className="space-y-0.5">
                            <span className="block font-mono text-[11px] text-[#0F1F3D]">
                              {maskWhatsAppNumber(c.whatsappNumber)}
                            </span>
                            <span className="inline-block px-1.5 py-0.5 rounded bg-[#E8F6EF] text-[#1E754E] text-[10px] font-bold">
                              +92 OK
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="p-2.5">
                        <p className="font-semibold tabular-nums">
                          {c.feeStatus === 'Paid' ? 'Paid' : formatPKR(c.feeAmountPKR)}
                        </p>
                        <p className="text-[10px] text-[#64748B]">
                          {c.absentDates.length > 0 ? `Absent: ${c.absentDates[0]}` : c.feeMonth}
                        </p>
                      </td>
                    </tr>
                  );
                })}
                {filteredContacts.length === 0 && (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-[#64748B]">
                      No students match the current filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Selected Students Panel + Actions */}
        <div className="surface-card p-4 space-y-3 flex flex-col">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold flex items-center gap-1.5" style={{ color: 'var(--text-main)' }}>
              <Users className="w-4 h-4 text-[#1D4ED8]" />
              Selected students ({selectionSummary.eligible.length})
            </h3>
            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={clearSelection}
                className="text-[11px] font-semibold text-[#A8382E] hover:underline"
              >
                Clear all
              </button>
            )}
          </div>

          {(selectionSummary.noNumber > 0 || selectionSummary.noConsent > 0) && (
            <div className="rounded-lg border border-[#F0D3A1] bg-[#FDF3E3] px-3 py-2 text-[11px] font-semibold text-[#9A6216]">
              Skipped automatically: {selectionSummary.noNumber} no number, {selectionSummary.noConsent} no consent.
            </div>
          )}

          <div className="flex-1 min-h-[180px] max-h-[260px] overflow-y-auto divide-y divide-[#EEF2F6] border border-[#E3E8EE] rounded-xl">
            {selectionSummary.eligible.map((c) => (
              <div key={c.studentId} className="p-2.5 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-[#0F1F3D] truncate">{c.studentName}</p>
                  <p className="text-[10px] text-[#64748B] truncate">
                    {c.className}-{c.section} · {maskWhatsAppNumber(c.whatsappNumber)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleOne(c.studentId)}
                  className="p-1 text-[#64748B] hover:text-[#A8382E]"
                  aria-label={`Remove ${c.studentName}`}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
            {selectionSummary.eligible.length === 0 && (
              <div className="p-6 text-center text-xs text-[#64748B]">
                Check students on the left or reopen a saved batch below.
              </div>
            )}
          </div>

          <div className="space-y-2 pt-1">
            <button
              type="button"
              onClick={openSaveBatchModal}
              className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-xs font-semibold text-[#0F1F3D] flex items-center justify-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              Save selected student details
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleOpenConfirm('now')}
                className="px-3 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                Send now
              </button>
              <button
                type="button"
                onClick={() => handleOpenConfirm('schedule')}
                className="px-3 py-2 rounded-lg bg-[#0F1F3D] hover:bg-[#1E293B] text-white text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <CalendarClock className="w-3.5 h-3.5" />
                Schedule
              </button>
            </div>
            <p className="text-[11px] text-[#64748B] text-center">
              Est. duration: ~{estMinutes} min with {wa.safety.delayMinSec}–{wa.safety.delayMaxSec}s delay.
            </p>
          </div>
        </div>
      </div>

      {/* Saved Batches + Safety Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="surface-card p-4 space-y-3">
          <h3 className="text-sm font-bold flex items-center gap-1.5" style={{ color: 'var(--text-main)' }}>
            <BookmarkCheck className="w-4 h-4 text-[#139A8A]" />
            Saved Batches ({wa.savedBatches.length})
          </h3>
          <div className="space-y-2 max-h-[260px] overflow-y-auto">
            {wa.savedBatches.map((batch) => (
              <div
                key={batch.id}
                className="rounded-xl border border-[#E3E8EE] p-3 flex flex-wrap items-center justify-between gap-2 bg-[#F8FAFC]"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#0F1F3D] truncate">{batch.name}</p>
                  <p className="text-[11px] text-[#64748B]">
                    {batch.messageType} · {batch.students.length} students · {batch.language}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleLoadBatch(batch)}
                    className="px-2.5 py-1 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#EAF2FD] text-[11px] font-semibold text-[#1D4ED8] flex items-center gap-1"
                  >
                    <FolderOpen className="w-3 h-3" />
                    Reopen
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleLoadBatch(batch);
                      setBatchName(batch.name);
                      setBatchModalOpen(true);
                    }}
                    className="p-1.5 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F1F5F9] text-[#334155]"
                    aria-label={`Edit batch ${batch.name}`}
                  >
                    <Edit3 className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteBatch(batch.id, batch.name)}
                    className="p-1.5 rounded-lg border border-[#F2C0BB] bg-white hover:bg-[#FDECEA] text-[#A8382E]"
                    aria-label={`Delete batch ${batch.name}`}
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
            {wa.savedBatches.length === 0 && (
              <p className="text-xs text-[#64748B] text-center py-6">No saved batches yet.</p>
            )}
          </div>
        </div>

        <div className="surface-card p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold flex items-center gap-1.5" style={{ color: 'var(--text-main)' }}>
              <ShieldCheck className="w-4 h-4 text-[#1D4ED8]" />
              Safety &amp; Throttling Settings
            </h3>
            <span
              className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                safetyScore.tone === 'success'
                  ? 'bg-[#E8F6EF] text-[#1E754E] border-[#BBE5CF]'
                  : safetyScore.tone === 'warning'
                  ? 'bg-[#FDF3E3] text-[#9A6216] border-[#F0D3A1]'
                  : 'bg-[#FDECEA] text-[#A8382E] border-[#F2C0BB]'
              }`}
            >
              {safetyScore.label}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
            <label className="space-y-1">
              <span className="text-[#475569] font-medium">Min delay (s)</span>
              <input
                type="number"
                min={5}
                max={180}
                value={wa.safety.delayMinSec}
                onChange={(e) => updateSafety({ delayMinSec: Math.max(5, Number(e.target.value) || 15) })}
                className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#475569] font-medium">Max delay (s)</span>
              <input
                type="number"
                min={10}
                max={300}
                value={wa.safety.delayMaxSec}
                onChange={(e) => updateSafety({ delayMaxSec: Math.max(wa.safety.delayMinSec, Number(e.target.value) || 45) })}
                className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#475569] font-medium">Daily limit</span>
              <input
                type="number"
                min={10}
                max={1000}
                value={wa.safety.dailyLimit}
                onChange={(e) => updateSafety({ dailyLimit: Math.max(10, Number(e.target.value) || 150) })}
                className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#475569] font-medium">Batch size</span>
              <input
                type="number"
                min={5}
                max={100}
                value={wa.safety.batchSize}
                onChange={(e) => updateSafety({ batchSize: Math.max(5, Number(e.target.value) || 20) })}
                className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#475569] font-medium">Work start</span>
              <input
                type="time"
                value={wa.safety.workingHourStart}
                onChange={(e) => updateSafety({ workingHourStart: e.target.value })}
                className="w-full rounded-lg border border-[#CBD5E1] px-2 py-1.5"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#475569] font-medium">Work end</span>
              <input
                type="time"
                value={wa.safety.workingHourEnd}
                onChange={(e) => updateSafety({ workingHourEnd: e.target.value })}
                className="w-full rounded-lg border border-[#CBD5E1] px-2 py-1.5"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-1">
            <label className="flex items-center gap-2 text-[#334155]">
              <input
                type="checkbox"
                checked={wa.safety.workingHoursOnly}
                onChange={(e) => updateSafety({ workingHoursOnly: e.target.checked })}
              />
              <span>Working hours only</span>
            </label>
            <label className="flex items-center gap-2 text-[#334155]">
              <input
                type="checkbox"
                checked={wa.safety.skipOptedOut}
                onChange={(e) => updateSafety({ skipOptedOut: e.target.checked })}
              />
              <span>Skip opted-out / no consent</span>
            </label>
            <label className="flex items-center gap-2 text-[#334155]">
              <input
                type="checkbox"
                checked={wa.safety.autoStopOnFailures}
                onChange={(e) => updateSafety({ autoStopOnFailures: e.target.checked })}
              />
              <span>Auto-stop on repeated failures</span>
            </label>
            <label className="flex items-center gap-2 text-[#334155]">
              <input
                type="checkbox"
                checked={wa.safety.teacherAbsentAlertsEnabled}
                onChange={(e) => updateSafety({ teacherAbsentAlertsEnabled: e.target.checked })}
              />
              <span>Allow teacher absent alerts</span>
            </label>
          </div>
          <p className="text-[11px] text-[#64748B]">{safetyScore.reason}</p>
        </div>
      </div>

      {/* Save Batch Modal */}
      {batchModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E3E8EE] max-w-md w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0F1F3D]">
                {editingBatchId ? 'Update Saved Batch' : 'Save Selected Student Details'}
              </h3>
              <button type="button" onClick={() => setBatchModalOpen(false)} className="text-[#64748B]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-[#334155]">Batch name</span>
              <input
                type="text"
                value={batchName}
                onChange={(e) => setBatchName(e.target.value)}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
                placeholder="e.g., Grade 6 Fee Reminder"
              />
            </label>
            <p className="text-xs text-[#64748B]">
              Saves {selectedContacts.length} student record(s), message type ({messageType}), and {language} template as a reusable draft.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBatchModalOpen(false)}
                className="px-3.5 py-2 rounded-lg border border-[#CBD5E1] text-xs font-semibold text-[#334155]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveBatch}
                className="px-4 py-2 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold"
              >
                Save Batch
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmMode && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E3E8EE] max-w-md w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-[#1D4ED8]" />
              <h3 className="text-sm font-bold text-[#0F1F3D]">
                {confirmMode === 'now' ? 'Confirm Demo Queue Send' : 'Schedule Demo Queue Send'}
              </h3>
            </div>
            <div className="rounded-xl bg-[#F8FAFC] border border-[#E3E8EE] p-3 text-xs space-y-1.5 text-[#334155]">
              <p><strong>Message type:</strong> {messageType} ({language})</p>
              <p><strong>Eligible recipients:</strong> {selectionSummary.eligible.length}</p>
              <p><strong>Skipped:</strong> {selectionSummary.noNumber} no number, {selectionSummary.noConsent} no consent</p>
              <p><strong>Estimated time:</strong> ~{estMinutes} minute(s) ({wa.safety.delayMinSec}–{wa.safety.delayMaxSec}s delay, batch {wa.safety.batchSize})</p>
              <p><strong>Safety rating:</strong> {safetyScore.label}</p>
            </div>

            {confirmMode === 'schedule' && (
              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-[#334155]">Start sending at</span>
                <input
                  type="datetime-local"
                  value={scheduleDateTime}
                  onChange={(e) => setScheduleDateTime(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs"
                />
              </label>
            )}

            {!checklistOk && (
              <div className="rounded-lg border border-[#F0D3A1] bg-[#FDF3E3] px-3 py-2 text-[11px] font-semibold text-[#9A6216]">
                Warning: Safety Guidelines checklist is not fully checked. You may proceed in demo mode, or open Safety Guidelines first.
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmMode(null)}
                className="px-3.5 py-2 rounded-lg border border-[#CBD5E1] text-xs font-semibold text-[#334155]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmEnqueue}
                className="px-4 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5" />
                Add to Queue (Demo)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
