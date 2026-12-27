import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BookOpen,
  CheckCircle2,
  Printer,
  RefreshCw,
  Search,
} from 'lucide-react';
import { useSchool } from '../../../context/SchoolContext';
import {
  LibraryBookCondition,
  LibraryFineResolution,
  LibraryIssueRecord,
  LibraryMemberType,
} from '../../../types/library';
import { addDaysISO, diffDaysISO } from '../../../data/libraryData';
import { formatPKR, todayISO } from '../../../utils/formatters';
import { formatClassSection } from '../../../utils/sections';
import { Modal, StatusLabel } from '../../../components/CommonUI';
import { PersonAvatar } from '../../../components/Avatar';

type IssueTab = 'issue' | 'return' | 'renew' | 'reservations' | 'overdue' | 'history';

interface UnifiedMember {
  type: LibraryMemberType;
  id: string;
  name: string;
  classOrDept: string;
  rollOrCode: string;
  photoUrl?: string;
  phone: string;
  isLeft?: boolean;
  pendingFeesPKR: number;
}

export const LibraryIssuePage: React.FC = () => {
  const { db, setDb, session, logActivity } = useSchool();
  const lib = db.library!;
  const today = todayISO();

  const [tab, setTab] = useState<IssueTab>('issue');
  const [notice, setNotice] = useState<{ text: string; tone: 'success' | 'warning' | 'danger' } | null>(null);

  // Issue state
  const [memberQuery, setMemberQuery] = useState('');
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [accessionInput, setAccessionInput] = useState('');
  const [slipRecord, setSlipRecord] = useState<LibraryIssueRecord | null>(null);

  // Return state
  const [returnQuery, setReturnQuery] = useState('');
  const [selectedIssueId, setSelectedIssueId] = useState('');
  const [retCondition, setRetCondition] = useState<LibraryBookCondition>('Good');
  const [fineResolution, setFineResolution] = useState<LibraryFineResolution>('Paid Now');
  const [waiveReason, setWaiveReason] = useState('');
  const [receiptRecord, setReceiptRecord] = useState<LibraryIssueRecord | null>(null);

  // Reservation state
  const [resBookId, setResBookId] = useState(lib.books[0]?.id || '');
  const [resMemberId, setResMemberId] = useState('');

  // History filters
  const [histMember, setHistMember] = useState('');
  const [histBook, setHistBook] = useState('');
  const [histDate, setHistDate] = useState('');
  const [histClass, setHistClass] = useState('');

  const members: UnifiedMember[] = useMemo(() => {
    const list: UnifiedMember[] = [];
    db.students.forEach((s) => {
      const cls = db.classes.find((c) => c.id === s.classId);
      const pendingFeesPKR = db.fees
        .filter((f) => f.studentId === s.id && f.status !== 'Paid' && !f.cancelled)
        .reduce((sum, f) => sum + Math.max(0, f.totalAmount - f.paidAmount), 0);
      list.push({
        type: 'Student',
        id: s.id,
        name: s.fullName,
        classOrDept: formatClassSection(cls?.name, s.section),
        rollOrCode: s.rollNo,
        photoUrl: s.photoUrl,
        phone: s.contact || '',
        isLeft: s.status === 'Withdrawn' || s.status === 'Graduated',
        pendingFeesPKR,
      });
    });
    db.teachers
      .filter((t) => t.status !== 'Archived')
      .forEach((t) => {
        list.push({
          type: 'Teacher',
          id: t.id,
          name: t.fullName,
          classOrDept: t.department,
          rollOrCode: t.employeeId,
          photoUrl: t.photoUrl,
          phone: t.phone || '',
          pendingFeesPKR: 0,
        });
      });
    // Include any issue-linked staff/padded members
    const seen = new Set(list.map((m) => m.id));
    lib.issues.forEach((i) => {
      if (!seen.has(i.memberId)) {
        seen.add(i.memberId);
        list.push({
          type: i.memberType,
          id: i.memberId,
          name: i.memberName,
          classOrDept: i.memberClassOrDept,
          rollOrCode: i.memberRollOrCode,
          phone: i.guardianContact || '',
          pendingFeesPKR: 0,
        });
      }
    });
    return list;
  }, [db.students, db.teachers, db.classes, db.fees, lib.issues]);

  const matchingMembers = members.filter((m) => {
    const q = memberQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      m.name.toLowerCase().includes(q) ||
      m.rollOrCode.toLowerCase().includes(q) ||
      m.classOrDept.toLowerCase().includes(q)
    );
  });

  const selectedMember = members.find((m) => m.id === selectedMemberId) || null;
  const memberActiveIssues = useMemo(
    () =>
      selectedMember
        ? lib.issues.filter(
            (i) => i.memberId === selectedMember.id && (i.status === 'Issued' || i.status === 'Overdue')
          )
        : [],
    [selectedMember, lib.issues]
  );
  const memberPendingFine = useMemo(() => {
    if (!selectedMember) return 0;
    return lib.issues
      .filter((i) => i.memberId === selectedMember.id && i.fineResolution === 'None')
      .reduce((sum, i) => {
        if (i.status === 'Issued' || i.status === 'Overdue') {
          const rule = lib.defaults.borrowRules[i.memberType];
          const rawLate = diffDaysISO(i.dueDate, today);
          const daysLate = Math.max(0, rawLate - (rule?.graceDays ?? 0));
          const liveFine = Math.min(lib.defaults.maxFinePerBookPKR, daysLate * lib.defaults.finePerDayPKR);
          return sum + Math.max(i.fineAmountPKR, liveFine);
        }
        return sum + i.fineAmountPKR;
      }, 0);
  }, [selectedMember, lib.issues, lib.defaults, today]);

  const scannedCopy = useMemo(() => {
    const q = accessionInput.trim().toLowerCase();
    if (!q) return null;
    return (
      lib.copies.find((c) => c.accessionNo.toLowerCase() === q || c.barcode.toLowerCase() === q) || null
    );
  }, [accessionInput, lib.copies]);

  const scannedBook = scannedCopy ? lib.books.find((b) => b.id === scannedCopy.bookId) || null : null;

  const canIssueReturn =
    lib.settings.issueReturnRoles.length === 0 ||
    !session?.subRoleLabel ||
    lib.settings.issueReturnRoles.includes(session.subRoleLabel);

  const canWaive = Boolean(
    session?.subRoleLabel && lib.settings.fineWaiveRoles.includes(session.subRoleLabel)
  );

  const handleIssue = () => {
    if (!selectedMember || !scannedCopy || !scannedBook) return;
    if (!canIssueReturn) {
      setNotice({
        text: `Permission denied: your role (${session?.subRoleLabel}) cannot issue books per Library Settings.`,
        tone: 'danger',
      });
      return;
    }
    if (selectedMember.isLeft) {
      setNotice({ text: 'Cannot issue: this student has Left/Withdrawn status.', tone: 'danger' });
      return;
    }
    const rule = lib.defaults.borrowRules[selectedMember.type];
    if (memberActiveIssues.length >= rule.maxBooks) {
      setNotice({
        text: `Limit reached: ${selectedMember.type} can borrow max ${rule.maxBooks} book(s).`,
        tone: 'danger',
      });
      return;
    }
    if (scannedBook.isReference && !lib.settings.allowReferenceIssue) {
      setNotice({ text: 'Reference books cannot be issued per Library Settings.', tone: 'danger' });
      return;
    }
    const matchedNotifiedRes = lib.reservations.find(
      (r) =>
        r.bookId === scannedBook.id &&
        r.memberId === selectedMember.id &&
        r.status === 'Notified'
    );
    const canIssueReserved = scannedCopy.status === 'Reserved' && Boolean(matchedNotifiedRes);
    if (scannedCopy.status !== 'Available' && !canIssueReserved) {
      setNotice({ text: `Copy ${scannedCopy.accessionNo} is currently ${scannedCopy.status}.`, tone: 'danger' });
      return;
    }
    if (lib.settings.blockOnPendingLibraryFine && memberPendingFine > 0) {
      setNotice({ text: `Blocked: pending library fine of ${formatPKR(memberPendingFine)}.`, tone: 'danger' });
      return;
    }
    if (lib.settings.blockOnPendingSchoolFees && selectedMember.pendingFeesPKR > 0) {
      setNotice({ text: `Blocked: pending school fees of ${formatPKR(selectedMember.pendingFeesPKR)}.`, tone: 'danger' });
      return;
    }

    const dueDate = addDaysISO(today, rule.loanDays);
    const newIssue: LibraryIssueRecord = {
      id: `iss-${Date.now()}`,
      bookId: scannedBook.id,
      copyId: scannedCopy.id,
      accessionNo: scannedCopy.accessionNo,
      bookTitle: scannedBook.title,
      memberType: selectedMember.type,
      memberId: selectedMember.id,
      memberName: selectedMember.name,
      memberClassOrDept: selectedMember.classOrDept,
      memberRollOrCode: selectedMember.rollOrCode,
      guardianContact: selectedMember.phone,
      issueDate: today,
      dueDate,
      renewCount: 0,
      status: 'Issued',
      daysLate: 0,
      fineAmountPKR: 0,
      fineResolution: 'None',
      issuedBy: session?.displayName || 'Librarian',
    };

    setDb((prev) => ({
      ...prev,
      library: prev.library
        ? {
            ...prev.library,
            copies: prev.library.copies.map((c) =>
              c.id === scannedCopy.id ? { ...c, status: 'Issued' } : c
            ),
            issues: [newIssue, ...prev.library.issues],
            reservations: matchedNotifiedRes
              ? prev.library.reservations.map((r) =>
                  r.id === matchedNotifiedRes.id ? { ...r, status: 'Fulfilled' } : r
                )
              : prev.library.reservations,
          }
        : prev.library,
    }));
    logActivity(
      'Library Book Issued',
      `Issued ${scannedCopy.accessionNo} (${scannedBook.title}) to ${selectedMember.name} (${selectedMember.type}). Due ${dueDate}.${matchedNotifiedRes ? ' Reservation fulfilled.' : ''}`
    );
    setSlipRecord(newIssue);
    setAccessionInput('');
    setNotice({
      text: `Issued "${scannedBook.title}" (${scannedCopy.accessionNo}) — Due ${dueDate}.${matchedNotifiedRes ? ' Reservation marked fulfilled.' : ''}`,
      tone: 'success',
    });
  };

  // Return calculation
  const activeIssuesList = useMemo(
    () => lib.issues.filter((i) => i.status === 'Issued' || i.status === 'Overdue'),
    [lib.issues]
  );

  const filteredReturnIssues = activeIssuesList.filter((i) => {
    const q = returnQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      i.accessionNo.toLowerCase().includes(q) ||
      i.bookTitle.toLowerCase().includes(q) ||
      i.memberName.toLowerCase().includes(q)
    );
  });

  const activeReturnIssue = activeIssuesList.find((i) => i.id === selectedIssueId) || null;
  const activeReturnBook = activeReturnIssue ? lib.books.find((b) => b.id === activeReturnIssue.bookId) : null;

  const computedReturnFine = useMemo(() => {
    if (!activeReturnIssue) return { daysLate: 0, fine: 0 };
    const rule = lib.defaults.borrowRules[activeReturnIssue.memberType];
    const rawLate = diffDaysISO(activeReturnIssue.dueDate, today);
    const daysLate = Math.max(0, rawLate - rule.graceDays);
    let fine = Math.min(lib.defaults.maxFinePerBookPKR, daysLate * lib.defaults.finePerDayPKR);
    if (retCondition === 'Damaged' && activeReturnBook) {
      fine += Math.round((activeReturnBook.pricePKR * lib.defaults.damagedBookChargePercent) / 100);
    } else if (retCondition === 'Lost' && activeReturnBook) {
      fine += activeReturnBook.pricePKR + lib.defaults.lostBookProcessingFeePKR;
    }
    return { daysLate, fine };
  }, [activeReturnIssue, activeReturnBook, retCondition, lib.defaults, today]);

  const handleReturn = () => {
    if (!activeReturnIssue) return;
    if (!canIssueReturn) {
      setNotice({
        text: `Permission denied: your role (${session?.subRoleLabel}) cannot return books per Library Settings.`,
        tone: 'danger',
      });
      return;
    }
    if (computedReturnFine.fine > 0 && fineResolution === 'Waived') {
      if (!canWaive) {
        setNotice({ text: 'Permission denied: your role cannot waive fines.', tone: 'danger' });
        return;
      }
      if (!waiveReason.trim()) {
        setNotice({ text: 'Please enter a reason to waive the fine.', tone: 'danger' });
        return;
      }
    }
    const effectiveResolution: LibraryFineResolution =
      computedReturnFine.fine > 0 ? fineResolution : 'None';
    const receiptNo = computedReturnFine.fine > 0 ? `LFR-${Date.now().toString().slice(-5)}` : undefined;
    const updatedIssue: LibraryIssueRecord = {
      ...activeReturnIssue,
      returnDate: today,
      status: retCondition === 'Lost' ? 'Lost' : retCondition === 'Damaged' ? 'Damaged' : 'Returned',
      returnCondition: retCondition,
      daysLate: computedReturnFine.daysLate,
      fineAmountPKR: computedReturnFine.fine,
      fineResolution: effectiveResolution,
      fineWaiveReason: effectiveResolution === 'Waived' ? waiveReason.trim() : undefined,
      fineReceiptNo: receiptNo,
      returnedTo: session?.displayName || 'Librarian',
    };

    const nextCopyStatus =
      retCondition === 'Lost'
        ? 'Lost'
        : retCondition === 'Damaged'
        ? 'Damaged'
        : 'Available';

    // Notify first waiting reservation for this book if returned Available
    const firstWaiting = lib.reservations.find(
      (r) => r.bookId === activeReturnIssue.bookId && r.status === 'Waiting'
    );

    setDb((prev) => ({
      ...prev,
      library: prev.library
        ? {
            ...prev.library,
            copies: prev.library.copies.map((c) =>
              c.id === activeReturnIssue.copyId
                ? {
                    ...c,
                    status: nextCopyStatus === 'Available' && firstWaiting ? 'Reserved' : nextCopyStatus,
                    condition: retCondition,
                  }
                : c
            ),
            issues: prev.library.issues.map((i) => (i.id === updatedIssue.id ? updatedIssue : i)),
            reservations:
              nextCopyStatus === 'Available' && firstWaiting
                ? prev.library.reservations.map((r) =>
                    r.id === firstWaiting.id ? { ...r, status: 'Notified', notifiedAt: today } : r
                  )
                : prev.library.reservations,
          }
        : prev.library,
    }));

    logActivity(
      effectiveResolution === 'Waived' && computedReturnFine.fine > 0
        ? 'Library Fine Waived & Book Returned'
        : 'Library Book Returned',
      `Returned ${activeReturnIssue.accessionNo} from ${activeReturnIssue.memberName}. Condition: ${retCondition}. Fine: ${formatPKR(computedReturnFine.fine)} (${effectiveResolution}).`
    );

    setReceiptRecord(updatedIssue);
    setSelectedIssueId('');
    setRetCondition('Good');
    setFineResolution('Paid Now');
    setWaiveReason('');
    setNotice({
      text: `Returned "${activeReturnIssue.bookTitle}".${
        nextCopyStatus === 'Available' && firstWaiting
          ? ` First reserved member (${firstWaiting.memberName}) notified!`
          : ''
      }`,
      tone: 'success',
    });
  };

  const handleRenew = (issue: LibraryIssueRecord) => {
    if (!canIssueReturn) {
      setNotice({
        text: `Permission denied: your role (${session?.subRoleLabel}) cannot renew books per Library Settings.`,
        tone: 'danger',
      });
      return;
    }
    const rule = lib.defaults.borrowRules[issue.memberType];
    const hasReservation = lib.reservations.some(
      (r) => r.bookId === issue.bookId && (r.status === 'Waiting' || r.status === 'Notified') && r.memberId !== issue.memberId
    );
    if (hasReservation) {
      setNotice({ text: `Cannot renew: "${issue.bookTitle}" is reserved by another member.`, tone: 'danger' });
      return;
    }
    if (issue.renewCount >= rule.maxRenewals) {
      setNotice({ text: `Cannot renew: max renewal limit (${rule.maxRenewals}) reached.`, tone: 'danger' });
      return;
    }
    const nextDue = addDaysISO(issue.dueDate, rule.loanDays);
    setDb((prev) => ({
      ...prev,
      library: prev.library
        ? {
            ...prev.library,
            issues: prev.library.issues.map((i) =>
              i.id === issue.id
                ? { ...i, dueDate: nextDue, renewCount: i.renewCount + 1, status: 'Issued' }
                : i
            ),
            copies: prev.library.copies.map((c) =>
              c.id === issue.copyId ? { ...c, status: 'Issued' } : c
            ),
          }
        : prev.library,
    }));
    logActivity('Library Book Renewed', `Renewed ${issue.accessionNo} for ${issue.memberName}. New due date: ${nextDue}.`);
    setNotice({ text: `Renewed "${issue.bookTitle}" — new due date ${nextDue}.`, tone: 'success' });
  };

  const handleAddReservation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!lib.settings.allowReservations) {
      setNotice({ text: 'Reservations are currently disabled in Library Settings.', tone: 'danger' });
      return;
    }
    const bk = lib.books.find((b) => b.id === resBookId);
    const mem = members.find((m) => m.id === resMemberId);
    if (!bk || !mem) return;
    if (mem.isLeft) {
      setNotice({ text: 'Cannot reserve: this student has Left/Withdrawn status.', tone: 'danger' });
      return;
    }
    const duplicate = lib.reservations.some(
      (r) =>
        r.bookId === bk.id &&
        r.memberId === mem.id &&
        (r.status === 'Waiting' || r.status === 'Notified')
    );
    if (duplicate) {
      setNotice({ text: `${mem.name} already has an active reservation for "${bk.title}".`, tone: 'warning' });
      return;
    }
    setDb((prev) => ({
      ...prev,
      library: prev.library
        ? {
            ...prev.library,
            reservations: [
              {
                id: `res-${Date.now()}`,
                bookId: bk.id,
                bookTitle: bk.title,
                memberType: mem.type,
                memberId: mem.id,
                memberName: mem.name,
                memberClassOrDept: mem.classOrDept,
                reservedAt: today,
                status: 'Waiting',
              },
              ...prev.library.reservations,
            ],
          }
        : prev.library,
    }));
    logActivity('Library Reservation Added', `${mem.name} reserved "${bk.title}"`);
    setResMemberId('');
    setNotice({ text: `${mem.name} added to reservation queue for "${bk.title}".`, tone: 'success' });
  };

  const handleCancelReservation = (resId: string) => {
    const target = lib.reservations.find((r) => r.id === resId);
    if (!target) return;
    setDb((prev) => {
      if (!prev.library) return prev;
      const updatedRes = prev.library.reservations.map((r) =>
        r.id === resId ? { ...r, status: 'Cancelled' as const } : r
      );
      const stillNotified = updatedRes.some(
        (r) => r.bookId === target.bookId && r.status === 'Notified'
      );
      const updatedCopies =
        target.status === 'Notified' && !stillNotified
          ? prev.library.copies.map((c) =>
              c.bookId === target.bookId && c.status === 'Reserved'
                ? { ...c, status: 'Available' as const }
                : c
            )
          : prev.library.copies;
      return {
        ...prev,
        library: {
          ...prev.library,
          reservations: updatedRes,
          copies: updatedCopies,
        },
      };
    });
    logActivity('Library Reservation Cancelled', `Cancelled reservation for ${target.memberName} ("${target.bookTitle}").`);
    setNotice({ text: `Cancelled reservation for ${target.memberName}.`, tone: 'success' });
  };

  const liveOverdueList = useMemo(() => {
    return lib.issues
      .filter((i) => i.status === 'Issued' || i.status === 'Overdue')
      .map((i) => {
        const rule = lib.defaults.borrowRules[i.memberType];
        const rawLate = diffDaysISO(i.dueDate, today);
        const daysLate = Math.max(0, rawLate - (rule?.graceDays ?? 0));
        const liveFine = Math.min(lib.defaults.maxFinePerBookPKR, daysLate * lib.defaults.finePerDayPKR);
        return {
          ...i,
          isOverdue: i.status === 'Overdue' || daysLate > 0,
          daysLate: Math.max(i.daysLate, daysLate),
          fineAmountPKR: Math.max(i.fineAmountPKR, liveFine),
        };
      })
      .filter((i) => i.isOverdue);
  }, [lib.issues, lib.defaults, today]);

  const historyList = lib.issues.filter((i) => {
    if (histMember && !i.memberName.toLowerCase().includes(histMember.toLowerCase())) return false;
    if (histBook && !i.bookTitle.toLowerCase().includes(histBook.toLowerCase()) && !i.accessionNo.toLowerCase().includes(histBook.toLowerCase())) return false;
    if (histDate && i.issueDate !== histDate && i.returnDate !== histDate) return false;
    if (histClass && !i.memberClassOrDept.toLowerCase().includes(histClass.toLowerCase())) return false;
    return true;
  });

  const tabs: { id: IssueTab; label: string; count?: number }[] = [
    { id: 'issue', label: 'Issue Book' },
    { id: 'return', label: 'Return Book', count: activeIssuesList.length },
    { id: 'renew', label: 'Renew' },
    { id: 'reservations', label: 'Reservations', count: lib.reservations.filter((r) => r.status === 'Waiting' || r.status === 'Notified').length },
    { id: 'overdue', label: 'Overdue', count: liveOverdueList.length },
    { id: 'history', label: 'History', count: lib.issues.length },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white border w-fit" style={{ borderColor: 'var(--border-subtle)' }}>
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTab(t.id);
              setNotice(null);
            }}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            style={
              tab === t.id
                ? { backgroundColor: 'var(--btn-primary-bg)', color: '#FFFFFF' }
                : { color: 'var(--text-secondary)' }
            }
          >
            <span>{t.label}</span>
            {typeof t.count === 'number' && (
              <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono-num ${tab === t.id ? 'bg-white/20 text-white' : 'bg-[#F1F5F9] text-[#475569]'}`}>
                {t.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {notice && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-semibold flex items-center gap-2 ${
            notice.tone === 'success'
              ? 'border-[#B8E0CE] bg-[#E8F6EF] text-[#206B47]'
              : notice.tone === 'warning'
              ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]'
              : 'border-[#FECACA] bg-[#FEF2F2] text-[#D4574B]'
          }`}
        >
          {notice.tone === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
          {notice.text}
        </div>
      )}

      {/* TAB 1: ISSUE BOOK */}
      {tab === 'issue' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 surface-card p-5 space-y-4">
            <h3 className="text-sm font-bold">1. Search or Scan Member</h3>
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" />
              <input
                value={memberQuery}
                onChange={(e) => setMemberQuery(e.target.value)}
                placeholder="Search student, teacher, staff by name, roll no., or ID..."
                className="themed-input w-full pl-8 pr-3 py-2 text-xs"
              />
            </div>
            <div className="max-h-56 overflow-y-auto border rounded-xl divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {matchingMembers.length === 0 ? (
                <p className="p-4 text-center text-xs" style={{ color: 'var(--text-secondary)' }}>
                  No members match your search.
                </p>
              ) : (
                matchingMembers.slice(0, 30).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMemberId(m.id)}
                    className={`w-full px-3 py-2.5 text-left flex items-center justify-between gap-3 text-xs transition-colors cursor-pointer ${
                      selectedMemberId === m.id ? 'bg-[#EFF6FF]' : 'hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <PersonAvatar name={m.name} photoUrl={m.photoUrl} size="sm" />
                      <div className="min-w-0">
                        <p className="font-semibold truncate">{m.name}</p>
                        <p className="text-[11px] text-[#64748B]">
                          {m.type} · {m.classOrDept} · {m.rollOrCode}
                        </p>
                      </div>
                    </div>
                    {m.isLeft && <StatusLabel tone="danger" text="Left" />}
                  </button>
                ))
              )}
            </div>

            <div className="pt-2 border-t space-y-3" style={{ borderColor: 'var(--border-subtle)' }}>
              <h3 className="text-sm font-bold">2. Scan or Type Book Accession Number</h3>
              <input
                value={accessionInput}
                onChange={(e) => setAccessionInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && selectedMember && scannedCopy) {
                    e.preventDefault();
                    handleIssue();
                  }
                }}
                placeholder="e.g. LIB-0001 or barcode (try LIB-0004)"
                className="themed-input w-full px-3 py-2.5 text-sm font-mono-num"
              />
              {scannedCopy && scannedBook && (
                <div className="p-3 rounded-xl border bg-[#F8FAFC] flex items-center justify-between gap-3 text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-10 rounded flex items-center justify-center text-white shrink-0" style={{ backgroundColor: scannedBook.coverColor }}>
                      <BookOpen className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-bold">{scannedBook.title}</p>
                      <p className="text-[#64748B] font-mono-num">{scannedCopy.accessionNo} · {scannedBook.authors}</p>
                    </div>
                  </div>
                  <StatusLabel
                    tone={scannedCopy.status === 'Available' ? 'success' : scannedCopy.status === 'Reserved' ? 'info' : 'warning'}
                    text={scannedCopy.status}
                  />
                </div>
              )}
              <button
                type="button"
                disabled={!selectedMember || !scannedCopy || !canIssueReturn}
                onClick={handleIssue}
                className="btn-primary px-5 py-2.5 text-xs font-semibold disabled:opacity-40 cursor-pointer"
              >
                Issue Book &amp; Show Slip
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 surface-card p-5 space-y-4 h-fit">
            <h3 className="text-sm font-bold">Member Snapshot</h3>
            {!selectedMember ? (
              <p className="text-xs text-[#64748B] py-8 text-center">Select a member to inspect loan limit, fines, and fee warnings.</p>
            ) : (
              <div className="space-y-3 text-xs">
                <div className="flex items-center gap-3">
                  <PersonAvatar name={selectedMember.name} photoUrl={selectedMember.photoUrl} size="lg" />
                  <div>
                    <p className="text-sm font-bold">{selectedMember.name}</p>
                    <p className="text-[#64748B]">{selectedMember.type} · {selectedMember.classOrDept} · {selectedMember.rollOrCode}</p>
                  </div>
                </div>
                {selectedMember.isLeft && (
                  <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-2.5 text-[#991B1B] font-semibold">
                    Left student cannot borrow books.
                    {memberActiveIssues.length > 0 && ` Warning: still holds ${memberActiveIssues.length} book(s)!`}
                  </div>
                )}
                {memberPendingFine > 0 && (
                  <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-2.5 text-[#92400E] font-semibold">
                    Pending library fine: {formatPKR(memberPendingFine)}
                  </div>
                )}
                {selectedMember.pendingFeesPKR > 0 && (
                  <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-2.5 text-[#92400E] font-semibold">
                    Pending school fees: {formatPKR(selectedMember.pendingFeesPKR)}
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <div className="p-2.5 rounded-lg bg-[#F1F5F9]">
                    <span className="text-[#64748B] block">Books Issued</span>
                    <strong className="font-mono-num text-base">
                      {memberActiveIssues.length} / {lib.defaults.borrowRules[selectedMember.type].maxBooks}
                    </strong>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#F1F5F9]">
                    <span className="text-[#64748B] block">Loan Period</span>
                    <strong className="font-mono-num text-base">
                      {lib.defaults.borrowRules[selectedMember.type].loanDays} days
                    </strong>
                  </div>
                </div>
                {memberActiveIssues.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                    <p className="font-semibold">Currently Holding:</p>
                    {memberActiveIssues.map((i) => (
                      <div key={i.id} className="flex justify-between gap-2">
                        <span className="truncate">{i.accessionNo} · {i.bookTitle}</span>
                        <span className="font-mono-num shrink-0 text-[#64748B]">Due {i.dueDate}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: RETURN BOOK */}
      {tab === 'return' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 surface-card p-5 space-y-3">
            <h3 className="text-sm font-bold">Scan or Select Issued Book to Return</h3>
            <input
              value={returnQuery}
              onChange={(e) => setReturnQuery(e.target.value)}
              placeholder="Search accession no., title, or member name..."
              className="themed-input w-full px-3 py-2 text-xs"
            />
            <div className="max-h-72 overflow-y-auto border rounded-xl divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {filteredReturnIssues.length === 0 ? (
                <p className="p-6 text-center text-xs" style={{ color: 'var(--text-secondary)' }}>
                  No issued books match your search.
                </p>
              ) : (
                filteredReturnIssues.map((i) => {
                  const rule = lib.defaults.borrowRules[i.memberType];
                  const isLate = i.status === 'Overdue' || diffDaysISO(i.dueDate, today) > (rule?.graceDays ?? 0);
                  return (
                    <button
                      key={i.id}
                      type="button"
                      onClick={() => {
                        setSelectedIssueId(i.id);
                        setRetCondition('Good');
                        setFineResolution('Paid Now');
                        setWaiveReason('');
                      }}
                      className={`w-full px-3 py-2.5 text-left flex items-center justify-between gap-2 text-xs cursor-pointer ${
                        selectedIssueId === i.id ? 'bg-[#EFF6FF]' : 'hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <div>
                        <p className="font-semibold">{i.accessionNo} · {i.bookTitle}</p>
                        <p className="text-[11px] text-[#64748B]">{i.memberName} ({i.memberClassOrDept}) · Due {i.dueDate}</p>
                      </div>
                      <StatusLabel tone={isLate ? 'warning' : 'info'} text={isLate ? 'Overdue' : 'Issued'} />
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="lg:col-span-5 surface-card p-5 space-y-3 h-fit text-xs">
            <h3 className="text-sm font-bold">Return &amp; Fine Settlement</h3>
            {!activeReturnIssue ? (
              <p className="text-[#64748B] py-8 text-center">Select an issued book from the left list.</p>
            ) : (
              <div className="space-y-3">
                <div className="p-3 rounded-lg bg-[#F8FAFC] border" style={{ borderColor: 'var(--border-subtle)' }}>
                  <p className="font-bold text-sm">{activeReturnIssue.bookTitle}</p>
                  <p className="text-[#64748B]">{activeReturnIssue.memberName} · Due {activeReturnIssue.dueDate}</p>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Return Condition</label>
                  <select value={retCondition} onChange={(e) => setRetCondition(e.target.value as LibraryBookCondition)} className="themed-input w-full px-3 py-2">
                    <option value="Good">Good</option>
                    <option value="Damaged">Damaged (+{lib.defaults.damagedBookChargePercent}% charge)</option>
                    <option value="Lost">Lost (Price + {formatPKR(lib.defaults.lostBookProcessingFeePKR)})</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="p-2.5 rounded-lg bg-[#F1F5F9]">
                    <span className="text-[#64748B] block">Days Late</span>
                    <strong className="font-mono-num text-base">{computedReturnFine.daysLate}</strong>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#FFFBEB]">
                    <span className="text-[#92400E] block">Total Fine / Charge</span>
                    <strong className="font-mono-num text-base text-[#92400E]">{formatPKR(computedReturnFine.fine)}</strong>
                  </div>
                </div>
                {computedReturnFine.fine > 0 && (
                  <div className="space-y-2">
                    <label className="block font-semibold">Fine Action</label>
                    <div className="flex flex-wrap gap-2">
                      {(['Paid Now', 'Added to Voucher', ...(canWaive ? ['Waived'] : [])] as LibraryFineResolution[]).map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setFineResolution(opt)}
                          className={`px-3 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                            fineResolution === opt ? 'bg-[#0F1F3D] text-white border-[#0F1F3D]' : 'border-[#CBD5E1]'
                          }`}
                        >
                          {opt === 'Paid Now' ? 'Collect fine now' : opt === 'Added to Voucher' ? 'Add to fee voucher' : 'Waive'}
                        </button>
                      ))}
                    </div>
                    {fineResolution === 'Waived' && (
                      <input
                        value={waiveReason}
                        onChange={(e) => setWaiveReason(e.target.value)}
                        placeholder="Waive reason (required)..."
                        className="themed-input w-full px-3 py-2"
                      />
                    )}
                  </div>
                )}
                <button
                  type="button"
                  disabled={!canIssueReturn}
                  onClick={handleReturn}
                  className="btn-success w-full py-2 font-semibold disabled:opacity-40 cursor-pointer"
                >
                  Confirm Return &amp; Print Receipt
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: RENEW */}
      {tab === 'renew' && (
        <div className="surface-card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="table-header-row text-left text-xs font-semibold">
                <th className="py-2.5 px-3">Accession</th>
                <th className="py-2.5 px-3">Book</th>
                <th className="py-2.5 px-3">Member</th>
                <th className="py-2.5 px-3">Due Date</th>
                <th className="py-2.5 px-3">Renewals</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {activeIssuesList.length === 0 ? (
                <tr className="table-body-row">
                  <td colSpan={6} className="py-8 px-3 text-center text-xs" style={{ color: 'var(--text-secondary)' }}>
                    No active issued books to renew.
                  </td>
                </tr>
              ) : (
                activeIssuesList.map((i) => {
                  const maxRen = lib.defaults.borrowRules[i.memberType].maxRenewals;
                  const reserved = lib.reservations.some(
                    (r) => r.bookId === i.bookId && (r.status === 'Waiting' || r.status === 'Notified') && r.memberId !== i.memberId
                  );
                  return (
                    <tr key={i.id} className="table-body-row text-xs">
                      <td className="py-2.5 px-3 font-mono-num">{i.accessionNo}</td>
                      <td className="py-2.5 px-3 font-semibold">{i.bookTitle}</td>
                      <td className="py-2.5 px-3">{i.memberName} ({i.memberType})</td>
                      <td className="py-2.5 px-3 font-mono-num">{i.dueDate}</td>
                      <td className="py-2.5 px-3 font-mono-num">{i.renewCount} / {maxRen}</td>
                      <td className="py-2.5 px-3 text-right">
                        {reserved ? (
                          <StatusLabel tone="warning" text="Reserved" />
                        ) : (
                          <button
                            type="button"
                            disabled={i.renewCount >= maxRen || !canIssueReturn}
                            onClick={() => handleRenew(i)}
                            className="btn-secondary px-2.5 py-1 text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                          >
                            <RefreshCw className="w-3 h-3" />
                            Renew
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 4: RESERVATIONS */}
      {tab === 'reservations' && (
        <div className="space-y-4">
          {!lib.settings.allowReservations && (
            <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] text-[#92400E] px-4 py-2.5 text-xs font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              New reservations are disabled in Library Settings. Existing queue entries can still be managed or cancelled.
            </div>
          )}
          <form onSubmit={handleAddReservation} className="surface-card p-4 flex flex-wrap items-end gap-3 text-xs">
            <div className="flex-1 min-w-[180px]">
              <label className="block font-semibold mb-1">Book Title</label>
              <select
                value={resBookId}
                onChange={(e) => setResBookId(e.target.value)}
                disabled={!lib.settings.allowReservations}
                className="themed-input w-full px-3 py-2 disabled:opacity-50"
              >
                {lib.books.map((b) => (
                  <option key={b.id} value={b.id}>{b.title}</option>
                ))}
              </select>
            </div>
            <div className="flex-1 min-w-[180px]">
              <label className="block font-semibold mb-1">Member</label>
              <select
                required
                value={resMemberId}
                onChange={(e) => setResMemberId(e.target.value)}
                disabled={!lib.settings.allowReservations}
                className="themed-input w-full px-3 py-2 disabled:opacity-50"
              >
                <option value="">Choose member...</option>
                {members.filter((m) => !m.isLeft).map((m) => (
                  <option key={m.id} value={m.id}>{m.name} ({m.classOrDept})</option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              disabled={!lib.settings.allowReservations}
              className="btn-primary px-4 py-2 font-semibold disabled:opacity-40 cursor-pointer"
            >
              Add to Queue
            </button>
          </form>

          <div className="surface-card overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="table-header-row text-left text-xs font-semibold">
                  <th className="py-2.5 px-3">Book</th>
                  <th className="py-2.5 px-3">Member</th>
                  <th className="py-2.5 px-3">Class / Dept</th>
                  <th className="py-2.5 px-3">Reserved On</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {lib.reservations.length === 0 ? (
                  <tr className="table-body-row">
                    <td colSpan={6} className="py-8 px-3 text-center text-xs" style={{ color: 'var(--text-secondary)' }}>
                      No reservations in the queue.
                    </td>
                  </tr>
                ) : (
                  lib.reservations.map((r) => (
                    <tr key={r.id} className="table-body-row text-xs">
                      <td className="py-2.5 px-3 font-semibold">{r.bookTitle}</td>
                      <td className="py-2.5 px-3">{r.memberName}</td>
                      <td className="py-2.5 px-3">{r.memberClassOrDept}</td>
                      <td className="py-2.5 px-3 font-mono-num">{r.reservedAt}</td>
                      <td className="py-2.5 px-3">
                        <StatusLabel
                          tone={
                            r.status === 'Notified'
                              ? 'success'
                              : r.status === 'Waiting'
                              ? 'warning'
                              : r.status === 'Fulfilled'
                              ? 'info'
                              : 'neutral'
                          }
                          text={r.status}
                        />
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {(r.status === 'Waiting' || r.status === 'Notified') ? (
                          <button
                            type="button"
                            onClick={() => handleCancelReservation(r.id)}
                            className="btn-secondary px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                          >
                            Cancel
                          </button>
                        ) : (
                          <span className="text-[#94A3B8]">—</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: OVERDUE */}
      {tab === 'overdue' && (
        <div className="surface-card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="table-header-row text-left text-xs font-semibold">
                <th className="py-2.5 px-3">Member</th>
                <th className="py-2.5 px-3">Class / Dept</th>
                <th className="py-2.5 px-3">Book</th>
                <th className="py-2.5 px-3">Due Date</th>
                <th className="py-2.5 px-3 text-right">Days Late</th>
                <th className="py-2.5 px-3 text-right">Fine</th>
                <th className="py-2.5 px-3">Guardian Contact</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {liveOverdueList.length === 0 ? (
                <tr className="table-body-row">
                  <td colSpan={8} className="py-8 px-3 text-center text-xs" style={{ color: 'var(--text-secondary)' }}>
                    No overdue books at the moment.
                  </td>
                </tr>
              ) : (
                liveOverdueList.map((i) => (
                  <tr key={i.id} className="table-body-row text-xs">
                    <td className="py-2.5 px-3 font-semibold">{i.memberName}</td>
                    <td className="py-2.5 px-3">{i.memberClassOrDept}</td>
                    <td className="py-2.5 px-3">{i.bookTitle} ({i.accessionNo})</td>
                    <td className="py-2.5 px-3 font-mono-num">{i.dueDate}</td>
                    <td className="py-2.5 px-3 text-right font-mono-num text-[#D4574B] font-semibold">{i.daysLate}</td>
                    <td className="py-2.5 px-3 text-right font-mono-num font-semibold">{formatPKR(i.fineAmountPKR)}</td>
                    <td className="py-2.5 px-3 font-mono-num">{i.guardianContact || '—'}</td>
                    <td className="py-2.5 px-3">
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            logActivity('Library Overdue Reminder (Demo)', `Sent demo reminder for ${i.memberName} (${i.bookTitle}, ${formatPKR(i.fineAmountPKR)})`);
                            setNotice({ text: `Reminder sent (demo) to guardian of ${i.memberName}.`, tone: 'success' });
                          }}
                          className="btn-secondary px-2 py-1 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Bell className="w-3 h-3" />
                          Send reminder (demo)
                        </button>
                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="btn-secondary px-2 py-1 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Printer className="w-3 h-3" />
                          Print notice
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 6: HISTORY */}
      {tab === 'history' && (
        <div className="space-y-3">
          <div className="surface-card p-3 grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
            <input value={histMember} onChange={(e) => setHistMember(e.target.value)} placeholder="Filter member..." className="themed-input px-3 py-1.5" />
            <input value={histBook} onChange={(e) => setHistBook(e.target.value)} placeholder="Filter book / accession..." className="themed-input px-3 py-1.5" />
            <input value={histClass} onChange={(e) => setHistClass(e.target.value)} placeholder="Filter class / dept..." className="themed-input px-3 py-1.5" />
            <input type="date" value={histDate} onChange={(e) => setHistDate(e.target.value)} className="themed-input px-3 py-1.5 font-mono-num" />
          </div>
          <div className="surface-card overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="table-header-row text-left text-xs font-semibold">
                  <th className="py-2.5 px-3">Accession</th>
                  <th className="py-2.5 px-3">Book</th>
                  <th className="py-2.5 px-3">Member</th>
                  <th className="py-2.5 px-3">Class</th>
                  <th className="py-2.5 px-3">Issued</th>
                  <th className="py-2.5 px-3">Due / Returned</th>
                  <th className="py-2.5 px-3 text-right">Fine</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {historyList.length === 0 ? (
                  <tr className="table-body-row">
                    <td colSpan={8} className="py-8 px-3 text-center text-xs" style={{ color: 'var(--text-secondary)' }}>
                      No history records match your filters.
                    </td>
                  </tr>
                ) : (
                  historyList.slice(0, 60).map((i) => (
                    <tr key={i.id} className="table-body-row text-xs">
                      <td className="py-2 px-3 font-mono-num">{i.accessionNo}</td>
                      <td className="py-2 px-3 font-semibold">{i.bookTitle}</td>
                      <td className="py-2 px-3">{i.memberName}</td>
                      <td className="py-2 px-3">{i.memberClassOrDept}</td>
                      <td className="py-2 px-3 font-mono-num">{i.issueDate}</td>
                      <td className="py-2 px-3 font-mono-num">{i.returnDate ? `Ret ${i.returnDate}` : `Due ${i.dueDate}`}</td>
                      <td className="py-2 px-3 text-right font-mono-num">{formatPKR(i.fineAmountPKR)}</td>
                      <td className="py-2 px-3">
                        <StatusLabel tone={i.status === 'Returned' ? 'success' : i.status === 'Overdue' ? 'warning' : i.status === 'Lost' || i.status === 'Damaged' ? 'danger' : 'info'} text={i.status} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Printable Issue Slip Modal */}
      <Modal open={Boolean(slipRecord)} onClose={() => setSlipRecord(null)} title="Book Issue Slip" maxWidth="max-w-md">
        {slipRecord && (
          <div className="space-y-3 text-xs">
            <div className="border-b pb-2 flex items-center gap-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
              {lib.settings.showSchoolLogoOnPrint && (
                <img src={db.settings.logoUrl} alt="" className="w-8 h-8 object-contain" referrerPolicy="no-referrer" />
              )}
              <div>
                <p className="font-bold text-sm">{db.settings.schoolName}</p>
                <p className="text-[#64748B]">Library Book Issue Slip</p>
              </div>
            </div>
            <div className="space-y-1">
              <p><strong>Member:</strong> {slipRecord.memberName} ({slipRecord.memberClassOrDept})</p>
              <p><strong>Book:</strong> {slipRecord.bookTitle}</p>
              <p><strong>Accession #:</strong> <span className="font-mono-num">{slipRecord.accessionNo}</span></p>
              <p><strong>Issued On:</strong> <span className="font-mono-num">{slipRecord.issueDate}</span></p>
              <p><strong>Return Due:</strong> <span className="font-mono-num font-bold">{slipRecord.dueDate}</span></p>
            </div>
            <div className="flex justify-end gap-2 no-print">
              <button type="button" onClick={() => window.print()} className="btn-primary px-3 py-1.5 inline-flex items-center gap-1 cursor-pointer">
                <Printer className="w-3.5 h-3.5" /> Print Slip
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Printable Return Receipt Modal */}
      <Modal open={Boolean(receiptRecord)} onClose={() => setReceiptRecord(null)} title="Return & Fine Receipt" maxWidth="max-w-md">
        {receiptRecord && (
          <div className="space-y-3 text-xs">
            <div className="border-b pb-2 flex items-center gap-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
              {lib.settings.showSchoolLogoOnPrint && (
                <img src={db.settings.logoUrl} alt="" className="w-8 h-8 object-contain" referrerPolicy="no-referrer" />
              )}
              <div>
                <p className="font-bold text-sm">{db.settings.schoolName}</p>
                <p className="text-[#64748B]">{lib.settings.fineReceiptHeaderNote}</p>
              </div>
            </div>
            <div className="space-y-1">
              {receiptRecord.fineReceiptNo && (
                <p><strong>Receipt #:</strong> <span className="font-mono-num">{receiptRecord.fineReceiptNo}</span></p>
              )}
              <p><strong>Member:</strong> {receiptRecord.memberName}</p>
              <p><strong>Book:</strong> {receiptRecord.bookTitle} ({receiptRecord.accessionNo})</p>
              <p><strong>Return Date:</strong> <span className="font-mono-num">{receiptRecord.returnDate}</span></p>
              <p><strong>Condition:</strong> {receiptRecord.returnCondition}</p>
              <p><strong>Fine / Charge:</strong> <span className="font-mono-num font-bold">{formatPKR(receiptRecord.fineAmountPKR)}</span> ({receiptRecord.fineResolution})</p>
              {receiptRecord.fineWaiveReason && <p><strong>Waive Reason:</strong> {receiptRecord.fineWaiveReason}</p>}
            </div>
            {lib.settings.fineReceiptFooterNote && (
              <p className="text-[11px] text-[#64748B] pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                {lib.settings.fineReceiptFooterNote}
              </p>
            )}
            <div className="flex justify-end gap-2 no-print">
              <button type="button" onClick={() => window.print()} className="btn-primary px-3 py-1.5 inline-flex items-center gap-1 cursor-pointer">
                <Printer className="w-3.5 h-3.5" /> Print Receipt
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
