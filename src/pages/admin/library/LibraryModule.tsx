import React, { useEffect } from 'react';
import { ShieldAlert } from 'lucide-react';
import { useSchool } from '../../../context/SchoolContext';
import { ensureLibrarySeed } from '../../../data/libraryData';
import { LibraryDefaultsPage } from './LibraryDefaultsPage';
import { LibrarySettingsPage } from './LibrarySettingsPage';
import { LibraryCategoriesPage } from './LibraryCategoriesPage';
import { LibraryBooksPage } from './LibraryBooksPage';
import { LibraryIssuePage } from './LibraryIssuePage';

export type LibrarySection = 'defaults' | 'settings' | 'categories' | 'books' | 'issue';

export const BarcodeSvg: React.FC<{ value: string; className?: string }> = ({
  value,
  className = 'h-9 w-full',
}) => {
  const safeValue = value || '000000';
  const bars: { x: number; w: number }[] = [];
  let cursor = 4;
  for (let i = 0; i < safeValue.length; i++) {
    const code = safeValue.charCodeAt(i);
    const w1 = 1 + (code % 3);
    const g1 = 1 + ((code >> 2) % 2);
    const w2 = 1 + ((code >> 3) % 2);
    bars.push({ x: cursor, w: w1 });
    cursor += w1 + g1;
    bars.push({ x: cursor, w: w2 });
    cursor += w2 + 1.5;
  }
  const viewW = Math.max(80, cursor + 4);
  return (
    <svg viewBox={`0 0 ${viewW} 32`} className={className} preserveAspectRatio="none" aria-label={`Barcode ${safeValue}`}>
      <rect x="0" y="0" width={viewW} height="32" fill="#FFFFFF" />
      {bars.map((b, idx) => (
        <rect key={idx} x={b.x} y="2" width={b.w} height="28" fill="#0F1F3D" />
      ))}
    </svg>
  );
};

export const LibraryModule: React.FC<{ section: LibrarySection }> = ({ section }) => {
  const { db, setDb, hasPermission } = useSchool();

  useEffect(() => {
    if (!db.library || db.library.books.length === 0) {
      setDb((prev) => ensureLibrarySeed(prev));
    }
  }, [db.library, setDb]);

  if (!hasPermission('manage_library')) {
    return (
      <div className="surface-card p-10 text-center space-y-2 max-w-lg mx-auto">
        <ShieldAlert className="w-8 h-8 mx-auto text-[#D9902F]" />
        <h3 className="text-base font-semibold" style={{ color: 'var(--text-main)' }}>
          Library Management Restricted
        </h3>
        <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
          Only Admin, Principal, and Librarian accounts can manage library defaults, catalog, and book issue/return records.
        </p>
      </div>
    );
  }

  if (!db.library) {
    return (
      <div className="surface-card p-8 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
        Loading library catalog...
      </div>
    );
  }

  switch (section) {
    case 'defaults':
      return <LibraryDefaultsPage />;
    case 'settings':
      return <LibrarySettingsPage />;
    case 'categories':
      return <LibraryCategoriesPage />;
    case 'books':
      return <LibraryBooksPage />;
    case 'issue':
      return <LibraryIssuePage />;
  }
};
