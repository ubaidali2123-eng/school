import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  SchoolDatabase,
  PortalRole,
  PermissionKey,
  RoleUser,
  AcademicYear,
} from '../types/school';
import type { SearchFilterContext } from '../shared/search/types';
import {
  createInitialDatabase,
  DEFAULT_SCHOOL_LOGO,
  INITIAL_CERTIFICATE_TEMPLATES,
} from '../data/mockDatabase';
import { ensureLibrarySeed } from '../data/libraryData';
import { ensureWhatsAppSeed } from '../data/whatsappData';

const STORAGE_KEY = 'campuscore_sms_db_v1';
const SESSION_KEY = 'campuscore_sms_session_v1';
const NAV_NIGHT_KEY = 'campuscore_nav_night_mode_v1';

export interface AuthSession {
  portal: PortalRole;
  userId: string;
  displayName: string;
  subRoleLabel: string;
  permissions: PermissionKey[];
  avatarUrl?: string;
}

interface SchoolContextValue {
  db: SchoolDatabase;
  setDb: React.Dispatch<React.SetStateAction<SchoolDatabase>>;
  session: AuthSession | null;
  loginAsAdmin: (usernameOrId: string, password: string) => { ok: boolean; error?: string };
  loginAsTeacher: (loginId: string, password: string) => { ok: boolean; error?: string };
  loginAsStudent: (loginId: string, password: string) => { ok: boolean; error?: string };
  quickDemoLogin: (portal: PortalRole, specificId?: string) => void;
  logout: () => void;
  hasPermission: (perm: PermissionKey) => boolean;
  currentAcademicYear: AcademicYear | undefined;
  logActivity: (action: string, details: string) => void;
  resetDemoData: () => void;
  restoreFromJson: (rawJson: string) => { ok: boolean; error?: string };
  updateSessionAvatar: (url: string) => void;
  navNightMode: boolean;
  toggleNavNightMode: () => void;
  uiLanguage: 'en' | 'ur';
  setUiLanguage: (lang: 'en' | 'ur') => void;
  pendingSearchFilter: SearchFilterContext | null;
  setPendingSearchFilter: React.Dispatch<React.SetStateAction<SearchFilterContext | null>>;
}

const SchoolContext = createContext<SchoolContextValue | null>(null);

export const SchoolProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<SchoolDatabase>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as SchoolDatabase;
        if (parsed?.settings && (!parsed.settings.logoUrl || parsed.settings.logoUrl.startsWith('data:image/svg+xml'))) {
          parsed.settings.logoUrl = DEFAULT_SCHOOL_LOGO;
        }
        if (parsed?.gateSettings) {
          parsed.gateSettings.departureAfterTime = parsed.gateSettings.departureAfterTime || '13:30';
          parsed.gateSettings.departureTemplateEn =
            parsed.gateSettings.departureTemplateEn || '{student} has departed from school at {time} (Chhutti scan).';
          parsed.gateSettings.departureTemplateUr =
            parsed.gateSettings.departureTemplateUr || '{student} اسکول سے نکل گئے ہیں — {time}۔';
          parsed.gateSettings.departureTemplateRoman =
            parsed.gateSettings.departureTemplateRoman || '{student} school se nikal gaya — {time}.';
        }
        const fresh = createInitialDatabase();
        if (!Array.isArray(parsed.safetyFollowUps)) {
          parsed.safetyFollowUps = [];
        }
        const existingTpls = Array.isArray(parsed.certificateTemplates) ? parsed.certificateTemplates : [];
        const existingIds = new Set(existingTpls.map((t) => t.id));
        const backfilled = existingTpls.map((t) => {
          const def = INITIAL_CERTIFICATE_TEMPLATES.find((d) => d.id === t.id);
          return {
            ...t,
            designStyle: t.designStyle || def?.designStyle || 'classic-crest',
            subtitle: t.subtitle || def?.subtitle,
          };
        });
        const newBuiltIns = INITIAL_CERTIFICATE_TEMPLATES.filter((d) => !existingIds.has(d.id));
        parsed.certificateTemplates = [...newBuiltIns, ...backfilled];

        // Backfill sample portrait paths if pointing to removed /src/assets/images defaults
        const mapOldPhoto = (url: string | undefined, gender?: 'Male' | 'Female') => {
          if (!url) return url || '';
          if (url.includes('principal_portrait_')) return '/assets/people/samples/teacher-male-1.jpg';
          if (url.includes('teacher_portrait_female_')) return '/assets/people/samples/teacher-female-1.jpg';
          if (url.includes('student_portrait_uniform_')) {
            return gender === 'Female'
              ? '/assets/people/samples/student-girl-1.jpg'
              : '/assets/people/samples/student-boy-1.jpg';
          }
          return url;
        };
        if (Array.isArray(parsed.teachers)) {
          parsed.teachers = parsed.teachers.map((t) => ({ ...t, photoUrl: mapOldPhoto(t.photoUrl) }));
          const existingTchIds = new Set(parsed.teachers.map((t) => t.id));
          fresh.teachers.forEach((ft) => {
            if (!existingTchIds.has(ft.id)) parsed.teachers.push(ft);
          });
        } else {
          parsed.teachers = fresh.teachers;
        }
        if (Array.isArray(parsed.students)) {
          parsed.students = parsed.students.map((s) => ({ ...s, photoUrl: mapOldPhoto(s.photoUrl, s.gender) }));
        }

        // Backfill Payroll extensions
        parsed.payrollSettings = { ...fresh.payrollSettings, ...(parsed.payrollSettings || {}) };
        if (!Array.isArray(parsed.salarySetups) || parsed.salarySetups.length < fresh.salarySetups.length) {
          const existingStf = new Set((parsed.salarySetups || []).map((s) => s.staffId));
          parsed.salarySetups = [
            ...(parsed.salarySetups || []).map((s) => ({
              ...fresh.salarySetups.find((f) => f.staffId === s.staffId),
              ...s,
              photoUrl: mapOldPhoto(s.photoUrl),
            })),
            ...fresh.salarySetups.filter((f) => !existingStf.has(f.staffId)),
          ];
        }
        if (!Array.isArray(parsed.payrollRuns) || parsed.payrollRuns.length < 10) {
          const existingRunIds = new Set((parsed.payrollRuns || []).map((r) => r.id));
          parsed.payrollRuns = [
            ...(parsed.payrollRuns || []),
            ...fresh.payrollRuns.filter((r) => !existingRunIds.has(r.id)),
          ];
        }
        if (!Array.isArray(parsed.advanceRequests)) parsed.advanceRequests = fresh.advanceRequests;
        if (!Array.isArray(parsed.payrollAdjustments)) parsed.payrollAdjustments = fresh.payrollAdjustments;
        if (!Array.isArray(parsed.finalSettlements)) parsed.finalSettlements = fresh.finalSettlements;

        // Backfill Paper Management collections
        if (!Array.isArray(parsed.paperPlans) || parsed.paperPlans.length === 0) parsed.paperPlans = fresh.paperPlans;
        if (!Array.isArray(parsed.examPapers) || parsed.examPapers.length < 4) parsed.examPapers = fresh.examPapers;
        if (!Array.isArray(parsed.paperAccessLogs)) parsed.paperAccessLogs = fresh.paperAccessLogs;
        if (!Array.isArray(parsed.paperPrintRecords)) parsed.paperPrintRecords = fresh.paperPrintRecords;
        if (!Array.isArray(parsed.examSeatingPlans)) parsed.examSeatingPlans = fresh.examSeatingPlans;
        if (!Array.isArray(parsed.examIncidents)) parsed.examIncidents = fresh.examIncidents;
        if (!Array.isArray(parsed.checkerAssignments)) parsed.checkerAssignments = fresh.checkerAssignments;
        if (!Array.isArray(parsed.recheckRequests)) parsed.recheckRequests = fresh.recheckRequests;
        parsed.paperSettings = {
          defaultTotalMarks: 100,
          defaultDurationMins: 120,
          allowSetsABC: true,
          requireModerationBeforeLock: true,
          autoWatermarkOnPrint: true,
          enablePastPapersForStudents: true,
          lateSubmissionAlertHours: 24,
          ...(fresh.paperSettings || {}),
          ...(parsed.paperSettings || {}),
        };

        // Backfill Sections collection
        if (!Array.isArray(parsed.sections) || parsed.sections.length === 0) {
          parsed.sections = fresh.sections;
          const activeByClass = new Map<string, string[]>();
          parsed.sections.forEach((sec) => {
            if (sec.status === 'Active') {
              const arr = activeByClass.get(sec.classId) || [];
              if (!arr.includes(sec.name)) arr.push(sec.name);
              activeByClass.set(sec.classId, arr);
            }
          });
          parsed.classes = (parsed.classes || fresh.classes).map((c) => ({
            ...c,
            sections: activeByClass.get(c.id) || [],
          }));
        }

        // Initialize clean empty Social Media sub-sections (one-time migration)
        if (!parsed.socialEmptyInitialized) {
          parsed.socialTemplates = [];
          parsed.socialSavedDesigns = [];
          parsed.socialHistory = [];
          parsed.socialCalendar = [];
          parsed.socialMediaAssets = [];
          parsed.socialCampaigns = [];
          parsed.socialEmptyInitialized = true;
        } else {
          if (!Array.isArray(parsed.socialTemplates)) parsed.socialTemplates = [];
          if (!Array.isArray(parsed.socialSavedDesigns)) parsed.socialSavedDesigns = [];
          if (!Array.isArray(parsed.socialHistory)) parsed.socialHistory = [];
          if (!Array.isArray(parsed.socialCalendar)) parsed.socialCalendar = [];
          if (!Array.isArray(parsed.socialMediaAssets)) parsed.socialMediaAssets = [];
          if (!Array.isArray(parsed.socialCampaigns)) parsed.socialCampaigns = [];
        }
        if (!parsed.socialBrandKit) {
          parsed.socialBrandKit = fresh.socialBrandKit;
        }
        if (!parsed.socialAiConfig) {
          parsed.socialAiConfig = fresh.socialAiConfig;
        }

        if (Array.isArray(parsed.roleUsers)) {
          parsed.roleUsers = parsed.roleUsers.filter(
            (u) => u.id !== 'usr-exam' && String(u.role) !== 'Exam Incharge'
          );
        }

        return ensureWhatsAppSeed(ensureLibrarySeed(parsed));
      }
    } catch {
      // ignore corrupted storage
    }
    return ensureWhatsAppSeed(ensureLibrarySeed(createInitialDatabase()));
  });

  const [session, setSession] = useState<AuthSession | null>(() => {
    try {
      const saved = localStorage.getItem(SESSION_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as AuthSession;
        if (parsed.userId === 'usr-exam' || parsed.subRoleLabel === 'Exam Incharge') {
          localStorage.removeItem(SESSION_KEY);
          return null;
        }
        return parsed;
      }
    } catch {
      // ignore
    }
    return null;
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
      // quota fallback
    }
  }, [db]);

  useEffect(() => {
    try {
      if (session) {
        localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      } else {
        localStorage.removeItem(SESSION_KEY);
      }
    } catch {
      // ignore
    }
  }, [session]);

  const [navNightMode, setNavNightMode] = useState<boolean>(false);

  // Apply portal theme attribute at root
  useEffect(() => {
    const theme = session?.portal ?? 'admin';
    document.documentElement.setAttribute('data-theme', theme);
  }, [session]);

  useEffect(() => {
    document.documentElement.setAttribute('data-nav-mode', navNightMode ? 'night' : 'day');
    try {
      localStorage.setItem(NAV_NIGHT_KEY, navNightMode ? 'night' : 'day');
    } catch {
      // ignore
    }
  }, [navNightMode]);

  // Hydrate persisted Studio Settings & School Branding from server JSON store on load
  useEffect(() => {
    let active = true;
    fetch('/api/settings')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setDb((prev) => {
          const nextAi = data.aiConfig
            ? {
                ...(prev.socialAiConfig || {
                  provider: 'Anthropic Claude' as const,
                  chatModel: 'claude-sonnet-5-5',
                  imageModel: 'gemini-2.5-flash-image',
                  endpoint: '/api/chat',
                  updatedAt: '',
                }),
                provider: data.aiConfig.provider,
                providerDisplayName: data.aiConfig.providerDisplayName,
                chatModel: data.aiConfig.chatModel,
                imageProvider: data.aiConfig.imageProvider,
                imageModel: data.aiConfig.imageModel,
                imageEndpoint: data.aiConfig.imageEndpoint,
                updatedAt: data.aiConfig.updatedAt,
              }
            : prev.socialAiConfig;

          const b = data.branding;
          if (!b || !b.brandingSaved) {
            return { ...prev, socialAiConfig: nextAi };
          }
          return {
            ...prev,
            socialAiConfig: nextAi,
            socialBrandKit: {
              brandVoice: prev.socialBrandKit?.brandVoice || '',
              defaultHashtags: prev.socialBrandKit?.defaultHashtags || '',
              primaryColor: b.primaryColor || prev.socialBrandKit?.primaryColor || '#0F172A',
              secondaryColor: b.secondaryColor || prev.socialBrandKit?.secondaryColor || '#2563EB',
              accentColor: b.secondaryColor || prev.socialBrandKit?.accentColor || '#2563EB',
              typography: b.typography || prev.socialBrandKit?.typography || 'Plus Jakarta Sans',
              phone: b.phone || prev.socialBrandKit?.phone || prev.settings.phone,
              website: b.website || prev.socialBrandKit?.website || '',
              address: b.address || prev.socialBrandKit?.address || prev.settings.address,
              featuredTagline: b.featuredTagline ?? prev.socialBrandKit?.featuredTagline ?? prev.settings.tagline,
              brandingSaved: true,
            },
            settings: {
              ...prev.settings,
              schoolName: b.schoolName || prev.settings.schoolName,
              logoUrl: b.logoUrl || prev.settings.logoUrl,
              phone: b.phone || prev.settings.phone,
              address: b.address || prev.settings.address,
              tagline: b.featuredTagline || prev.settings.tagline,
            },
          };
        });
      })
      .catch(() => {
        // Offline / preview fallback keeps localStorage state
      });
    return () => {
      active = false;
    };
  }, []);

  // Apply saved brand colors and typography across the whole app
  useEffect(() => {
    const root = document.documentElement;
    const brand = db.socialBrandKit;
    if (!brand) return;
    const isHex = (v: string) => /^#[0-9A-Fa-f]{6}$/.test(v);
    if (brand.brandingSaved) {
      if (isHex(brand.primaryColor)) {
        root.style.setProperty('--brand-primary', brand.primaryColor);
        root.style.setProperty('--btn-primary-bg', brand.primaryColor);
      }
      if (isHex(brand.secondaryColor)) {
        root.style.setProperty('--brand-secondary', brand.secondaryColor);
        root.style.setProperty('--portal-accent', brand.secondaryColor);
        root.style.setProperty('--btn-info-bg', brand.secondaryColor);
      }
      if (brand.typography) {
        const fontMap: Record<string, string> = {
          'Plus Jakarta Sans': "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
          Inter: "'Inter', system-ui, -apple-system, sans-serif",
          Poppins: "'Poppins', system-ui, -apple-system, sans-serif",
          'Playfair Display': "'Playfair Display', Georgia, serif",
          'Noto Nastaliq Urdu': "'Noto Nastaliq Urdu', 'Plus Jakarta Sans', serif",
        };
        const stack = fontMap[brand.typography];
        if (stack) {
          root.style.setProperty('--font-heading', stack);
          if (brand.typography !== 'Playfair Display') {
            root.style.setProperty('--font-body', stack);
          }
        }
      }
    }
  }, [db.socialBrandKit]);

  const toggleNavNightMode = useCallback(() => {
    setNavNightMode((prev) => !prev);
  }, []);

  const [uiLanguage, setUiLanguageState] = useState<'en' | 'ur'>(() => {
    try {
      return localStorage.getItem('campuscore_ui_lang_v1') === 'ur' ? 'ur' : 'en';
    } catch {
      return 'en';
    }
  });

  const setUiLanguage = useCallback((lang: 'en' | 'ur') => {
    setUiLanguageState(lang);
    try {
      localStorage.setItem('campuscore_ui_lang_v1', lang);
    } catch {
      // ignore
    }
  }, []);

  const [pendingSearchFilter, setPendingSearchFilter] = useState<SearchFilterContext | null>(null);

  const currentAcademicYear = db.academicYears.find((y) => y.isCurrent);

  const logActivity = useCallback(
    (action: string, details: string) => {
      const now = new Date();
      const stamp = `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 5)}`;
      setDb((prev) => ({
        ...prev,
        activityLogs: [
          {
            id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            timestamp: stamp,
            actor: session?.displayName || 'System Admin',
            role: session?.subRoleLabel || 'Admin',
            action,
            details,
          },
          ...prev.activityLogs,
        ].slice(0, 200),
      }));
    },
    [session]
  );

  const loginAsAdmin = (usernameOrId: string, password: string) => {
    const q = usernameOrId.trim().toLowerCase();
    const user: RoleUser | undefined = db.roleUsers.find(
      (u) =>
        u.active &&
        (u.username.toLowerCase() === q || u.email.toLowerCase() === q) &&
        u.password === password
    );
    if (!user) {
      return { ok: false, error: 'Invalid staff username or password.' };
    }
    setSession({
      portal: 'admin',
      userId: user.id,
      displayName: user.name,
      subRoleLabel: user.role,
      permissions: user.permissions,
      avatarUrl: user.photoUrl,
    });
    return { ok: true };
  };

  const loginAsTeacher = (loginId: string, password: string) => {
    const q = loginId.trim().toLowerCase();
    const teacher = db.teachers.find(
      (t) =>
        t.status !== 'Archived' &&
        (t.loginId.toLowerCase() === q || t.email.toLowerCase() === q) &&
        t.password === password
    );
    if (!teacher) {
      return { ok: false, error: 'Invalid teacher Login ID or password.' };
    }
    setSession({
      portal: 'teacher',
      userId: teacher.id,
      displayName: teacher.fullName,
      subRoleLabel: teacher.designation,
      permissions: ['view_home', 'manage_attendance', 'manage_academics', 'manage_exams', 'manage_communication'],
      avatarUrl: teacher.photoUrl,
    });
    return { ok: true };
  };

  const loginAsStudent = (loginId: string, password: string) => {
    const q = loginId.trim().toLowerCase();
    const stu = db.students.find(
      (s) =>
        (s.loginId.toLowerCase() === q || s.admissionNo.toLowerCase() === q) &&
        s.password === password
    );
    if (!stu) {
      return { ok: false, error: 'Invalid student Login ID or password.' };
    }
    setSession({
      portal: 'student',
      userId: stu.id,
      displayName: stu.fullName,
      subRoleLabel: `Admission ${stu.admissionNo}`,
      permissions: [],
      avatarUrl: stu.photoUrl,
    });
    return { ok: true };
  };

  const quickDemoLogin = (portal: PortalRole, specificId?: string) => {
    if (portal === 'admin') {
      const user = db.roleUsers.find((u) => (specificId ? u.id === specificId : u.role === 'Admin')) || db.roleUsers[0];
      setSession({
        portal: 'admin',
        userId: user.id,
        displayName: user.name,
        subRoleLabel: user.role,
        permissions: user.permissions,
        avatarUrl: user.photoUrl,
      });
    } else if (portal === 'teacher') {
      const t = db.teachers[0];
      setSession({
        portal: 'teacher',
        userId: t.id,
        displayName: t.fullName,
        subRoleLabel: t.designation,
        permissions: ['view_home', 'manage_attendance', 'manage_academics', 'manage_exams'],
        avatarUrl: t.photoUrl,
      });
    } else {
      const s = db.students[0];
      setSession({
        portal: 'student',
        userId: s.id,
        displayName: s.fullName,
        subRoleLabel: `Admission ${s.admissionNo}`,
        permissions: [],
        avatarUrl: s.photoUrl,
      });
    }
  };

  const logout = () => setSession(null);

  const hasPermission = useCallback(
    (perm: PermissionKey) => {
      if (!session) return false;
      if (session.subRoleLabel === 'Principal' || session.subRoleLabel === 'Admin') return true;
      if (perm === 'manage_library' && session.subRoleLabel === 'Librarian') return true;
      if (perm === 'manage_whatsapp' && session.subRoleLabel === 'Accountant') return true;
      return session.permissions.includes(perm);
    },
    [session]
  );

  const resetDemoData = () => {
    const fresh = ensureWhatsAppSeed(ensureLibrarySeed(createInitialDatabase()));
    setDb(fresh);
  };

  const restoreFromJson = (rawJson: string) => {
    try {
      const parsed = JSON.parse(rawJson) as SchoolDatabase;
      if (!parsed.settings || !Array.isArray(parsed.students) || !Array.isArray(parsed.classes)) {
        return { ok: false, error: 'Invalid backup file structure.' };
      }
      setDb(parsed);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Could not parse JSON backup file.' };
    }
  };

  const updateSessionAvatar = useCallback((url: string) => {
    setSession((prev) => (prev ? { ...prev, avatarUrl: url } : prev));
  }, []);

  return (
    <SchoolContext.Provider
      value={{
        db,
        setDb,
        session,
        loginAsAdmin,
        loginAsTeacher,
        loginAsStudent,
        quickDemoLogin,
        logout,
        hasPermission,
        currentAcademicYear,
        logActivity,
        resetDemoData,
        restoreFromJson,
        updateSessionAvatar,
        navNightMode,
        toggleNavNightMode,
        uiLanguage,
        setUiLanguage,
        pendingSearchFilter,
        setPendingSearchFilter,
      }}
    >
      {children}
    </SchoolContext.Provider>
  );
};

export function useSchool(): SchoolContextValue {
  const ctx = useContext(SchoolContext);
  if (!ctx) throw new Error('useSchool must be used inside SchoolProvider');
  return ctx;
}
