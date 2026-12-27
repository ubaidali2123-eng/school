import React, { useEffect, useState } from 'react';
import { AlertTriangle, RotateCcw, Save, CheckCircle2 } from 'lucide-react';
import { useSchool } from '../../../context/SchoolContext';
import { cloneLibraryDefaults, DEFAULT_LIBRARY_DEFAULTS } from '../../../data/libraryData';
import { LibraryDefaults, LibraryLanguage, LibraryMemberType } from '../../../types/library';
import { formatPKR } from '../../../utils/formatters';

export const LibraryDefaultsPage: React.FC = () => {
  const { db, setDb, logActivity } = useSchool();
  const sourceDefaults = db.library?.defaults || DEFAULT_LIBRARY_DEFAULTS;
  const [draft, setDraft] = useState<LibraryDefaults>(() => cloneLibraryDefaults(sourceDefaults));
  const [notice, setNotice] = useState<{ text: string; tone: 'success' | 'danger' } | null>(null);

  useEffect(() => {
    setDraft(cloneLibraryDefaults(sourceDefaults));
  }, [sourceDefaults]);

  const updateField = <K extends keyof LibraryDefaults>(field: K, value: LibraryDefaults[K]) => {
    setDraft((prev) => ({ ...prev, [field]: value }));
    setNotice(null);
  };

  const updateRule = (
    memberType: LibraryMemberType,
    field: 'maxBooks' | 'loanDays' | 'maxRenewals' | 'graceDays',
    val: number
  ) => {
    const num = Number.isFinite(val) ? Math.round(val) : 0;
    const min = field === 'loanDays' ? 1 : 0;
    const max =
      field === 'maxBooks' ? 30 : field === 'loanDays' ? 120 : field === 'maxRenewals' ? 10 : 15;
    setDraft((prev) => ({
      ...prev,
      borrowRules: {
        ...prev.borrowRules,
        [memberType]: {
          ...prev.borrowRules[memberType],
          [field]: Math.min(max, Math.max(min, num)),
        },
      },
    }));
    setNotice(null);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const accFmt = draft.accessionNumberFormat.trim();
    if (!accFmt || !/^(.*?)(\d+)$/.test(accFmt)) {
      setNotice({
        text: 'Accession number format must end with digits (e.g. LIB-0001).',
        tone: 'danger',
      });
      return;
    }
    const updated: LibraryDefaults = {
      ...cloneLibraryDefaults(draft),
      accessionNumberFormat: accFmt,
      shelfCodeFormat: draft.shelfCodeFormat.trim() || DEFAULT_LIBRARY_DEFAULTS.shelfCodeFormat,
      updatedAt: new Date().toISOString(),
    };
    setDraft(updated);
    setDb((prev) => ({
      ...prev,
      library: prev.library ? { ...prev.library, defaults: updated } : prev.library,
    }));
    logActivity(
      'Library Defaults Updated',
      `Student limit ${updated.borrowRules.Student.maxBooks} books/${updated.borrowRules.Student.loanDays}d; fine ${formatPKR(updated.finePerDayPKR)}/day; accession format ${updated.accessionNumberFormat}`
    );
    setNotice({ text: 'Library defaults saved and logged.', tone: 'success' });
  };

  const handleReset = () => {
    const fresh: LibraryDefaults = {
      ...cloneLibraryDefaults(DEFAULT_LIBRARY_DEFAULTS),
      updatedAt: new Date().toISOString(),
    };
    setDraft(fresh);
    setDb((prev) => ({
      ...prev,
      library: prev.library ? { ...prev.library, defaults: fresh } : prev.library,
    }));
    logActivity('Library Defaults Reset', 'Reset all library borrowing, fine, and format defaults to factory values.');
    setNotice({ text: 'Defaults reset to recommended values.', tone: 'success' });
  };

  return (
    <form onSubmit={handleSave} className="space-y-5 max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold" style={{ color: 'var(--text-main)' }}>
            Library Defaults
          </h2>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            Borrowing limits, loan periods, fine rules (PKR), timings, and accession number formats.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="btn-secondary px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset to default
          </button>
          <button
            type="submit"
            className="btn-primary px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            Save
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-semibold flex items-center gap-2 ${
            notice.tone === 'success'
              ? 'border-[#B8E0CE] bg-[#E8F6EF] text-[#206B47]'
              : 'border-[#FECACA] bg-[#FEF2F2] text-[#D4574B]'
          }`}
        >
          {notice.tone === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          {notice.text}
        </div>
      )}

      {/* Borrowing Rules by Member Type */}
      <div className="surface-card p-5 space-y-4">
        <h3 className="text-sm font-bold" style={{ color: 'var(--text-main)' }}>
          Borrowing Rules by Member Type
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="table-header-row text-left text-xs font-semibold">
                <th className="py-2.5 px-3">Member Type</th>
                <th className="py-2.5 px-3">Books Allowed</th>
                <th className="py-2.5 px-3">Loan Days</th>
                <th className="py-2.5 px-3">Renewals Allowed</th>
                <th className="py-2.5 px-3">Grace Days</th>
              </tr>
            </thead>
            <tbody>
              {(['Student', 'Teacher', 'Staff'] as LibraryMemberType[]).map((mt) => {
                const row = draft.borrowRules[mt];
                return (
                  <tr key={mt} className="table-body-row">
                    <td className="py-3 px-3 font-semibold">{mt}</td>
                    <td className="py-2.5 px-3">
                      <input
                        type="number"
                        min={0}
                        max={30}
                        value={row.maxBooks}
                        onChange={(e) => updateRule(mt, 'maxBooks', Number(e.target.value))}
                        className="themed-input w-24 px-2.5 py-1.5 text-xs font-mono-num"
                      />
                    </td>
                    <td className="py-2.5 px-3">
                      <input
                        type="number"
                        min={1}
                        max={120}
                        value={row.loanDays}
                        onChange={(e) => updateRule(mt, 'loanDays', Number(e.target.value))}
                        className="themed-input w-24 px-2.5 py-1.5 text-xs font-mono-num"
                      />
                    </td>
                    <td className="py-2.5 px-3">
                      <input
                        type="number"
                        min={0}
                        max={10}
                        value={row.maxRenewals}
                        onChange={(e) => updateRule(mt, 'maxRenewals', Number(e.target.value))}
                        className="themed-input w-24 px-2.5 py-1.5 text-xs font-mono-num"
                      />
                    </td>
                    <td className="py-2.5 px-3">
                      <input
                        type="number"
                        min={0}
                        max={15}
                        value={row.graceDays}
                        onChange={(e) => updateRule(mt, 'graceDays', Number(e.target.value))}
                        className="themed-input w-24 px-2.5 py-1.5 text-xs font-mono-num"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Fine Rules (PKR) */}
      <div className="surface-card p-5 space-y-4">
        <h3 className="text-sm font-bold" style={{ color: 'var(--text-main)' }}>
          Fine &amp; Replacement Rules (PKR)
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div>
            <label className="block font-semibold mb-1">Fine per Day (PKR)</label>
            <input
              type="number"
              min={0}
              value={draft.finePerDayPKR}
              onChange={(e) => updateField('finePerDayPKR', Math.max(0, Number(e.target.value) || 0))}
              className="themed-input w-full px-3 py-2 text-sm font-mono-num"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Max Fine per Book (PKR)</label>
            <input
              type="number"
              min={0}
              value={draft.maxFinePerBookPKR}
              onChange={(e) => updateField('maxFinePerBookPKR', Math.max(0, Number(e.target.value) || 0))}
              className="themed-input w-full px-3 py-2 text-sm font-mono-num"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Lost Book Processing Fee (PKR)</label>
            <input
              type="number"
              min={0}
              value={draft.lostBookProcessingFeePKR}
              onChange={(e) => updateField('lostBookProcessingFeePKR', Math.max(0, Number(e.target.value) || 0))}
              className="themed-input w-full px-3 py-2 text-sm font-mono-num"
            />
            <p className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>
              Total lost charge = Book Price + {formatPKR(draft.lostBookProcessingFeePKR)}
            </p>
          </div>
          <div>
            <label className="block font-semibold mb-1">Damaged Book Charge (%)</label>
            <input
              type="number"
              min={0}
              max={100}
              value={draft.damagedBookChargePercent}
              onChange={(e) =>
                updateField('damagedBookChargePercent', Math.min(100, Math.max(0, Number(e.target.value) || 0)))
              }
              className="themed-input w-full px-3 py-2 text-sm font-mono-num"
            />
          </div>
        </div>
      </div>

      {/* Timings, Holidays & Formats */}
      <div className="surface-card p-5 space-y-4">
        <h3 className="text-sm font-bold" style={{ color: 'var(--text-main)' }}>
          Library Timings, Holidays &amp; Default Formats
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block font-semibold mb-1">Opening Time</label>
            <input
              type="time"
              value={draft.openTime}
              onChange={(e) => updateField('openTime', e.target.value)}
              className="themed-input w-full px-3 py-2 text-sm font-mono-num"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Closing Time</label>
            <input
              type="time"
              value={draft.closeTime}
              onChange={(e) => updateField('closeTime', e.target.value)}
              className="themed-input w-full px-3 py-2 text-sm font-mono-num"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Working Days</label>
            <input
              value={draft.workingDays}
              onChange={(e) => updateField('workingDays', e.target.value)}
              className="themed-input w-full px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Default Language</label>
            <select
              value={draft.defaultLanguage}
              onChange={(e) => updateField('defaultLanguage', e.target.value as LibraryLanguage)}
              className="themed-input w-full px-3 py-2 text-sm"
            >
              <option value="English">English</option>
              <option value="Urdu">Urdu</option>
              <option value="Bilingual">Bilingual</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">Default Shelf Code Format</label>
            <input
              value={draft.shelfCodeFormat}
              onChange={(e) => updateField('shelfCodeFormat', e.target.value)}
              placeholder="SHELF-A1"
              className="themed-input w-full px-3 py-2 text-sm font-mono-num"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Accession Number Format</label>
            <input
              value={draft.accessionNumberFormat}
              onChange={(e) => updateField('accessionNumberFormat', e.target.value)}
              placeholder="LIB-0001"
              className="themed-input w-full px-3 py-2 text-sm font-mono-num"
            />
            <p className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>
              Must end with digits (e.g. LIB-0001)
            </p>
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block font-semibold mb-1">Library Holidays (closed days)</label>
            <textarea
              rows={2}
              value={draft.holidays}
              onChange={(e) => updateField('holidays', e.target.value)}
              className="themed-input w-full px-3 py-2 text-sm"
            />
          </div>
        </div>
      </div>
    </form>
  );
};
