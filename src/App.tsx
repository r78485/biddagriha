/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy } from 'react';
import { HashRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { useAuthStore } from './store/useAuthStore';
import { useAppStore } from './store/useAppStore';
import { Role } from './types';
import Login from './pages/Login';
import OnboardingWizard from './pages/OnboardingWizard';
import Dashboard from './pages/Dashboard';
import Layout from './components/Layout';
import { RouteLoadingFallback } from './components/common/RouteLoadingFallback';
import { ErrorBoundary } from './components/ErrorBoundary';
import { migrateZustandToDexie } from './db/database';
import { lazyWithRetry } from './utils/lazyWithRetry';
import { useSystemFontSync } from './hooks/useSystemFontSync';
import { useUiPreferencesSync } from './hooks/useUiPreferencesSync';
import { VersionUpgradeWelcomeModal } from './components/ui/VersionUpgradeWelcomeModal';
import { MotionConfig } from 'motion/react';

// Route-Level Lazy Loading for Secondary Pages (F-27)
const Institution = lazyWithRetry(() => import('./pages/Institution'));
const InstitutionSettings = lazyWithRetry(() => import('./pages/InstitutionSettings'));
const MasterDataSettingsPage = lazyWithRetry(() => import('./pages/MasterDataSettings'));
const AddressManagement = lazyWithRetry(() => import('./pages/AddressManagement'));
const HostelManagementPage = lazyWithRetry(() => import('./pages/institution/HostelManagementPage'));

const StudentsHome = lazyWithRetry(() => import('./pages/StudentsHome'));
const AdmissionEnrollment = lazyWithRetry(() => import('./pages/AdmissionEnrollment'));
const Students = lazyWithRetry(() => import('./pages/Students'));
const StudentAttendanceWorkspace = lazyWithRetry(() => import('./pages/students/StudentAttendanceWorkspace'));
const GuardianWorkspace = lazyWithRetry(() => import('./pages/students/GuardianWorkspace'));
const StudentFollowup = lazyWithRetry(() => import('./pages/students/followup/StudentFollowup'));
const StudentIdCard = lazyWithRetry(() => import('./pages/StudentIdCard').then(m => ({ default: m.StudentIdCard })));
const ScholarshipsHome = lazyWithRetry(() => import('./pages/scholarships/ScholarshipsHome'));
const StudentWithdrawalPage = lazyWithRetry(() => import('./pages/students/withdrawal/StudentWithdrawalPage'));
const StudentPromotionPage = lazyWithRetry(() => import('./pages/students/promotion/StudentPromotionPage'));
const StudentTransferPage = lazyWithRetry(() => import('./pages/students/transfer/StudentTransferPage'));
const StudentDisciplinePage = lazyWithRetry(() => import('./pages/students/discipline/StudentDisciplinePage'));
const StudentAlumniPage = lazyWithRetry(() => import('./pages/students/alumni/StudentAlumniPage'));

const Testimonial = lazyWithRetry(() => import('./pages/Testimonial'));
const Communication = lazyWithRetry(() => import('./pages/communication/Communication'));

const Academic = lazyWithRetry(() => import('./pages/Academic'));
const ClassAndSection = lazyWithRetry(() => import('./pages/ClassAndSection'));
const Curriculum = lazyWithRetry(() => import('./pages/academic/Curriculum'));
const ClassRoutineWorkspace = lazyWithRetry(() => import('./pages/academic/ClassRoutineWorkspace'));
const TeacherPortal = lazyWithRetry(() => import('./pages/teacher/TeacherPortal'));

const ExamHome = lazyWithRetry(() => import('./pages/exam/ExamHome'));

const HumanResources = lazyWithRetry(() => import('./pages/HumanResources'));
const CommitteeModule = lazyWithRetry(() => import('./pages/committee/CommitteeModule'));

const Administration = lazyWithRetry(() => import('./pages/Administration'));
const Finance = lazyWithRetry(() => import('./pages/Finance'));
const SystemAdmin = lazyWithRetry(() => import('./pages/SystemAdmin'));
const MigrationHub = lazyWithRetry(() => import('./pages/MigrationHub').then(m => ({ default: m.MigrationHub })));
const Support = lazyWithRetry(() => import('./pages/Support'));

const Activities = lazyWithRetry(() => import('./pages/Activities'));
const Website = lazyWithRetry(() => import('./pages/Website'));
const Reports = lazyWithRetry(() => import('./pages/Reports'));

const TestimonialVerificationPage = lazyWithRetry(() => import('./pages/TestimonialVerificationPage'));
const TransferCertificateVerificationPage = lazyWithRetry(() => import('./pages/TransferCertificateVerificationPage'));
const ProgressReportVerificationPage = lazyWithRetry(() => import('./pages/ProgressReportVerificationPage'));
const PublicTransferApplicationPage = lazyWithRetry(() => import('./pages/PublicTransferApplicationPage'));
const PublicWebsitePage = lazyWithRetry(() => import('./pages/PublicWebsitePage'));
const PlannedModuleView = lazyWithRetry(() => import('./components/common/PlannedModuleView').then(m => ({ default: m.PlannedModuleView })));

const RequireRole: React.FC<{ children: React.ReactNode; allowedRoles: Role[] }> = ({ children, allowedRoles }) => {
  const { activeRole, currentUser, isAuthenticated } = useAuthStore();
  const { designationPermissions } = useAppStore();
  const location = useLocation();

  // Strict Default-Deny: If not authenticated or role is missing/corrupted, reject access
  if (!isAuthenticated || !activeRole || !allowedRoles.includes(activeRole)) {
    return <Navigate to="/" replace />;
  }

  // RBAC checks for users other than super_admin
  if (activeRole !== 'super_admin' && currentUser) {
    let activeModules: string[] | undefined = currentUser.allowedModules;

    if (!activeModules && currentUser.designationId) {
      const dp = designationPermissions?.find(p => p.designationId === currentUser.designationId);
      if (dp) activeModules = dp.allowedModules;
    }

    if (activeModules) {
      const path = location.pathname;
      let requiredModuleId = '';

      if (path.startsWith('/students')) requiredModuleId = 'students';
      else if (path.startsWith('/academic')) requiredModuleId = 'academic';
      else if (path.startsWith('/exam')) requiredModuleId = 'examination';
      else if (path.startsWith('/testimonial')) requiredModuleId = 'testimonial';
      else if (path.startsWith('/hr')) requiredModuleId = 'hr';
      else if (path.startsWith('/committee')) requiredModuleId = 'committee';
      else if (path.startsWith('/finance')) requiredModuleId = 'finance';
      else if (path.startsWith('/communication')) requiredModuleId = 'communication';
      else if (path.startsWith('/reports')) requiredModuleId = 'reports';
      else if (path.startsWith('/activities')) requiredModuleId = 'activities';
      else if (path.startsWith('/institution')) requiredModuleId = 'institution';
      else if (path.startsWith('/website')) requiredModuleId = 'website';
      else if (path.startsWith('/system')) requiredModuleId = 'system';
      else if (path === '/') requiredModuleId = 'dashboard';

      const teacherFeeCollectionOverride = activeRole === 'teacher' && requiredModuleId === 'finance';
      if (
        requiredModuleId &&
        !teacherFeeCollectionOverride &&
        !activeModules.includes(requiredModuleId) &&
        !(requiredModuleId === 'committee' && activeModules.includes('hr'))
      ) {
        return (
          <div className="flex min-h-[calc(100dvh-9rem)] items-center justify-center p-4 sm:p-8">
            <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-rose-200 dark:border-rose-900/60 p-6 sm:p-8 max-w-md w-full text-center space-y-4">
              <div className="w-14 h-14 sm:w-16 sm:h-16 bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 rounded-full flex items-center justify-center mx-auto">
                <svg className="w-7 h-7 sm:w-8 sm:h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">Access Restricted</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">You do not have permission to access this module based on your role/designation. Please contact your system administrator.</p>
            </div>
          </div>
        );
      }
    }
  }

  return <>{children}</>;
};

const RoleBasedHome: React.FC = () => {
  const activeRole = useAuthStore((s) => s.activeRole);
  if (activeRole === 'teacher') {
    return <TeacherPortal />;
  }
  return <Dashboard />;
};

export default function App() {
  const { _hasHydrated, isOnboarded, isAuthenticated, setHasHydrated } = useAuthStore();

  // Safety fallback: if IndexedDB hydration is blocked or delayed in restricted browser sandboxes,
  // ensure the app becomes interactive within 1.5 seconds instead of remaining stuck indefinitely
  React.useEffect(() => {
    if (!_hasHydrated) {
      const timer = setTimeout(() => {
        setHasHydrated(true);
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [_hasHydrated, setHasHydrated]);

  const whiteLabel = useAppStore(state => state.whiteLabel);
  const institution = useAppStore(state => state.institution);
  const systemFontSettings = useAppStore(state => state.systemFontSettings);

  // Universal System Font Orchestrator (F-19) & Theme/Density Sync
  useSystemFontSync();
  useUiPreferencesSync();

  React.useEffect(() => {
    // Run migration sequence if needed once on boot
    import('./db/startupOrchestrator').then(m => m.startupOrchestrator.runStartupSequence());
  }, []);

  React.useEffect(() => {
    if (!isAuthenticated) return;
    // Post-login durable SQLite hydration: restores students, staff, examResults, and exam settings
    // from crash-safe SQLite (WAL + FULL sync) even if Chromium IndexedDB was damaged by a power cut.
    import('./db/startupOrchestrator').then(m =>
      m.startupOrchestrator.hydrateAuthenticatedDesktopData()
    );
  }, [isAuthenticated]);

  React.useEffect(() => {
    const appName = whiteLabel?.enabled && whiteLabel.appName ? whiteLabel.appName : (institution?.nameBn || institution?.name || 'বিদ্যাগৃহ (Biddyagriho)');
    const appIcon = whiteLabel?.enabled && whiteLabel.appIcon ? whiteLabel.appIcon : (institution?.logoUrl || './icon.svg');
    
    document.title = appName;
    
    let link = document.querySelector("link[rel~='icon']") as HTMLLinkElement;
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.href = appIcon;
  }, [whiteLabel, institution]);

  if (!_hasHydrated) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
        <div className="animate-pulse flex flex-col items-center">
          <div className="w-10 h-10 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin mb-4"></div>
          <div className="text-slate-400 font-medium text-sm">অপেক্ষা করুন...</div>
        </div>
      </div>
    );
  }

  // Allow public Institutional Website (#/site) without requiring ERP authentication (Mode B)
  if (typeof window !== 'undefined' && (window.location.hash === '#/site' || window.location.hash.startsWith('#/site/'))) {
    return (
      <MotionConfig reducedMotion="user">
        <ErrorBoundary>
          <Router>
            <Suspense fallback={<RouteLoadingFallback />}>
              <Routes>
                <Route path="/site" element={<PublicWebsitePage />} />
                <Route path="/site/*" element={<PublicWebsitePage />} />
                <Route path="/login" element={<Login />} />
                <Route path="*" element={<Navigate to="/site" replace />} />
              </Routes>
            </Suspense>
          </Router>
        </ErrorBoundary>
      </MotionConfig>
    );
  }

  // Allow public QR Testimonial, TC, Progress Report Verification & Channel A TC Application without requiring authentication
  if (
    typeof window !== 'undefined' &&
    (window.location.hash.startsWith('#/verify/testimonial') ||
      window.location.hash.startsWith('#/verify/tc') ||
      window.location.hash.startsWith('#/verify/progress') ||
      window.location.hash.startsWith('#/public/tc-apply'))
  ) {
    return (
      <MotionConfig reducedMotion="user">
        <ErrorBoundary>
          <Router>
            <Suspense fallback={<RouteLoadingFallback />}>
              <Routes>
                <Route path="/verify/testimonial" element={<TestimonialVerificationPage />} />
                <Route path="/verify/testimonial/:token" element={<TestimonialVerificationPage />} />
                <Route path="/verify/tc" element={<TransferCertificateVerificationPage />} />
                <Route path="/verify/tc/:token" element={<TransferCertificateVerificationPage />} />
                <Route path="/verify/progress" element={<ProgressReportVerificationPage />} />
                <Route path="/public/tc-apply" element={<PublicTransferApplicationPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </Router>
        </ErrorBoundary>
      </MotionConfig>
    );
  }

  if (!isOnboarded) {
    return (
      <MotionConfig reducedMotion="user">
        <ErrorBoundary>
          <OnboardingWizard />
        </ErrorBoundary>
      </MotionConfig>
    );
  }

  if (!isAuthenticated) {
    return (
      <MotionConfig reducedMotion="user">
        <ErrorBoundary>
          <Login />
        </ErrorBoundary>
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
      <Toaster 
        position="top-right" 
        gutter={8}
        containerStyle={{
          top: 'calc(16px + env(safe-area-inset-top, 0px))',
          right: 12,
          left: 12,
          zIndex: 999999,
        }}
        toastOptions={{
          duration: 3500,
          style: {
            fontFamily: "'Hind Siliguri', 'Noto Sans Bengali', system-ui, sans-serif",
            fontSize: '13.5px',
            fontWeight: 500,
            borderRadius: '12px',
            padding: '12px 16px',
            maxWidth: 'min(420px, calc(100vw - 24px))',
            boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.12), 0 8px 10px -6px rgba(0, 0, 0, 0.08)',
            border: '1px solid #e2e8f0',
            color: '#1e293b',
            background: '#ffffff',
          },
          success: {
            duration: 3500,
            iconTheme: {
              primary: '#059669',
              secondary: '#ffffff',
            },
            style: {
              borderLeft: '4px solid #059669',
            },
          },
          error: {
            duration: 4000,
            iconTheme: {
              primary: '#e11d48',
              secondary: '#ffffff',
            },
            style: {
              borderLeft: '4px solid #e11d48',
            },
          },
        }}
      />
      <VersionUpgradeWelcomeModal />
      <Router>
        <Layout>
          <Suspense fallback={<RouteLoadingFallback />}>
            <Routes>
              <Route path="/" element={<RoleBasedHome />} />
              
              {/* Institution Routes - Admins Only */}
              <Route path="/institution" element={<RequireRole allowedRoles={['super_admin', 'admin']}><Institution /></RequireRole>} />
              <Route path="/institution/settings" element={<RequireRole allowedRoles={['super_admin', 'admin']}><InstitutionSettings /></RequireRole>} />
              <Route path="/institution/master-data" element={<RequireRole allowedRoles={['super_admin', 'admin']}><MasterDataSettingsPage /></RequireRole>} />
              <Route path="/institution/bank-payment" element={<Navigate to="/institution/master-data" replace />} />
              <Route path="/institution/address" element={<RequireRole allowedRoles={['super_admin', 'admin']}><AddressManagement /></RequireRole>} />
              <Route path="/institution/hostel" element={<RequireRole allowedRoles={['super_admin', 'admin']}><HostelManagementPage /></RequireRole>} />
              <Route path="/system/master-data" element={<Navigate to="/institution/master-data" replace />} />
              
              {/* Student Routes */}
              <Route path="/students" element={<RequireRole allowedRoles={['super_admin', 'admin', 'teacher', 'accountant', 'staff']}><StudentsHome /></RequireRole>} />
              <Route path="/students/admission" element={<RequireRole allowedRoles={['super_admin', 'admin']}><AdmissionEnrollment /></RequireRole>} />
              <Route path="/students/list" element={<RequireRole allowedRoles={['super_admin', 'admin', 'teacher', 'accountant', 'staff']}><Students /></RequireRole>} />
              <Route path="/students/attendance" element={<RequireRole allowedRoles={['super_admin', 'admin', 'teacher']}><StudentAttendanceWorkspace /></RequireRole>} />
              <Route path="/students/guardian" element={<RequireRole allowedRoles={['super_admin', 'admin', 'teacher', 'accountant']}><GuardianWorkspace /></RequireRole>} />
              <Route path="/students/followup" element={<RequireRole allowedRoles={['super_admin', 'admin', 'teacher']}><StudentFollowup /></RequireRole>} />
              <Route path="/students/followup/*" element={<RequireRole allowedRoles={['super_admin', 'admin', 'teacher']}><StudentFollowup /></RequireRole>} />
              <Route path="/students/id-card" element={<RequireRole allowedRoles={['super_admin', 'admin', 'teacher', 'accountant', 'staff']}><StudentIdCard /></RequireRole>} />
              <Route path="/students/scholarships" element={<RequireRole allowedRoles={['super_admin', 'admin', 'teacher']}><ScholarshipsHome /></RequireRole>} />
              <Route path="/students/withdrawal" element={<RequireRole allowedRoles={['super_admin', 'admin', 'teacher', 'accountant', 'staff']}><StudentWithdrawalPage /></RequireRole>} />
              <Route path="/students/promotion" element={<RequireRole allowedRoles={['super_admin', 'admin']}><StudentPromotionPage /></RequireRole>} />
              <Route path="/students/transfer" element={<RequireRole allowedRoles={['super_admin', 'admin']}><StudentTransferPage /></RequireRole>} />
              <Route path="/students/discipline" element={<RequireRole allowedRoles={['super_admin', 'admin', 'teacher']}><StudentDisciplinePage /></RequireRole>} />
              <Route path="/students/alumni" element={<RequireRole allowedRoles={['super_admin', 'admin', 'teacher', 'accountant', 'staff']}><StudentAlumniPage /></RequireRole>} />
              
              {/* Testimonial & Certificates */}
              <Route path="/testimonial" element={<RequireRole allowedRoles={['super_admin', 'admin']}><Testimonial /></RequireRole>} />
              <Route path="/communication" element={<RequireRole allowedRoles={['super_admin', 'admin']}><Communication /></RequireRole>} />
              
              {/* Academic - Teachers & Admins */}
              <Route path="/academic" element={<RequireRole allowedRoles={['super_admin', 'admin', 'teacher']}><Academic /></RequireRole>} />
              <Route path="/academic/class-section" element={<RequireRole allowedRoles={['super_admin', 'admin']}><ClassAndSection /></RequireRole>} />
              <Route path="/academic/curriculum" element={<RequireRole allowedRoles={['super_admin', 'admin', 'teacher']}><Curriculum /></RequireRole>} />
              <Route path="/academic/class-routine" element={<RequireRole allowedRoles={['super_admin', 'admin']}><ClassRoutineWorkspace /></RequireRole>} />
              <Route path="/teacher-portal" element={<RequireRole allowedRoles={['teacher']}><TeacherPortal /></RequireRole>} />

              {/* Examination Module: Unified Single-View Dashboard */}
              <Route path="/exam" element={<RequireRole allowedRoles={['super_admin', 'admin', 'teacher']}><ExamHome /></RequireRole>} />
              <Route path="/exam/settings" element={<Navigate to="/exam?tab=settings" replace />} />
              <Route path="/exam/routine" element={<Navigate to="/exam?tab=routine" replace />} />
              <Route path="/exam/admit-card" element={<Navigate to="/exam?tab=admit-card" replace />} />
              <Route path="/exam/seat-planning" element={<Navigate to="/exam?tab=seat-planning" replace />} />
              <Route path="/exam/seat-plan" element={<Navigate to="/exam?tab=seat-planning" replace />} />
              <Route path="/exam/results" element={<Navigate to="/exam?tab=results" replace />} />
              <Route path="/exam/certificates" element={<Navigate to="/exam?tab=certificates" replace />} />
              
              {/* HR / Admin / Finance */}
              <Route path="/hr" element={<RequireRole allowedRoles={['super_admin', 'admin', 'accountant', 'staff']}><HumanResources /></RequireRole>} />
              <Route path="/hr/staff" element={<RequireRole allowedRoles={['super_admin', 'admin', 'accountant', 'staff']}><HumanResources /></RequireRole>} />
              <Route path="/hr/committee" element={<Navigate to="/committee" replace />} />
              <Route path="/hr/*" element={<RequireRole allowedRoles={['super_admin', 'admin', 'accountant', 'staff']}><HumanResources /></RequireRole>} />

              {/* Standalone Managing Committee (ব্যবস্থাপনা কমিটি) Module */}
              <Route path="/committee" element={<RequireRole allowedRoles={['super_admin', 'admin', 'staff']}><CommitteeModule /></RequireRole>} />
              <Route path="/committee/*" element={<RequireRole allowedRoles={['super_admin', 'admin', 'staff']}><CommitteeModule /></RequireRole>} />
              
              <Route path="/administration" element={<RequireRole allowedRoles={['super_admin', 'admin']}><Administration /></RequireRole>} />
              <Route path="/finance" element={<RequireRole allowedRoles={['super_admin', 'admin', 'accountant', 'teacher']}><Finance /></RequireRole>} />
              
              {/* System Admin - Super Admin Only */}
              <Route path="/system" element={<RequireRole allowedRoles={['super_admin']}><SystemAdmin /></RequireRole>} />
              <Route path="/migration" element={<RequireRole allowedRoles={['super_admin']}><MigrationHub /></RequireRole>} />
              
              {/* General Support */}
              <Route path="/support" element={<RequireRole allowedRoles={['super_admin', 'admin', 'teacher', 'accountant', 'staff']}><Support /></RequireRole>} />
              
              {/* Operational Modules */}
              <Route path="/activities" element={<RequireRole allowedRoles={['super_admin', 'admin', 'staff']}><Activities /></RequireRole>} />
              <Route path="/website" element={<RequireRole allowedRoles={['super_admin', 'admin']}><Website /></RequireRole>} />
              <Route path="/reports" element={<RequireRole allowedRoles={['super_admin', 'admin', 'accountant']}><Reports /></RequireRole>} />

              {/* Public Verification Routes (No login required) */}
              <Route path="/verify/testimonial" element={<TestimonialVerificationPage />} />
              <Route path="/verify/testimonial/:token" element={<TestimonialVerificationPage />} />
              <Route path="/verify/tc" element={<TransferCertificateVerificationPage />} />
              <Route path="/verify/tc/:token" element={<TransferCertificateVerificationPage />} />
              <Route path="/verify/progress" element={<ProgressReportVerificationPage />} />
              <Route path="/public/tc-apply" element={<PublicTransferApplicationPage />} />

              {/* Truthful Planned Module Roadmap Views */}
              <Route path="/planned/:moduleId" element={<PlannedModuleView />} />
              <Route path="/roadmap/:moduleId" element={<PlannedModuleView />} />
            </Routes>
          </Suspense>
        </Layout>
      </Router>
    </ErrorBoundary>
    </MotionConfig>
  );
}
