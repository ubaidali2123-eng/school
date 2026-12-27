import React, { useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Download,
  Edit3,
  Eye,
  Plus,
  Printer,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { useSchool } from '../../../context/SchoolContext';
import {
  LibraryBook,
  LibraryBookCondition,
  LibraryBookCopy,
  LibraryCopyStatus,
  LibraryLanguage,
} from '../../../types/library';
import { diffDaysISO, formatAccessionNo } from '../../../data/libraryData';
import { formatPKR, todayISO, exportToCSV } from '../../../utils/formatters';
import { Modal, StatusLabel } from '../../../components/CommonUI';
import { BarcodeSvg } from './LibraryModule';

const COVER_COLORS = ['#0F1F3D', '#1D4ED8', '#139A8A', '#4A55B5', '#2E7D60', '#355070', '#0E7490', '#7C5229'];

function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export const LibraryBooksPage: React.FC = () => {
  const { db, setDb, logActivity } = useSchool();
  const lib = db.library!;
  const today = todayISO();

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('All');
  const [langFilter, setLangFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [page, setPage] = useState(1);
  const pageSize = 18;

  // Add/Edit Book modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<LibraryBook | null>(null);
  const [bTitle, setBTitle] = useState('');
  const [bAuthors, setBAuthors] = useState('');
  const [bPublisher, setBPublisher] = useState('');
  const [bEdition, setBEdition] = useState('1st Edition');
  const [bYear, setBYear] = useState(new Date().getFullYear());
  const [bIsbn, setBIsbn] = useState('');
  const [bLang, setBLang] = useState<LibraryLanguage>(lib.defaults.defaultLanguage);
  const [bCatId, setBCatId] = useState(lib.categories[0]?.id || '');
  const [bSubCatId, setBSubCatId] = useState('');
  const [bCopies, setBCopies] = useState(2);
  const [bPrice, setBPrice] = useState(800);
  const [bPurchaseDate, setBPurchaseDate] = useState(today);
  const [bVendor, setBVendor] = useState('');
  const [bShelf, setBShelf] = useState('A-1-S1');
  const [bPages, setBPages] = useState(200);
  const [bDesc, setBDesc] = useState('');
  const [bCoverUrl, setBCoverUrl] = useState('');
  const [bCondition, setBCondition] = useState<LibraryBookCondition>('New');
  const [bIsRef, setBIsRef] = useState(false);

  // Detail modal
  const [detailBook, setDetailBook] = useState<LibraryBook | null>(null);
  const [copyStatusEdit, setCopyStatusEdit] = useState<{ copy: LibraryBookCopy; nextStatus: LibraryCopyStatus; reason: string } | null>(null);

  // Selected copies for barcode labels
  const [selectedCopyIds, setSelectedCopyIds] = useState<string[]>([]);
  const [labelPreviewOpen, setLabelPreviewOpen] = useState(false);

  // Bulk import preview
  const fileRef = useRef<HTMLInputElement>(null);
  const [importPreview, setImportPreview] = useState<
    { row: number; title: string; author: string; category: string; copies: number; price: number; valid: boolean; error?: string }[] | null
  >(null);

  const stats = useMemo(() => {
    const totalTitles = lib.books.length;
    const totalCopies = lib.copies.length;
    const available = lib.copies.filter((c) => c.status === 'Available').length;
    const issued = lib.copies.filter((c) => c.status === 'Issued' || c.status === 'Overdue').length;
    const overdue = lib.issues.filter((i) => {
      if (i.status === 'Overdue') return true;
      if (i.status === 'Issued') {
        const rule = lib.defaults.borrowRules[i.memberType];
        return diffDaysISO(i.dueDate, today) > (rule?.graceDays ?? 0);
      }
      return false;
    }).length;
    const lostDamaged = lib.copies.filter((c) => c.status === 'Lost' || c.status === 'Damaged').length;
    return { totalTitles, totalCopies, available, issued, overdue, lostDamaged };
  }, [lib, today]);

  const copiesByBook = useMemo(() => {
    const map = new Map<string, LibraryBookCopy[]>();
    lib.copies.forEach((c) => {
      const list = map.get(c.bookId) || [];
      list.push(c);
      map.set(c.bookId, list);
    });
    return map;
  }, [lib.copies]);

  const filteredBooks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return lib.books.filter((b) => {
      const bookCopies = copiesByBook.get(b.id) || [];
      if (catFilter !== 'All' && b.categoryId !== catFilter) return false;
      if (langFilter !== 'All' && b.language !== langFilter) return false;
      if (statusFilter !== 'All') {
        if (statusFilter === 'Available' && !bookCopies.some((c) => c.status === 'Available')) return false;
        if (statusFilter === 'Issued' && !bookCopies.some((c) => c.status === 'Issued' || c.status === 'Overdue')) return false;
        if (statusFilter === 'Overdue' && !bookCopies.some((c) => c.status === 'Overdue')) return false;
        if (statusFilter === 'Lost/Damaged' && !bookCopies.some((c) => c.status === 'Lost' || c.status === 'Damaged')) return false;
      }
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.authors.toLowerCase().includes(q) ||
        b.isbn.toLowerCase().includes(q) ||
        bookCopies.some((c) => c.accessionNo.toLowerCase().includes(q))
      );
    });
  }, [lib.books, copiesByBook, search, catFilter, langFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredBooks.length / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const pagedBooks = filteredBooks.slice((safePage - 1) * pageSize, safePage * pageSize);

  const openAddBook = () => {
    setEditingBook(null);
    setBTitle('');
    setBAuthors('');
    setBPublisher('');
    setBEdition('1st Edition');
    setBYear(new Date().getFullYear());
    setBIsbn('');
    setBLang(lib.defaults.defaultLanguage);
    setBCatId(lib.categories[0]?.id || '');
    setBSubCatId('');
    setBCopies(2);
    setBPrice(800);
    setBPurchaseDate(today);
    setBVendor('');
    setBShelf(lib.categories[0]?.shelfRack ? `${lib.categories[0].shelfRack}-S1` : 'A-1-S1');
    setBPages(200);
    setBDesc('');
    setBCoverUrl('');
    setBCondition('New');
    setBIsRef(false);
    setFormOpen(true);
  };

  const openEditBook = (b: LibraryBook) => {
    setEditingBook(b);
    setBTitle(b.title);
    setBAuthors(b.authors);
    setBPublisher(b.publisher);
    setBEdition(b.edition);
    setBYear(b.year);
    setBIsbn(b.isbn);
    setBLang(b.language);
    setBCatId(b.categoryId);
    setBSubCatId(b.subCategoryId || '');
    setBCopies((copiesByBook.get(b.id) || []).length);
    setBPrice(b.pricePKR);
    setBPurchaseDate(b.purchaseDate);
    setBVendor(b.vendor);
    setBShelf(b.shelfLocation);
    setBPages(b.pages);
    setBDesc(b.description);
    setBCoverUrl(b.coverUrl || '');
    setBCondition(b.condition);
    setBIsRef(Boolean(b.isReference));
    setFormOpen(true);
  };

  const handleCoverUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setBCoverUrl(String(reader.result));
    reader.readAsDataURL(file);
  };

  const handleSaveBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bTitle.trim() || !bAuthors.trim()) return;
    const resolvedCatId = bCatId || lib.categories[0]?.id || '';
    const resolvedSubCatId = bSubCatId && bSubCatId !== resolvedCatId ? bSubCatId : undefined;
    setDb((prev) => {
      if (!prev.library) return prev;
      if (editingBook) {
        return {
          ...prev,
          library: {
            ...prev.library,
            books: prev.library.books.map((bk) =>
              bk.id === editingBook.id
                ? {
                    ...bk,
                    title: bTitle.trim(),
                    authors: bAuthors.trim(),
                    publisher: bPublisher.trim(),
                    edition: bEdition.trim(),
                    year: Number(bYear) || new Date().getFullYear(),
                    isbn: bIsbn.trim(),
                    language: bLang,
                    categoryId: resolvedCatId,
                    subCategoryId: resolvedSubCatId,
                    pricePKR: Math.max(0, Number(bPrice) || 0),
                    purchaseDate: bPurchaseDate,
                    vendor: bVendor.trim(),
                    shelfLocation: bShelf.trim(),
                    pages: Math.max(0, Number(bPages) || 0),
                    description: bDesc.trim(),
                    coverUrl: bCoverUrl || undefined,
                    condition: bCondition,
                    isReference: bIsRef,
                  }
                : bk
            ),
          },
        };
      }

      const bookId = `book-${Date.now()}`;
      const newBook: LibraryBook = {
        id: bookId,
        title: bTitle.trim(),
        authors: bAuthors.trim(),
        publisher: bPublisher.trim(),
        edition: bEdition.trim(),
        year: Number(bYear) || new Date().getFullYear(),
        isbn: bIsbn.trim(),
        language: bLang,
        categoryId: resolvedCatId,
        subCategoryId: resolvedSubCatId,
        pricePKR: Math.max(0, Number(bPrice) || 0),
        purchaseDate: bPurchaseDate,
        vendor: bVendor.trim(),
        shelfLocation: bShelf.trim(),
        pages: Math.max(0, Number(bPages) || 0),
        description: bDesc.trim(),
        coverUrl: bCoverUrl || undefined,
        coverColor: COVER_COLORS[prev.library.books.length % COVER_COLORS.length],
        condition: bCondition,
        isReference: bIsRef,
        createdAt: today,
      };
      let seq = prev.library.nextAccessionSeq;
      const newCopies: LibraryBookCopy[] = [];
      const count = Math.max(1, Math.min(50, Number(bCopies) || 1));
      for (let i = 0; i < count; i++) {
        newCopies.push({
          id: `copy-${Date.now()}-${i}`,
          bookId,
          accessionNo: formatAccessionNo(seq, prev.library.defaults.accessionNumberFormat),
          barcode: `890${String(seq).padStart(9, '0')}`,
          status: 'Available',
          condition: bCondition,
          shelfLocation: bShelf.trim(),
          purchaseDate: bPurchaseDate,
        });
        seq++;
      }
      return {
        ...prev,
        library: {
          ...prev.library,
          books: [newBook, ...prev.library.books],
          copies: [...newCopies, ...prev.library.copies],
          nextAccessionSeq: seq,
        },
      };
    });
    logActivity(
      editingBook ? 'Library Book Updated' : 'Library Book Added',
      `${editingBook ? 'Updated' : `Added (${Math.max(1, Number(bCopies) || 1)} copies)`} "${bTitle.trim()}"`
    );
    setFormOpen(false);
  };

  const handleDeleteBook = (book: LibraryBook) => {
    const everIssued = lib.issues.some((i) => i.bookId === book.id);
    if (everIssued) return;
    const removedCopyIds = new Set(
      lib.copies.filter((c) => c.bookId === book.id).map((c) => c.id)
    );
    setSelectedCopyIds((prev) => prev.filter((id) => !removedCopyIds.has(id)));
    setDb((prev) => ({
      ...prev,
      library: prev.library
        ? {
            ...prev.library,
            books: prev.library.books.filter((b) => b.id !== book.id),
            copies: prev.library.copies.filter((c) => c.bookId !== book.id),
          }
        : prev.library,
    }));
    logActivity('Library Book Deleted', `Deleted unissued book "${book.title}"`);
  };

  const handleCopyStatusSave = () => {
    if (!copyStatusEdit || !copyStatusEdit.reason.trim()) return;
    const { copy, nextStatus, reason } = copyStatusEdit;
    const cleanReason = reason.trim();
    const wasActive = copy.status === 'Issued' || copy.status === 'Overdue';
    setDb((prev) => {
      if (!prev.library) return prev;
      const updatedCopies = prev.library.copies.map((c) =>
        c.id === copy.id
          ? {
              ...c,
              status: nextStatus,
              condition:
                nextStatus === 'Lost'
                  ? ('Lost' as const)
                  : nextStatus === 'Damaged'
                  ? ('Damaged' as const)
                  : nextStatus === 'Available' && (c.condition === 'Lost' || c.condition === 'Damaged')
                  ? ('Good' as const)
                  : c.condition,
              statusReason: cleanReason,
            }
          : c
      );
      const updatedIssues = wasActive
        ? prev.library.issues.map((i) =>
            i.copyId === copy.id && (i.status === 'Issued' || i.status === 'Overdue')
              ? {
                  ...i,
                  returnDate: today,
                  status:
                    nextStatus === 'Lost'
                      ? ('Lost' as const)
                      : nextStatus === 'Damaged'
                      ? ('Damaged' as const)
                      : ('Returned' as const),
                  returnCondition:
                    nextStatus === 'Lost'
                      ? ('Lost' as const)
                      : nextStatus === 'Damaged'
                      ? ('Damaged' as const)
                      : ('Good' as const),
                  notes: `Updated via Book Details (${nextStatus}): ${cleanReason}`,
                }
              : i
          )
        : prev.library.issues;
      return {
        ...prev,
        library: {
          ...prev.library,
          copies: updatedCopies,
          issues: updatedIssues,
        },
      };
    });
    logActivity(
      'Library Copy Status Updated',
      `${copy.accessionNo} marked ${nextStatus}. Reason: ${cleanReason}${wasActive ? ' (active issue closed)' : ''}`
    );
    setCopyStatusEdit(null);
  };

  const handleExportCSV = () => {
    exportToCSV(
      `library_books_${today}.csv`,
      ['Title', 'Authors', 'ISBN', 'Category', 'Language', 'Shelf', 'PricePKR', 'Available', 'TotalCopies', 'FirstAccession'],
      filteredBooks.map((b) => {
        const cps = copiesByBook.get(b.id) || [];
        const avail = cps.filter((c) => c.status === 'Available').length;
        const cat = lib.categories.find((c) => c.id === b.categoryId)?.name || '';
        return [
          b.title,
          b.authors,
          b.isbn,
          cat,
          b.language,
          b.shelfLocation,
          b.pricePKR,
          avail,
          cps.length,
          cps[0]?.accessionNo || '',
        ];
      })
    );
    logActivity('Library Catalog Exported', `Exported ${filteredBooks.length} book titles to CSV.`);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const lines = text.split(/\r?\n/).filter((l) => l.trim());
      const rows = lines.slice(1).map((line, i) => {
        const parts = parseCSVLine(line);
        const [title = '', author = '', category = 'English', copiesStr = '1', priceStr = '500'] = parts;
        const copies = Number(copiesStr);
        const price = Number(priceStr);
        const valid = Boolean(title && author && Number.isFinite(copies) && copies >= 1);
        return {
          row: i + 2,
          title,
          author,
          category,
          copies: valid ? Math.min(20, Math.round(copies)) : 1,
          price: Number.isFinite(price) && price >= 0 ? price : 0,
          valid,
          error: !title ? 'Missing title' : !author ? 'Missing author' : !(copies >= 1) ? 'Invalid copies' : undefined,
        };
      });
      setImportPreview(rows);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const confirmImport = () => {
    if (!importPreview) return;
    const validRows = importPreview.filter((r) => r.valid);
    if (validRows.length === 0) {
      setImportPreview(null);
      return;
    }
    setDb((prev) => {
      if (!prev.library) return prev;
      let seq = prev.library.nextAccessionSeq;
      const newBooks: LibraryBook[] = [];
      const newCopies: LibraryBookCopy[] = [];
      const fallbackCat = prev.library.categories[0] || {
        id: 'cat-general',
        name: 'General',
        code: 'GEN',
        shelfRack: 'A-1',
        status: 'Active' as const,
        order: 1,
      };
      const categories =
        prev.library.categories.length > 0 ? prev.library.categories : [fallbackCat];
      validRows.forEach((r, idx) => {
        const cat =
          categories.find((c) => c.name.toLowerCase() === r.category.toLowerCase()) || fallbackCat;
        const bookId = `book-imp-${Date.now()}-${idx}`;
        newBooks.push({
          id: bookId,
          title: r.title,
          authors: r.author,
          publisher: 'Imported',
          edition: '1st Edition',
          year: new Date().getFullYear(),
          isbn: '',
          language: prev.library!.defaults.defaultLanguage,
          categoryId: cat.id,
          pricePKR: r.price,
          purchaseDate: today,
          vendor: 'Bulk Import',
          shelfLocation: `${cat.shelfRack}-S1`,
          pages: 0,
          description: 'Imported via bulk CSV/Excel upload.',
          coverColor: COVER_COLORS[idx % COVER_COLORS.length],
          condition: 'New',
          createdAt: today,
        });
        for (let k = 0; k < r.copies; k++) {
          newCopies.push({
            id: `copy-imp-${Date.now()}-${idx}-${k}`,
            bookId,
            accessionNo: formatAccessionNo(seq, prev.library!.defaults.accessionNumberFormat),
            barcode: `890${String(seq).padStart(9, '0')}`,
            status: 'Available',
            condition: 'New',
            shelfLocation: `${cat.shelfRack}-S1`,
            purchaseDate: today,
          });
          seq++;
        }
      });
      return {
        ...prev,
        library: {
          ...prev.library,
          categories,
          books: [...newBooks, ...prev.library.books],
          copies: [...newCopies, ...prev.library.copies],
          nextAccessionSeq: seq,
        },
      };
    });
    logActivity('Library Bulk Import', `Imported ${validRows.length} books from CSV/Excel preview.`);
    setImportPreview(null);
  };

  const toggleCopySelection = (id: string) => {
    setSelectedCopyIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const selectedLabelCopies = lib.copies.filter((c) => selectedCopyIds.includes(c.id));

  return (
    <div className="space-y-4">
      {/* 6 Number Cards (No charts/graphs) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Total Titles', val: stats.totalTitles, tone: '#0F1F3D', bg: '#F1F5F9' },
          { label: 'Total Copies', val: stats.totalCopies, tone: '#1D4ED8', bg: '#EFF6FF' },
          { label: 'Available', val: stats.available, tone: '#2E9E6B', bg: '#E8F6EF' },
          { label: 'Issued', val: stats.issued, tone: '#4A55B5', bg: '#EEF0FB' },
          { label: 'Overdue', val: stats.overdue, tone: '#D9902F', bg: '#FFF7E8' },
          { label: 'Lost / Damaged', val: stats.lostDamaged, tone: '#D4574B', bg: '#FEF2F2' },
        ].map((card) => (
          <div key={card.label} className="surface-card p-3.5" style={{ backgroundColor: card.bg }}>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#4B5875]">{card.label}</p>
            <p className="text-2xl font-bold font-mono-num mt-1" style={{ color: card.tone }}>
              {card.val}
            </p>
          </div>
        ))}
      </div>

      {/* Toolbar */}
      <div className="surface-card p-3.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Title, author, ISBN, accession..."
              className="themed-input pl-8 pr-3 py-1.5 text-xs w-56"
            />
          </div>
          <select
            value={catFilter}
            onChange={(e) => {
              setCatFilter(e.target.value);
              setPage(1);
            }}
            className="themed-input px-2.5 py-1.5 text-xs"
          >
            <option value="All">All Categories</option>
            {lib.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={langFilter}
            onChange={(e) => {
              setLangFilter(e.target.value);
              setPage(1);
            }}
            className="themed-input px-2.5 py-1.5 text-xs"
          >
            <option value="All">All Languages</option>
            <option value="English">English</option>
            <option value="Urdu">Urdu</option>
            <option value="Bilingual">Bilingual</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="themed-input px-2.5 py-1.5 text-xs"
          >
            <option value="All">All Statuses</option>
            <option value="Available">Available</option>
            <option value="Issued">Issued</option>
            <option value="Overdue">Overdue</option>
            <option value="Lost/Damaged">Lost/Damaged</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input ref={fileRef} type="file" accept=".csv,text/csv" onChange={handleImportFile} className="hidden" />
          <button type="button" onClick={() => fileRef.current?.click()} className="btn-secondary px-2.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            Import CSV
          </button>
          <button type="button" onClick={handleExportCSV} className="btn-secondary px-2.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer">
            <Download className="w-3.5 h-3.5" />
            Export
          </button>
          {selectedCopyIds.length > 0 && (
            <button type="button" onClick={() => setLabelPreviewOpen(true)} className="btn-secondary px-2.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer">
              <Printer className="w-3.5 h-3.5" />
              Print Labels ({selectedCopyIds.length})
            </button>
          )}
          <button type="button" onClick={openAddBook} className="btn-primary px-3.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer">
            <Plus className="w-3.5 h-3.5" />
            Add Book
          </button>
        </div>
      </div>

      {/* Books Table */}
      <div className="surface-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="table-header-row text-left text-xs font-semibold">
              <th className="py-2.5 px-3">Book</th>
              <th className="py-2.5 px-3">Accession</th>
              <th className="py-2.5 px-3">Author</th>
              <th className="py-2.5 px-3">Category</th>
              <th className="py-2.5 px-3">Shelf</th>
              <th className="py-2.5 px-3 text-right">Copies</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {pagedBooks.length === 0 ? (
              <tr className="table-body-row">
                <td colSpan={8} className="py-10 px-3 text-center text-xs" style={{ color: 'var(--text-secondary)' }}>
                  No books match your search or filters.
                </td>
              </tr>
            ) : (
              pagedBooks.map((b) => {
                const cps = copiesByBook.get(b.id) || [];
                const avail = cps.filter((c) => c.status === 'Available').length;
                const hasOverdue = cps.some((c) => c.status === 'Overdue');
                const hasIssued = cps.some((c) => c.status === 'Issued');
                const hasReserved = cps.some((c) => c.status === 'Reserved');
                const hasLostOrDamaged = cps.some((c) => c.status === 'Lost' || c.status === 'Damaged');
                const catName = lib.categories.find((c) => c.id === b.categoryId)?.name || '—';
                const everIssued = lib.issues.some((i) => i.bookId === b.id);
                const badgeTone =
                  avail > 0 ? 'success' : hasOverdue ? 'warning' : hasIssued || hasReserved ? 'info' : 'danger';
                const badgeText =
                  avail > 0
                    ? 'Available'
                    : hasOverdue
                    ? 'Overdue'
                    : hasIssued
                    ? 'All Issued'
                    : hasReserved
                    ? 'Reserved'
                    : hasLostOrDamaged
                    ? 'Lost / Damaged'
                    : 'Unavailable';
                return (
                  <tr key={b.id} className="table-body-row">
                    <td className="py-2 px-3">
                      <div className="flex items-center gap-2.5 min-w-[200px]">
                        {b.coverUrl ? (
                          <img src={b.coverUrl} alt={b.title} className="w-8 h-10 object-cover rounded border shrink-0" referrerPolicy="no-referrer" />
                        ) : (
                          <div
                            className="w-8 h-10 rounded flex items-center justify-center text-white shrink-0 shadow-xs"
                            style={{ backgroundColor: b.coverColor }}
                          >
                            <BookOpen className="w-4 h-4 opacity-90" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate max-w-[220px]">{b.title}</p>
                          <p className="text-[11px] text-[#64748B] font-mono-num">
                            {formatPKR(b.pricePKR)} · {b.language}
                            {b.isReference ? ' · Ref' : ''}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-2 px-3 font-mono-num text-xs">{cps[0]?.accessionNo || '—'}</td>
                    <td className="py-2 px-3 text-xs max-w-[140px] truncate">{b.authors}</td>
                    <td className="py-2 px-3 text-xs">{catName}</td>
                    <td className="py-2 px-3 font-mono-num text-xs">{b.shelfLocation}</td>
                    <td className="py-2 px-3 text-right font-mono-num text-xs">
                      <strong>{avail}</strong> / {cps.length}
                    </td>
                    <td className="py-2 px-3">
                      <StatusLabel tone={badgeTone} text={badgeText} />
                    </td>
                    <td className="py-2 px-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setDetailBook(b)}
                          className="btn-secondary p-1.5 cursor-pointer"
                          title="View details & copies"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditBook(b)}
                          className="btn-secondary p-1.5 cursor-pointer"
                          title="Edit book"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCopyIds(cps.map((c) => c.id));
                            setLabelPreviewOpen(true);
                          }}
                          className="btn-secondary p-1.5 cursor-pointer"
                          title="Print barcode labels"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={everIssued}
                          onClick={() => handleDeleteBook(b)}
                          title={everIssued ? 'Cannot delete book with issue history' : 'Delete book'}
                          className="p-1.5 rounded border border-[#FECACA] bg-[#FEF2F2] text-[#D4574B] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-secondary)' }}>
        <span>
          Showing {pagedBooks.length} of {filteredBooks.length} titles (Page {safePage} of {totalPages})
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage(Math.max(1, safePage - 1))}
            className="btn-secondary px-3 py-1 disabled:opacity-40 cursor-pointer"
          >
            Previous
          </button>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage(Math.min(totalPages, safePage + 1))}
            className="btn-secondary px-3 py-1 disabled:opacity-40 cursor-pointer"
          >
            Next
          </button>
        </div>
      </div>

      {/* Add/Edit Book Modal */}
      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editingBook ? 'Edit Book' : 'Add Book'} maxWidth="max-w-3xl">
        <form onSubmit={handleSaveBook} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block font-semibold mb-1">Book Title *</label>
              <input required value={bTitle} onChange={(e) => setBTitle(e.target.value)} className="themed-input w-full px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Author(s) *</label>
              <input required value={bAuthors} onChange={(e) => setBAuthors(e.target.value)} className="themed-input w-full px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Category</label>
              <select
                value={bCatId}
                onChange={(e) => {
                  const nextCat = e.target.value;
                  setBCatId(nextCat);
                  if (bSubCatId === nextCat) setBSubCatId('');
                }}
                className="themed-input w-full px-3 py-2"
              >
                {lib.categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Sub-category (optional)</label>
              <select value={bSubCatId} onChange={(e) => setBSubCatId(e.target.value)} className="themed-input w-full px-3 py-2">
                <option value="">None</option>
                {lib.categories
                  .filter((c) => c.id !== bCatId)
                  .map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Language</label>
              <select value={bLang} onChange={(e) => setBLang(e.target.value as LibraryLanguage)} className="themed-input w-full px-3 py-2">
                <option value="English">English</option>
                <option value="Urdu">Urdu</option>
                <option value="Bilingual">Bilingual</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Publisher</label>
              <input value={bPublisher} onChange={(e) => setBPublisher(e.target.value)} className="themed-input w-full px-3 py-2" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Edition</label>
              <input value={bEdition} onChange={(e) => setBEdition(e.target.value)} className="themed-input w-full px-3 py-2" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Year</label>
              <input
                type="number"
                value={bYear}
                onChange={(e) => setBYear(Number.isFinite(Number(e.target.value)) ? Number(e.target.value) : new Date().getFullYear())}
                className="themed-input w-full px-3 py-2 font-mono-num"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">ISBN</label>
              <input value={bIsbn} onChange={(e) => setBIsbn(e.target.value)} className="themed-input w-full px-3 py-2 font-mono-num" />
            </div>
            {!editingBook && (
              <div>
                <label className="block font-semibold mb-1">Number of Copies *</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={bCopies}
                  onChange={(e) => setBCopies(Math.max(1, Number(e.target.value) || 1))}
                  className="themed-input w-full px-3 py-2 font-mono-num"
                />
              </div>
            )}
            <div>
              <label className="block font-semibold mb-1">Price (PKR)</label>
              <input
                type="number"
                min={0}
                value={bPrice}
                onChange={(e) => setBPrice(Math.max(0, Number(e.target.value) || 0))}
                className="themed-input w-full px-3 py-2 font-mono-num"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Purchase Date</label>
              <input type="date" value={bPurchaseDate} onChange={(e) => setBPurchaseDate(e.target.value)} className="themed-input w-full px-3 py-2 font-mono-num" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Source / Vendor</label>
              <input value={bVendor} onChange={(e) => setBVendor(e.target.value)} className="themed-input w-full px-3 py-2" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Shelf Location</label>
              <input value={bShelf} onChange={(e) => setBShelf(e.target.value)} className="themed-input w-full px-3 py-2 font-mono-num" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Pages</label>
              <input
                type="number"
                min={0}
                value={bPages}
                onChange={(e) => setBPages(Math.max(0, Number(e.target.value) || 0))}
                className="themed-input w-full px-3 py-2 font-mono-num"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Condition</label>
              <select value={bCondition} onChange={(e) => setBCondition(e.target.value as LibraryBookCondition)} className="themed-input w-full px-3 py-2">
                <option value="New">New</option>
                <option value="Good">Good</option>
                <option value="Fair">Fair</option>
                <option value="Damaged">Damaged</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Cover Image Upload</label>
              <input type="file" accept="image/*" onChange={handleCoverUpload} className="text-[11px]" />
            </div>
          </div>
          <div>
            <label className="block font-semibold mb-1">Description</label>
            <textarea rows={2} value={bDesc} onChange={(e) => setBDesc(e.target.value)} className="themed-input w-full px-3 py-2" />
          </div>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={bIsRef} onChange={(e) => setBIsRef(e.target.checked)} />
            Mark as Reference Book (restricted from checkout by default)
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className="btn-secondary px-4 py-1.5 font-semibold">
              Cancel
            </button>
            <button type="submit" className="btn-primary px-4 py-1.5 font-semibold">
              {editingBook ? 'Save Changes' : 'Create Book & Copies'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Book Detail Modal (Copy-wise list & history) */}
      <Modal
        open={Boolean(detailBook)}
        onClose={() => {
          setDetailBook(null);
          setCopyStatusEdit(null);
        }}
        title={detailBook ? detailBook.title : 'Book Details'}
        maxWidth="max-w-3xl"
      >
        {detailBook && (() => {
          const cps = copiesByBook.get(detailBook.id) || [];
          const hist = lib.issues.filter((i) => i.bookId === detailBook.id);
          return (
            <div className="space-y-4 text-xs">
              <div className="flex flex-wrap gap-4 border-b pb-3" style={{ borderColor: 'var(--border-subtle)' }}>
                {detailBook.coverUrl ? (
                  <img
                    src={detailBook.coverUrl}
                    alt={detailBook.title}
                    className="w-16 h-20 object-cover rounded-lg border shrink-0"
                    style={{ borderColor: 'var(--border-subtle)' }}
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div
                    className="w-16 h-20 rounded-lg flex items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: detailBook.coverColor }}
                  >
                    <BookOpen className="w-7 h-7" />
                  </div>
                )}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-1.5 flex-1">
                  <p><strong>Authors:</strong> {detailBook.authors}</p>
                  <p><strong>Publisher:</strong> {detailBook.publisher || '—'}</p>
                  <p><strong>ISBN:</strong> <span className="font-mono-num">{detailBook.isbn || '—'}</span></p>
                  <p><strong>Edition / Year:</strong> {detailBook.edition} ({detailBook.year})</p>
                  <p><strong>Price:</strong> <span className="font-mono-num">{formatPKR(detailBook.pricePKR)}</span></p>
                  <p><strong>Shelf:</strong> <span className="font-mono-num">{detailBook.shelfLocation}</span></p>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-bold text-sm">Copies ({cps.length})</h4>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCopyIds(cps.map((c) => c.id));
                      setLabelPreviewOpen(true);
                    }}
                    className="btn-secondary px-2.5 py-1 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Printer className="w-3 h-3" />
                    Print All Labels
                  </button>
                </div>
                <div className="overflow-x-auto border rounded-lg" style={{ borderColor: 'var(--border-subtle)' }}>
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="table-header-row text-left font-semibold">
                        <th className="py-2 px-2.5 w-8"></th>
                        <th className="py-2 px-2.5">Accession</th>
                        <th className="py-2 px-2.5">Barcode</th>
                        <th className="py-2 px-2.5">Status</th>
                        <th className="py-2 px-2.5">Condition</th>
                        <th className="py-2 px-2.5 text-right">Mark Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {cps.map((c) => (
                        <tr key={c.id} className="table-body-row">
                          <td className="py-2 px-2.5">
                            <input
                              type="checkbox"
                              checked={selectedCopyIds.includes(c.id)}
                              onChange={() => toggleCopySelection(c.id)}
                            />
                          </td>
                          <td className="py-2 px-2.5 font-mono-num font-semibold">{c.accessionNo}</td>
                          <td className="py-2 px-2.5 font-mono-num">{c.barcode}</td>
                          <td className="py-2 px-2.5">
                            <StatusLabel
                              tone={
                                c.status === 'Available'
                                  ? 'success'
                                  : c.status === 'Overdue'
                                  ? 'warning'
                                  : c.status === 'Lost' || c.status === 'Damaged'
                                  ? 'danger'
                                  : 'info'
                              }
                              text={c.status}
                            />
                            {c.statusReason && <p className="text-[10px] text-[#64748B] mt-0.5">{c.statusReason}</p>}
                          </td>
                          <td className="py-2 px-2.5">{c.condition}</td>
                          <td className="py-2 px-2.5 text-right">
                            <select
                              value=""
                              onChange={(e) => {
                                if (!e.target.value) return;
                                setCopyStatusEdit({
                                  copy: c,
                                  nextStatus: e.target.value as LibraryCopyStatus,
                                  reason: '',
                                });
                              }}
                              className="themed-input px-2 py-1 text-[11px]"
                            >
                              <option value="">Mark...</option>
                              <option value="Available">Available</option>
                              <option value="Lost">Lost</option>
                              <option value="Damaged">Damaged</option>
                              <option value="Withdrawn">Withdrawn</option>
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {copyStatusEdit && (
                  <div className="mt-2 p-3 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[#78350F]">
                      Mark {copyStatusEdit.copy.accessionNo} as {copyStatusEdit.nextStatus}:
                    </span>
                    <input
                      value={copyStatusEdit.reason}
                      onChange={(e) => setCopyStatusEdit({ ...copyStatusEdit, reason: e.target.value })}
                      placeholder="Reason required..."
                      className="themed-input flex-1 min-w-[180px] px-2.5 py-1 text-xs"
                    />
                    <button
                      type="button"
                      disabled={!copyStatusEdit.reason.trim()}
                      onClick={handleCopyStatusSave}
                      className="btn-primary px-3 py-1 text-xs disabled:opacity-40 cursor-pointer"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setCopyStatusEdit(null)}
                      className="btn-secondary px-2.5 py-1 text-xs cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>

              <div>
                <h4 className="font-bold text-sm mb-2">Issue History ({hist.length})</h4>
                {hist.length === 0 ? (
                  <p className="text-[#64748B]">Never issued yet.</p>
                ) : (
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {hist.map((i) => (
                      <div key={i.id} className="flex items-center justify-between gap-2 p-2 rounded border" style={{ borderColor: 'var(--border-subtle)' }}>
                        <span>
                          <strong>{i.memberName}</strong> ({i.accessionNo}) · {i.issueDate} → {i.returnDate || `Due ${i.dueDate}`}
                        </span>
                        <StatusLabel tone={i.status === 'Returned' ? 'success' : i.status === 'Overdue' ? 'warning' : 'info'} text={i.status} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* Bulk CSV Validation Preview */}
      <Modal open={Boolean(importPreview)} onClose={() => setImportPreview(null)} title="Bulk Import Validation Preview" maxWidth="max-w-2xl">
        {importPreview && (
          <div className="space-y-3 text-xs">
            <p className="text-[#4B5875]">
              Expected CSV columns: <code>title,author,category,copies,price</code>. Only valid rows will be imported.
            </p>
            <div className="max-h-64 overflow-y-auto border rounded-lg" style={{ borderColor: 'var(--border-subtle)' }}>
              <table className="w-full">
                <thead>
                  <tr className="table-header-row text-left font-semibold">
                    <th className="py-2 px-2.5">Row</th>
                    <th className="py-2 px-2.5">Title</th>
                    <th className="py-2 px-2.5">Author</th>
                    <th className="py-2 px-2.5">Copies</th>
                    <th className="py-2 px-2.5">Check</th>
                  </tr>
                </thead>
                <tbody>
                  {importPreview.map((r) => (
                    <tr key={r.row} className="table-body-row">
                      <td className="py-1.5 px-2.5 font-mono-num">{r.row}</td>
                      <td className="py-1.5 px-2.5">{r.title || '—'}</td>
                      <td className="py-1.5 px-2.5">{r.author || '—'}</td>
                      <td className="py-1.5 px-2.5 font-mono-num">{r.copies}</td>
                      <td className="py-1.5 px-2.5">
                        <StatusLabel tone={r.valid ? 'success' : 'danger'} text={r.valid ? 'Valid' : r.error || 'Error'} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setImportPreview(null)} className="btn-secondary px-4 py-1.5 font-semibold">Cancel</button>
              <button type="button" onClick={confirmImport} className="btn-primary px-4 py-1.5 font-semibold">
                Import {importPreview.filter((r) => r.valid).length} Valid Books
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Barcode Labels Print Preview */}
      <Modal open={labelPreviewOpen} onClose={() => setLabelPreviewOpen(false)} title={`Barcode Labels (${selectedLabelCopies.length})`} maxWidth="max-w-3xl">
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {selectedLabelCopies.map((c) => {
              const bk = lib.books.find((b) => b.id === c.bookId);
              const catName = bk ? lib.categories.find((cat) => cat.id === bk.categoryId)?.name : '';
              return (
                <div key={c.id} className="rounded-lg border border-dashed p-2.5 bg-white text-[#0F1F3D]" style={{ borderColor: '#94A3B8' }}>
                  {lib.settings.labelFields.schoolName && (
                    <p className="text-[9px] font-bold uppercase truncate">{db.settings.schoolName}</p>
                  )}
                  {lib.settings.labelFields.title && (
                    <p className="text-[11px] font-semibold truncate">{bk?.title || 'Book'}</p>
                  )}
                  {lib.settings.labelFields.author && bk?.authors && (
                    <p className="text-[9.5px] text-[#4B5875] truncate">{bk.authors}</p>
                  )}
                  {lib.settings.labelFields.category && catName && (
                    <p className="text-[9px] text-[#64748B] truncate">{catName}</p>
                  )}
                  <BarcodeSvg value={c.barcode} className="h-8 w-full my-1" />
                  {(lib.settings.labelFields.accessionNo || lib.settings.labelFields.shelfCode) && (
                    <div className="flex justify-between text-[9.5px] font-mono-num">
                      <span>{lib.settings.labelFields.accessionNo ? c.accessionNo : ''}</span>
                      <span>{lib.settings.labelFields.shelfCode ? c.shelfLocation : ''}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div className="flex justify-end gap-2 no-print">
            <button type="button" onClick={() => setSelectedCopyIds([])} className="btn-secondary px-3 py-1.5 text-xs">Clear Selection</button>
            <button type="button" onClick={() => window.print()} className="btn-primary px-4 py-1.5 text-xs inline-flex items-center gap-1.5">
              <Printer className="w-3.5 h-3.5" />
              Print Labels
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
