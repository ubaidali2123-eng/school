import React, { useState, useEffect } from 'react';
import {
  Building2,
  CalendarRange,
  Shield,
  Download,
  Upload,
  RotateCcw,
  Plus,
  Trash2,
  CheckCircle2,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { PermissionKey, AdminSubRole, AcademicYear } from '../../types/school';
import { EmptyState } from '../../components/CommonUI';
import { formatClassSection, getActiveSectionsForClass } from '../../utils/sections';
import { DEFAULT_MISSED_SCAN_SETTINGS, ensureMissedScanSeed } from '../../data/missedScanData';
import { ConsentAndDataLockCards } from '../../shared/missed-scan/MissedScanModule';

export type SettingsTab =
  | 'school'
  | 'academic-years'
  | 'classes-subjects'
  | 'users-roles'
  | 'notifications'
  | 'fees-fines'
  | 'backup-restore'
  | 'activity-log'
  | 'privacy';

const ALL_PERMISSIONS: { key: PermissionKey; label: string }[] = [
  { key: 'view_home', label: 'View Home Dashboard' },
  { key: 'manage_students', label: 'Manage Students & ID Cards' },
  { key: 'manage_attendance', label: 'Mark & Report Attendance' },
  { key: 'gate_scan', label: 'Gate Scan Attendance' },
  { key: 'face_enrollment', label: 'Face Enrollment' },
  { key: 'manage_teachers', label: 'Teachers Profile & Meetings' },
  { key: 'approve_leave', label: 'Approve Leaves' },
  { key: 'manage_fees', label: 'Fees & Challans (PKR)' },
  { key: 'manage_academics', label: 'Timetable & Academics' },
  { key: 'manage_exams', label: 'Exams, Results & Papers' },
  { key: 'manage_communication', label: 'Notices & Parent Comm' },
  { key: 'manage_social', label: 'Social Media Posts' },
  { key: 'manage_certificates', label: 'Certificates & Templates' },
  { key: 'manage_payroll', label: 'Payroll & Salary Setup' },
  { key: 'manage_inventory', label: 'Inventory & Stock' },
  { key: 'manage_library', label: 'Library Management' },
  { key: 'manage_whatsapp', label: 'WhatsApp Messages (Demo)' },
  { key: 'view_reports', label: 'Reports & Analysis' },
  { key: 'manage_settings', label: 'System Settings' },
];

export const SettingsPage: React.FC<{ initialTab?: string }> = ({ initialTab }) => {
  const { db, setDb, logActivity, resetDemoData, restoreFromJson } = useSchool();
  const [tab, setTab] = useState<SettingsTab>((initialTab as SettingsTab) || 'school');
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    if (initialTab) setTab(initialTab as SettingsTab);
  }, [initialTab]);

  useEffect(() => {
    setDb((prev) => ensureMissedScanSeed(prev));
  }, [setDb]);

  const ms = db.missedScanSettings || DEFAULT_MISSED_SCAN_SETTINGS;
  const updateMs = (patch: Partial<typeof ms>) =>
    setDb((p) => ({
      ...p,
      missedScanSettings: { ...(p.missedScanSettings || DEFAULT_MISSED_SCAN_SETTINGS), ...patch },
    }));
  const weekDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  // Academic year form
  const [ayName, setAyName] = useState('2027-2028');
  const [ayStart, setAyStart] = useState('2027-04-01');
  const [ayEnd, setAyEnd] = useState('2028-03-31');
  const [editingAyId, setEditingAyId] = useState<string | null>(null);

  // Add role user
  const [newUserName, setNewUserName] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newUserRole, setNewUserRole] = useState<AdminSubRole>('Clerk');

  const notifySaved = (msg: string) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(''), 3000);
  };

  const tabs: { id: SettingsTab; label: string }[] = [
    { id: 'school', label: 'School Settings' },
    { id: 'academic-years', label: 'Academic Years' },
    { id: 'classes-subjects', label: 'Classes & Subjects' },
    { id: 'users-roles', label: 'Users & Roles' },
    { id: 'notifications', label: 'Notification & Gate' },
    { id: 'fees-fines', label: 'Fee & Fine Rules' },
    { id: 'backup-restore', label: 'Backup & Restore' },
    { id: 'activity-log', label: 'Activity Log' },
    { id: 'privacy', label: 'Privacy & Consent' },
  ];

  const handleSaveAcademicYear = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ayName.trim()) return;
    if (editingAyId) {
      setDb((prev) => ({
        ...prev,
        academicYears: prev.academicYears.map((y) =>
          y.id === editingAyId ? { ...y, name: ayName.trim(), startDate: ayStart, endDate: ayEnd } : y
        ),
      }));
      setEditingAyId(null);
      notifySaved('Academic year updated.');
    } else {
      const makeCurrent = db.academicYears.length === 0;
      const newAy: AcademicYear = {
        id: `ay-${Date.now()}`,
        name: ayName.trim(),
        startDate: ayStart,
        endDate: ayEnd,
        isCurrent: makeCurrent,
      };
      setDb((prev) => ({
        ...prev,
        academicYears: [...prev.academicYears, newAy],
        settings: makeCurrent ? { ...prev.settings, academicSessionLabel: newAy.name } : prev.settings,
      }));
      logActivity('Academic Year Created', `Added academic year ${newAy.name}`);
      notifySaved(`Academic year ${newAy.name} created.`);
    }
  };

  const setCurrentYear = (id: string) => {
    const target = db.academicYears.find((y) => y.id === id);
    if (!target) return;
    setDb((prev) => ({
      ...prev,
      academicYears: prev.academicYears.map((y) => ({ ...y, isCurrent: y.id === id })),
      settings: { ...prev.settings, academicSessionLabel: target.name },
    }));
    logActivity('Current Academic Year Changed', `Active session switched to ${target.name}`);
    notifySaved(`Current academic year set to ${target.name}.`);
  };

  const handleBackupDownload = () => {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `school_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRestoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const res = restoreFromJson(reader.result);
        notifySaved(res.ok ? 'Database restored from backup.' : res.error || 'Restore failed.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-5">
      {/* Horizontal Settings Sub-nav */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2 rounded-[10px] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              tab === t.id
                ? 'bg-[var(--btn-primary-bg)] text-white'
                : 'bg-white border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-main)]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {savedNotice && (
        <div className="rounded-[12px] border border-[var(--status-success)]/30 bg-[var(--status-success-soft)] px-4 py-2.5 text-xs font-semibold text-[var(--status-success)] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          {savedNotice}
        </div>
      )}

      {/* 1. SCHOOL SETTINGS (Single Source of Truth) */}
      {tab === 'school' && (
        <div className="surface-card p-6 space-y-5 max-w-4xl">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
            <div>
              <h2 className="section-title flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[var(--portal-accent)]" />
                School Settings (Institutional Profile &amp; Certificate Branding)
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Single source of truth synced across Login, Sidebar, Vouchers, Certificates, ID Cards, and Social Posts.
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <img src={db.settings.logoUrl} alt={db.settings.schoolName} className="w-12 h-12 rounded-[10px] border border-[var(--border-subtle)] object-contain p-1 bg-white" referrerPolicy="no-referrer" />
              <label className="px-3 py-1.5 text-xs font-semibold btn-secondary cursor-pointer inline-flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5" />
                Upload Logo
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const r = new FileReader();
                    r.onload = () => {
                      if (typeof r.result === 'string') {
                        setDb((p) => ({ ...p, settings: { ...p.settings, logoUrl: r.result as string } }));
                        notifySaved('School crest updated everywhere.');
                      }
                    };
                    r.readAsDataURL(f);
                  }}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  setDb((p) => ({ ...p, settings: { ...p.settings, logoUrl: '/src/assets/images/school_logo.png' } }));
                  notifySaved('School logo reset to default.');
                }}
                className="px-2.5 py-1.5 rounded-[10px] text-xs font-semibold text-[var(--status-danger)] hover:bg-[var(--status-danger-soft)]"
              >
                Remove
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-main)] mb-1">School Name</label>
              <input
                value={db.settings.schoolName}
                onChange={(e) => setDb((p) => ({ ...p, settings: { ...p.settings, schoolName: e.target.value } }))}
                className="w-full px-3 py-2 themed-input"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-main)] mb-1">Registration Number</label>
              <input
                value={db.settings.registrationNumber}
                onChange={(e) => setDb((p) => ({ ...p, settings: { ...p.settings, registrationNumber: e.target.value } }))}
                className="w-full px-3 py-2 themed-input font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-main)] mb-1">Principal / Signatory Name</label>
              <input
                value={db.settings.principalName}
                onChange={(e) => setDb((p) => ({ ...p, settings: { ...p.settings, principalName: e.target.value } }))}
                className="w-full px-3 py-2 themed-input"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-main)] mb-1">Principal Signature Label</label>
              <input
                value={db.settings.principalSignatureText}
                onChange={(e) => setDb((p) => ({ ...p, settings: { ...p.settings, principalSignatureText: e.target.value } }))}
                className="w-full px-3 py-2 themed-input"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-main)] mb-1">Tagline / Motto</label>
              <input
                value={db.settings.tagline}
                onChange={(e) => setDb((p) => ({ ...p, settings: { ...p.settings, tagline: e.target.value } }))}
                className="w-full px-3 py-2 themed-input"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-main)] mb-1">Phone</label>
              <input
                value={db.settings.phone}
                onChange={(e) => setDb((p) => ({ ...p, settings: { ...p.settings, phone: e.target.value } }))}
                className="w-full px-3 py-2 themed-input"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-main)] mb-1">Official Email</label>
              <input
                value={db.settings.email}
                onChange={(e) => setDb((p) => ({ ...p, settings: { ...p.settings, email: e.target.value } }))}
                className="w-full px-3 py-2 themed-input"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-main)] mb-1">Address</label>
              <input
                value={db.settings.address}
                onChange={(e) => setDb((p) => ({ ...p, settings: { ...p.settings, address: e.target.value } }))}
                className="w-full px-3 py-2 themed-input"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-main)] mb-1">Low-Stock Alert Threshold</label>
              <input
                type="number"
                value={db.settings.lowStockThreshold}
                onChange={(e) => setDb((p) => ({ ...p, settings: { ...p.settings, lowStockThreshold: Number(e.target.value) } }))}
                className="w-full px-3 py-2 themed-input font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-main)] mb-1">Currency (Fixed)</label>
              <input disabled value="PKR (Pakistani Rupee)" className="w-full px-3 py-2 themed-input bg-[var(--bg-subtle)] text-[var(--text-secondary)]" />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              onClick={() => {
                logActivity('School Settings Updated', `Updated institutional profile for ${db.settings.schoolName}`);
                notifySaved('School settings saved and synced globally.');
              }}
              className="px-4 py-2 text-xs font-semibold btn-primary"
            >
              Save Institutional Profile
            </button>
          </div>
        </div>
      )}

      {/* 2. ACADEMIC YEARS */}
      {tab === 'academic-years' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleSaveAcademicYear} className="lg:col-span-4 surface-card p-5 space-y-3 h-fit">
            <h3 className="text-base font-semibold text-[var(--text-main)] flex items-center gap-2">
              <CalendarRange className="w-4 h-4 text-[var(--portal-accent)]" />
              {editingAyId ? 'Edit Academic Year' : 'Add Academic Year'}
            </h3>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-main)] mb-1">Session Label (e.g. 2026-2027)</label>
              <input required value={ayName} onChange={(e) => setAyName(e.target.value)} className="w-full px-3 py-2 text-sm themed-input font-mono-num" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-main)] mb-1">Start Date</label>
              <input type="date" required value={ayStart} onChange={(e) => setAyStart(e.target.value)} className="w-full px-3 py-2 text-sm themed-input" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-main)] mb-1">End Date</label>
              <input type="date" required value={ayEnd} onChange={(e) => setAyEnd(e.target.value)} className="w-full px-3 py-2 text-sm themed-input" />
            </div>
            <button type="submit" className="w-full py-2.5 text-xs font-semibold btn-primary">
              {editingAyId ? 'Update Year' : 'Create academic year'}
            </button>
          </form>

          <div className="lg:col-span-8 space-y-3">
            {db.academicYears.length === 0 ? (
              <EmptyState
                title="No academic years configured"
                description="Create an academic year (e.g. 2026-2027) so leave, fees, exams, and attendance work properly."
              />
            ) : (
              db.academicYears.map((ay) => (
                <div key={ay.id} className="surface-card p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-base font-bold font-mono-num text-[var(--text-main)]">{ay.name}</span>
                      {ay.isCurrent && (
                        <span className="px-2 py-0.5 rounded-full text-xs font-semibold badge-success">Current Session</span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] font-mono-num">
                      {ay.startDate} to {ay.endDate}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {!ay.isCurrent && (
                      <button
                        onClick={() => setCurrentYear(ay.id)}
                        className="px-3 py-1.5 text-xs font-semibold btn-primary"
                      >
                        Set Current
                      </button>
                    )}
                    <button
                      onClick={() => {
                        setEditingAyId(ay.id);
                        setAyName(ay.name);
                        setAyStart(ay.startDate);
                        setAyEnd(ay.endDate);
                      }}
                      className="px-3 py-1.5 text-xs font-semibold btn-secondary"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() =>
                        setDb((prev) => ({
                          ...prev,
                          academicYears: prev.academicYears.filter((x) => x.id !== ay.id),
                        }))
                      }
                      className="p-1.5 rounded-[8px] text-[var(--status-danger)] hover:bg-[var(--status-danger-soft)]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 3. CLASSES & SUBJECTS QUICK SUMMARY */}
      {tab === 'classes-subjects' && (
        <div className="surface-card p-5 space-y-3">
          <h3 className="text-base font-semibold text-[var(--text-main)]">Configured Classes, Sections &amp; Subjects</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {db.classes
              .filter((c) => !c.archived)
              .slice()
              .sort((a, b) => a.order - b.order)
              .map((c) => {
                const secs = getActiveSectionsForClass(db, c.id);
                return (
                  <div key={c.id} className="p-3.5 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs space-y-1">
                    <p className="font-semibold text-sm text-[var(--text-main)]">
                      {c.name} ({secs.length ? secs.map((s) => formatClassSection(c.name, s.name)).join(', ') : 'No sections yet'})
                    </p>
                    <p className="text-[var(--text-secondary)]">Subjects: {c.subjects.map((s) => s.subjectName).join(', ') || 'Default Core'}</p>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* 4. USERS & ROLES (RBAC) */}
      {tab === 'users-roles' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newUserName.trim() || !newUsername.trim()) return;
              setDb((prev) => ({
                ...prev,
                roleUsers: [
                  ...prev.roleUsers,
                  {
                    id: `usr-${Date.now()}`,
                    name: newUserName.trim(),
                    email: `${newUsername.trim()}@campus.edu.pk`,
                    username: newUsername.trim(),
                    password: 'user123',
                    role: newUserRole,
                    active: true,
                    permissions: ['view_home'],
                  },
                ],
              }));
              setNewUserName('');
              setNewUsername('');
              notifySaved('Role user created.');
            }}
            className="surface-card p-4 flex flex-wrap gap-2 items-center"
          >
            <input required value={newUserName} onChange={(e) => setNewUserName(e.target.value)} placeholder="Full Name" className="px-3 py-2 text-xs themed-input" />
            <input required value={newUsername} onChange={(e) => setNewUsername(e.target.value)} placeholder="Username" className="px-3 py-2 text-xs themed-input" />
            <select value={newUserRole} onChange={(e) => setNewUserRole(e.target.value as AdminSubRole)} className="px-3 py-2 text-xs themed-input">
              {(['Principal', 'Admin', 'Accountant', 'Clerk', 'Librarian'] as AdminSubRole[]).map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
            <button type="submit" className="px-4 py-2 text-xs font-semibold btn-primary inline-flex items-center gap-1">
              <Plus className="w-3.5 h-3.5" /> Add Staff User
            </button>
          </form>

          <div className="space-y-4">
            {db.roleUsers.map((u) => (
              <div key={u.id} className="surface-card p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-semibold text-[var(--text-main)] flex items-center gap-2">
                      <Shield className="w-4 h-4 text-[var(--portal-accent)]" />
                      {u.name} · <span className="text-[var(--portal-accent)]">{u.role}</span>
                    </h4>
                    <p className="text-xs text-[var(--text-secondary)] font-mono">
                      Login: {u.username} / Password: {u.password}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-[11px] text-[var(--text-main)]">
                  {ALL_PERMISSIONS.map((perm) => {
                    const has = u.permissions.includes(perm.key);
                    return (
                      <label key={perm.key} className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={has}
                          onChange={() =>
                            setDb((prev) => ({
                              ...prev,
                              roleUsers: prev.roleUsers.map((x) =>
                                x.id === u.id
                                  ? {
                                      ...x,
                                      permissions: has
                                        ? x.permissions.filter((p) => p !== perm.key)
                                        : [...x.permissions, perm.key],
                                    }
                                  : x
                              ),
                            }))
                          }
                        />
                        <span className="truncate">{perm.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. NOTIFICATIONS & GATE */}
      {tab === 'notifications' && (
        <div className="space-y-5 max-w-4xl">
          <div className="surface-card p-6 space-y-4">
            <h3 className="section-title">Gate Scan &amp; Alert Templates</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-medium text-[var(--text-secondary)] mb-1">Late After Time</label>
                <input type="time" value={db.gateSettings.lateAfterTime} onChange={(e) => setDb((p) => ({ ...p, gateSettings: { ...p.gateSettings, lateAfterTime: e.target.value } }))} className="w-full px-3 py-2 themed-input" />
              </div>
              <div>
                <label className="block font-medium text-[var(--text-secondary)] mb-1">Missing-Scan Cut-Off</label>
                <input type="time" value={db.gateSettings.absentCutoffTime} onChange={(e) => setDb((p) => ({ ...p, gateSettings: { ...p.gateSettings, absentCutoffTime: e.target.value } }))} className="w-full px-3 py-2 themed-input" />
              </div>
              <div>
                <label className="block font-medium text-[var(--text-secondary)] mb-1">Chhutti / Exit Time</label>
                <input type="time" value={db.gateSettings.departureAfterTime || '13:30'} onChange={(e) => setDb((p) => ({ ...p, gateSettings: { ...p.gateSettings, departureAfterTime: e.target.value } }))} className="w-full px-3 py-2 themed-input" />
              </div>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-[var(--text-secondary)] mb-1">English Arrival Template</label>
                <input value={db.gateSettings.arrivalTemplateEn} onChange={(e) => setDb((p) => ({ ...p, gateSettings: { ...p.gateSettings, arrivalTemplateEn: e.target.value } }))} className="w-full px-3 py-2 themed-input" />
              </div>
              <div>
                <label className="block font-medium text-[var(--text-secondary)] mb-1">Urdu Arrival Template</label>
                <input dir="rtl" value={db.gateSettings.arrivalTemplateUr} onChange={(e) => setDb((p) => ({ ...p, gateSettings: { ...p.gateSettings, arrivalTemplateUr: e.target.value } }))} className="w-full px-3 py-2 themed-input font-urdu" />
              </div>
              <div>
                <label className="block font-medium text-[var(--text-secondary)] mb-1">English Chhutti / Departure Template</label>
                <input value={db.gateSettings.departureTemplateEn || ''} onChange={(e) => setDb((p) => ({ ...p, gateSettings: { ...p.gateSettings, departureTemplateEn: e.target.value } }))} className="w-full px-3 py-2 themed-input" />
              </div>
              <div>
                <label className="block font-medium text-[var(--text-secondary)] mb-1">Urdu Chhutti / Departure Template</label>
                <input dir="rtl" value={db.gateSettings.departureTemplateUr || ''} onChange={(e) => setDb((p) => ({ ...p, gateSettings: { ...p.gateSettings, departureTemplateUr: e.target.value } }))} className="w-full px-3 py-2 themed-input font-urdu" />
              </div>
            </div>
          </div>

          {/* Missed Scan Alert Configuration */}
          <div className="fan-card-shell spotlight-card surface-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="section-title">Missed Scan Alert</h3>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Runs once per student on school days only (skips Sundays, holidays &amp; approved leave).
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--text-main)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={ms.enabled}
                  onChange={(e) => {
                    updateMs({ enabled: e.target.checked });
                    notifySaved('Missed scan alert toggle updated.');
                  }}
                  className="w-4 h-4 accent-[#1D4ED8]"
                />
                Enabled
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-medium text-[var(--text-secondary)] mb-1">Cut-off Time (Default 09:00)</label>
                <input
                  type="time"
                  value={ms.cutoffTime}
                  onChange={(e) => updateMs({ cutoffTime: e.target.value })}
                  className="w-full px-3 py-2 themed-input tabular-nums"
                />
              </div>
              <div>
                <label className="block font-medium text-[var(--text-secondary)] mb-1">Reminder After (Minutes)</label>
                <input
                  type="number"
                  min={5}
                  max={180}
                  value={ms.reminderMinutes}
                  onChange={(e) => updateMs({ reminderMinutes: Math.max(5, Number(e.target.value) || 30) })}
                  className="w-full px-3 py-2 themed-input tabular-nums"
                />
              </div>
              <div>
                <label className="block font-medium text-[var(--text-secondary)] mb-1">SMS / WhatsApp Provider (Mock)</label>
                <select
                  value={ms.providerName}
                  onChange={(e) => updateMs({ providerName: e.target.value as typeof ms.providerName })}
                  className="w-full px-3 py-2 themed-input"
                >
                  <option value="Mock Simulator">Mock Simulator (Demo)</option>
                  <option value="Twilio SMS">Twilio SMS</option>
                  <option value="WhatsApp Cloud API">WhatsApp Cloud API</option>
                  <option value="Jazz Business SMS">Jazz Business SMS</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-medium text-[var(--text-secondary)] mb-1">Sender ID / Header</label>
                <input
                  type="text"
                  value={ms.providerSenderId}
                  onChange={(e) => updateMs({ providerSenderId: e.target.value })}
                  placeholder="SCHOOL-ALERT"
                  className="w-full px-3 py-2 themed-input"
                />
              </div>
              <div className="flex items-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    updateMs({ providerConnected: !ms.providerConnected });
                    notifySaved(!ms.providerConnected ? `${ms.providerName} connected (mock mode).` : 'Provider disconnected.');
                  }}
                  className={`px-3.5 py-2 rounded-[10px] text-xs font-semibold border cursor-pointer ${
                    ms.providerConnected
                      ? 'bg-[#E6F6EE] text-[#1E754E] border-[#BCE5D1]'
                      : 'bg-white text-[var(--text-main)] border-[var(--border-subtle)]'
                  }`}
                >
                  {ms.providerConnected ? 'Provider Connected (Mock)' : 'Connect Provider'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const stamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                    setDb((p) => ({
                      ...p,
                      commLogs: [
                        {
                          id: `cl-test-ms-${Date.now()}`,
                          recipientLabel: `Test Admin (${ms.providerSenderId})`,
                          channel: ms.providerName === 'WhatsApp Cloud API' ? 'WhatsApp' : 'SMS',
                          templateName: 'Missed Scan Test Alert',
                          message: `SCHOOL ALERTS: Kya Test Student aaj chhutti par hai? Gate scan nahi hua · ${ms.cutoffTime} (${ms.providerName}).`,
                          sentAt: stamp,
                          status: 'Delivered',
                        },
                        ...p.commLogs,
                      ],
                    }));
                    logActivity('Missed Scan Test Alert', `Sent test alert via ${ms.providerName}`);
                    notifySaved(`Test alert logged via ${ms.providerName} (mock).`);
                  }}
                  className="btn-primary px-3.5 py-2 text-xs font-semibold cursor-pointer"
                >
                  Send test alert
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-[var(--text-secondary)]">Active School Days</p>
              <div className="flex flex-wrap gap-1.5">
                {weekDays.map((day) => {
                  const active = ms.schoolDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() =>
                        updateMs({
                          schoolDays: active
                            ? ms.schoolDays.filter((d) => d !== day)
                            : [...ms.schoolDays, day],
                        })
                      }
                      className={`px-3 py-1 rounded-full text-[11px] font-semibold border cursor-pointer ${
                        active
                          ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                          : 'bg-white text-[var(--text-secondary)] border-[var(--border-subtle)]'
                      }`}
                    >
                      {day.slice(0, 3)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs">
              <label className="inline-flex items-center gap-2 font-semibold text-[var(--text-main)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={ms.allowInExports}
                  onChange={(e) => {
                    updateMs({ allowInExports: e.target.checked });
                    notifySaved(
                      e.target.checked
                        ? 'Missed scan data enabled for PDF exports.'
                        : 'Data lock restored: excluded from exports.'
                    );
                  }}
                  className="w-4 h-4 accent-[#1D4ED8]"
                />
                Allow in exports (Data lock override — default OFF)
              </label>
              <span className="text-[11px] text-[var(--text-secondary)]">
                Never shared with Social Media studio
              </span>
            </div>
          </div>

          <ConsentAndDataLockCards />
        </div>
      )}

      {/* 6. FEE & FINE RULES */}
      {tab === 'fees-fines' && (
        <div className="surface-card p-6 space-y-4 max-w-2xl">
          <h3 className="text-base font-semibold text-[var(--text-main)]">Fee &amp; Late Fine Policy (PKR)</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-[var(--text-main)] mb-1">Late Fee per Day (PKR)</label>
              <input type="number" value={db.settings.lateFeePerDay} onChange={(e) => setDb((p) => ({ ...p, settings: { ...p.settings, lateFeePerDay: Number(e.target.value) } }))} className="w-full px-3 py-2 themed-input font-mono-num" />
            </div>
            <div>
              <label className="block font-semibold text-[var(--text-main)] mb-1">Grace Days After Due Date</label>
              <input type="number" value={db.settings.graceDaysAfterDue} onChange={(e) => setDb((p) => ({ ...p, settings: { ...p.settings, graceDaysAfterDue: Number(e.target.value) } }))} className="w-full px-3 py-2 themed-input font-mono-num" />
            </div>
          </div>
        </div>
      )}

      {/* 7. BACKUP & RESTORE */}
      {tab === 'backup-restore' && (
        <div className="surface-card p-6 space-y-4 max-w-2xl">
          <h3 className="text-base font-semibold text-[var(--text-main)]">Backup &amp; Restore Campus Data</h3>
          <p className="text-xs text-[var(--text-secondary)]">Download a full JSON snapshot of students, teachers, fees, attendance, and settings, or restore from a saved file.</p>
          <div className="flex flex-wrap gap-3">
            <button onClick={handleBackupDownload} className="px-4 py-2 text-xs font-semibold btn-primary inline-flex items-center gap-1.5">
              <Download className="w-4 h-4" /> Download JSON Backup
            </button>
            <label className="px-4 py-2 text-xs font-semibold btn-secondary cursor-pointer inline-flex items-center gap-1.5">
              <Upload className="w-4 h-4" /> Restore Backup JSON
              <input type="file" accept="application/json" onChange={handleRestoreFile} className="hidden" />
            </label>
            <button
              onClick={() => {
                resetDemoData();
                notifySaved('Demo dataset reset cleanly.');
              }}
              className="px-4 py-2 rounded-[10px] text-xs font-semibold text-[var(--status-danger)] border border-[#F5C6C2] hover:bg-[var(--status-danger-soft)] inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" /> Reset Demo Data
            </button>
          </div>
        </div>
      )}

      {/* 8. ACTIVITY LOG */}
      {tab === 'activity-log' && (
        <div className="surface-card p-5">
          <h3 className="text-base font-semibold text-[var(--text-main)] mb-3">System Activity Log ({db.activityLogs.length})</h3>
          <div className="overflow-x-auto max-h-[480px]">
            <table className="w-full text-sm">
              <thead>
                <tr className="table-header-row text-left text-xs">
                  <th className="py-2.5 px-3">Timestamp</th>
                  <th className="py-2.5 px-3">Actor (Role)</th>
                  <th className="py-2.5 px-3">Action</th>
                  <th className="py-2.5 px-3">Details</th>
                </tr>
              </thead>
              <tbody>
                {db.activityLogs.map((log) => (
                  <tr key={log.id} className="table-body-row">
                    <td className="py-2.5 px-3 font-mono-num text-xs text-[var(--text-secondary)] whitespace-nowrap">{log.timestamp}</td>
                    <td className="py-2.5 px-3 text-xs font-semibold text-[var(--text-main)]">
                      {log.actor} ({log.role})
                    </td>
                    <td className="py-2.5 px-3 text-xs font-semibold text-[var(--portal-accent)]">{log.action}</td>
                    <td className="py-2.5 px-3 text-xs text-[var(--text-secondary)]">{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 9. PRIVACY & CONSENT */}
      {tab === 'privacy' && (
        <div className="surface-card p-6 space-y-4 max-w-3xl">
          <h3 className="text-base font-semibold text-[var(--text-main)]">Privacy &amp; Data Consent Notice</h3>
          <p className="text-xs text-[var(--text-secondary)]">Displayed on student admission, face enrollment, and social media consent checks.</p>
          <textarea
            rows={5}
            value={db.settings.privacyConsentText}
            onChange={(e) => setDb((p) => ({ ...p, settings: { ...p.settings, privacyConsentText: e.target.value } }))}
            className="w-full px-3.5 py-2.5 text-sm themed-input"
          />
        </div>
      )}
    </div>
  );
};
