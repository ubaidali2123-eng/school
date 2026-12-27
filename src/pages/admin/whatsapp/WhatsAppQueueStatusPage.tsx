import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Clock,
  Pause,
  Play,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { useSchool } from '../../../context/SchoolContext';
import { WhatsAppHistoryRecord, WhatsAppQueueItemStatus } from '../../../types/whatsapp';
import { sendMessage } from '../../../services/whatsappService';

const STATUS_BADGE: Record<WhatsAppQueueItemStatus, string> = {
  Waiting: 'bg-[#EAF2FD] text-[#2E5FA8] border-[#B9D2F6]',
  Sending: 'bg-[#FDF3E3] text-[#9A6216] border-[#F0D3A1]',
  Sent: 'bg-[#E5F5F3] text-[#0A7B66] border-[#B8E3DD]',
  Delivered: 'bg-[#E8F6EF] text-[#1E754E] border-[#BBE5CF]',
  Failed: 'bg-[#FDECEA] text-[#A8382E] border-[#F2C0BB]',
  Paused: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]',
  Cancelled: 'bg-[#F1F5F9] text-[#64748B] border-[#E2E8F0]',
};

export const WhatsAppQueueStatusPage: React.FC = () => {
  const { db, setDb, logActivity } = useSchool();
  const wa = db.whatsapp!;
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [pausedAll, setPausedAll] = useState(false);
  const processingRef = useRef(false);

  // Live simulated progress processor calling single demo sendMessage() service
  useEffect(() => {
    if (pausedAll) return;
    const timer = window.setInterval(async () => {
      if (processingRef.current) return;
      const next = wa.queue.find((q) => q.status === 'Waiting' || q.status === 'Sending');
      if (!next) return;

      processingRef.current = true;
      setDb((prev) => {
        if (!prev.whatsapp) return prev;
        return {
          ...prev,
          whatsapp: {
            ...prev.whatsapp,
            queue: prev.whatsapp.queue.map((q) =>
              q.id === next.id ? { ...q, status: 'Sending', attempts: q.attempts + 1 } : q
            ),
          },
        };
      });

      const res = await sendMessage({
        to: next.whatsappNumber,
        studentId: next.studentId,
        studentName: next.studentName,
        messageType: next.messageType,
        body: next.messageBody,
        batchName: next.batchName,
      });

      setDb((prev) => {
        if (!prev.whatsapp) return prev;
        const historyEntry: WhatsAppHistoryRecord = {
          id: `wa-hist-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          sentAt: res.deliveredAt,
          studentId: next.studentId,
          studentName: next.studentName,
          classLabel: next.classLabel,
          guardianName: next.guardianName,
          maskedNumber: next.maskedNumber,
          whatsappNumber: next.whatsappNumber,
          messageType: next.messageType,
          templateLabel: `${next.messageType} (${next.language})`,
          messageBody: next.messageBody,
          status: res.status,
          errorReason: res.errorReason,
          batchId: next.batchId,
          batchName: next.batchName || 'Direct Queue',
          sentBy: next.sentBy,
        };
        return {
          ...prev,
          whatsapp: {
            ...prev.whatsapp,
            sentTodayCount: prev.whatsapp.sentTodayCount + (res.ok ? 1 : 0),
            queue: prev.whatsapp.queue.map((q) =>
              q.id === next.id
                ? { ...q, status: res.status, errorReason: res.errorReason }
                : q
            ),
            history: [historyEntry, ...prev.whatsapp.history].slice(0, 400),
          },
        };
      });

      processingRef.current = false;
    }, 3500);

    return () => window.clearInterval(timer);
  }, [pausedAll, wa.queue, setDb]);

  const counts = useMemo(() => {
    const map = { Waiting: 0, Sending: 0, Sent: 0, Delivered: 0, Failed: 0, Paused: 0 };
    wa.queue.forEach((q) => {
      if (q.status in map) map[q.status as keyof typeof map]++;
    });
    return map;
  }, [wa.queue]);

  const estimatedFinish = useMemo(() => {
    const waiting = wa.queue.filter((q) => q.status === 'Waiting' || q.status === 'Sending' || q.status === 'Paused');
    if (waiting.length === 0) return 'Queue complete';
    const avgSec = Math.max(5, Math.round((wa.safety.delayMinSec + wa.safety.delayMaxSec) / 2));
    const eta = new Date(Date.now() + waiting.length * avgSec * 1000);
    return eta.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }, [wa.queue, wa.safety.delayMinSec, wa.safety.delayMaxSec]);

  const toggleAll = () => {
    if (selectedIds.length === wa.queue.length) setSelectedIds([]);
    else setSelectedIds(wa.queue.map((q) => q.id));
  };

  const toggleOne = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handlePauseAll = () => {
    setPausedAll(true);
    setDb((prev) => {
      if (!prev.whatsapp) return prev;
      return {
        ...prev,
        whatsapp: {
          ...prev.whatsapp,
          queue: prev.whatsapp.queue.map((q) => (q.status === 'Waiting' ? { ...q, status: 'Paused' } : q)),
        },
      };
    });
    logActivity('WhatsApp Queue Paused', 'Paused all waiting messages (demo)');
  };

  const handleResume = () => {
    setPausedAll(false);
    setDb((prev) => {
      if (!prev.whatsapp) return prev;
      return {
        ...prev,
        whatsapp: {
          ...prev.whatsapp,
          queue: prev.whatsapp.queue.map((q) => (q.status === 'Paused' ? { ...q, status: 'Waiting' } : q)),
        },
      };
    });
    logActivity('WhatsApp Queue Resumed', 'Resumed paused messages (demo)');
  };

  const handleCancelSelected = () => {
    if (selectedIds.length === 0) return;
    setDb((prev) => {
      if (!prev.whatsapp) return prev;
      return {
        ...prev,
        whatsapp: {
          ...prev.whatsapp,
          queue: prev.whatsapp.queue.map((q) =>
            selectedIds.includes(q.id) && (q.status === 'Waiting' || q.status === 'Paused')
              ? { ...q, status: 'Cancelled' }
              : q
          ),
        },
      };
    });
    logActivity('WhatsApp Queue Cancelled', `Cancelled ${selectedIds.length} queued message(s) (demo)`);
    setSelectedIds([]);
  };

  const handleRetryFailed = () => {
    const failedCount = wa.queue.filter((q) => q.status === 'Failed').length;
    if (failedCount === 0) return;
    setDb((prev) => {
      if (!prev.whatsapp) return prev;
      return {
        ...prev,
        whatsapp: {
          ...prev.whatsapp,
          queue: prev.whatsapp.queue.map((q) =>
            q.status === 'Failed' ? { ...q, status: 'Waiting', errorReason: undefined } : q
          ),
        },
      };
    });
    setPausedAll(false);
    logActivity('WhatsApp Retry Failed', `Re-queued ${failedCount} failed message(s) (demo)`);
  };

  const handleClearFinished = () => {
    setDb((prev) => {
      if (!prev.whatsapp) return prev;
      return {
        ...prev,
        whatsapp: {
          ...prev.whatsapp,
          queue: prev.whatsapp.queue.filter(
            (q) => q.status === 'Waiting' || q.status === 'Sending' || q.status === 'Paused' || q.status === 'Failed'
          ),
        },
      };
    });
    setSelectedIds([]);
  };

  const cards = [
    { label: 'Waiting', value: counts.Waiting, color: 'text-[#2E5FA8]', bg: 'bg-[#EAF2FD]', border: 'border-[#B9D2F6]' },
    { label: 'Sending', value: counts.Sending, color: 'text-[#9A6216]', bg: 'bg-[#FDF3E3]', border: 'border-[#F0D3A1]' },
    { label: 'Sent', value: counts.Sent, color: 'text-[#0A7B66]', bg: 'bg-[#E5F5F3]', border: 'border-[#B8E3DD]' },
    { label: 'Delivered', value: counts.Delivered, color: 'text-[#1E754E]', bg: 'bg-[#E8F6EF]', border: 'border-[#BBE5CF]' },
    { label: 'Failed', value: counts.Failed, color: 'text-[#A8382E]', bg: 'bg-[#FDECEA]', border: 'border-[#F2C0BB]' },
    { label: 'Paused', value: counts.Paused, color: 'text-[#475569]', bg: 'bg-[#F1F5F9]', border: 'border-[#CBD5E1]' },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {cards.map((c) => (
          <div key={c.label} className={`rounded-xl border p-3.5 ${c.bg} ${c.border}`}>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#475569]">{c.label}</p>
            <p className={`text-2xl font-bold tabular-nums mt-1 ${c.color}`}>{c.value}</p>
          </div>
        ))}
      </div>

      <div className="surface-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold" style={{ color: 'var(--text-main)' }}>
              Live Queue Status
            </h2>
            <p className="text-xs flex items-center gap-1.5 mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              <Clock className="w-3.5 h-3.5" />
              Estimated finish: <strong>{estimatedFinish}</strong> · Auto-processes one simulated message every 3.5s
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePauseAll}
              className="px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-xs font-semibold text-[#334155] inline-flex items-center gap-1.5"
            >
              <Pause className="w-3.5 h-3.5" />
              Pause all
            </button>
            <button
              type="button"
              onClick={handleResume}
              className="px-3 py-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5" />
              Resume
            </button>
            <button
              type="button"
              onClick={handleCancelSelected}
              disabled={selectedIds.length === 0}
              className="px-3 py-1.5 rounded-lg border border-[#F2C0BB] bg-white hover:bg-[#FDECEA] text-xs font-semibold text-[#A8382E] disabled:opacity-50 inline-flex items-center gap-1.5"
            >
              <Ban className="w-3.5 h-3.5" />
              Cancel selected ({selectedIds.length})
            </button>
            <button
              type="button"
              onClick={handleRetryFailed}
              disabled={counts.Failed === 0}
              className="px-3 py-1.5 rounded-lg border border-[#F0D3A1] bg-[#FDF3E3] hover:opacity-90 text-xs font-semibold text-[#9A6216] disabled:opacity-50 inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Retry failed
            </button>
            <button
              type="button"
              onClick={handleClearFinished}
              className="px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-xs font-semibold text-[#475569] inline-flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear finished
            </button>
          </div>
        </div>

        <div className="overflow-x-auto border border-[#E3E8EE] rounded-xl">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#F8FAFC] text-[#475569] border-b border-[#E3E8EE]">
              <tr>
                <th className="p-2.5 w-8">
                  <input
                    type="checkbox"
                    checked={wa.queue.length > 0 && selectedIds.length === wa.queue.length}
                    onChange={toggleAll}
                    aria-label="Select all queue items"
                  />
                </th>
                <th className="p-2.5 font-semibold">Student</th>
                <th className="p-2.5 font-semibold">Masked Number</th>
                <th className="p-2.5 font-semibold">Type</th>
                <th className="p-2.5 font-semibold">Scheduled Time</th>
                <th className="p-2.5 font-semibold">Status</th>
                <th className="p-2.5 font-semibold">Attempts</th>
                <th className="p-2.5 font-semibold">Error Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2F6]">
              {wa.queue.map((item) => (
                <tr key={item.id} className="hover:bg-[#F8FAFC]">
                  <td className="p-2.5">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(item.id)}
                      onChange={() => toggleOne(item.id)}
                      aria-label={`Select queue item for ${item.studentName}`}
                    />
                  </td>
                  <td className="p-2.5">
                    <p className="font-semibold text-[#0F1F3D]">{item.studentName}</p>
                    <p className="text-[11px] text-[#64748B]">{item.classLabel}</p>
                  </td>
                  <td className="p-2.5 font-mono text-[11px]">{item.maskedNumber}</td>
                  <td className="p-2.5">{item.messageType}</td>
                  <td className="p-2.5 tabular-nums text-[#475569]">
                    {new Date(item.scheduledAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </td>
                  <td className="p-2.5">
                    <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${STATUS_BADGE[item.status]}`}>
                      {item.status}
                    </span>
                  </td>
                  <td className="p-2.5 tabular-nums">{item.attempts}</td>
                  <td className="p-2.5 text-[#A8382E]">{item.errorReason || '—'}</td>
                </tr>
              ))}
              {wa.queue.length === 0 && (
                <tr>
                  <td colSpan={8} className="p-10 text-center text-[#64748B]">
                    <CheckCircle2 className="w-6 h-6 mx-auto mb-1 text-[#1E754E]" />
                    No messages in the live queue.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
