import { withTimeout } from '@/lib/use-async-resource'
import React, { Suspense, lazy, startTransition, useEffect, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Container from '@mui/material/Container'
import Typography from '@mui/material/Typography'
import { Footer } from '@/components/footer'
import { Header } from '@/components/header'
import { SpinnerCustom } from '@/components/spinner'
import { PortalSkeleton } from '@/components/route-skeleton'
import Reveal from '@/components/motion/reveal'
import SignInPage from '@/components/auth/sign-in-page'
import SetPasswordPage from '@/components/auth/set-password-page'
import { navigateTo } from '@/lib/navigation'
import { SITE_NAME } from '@/lib/site'
import { type Course } from '@/interfaces/course'
import { getAuthenticatedUser, getCourses } from '@/services/api'

const loadSection = <Props extends object = {}>(load: () => Promise<{ default: React.ComponentType<Props> }>) => lazy(load)

const AdminDashboard = loadSection(() => import('@/components/admin/admin-dashboard'))
const CourseDetailPage = loadSection(() => import('@/components/course/course-detail-page'))
const CourseMarketplacePage = loadSection(() => import('@/components/course/course-marketplace-page'))
const CourseCartPage = loadSection(() => import('@/components/course/course-cart-page'))
const CheckoutPage = loadSection(() => import('@/components/course/checkout-page'))
const TrainingProgramsPage = loadSection<{ courses: Course[]; coursesLoading?: boolean; coursesError?: string | null; onRetryCourses?: () => void; darkMode: boolean; onToggleDarkMode: () => void; programId?: string; classId?: number }>(() => import('@/components/home/training-programs-page'))
const StudentDashboard = loadSection(() => import('@/components/course/student-dashboard'))
const AccountSecurity = loadSection(() => import('@/components/course/account-security'))
const TutorDashboard = loadSection(() => import('@/components/tutor/tutor-dashboard'))
const PracticeExamCatalog = loadSection(() => import('@/components/practice/practice-exam-catalog'))
const PracticeExamPlayer = loadSection(() => import('@/components/practice/practice-exam-player'))
const InfoPage = loadSection(() => import('@/components/info/info-page'))
const BookstorePage = lazy(() => import('@/components/bookstore/bookstore-page').then((module) => ({ default: module.BookstorePage })))

const HomeHero = loadSection(() => import('@/components/home/hero'))
const HomeDotNetPillars = loadSection(() => import('@/components/home/dotnet-pillars'))
const HomeWhySkillsaint = loadSection(() => import('@/components/home/why-skillsaint'))
const HomeFeature = loadSection(() => import('@/components/home/feature'))
const HomePopularCourse = loadSection<{ courses: Course[]; isLoading?: boolean; error?: string | null; onRetry?: () => void }>(() => import('@/components/home/popular-courses'))
const HomeTrainingPrograms = loadSection<{ courses: Course[]; coursesLoading?: boolean }>(() => import('@/components/home/training-programs'))
const HomeTestimonial = loadSection(() => import('@/components/home/testimonial'))
const HomeOurMentors = loadSection(() => import('@/components/home/mentors'))
const HomeNewsLetter = loadSection(() => import('@/components/home/newsletter'))

interface AppProps {
  darkMode: boolean
  onToggleDarkMode: () => void
}

const getAdminPageTitle = (pathname: string) => {
  const normalizedPath = pathname.replace(/\/$/, '') || '/admin'
  if (normalizedPath === '/admin') return 'Overview'
  if (normalizedPath === '/admin/profile') return 'Admin Profile'
  if (normalizedPath === '/admin/courses/new') return 'New Course'
  if (/^\/admin\/courses\/\d+\/edit$/.test(normalizedPath)) return 'Edit Course'
  if (normalizedPath === '/admin/courses') return 'Programs & Courses'
  if (normalizedPath === '/admin/registrations') return 'Registrations'
  if (normalizedPath === '/admin/classes/pending') return 'Pending Scheduling'
  if (normalizedPath === '/admin/classes/new') return 'New Class'
  if (/^\/admin\/classes\/\d+$/.test(normalizedPath)) return 'Class Details'
  if (normalizedPath === '/admin/classes' || normalizedPath === '/admin/classes/active') return 'Active Classes'
  if (normalizedPath === '/admin/tutors/new') return 'New Tutor'
  if (/^\/admin\/tutors\/\d+$/.test(normalizedPath)) return 'Edit Tutor'
  if (normalizedPath === '/admin/tutors') return 'Tutors'
  if (normalizedPath === '/admin/blog') return 'Bookstore'
  if (normalizedPath === '/admin/practice-exams') return 'Practice Exams'
  if (normalizedPath === '/admin/syllabus') return 'Syllabus Topics'
  if (normalizedPath === '/admin/payments') return 'Payments'
  if (normalizedPath === '/admin/access') return 'Access & Sponsors'
  if (normalizedPath === '/admin/reports') return 'Reports'
  if (normalizedPath === '/admin/violations') return 'Quiz Violations'
  if (normalizedPath === '/admin/reviews') return 'Learner Reviews'
  if (normalizedPath === '/admin/users') return 'Users'
  if (normalizedPath === '/admin/security') return 'Security'
  return 'Admin Dashboard'
}

const RouteTransition: React.FC<{ path: string; children: React.ReactNode }> = ({ path, children }) => (
  <Box key={path.split('/')[1] || 'home'} className="route-transition">{children}</Box>
)

const RouteSuspense: React.FC<{ path: string; children: React.ReactNode; portal?: boolean }> = ({ path, children, portal }) => (
  <Suspense fallback={portal ? <PortalSkeleton /> : <div className="page-loading-state"><SpinnerCustom /></div>}><RouteTransition path={path}>{children}</RouteTransition></Suspense>
)

const RouteLoadingState: React.FC<{ message: string }> = ({ message }) => (
  <Box
    sx={{
      display: 'flex',
      minHeight: '100vh',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 2,
      backgroundColor: 'background.default',
    }}
    aria-live="polite"
  >
    <SpinnerCustom />
    <Typography color="text.secondary">{message}</Typography>
  </Box>
)

const PUBLIC_PAGE_META: Array<{ pattern: RegExp; description: string }> = [
  { pattern: /^\/$/, description: 'Coursesharp offers online courses, training programs, and mentor support to help you build job-ready skills at your own pace.' },
  { pattern: /^\/courses\/?$/, description: 'Browse Coursesharp online courses and find the right program for your learning goals.' },
  { pattern: /^\/training-programs(?:\/|$)/, description: 'Explore Coursesharp training programs with structured classes, instructors, and hands-on practice.' },
  { pattern: /^\/practice-exams(?:\/|$)/, description: 'Prepare with Coursesharp practice exams that test your knowledge and track your progress.' },
  { pattern: /^\/bookstore\/?$/, description: 'Find learning resources and course materials in the Coursesharp bookstore.' },
  { pattern: /^\/about-us\/?$/, description: 'Learn about Coursesharp, our mission, and the team behind our online learning platform.' },
  { pattern: /^\/contact-us\/?$/, description: 'Contact Coursesharp with questions about courses, training programs, and enrollment.' },
]

const App: React.FC<AppProps> = ({ darkMode, onToggleDarkMode }) => {
  const [currentPath, setCurrentPath] = useState(() => window.location.pathname)
  const [homeCourses, setHomeCourses] = useState<Course[] | null>(null)
  const [coursesError, setCoursesError] = useState<string | null>(null)
  const [coursesAttempt, setCoursesAttempt] = useState(0)
  const retryCourses = () => {
    setCoursesError(null)
    setCoursesAttempt((value) => value + 1)
  }
  const isAdminPath = /^\/admin(?:\/|$)/.test(currentPath)
  const isDashboardPath = /^\/(?:dashboard|calendar|enrollments|classes|explore-courses|explore-classes|study-planner|quizzes|purchases|profile|payment-history|account\/(?:courses|classes)\/\d+)\/?$/.test(currentPath)
  const isSecurityPath = /^\/security\/?$/.test(currentPath)
  const isTutorPath = /^\/tutor(?:\/|$)/.test(currentPath)
  const isPracticeCatalogPath = /^\/practice-exams\/?$/.test(currentPath)
  const practiceExamMatch = currentPath.match(/^\/practice-exams\/(\d+)\/?$/)
  const isAboutPath = /^\/about-us\/?$/.test(currentPath)
  const isBookstorePath = /^\/bookstore\/?$/.test(currentPath)
  const isContactPath = /^\/contact-us\/?$/.test(currentPath)
  const isSignInPath = /^\/sign-in\/?$/.test(currentPath)
  const isSetPasswordPath = /^\/set-password\/?$/.test(currentPath)
  const isCourseMarketplacePath = /^\/courses\/?$/.test(currentPath)
  const isCourseCartPath = /^\/cart\/?$/.test(currentPath)
  const isCheckoutPath = /^\/checkout\/?$/.test(currentPath)
  const isTrainingProgramsPath = /^\/training-programs(?:\/|$)/.test(currentPath)
  const trainingClassMatch = currentPath.match(/^\/training-programs\/classes\/(\d+)\/?$/)
  const trainingProgramMatch = currentPath.match(/^\/training-programs\/([^/]+)\/?$/)
  const courseMatch = currentPath.match(/^\/courses\/([^/]+)\/?$/)
  const currentUser = getAuthenticatedUser()
  const isAuthenticated = currentUser !== null
  const canAccessAdmin = currentUser?.role === 'admin'
  const canAccessTutor = currentUser?.role === 'tutor'
  const signedInHomePath = currentUser?.role === 'admin' ? '/admin' : currentUser?.role === 'tutor' ? '/tutor' : '/dashboard'

  useEffect(() => {
    const handlePopState = () => startTransition(() => setCurrentPath(window.location.pathname))
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  useEffect(() => {
    if (isDashboardPath) return
    const pageName = isSignInPath
      ? 'Sign In'
      : isAdminPath
        ? getAdminPageTitle(currentPath)
        : isTutorPath
            ? 'Tutor Dashboard'
            : isPracticeCatalogPath
              ? 'Practice Exams'
              : practiceExamMatch
                ? 'Practice Exam'
                : isAboutPath
                  ? 'About Us'
                  : isBookstorePath
                    ? 'Bookstore'
                    : isContactPath
                      ? 'Contact Us'
                      : isCourseMarketplacePath
                        ? 'Courses'
                        : isCourseCartPath
                          ? 'Cart'
                          : isCheckoutPath
                            ? 'Checkout'
                          : isTrainingProgramsPath
                          ? 'Training Programs'
                          : courseMatch
                          ? 'Course'
                          : 'Home'
    document.title = `${SITE_NAME} | ${pageName}`
  }, [isSignInPath, currentPath, isAboutPath, isAdminPath, isBookstorePath, isContactPath, isCourseMarketplacePath, isCourseCartPath, isCheckoutPath, isDashboardPath, isPracticeCatalogPath, isTrainingProgramsPath, isTutorPath, practiceExamMatch, courseMatch])

  useEffect(() => {
    const page = PUBLIC_PAGE_META.find(({ pattern }) => pattern.test(currentPath))
    let description = document.querySelector<HTMLMetaElement>('meta[name="description"]')
    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')

    if (!page) {
      description?.remove()
      canonical?.remove()
      return
    }

    if (!description) {
      description = document.createElement('meta')
      description.name = 'description'
      document.head.append(description)
    }
    if (!canonical) {
      canonical = document.createElement('link')
      canonical.rel = 'canonical'
      document.head.append(canonical)
    }

    description.content = page.description
    canonical.href = `${window.location.origin}${currentPath.replace(/\/$/, '') || '/'}`
  }, [currentPath])

  useEffect(() => {
    if (isAdminPath || isDashboardPath || isTutorPath || isSecurityPath || window.location.hash) return
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
  }, [currentPath, isAdminPath, isDashboardPath, isSecurityPath, isTutorPath])

  useEffect(() => {
    if (/^\/stem-lab\/?$/.test(currentPath)) navigateTo('/', true)
    if (!isAuthenticated && (isAdminPath || isTutorPath || isDashboardPath || isSecurityPath)) {
      const returnTo = `${window.location.pathname}${window.location.search}${window.location.hash}`
      navigateTo(`/sign-in?returnTo=${encodeURIComponent(returnTo)}`, true)
      return
    }
    if (isAdminPath && !canAccessAdmin) navigateTo(signedInHomePath, true)
    if (isTutorPath && !canAccessTutor) navigateTo(signedInHomePath, true)
    if (isDashboardPath && (currentUser?.role === 'admin' || currentUser?.role === 'tutor')) navigateTo(signedInHomePath, true)
  }, [canAccessAdmin, canAccessTutor, currentPath, currentUser?.role, isAdminPath, isAuthenticated, isDashboardPath, isSecurityPath, isTutorPath, signedInHomePath])

  useEffect(() => {
    if (isAdminPath || isDashboardPath || isTutorPath || isSecurityPath || isPracticeCatalogPath || practiceExamMatch || isAboutPath || isBookstorePath || isContactPath || isSignInPath || isCourseCartPath || courseMatch) return

    let isCurrent = true
    withTimeout(getCourses())
      .then((courses) => {
        if (!isCurrent) return
        setHomeCourses(courses)
        setCoursesError(null)
      })
      .catch((error) => {
        if (isCurrent) setCoursesError(error instanceof Error ? error.message : 'Unable to load courses.')
      })

    return () => {
      isCurrent = false
    }
  }, [currentPath, isAboutPath, isAdminPath, isBookstorePath, isContactPath, isCourseCartPath, isDashboardPath, isPracticeCatalogPath, isSecurityPath, isTutorPath, practiceExamMatch, coursesAttempt])

  const isHomePath = /^\/?$/.test(currentPath)

  useEffect(() => {
    document.documentElement.classList.toggle('home-section-snap', isHomePath)
    return () => document.documentElement.classList.remove('home-section-snap')
  }, [isHomePath])

  if ((isAdminPath && !canAccessAdmin) || (isTutorPath && !canAccessTutor) || (isSecurityPath && !isAuthenticated) || (isDashboardPath && (!isAuthenticated || currentUser?.role === 'admin' || currentUser?.role === 'tutor'))) return <RouteLoadingState message="Returning to Coursespace..." />
  if (isSecurityPath) return <RouteSuspense path={currentPath}><Container maxWidth="lg" sx={{ py: { xs: 3, md: 6 } }}><Button onClick={() => navigateTo(currentUser?.role === 'admin' ? '/admin' : currentUser?.role === 'tutor' ? '/tutor' : '/dashboard')} sx={{ mb: 3 }}>Back to dashboard</Button><AccountSecurity /></Container></RouteSuspense>
  if (isAdminPath) return <RouteSuspense portal path={currentPath}><AdminDashboard darkMode={darkMode} onToggleDarkMode={onToggleDarkMode} /></RouteSuspense>
  if (isTutorPath) return <RouteSuspense portal path={currentPath}><TutorDashboard darkMode={darkMode} onToggleDarkMode={onToggleDarkMode} /></RouteSuspense>
  if (isDashboardPath) return <RouteSuspense portal path={currentPath}><StudentDashboard darkMode={darkMode} onToggleDarkMode={onToggleDarkMode} /></RouteSuspense>
  if (isPracticeCatalogPath) return <RouteSuspense path={currentPath}><PracticeExamCatalog darkMode={darkMode} onToggleDarkMode={onToggleDarkMode} /></RouteSuspense>
  if (practiceExamMatch) return <RouteSuspense path={currentPath}><PracticeExamPlayer examId={Number(practiceExamMatch[1])} darkMode={darkMode} onToggleDarkMode={onToggleDarkMode} /></RouteSuspense>
  if (isAboutPath) return <RouteSuspense path={currentPath}><InfoPage kind="about" darkMode={darkMode} onToggleDarkMode={onToggleDarkMode} /></RouteSuspense>
  if (isBookstorePath) return <RouteSuspense path={currentPath}><BookstorePage darkMode={darkMode} onToggleDarkMode={onToggleDarkMode} /></RouteSuspense>
  if (isCourseMarketplacePath) return <RouteSuspense path={currentPath}><CourseMarketplacePage courses={homeCourses ?? []} darkMode={darkMode} onToggleDarkMode={onToggleDarkMode} isLoading={homeCourses === null && !coursesError} error={homeCourses === null ? coursesError : null} onRetry={retryCourses} /></RouteSuspense>
  if (isCourseCartPath) return <RouteSuspense path={currentPath}><CourseCartPage darkMode={darkMode} onToggleDarkMode={onToggleDarkMode} /></RouteSuspense>
  if (isCheckoutPath) return <RouteSuspense path={currentPath}><CheckoutPage darkMode={darkMode} onToggleDarkMode={onToggleDarkMode} /></RouteSuspense>
  if (isTrainingProgramsPath) return <RouteSuspense path={currentPath}><TrainingProgramsPage courses={homeCourses ?? []} coursesLoading={homeCourses === null && !coursesError} coursesError={homeCourses === null ? coursesError : null} onRetryCourses={retryCourses} darkMode={darkMode} onToggleDarkMode={onToggleDarkMode} programId={trainingProgramMatch ? decodeURIComponent(trainingProgramMatch[1]) : undefined} classId={trainingClassMatch ? Number(trainingClassMatch[1]) : undefined} /></RouteSuspense>
  if (isContactPath) return <RouteSuspense path={currentPath}><InfoPage kind="contact" darkMode={darkMode} onToggleDarkMode={onToggleDarkMode} /></RouteSuspense>
  if (isSignInPath) return <RouteTransition path={currentPath}><Box component="main"><Header darkMode={darkMode} onToggleDarkMode={onToggleDarkMode} /><SignInPage mode="sign-in" /><Footer /></Box></RouteTransition>
  if (isSetPasswordPath) return <RouteTransition path={currentPath}><Box component="main"><Header darkMode={darkMode} onToggleDarkMode={onToggleDarkMode} /><SetPasswordPage /><Footer /></Box></RouteTransition>
  return (
    <Box component="main">
      <Suspense
        fallback={
          <div className="page-loading-state">
            <SpinnerCustom />
          </div>
        }
      >
        <RouteTransition path={currentPath}>
        <Header darkMode={darkMode} onToggleDarkMode={onToggleDarkMode} />
        {courseMatch ? (
          <CourseDetailPage courseId={decodeURIComponent(courseMatch[1])} />
        ) : (
          <>
            <HomeHero />
            <Reveal><HomeDotNetPillars courses={homeCourses} error={homeCourses === null ? coursesError : null} onRetry={retryCourses} /></Reveal>
            <Reveal><HomeWhySkillsaint /></Reveal>
            <Reveal><HomePopularCourse courses={homeCourses ?? []} isLoading={homeCourses === null && !coursesError} error={homeCourses === null ? coursesError : null} onRetry={retryCourses} /></Reveal>
            <Reveal><HomeTrainingPrograms courses={homeCourses ?? []} coursesLoading={homeCourses === null && !coursesError} /></Reveal>
            <Reveal><HomeFeature /></Reveal>
            <Reveal><HomeTestimonial /></Reveal>
            <Reveal><HomeOurMentors /></Reveal>
            <HomeNewsLetter />
            <Footer />
          </>
        )}
        </RouteTransition>
      </Suspense>
    </Box>
  )
}

export default App
