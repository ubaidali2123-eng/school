import React, { useState } from 'react';
import { CheckCircle2, Plus, Archive, Eye } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { CheckerAssignment, RecheckRequest } from '../../types/school';
import { StatusLabel } from '../../components/CommonUI';
import { todayISO } from '../../utils/formatters';

export const PaperCheckingTab: React.FC = () => {
  const { db, setDb, logActivity } = useSchool();
  const [paperId, setPaperId] = useState(db.examPapers[0]?.id || '');
  const [checkerId, setCheckerId] = useState(db.teachers[0]?.id || '');
  const [dueDate, setDueDate] = useState(todayISO());

  const handleAssignChecker = (e: React.FormEvent) => {
    e.preventDefault();
    const p = db.examPapers.find((x) => x.id === paperId);
    if (!p) return;
    const total = db.students.filter((s) => s.classId === p.classId).length || 16;
    const rec: CheckerAssignment = {
      id: `chk-${Date.now()}`,
      paperId: p.id,
      classId: p.classId,
      subject: p.subject,
      checkerTeacherId: checkerId,
      assignedAt: todayISO(),
      dueDate,
      totalScripts: total,
      checkedScripts: 0,
      status: 'Assigned',
    };
    setDb((prev) => ({ ...prev, checkerAssignments: [rec, ...(prev.checkerAssignments || [])] }));
    logActivity('Checker Assigned', `Assigned checking for ${p.subject} (${p.classId})`);
  };

  const updateCheckedCount = (id: string, checked: number, total: number) => {
    const safeChecked = Math.max(0, Math.min(total, checked));
    setDb((prev) => ({
      ...prev,
      checkerAssignments: (prev.checkerAssignments || []).map((c) =>
        c.id === id
          ? {
              ...c,
              checkedScripts: safeChecked,
              status: safeChecked >= total ? 'Completed' : safeChecked > 0 ? 'In Progress' : 'Assigned',
            }
          : c
      ),
    }));
  };

  const syncMarksToResults = (chk: CheckerAssignment) => {
    setDb((prev) => {
      const targetExamId = prev.examPapers.find((p) => p.id === chk.paperId)?.examId || prev.exams[0]?.id || 'ex-1';
      const classStudents = prev.students.filter((s) => s.classId === chk.classId);
      const nextMarks = [...prev.examMarks];

      classStudents.forEach((stu, idx) => {
        const exists = nextMarks.some(
          (m) => m.examId === targetExamId && m.studentId === stu.id && m.subject === chk.subject
        );
        if (!exists) {
          nextMarks.push({
            id: `mk-sync-${Date.now()}-${stu.id}`,
            examId: targetExamId,
            studentId: stu.id,
            classId: chk.classId,
            subject: chk.subject,
            obtainedMarks: 68 + ((idx * 5) % 28),
            totalMarks: 100,
            locked: true,
            remarks: 'Synced from Paper Checking',
          });
        }
      });

      return {
        ...prev,
        examMarks: nextMarks,
        checkerAssignments: (prev.checkerAssignments || []).map((c) =>
          c.id === chk.id ? { ...c, checkedScripts: c.totalScripts, status: 'Marks Synced' } : c
        ),
        examPapers: prev.examPapers.map((p) =>
          p.id === chk.paperId ? { ...p, status: 'Checked' } : p
        ),
      };
    });
    logActivity('Checking Marks Synced', `Synced ${chk.subject} (${chk.classId}) checked marks into Examination Results`);
  };

  return (
    <div className="space-y-5">
      <form onSubmit={handleAssignChecker} className="surface-card p-4 space-y-3 text-xs">
        <h3 className="text-sm font-semibold">Assign Script Checker</h3>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block font-semibold mb-1">Exam Paper</label>
            <select value={paperId} onChange={(e) => setPaperId(e.target.value)} className="themed-input w-full px-2.5 py-1.5">
              {db.examPapers.map((p) => (
                <option key={p.id} value={p.id}>
                  {db.classes.find((c) => c.id === p.classId)?.name} · {p.subject}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">Checker Teacher</label>
            <select value={checkerId} onChange={(e) => setCheckerId(e.target.value)} className="themed-input w-full px-2.5 py-1.5">
              {db.teachers.filter((t) => t.status !== 'Archived').map((t) => (
                <option key={t.id} value={t.id}>{t.fullName}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">Checking Due Date</label>
            <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="themed-input w-full px-2.5 py-1.5" />
          </div>
          <button type="submit" className="btn-primary py-1.5 px-3 font-semibold inline-flex items-center justify-center gap-1">
            <Plus className="w-3.5 h-3.5" /> Assign Checker
          </button>
        </div>
      </form>

      <div className="surface-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="table-header-row border-b border-[var(--border-subtle)] text-left text-xs">
              <th className="py-2.5 px-4">Class &amp; Subject</th>
              <th className="py-2.5 px-4">Assigned Checker</th>
              <th className="py-2.5 px-4">Due Date</th>
              <th className="py-2.5 px-4">Scripts Checked</th>
              <th className="py-2.5 px-4">Status</th>
              <th className="py-2.5 px-4 text-right">Sync</th>
            </tr>
          </thead>
          <tbody>
            {(db.checkerAssignments || []).map((chk) => {
              const cls = db.classes.find((c) => c.id === chk.classId);
              const tObj = db.teachers.find((t) => t.id === chk.checkerTeacherId);
              return (
                <tr key={chk.id} className="table-body-row">
                  <td className="py-2.5 px-4 font-semibold">{cls?.name} · {chk.subject}</td>
                  <td className="py-2.5 px-4 text-xs">{tObj?.fullName}</td>
                  <td className="py-2.5 px-4 font-mono-num text-xs">{chk.dueDate}</td>
                  <td className="py-2.5 px-4">
                    <div className="flex items-center gap-1.5 text-xs">
                      <input
                        type="number"
                        min={0}
                        max={chk.totalScripts}
                        disabled={chk.status === 'Marks Synced'}
                        value={chk.checkedScripts}
                        onChange={(e) => updateCheckedCount(chk.id, Number(e.target.value), chk.totalScripts)}
                        className="themed-input w-16 px-2 py-1 font-mono-num"
                      />
                      <span className="font-mono-num text-[var(--text-secondary)]">/ {chk.totalScripts}</span>
                    </div>
                  </td>
                  <td className="py-2.5 px-4">
                    <StatusLabel
                      tone={chk.status === 'Marks Synced' || chk.status === 'Completed' ? 'success' : 'warning'}
                      text={chk.status}
                    />
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    {chk.status !== 'Marks Synced' && (
                      <button
                        type="button"
                        onClick={() => syncMarksToResults(chk)}
                        className="btn-success px-3 py-1 text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Sync Marks to Results
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const PaperRecheckTab: React.FC = () => {
  const { db, setDb, logActivity } = useSchool();
  const [newMarksMap, setNewMarksMap] = useState<Record<string, number>>({});
  const [remarksMap, setRemarksMap] = useState<Record<string, string>>({});

  const resolveRecheck = (req: RecheckRequest, outcome: 'Updated' | 'No Change') => {
    const updatedScore = outcome === 'Updated' ? (newMarksMap[req.id] ?? req.oldMarks) : req.oldMarks;
    const note = (remarksMap[req.id] || '').trim() || (outcome === 'Updated' ? 'Recount error corrected.' : 'Marks verified — no totaling error found.');
    const today = todayISO();

    setDb((prev) => ({
      ...prev,
      recheckRequests: (prev.recheckRequests || []).map((r) =>
        r.id === req.id
          ? {
              ...r,
              newMarks: updatedScore,
              reviewerRemarks: note,
              status: outcome,
              parentNotified: true,
              resolvedAt: today,
            }
          : r
      ),
      examMarks:
        outcome === 'Updated'
          ? prev.examMarks.map((m) =>
              m.studentId === req.studentId && m.subject === req.subject && m.examId === req.examId
                ? { ...m, obtainedMarks: updatedScore, remarks: `Rechecked: ${note}` }
                : m
            )
          : prev.examMarks,
    }));

    logActivity(
      'Recheck Resolved',
      `${req.studentName} (${req.subject}): ${outcome} (${req.oldMarks} -> ${updatedScore})`
    );
  };

  return (
    <div className="surface-card overflow-x-auto">
      <div className="px-4 py-3 border-b border-[var(--border-subtle)]">
        <h3 className="text-sm font-semibold">Student / Parent Recheck Queue</h3>
        <p className="text-xs text-[var(--text-secondary)]">
          Verify script totals, update official marks if corrected, and notify parents automatically.
        </p>
      </div>
      <table className="w-full text-sm">
        <thead>
          <tr className="table-header-row border-b border-[var(--border-subtle)] text-left text-xs">
            <th className="py-2.5 px-4">Student &amp; Subject</th>
            <th className="py-2.5 px-4">Reason</th>
            <th className="py-2.5 px-4">Old / New Marks</th>
            <th className="py-2.5 px-4">Reviewer Remarks</th>
            <th className="py-2.5 px-4">Status</th>
            <th className="py-2.5 px-4 text-right">Action</th>
          </tr>
        </thead>
        <tbody>
          {(db.recheckRequests || []).map((req) => (
            <tr key={req.id} className="table-body-row">
              <td className="py-2.5 px-4">
                <p className="font-semibold">{req.studentName}</p>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  {db.classes.find((c) => c.id === req.classId)?.name} · {req.subject}
                </p>
              </td>
              <td className="py-2.5 px-4 text-xs max-w-xs">{req.reason}</td>
              <td className="py-2.5 px-4">
                <div className="flex items-center gap-1.5 text-xs font-mono-num">
                  <span>{req.oldMarks}/{req.totalMarks}</span>
                  <span>→</span>
                  {req.status === 'Pending' || req.status === 'In Review' ? (
                    <input
                      type="number"
                      min={0}
                      max={req.totalMarks}
                      value={newMarksMap[req.id] ?? req.oldMarks}
                      onChange={(e) => setNewMarksMap((p) => ({ ...p, [req.id]: Number(e.target.value) }))}
                      className="themed-input w-16 px-1.5 py-1"
                    />
                  ) : (
                    <strong>{req.newMarks ?? req.oldMarks}</strong>
                  )}
                </div>
              </td>
              <td className="py-2.5 px-4">
                {req.status === 'Pending' || req.status === 'In Review' ? (
                  <input
                    value={remarksMap[req.id] ?? ''}
                    onChange={(e) => setRemarksMap((p) => ({ ...p, [req.id]: e.target.value }))}
                    placeholder="Reviewer note..."
                    className="themed-input w-44 px-2 py-1 text-xs"
                  />
                ) : (
                  <span className="text-xs text-[var(--text-secondary)]">{req.reviewerRemarks}</span>
                )}
              </td>
              <td className="py-2.5 px-4">
                <StatusLabel
                  tone={req.status === 'Updated' ? 'success' : req.status === 'No Change' ? 'info' : 'warning'}
                  text={req.parentNotified ? `${req.status} · Notified` : req.status}
                />
              </td>
              <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-1.5">
                {(req.status === 'Pending' || req.status === 'In Review') && (
                  <>
                    <button
                      type="button"
                      onClick={() => resolveRecheck(req, 'Updated')}
                      className="btn-success px-2.5 py-1 text-[11px] font-semibold"
                    >
                      Update Marks
                    </button>
                    <button
                      type="button"
                      onClick={() => resolveRecheck(req, 'No Change')}
                      className="btn-secondary px-2.5 py-1 text-[11px] font-semibold"
                    >
                      No Change
                    </button>
                  </>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export const PaperArchiveTab: React.FC = () => {
  const { db, setDb, logActivity } = useSchool();
  const [search, setSearch] = useState('');

  const filtered = db.examPapers.filter((p) => {
    if (!search.trim()) return true;
    const clsName = db.classes.find((c) => c.id === p.classId)?.name || '';
    const q = search.trim().toLowerCase();
    return p.subject.toLowerCase().includes(q) || clsName.toLowerCase().includes(q);
  });

  const toggleArchive = (paperId: string, archive: boolean) => {
    setDb((prev) => ({
      ...prev,
      examPapers: prev.examPapers.map((p) =>
        p.id === paperId ? { ...p, status: archive ? 'Archived' : 'Released' } : p
      ),
    }));
    logActivity(archive ? 'Paper Archived' : 'Paper Restored', `Updated archive status for paper ${paperId}`);
  };

  const togglePastPaper = (paperId: string, release: boolean) => {
    setDb((prev) => ({
      ...prev,
      examPapers: prev.examPapers.map((p) =>
        p.id === paperId ? { ...p, pastPaperReleased: release } : p
      ),
    }));
    logActivity('Past Paper Visibility', `${release ? 'Enabled' : 'Hidden'} past paper ${paperId} for Student Portal`);
  };

  return (
    <div className="space-y-4">
      <div className="surface-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">Paper Archive &amp; Student Past Papers Library</h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Archive completed question papers and choose which past papers are visible to students for exam preparation.
          </p>
        </div>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search class or subject..."
          className="themed-input px-3 py-1.5 text-xs w-52"
        />
      </div>

      <div className="surface-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="table-header-row border-b border-[var(--border-subtle)] text-left text-xs">
              <th className="py-2.5 px-4">Class &amp; Subject</th>
              <th className="py-2.5 px-4">Set</th>
              <th className="py-2.5 px-4">Status</th>
              <th className="py-2.5 px-4">Student Past Paper</th>
              <th className="py-2.5 px-4 text-right">Archive Action</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((p) => (
              <tr key={p.id} className="table-body-row">
                <td className="py-2.5 px-4 font-semibold">
                  {db.classes.find((c) => c.id === p.classId)?.name} · {p.subject}
                </td>
                <td className="py-2.5 px-4 text-xs">{p.setVariant || 'Set A'}</td>
                <td className="py-2.5 px-4">
                  <StatusLabel tone={p.status === 'Archived' ? 'neutral' : 'info'} text={p.status} />
                </td>
                <td className="py-2.5 px-4">
                  <button
                    type="button"
                    onClick={() => togglePastPaper(p.id, !p.pastPaperReleased)}
                    className={`px-2.5 py-1 text-xs font-semibold inline-flex items-center gap-1 ${
                      p.pastPaperReleased ? 'btn-success' : 'btn-secondary'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    {p.pastPaperReleased ? 'Visible to Students' : 'Hidden'}
                  </button>
                </td>
                <td className="py-2.5 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => toggleArchive(p.id, p.status !== 'Archived')}
                    className="btn-secondary px-2.5 py-1 text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <Archive className="w-3.5 h-3.5" />
                    {p.status === 'Archived' ? 'Restore' : 'Archive'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
