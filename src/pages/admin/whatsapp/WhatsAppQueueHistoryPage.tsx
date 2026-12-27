import React, { useMemo, useState } from 'react';
import {
  Download,
  FileText,
  FolderOpen,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useSchool } from '../../../context/SchoolContext';
import { WhatsAppHistoryRecord, WhatsAppQueueItem } from '../../../types/whatsapp';
import { exportToCSV, todayISO } from '../../../utils/formatters';
import { exportTablePDF } from '../../../utils/pdfExporter';

const STATUS_STYLE: Record<WhatsAppHistoryRecord['status'], string> = {
  Sent: 'bg-[#E5F5F3] text-[#0A7B66] border-[#B8E3DD]',
  Delivered: 'bg-[#E8F6EF] text-[#1E754E] border-[#BBE5CF]',
  Failed: 'bg-[#FDECEA] text-[#A8382E] border-[#F2C0BB]',
  Skipped: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]',
};

export const WhatsAppQueueHistoryPage: React.FC = () => {
  const { db, setDb, session, logActivity } = useSchool();
  const wa = db.whatsapp!;
  const isAdmin = session?.subRoleLabel === 'Admin' || session?.subRoleLabel === 'Principal';

  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [batchFilter, setBatchFilter] = useState('All');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [openBatchName, setOpenBatchName] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3500);
  };

  const classOptions = useMemo(() => {
    const s = new Set<string>();
    wa.history.forEach((h) => s.add(h.classLabel));
    return ['All', ...Array.from(s).sort()];
  }, [wa.history]);

  const batchOptions = useMemo(() => {
    const s = new Set<string>();
    wa.history.forEach((h) => s.add(h.batchName));
    return ['All', ...Array.from(s).sort()];
  }, [wa.history]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return wa.history.filter((h) => {
      if (classFilter !== 'All' && h.classLabel !== classFilter) return false;
      if (statusFilter !== 'All' && h.status !== statusFilter) return false;
      if (typeFilter !== 'All' && h.messageType !== typeFilter) return false;
      if (batchFilter !== 'All' && h.batchName !== batchFilter) return false;
      const d = h.sentAt.slice(0, 10);
      if (dateFrom && d < dateFrom) return false;
      if (dateTo && d > dateTo) return false;
      if (q) {
        const hay = `${h.studentName} ${h.classLabel} ${h.maskedNumber} ${h.batchName} ${h.sentBy} ${h.templateLabel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [wa.history, search, classFilter, statusFilter, typeFilter, batchFilter, dateFrom, dateTo]);

  const pageSize = 20;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const batchModalRows = useMemo(
    () => (openBatchName ? wa.history.filter((h) => h.batchName === openBatchName) : []),
    [openBatchName, wa.history]
  );

  const handleExportCSV = () => {
    const headers = ['Date/Time', 'Student', 'Class', 'Masked Number', 'Type', 'Template', 'Status', 'Batch', 'Sent By'];
    const rows = filtered.map((h) => [
      new Date(h.sentAt).toLocaleString(),
      h.studentName,
      h.classLabel,
      h.maskedNumber,
      h.messageType,
      h.templateLabel,
      h.status,
      h.batchName,
      h.sentBy,
    ]);
    exportToCSV(`whatsapp_history_${todayISO()}.csv`, headers, rows);
    notify(`Exported ${rows.length} history rows to CSV.`);
  };

  const handleExportPDF = async () => {
    await exportTablePDF({
      filename: `whatsapp_history_${todayISO()}.pdf`,
      school: db.settings,
      title: 'WhatsApp Message History (Demo)',
      subtitle: `Generated ${todayISO()} · ${filtered.length} record(s)`,
      headers: ['Date', 'Student', 'Class', 'Number', 'Type', 'Status', 'Batch', 'Sent By'],
      rows: filtered.slice(0, 150).map((h) => [
        h.sentAt.slice(0, 10),
        h.studentName,
        h.classLabel,
        h.maskedNumber,
        h.messageType,
        h.status,
        h.batchName,
        h.sentBy,
      ]),
      orientation: 'landscape',
    });
    notify('PDF report downloaded.');
  };

  const handleResendFailed = () => {
    const failed = filtered.filter((h) => h.status === 'Failed');
    if (failed.length === 0) {
      notify('No failed messages in current view.');
      return;
    }
    const newItems: WhatsAppQueueItem[] = failed.map((h, i) => ({
      id: `wa-retry-${Date.now()}-${i}`,
      batchId: h.batchId,
      batchName: `${h.batchName} (Retry)`,
      studentId: h.studentId,
      studentName: h.studentName,
      classLabel: h.classLabel,
      guardianName: h.guardianName,
      whatsappNumber: h.whatsappNumber,
      maskedNumber: h.maskedNumber,
      messageType: h.messageType,
      language: 'English',
      messageBody: h.messageBody,
      scheduledAt: new Date(Date.now() + (i + 1) * 15000).toISOString(),
      delaySec: 15,
      status: 'Waiting',
      attempts: 0,
      sentBy: session?.displayName || 'Admin',
    }));
    setDb((prev) => {
      if (!prev.whatsapp) return prev;
      return {
        ...prev,
        whatsapp: {
          ...prev.whatsapp,
          queue: [...newItems, ...prev.whatsapp.queue],
        },
      };
    });
    logActivity('WhatsApp Resend Failed', `Re-queued ${newItems.length} failed message(s) from history (demo)`);
    notify(`Re-queued ${newItems.length} failed message(s) to Queue Status.`);
  };

  const handleDeleteSelected = () => {
    if (!isAdmin || selectedIds.length === 0) return;
    setDb((prev) => {
      if (!prev.whatsapp) return prev;
      return {
        ...prev,
        whatsapp: {
          ...prev.whatsapp,
          history: prev.whatsapp.history.filter((h) => !selectedIds.includes(h.id)),
        },
      };
    });
    logActivity('WhatsApp History Deleted', `Deleted ${selectedIds.length} history record(s) (demo)`);
    notify(`Deleted ${selectedIds.length} history record(s).`);
    setSelectedIds([]);
  };

  const handlePurgeOld = () => {
    if (!isAdmin) return;
    const months = wa.safety.historyRetentionMonths || 12;
    const cutoff = new Date();
    cutoff.setMonth(cutoff.getMonth() - months);
    const cutoffIso = cutoff.toISOString();
    const before = wa.history.length;
    setDb((prev) => {
      if (!prev.whatsapp) return prev;
      return {
        ...prev,
        whatsapp: {
          ...prev.whatsapp,
          history: prev.whatsapp.history.filter((h) => h.sentAt >= cutoffIso),
        },
      };
    });
    const removed = before - wa.history.filter((h) => h.sentAt >= cutoffIso).length;
    notify(removed > 0 ? `Purged ${removed} entry(ies) older than ${months} months.` : `No entries older than ${months} months.`);
  };

  const handleUpdateRetention = (months: number) => {
    setDb((prev) => {
      if (!prev.whatsapp) return prev;
      return {
        ...prev,
        whatsapp: {
          ...prev.whatsapp,
          safety: { ...prev.whatsapp.safety, historyRetentionMonths: months },
        },
      };
    });
  };

  const failedInView = filtered.filter((h) => h.status === 'Failed').length;

  return (
    <div className="space-y-4">
      {toast && (
        <div className="rounded-xl border border-[#BBE5CF] bg-[#E8F6EF] px-4 py-2 text-xs font-semibold text-[#1E754E]">
          {toast}
        </div>
      )}

      <div className="surface-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold" style={{ color: 'var(--text-main)' }}>
              Queue History ({filtered.length})
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Full simulated delivery log across batches, message types, and senders.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleResendFailed}
              disabled={failedInView === 0}
              className="px-3 py-1.5 rounded-lg border border-[#F0D3A1] bg-[#FDF3E3] text-[#9A6216] text-xs font-semibold disabled:opacity-50 inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Resend failed ({failedInView})
            </button>
            <button
              type="button"
              onClick={handleExportCSV}
              className="px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-xs font-semibold text-[#334155] inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={handleExportPDF}
              className="px-3 py-1.5 rounded-lg bg-[#0F1F3D] hover:bg-[#1E293B] text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <FileText className="w-3.5 h-3.5" />
              Export PDF
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2 text-xs">
          <div className="relative lg:col-span-2">
            <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search student, batch, sender..."
              className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-[#CBD5E1]"
            />
          </div>
          <select
            value={classFilter}
            onChange={(e) => {
              setClassFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-[#CBD5E1] px-2 py-1.5 bg-white"
          >
            {classOptions.map((c) => (
              <option key={c} value={c}>{c === 'All' ? 'All Classes' : c}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-[#CBD5E1] px-2 py-1.5 bg-white"
          >
            <option value="All">All Statuses</option>
            <option value="Delivered">Delivered</option>
            <option value="Sent">Sent</option>
            <option value="Failed">Failed</option>
            <option value="Skipped">Skipped</option>
          </select>
          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-[#CBD5E1] px-2 py-1.5 bg-white"
          >
            <option value="All">All Types</option>
            <option value="Fee Reminder">Fee Reminder</option>
            <option value="Absent Alert">Absent Alert</option>
            <option value="Notice">Notice</option>
            <option value="Custom Message">Custom Message</option>
          </select>
          <select
            value={batchFilter}
            onChange={(e) => {
              setBatchFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-[#CBD5E1] px-2 py-1.5 bg-white"
          >
            {batchOptions.map((b) => (
              <option key={b} value={b}>{b === 'All' ? 'All Batches' : b}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 text-[#475569]">
              <span>From:</span>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  setPage(1);
                }}
                className="rounded-lg border border-[#CBD5E1] px-2 py-1"
              />
            </label>
            <label className="inline-flex items-center gap-1.5 text-[#475569]">
              <span>To:</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  setPage(1);
                }}
                className="rounded-lg border border-[#CBD5E1] px-2 py-1"
              />
            </label>
          </div>
          {isAdmin && (
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 text-[#475569]">
                <span>Keep history:</span>
                <select
                  value={wa.safety.historyRetentionMonths}
                  onChange={(e) => handleUpdateRetention(Number(e.target.value))}
                  className="rounded-lg border border-[#CBD5E1] px-2 py-1 bg-white"
                >
                  <option value={3}>3 months</option>
                  <option value={6}>6 months</option>
                  <option value={12}>12 months</option>
                  <option value={24}>24 months</option>
                </select>
              </label>
              <button
                type="button"
                onClick={handlePurgeOld}
                className="px-2.5 py-1 rounded-lg border border-[#CBD5E1] text-[#475569] hover:bg-[#F8FAFC] font-semibold"
              >
                Purge old
              </button>
              <button
                type="button"
                onClick={handleDeleteSelected}
                disabled={selectedIds.length === 0}
                className="px-2.5 py-1 rounded-lg border border-[#F2C0BB] text-[#A8382E] hover:bg-[#FDECEA] font-semibold disabled:opacity-50 inline-flex items-center gap-1"
              >
                <Trash2 className="w-3 h-3" />
                Delete ({selectedIds.length})
              </button>
            </div>
          )}
        </div>

        {/* Table */}
        <div className="overflow-x-auto border border-[#E3E8EE] rounded-xl">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#F8FAFC] text-[#475569] border-b border-[#E3E8EE]">
              <tr>
                {isAdmin && (
                  <th className="p-2.5 w-8">
                    <input
                      type="checkbox"
                      checked={paged.length > 0 && paged.every((h) => selectedIds.includes(h.id))}
                      onChange={() => {
                        const pageIds = paged.map((h) => h.id);
                        const allChecked = pageIds.every((id) => selectedIds.includes(id));
                        if (allChecked) setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
                        else setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
                      }}
                    />
                  </th>
                )}
                <th className="p-2.5 font-semibold">Date / Time</th>
                <th className="p-2.5 font-semibold">Student</th>
                <th className="p-2.5 font-semibold">Class</th>
                <th className="p-2.5 font-semibold">Masked Number</th>
                <th className="p-2.5 font-semibold">Type</th>
                <th className="p-2.5 font-semibold">Template</th>
                <th className="p-2.5 font-semibold">Status</th>
                <th className="p-2.5 font-semibold">Batch</th>
                <th className="p-2.5 font-semibold">Sent By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2F6]">
              {paged.map((h) => (
                <tr key={h.id} className="hover:bg-[#F8FAFC]">
                  {isAdmin && (
                    <td className="p-2.5">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(h.id)}
                        onChange={() =>
                          setSelectedIds((prev) =>
                            prev.includes(h.id) ? prev.filter((x) => x !== h.id) : [...prev, h.id]
                          )
                        }
                      />
                    </td>
                  )}
                  <td className="p-2.5 tabular-nums whitespace-nowrap text-[#475569]">
                    {new Date(h.sentAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}{' '}
                    {new Date(h.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </td>
                  <td className="p-2.5 font-semibold text-[#0F1F3D]">{h.studentName}</td>
                  <td className="p-2.5 whitespace-nowrap">{h.classLabel}</td>
                  <td className="p-2.5 font-mono text-[11px] whitespace-nowrap">{h.maskedNumber}</td>
                  <td className="p-2.5 whitespace-nowrap">{h.messageType}</td>
                  <td className="p-2.5 text-[#475569]">{h.templateLabel}</td>
                  <td className="p-2.5">
                    <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${STATUS_STYLE[h.status]}`}>
                      {h.status}
                    </span>
                  </td>
                  <td className="p-2.5">
                    <button
                      type="button"
                      onClick={() => setOpenBatchName(h.batchName)}
                      className="text-[#1D4ED8] hover:underline font-medium inline-flex items-center gap-1"
                    >
                      <FolderOpen className="w-3 h-3 shrink-0" />
                      <span className="truncate max-w-[140px]">{h.batchName}</span>
                    </button>
                  </td>
                  <td className="p-2.5 text-[#475569] whitespace-nowrap">{h.sentBy}</td>
                </tr>
              ))}
              {paged.length === 0 && (
                <tr>
                  <td colSpan={isAdmin ? 10 : 9} className="p-8 text-center text-[#64748B]">
                    No history records match the active filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between text-xs text-[#475569]">
          <span>
            Showing {filtered.length === 0 ? 0 : (page - 1) * pageSize + 1}–{Math.min(page * pageSize, filtered.length)} of {filtered.length}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-2.5 py-1 rounded-lg border border-[#CBD5E1] disabled:opacity-50"
            >
              Prev
            </button>
            <span className="px-2 font-semibold tabular-nums">
              {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-2.5 py-1 rounded-lg border border-[#CBD5E1] disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Batch Detail Modal */}
      {openBatchName && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E3E8EE] max-w-3xl w-full max-h-[80vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E3E8EE] flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#0F1F3D]">{openBatchName}</h3>
                <p className="text-[11px] text-[#64748B]">{batchModalRows.length} message(s) in this batch</p>
              </div>
              <button type="button" onClick={() => setOpenBatchName(null)} className="text-[#64748B]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#F8FAFC] text-[#475569] border-b border-[#E3E8EE]">
                  <tr>
                    <th className="p-2">Student</th>
                    <th className="p-2">Class</th>
                    <th className="p-2">Number</th>
                    <th className="p-2">Status</th>
                    <th className="p-2">Sent</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F6]">
                  {batchModalRows.map((row) => (
                    <tr key={row.id}>
                      <td className="p-2 font-semibold">{row.studentName}</td>
                      <td className="p-2">{row.classLabel}</td>
                      <td className="p-2 font-mono text-[11px]">{row.maskedNumber}</td>
                      <td className="p-2">
                        <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${STATUS_STYLE[row.status]}`}>
                          {row.status}
                        </span>
                      </td>
                      <td className="p-2 tabular-nums">{new Date(row.sentAt).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
