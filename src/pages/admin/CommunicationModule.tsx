import React, { useState } from 'react';
import { Bell, Send, Paperclip, BookOpenCheck, CheckCircle2, XCircle, ShieldCheck } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { todayISO } from '../../utils/formatters';
import { StatusLabel, EmptyState } from '../../components/CommonUI';

const COMM_TEMPLATES = [
  { name: 'Absent Alert', body: 'Dear Parent, your child was marked absent today. Kindly inform the school office.' },
  { name: 'Fee Due Reminder', body: 'Friendly reminder: Monthly school fee challan is due. Kindly clear dues via Bank, JazzCash, or Easypaisa.' },
  { name: 'Result Published', body: 'Term examination results have been published on the Student Portal. Review report card online.' },
  { name: 'Holiday Notice', body: 'Campus will remain closed on the upcoming announced holiday. Regular classes resume the following day.' },
  { name: 'PTM Invitation', body: 'You are invited to our Parent-Teacher Meeting this Saturday from 9:00 AM to 1:30 PM.' },
];

export const CommunicationModule: React.FC<{ section: 'notices' | 'parent' }> = ({ section }) => {
  const { db, setDb, logActivity } = useSchool();
  const today = todayISO();

  // Notices state
  const [nTitle, setNTitle] = useState('');
  const [nBody, setNBody] = useState('');
  const [nAudience, setNAudience] = useState('All');
  const [nSchedule, setNSchedule] = useState(today);
  const [nAttachment, setNAttachment] = useState('');

  // Parent Comm state
  const [pTab, setPTab] = useState<'message' | 'digest' | 'chhutti'>('message');
  const [targetScope, setTargetScope] = useState<'All' | 'Class' | 'Single'>('Class');
  const [targetClassId, setTargetClassId] = useState('cls-8');
  const [targetStudentId, setTargetStudentId] = useState(db.students[0]?.id || '');
  const [channel, setChannel] = useState<'in-app' | 'SMS' | 'WhatsApp'>('WhatsApp');
  const [templateName, setTemplateName] = useState(COMM_TEMPLATES[0].name);
  const [msgText, setMsgText] = useState(COMM_TEMPLATES[0].body);

  // 6 PM Digest editor state
  const [digestClassId, setDigestClassId] = useState('cls-8');
  const [newSubj, setNewSubj] = useState('');
  const [newTask, setNewTask] = useState('');

  const handlePublishNotice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nTitle.trim() || !nBody.trim()) return;
    setDb((prev) => ({
      ...prev,
      notices: [
        {
          id: `not-${Date.now()}`,
          title: nTitle.trim(),
          body: nBody.trim(),
          audience: nAudience,
          scheduledFor: nSchedule,
          attachmentName: nAttachment || undefined,
          readCount: 1,
          createdAt: today,
        },
        ...prev.notices,
      ],
    }));
    logActivity('Notice Published', `Published "${nTitle.trim()}" to ${nAudience}`);
    setNTitle('');
    setNBody('');
    setNAttachment('');
  };

  if (section === 'notices') {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form onSubmit={handlePublishNotice} className="lg:col-span-4 surface-card p-5 space-y-3 h-fit">
          <h3 className="section-title flex items-center gap-2">
            <Bell className="w-4 h-4 text-[var(--portal-accent)]" />
            Create Notice / Alert
          </h3>
          <div>
            <label className="block text-xs font-semibold text-[var(--text-main)] mb-1">Notice Title *</label>
            <input required value={nTitle} onChange={(e) => setNTitle(e.target.value)} className="w-full px-3 py-2 text-sm themed-input" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-main)] mb-1">Audience</label>
              <select value={nAudience} onChange={(e) => setNAudience(e.target.value)} className="w-full px-2.5 py-2 text-xs themed-input">
                <option value="All">All Campus</option>
                <option value="Teachers">Teachers Only</option>
                <option value="Parents">Parents Only</option>
                {db.classes.filter((c) => !c.archived).map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-main)] mb-1">Schedule Date</label>
              <input type="date" value={nSchedule} onChange={(e) => setNSchedule(e.target.value)} className="w-full px-2.5 py-2 text-xs themed-input" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--text-main)] mb-1">Message Body *</label>
            <textarea rows={4} required value={nBody} onChange={(e) => setNBody(e.target.value)} className="w-full px-3 py-2 text-sm themed-input" />
          </div>
          <label className="flex items-center gap-2 text-xs text-[var(--portal-accent)] font-semibold cursor-pointer">
            <Paperclip className="w-3.5 h-3.5" />
            {nAttachment ? `Attached: ${nAttachment}` : 'Attach Circular / PDF'}
            <input
              type="file"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) setNAttachment(f.name);
              }}
              className="hidden"
            />
          </label>
          <button type="submit" className="w-full py-2.5 text-xs font-semibold btn-primary">
            Publish Notice
          </button>
        </form>

        <div className="lg:col-span-8 space-y-3">
          {db.notices.map((n) => (
            <div key={n.id} className="surface-card p-5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-[var(--text-main)]">{n.title}</h4>
                <span className="text-xs font-mono-num text-[var(--portal-accent)] font-semibold">
                  {n.readCount} reads
                </span>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                Audience: {db.classes.find((c) => c.id === n.audience)?.name || n.audience} · Scheduled: {n.scheduledFor}
                {n.attachmentName ? ` · Attachment: ${n.attachmentName}` : ''}
              </p>
              <p className="text-sm text-[var(--text-main)] leading-relaxed">{n.body}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Parent Communication, 6 PM Homework Digest, and Parent Chhutti Queue
  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!msgText.trim()) return;
    const recipientLabel =
      targetScope === 'All'
        ? `All Parents (${db.students.length})`
        : targetScope === 'Class'
        ? `${db.classes.find((c) => c.id === targetClassId)?.name} Parents`
        : db.students.find((s) => s.id === targetStudentId)?.fullName || 'Parent';

    setDb((prev) => ({
      ...prev,
      commLogs: [
        {
          id: `cl-${Date.now()}`,
          recipientLabel,
          channel,
          templateName,
          message: msgText.trim(),
          sentAt: `${today} ${new Date().toTimeString().slice(0, 5)}`,
          status: 'Delivered',
        },
        ...prev.commLogs,
      ],
    }));
    logActivity('Parent Message Sent', `Sent ${channel} message to ${recipientLabel}`);
  };

  const activeDigest = db.homeworkDigests.find((h) => h.classId === digestClassId);
  const parentChhuttiList = db.leaveRequests.filter((l) => l.requesterType === 'Parent');
  const consentedParentsCount = db.students.filter((s) => s.status === 'Active' && s.parentConsent).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-1.5 p-1 rounded-[10px] bg-white border border-[var(--border-subtle)] w-fit">
        <button
          onClick={() => setPTab('message')}
          className={`px-3.5 py-1.5 rounded-[8px] text-xs font-semibold transition-colors ${
            pTab === 'message'
              ? 'bg-[var(--btn-primary-bg)] text-white'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-main)]'
          }`}
        >
          Message Parents &amp; Delivery Log
        </button>
        <button
          onClick={() => setPTab('digest')}
          className={`px-3.5 py-1.5 rounded-[8px] text-xs font-semibold transition-colors ${
            pTab === 'digest'
              ? 'bg-[var(--btn-primary-bg)] text-white'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-main)]'
          }`}
        >
          6:00 PM Homework Digest
        </button>
        <button
          onClick={() => setPTab('chhutti')}
          className={`px-3.5 py-1.5 rounded-[8px] text-xs font-semibold transition-colors ${
            pTab === 'chhutti'
              ? 'bg-[var(--btn-primary-bg)] text-white'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-main)]'
          }`}
        >
          Parent Leave (Chhutti) ({parentChhuttiList.length})
        </button>
      </div>

      {pTab === 'message' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleSendMessage} className="lg:col-span-5 surface-card p-5 space-y-3 h-fit">
            <div className="flex items-center justify-between gap-2">
              <h3 className="section-title">Send Parent Broadcast</h3>
              <span className="text-[11px] font-medium inline-flex items-center gap-1 text-[var(--status-success)]">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span className="tabular-nums">{consentedParentsCount}</span> consented
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-[var(--text-main)] mb-1">Recipients</label>
                <select value={targetScope} onChange={(e) => setTargetScope(e.target.value as typeof targetScope)} className="w-full px-2.5 py-2 text-xs themed-input">
                  <option value="All">All Parents</option>
                  <option value="Class">Specific Class</option>
                  <option value="Single">Single Parent</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--text-main)] mb-1">Channel</label>
                <select value={channel} onChange={(e) => setChannel(e.target.value as typeof channel)} className="w-full px-2.5 py-2 text-xs themed-input">
                  <option value="WhatsApp">WhatsApp (Mock)</option>
                  <option value="SMS">SMS (Mock)</option>
                  <option value="in-app">In-App</option>
                </select>
              </div>
            </div>

            {targetScope === 'Class' && (
              <select value={targetClassId} onChange={(e) => setTargetClassId(e.target.value)} className="w-full px-3 py-2 text-xs themed-input">
                {db.classes.filter((c) => !c.archived).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            )}
            {targetScope === 'Single' && (
              <select value={targetStudentId} onChange={(e) => setTargetStudentId(e.target.value)} className="w-full px-3 py-2 text-xs themed-input">
                {db.students.map((s) => <option key={s.id} value={s.id}>{s.fullName} ({s.contact})</option>)}
              </select>
            )}

            <div>
              <label className="block text-xs font-semibold text-[var(--text-main)] mb-1">Template</label>
              <select
                value={templateName}
                onChange={(e) => {
                  const found = COMM_TEMPLATES.find((t) => t.name === e.target.value);
                  setTemplateName(e.target.value);
                  if (found) setMsgText(found.body);
                }}
                className="w-full px-3 py-2 text-xs themed-input"
              >
                {COMM_TEMPLATES.map((t) => <option key={t.name} value={t.name}>{t.name}</option>)}
              </select>
            </div>

            <textarea rows={4} value={msgText} onChange={(e) => setMsgText(e.target.value)} className="w-full px-3 py-2 text-sm themed-input" />

            <button type="submit" className="w-full py-2.5 text-xs font-semibold btn-primary inline-flex items-center justify-center gap-1.5">
              <Send className="w-3.5 h-3.5" />
              Dispatch Message
            </button>
          </form>

          <div className="lg:col-span-7 surface-card p-5">
            <h3 className="text-sm font-semibold text-[var(--text-main)] mb-3">Delivery Log ({db.commLogs.length})</h3>
            <div className="max-h-[420px] overflow-y-auto divide-y divide-[var(--border-subtle)]">
              {db.commLogs.map((log) => (
                <div key={log.id} className="py-3 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[var(--text-main)]">
                      {log.recipientLabel} · {log.channel}
                    </span>
                    <StatusLabel tone="success" text={log.status} />
                  </div>
                  <p className="text-[var(--text-secondary)]">{log.message}</p>
                  <p className="text-[11px] text-[var(--text-secondary)] font-mono-num">
                    {log.templateName} · {log.sentAt}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {pTab === 'digest' && (
        <div className="surface-card p-5 space-y-4 max-w-4xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="section-title flex items-center gap-2">
                <BookOpenCheck className="w-4 h-4 text-[var(--portal-accent)]" />
                6:00 PM Daily Homework Digest
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Consolidated class-wise homework summary sent to parents at 6:00 PM. Editable by class teacher.
              </p>
            </div>
            <select value={digestClassId} onChange={(e) => setDigestClassId(e.target.value)} className="px-3 py-2 text-xs themed-input">
              {db.classes.filter((c) => !c.archived).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>

          <div className="p-4 rounded-[12px] bg-[var(--bg-subtle)] border border-[var(--border-subtle)] space-y-2">
            <p className="text-xs font-semibold text-[var(--portal-accent)]">
              Preview: {db.classes.find((c) => c.id === digestClassId)?.name}-A: Today’s Homework ({today})
            </p>
            {activeDigest?.entries.length ? (
              activeDigest.entries.map((ent, idx) => (
                <div key={idx} className="text-xs flex items-center justify-between bg-white px-3 py-2 rounded-[8px] border border-[var(--border-subtle)] text-[var(--text-main)]">
                  <span><strong>{ent.subject}:</strong> {ent.task}</span>
                </div>
              ))
            ) : (
              <p className="text-xs text-[var(--text-secondary)]">No homework entries yet for this class today.</p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <input value={newSubj} onChange={(e) => setNewSubj(e.target.value)} placeholder="Subject" className="px-3 py-2 text-xs themed-input w-40" />
            <input value={newTask} onChange={(e) => setNewTask(e.target.value)} placeholder="Homework task..." className="flex-1 px-3 py-2 text-xs themed-input" />
            <button
              onClick={() => {
                if (!newSubj.trim() || !newTask.trim()) return;
                setDb((prev) => {
                  const exists = prev.homeworkDigests.some((h) => h.classId === digestClassId);
                  if (exists) {
                    return {
                      ...prev,
                      homeworkDigests: prev.homeworkDigests.map((h) =>
                        h.classId === digestClassId
                          ? { ...h, entries: [...h.entries, { subject: newSubj.trim(), task: newTask.trim() }] }
                          : h
                      ),
                    };
                  }
                  return {
                    ...prev,
                    homeworkDigests: [
                      {
                        id: `hd-${Date.now()}`,
                        classId: digestClassId,
                        section: 'A',
                        date: today,
                        entries: [{ subject: newSubj.trim(), task: newTask.trim() }],
                        sentAt6PM: false,
                      },
                      ...prev.homeworkDigests,
                    ],
                  };
                });
                setNewSubj('');
                setNewTask('');
              }}
              className="px-4 py-2 text-xs font-semibold btn-secondary"
            >
              Add Entry
            </button>
            <button
              onClick={() => {
                const clsName = db.classes.find((c) => c.id === digestClassId)?.name;
                const summary = (activeDigest?.entries || []).map((e) => `${e.subject}: ${e.task}`).join(' | ');
                setDb((prev) => ({
                  ...prev,
                  homeworkDigests: prev.homeworkDigests.map((h) =>
                    h.classId === digestClassId ? { ...h, sentAt6PM: true } : h
                  ),
                  commLogs: [
                    {
                      id: `cl-dig-${Date.now()}`,
                      recipientLabel: `${clsName} Parents`,
                      channel: 'WhatsApp',
                      templateName: '6:00 PM Homework Digest',
                      message: `${clsName}-A Today's Homework: ${summary || 'No new homework assigned.'}`,
                      sentAt: `${today} 18:00`,
                      status: 'Delivered',
                    },
                    ...prev.commLogs,
                  ],
                }));
                logActivity('Homework Digest Sent', `Dispatched 6:00 PM digest for ${clsName}`);
              }}
              className="px-4 py-2 text-xs font-semibold btn-primary"
            >
              Send 6:00 PM Digest Now
            </button>
          </div>
        </div>
      )}

      {pTab === 'chhutti' && (
        <div className="space-y-3">
          {parentChhuttiList.length === 0 ? (
            <EmptyState title="No parent leave requests" description="Requests submitted by parents appear here for approval." />
          ) : (
            parentChhuttiList.map((r) => (
              <div key={r.id} className="surface-card p-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-[var(--text-main)]">{r.requesterName} ({r.subLabel})</p>
                  <p className="text-xs text-[var(--text-secondary)] font-mono-num">{r.fromDate} to {r.toDate}</p>
                  <p className="text-xs text-[var(--text-main)] mt-1">{r.reason}</p>
                </div>
                <div className="flex items-center gap-2">
                  {r.status === 'Pending' ? (
                    <>
                      <button
                        onClick={() => {
                          setDb((prev) => ({
                            ...prev,
                            leaveRequests: prev.leaveRequests.map((x) => x.id === r.id ? { ...x, status: 'Approved' } : x),
                          }));
                          logActivity('Parent Chhutti Approved', `Approved leave for ${r.requesterName}`);
                        }}
                        className="px-3 py-1.5 text-xs font-semibold btn-success inline-flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                      </button>
                      <button
                        onClick={() => {
                          setDb((prev) => ({
                            ...prev,
                            leaveRequests: prev.leaveRequests.map((x) => x.id === r.id ? { ...x, status: 'Rejected' } : x),
                          }));
                          logActivity('Parent Chhutti Rejected', `Rejected leave for ${r.requesterName}`);
                        }}
                        className="px-3 py-1.5 text-xs font-semibold btn-danger inline-flex items-center gap-1"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </button>
                    </>
                  ) : (
                    <StatusLabel tone={r.status === 'Approved' ? 'success' : 'danger'} text={r.status} />
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
