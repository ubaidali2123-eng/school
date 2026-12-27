import React, { useState } from 'react';
import { SchoolProvider, useSchool } from './context/SchoolContext';
import { LoginPage } from './components/LoginPage';
import { AdminLayout, AdminRoute } from './components/AdminLayout';
import { TeacherPortal } from './pages/portals/TeacherPortal';
import { StudentPortal } from './pages/portals/StudentPortal';
import { HomePage } from './pages/admin/HomePage';
import { ClassesPage } from './pages/admin/ClassesPage';
import { AttendancePage } from './pages/admin/AttendancePage';
import { AddStudentPage } from './pages/admin/AddStudentPage';
import { IdCardsPage } from './pages/admin/IdCardsPage';
import { GateScanPage } from './pages/admin/GateScanPage';
import { FaceEnrollmentPage } from './pages/admin/FaceEnrollmentPage';
import { TeachersModule } from './pages/admin/TeachersModule';
import { FeesModule } from './pages/admin/FeesModule';
import { AcademicModule } from './pages/admin/AcademicModule';
import { CommunicationModule } from './pages/admin/CommunicationModule';
import { WhatsAppDemoPage } from './pages/admin/WhatsAppDemoPage';
import { LibraryModule } from './pages/admin/library/LibraryModule';
import { WhatsAppModule } from './pages/admin/whatsapp/WhatsAppModule';
import { SocialMediaPage } from './pages/admin/SocialMediaPage';
import { CertificationModule } from './pages/admin/CertificationModule';
import { PayrollModule } from './pages/admin/PayrollModule';
import { InventoryModule } from './pages/admin/InventoryModule';
import { ReportsPage } from './pages/admin/ReportsPage';
import { SettingsPage } from './pages/admin/SettingsPage';
import { SchoolAssistantWidget } from './components/SchoolAssistantWidget';

const PortalRouter: React.FC = () => {
  const { session, hasPermission } = useSchool();
  const [route, setRoute] = useState<AdminRoute>(() => {
    try {
      const param = new URLSearchParams(window.location.search).get('adminRoute');
      if (param && param.startsWith('/admin/')) return param as AdminRoute;
    } catch {
      // ignore
    }
    return '/admin/home';
  });
  const [settingsTab, setSettingsTab] = useState<string | undefined>(undefined);

  if (!session) {
    return <LoginPage />;
  }

  if (session.portal === 'teacher') {
    return (
      <>
        <TeacherPortal />
        <SchoolAssistantWidget />
      </>
    );
  }

  if (session.portal === 'student') {
    return (
      <>
        <StudentPortal />
        <SchoolAssistantWidget />
      </>
    );
  }

  const handleNavigate = (nextRoute: AdminRoute, extra?: { settingsTab?: string }) => {
    setRoute(nextRoute);
    setSettingsTab(extra?.settingsTab);
  };

  const renderAdminContent = () => {
    switch (route) {
      case '/admin/home':
        return <HomePage onNavigate={handleNavigate} />;
      case '/admin/classes':
        return <ClassesPage onNavigateRoute={(r) => handleNavigate(r)} />;
      case '/admin/attendance':
        return <AttendancePage />;
      case '/admin/add-student':
        return <AddStudentPage />;
      case '/admin/id-cards':
        return <IdCardsPage />;
      case '/admin/gate-scan':
        return <GateScanPage />;
      case '/admin/face-enrollment':
        return <FaceEnrollmentPage />;
      case '/admin/teachers':
        return <TeachersModule section="profile" />;
      case '/admin/leave-approval':
        return <TeachersModule section="leave" />;
      case '/admin/teacher-attendance':
        return <TeachersModule section="attendance" />;
      case '/admin/teacher-efficiency':
        return <TeachersModule section="efficiency" />;
      case '/admin/add-teacher':
        return <TeachersModule section="add" />;
      case '/admin/teacher-meeting':
        return <TeachersModule section="meeting" />;
      case '/admin/fees-report':
        return <FeesModule section="report" />;
      case '/admin/submit-fees':
        return <FeesModule section="submit" />;
      case '/admin/voucher-generator':
        return <FeesModule section="voucher" />;
      case '/admin/fee-structure':
        return <FeesModule section="structure" />;
      case '/admin/timetable-school':
        return <AcademicModule section="timetable-school" />;
      case '/admin/timetable-classes':
        return <AcademicModule section="timetable-classes" />;
      case '/admin/timetable-teacher':
        return <AcademicModule section="timetable-teacher" />;
      case '/admin/exam-dashboard':
        return <AcademicModule section="exam-dashboard" />;
      case '/admin/exam-types':
        return <AcademicModule section="exam-types" />;
      case '/admin/results':
        return <AcademicModule section="results" />;
      case '/admin/report-card':
        return <AcademicModule section="report-card" />;
      case '/admin/paper-management':
        return <AcademicModule section="paper-management" />;
      case '/admin/notices':
        return <CommunicationModule section="notices" />;
      case '/admin/parent-communication':
        return <CommunicationModule section="parent" />;
      case '/admin/whatsapp-demo':
        return <WhatsAppDemoPage />;
      case '/admin/whatsapp-login':
        return (
          <WhatsAppModule
            section="login"
            onSwitchSection={(sec) =>
              handleNavigate(
                sec === 'login'
                  ? '/admin/whatsapp-login'
                  : sec === 'send'
                  ? '/admin/whatsapp-send'
                  : sec === 'queue'
                  ? '/admin/whatsapp-queue'
                  : sec === 'history'
                  ? '/admin/whatsapp-history'
                  : '/admin/whatsapp-safety'
              )
            }
          />
        );
      case '/admin/whatsapp-send':
        return (
          <WhatsAppModule
            section="send"
            onSwitchSection={(sec) =>
              handleNavigate(
                sec === 'login'
                  ? '/admin/whatsapp-login'
                  : sec === 'send'
                  ? '/admin/whatsapp-send'
                  : sec === 'queue'
                  ? '/admin/whatsapp-queue'
                  : sec === 'history'
                  ? '/admin/whatsapp-history'
                  : '/admin/whatsapp-safety'
              )
            }
          />
        );
      case '/admin/whatsapp-queue':
        return <WhatsAppModule section="queue" />;
      case '/admin/whatsapp-history':
        return <WhatsAppModule section="history" />;
      case '/admin/whatsapp-safety':
        return <WhatsAppModule section="safety" />;
      case '/admin/library-defaults':
        return <LibraryModule section="defaults" />;
      case '/admin/library-settings':
        return <LibraryModule section="settings" />;
      case '/admin/library-categories':
        return <LibraryModule section="categories" />;
      case '/admin/library-books':
        return <LibraryModule section="books" />;
      case '/admin/library-issue':
        return <LibraryModule section="issue" />;
      case '/admin/social-media':
      case '/admin/social/create':
      case '/admin/social/templates':
      case '/admin/social/carousel':
      case '/admin/social/collage':
      case '/admin/social/campaign':
      case '/admin/social/calendar':
      case '/admin/social/history':
      case '/admin/social/saved':
      case '/admin/social/approvals':
      case '/admin/social/settings': {
        if (!hasPermission('manage_social')) {
          return <HomePage onNavigate={handleNavigate} />;
        }
        const sectionMap: Record<string, 'create' | 'templates' | 'carousel' | 'collage' | 'campaign' | 'calendar' | 'history' | 'saved' | 'approvals' | 'settings'> = {
          '/admin/social-media': 'create',
          '/admin/social/create': 'create',
          '/admin/social/templates': 'templates',
          '/admin/social/carousel': 'carousel',
          '/admin/social/collage': 'collage',
          '/admin/social/campaign': 'campaign',
          '/admin/social/calendar': 'calendar',
          '/admin/social/history': 'history',
          '/admin/social/saved': 'saved',
          '/admin/social/approvals': 'approvals',
          '/admin/social/settings': 'settings',
        };
        const activeSection = sectionMap[route] || 'create';
        return (
          <SocialMediaPage
            activeSection={activeSection}
            onNavigateSection={(sec) => handleNavigate(`/admin/social/${sec}` as AdminRoute)}
          />
        );
      }
      case '/admin/student-certificates':
        return (
          <CertificationModule
            section="certificates"
            onSwitchSection={(s) =>
              handleNavigate(s === 'templates' ? '/admin/certificate-templates' : '/admin/student-certificates')
            }
          />
        );
      case '/admin/certificate-templates':
        return (
          <CertificationModule
            section="templates"
            onSwitchSection={(s) =>
              handleNavigate(s === 'templates' ? '/admin/certificate-templates' : '/admin/student-certificates')
            }
          />
        );
      case '/admin/monthly-payroll':
        return <PayrollModule section="monthly" />;
      case '/admin/salary-setup':
        return <PayrollModule section="setup" />;
      case '/admin/stock-directory':
        return <InventoryModule section="directory" />;
      case '/admin/stock-allocations':
        return <InventoryModule section="allocations" />;
      case '/admin/reports':
        return <ReportsPage />;
      case '/admin/settings':
        return hasPermission('manage_settings') ? (
          <SettingsPage initialTab={settingsTab} />
        ) : (
          <HomePage onNavigate={handleNavigate} />
        );
      default:
        return <HomePage onNavigate={handleNavigate} />;
    }
  };

  return (
    <>
      <AdminLayout route={route} onNavigate={handleNavigate}>
        {renderAdminContent()}
      </AdminLayout>
      <SchoolAssistantWidget />
    </>
  );
};

export default function App() {
  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const finePointer = window.matchMedia?.('(hover: hover) and (pointer: fine)');
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (finePointer && !finePointer.matches) return;
    if (reducedMotion && reducedMotion.matches) return;

    let raf = 0;
    let pendingTarget: HTMLElement | null = null;
    let pendingX = 0;
    let pendingY = 0;

    const flush = () => {
      raf = 0;
      if (!pendingTarget) return;
      const rect = pendingTarget.getBoundingClientRect();
      pendingTarget.style.setProperty('--x', `${pendingX - rect.left}px`);
      pendingTarget.style.setProperty('--y', `${pendingY - rect.top}px`);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const target = e.target as HTMLElement | null;
      const card = target?.closest?.('.spotlight-card, .surface-card, [data-spotlight]') as HTMLElement | null;
      if (!card) return;
      pendingTarget = card;
      pendingX = e.clientX;
      pendingY = e.clientY;
      if (!raf) raf = window.requestAnimationFrame(flush);
    };

    document.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => {
      document.removeEventListener('pointermove', onPointerMove);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <SchoolProvider>
      <PortalRouter />
    </SchoolProvider>
  );
}
