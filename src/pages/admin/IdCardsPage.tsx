import React, { useState } from 'react';
import { Printer, Search, RefreshCw, Download, CreditCard } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { QRCodeBox, EmptyState } from '../../components/CommonUI';
import { PersonAvatar } from '../../components/Avatar';
import { formatClassSection, getActiveSectionsForClass } from '../../utils/sections';
import { exportIdCardsPDF } from '../../utils/pdfExporter';

const CARD_THEMES = {
  'Royal Violet': { header: '#5B3FA6', accent: '#7C5CFF', badge: '#EFEAFE' },
  Emerald: { header: '#2E8B68', accent: '#5FB992', badge: '#E8F6EF' },
  Navy: { header: '#1E2F5A', accent: '#3B5998', badge: '#EAF0FA' },
  Teal: { header: '#139A8A', accent: '#19B29F', badge: '#E4F5F3' },
} as const;

type ThemeName = keyof typeof CARD_THEMES;

export const IdCardsPage: React.FC = () => {
  const { db, currentAcademicYear, logActivity } = useSchool();
  const activeClasses = db.classes.filter((c) => !c.archived);

  const [classId, setClassId] = useState(activeClasses.find((c) => c.id === 'cls-8')?.id || activeClasses[0]?.id || '');
  const [section, setSection] = useState('All');
  const [search, setSearch] = useState('');
  const [themeName, setThemeName] = useState<ThemeName>('Emerald');
  const [appliedTheme, setAppliedTheme] = useState<ThemeName>('Emerald');
  const [side, setSide] = useState<'front' | 'back'>('front');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [generatedIds, setGeneratedIds] = useState<string[]>([]);

  const selectedClass = db.classes.find((c) => c.id === classId);
  const classSections = getActiveSectionsForClass(db, classId, currentAcademicYear?.id);
  const filteredStudents = db.students.filter((s) => {
    if (s.classId !== classId) return false;
    if (section !== 'All' && s.section !== section) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      if (!s.fullName.toLowerCase().includes(q) && !s.admissionNo.toLowerCase().includes(q)) {
        return false;
      }
    }
    return true;
  });

  const toggleAll = () => {
    if (selectedIds.length === filteredStudents.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredStudents.map((s) => s.id));
    }
  };

  const toggleOne = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleUpdateDesign = () => {
    setAppliedTheme(themeName);
  };

  const handleGenerate = () => {
    const target = selectedIds.length > 0 ? selectedIds : filteredStudents.slice(0, 6).map((s) => s.id);
    setGeneratedIds(target);
    logActivity('Student ID Cards Generated', `Generated ${target.length} QR-enabled ID cards (${appliedTheme})`);
  };

  const handlePrint = () => {
    if (generatedIds.length === 0) {
      const target = selectedIds.length > 0 ? selectedIds : filteredStudents.slice(0, 6).map((s) => s.id);
      setGeneratedIds(target);
    }
    requestAnimationFrame(() => {
      setTimeout(() => window.print(), 150);
    });
  };

  const handlePrintSingle = (studentId: string) => {
    setGeneratedIds([studentId]);
    const st = db.students.find((x) => x.id === studentId);
    if (st) {
      logActivity('Student ID Card Printed', `Opened print preview for ${st.fullName} (${st.admissionNo})`);
    }
    requestAnimationFrame(() => {
      setTimeout(() => window.print(), 150);
    });
  };

  const cardsToShow = db.students.filter((s) =>
    generatedIds.length > 0 ? generatedIds.includes(s.id) : filteredStudents.slice(0, 4).some((f) => f.id === s.id)
  );
  const palette = CARD_THEMES[appliedTheme];

  const handleDownloadPDF = () => {
    const targets = cardsToShow.length > 0 ? cardsToShow : filteredStudents.slice(0, 6);
    if (targets.length === 0) return;
    if (generatedIds.length === 0) {
      setGeneratedIds(targets.map((s) => s.id));
    }
    void exportIdCardsPDF({
      school: db.settings,
      students: targets,
      classes: db.classes,
      palette,
      academicYear: currentAcademicYear?.name || db.settings.academicSessionLabel,
    });
  };

  return (
    <div className="space-y-5">
      {/* Controls Bar */}
      <div className="surface-card p-5 space-y-4 no-print">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Class</label>
            <select
              value={classId}
              onChange={(e) => {
                setClassId(e.target.value);
                setSection('All');
                setSelectedIds([]);
              }}
              className="themed-input w-full px-3 py-2 text-xs"
            >
              {activeClasses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Section</label>
            <select
              value={section}
              onChange={(e) => setSection(e.target.value)}
              className="themed-input w-full px-3 py-2 text-xs"
            >
              <option value="All">All Sections</option>
              {classSections.map((sec) => (
                <option key={sec.id} value={sec.name}>
                  {formatClassSection(selectedClass?.name, sec.name)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Search Student</label>
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2"
                style={{ color: 'var(--text-secondary)' }}
              />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Name or admission no..."
                className="themed-input w-full pl-8 pr-3 py-2 text-xs"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Card Theme Colour</label>
            <select
              value={themeName}
              onChange={(e) => setThemeName(e.target.value as ThemeName)}
              className="themed-input w-full px-3 py-2 text-xs"
            >
              {(Object.keys(CARD_THEMES) as ThemeName[]).map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <button
              onClick={handleUpdateDesign}
              className="btn-secondary w-full px-3 py-2 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Update Card Design
            </button>
          </div>
        </div>

        <div
          className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div
            className="flex items-center gap-1.5 p-1 rounded-[10px] border"
            style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
          >
            <button
              onClick={() => setSide('front')}
              className="px-3 py-1 rounded-[8px] text-xs font-semibold transition-colors"
              style={
                side === 'front'
                  ? { backgroundColor: 'var(--btn-primary-bg)', color: '#FFFFFF' }
                  : { color: 'var(--text-secondary)' }
              }
            >
              Front Preview
            </button>
            <button
              onClick={() => setSide('back')}
              className="px-3 py-1 rounded-[8px] text-xs font-semibold transition-colors"
              style={
                side === 'back'
                  ? { backgroundColor: 'var(--btn-primary-bg)', color: '#FFFFFF' }
                  : { color: 'var(--text-secondary)' }
              }
            >
              Back Preview
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleGenerate}
              className="btn-primary px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <CreditCard className="w-3.5 h-3.5" />
              Generate ID Cards ({selectedIds.length || filteredStudents.length})
            </button>
            <button
              type="button"
              onClick={handleDownloadPDF}
              className="btn-secondary px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Download PDF
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="btn-secondary px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              Bulk Print A4
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Registered Students Checklist */}
        <div className="xl:col-span-5 surface-card p-4 no-print">
          <div className="flex items-center justify-between mb-3">
            <h3 className="section-title">Registered Students ({filteredStudents.length})</h3>
            <button
              onClick={toggleAll}
              className="text-xs font-semibold"
              style={{ color: 'var(--portal-accent)' }}
            >
              {selectedIds.length === filteredStudents.length ? 'Unselect All' : 'Select All'}
            </button>
          </div>
          {filteredStudents.length === 0 ? (
            <EmptyState title="No matching students" description="Adjust class or search filters." />
          ) : (
            <div className="max-h-[480px] overflow-y-auto divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {filteredStudents.map((s) => (
                <label
                  key={s.id}
                  className="flex items-center justify-between py-2.5 px-2 hover:bg-[#F9F9F7] cursor-pointer text-xs rounded-lg"
                >
                  <span className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(s.id)}
                      onChange={() => toggleOne(s.id)}
                    />
                    <PersonAvatar name={s.fullName} photoUrl={s.photoUrl} size="xs" />
                    <span>
                      <strong className="block" style={{ color: 'var(--text-main)' }}>
                        {s.fullName}
                      </strong>
                      <span className="font-mono-num" style={{ color: 'var(--text-secondary)' }}>
                        {s.admissionNo} · Roll {s.rollNo}
                      </span>
                    </span>
                  </span>
                  <span className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                    {formatClassSection(selectedClass?.name, s.section)}
                  </span>
                </label>
              ))}
            </div>
          )}
        </div>

        {/* ID Card Sheet Preview (A4 Print Grid) */}
        <div className="xl:col-span-7 print:col-span-12">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 print:grid-cols-2">
            {cardsToShow.map((s) => {
              const clsName = db.classes.find((c) => c.id === s.classId)?.name || '';
              const qrPayload = JSON.stringify({ adm: s.admissionNo, id: s.id });

              return (
                <div
                  key={s.id}
                  className="bg-white rounded-xl border overflow-hidden break-inside-avoid"
                  style={{ borderColor: 'var(--border-subtle)', boxShadow: 'var(--shadow-card)' }}
                >
                  {side === 'front' ? (
                    <div>
                      <div
                        className="p-3.5 text-white flex items-center gap-2.5"
                        style={{ backgroundColor: palette.header }}
                      >
                        <img
                          src={db.settings.logoUrl}
                          alt={db.settings.schoolName}
                          className="w-9 h-9 rounded-lg bg-white p-0.5 object-contain shrink-0"
                          referrerPolicy="no-referrer"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold leading-tight truncate">
                            {db.settings.schoolName}
                          </p>
                          <p className="text-[10px] text-white/85 truncate">{db.settings.tagline}</p>
                        </div>
                      </div>

                      <div className="p-4 flex items-center gap-3.5 bg-white">
                        {s.photoUrl ? (
                          <img
                            src={s.photoUrl}
                            alt={s.fullName}
                            className="w-16 h-20 rounded-lg object-cover object-top border shrink-0"
                            style={{ borderColor: 'var(--border-subtle)' }}
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="w-16 h-20 rounded-lg border shrink-0 flex items-center justify-center bg-[#F6F6F4]" style={{ borderColor: 'var(--border-subtle)' }}>
                            <PersonAvatar name={s.fullName} photoUrl="" size="md" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1 space-y-1 text-xs">
                          <p className="text-sm font-bold truncate" style={{ color: 'var(--text-main)' }}>
                            {s.fullName}
                          </p>
                          <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                            Class: <strong style={{ color: 'var(--text-main)' }}>{formatClassSection(clsName, s.section)}</strong> · Roll {s.rollNo}
                          </p>
                          <p className="text-[11px] font-mono-num" style={{ color: 'var(--text-secondary)' }}>
                            Adm #: <strong style={{ color: 'var(--text-main)' }}>{s.admissionNo}</strong>
                          </p>
                          <p className="text-[11px] truncate" style={{ color: 'var(--text-secondary)' }}>
                            Father: {s.fatherName}
                          </p>
                        </div>
                        <div className="shrink-0 flex flex-col items-center">
                          <QRCodeBox value={qrPayload} size={62} />
                          <span className="text-[9px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                            Gate QR
                          </span>
                        </div>
                      </div>

                      <div
                        className="px-4 py-2 border-t flex items-center justify-between text-[10px]"
                        style={{ backgroundColor: palette.badge, borderColor: 'var(--border-subtle)', color: 'var(--text-main)' }}
                      >
                        <span className="font-semibold">
                          Session {currentAcademicYear?.name || db.settings.academicSessionLabel}
                        </span>
                        <span className="italic font-semibold">
                          {db.settings.principalSignatureText} (Principal)
                        </span>
                      </div>
                    </div>
                  ) : (
                    /* Back Side */
                    <div className="p-4 space-y-2.5 text-xs min-h-[205px] flex flex-col justify-between bg-white">
                      <div
                        className="flex items-center justify-between border-b pb-2"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        <span className="font-bold" style={{ color: 'var(--text-main)' }}>
                          {db.settings.schoolName}
                        </span>
                        <span className="font-mono-num text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                          {s.admissionNo}
                        </span>
                      </div>
                      <div className="space-y-1 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                        <p>
                          <strong style={{ color: 'var(--text-main)' }}>Emergency:</strong> {s.emergencyContact}
                        </p>
                        <p>
                          <strong style={{ color: 'var(--text-main)' }}>Address:</strong> {s.address}
                        </p>
                        <p>
                          <strong style={{ color: 'var(--text-main)' }}>Medical Notes:</strong> {s.medicalNotes}
                        </p>
                      </div>
                      <div
                        className="pt-2 border-t flex items-center justify-between"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        <div className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                          <p>If found, please return to campus office:</p>
                          <p className="font-semibold" style={{ color: 'var(--text-main)' }}>
                            {db.settings.phone}
                          </p>
                        </div>
                        <QRCodeBox value={qrPayload} size={52} />
                      </div>
                    </div>
                  )}
                  <div
                    className="px-3 py-2 border-t flex items-center justify-end bg-[#F8FAFC] no-print"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <button
                      type="button"
                      onClick={() => handlePrintSingle(s.id)}
                      className="btn-secondary px-2.5 py-1 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Printer className="w-3 h-3" />
                      Print Card
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
