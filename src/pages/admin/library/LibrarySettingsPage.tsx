import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, Save, Upload, Printer } from 'lucide-react';
import { useSchool } from '../../../context/SchoolContext';
import { cloneLibrarySettings, DEFAULT_LIBRARY_SETTINGS } from '../../../data/libraryData';
import { LibrarySettings } from '../../../types/library';
import { BarcodeSvg } from './LibraryModule';

const ALL_ROLES = ['Admin', 'Principal', 'Librarian', 'Accountant', 'Clerk'];

const LABEL_FIELD_LABELS: Record<keyof LibrarySettings['labelFields'], string> = {
  title: 'Title',
  accessionNo: 'Accession No.',
  author: 'Author',
  shelfCode: 'Shelf Code',
  category: 'Category',
  schoolName: 'School Name',
};

export const LibrarySettingsPage: React.FC = () => {
  const { db, setDb, logActivity } = useSchool();
  const sourceSettings = db.library?.settings || DEFAULT_LIBRARY_SETTINGS;
  const [draft, setDraft] = useState<LibrarySettings>(() => cloneLibrarySettings(sourceSettings));
  const [notice, setNotice] = useState<{ text: string; tone: 'success' | 'danger' } | null>(null);
  const importRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraft(cloneLibrarySettings(sourceSettings));
  }, [sourceSettings]);

  const updateField = <K extends keyof LibrarySettings>(field: K, value: LibrarySettings[K]) => {
    setDraft((prev) => ({ ...prev, [field]: value }));
    setNotice(null);
  };

  const toggleRole = (field: 'issueReturnRoles' | 'fineWaiveRoles', role: string) => {
    setDraft((prev) => {
      const has = prev[field].includes(role);
      return {
        ...prev,
        [field]: has ? prev[field].filter((r) => r !== role) : [...prev[field], role],
      };
    });
    setNotice(null);
  };

  const handleSave = () => {
    const updated: LibrarySettings = {
      ...cloneLibrarySettings(draft),
      updatedAt: new Date().toISOString(),
    };
    setDb((prev) => ({
      ...prev,
      library: prev.library ? { ...prev.library, settings: updated } : prev.library,
    }));
    logActivity(
      'Library Settings Saved',
      `Card: ${updated.memberCardFormat}, Label: ${updated.labelSize}, Block on pending fine: ${updated.blockOnPendingLibraryFine ? 'ON' : 'OFF'}, Block on fees: ${updated.blockOnPendingSchoolFees ? 'ON' : 'OFF'}`
    );
    setNotice({ text: 'Library settings saved successfully.', tone: 'success' });
  };

  const handleExport = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      schoolName: db.settings.schoolName,
      defaults: db.library?.defaults,
      settings: draft,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `library_settings_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    logActivity('Library Settings Exported', 'Exported library settings JSON.');
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const incoming = parsed?.settings;
        if (incoming && typeof incoming === 'object' && !Array.isArray(incoming)) {
          setDraft((prev) => {
            const safeIssueRoles = Array.isArray(incoming.issueReturnRoles)
              ? incoming.issueReturnRoles.filter((r: unknown): r is string => typeof r === 'string')
              : prev.issueReturnRoles;
            const safeWaiveRoles = Array.isArray(incoming.fineWaiveRoles)
              ? incoming.fineWaiveRoles.filter((r: unknown): r is string => typeof r === 'string')
              : prev.fineWaiveRoles;
            const incomingLabelFields =
              incoming.labelFields && typeof incoming.labelFields === 'object' && !Array.isArray(incoming.labelFields)
                ? incoming.labelFields
                : {};
            const incomingChannels =
              incoming.overdueReminderChannels &&
              typeof incoming.overdueReminderChannels === 'object' &&
              !Array.isArray(incoming.overdueReminderChannels)
                ? incoming.overdueReminderChannels
                : {};
            return {
              ...prev,
              ...incoming,
              labelFields: {
                ...prev.labelFields,
                ...incomingLabelFields,
              },
              overdueReminderChannels: {
                ...prev.overdueReminderChannels,
                ...incomingChannels,
              },
              issueReturnRoles: safeIssueRoles,
              fineWaiveRoles: safeWaiveRoles,
            };
          });
          setNotice({
            text: `Imported settings from ${file.name}. Click Save Settings to apply.`,
            tone: 'success',
          });
          logActivity('Library Settings Imported', `Imported library settings from ${file.name}.`);
        } else {
          setNotice({ text: 'Invalid JSON: missing "settings" object.', tone: 'danger' });
        }
      } catch {
        setNotice({ text: 'Could not parse settings file. Ensure it is valid JSON.', tone: 'danger' });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-5 max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold" style={{ color: 'var(--text-main)' }}>
            Library Settings
          </h2>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            Member cards, barcode labels, borrowing permissions, notifications, and receipt templates.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input ref={importRef} type="file" accept="application/json" onChange={handleImport} className="hidden" />
          <button
            type="button"
            onClick={() => importRef.current?.click()}
            className="btn-secondary px-3 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Import
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="btn-secondary px-3 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="btn-primary px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            Save Settings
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

      {/* Member Card & Barcode Labels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="surface-card p-5 space-y-4">
          <h3 className="text-sm font-bold" style={{ color: 'var(--text-main)' }}>
            Member Card Settings
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-semibold mb-1">Card Format</label>
              <select
                value={draft.memberCardFormat}
                onChange={(e) => updateField('memberCardFormat', e.target.value as LibrarySettings['memberCardFormat'])}
                className="themed-input w-full px-3 py-2"
              >
                <option value="Standard CR80">Standard CR80</option>
                <option value="Pocket Fold">Pocket Fold</option>
                <option value="Digital Only">Digital Only</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Print Layout</label>
              <select
                value={draft.cardPrintLayout}
                onChange={(e) => updateField('cardPrintLayout', e.target.value as LibrarySettings['cardPrintLayout'])}
                className="themed-input w-full px-3 py-2"
              >
                <option value="Single">Single</option>
                <option value="8 per A4">8 per A4</option>
                <option value="10 per A4">10 per A4</option>
              </select>
            </div>
          </div>
          <div className="flex flex-wrap gap-4 text-xs pt-1">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.cardIncludePhoto}
                onChange={(e) => updateField('cardIncludePhoto', e.target.checked)}
              />
              Include photo
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.cardIncludeBarcode}
                onChange={(e) => updateField('cardIncludeBarcode', e.target.checked)}
              />
              Include barcode
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.cardIncludeQR}
                onChange={(e) => updateField('cardIncludeQR', e.target.checked)}
              />
              Include QR code
            </label>
          </div>
        </div>

        <div className="surface-card p-5 space-y-4">
          <h3 className="text-sm font-bold" style={{ color: 'var(--text-main)' }}>
            Barcode &amp; Book Label Settings
          </h3>
          <div className="text-xs">
            <label className="block font-semibold mb-1">Label Size</label>
            <select
              value={draft.labelSize}
              onChange={(e) => updateField('labelSize', e.target.value as LibrarySettings['labelSize'])}
              className="themed-input w-full sm:w-48 px-3 py-2"
            >
              <option value="50x25mm">50 × 25 mm</option>
              <option value="60x30mm">60 × 30 mm</option>
              <option value="70x35mm">70 × 35 mm</option>
            </select>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
            {(Object.keys(draft.labelFields) as (keyof LibrarySettings['labelFields'])[]).map((field) => (
              <label key={field} className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.labelFields[field]}
                  onChange={(e) => {
                    setDraft((p) => ({
                      ...p,
                      labelFields: { ...p.labelFields, [field]: e.target.checked },
                    }));
                    setNotice(null);
                  }}
                />
                {LABEL_FIELD_LABELS[field]}
              </label>
            ))}
          </div>
          <div className="rounded-lg border border-dashed p-3 bg-white max-w-[260px]" style={{ borderColor: '#94A3B8' }}>
            {draft.labelFields.schoolName && (
              <p className="text-[10px] font-bold uppercase text-[#0F1F3D] truncate">{db.settings.schoolName}</p>
            )}
            {draft.labelFields.title && <p className="text-xs font-semibold text-[#0F1F3D] truncate">Bang-e-Dra</p>}
            {draft.labelFields.author && <p className="text-[10px] text-[#4B5875] truncate">Allama Muhammad Iqbal</p>}
            <div className="mt-1">
              <BarcodeSvg value="890000000001" className="h-7 w-full" />
            </div>
            <div className="flex items-center justify-between text-[10px] font-mono-num text-[#0F1F3D] mt-0.5">
              {draft.labelFields.accessionNo && <span>LIB-0001</span>}
              {draft.labelFields.shelfCode && <span>A-1-S1</span>}
            </div>
          </div>
        </div>
      </div>

      {/* Rules & Permissions */}
      <div className="surface-card p-5 space-y-4">
        <h3 className="text-sm font-bold" style={{ color: 'var(--text-main)' }}>
          Rules &amp; Permissions
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <p className="font-semibold mb-2">Who can issue &amp; return books</p>
            <div className="flex flex-wrap gap-2">
              {ALL_ROLES.map((r) => (
                <label
                  key={r}
                  className={`px-2.5 py-1.5 rounded-lg border cursor-pointer inline-flex items-center gap-1.5 ${
                    draft.issueReturnRoles.includes(r)
                      ? 'bg-[#EFF6FF] border-[#93C5FD] text-[#1D4ED8] font-semibold'
                      : 'border-[#E3E8EE] text-[#4B5875]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={draft.issueReturnRoles.includes(r)}
                    onChange={() => toggleRole('issueReturnRoles', r)}
                    className="sr-only"
                  />
                  {r}
                </label>
              ))}
            </div>
          </div>
          <div>
            <p className="font-semibold mb-2">Who can waive fines (reason required)</p>
            <div className="flex flex-wrap gap-2">
              {ALL_ROLES.map((r) => (
                <label
                  key={r}
                  className={`px-2.5 py-1.5 rounded-lg border cursor-pointer inline-flex items-center gap-1.5 ${
                    draft.fineWaiveRoles.includes(r)
                      ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E] font-semibold'
                      : 'border-[#E3E8EE] text-[#4B5875]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={draft.fineWaiveRoles.includes(r)}
                    onChange={() => toggleRole('fineWaiveRoles', r)}
                    className="sr-only"
                  />
                  {r}
                </label>
              ))}
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
          {[
            { key: 'allowReservations', label: 'Allow reservations' },
            { key: 'allowReferenceIssue', label: 'Allow reference books to be issued' },
            { key: 'blockOnPendingLibraryFine', label: 'Block issue if student has pending library fine' },
            { key: 'blockOnPendingSchoolFees', label: 'Block issue if student has pending school fees' },
          ].map((sw) => {
            const val = draft[sw.key as keyof LibrarySettings] as boolean;
            return (
              <label key={sw.key} className="flex items-center justify-between gap-3 p-2.5 rounded-lg border cursor-pointer" style={{ borderColor: 'var(--border-subtle)' }}>
                <span className="font-medium">{sw.label}</span>
                <input
                  type="checkbox"
                  checked={val}
                  onChange={(e) => {
                    setDraft((p) => ({ ...p, [sw.key]: e.target.checked }));
                    setNotice(null);
                  }}
                  className="w-4 h-4 accent-[#1D4ED8]"
                />
              </label>
            );
          })}
        </div>
      </div>

      {/* Notifications */}
      <div className="surface-card p-5 space-y-4">
        <h3 className="text-sm font-bold" style={{ color: 'var(--text-main)' }}>
          Notifications &amp; Reminders (Demo)
        </h3>
        <div className="flex flex-wrap items-center gap-5 text-xs">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.overdueReminderChannels.inApp}
              onChange={(e) => {
                setDraft((p) => ({
                  ...p,
                  overdueReminderChannels: { ...p.overdueReminderChannels, inApp: e.target.checked },
                }));
                setNotice(null);
              }}
            />
            In-App alert
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.overdueReminderChannels.smsDemo}
              onChange={(e) => {
                setDraft((p) => ({
                  ...p,
                  overdueReminderChannels: { ...p.overdueReminderChannels, smsDemo: e.target.checked },
                }));
                setNotice(null);
              }}
            />
            SMS (demo)
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.overdueReminderChannels.whatsappDemo}
              onChange={(e) => {
                setDraft((p) => ({
                  ...p,
                  overdueReminderChannels: { ...p.overdueReminderChannels, whatsappDemo: e.target.checked },
                }));
                setNotice(null);
              }}
            />
            WhatsApp (demo)
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.remindOneDayBeforeDue}
              onChange={(e) => updateField('remindOneDayBeforeDue', e.target.checked)}
            />
            Reminder 1 day before due date
          </label>
        </div>
        <div className="text-xs">
          <label className="block font-semibold mb-1">Reminder Message Language</label>
          <select
            value={draft.reminderLanguage}
            onChange={(e) => updateField('reminderLanguage', e.target.value as LibrarySettings['reminderLanguage'])}
            className="themed-input w-48 px-3 py-2"
          >
            <option value="English">English</option>
            <option value="Urdu">Urdu</option>
            <option value="Bilingual">Bilingual (EN + UR)</option>
          </select>
        </div>
      </div>

      {/* Fine Receipt Print Template */}
      <div className="surface-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold" style={{ color: 'var(--text-main)' }}>
            Fine Receipt &amp; Print Template
          </h3>
          <button
            type="button"
            onClick={() => window.print()}
            className="btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer no-print"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Preview
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">Receipt Header Note</label>
            <input
              value={draft.fineReceiptHeaderNote}
              onChange={(e) => updateField('fineReceiptHeaderNote', e.target.value)}
              className="themed-input w-full px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Receipt Footer Note</label>
            <input
              value={draft.fineReceiptFooterNote}
              onChange={(e) => updateField('fineReceiptFooterNote', e.target.value)}
              className="themed-input w-full px-3 py-2"
            />
          </div>
        </div>
        <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={draft.showSchoolLogoOnPrint}
            onChange={(e) => updateField('showSchoolLogoOnPrint', e.target.checked)}
          />
          Show school logo from Settings &gt; School Settings
        </label>

        <div className="rounded-xl border p-4 bg-white max-w-md space-y-2 text-xs" style={{ borderColor: '#CBD5E1' }}>
          <div className="flex items-center gap-3 border-b pb-2.5" style={{ borderColor: '#E3E8EE' }}>
            {draft.showSchoolLogoOnPrint && (
              <img
                src={db.settings.logoUrl}
                alt={db.settings.schoolName}
                className="w-10 h-10 object-contain rounded border p-0.5"
                style={{ borderColor: '#E3E8EE' }}
                referrerPolicy="no-referrer"
              />
            )}
            <div>
              <p className="font-bold text-sm text-[#0F1F3D]">{db.settings.schoolName}</p>
              <p className="text-[11px] text-[#4B5875]">{draft.fineReceiptHeaderNote}</p>
            </div>
          </div>
          <div className="flex justify-between font-mono-num">
            <span>Receipt #: LFR-1042</span>
            <span>Amount: PKR 60</span>
          </div>
          <p className="text-[10.5px] text-[#64748B] pt-1 border-t" style={{ borderColor: '#E3E8EE' }}>
            {draft.fineReceiptFooterNote}
          </p>
        </div>
      </div>
    </div>
  );
};
