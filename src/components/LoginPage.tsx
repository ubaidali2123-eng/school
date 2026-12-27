import React, { useState } from 'react';
import {
  GraduationCap,
  Eye,
  EyeOff,
  HelpCircle,
  Globe,
  Headphones,
  Calendar,
  Users,
  Lock,
  CheckCircle2,
  BarChart3,
  LogIn,
  X,
  ClipboardCheck,
  FileSpreadsheet,
  Award,
  Video,
  ChevronDown,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { PortalRole } from '../types/school';

const GoogleMark: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.83z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.07 7.94-2.9l-3.88-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.11A12 12 0 0 0 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.3a7.21 7.21 0 0 1 0-4.6V6.59H1.28a12 12 0 0 0 0 10.82l4-3.11z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.59l4 3.11c.95-2.84 3.6-4.95 6.72-4.95z"
    />
  </svg>
);

export const LoginPage: React.FC = () => {
  const { db, loginAsAdmin, loginAsTeacher, loginAsStudent, quickDemoLogin, currentAcademicYear } = useSchool();
  const [selectedRole, setSelectedRole] = useState<PortalRole>('admin');
  const [loginId, setLoginId] = useState('admin');
  const [password, setPassword] = useState('admin123');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [showForgotHelp, setShowForgotHelp] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [googleOpen, setGoogleOpen] = useState(false);
  const [legalDialog, setLegalDialog] = useState<'privacy' | 'terms' | null>(null);

  const handleRoleChange = (nextRole: PortalRole) => {
    setSelectedRole(nextRole);
    setError('');
    if (nextRole === 'admin') {
      setLoginId('admin');
      setPassword('admin123');
    } else if (nextRole === 'teacher') {
      setLoginId(db.teachers[0]?.loginId || 'teacher1');
      setPassword(db.teachers[0]?.password || 'teach123');
    } else {
      setLoginId(db.students[0]?.loginId || 'student1');
      setPassword(db.students[0]?.password || 'stu123');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (selectedRole === 'admin') {
      const r = loginAsAdmin(loginId, password);
      if (r.ok) return;
      if (loginAsTeacher(loginId, password).ok) return;
      if (loginAsStudent(loginId, password).ok) return;
      setError(r.error || 'Invalid login ID or password.');
      return;
    }
    if (selectedRole === 'teacher') {
      const r = loginAsTeacher(loginId, password);
      if (r.ok) return;
      if (loginAsAdmin(loginId, password).ok) return;
      if (loginAsStudent(loginId, password).ok) return;
      setError(r.error || 'Invalid teacher login ID or password.');
      return;
    }
    const r = loginAsStudent(loginId, password);
    if (r.ok) return;
    if (loginAsTeacher(loginId, password).ok) return;
    if (loginAsAdmin(loginId, password).ok) return;
    setError(r.error || 'Invalid student login ID or password.');
  };

  const activeStudentsCount = db.students.filter((s) => s.status === 'Active').length;
  const activeTeachersCount = db.teachers.filter((t) => t.status !== 'Archived').length;
  const termLabel = currentAcademicYear?.name || db.settings.academicSessionLabel;
  const leadTeacher = db.teachers.find((t) => t.status !== 'Archived');
  const leadStudent = db.students.find((s) => s.status === 'Active');

  const roleConfigs: Record<
    PortalRole,
    {
      badge: string;
      headline: string;
      description: string;
      metricLabel: string;
      metricValue: string;
      metricDelta: string;
      footerChip: string;
      topRightLabel: string;
      subtitle: string;
      optionLabel: string;
      idLabel: string;
      ctaLabel: string;
      securityText: string;
      RoleIcon: React.FC<{ className?: string }>;
      modules: { label: string; Icon: React.FC<{ className?: string }> }[];
    }
  > = {
    admin: {
      badge: 'ADMINISTRATOR PORTAL',
      headline: 'Shape your institution',
      description:
        'Manage campus operations, oversee staff and students, and access centralized school intelligence.',
      metricLabel: 'Active Enrollment',
      metricValue: String(activeStudentsCount),
      metricDelta: `+${activeTeachersCount} faculty`,
      footerChip: 'Centralized Campus Administration',
      topRightLabel: 'Campus Operations',
      subtitle: 'Administrator Portal · Directs securely to campus management',
      optionLabel: 'Administrator — Users, fees & campus controls',
      idLabel: 'Email Address or Staff Username',
      ctaLabel: 'Sign In as Administrator',
      securityText: 'High-security Session · Server-side access control',
      RoleIcon: GraduationCap,
      modules: [
        { label: 'Staff Directory', Icon: Users },
        { label: 'Campus Security', Icon: Lock },
        { label: 'System Alerts', Icon: CheckCircle2 },
        { label: 'School Reports', Icon: BarChart3 },
      ],
    },
    teacher: {
      badge: 'TEACHER WORKSPACE',
      headline: 'Inspire your classroom',
      description:
        'Coordinate daily lessons, manage class rosters, record attendance, and track student growth.',
      metricLabel: 'Section Average',
      metricValue: '88.4%',
      metricDelta: '+2.1% this term',
      footerChip: 'Connected Educator Workspace',
      topRightLabel: 'Contact Support',
      subtitle: 'Teacher Portal · Securely access your educator dashboard',
      optionLabel: 'Teacher — Rosters, daily attendance & gradebook',
      idLabel: 'Email Address or Teacher Login ID',
      ctaLabel: 'Sign In as Teacher',
      securityText: 'Verified Teacher Session · Server-side access control',
      RoleIcon: Users,
      modules: [
        { label: 'Class Rosters', Icon: Calendar },
        { label: 'Online Classes', Icon: Video },
        { label: 'Gradebook', Icon: FileSpreadsheet },
        { label: 'Lesson Planner', Icon: ClipboardCheck },
      ],
    },
    student: {
      badge: 'STUDENT PORTAL',
      headline: 'Unlock your potential',
      description:
        'View your achievements, submit coursework, and shape your academic future every day.',
      metricLabel: 'Term GPA • Honors',
      metricValue: '3.86',
      metricDelta: '+0.12 vs last term',
      footerChip: 'Student Academic Dashboard',
      topRightLabel: 'Student Resources',
      subtitle: 'Student Portal · Securely access your classes & assignments',
      optionLabel: 'Student — Grades, assignments & class schedule',
      idLabel: 'Email Address or Student Login ID',
      ctaLabel: 'Sign In as Student',
      securityText: 'Secured Student Session · Server-side access control',
      RoleIcon: GraduationCap,
      modules: [
        { label: 'Class Schedule', Icon: Calendar },
        { label: 'Online Classes', Icon: Video },
        { label: 'Assignments', Icon: ClipboardCheck },
        { label: 'Grades & GPA', Icon: Award },
      ],
    },
  };

  const roleConfig = roleConfigs[selectedRole];
  const ActiveRoleIcon = roleConfig.RoleIcon;

  const weeklyBars = [
    { day: 'Mon', h: 56, coral: false },
    { day: 'Tue', h: 72, coral: false },
    { day: 'Wed', h: 66, coral: false },
    { day: 'Thu', h: 78, coral: true },
    { day: 'Fri', h: 68, coral: false },
    { day: 'Sat', h: 86, coral: false },
    { day: 'Sun', h: 76, coral: true },
  ];

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden flex flex-col lg:flex-row bg-[#FAFBFB] text-[#0F1F3D]">
      {/* Teal Showcase Panel (below Sign In on mobile, left on desktop) */}
      <div
        className="order-2 lg:order-1 lg:w-1/2 relative overflow-hidden p-5 sm:p-10 lg:p-12 flex flex-col justify-between text-white"
        style={{
          background:
            'radial-gradient(circle at 18% 12%, rgba(72, 214, 189, 0.42) 0%, rgba(72, 214, 189, 0) 48%), radial-gradient(circle at 88% 82%, rgba(3, 102, 92, 0.55) 0%, rgba(3, 102, 92, 0) 50%), linear-gradient(150deg, #22B8A1 0%, #109A88 48%, #077468 100%)',
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-20 w-[340px] h-[340px] rounded-full bg-white/[0.06] border border-white/10"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-20 w-72 h-72 rounded-full bg-[#045E54]/35"
        />
        <div
          aria-hidden="true"
          className="hidden sm:block pointer-events-none absolute right-10 top-[33%] w-16 h-1 rounded-full bg-white/25"
        />
        <div
          aria-hidden="true"
          className="hidden sm:block pointer-events-none absolute right-14 top-[36%] w-10 h-1 rounded-full bg-white/20"
        />

        {/* Top School Crest + Dynamic School Name */}
        <div className="relative z-10 flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-white p-1 shadow-sm flex items-center justify-center shrink-0 overflow-hidden">
            <img
              src={db.settings.logoUrl}
              alt={`${db.settings.schoolName} crest`}
              className="w-full h-full object-contain"
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="min-w-0">
            <h1
              className="text-[17px] font-bold uppercase tracking-wide leading-tight truncate text-white"
              title={db.settings.schoolName}
            >
              {db.settings.schoolName}
            </h1>
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-white/85 truncate mt-0.5">
              {db.settings.tagline}
            </p>
          </div>
        </div>

        {/* Center Hero Copy + Glassmorphic Showcase */}
        <div className="relative z-10 my-8 lg:my-6 flex flex-col items-center text-center">
          <span className="inline-flex items-center gap-1.5 px-4 py-1 rounded-full text-[11px] font-semibold uppercase tracking-[0.09em] bg-white/18 border border-white/30 text-white backdrop-blur-xs">
            <span>{roleConfig.badge}</span>
          </span>

          <h2 className="mt-4 text-3xl sm:text-4xl xl:text-[42px] font-bold leading-[1.14] tracking-[-0.02em] text-white text-balance max-w-lg">
            {roleConfig.headline}
          </h2>
          <p className="mt-3 text-sm sm:text-[15px] leading-relaxed text-white/90 max-w-md">
            {roleConfig.description}
          </p>

          {/* Tilted Glassmorphic Portal Preview Card */}
          <div className="relative mt-7 w-full max-w-[400px]">
            <div
              aria-hidden="true"
              className="hidden sm:block pointer-events-none absolute -left-8 top-10 w-6 h-6 rounded-full border border-white/25"
            />
            <div
              aria-hidden="true"
              className="hidden sm:block pointer-events-none absolute -left-7 bottom-12 w-3.5 h-3.5 rounded border border-white/25 rotate-12"
            />
            <div
              aria-hidden="true"
              className="hidden sm:block pointer-events-none absolute -right-6 top-1/2 w-2.5 h-2.5 rounded-full bg-white/20"
            />

            <div className="spotlight-card w-full sm:-rotate-3 transition-transform duration-300 hover:rotate-0 rounded-2xl bg-white/[0.12] border border-white/28 backdrop-blur-md p-5 sm:p-6 shadow-[0_24px_60px_rgba(3,65,58,0.34)] text-left">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-white/90">{roleConfig.metricLabel}</p>
                  <div className="flex items-center gap-2.5 mt-1">
                    <span className="text-[30px] leading-none font-bold tabular-nums text-white font-display">
                      {roleConfig.metricValue}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#2EE6A6]/25 border border-white/25 text-white whitespace-nowrap">
                      {roleConfig.metricDelta}
                    </span>
                  </div>
                </div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-white/95 bg-white/12 px-2.5 py-1 rounded-lg border border-white/20 shrink-0">
                  <Calendar className="w-3.5 h-3.5" />
                  <span className="tabular-nums">Term: {termLabel}</span>
                </div>
              </div>

              {/* Warm Amber / Coral Weekly Mini Bars */}
              <div className="mt-4 rounded-xl bg-white/[0.08] border border-white/15 px-3 pt-3.5 pb-2.5">
                <div className="h-24 flex items-end justify-between gap-2.5">
                  {weeklyBars.map((b) => (
                    <div key={b.day} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                      <div className="w-full h-16 rounded-md bg-white/15 flex items-end overflow-hidden">
                        <div
                          className="w-full rounded-t-md transition-all duration-300"
                          style={{
                            height: `${b.h}%`,
                            background: b.coral
                              ? 'linear-gradient(180deg, #FF7A59 0%, #F0543E 100%)'
                              : 'linear-gradient(180deg, #FFC043 0%, #F59E0B 100%)',
                          }}
                        />
                      </div>
                      <span className="text-[10px] font-medium text-white/90">{b.day}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Portal Modules Tiles */}
              <div className="mt-4 pt-3 border-t border-white/15">
                <div className="flex items-center justify-between text-[11px] font-semibold text-white/90 mb-2.5">
                  <span>Portal Modules</span>
                  <span className="text-white/75 font-normal tabular-nums">Term: {termLabel}</span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {roleConfig.modules.map((mod) => {
                    const ModIcon = mod.Icon;
                    return (
                      <div
                        key={mod.label}
                        className="rounded-xl bg-white/10 border border-white/20 px-1.5 py-2.5 flex flex-col items-center text-center gap-1.5"
                      >
                        <ModIcon className="w-4 h-4 text-white/95 shrink-0" />
                        <span className="text-[10px] leading-tight font-medium text-white/95 line-clamp-2">
                          {mod.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="mt-4 flex justify-center">
                <div className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white/12 border border-white/25 text-[11px] font-medium text-white/95">
                  <Users className="w-3.5 h-3.5" />
                  <span>{roleConfig.footerChip}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom School Info Strip */}
        <div className="relative z-10 pt-4 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-xs text-white/85">
          <span>
            Principal: <strong className="font-semibold text-white">{db.settings.principalName}</strong> · Reg:{' '}
            <span className="tabular-nums">{db.settings.registrationNumber}</span>
          </span>
          <span className="truncate">{db.settings.phone} · {db.settings.email}</span>
        </div>
      </div>

      {/* Clean White Authentication Panel — FIRST on front in mobile & right on desktop */}
      <div className="order-1 lg:order-2 flex-1 min-w-0 flex flex-col justify-between p-4 sm:p-10 bg-[#FAFBFB]">
        {/* Top Utility Links */}
        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3 sm:gap-5 text-xs font-medium text-[#4B5875]">
          <button
            type="button"
            onClick={() => setHelpOpen(true)}
            className="inline-flex items-center gap-1.5 hover:text-[#0F1F3D] transition-colors whitespace-nowrap"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Help Center</span>
          </button>
          <span className="inline-flex items-center gap-1.5 text-[#4B5875] whitespace-nowrap">
            <Globe className="w-3.5 h-3.5" />
            <span>English</span>
          </span>
          <button
            type="button"
            onClick={() => setHelpOpen(true)}
            className="inline-flex items-center gap-1.5 hover:text-[#0F1F3D] transition-colors whitespace-nowrap"
          >
            <Headphones className="w-3.5 h-3.5" />
            <span>{roleConfig.topRightLabel}</span>
          </button>
        </div>

        {/* Elevated Sign In Card with Spotlight Hover */}
        <div className="my-5 sm:my-8 flex items-center justify-center">
          <div className="spotlight-card w-full max-w-[440px] bg-white rounded-2xl border border-[#E3E8EE] shadow-[0_14px_40px_rgba(15,31,61,0.08)] p-5 sm:p-9">
            <div className="flex items-center gap-3 mb-4 lg:hidden">
              <div className="w-10 h-10 rounded-xl bg-[#F6F7F9] border border-[#E3E8EE] p-1 flex items-center justify-center shrink-0 overflow-hidden">
                <img
                  src={db.settings.logoUrl}
                  alt={`${db.settings.schoolName} crest`}
                  className="w-full h-full object-contain"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold uppercase tracking-wide text-[#0F1F3D] truncate">
                  {db.settings.schoolName}
                </p>
                <p className="text-[11px] text-[#4B5875] truncate">{db.settings.tagline}</p>
              </div>
            </div>
            <div>
              <h2 className="text-[24px] sm:text-[28px] leading-[30px] sm:leading-[34px] font-bold tracking-[-0.01em] text-[#0F1F3D]">
                Sign In
              </h2>
              <p className="text-[14px] leading-[20px] text-[#4B5875] mt-1">
                {roleConfig.subtitle}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {/* Portal Role Selector Dropdown — Admin first */}
              <div>
                <label htmlFor="portal-role-select" className="sr-only">
                  Select Portal Role
                </label>
                <div className="relative">
                  <ActiveRoleIcon className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#008F7A]" />
                  <select
                    id="portal-role-select"
                    value={selectedRole}
                    onChange={(e) => handleRoleChange(e.target.value as PortalRole)}
                    className="w-full appearance-none pl-10 pr-9 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-[13px] font-medium text-[#0F1F3D] focus:outline-none focus:border-[#008F7A] focus:ring-2 focus:ring-[#008F7A]/20 cursor-pointer"
                  >
                    <option value="admin">{roleConfigs.admin.optionLabel}</option>
                    <option value="teacher">{roleConfigs.teacher.optionLabel}</option>
                    <option value="student">{roleConfigs.student.optionLabel}</option>
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4B5875]" />
                </div>
              </div>

              {/* Login Identifier */}
              <div>
                <label htmlFor="login-id-input" className="block text-[12px] font-medium text-[#4B5875] mb-1">
                  {roleConfig.idLabel}
                </label>
                <input
                  id="login-id-input"
                  type="text"
                  required
                  value={loginId}
                  onChange={(e) => setLoginId(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-[14px] rounded-xl border border-[#CBD5E1] bg-white text-[#0F1F3D] focus:outline-none focus:border-[#008F7A] focus:ring-2 focus:ring-[#008F7A]/20"
                  placeholder="Enter issued login ID or email"
                />
              </div>

              {/* Password with Visibility Toggle */}
              <div>
                <label htmlFor="login-password-input" className="block text-[12px] font-medium text-[#4B5875] mb-1">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="login-password-input"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-3.5 pr-10 py-2.5 text-[14px] rounded-xl border border-[#CBD5E1] bg-white text-[#0F1F3D] focus:outline-none focus:border-[#008F7A] focus:ring-2 focus:ring-[#008F7A]/20"
                    placeholder="Enter password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#4B5875] hover:text-[#0F1F3D] transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Secondary Links */}
              <div className="flex items-center justify-between text-xs pt-0.5">
                <button
                  type="button"
                  onClick={() => setShowForgotHelp((p) => !p)}
                  className="font-semibold text-[#008F7A] hover:text-[#006B5C] hover:underline"
                >
                  Forgot password?
                </button>
                <button
                  type="button"
                  onClick={() => setHelpOpen(true)}
                  className="text-[#4B5875] hover:text-[#0F1F3D]"
                >
                  Need an account?{' '}
                  <span className="font-semibold text-[#008F7A] hover:text-[#006B5C] hover:underline">
                    {selectedRole === 'admin' ? 'Request system access' : 'Sign up'}
                  </span>
                </button>
              </div>

              {showForgotHelp && (
                <div className="text-xs text-[#0F1F3D] bg-[#E5F5F3] border border-[#B8E3DD] rounded-xl px-3.5 py-2.5">
                  Accounts are issued under <strong>Admin &gt; Add Teacher / Add Student</strong> and{' '}
                  <strong>Settings &gt; Users &amp; Roles</strong>.
                </div>
              )}

              {error && (
                <div className="text-xs font-medium text-[#A8382E] bg-[#FDECEA] border border-[#F2C0BB] rounded-xl px-3.5 py-2.5">
                  {error}
                </div>
              )}

              {/* Primary Teal Pill CTA */}
              <button
                type="submit"
                className="w-full py-3 px-5 rounded-full text-[14px] font-semibold text-white flex items-center justify-center gap-2 transition-all hover:brightness-105 cursor-pointer"
                style={{
                  background: 'linear-gradient(135deg, #00A68E 0%, #008270 100%)',
                  boxShadow: '0 8px 20px rgba(0, 143, 122, 0.28)',
                }}
              >
                <LogIn className="w-4 h-4" />
                <span>{roleConfig.ctaLabel}</span>
              </button>

              {/* Divider + Continue with Google */}
              <div className="relative flex items-center py-0.5">
                <div className="flex-1 border-t border-[#E3E8EE]" />
                <span className="px-3 text-[11px] font-medium uppercase tracking-wider text-[#64748B]">
                  or
                </span>
                <div className="flex-1 border-t border-[#E3E8EE]" />
              </div>

              <button
                type="button"
                onClick={() => setGoogleOpen(true)}
                className="w-full py-2.5 px-4 rounded-full border border-[#CBD5E1] bg-white hover:bg-[#F6F7F9] text-[13px] font-semibold text-[#0F1F3D] flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
              >
                <GoogleMark className="w-4 h-4 shrink-0" />
                <span>Continue with Google</span>
              </button>

              <p className="flex items-center justify-center gap-1.5 text-[12px] text-[#4B5875] pt-1">
                <Lock className="w-3.5 h-3.5 shrink-0 text-[#008F7A]" />
                <span>{roleConfig.securityText}</span>
              </p>
            </form>

            {/* Quick Role Preview Shortcuts — Admin first */}
            <div className="mt-6 pt-5 border-t border-[#E3E8EE]">
              <p className="text-[12px] font-medium text-[#4B5875] mb-2.5">Quick Role Access</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => quickDemoLogin('admin', 'usr-admin')}
                  className="px-3 py-1.5 rounded-lg text-[12px] font-semibold border border-[#1D4ED8]/25 bg-[#EFF6FF] text-[#1D4ED8] hover:bg-[#1D4ED8] hover:text-white transition-colors cursor-pointer"
                >
                  Admin
                </button>
                <button
                  type="button"
                  onClick={() => quickDemoLogin('teacher')}
                  className="px-3 py-1.5 rounded-lg text-[12px] font-semibold border border-[#4A55B5]/30 bg-[#EEF0FB] text-[#4A55B5] hover:bg-[#4A55B5] hover:text-white transition-colors cursor-pointer"
                >
                  Teacher
                </button>
                <button
                  type="button"
                  onClick={() => quickDemoLogin('student')}
                  className="px-3 py-1.5 rounded-lg text-[12px] font-semibold border border-[#139A8A]/35 bg-[#E5F5F3] text-[#139A8A] hover:bg-[#139A8A] hover:text-white transition-colors cursor-pointer"
                >
                  Student
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Copyright driven from School Settings */}
        <div className="text-center text-[12px] text-[#6B7078] flex flex-wrap items-center justify-center gap-1.5">
          <span>
            &copy; {new Date().getFullYear()} {db.settings.schoolName} &middot; Session{' '}
            <span className="tabular-nums">{termLabel}</span>
          </span>
          <span>&bull;</span>
          <button type="button" onClick={() => setLegalDialog('privacy')} className="hover:underline">
            Privacy
          </button>
          <span>&bull;</span>
          <button type="button" onClick={() => setLegalDialog('terms')} className="hover:underline">
            Terms
          </button>
        </div>
      </div>

      {/* Continue with Google In-App Account Chooser Modal (no popups) */}
      {googleOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45">
          <div className="w-full max-w-md bg-white rounded-2xl border border-[#E6E6E1] shadow-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <GoogleMark className="w-5 h-5 shrink-0" />
                <div>
                  <h3 className="text-base font-semibold text-[#1E2229]">Choose a campus account</h3>
                  <p className="text-xs text-[#6B7078]">Continue to {db.settings.schoolName}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGoogleOpen(false)}
                aria-label="Close Google sign-in modal"
                className="p-1.5 rounded-lg text-[#585D66] hover:bg-[#F6F6F4]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] px-3.5 py-2.5 text-xs text-[#1E3A8A] leading-relaxed">
              External Google OAuth client keys are not configured in this workspace preview. Select one of your
              existing campus accounts below to sign in directly.
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  setGoogleOpen(false);
                  quickDemoLogin('admin', 'usr-admin');
                }}
                className="w-full flex items-center justify-between gap-3 p-3 rounded-xl border border-[#E3E8EE] hover:bg-[#F6F7F9] text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-[#0F1F3D] text-white flex items-center justify-center text-xs font-bold shrink-0">
                    AD
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0F1F3D] truncate">School Administrator</p>
                    <p className="text-xs text-[#4B5875] truncate">{db.settings.email}</p>
                  </div>
                </div>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#EFF6FF] text-[#1D4ED8]">
                  Admin
                </span>
              </button>

              {leadTeacher && (
                <button
                  type="button"
                  onClick={() => {
                    setGoogleOpen(false);
                    quickDemoLogin('teacher', leadTeacher.id);
                  }}
                  className="w-full flex items-center justify-between gap-3 p-3 rounded-xl border border-[#E3E8EE] hover:bg-[#F6F7F9] text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-[#4A55B5] text-white flex items-center justify-center text-xs font-bold shrink-0">
                      {leadTeacher.fullName
                        .split(' ')
                        .map((n) => n[0])
                        .slice(0, 2)
                        .join('')}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#0F1F3D] truncate">{leadTeacher.fullName}</p>
                      <p className="text-xs text-[#4B5875] truncate">{leadTeacher.email}</p>
                    </div>
                  </div>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#EEF0FB] text-[#4A55B5]">
                    Teacher
                  </span>
                </button>
              )}

              {leadStudent && (
                <button
                  type="button"
                  onClick={() => {
                    setGoogleOpen(false);
                    quickDemoLogin('student', leadStudent.id);
                  }}
                  className="w-full flex items-center justify-between gap-3 p-3 rounded-xl border border-[#E3E8EE] hover:bg-[#F6F7F9] text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-[#139A8A] text-white flex items-center justify-center text-xs font-bold shrink-0">
                      {leadStudent.fullName
                        .split(' ')
                        .map((n) => n[0])
                        .slice(0, 2)
                        .join('')}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#0F1F3D] truncate">{leadStudent.fullName}</p>
                      <p className="text-xs text-[#4B5875] truncate">ID: {leadStudent.loginId}</p>
                    </div>
                  </div>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#E5F5F3] text-[#139A8A]">
                    Student
                  </span>
                </button>
              )}
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setGoogleOpen(false)}
                className="px-4 py-2 rounded-lg text-xs font-semibold border border-[#D9D9D3] text-[#1E2229] hover:bg-[#F6F6F4]"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Campus Help Dialog */}
      {helpOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
          <div className="w-full max-w-md bg-white rounded-2xl border border-[#E6E6E1] shadow-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#1E2229]">Campus Portal Support</h3>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                aria-label="Close support dialog"
                className="p-1.5 rounded-lg text-[#585D66] hover:bg-[#F6F6F4]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 text-sm text-[#1E2229]">
              <p className="text-[#6B7078]">
                Contact the campus office at <strong>{db.settings.schoolName}</strong> if you need system access or
                your Login ID and password reset.
              </p>
              <div className="p-3 rounded-xl bg-[#F9F9F7] border border-[#E6E6E1] text-xs space-y-1">
                <p><strong>Phone:</strong> <span className="tabular-nums">{db.settings.phone}</span></p>
                <p><strong>Email:</strong> {db.settings.email}</p>
                <p><strong>Address:</strong> {db.settings.address}</p>
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E3A8A] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Privacy / Terms Dialog */}
      {legalDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
          <div className="w-full max-w-md bg-white rounded-2xl border border-[#E3E8EE] shadow-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#0F1F3D]">
                {legalDialog === 'privacy' ? 'Privacy Notice' : 'Portal Terms of Use'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalDialog(null)}
                aria-label="Close legal dialog"
                className="p-1.5 rounded-lg text-[#4B5875] hover:bg-[#F6F7F9]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-[#4B5875] leading-relaxed">
              {legalDialog === 'privacy'
                ? `${db.settings.schoolName} maintains student, parent, and staff records strictly for official educational administration, attendance verification, and fee billing.`
                : `Authorized staff, teachers, and students of ${db.settings.schoolName} must protect issued credentials and access only records permitted by their assigned portal role.`}
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setLegalDialog(null)}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E3A8A] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
