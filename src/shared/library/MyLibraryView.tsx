import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Clock, Search, Wallet } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { ensureLibrarySeed } from '../../data/libraryData';
import { formatPKR, todayISO } from '../../utils/formatters';

function diffDaysUTC(fromISO: string, toISO: string): number {
  const parse = (iso: string) => {
    const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
    return Date.UTC(y || 2026, (m || 1) - 1, d || 1);
  };
  return Math.floor((parse(toISO) - parse(fromISO)) / (24 * 60 * 60 * 1000));
}

export const MyLibraryView: React.FC<{
  memberType: 'Student' | 'Teacher';
  memberId: string;
  memberName: string;
  isUrdu?: boolean;
  darkMode?: boolean;
}> = ({ memberType, memberId, isUrdu = false, darkMode = false }) => {
  const { db, setDb } = useSchool();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [languageFilter, setLanguageFilter] = useState('All');
  const [visibleLimit, setVisibleLimit] = useState(30);
  const today = todayISO();

  useEffect(() => {
    if (!db.library || db.library.books.length === 0) {
      setDb((prev) => ensureLibrarySeed(prev));
    }
  }, [db.library, setDb]);

  const lib = db.library;

  const myIssues = useMemo(() => {
    if (!lib) return [];
    const rule = lib.defaults.borrowRules[memberType];
    return lib.issues
      .filter((i) => i.memberId === memberId && i.memberType === memberType)
      .map((i) => {
        if (i.status === 'Issued' || i.status === 'Overdue') {
          const late = Math.max(0, diffDaysUTC(i.dueDate, today) - rule.graceDays);
          if (late > 0) {
            const liveFine = Math.min(lib.defaults.maxFinePerBookPKR, late * lib.defaults.finePerDayPKR);
            return { ...i, status: 'Overdue' as const, daysLate: late, fineAmountPKR: Math.max(i.fineAmountPKR, liveFine) };
          }
        }
        return i;
      });
  }, [lib, memberId, memberType, today]);

  const activeIssues = useMemo(
    () => myIssues.filter((i) => i.status === 'Issued' || i.status === 'Overdue'),
    [myIssues]
  );

  const totalFine = useMemo(
    () =>
      myIssues
        .filter((i) => i.fineResolution === 'None' || i.fineResolution === 'Added to Voucher')
        .reduce((sum, i) => sum + i.fineAmountPKR, 0),
    [myIssues]
  );

  const overdueCount = useMemo(
    () => activeIssues.filter((i) => i.status === 'Overdue').length,
    [activeIssues]
  );

  const categories = useMemo(() => {
    if (!lib) return [];
    return [...lib.categories].filter((c) => c.status === 'Active').sort((a, b) => a.order - b.order);
  }, [lib]);

  const catMap = useMemo(() => {
    const map = new Map<string, string>();
    categories.forEach((c) => map.set(c.id, c.name));
    return map;
  }, [categories]);

  const copyCounts = useMemo(() => {
    const map = new Map<string, { total: number; available: number }>();
    if (!lib) return map;
    lib.copies.forEach((cp) => {
      const cur = map.get(cp.bookId) || { total: 0, available: 0 };
      cur.total++;
      if (cp.status === 'Available') cur.available++;
      map.set(cp.bookId, cur);
    });
    return map;
  }, [lib]);

  const catalogBooks = useMemo(() => {
    if (!lib) return [];
    const q = search.trim().toLowerCase();
    return lib.books.filter((b) => {
      if (categoryFilter !== 'All' && b.categoryId !== categoryFilter) return false;
      if (languageFilter !== 'All' && b.language !== languageFilter) return false;
      if (q) {
        const catName = catMap.get(b.categoryId) || '';
        const hay = `${b.title} ${b.authors} ${b.isbn} ${catName} ${b.shelfLocation}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [lib, search, categoryFilter, languageFilter, catMap]);

  if (!lib) {
    return (
      <div className="p-8 text-center text-sm text-[#64748B]">
        Loading library catalog...
      </div>
    );
  }

  const cardClass = darkMode
    ? 'rounded-[14px] border border-[#243B5E] bg-[#132645] text-white'
    : 'rounded-[14px] border border-[#E3E8EE] bg-white text-[#0F1F3D] shadow-[0_2px_10px_rgba(15,31,61,0.04)]';

  const mutedText = darkMode ? 'text-[#A6B8D6]' : 'text-[#526970]';
  const borrowRule = lib.defaults.borrowRules[memberType];

  return (
    <div className="space-y-4">
      {/* Summary Number Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className={`${cardClass} p-4 flex items-center justify-between`}>
          <div>
            <p className={`text-xs font-medium ${mutedText}`}>
              {isUrdu ? 'جاری شدہ کتابیں' : 'Books Issued'}
            </p>
            <p className="text-2xl font-bold tabular-nums mt-1">
              {activeIssues.length} <span className={`text-xs font-normal ${mutedText}`}>/ {borrowRule.maxBooks}</span>
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#EAF2FD] text-[#1D4ED8] flex items-center justify-center">
            <BookOpen className="w-5 h-5" />
          </div>
        </div>

        <div className={`${cardClass} p-4 flex items-center justify-between`}>
          <div>
            <p className={`text-xs font-medium ${mutedText}`}>
              {isUrdu ? 'تاخیر شدہ کتابیں' : 'Overdue'}
            </p>
            <p className="text-2xl font-bold tabular-nums mt-1 text-[#A8382E]">{overdueCount}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#FDECEA] text-[#A8382E] flex items-center justify-center">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className={`${cardClass} p-4 flex items-center justify-between`}>
          <div>
            <p className={`text-xs font-medium ${mutedText}`}>
              {isUrdu ? 'واجب الادا جرمانہ' : 'Pending Fines'}
            </p>
            <p className="text-2xl font-bold tabular-nums mt-1">{formatPKR(totalFine)}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#FDF3E3] text-[#9A6216] flex items-center justify-center">
            <Wallet className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Own Issued Books */}
      <div className={`${cardClass} p-4 space-y-3`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className={`text-sm font-bold ${isUrdu ? 'font-urdu text-base' : ''}`}>
            {isUrdu ? 'میری جاری شدہ کتابیں' : 'My Issued Books'}
          </h3>
          <span className={`text-[11px] ${mutedText}`}>
            Borrow limit: {borrowRule.maxBooks} books · {borrowRule.loanDays} days
          </span>
        </div>

        <div className="overflow-x-auto border rounded-xl" style={{ borderColor: darkMode ? '#243B5E' : '#E3E8EE' }}>
          <table className="w-full text-xs text-left">
            <thead className={darkMode ? 'bg-[#0F203B] text-[#A6B8D6]' : 'bg-[#F8FAFC] text-[#475569]'}>
              <tr>
                <th className="p-2.5 font-semibold">Book Title</th>
                <th className="p-2.5 font-semibold">Accession No</th>
                <th className="p-2.5 font-semibold">Issue Date</th>
                <th className="p-2.5 font-semibold">Due Date</th>
                <th className="p-2.5 font-semibold">Status</th>
                <th className="p-2.5 font-semibold">Fine (PKR)</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: darkMode ? '#243B5E' : '#EEF2F6' }}>
              {myIssues.map((rec) => (
                <tr key={rec.id}>
                  <td className="p-2.5 font-semibold">{rec.bookTitle}</td>
                  <td className="p-2.5 font-mono text-[11px]">{rec.accessionNo}</td>
                  <td className="p-2.5 tabular-nums">{rec.issueDate}</td>
                  <td className="p-2.5 tabular-nums">{rec.dueDate}</td>
                  <td className="p-2.5">
                    <span
                      className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${
                        rec.status === 'Overdue'
                          ? 'bg-[#FDECEA] text-[#A8382E] border-[#F2C0BB]'
                          : rec.status === 'Returned'
                          ? 'bg-[#E8F6EF] text-[#1E754E] border-[#BBE5CF]'
                          : rec.status === 'Lost' || rec.status === 'Damaged'
                          ? 'bg-[#FDF3E3] text-[#9A6216] border-[#F0D3A1]'
                          : 'bg-[#EAF2FD] text-[#2E5FA8] border-[#B9D2F6]'
                      }`}
                    >
                      {rec.status}
                    </span>
                  </td>
                  <td className="p-2.5 tabular-nums font-semibold">
                    {rec.fineAmountPKR > 0 ? formatPKR(rec.fineAmountPKR) : '—'}
                  </td>
                </tr>
              ))}
              {myIssues.length === 0 && (
                <tr>
                  <td colSpan={6} className={`p-6 text-center ${mutedText}`}>
                    No books are currently issued to your account.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Read-only Catalog Search */}
      <div className={`${cardClass} p-4 space-y-3`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className={`text-sm font-bold ${isUrdu ? 'font-urdu text-base' : ''}`}>
              {isUrdu ? 'لائبریری کیٹلاگ تلاش کریں' : 'Search Library Catalog'}
            </h3>
            <p className={`text-[11px] ${mutedText}`}>
              Read-only catalog. Visit the school library counter to issue or reserve a book.
            </p>
          </div>
          <span className={`text-xs font-semibold tabular-nums ${mutedText}`}>
            {catalogBooks.length} book(s)
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setVisibleLimit(30);
              }}
              placeholder="Search title, author, ISBN, shelf..."
              className={`w-full pl-8 pr-3 py-1.5 rounded-lg border ${
                darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#CBD5E1] text-[#0F1F3D]'
              }`}
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setVisibleLimit(30);
            }}
            className={`rounded-lg border px-2.5 py-1.5 ${
              darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#CBD5E1] text-[#0F1F3D]'
            }`}
          >
            <option value="All">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>

          <select
            value={languageFilter}
            onChange={(e) => {
              setLanguageFilter(e.target.value);
              setVisibleLimit(30);
            }}
            className={`rounded-lg border px-2.5 py-1.5 ${
              darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-white border-[#CBD5E1] text-[#0F1F3D]'
            }`}
          >
            <option value="All">All Languages</option>
            <option value="English">English</option>
            <option value="Urdu">Urdu</option>
            <option value="Bilingual">Bilingual</option>
          </select>
        </div>

        <div className="overflow-x-auto border rounded-xl max-h-[380px] overflow-y-auto" style={{ borderColor: darkMode ? '#243B5E' : '#E3E8EE' }}>
          <table className="w-full text-xs text-left">
            <thead className={darkMode ? 'bg-[#0F203B] text-[#A6B8D6] sticky top-0' : 'bg-[#F8FAFC] text-[#475569] sticky top-0'}>
              <tr>
                <th className="p-2.5 font-semibold">Title &amp; Author</th>
                <th className="p-2.5 font-semibold">Category</th>
                <th className="p-2.5 font-semibold">Language</th>
                <th className="p-2.5 font-semibold">Shelf</th>
                <th className="p-2.5 font-semibold">Availability</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: darkMode ? '#243B5E' : '#EEF2F6' }}>
              {catalogBooks.slice(0, visibleLimit).map((b) => {
                const counts = copyCounts.get(b.id) || { total: 0, available: 0 };
                return (
                  <tr key={b.id}>
                    <td className="p-2.5">
                      <p className="font-semibold">
                        {b.title}
                        {b.isReference && (
                          <span className="ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[#EEF0FB] text-[#4A55B5]">
                            Ref
                          </span>
                        )}
                      </p>
                      <p className={`text-[11px] ${mutedText}`}>{b.authors}</p>
                    </td>
                    <td className="p-2.5">{catMap.get(b.categoryId) || 'General'}</td>
                    <td className="p-2.5">{b.language}</td>
                    <td className="p-2.5 font-mono text-[11px]">{b.shelfLocation}</td>
                    <td className="p-2.5">
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[10px] font-bold tabular-nums ${
                          counts.available > 0
                            ? 'bg-[#E8F6EF] text-[#1E754E] border-[#BBE5CF]'
                            : 'bg-[#FDECEA] text-[#A8382E] border-[#F2C0BB]'
                        }`}
                      >
                        {counts.available} / {counts.total} available
                      </span>
                    </td>
                  </tr>
                );
              })}
              {catalogBooks.length === 0 && (
                <tr>
                  <td colSpan={5} className={`p-6 text-center ${mutedText}`}>
                    No books match your search.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {catalogBooks.length > visibleLimit && (
          <div className="flex justify-center pt-1">
            <button
              type="button"
              onClick={() => setVisibleLimit((v) => v + 40)}
              className={`px-4 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                darkMode
                  ? 'border-[#243B5E] bg-[#0F203B] text-white hover:bg-[#1D325B]'
                  : 'border-[#CBD5E1] bg-white text-[#0F1F3D] hover:bg-[#F8FAFC]'
              }`}
            >
              Show more ({catalogBooks.length - visibleLimit} remaining)
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
