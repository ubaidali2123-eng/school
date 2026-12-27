import React, { useRef, useState } from 'react';
import { Award, Printer, Copy, Plus, Edit3, RefreshCw, Eye, Download } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { CertificateDesignStyle, CertificateTemplate, IssuedCertificate } from '../../types/school';
import { todayISO } from '../../utils/formatters';
import { Modal } from '../../components/CommonUI';
import { CertificateArtwork, CERTIFICATE_STYLE_OPTIONS } from '../../components/CertificateArtwork';
import { PersonAvatar } from '../../components/Avatar';
import { formatClassSection } from '../../utils/sections';
import { exportCertificatePDF } from '../../utils/pdfExporter';

export const CertificationModule: React.FC<{
  section: 'certificates' | 'templates';
  onSwitchSection?: (s: 'certificates' | 'templates') => void;
}> = ({ section, onSwitchSection }) => {
  const { db, setDb, currentAcademicYear, logActivity } = useSchool();
  const [selectedTemplateId, setSelectedTemplateId] = useState(db.certificateTemplates[0]?.id || '');
  const [studentId, setStudentId] = useState(db.students[0]?.id || '');
  const [teacherId, setTeacherId] = useState(db.teachers[0]?.id || '');
  const [remarks, setRemarks] = useState('Exemplary academic conduct and character.');
  const [replacingSerial, setReplacingSerial] = useState<string | null>(null);
  const [issueDateOverride, setIssueDateOverride] = useState(todayISO());
  const [previewTpl, setPreviewTpl] = useState<CertificateTemplate | null>(null);
  const [previewSize, setPreviewSize] = useState<'default' | CertificateTemplate['layout']>('default');
  const [tplFilter, setTplFilter] = useState<'All' | 'Students' | 'Teachers'>('All');
  const [certSizeMode, setCertSizeMode] = useState<'default' | CertificateTemplate['layout']>('default');
  const certContainerRef = useRef<HTMLDivElement>(null);
  const previewContainerRef = useRef<HTMLDivElement>(null);

  // Template editor modal
  const [tplModalOpen, setTplModalOpen] = useState(false);
  const [editingTpl, setEditingTpl] = useState<CertificateTemplate | null>(null);
  const [tplName, setTplName] = useState('');
  const [tplSubtitle, setTplSubtitle] = useState('');
  const [tplRole, setTplRole] = useState<'Students' | 'Teachers'>('Students');
  const [tplLayout, setTplLayout] = useState<CertificateTemplate['layout']>('A4 Landscape');
  const [tplStyle, setTplStyle] = useState<CertificateDesignStyle>('navy-gold-wave');
  const [tplColor, setTplColor] = useState('#13294B');
  const [tplBody, setTplBody] = useState('');

  const sampleStudent = db.students[0];
  const sampleClass = db.classes.find((c) => c.id === sampleStudent?.classId)?.name || 'Class 8';

  const formatBody = (tplText: string, stu = sampleStudent, cls = sampleClass) =>
    (tplText || '')
      .replace('{studentName}', stu?.fullName || 'Student Name')
      .replace('{fatherName}', stu?.fatherName || 'Father Name')
      .replace('{admissionNo}', stu?.admissionNo || 'ADM-001')
      .replace('{className}', formatClassSection(cls, stu?.section || 'A'))
      .replace('{schoolName}', db.settings.schoolName)
      .replace('{session}', currentAcademicYear?.name || db.settings.academicSessionLabel);

  if (section === 'templates') {
    const openEdit = (t: CertificateTemplate) => {
      setEditingTpl(t);
      setTplName(t.name);
      setTplSubtitle(t.subtitle || '');
      setTplRole(t.forRole);
      setTplLayout(t.layout);
      setTplStyle(t.designStyle || 'classic-crest');
      setTplColor(t.accentColor);
      setTplBody(t.bodyTemplate);
      setTplModalOpen(true);
    };

    const openNew = () => {
      setEditingTpl(null);
      setTplName('');
      setTplSubtitle('For Honorable Academic Achievement');
      setTplRole('Students');
      setTplLayout('A4 Landscape');
      setTplStyle('navy-gold-wave');
      setTplColor('#13294B');
      setTplBody('Awarded to {studentName} of {className} at {schoolName} for session {session}.');
      setTplModalOpen(true);
    };

    const saveTemplate = (e: React.FormEvent) => {
      e.preventDefault();
      if (!tplName.trim()) return;
      if (editingTpl) {
        setDb((prev) => ({
          ...prev,
          certificateTemplates: prev.certificateTemplates.map((t) =>
            t.id === editingTpl.id
              ? {
                  ...t,
                  name: tplName.trim(),
                  subtitle: tplSubtitle.trim() || undefined,
                  forRole: tplRole,
                  layout: tplLayout,
                  designStyle: tplStyle,
                  accentColor: tplColor,
                  bodyTemplate: tplBody,
                }
              : t
          ),
        }));
      } else {
        setDb((prev) => ({
          ...prev,
          certificateTemplates: [
            {
              id: `ct-${Date.now()}`,
              name: tplName.trim(),
              subtitle: tplSubtitle.trim() || undefined,
              forRole: tplRole,
              layout: tplLayout,
              designStyle: tplStyle,
              accentColor: tplColor,
              bodyTemplate: tplBody,
            },
            ...prev.certificateTemplates,
          ],
        }));
      }
      setTplModalOpen(false);
    };

    const visibleTemplates = db.certificateTemplates.filter(
      (t) => tplFilter === 'All' || t.forRole === tplFilter
    );

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="section-title">
              Certificate Templates ({visibleTemplates.length})
            </h2>
            <p className="text-[12px] text-[var(--text-secondary)]">
              Choose a designer template below or create your own. All certificates automatically use your school crest, name, and principal signature.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              {(['All', 'Students', 'Teachers'] as const).map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => setTplFilter(role)}
                  className={`px-3 py-1 text-xs font-semibold rounded-[8px] transition-colors ${
                    tplFilter === role ? 'btn-primary' : 'text-[var(--text-secondary)] hover:text-[var(--text-main)]'
                  }`}
                >
                  {role}
                </button>
              ))}
            </div>
            <button
              onClick={openNew}
              className="px-4 py-2 text-xs font-semibold btn-primary inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              New Template
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {visibleTemplates.map((tpl) => (
            <div key={tpl.id} className="surface-card p-4 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                {/* Designer Live Thumbnail */}
                <CertificateArtwork
                  compact
                  template={tpl}
                  schoolName={db.settings.schoolName}
                  logoUrl={db.settings.logoUrl}
                  tagline={db.settings.tagline}
                  address={db.settings.address}
                  registrationNumber={db.settings.registrationNumber}
                  principalName={db.settings.principalName}
                  principalSignatureText={db.settings.principalSignatureText}
                  principalSignatureImage={db.settings.principalSignatureImage}
                  recipientName={sampleStudent?.fullName || 'Student Name'}
                  bodyText={formatBody(tpl.bodyTemplate)}
                  serialNo="CERT-2026-0042"
                  issueDate={todayISO()}
                />

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-[var(--text-main)]">
                      For {tpl.forRole}
                    </span>
                    <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                      {tpl.layout}
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold text-[var(--text-main)]">{tpl.name}</h3>
                  <p className="text-xs text-[var(--text-secondary)] mt-1 line-clamp-2">{tpl.bodyTemplate}</p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-3 border-t border-[var(--border-subtle)]">
                <button
                  onClick={() => {
                    setSelectedTemplateId(tpl.id);
                    onSwitchSection?.('certificates');
                  }}
                  className="px-3 py-1.5 text-xs font-semibold btn-info"
                >
                  Use Template
                </button>
                  <button
                    onClick={() => {
                      setPreviewSize('default');
                      setPreviewTpl(tpl);
                    }}
                    className="px-2.5 py-1.5 text-xs font-semibold btn-secondary inline-flex items-center gap-1"
                  >
                    <Eye className="w-3 h-3" /> Preview
                  </button>
                  <button
                    onClick={() => openEdit(tpl)}
                    className="px-2.5 py-1.5 text-xs font-semibold btn-secondary inline-flex items-center gap-1"
                  >
                    <Edit3 className="w-3 h-3" /> Edit
                  </button>
                  <button
                    onClick={() =>
                      setDb((prev) => ({
                        ...prev,
                        certificateTemplates: [
                          ...prev.certificateTemplates,
                          { ...tpl, id: `ct-${Date.now()}`, name: `${tpl.name} (Copy)` },
                        ],
                      }))
                    }
                    className="px-2.5 py-1.5 text-xs font-semibold btn-secondary inline-flex items-center gap-1"
                  >
                    <Copy className="w-3 h-3" /> Duplicate
                  </button>
                </div>
              </div>
            ))}
        </div>

        {/* Full Live Preview Modal */}
        <Modal
          open={Boolean(previewTpl)}
          onClose={() => setPreviewTpl(null)}
          title={previewTpl?.name || 'Certificate Preview'}
          maxWidth="max-w-4xl"
        >
          {previewTpl && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-semibold text-[var(--text-secondary)]">Certificate Size:</span>
                  {(['default', '4x4 Square', 'A4 Landscape', 'A4 Portrait'] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setPreviewSize(sz)}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors ${
                        previewSize === sz ? 'btn-primary' : 'btn-secondary'
                      }`}
                    >
                      {sz === 'default' ? `Template (${previewTpl.layout})` : sz === '4x4 Square' ? '4×4 (4"×4")' : sz}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    exportCertificatePDF({
                      school: db.settings,
                      template: previewTpl,
                      sizeOverride: previewSize === 'default' ? previewTpl.layout : previewSize,
                      recipientName: sampleStudent?.fullName || 'Student Name',
                      bodyText: formatBody(previewTpl.bodyTemplate),
                      remarks: 'Exemplary academic conduct and character.',
                      serialNo: 'CERT-2026-0042',
                      admissionNo: sampleStudent?.admissionNo,
                      className: formatClassSection(sampleClass, sampleStudent?.section || 'A'),
                      academicYear: currentAcademicYear?.name || db.settings.academicSessionLabel,
                      issueDate: todayISO(),
                      containerEl: previewContainerRef.current,
                    })
                  }
                  className="px-3.5 py-1.5 text-xs font-semibold btn-success inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download PDF
                </button>
              </div>
              <div ref={previewContainerRef}>
                <CertificateArtwork
                  template={previewTpl}
                  sizeOverride={previewSize === 'default' ? undefined : previewSize}
                  schoolName={db.settings.schoolName}
                  logoUrl={db.settings.logoUrl}
                  tagline={db.settings.tagline}
                  address={db.settings.address}
                  registrationNumber={db.settings.registrationNumber}
                  principalName={db.settings.principalName}
                  principalSignatureText={db.settings.principalSignatureText}
                  principalSignatureImage={db.settings.principalSignatureImage}
                  recipientName={sampleStudent?.fullName || 'Student Name'}
                  bodyText={formatBody(previewTpl.bodyTemplate)}
                  remarks="Exemplary academic conduct and character."
                  serialNo="CERT-2026-0042"
                  admissionNo={sampleStudent?.admissionNo}
                  className={formatClassSection(sampleClass, sampleStudent?.section || 'A')}
                  academicYear={currentAcademicYear?.name || db.settings.academicSessionLabel}
                  issueDate={todayISO()}
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewTpl(null)}
                  className="px-4 py-2 text-xs font-semibold btn-secondary"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTemplateId(previewTpl.id);
                    if (previewSize !== 'default') setCertSizeMode(previewSize);
                    setPreviewTpl(null);
                    onSwitchSection?.('certificates');
                  }}
                  className="px-4 py-2 text-xs font-semibold btn-primary"
                >
                  Use This Template
                </button>
              </div>
            </div>
          )}
        </Modal>

        {/* Edit / Create Template Modal */}
        <Modal
          open={tplModalOpen}
          onClose={() => setTplModalOpen(false)}
          title={editingTpl ? 'Edit Certificate Template' : 'New Certificate Template'}
        >
          <form onSubmit={saveTemplate} className="space-y-3">
            <div>
              <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">Template Name</label>
              <input
                required
                value={tplName}
                onChange={(e) => setTplName(e.target.value)}
                placeholder="e.g., Certificate of Achievement"
                className="w-full px-3 py-2 text-sm themed-input"
              />
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">Subtitle / Citation Label</label>
              <input
                value={tplSubtitle}
                onChange={(e) => setTplSubtitle(e.target.value)}
                placeholder="e.g., For Honorable Academic Achievement"
                className="w-full px-3 py-2 text-sm themed-input"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">Design Style</label>
                <select
                  value={tplStyle}
                  onChange={(e) => setTplStyle(e.target.value as CertificateDesignStyle)}
                  className="w-full px-2.5 py-2 text-sm themed-input"
                >
                  {CERTIFICATE_STYLE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">Audience</label>
                <select
                  value={tplRole}
                  onChange={(e) => setTplRole(e.target.value as 'Students' | 'Teachers')}
                  className="w-full px-2.5 py-2 text-sm themed-input"
                >
                  <option value="Students">Students</option>
                  <option value="Teachers">Teachers</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">Page Layout / Size</label>
                <select
                  value={tplLayout}
                  onChange={(e) => setTplLayout(e.target.value as CertificateTemplate['layout'])}
                  className="w-full px-2.5 py-2 text-sm themed-input"
                >
                  <option value="A4 Portrait">A4 Portrait</option>
                  <option value="A4 Landscape">A4 Landscape</option>
                  <option value="4x4 Square">4×4 (4&quot; × 4&quot; Square)</option>
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">Accent Color</label>
                <input
                  type="color"
                  value={tplColor}
                  onChange={(e) => setTplColor(e.target.value)}
                  className="w-full h-10 rounded-[10px] border border-[var(--border-subtle)] bg-white p-1"
                />
              </div>
            </div>
            <div>
              <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">Certificate Text</label>
              <textarea
                rows={4}
                value={tplBody}
                onChange={(e) => setTplBody(e.target.value)}
                className="w-full px-3 py-2 text-sm themed-input"
              />
              <p className="text-[11px] text-[var(--text-secondary)] mt-1">
                Placeholders: {'{studentName}'}, {'{fatherName}'}, {'{admissionNo}'}, {'{className}'}, {'{schoolName}'}, {'{session}'}
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setTplModalOpen(false)} className="px-4 py-2 text-xs font-semibold btn-secondary">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 text-xs font-semibold btn-primary">
                Save Template
              </button>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  // Certificates Generator & Register (Students & Teachers)
  const tpl = db.certificateTemplates.find((t) => t.id === selectedTemplateId) || db.certificateTemplates[0];
  const isTeacherTpl = tpl?.forRole === 'Teachers';
  const student = db.students.find((s) => s.id === studentId) || db.students[0];
  const teacher = db.teachers.find((t) => t.id === teacherId) || db.teachers[0];
  const clsName = isTeacherTpl
    ? teacher?.department || 'Faculty'
    : db.classes.find((c) => c.id === student?.classId)?.name || '';
  const serialPreview = replacingSerial || `CERT-2026-${String(42 + db.issuedCertificates.length).padStart(4, '0')}`;
  const effectiveLayout: CertificateTemplate['layout'] =
    certSizeMode === 'default' ? tpl?.layout || 'A4 Landscape' : certSizeMode;
  const is4x4 = effectiveLayout === '4x4 Square';
  const isLandscape = effectiveLayout === 'A4 Landscape';

  const renderedText = isTeacherTpl && teacher
    ? (tpl?.bodyTemplate || '')
        .replace('{studentName}', teacher.fullName)
        .replace('{fatherName}', teacher.designation)
        .replace('{admissionNo}', teacher.employeeId)
        .replace('{className}', teacher.department)
        .replace('{schoolName}', db.settings.schoolName)
        .replace('{session}', currentAcademicYear?.name || db.settings.academicSessionLabel)
    : formatBody(tpl?.bodyTemplate || '', student, clsName);

  const recipientId = isTeacherTpl ? teacher?.id || '' : student?.id || '';
  const recipientName = isTeacherTpl ? teacher?.fullName || '' : student?.fullName || '';
  const recipientPhoto = isTeacherTpl ? teacher?.photoUrl : student?.photoUrl;
  const recipientCode = isTeacherTpl ? teacher?.employeeId : student?.admissionNo;
  const recipientClass = isTeacherTpl
    ? teacher?.designation || 'Faculty'
    : formatClassSection(clsName, student?.section);

  const handleIssueCertificate = () => {
    if (!recipientId || !tpl) return;
    if (replacingSerial) {
      setDb((prev) => ({
        ...prev,
        issuedCertificates: prev.issuedCertificates.map((ic) =>
          ic.serialNo === replacingSerial
            ? {
                ...ic,
                templateId: tpl.id,
                templateName: tpl.name,
                studentId: recipientId,
                studentName: recipientName,
                className: recipientClass,
                issuedDate: issueDateOverride,
                remarks,
              }
            : ic
        ),
      }));
      logActivity('Certificate Replaced', `Replaced ${replacingSerial} (${tpl.name}) for ${recipientName}`);
      setReplacingSerial(null);
      return;
    }

    setDb((prev) => ({
      ...prev,
      issuedCertificates: [
        {
          id: `ic-${Date.now()}`,
          serialNo: serialPreview,
          templateId: tpl.id,
          templateName: tpl.name,
          studentId: recipientId,
          studentName: recipientName,
          className: recipientClass,
          issuedDate: issueDateOverride,
          remarks,
        },
        ...prev.issuedCertificates,
      ],
    }));
    logActivity('Certificate Issued', `Issued ${tpl.name} (${serialPreview}) to ${recipientName}`);
  };

  const handleLoadForReplacement = (ic: IssuedCertificate) => {
    setSelectedTemplateId(ic.templateId);
    if (db.teachers.some((t) => t.id === ic.studentId)) {
      setTeacherId(ic.studentId);
    } else {
      setStudentId(ic.studentId);
    }
    setRemarks(ic.remarks || '');
    setIssueDateOverride(ic.issuedDate);
    setReplacingSerial(ic.serialNo);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 surface-card p-5 space-y-3 h-fit no-print">
          <div className="flex items-center justify-between gap-2">
            <h3 className="section-title flex items-center gap-2">
              <Award className="w-4 h-4 text-[var(--portal-accent)]" />
              {replacingSerial ? 'Replace Certificate' : 'Generate Certificate'}
            </h3>
            {replacingSerial && (
              <button
                type="button"
                onClick={() => {
                  setReplacingSerial(null);
                  setIssueDateOverride(todayISO());
                }}
                className="text-xs font-semibold text-[var(--status-info)] hover:underline"
              >
                New Serial
              </button>
            )}
          </div>

          {replacingSerial && (
            <div className="px-3 py-2 rounded-[10px] text-xs font-medium badge-info tabular-nums">
              Editing replacement for serial <strong>{replacingSerial}</strong>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-[12px] font-medium text-[var(--text-secondary)]">Certificate Template</label>
              {onSwitchSection && (
                <button
                  type="button"
                  onClick={() => onSwitchSection('templates')}
                  className="text-[11px] font-semibold text-[var(--portal-accent)] hover:underline"
                >
                  Browse Gallery
                </button>
              )}
            </div>
            <select
              value={selectedTemplateId}
              onChange={(e) => setSelectedTemplateId(e.target.value)}
              className="w-full px-3 py-2 text-sm themed-input"
            >
              {db.certificateTemplates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.layout})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
              {isTeacherTpl ? 'Teacher' : 'Student'}
            </label>
            <div className="flex items-center gap-2.5">
              <PersonAvatar name={recipientName || 'Recipient'} photoUrl={recipientPhoto} size="sm" />
              {isTeacherTpl ? (
                <select
                  value={teacherId}
                  onChange={(e) => setTeacherId(e.target.value)}
                  className="flex-1 px-3 py-2 text-sm themed-input"
                >
                  {db.teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.fullName} ({t.employeeId})
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  className="flex-1 px-3 py-2 text-sm themed-input"
                >
                  {db.students.map((s) => {
                    const sCls = db.classes.find((c) => c.id === s.classId)?.name;
                    return (
                      <option key={s.id} value={s.id}>
                        {s.fullName} · {formatClassSection(sCls, s.section)} ({s.admissionNo})
                      </option>
                    );
                  })}
                </select>
              )}
            </div>
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">Certificate Size</label>
            <select
              value={certSizeMode}
              onChange={(e) => setCertSizeMode(e.target.value as 'default' | CertificateTemplate['layout'])}
              className="w-full px-3 py-2 text-sm themed-input"
            >
              <option value="default">Template Default ({tpl?.layout || 'A4 Landscape'})</option>
              <option value="4x4 Square">4×4 (4&quot; × 4&quot; Square Certificate)</option>
              <option value="A4 Landscape">A4 Landscape</option>
              <option value="A4 Portrait">A4 Portrait</option>
            </select>
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">Date of Issue</label>
            <input
              type="date"
              value={issueDateOverride}
              onChange={(e) => setIssueDateOverride(e.target.value)}
              className="w-full px-3 py-2 text-sm themed-input tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">Remarks / Citation</label>
            <textarea
              rows={2}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              className="w-full px-3 py-2 text-sm themed-input"
            />
          </div>
          <div className="flex flex-wrap gap-2 pt-2">
            <button onClick={handleIssueCertificate} className="flex-1 py-2 text-xs font-semibold btn-primary">
              {replacingSerial ? 'Save Replacement' : 'Issue & Log'}
            </button>
            <button
              type="button"
              onClick={() => {
                if (!tpl) return;
                exportCertificatePDF({
                  school: db.settings,
                  template: tpl,
                  sizeOverride: effectiveLayout,
                  recipientName,
                  bodyText: renderedText,
                  remarks,
                  serialNo: serialPreview,
                  admissionNo: recipientCode,
                  className: recipientClass,
                  academicYear: currentAcademicYear?.name || db.settings.academicSessionLabel,
                  issueDate: issueDateOverride,
                  containerEl: certContainerRef.current,
                });
                logActivity('Certificate PDF Downloaded', `Downloaded ${serialPreview} (${effectiveLayout}) PDF`);
              }}
              className="px-3.5 py-2 text-xs font-semibold btn-success inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Download PDF
            </button>
            <button onClick={() => window.print()} className="px-3 py-2 text-xs font-semibold btn-secondary inline-flex items-center gap-1">
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
          </div>
        </div>

        {/* Certificate Live Preview */}
        <div className="lg:col-span-8 flex justify-center">
          {is4x4 && (
            <style>{`@media print { @page { size: 4in 4in; margin: 0; } }`}</style>
          )}
          <div ref={certContainerRef} className={`w-full ${is4x4 ? 'max-w-[430px]' : isLandscape ? 'max-w-3xl' : 'max-w-xl'}`}>
            {tpl && (
              <CertificateArtwork
                template={tpl}
                sizeOverride={effectiveLayout}
                schoolName={db.settings.schoolName}
                logoUrl={db.settings.logoUrl}
                tagline={db.settings.tagline}
                address={db.settings.address}
                registrationNumber={db.settings.registrationNumber}
                principalName={db.settings.principalName}
                principalSignatureText={db.settings.principalSignatureText}
                principalSignatureImage={db.settings.principalSignatureImage}
                recipientName={recipientName}
                bodyText={renderedText}
                remarks={remarks}
                serialNo={serialPreview}
                admissionNo={recipientCode}
                className={recipientClass}
                academicYear={currentAcademicYear?.name || db.settings.academicSessionLabel}
                issueDate={issueDateOverride}
              />
            )}
          </div>
        </div>
      </div>

      {/* Register of Issued Certificates */}
      <div className="surface-card p-5 no-print">
        <h3 className="section-title mb-3">Register of Issued Certificates ({db.issuedCertificates.length})</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="table-header-row text-left">
                <th className="py-2.5 px-3">Serial #</th>
                <th className="py-2.5 px-3">Certificate</th>
                <th className="py-2.5 px-3">Recipient</th>
                <th className="py-2.5 px-3">Class / Role</th>
                <th className="py-2.5 px-3">Issued Date</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {db.issuedCertificates.map((ic) => {
                const rowTpl = db.certificateTemplates.find((t) => t.id === ic.templateId) || tpl;
                return (
                  <tr key={ic.id} className="table-body-row">
                    <td className="py-2.5 px-3 tabular-nums text-[var(--text-secondary)] whitespace-nowrap">{ic.serialNo}</td>
                    <td className="py-2.5 px-3 font-semibold text-[var(--text-main)]">{ic.templateName}</td>
                    <td className="py-2.5 px-3 text-[var(--text-main)] max-w-[200px] truncate" title={ic.studentName}>
                      {ic.studentName}
                    </td>
                    <td className="py-2.5 px-3 text-[var(--text-secondary)] whitespace-nowrap">{ic.className}</td>
                    <td className="py-2.5 px-3 tabular-nums text-[var(--text-secondary)] whitespace-nowrap">{ic.issuedDate}</td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap space-x-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          if (!rowTpl) return;
                          exportCertificatePDF({
                            school: db.settings,
                            template: rowTpl,
                            sizeOverride: certSizeMode === 'default' ? rowTpl.layout : certSizeMode,
                            recipientName: ic.studentName,
                            bodyText: formatBody(rowTpl.bodyTemplate),
                            remarks: ic.remarks,
                            serialNo: ic.serialNo,
                            className: ic.className,
                            academicYear: currentAcademicYear?.name || db.settings.academicSessionLabel,
                            issueDate: ic.issuedDate,
                          });
                        }}
                        className="px-2.5 py-1 text-xs font-semibold btn-success inline-flex items-center gap-1"
                      >
                        <Download className="w-3 h-3" />
                        PDF
                      </button>
                      <button
                        onClick={() => handleLoadForReplacement(ic)}
                        className="px-2.5 py-1 text-xs font-semibold btn-secondary inline-flex items-center gap-1"
                      >
                        <RefreshCw className="w-3 h-3" />
                        Replace
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
