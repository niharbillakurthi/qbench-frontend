import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { lazy, Suspense, useEffect } from 'react'
import { createBrowserRouter, Navigate, RouterProvider, useParams } from 'react-router-dom'
import { AdminRoute, AuthProvider, CollegeRoute, StudentRoute } from '../shared/auth/AuthContext'
import { ConfirmProvider } from '../shared/components/Confirm'
import { CourseSkeleton, LessonSkeleton, PageSkeleton, ShellSkeleton } from '../shared/components/Skeleton'
import { ToastProvider } from '../shared/components/Toast'
import { SiteLayout } from '../shared/layout/SiteLayout'
import { QBENCH_COURSE_PATH, SITE } from '../data/site'
import { HomePage } from '../pages/home/HomePage'

const LoginPage = lazy(() => import('../pages/login/LoginPage'))
const NotFoundPage = lazy(() => import('../pages/not-found/NotFoundPage'))
const ModulePage = lazy(() => import('../pages/modules/ModulePage'))
const QuizTakePage = lazy(() => import('../pages/modules/QuizTakePage'))
const CoursesCatalogPage = lazy(() => import('../pages/courses/CoursesCatalogPage'))
const CourseOverviewPage = lazy(() => import('../pages/courses/CourseOverviewPage'))
const BenchTourPage = lazy(() => import('../pages/bench-tour/BenchTourPage'))
const AdminApp = lazy(() => import('../pages/admin/AdminApp'))
const CollegeApp = lazy(() => import('../pages/college/CollegeApp'))
const ModulePreviewPage = lazy(() => import('../pages/admin/ModulePreviewPage'))
const MyCoursesPage = lazy(() => import('../pages/student/MyCoursesPage'))
const ProfilePage = lazy(() => import('../pages/student/ProfilePage'))
const EnquiryPage = lazy(() => import('../pages/enquiry/EnquiryPage'))
const LabsFamilyPage = lazy(() => import('../pages/labs/LabsFamilyPage'))
const LabProductPage = lazy(() => import('../pages/labs/LabProductPage'))
const StudentsPage = lazy(() => import('../pages/student/StudentsPage'))
const ContactPage = lazy(() => import('../pages/contact/ContactPage'))
const EnquiryThanksPage = lazy(() =>
  import('../pages/enquiry/EnquiryPage').then((module) => ({ default: module.EnquiryThanksPage })),
)
const SetPasswordPage = lazy(() => import('../pages/auth/SetPasswordPage'))
const ForgotPasswordPage = lazy(() =>
  import('../pages/auth/SetPasswordPage').then((module) => ({ default: module.ForgotPasswordPage })),
)
const SuperAdminRecoveryPage = lazy(() => import('../pages/auth/SuperAdminRecoveryPage'))
const withSuspense = (element, fallback = <PageSkeleton />) => <Suspense fallback={fallback}>{element}</Suspense>

function LegacyModulePathRedirect() {
  const rest = useParams()['*'] ?? ''
  return <Navigate to={rest ? `${QBENCH_COURSE_PATH}/modules/${rest}` : QBENCH_COURSE_PATH} replace />
}

export const router = createBrowserRouter([
  {
    element: <SiteLayout />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/login', element: withSuspense(<LoginPage />) },
      { path: '/forgot-password', element: withSuspense(<ForgotPasswordPage />) },
      { path: '/superadmin-recovery', element: withSuspense(<SuperAdminRecoveryPage />) },
      { path: '/set-password', element: withSuspense(<SetPasswordPage />) },
      {
        path: '/reset-password',
        element: withSuspense(<SetPasswordPage mode="reset" />),
      },
      { path: '/enquiry', element: withSuspense(<EnquiryPage />) },
      { path: '/enquiry/thanks', element: withSuspense(<EnquiryThanksPage />) },
      { path: '/contact', element: withSuspense(<ContactPage />) },
      {
        path: '/my-courses',
        element: withSuspense(
          <StudentRoute>
            <MyCoursesPage />
          </StudentRoute>,
        ),
      },
      {
        path: '/profile',
        element: withSuspense(
          <StudentRoute>
            <ProfilePage />
          </StudentRoute>,
        ),
      },
      { path: '/labs', element: withSuspense(<LabsFamilyPage />, <CourseSkeleton />) },
      { path: '/labs/:slug', element: withSuspense(<LabProductPage />, <CourseSkeleton />) },
      { path: '/institutions', element: <Navigate to="/" replace /> },
      { path: '/students', element: withSuspense(<StudentsPage />) },
      { path: '/resources', element: <Navigate to="/#resources" replace /> },
      { path: '/about', element: <CompanyAboutRedirect /> },
      { path: '/courses', element: withSuspense(<CoursesCatalogPage />, <CourseSkeleton />) },
      { path: '/courses/:slug', element: withSuspense(<CourseOverviewPage />, <CourseSkeleton />) },
      { path: '/courses/:slug/modules/*', element: withSuspense(<ModulePage />, <LessonSkeleton />) },
      {
        path: '/courses/:slug/quizzes/:quizId',
        element: withSuspense(
          <StudentRoute>
            <QuizTakePage />
          </StudentRoute>,
          <LessonSkeleton />,
        ),
      },
      { path: '/modules', element: <Navigate to={QBENCH_COURSE_PATH} replace /> },
      { path: '/modules/*', element: <LegacyModulePathRedirect /> },
      { path: '*', element: withSuspense(<NotFoundPage />) },
    ],
  },
  // Standalone: no site header, footer or links, and not linked from anywhere.
  { path: '/bench-tour', element: withSuspense(<BenchTourPage />, null) },
  {
    path: '/admin/preview/:courseId/:moduleId',
    element: withSuspense(
      <AdminRoute>
        <ModulePreviewPage />
      </AdminRoute>,
      <ShellSkeleton />
    ),
  },
  {
    path: '/admin/preview/:moduleId',
    element: (
      <AdminRoute>
        <LegacyPreviewRedirect />
      </AdminRoute>
    ),
  },
  {
    path: '/admin/*',
    element: withSuspense(
      <AdminRoute>
        <AdminApp />
      </AdminRoute>,
      <ShellSkeleton />
    ),
  },
  {
    path: '/college/*',
    element: withSuspense(
      <CollegeRoute>
        <CollegeApp />
      </CollegeRoute>,
      <ShellSkeleton />,
    ),
  },
])

function CompanyAboutRedirect() {
  useEffect(() => {
    window.location.replace(SITE.companySite)
  }, [])
  return null
}

function LegacyPreviewRedirect() {
  return <Navigate to="/admin/courses" replace />
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 60_000, retry: 1, refetchOnWindowFocus: false },
  },
})

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ToastProvider>
          <ConfirmProvider>
            <RouterProvider router={router} />
          </ConfirmProvider>
        </ToastProvider>
      </AuthProvider>
    </QueryClientProvider>
  )
}