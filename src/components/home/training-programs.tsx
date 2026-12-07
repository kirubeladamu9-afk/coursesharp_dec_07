import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Chip from '@mui/material/Chip'
import Container from '@mui/material/Container'
import Divider from '@mui/material/Divider'
import Grid from '@mui/material/Grid'
import IconButton from '@mui/material/IconButton'
import Skeleton from '@mui/material/Skeleton'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { CheckCircleIcon } from '@heroicons/react/24/solid'
import { ChevronRightIcon, XMarkIcon } from '@heroicons/react/24/outline'
import { type FC, useEffect, useMemo, useState } from 'react'
import { toast } from '@/components/toast'
import { ResourceError } from '@/components/resource-error'
import { withTimeout } from '@/lib/use-async-resource'
import EnrollmentModal from '@/components/course/enrollment-modal'
import { getPublicClasses, type PublicClass } from '@/services/api'
import { type Course } from '@/interfaces/course'
import { formatClassPriceUnit, formatEnrollmentPrice } from '@/lib/pricing'
import { getWaitlistEmailHref } from '@/lib/waitlist'

type ProgramId = 'international-online-interactive' | 'summer-camp' | 'ministry-exam-prep'
const ministryGrades = [6, 8, 12] as const
type MinistryGrade = (typeof ministryGrades)[number]

type CheckoutCourse = Pick<Course, 'id' | 'title' | 'price'> & { id: number }

export interface ProgramDefinition {
  id: ProgramId
  eyebrow: string
  title: string
  description: string
  features: string[]
  image: string
}

export const programs: ProgramDefinition[] = [
  {
    id: 'international-online-interactive',
    eyebrow: 'Flexible start',
    title: 'International Online Interactive',
    description: 'Live, engaging online classes designed to build confidence and sharpen thinking with guided instruction and practice.',
    features: ['Ages 8–18', 'Live online instruction', 'Flexible scheduling after payment'],
    image: '/images/training-programs/international-online-interactive.webp',
  },
  {
    id: 'summer-camp',
    eyebrow: 'Live cohorts',
    title: 'Summer Camp Packages',
    description: 'Make school breaks count with focused, social learning in small live cohorts.',
    features: ['Small live learning groups', 'Weekday camp schedules', 'Tutor-led practice and support'],
    image: '/images/training-programs/summer-camp.webp',
  },
  {
    id: 'ministry-exam-prep',
    eyebrow: 'Exam focused',
    title: 'Ministry Exam Prep',
    description: 'Structured revision and exam-focused support aligned to each learner’s grade level.',
    features: ['Grade-specific preparation', 'Linked course curriculum', 'Small-group exam support'],
    image: '/images/training-programs/ministry-exam-prep.webp',
  },
]

const formatTime = (time: string) => {
  if (!time) return 'Time to be confirmed'
  const [hour, minute] = time.split(':').map(Number)
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return 'Time to be confirmed'
  return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour >= 12 ? 'PM' : 'AM'}`
}

export const formatSchedule = (schedule?: Partial<PublicClass['schedule']> | null) => {
  if (!schedule) return 'Schedule to be confirmed'
  if (schedule.flexible) return 'Flexible schedule'
  const days = Array.isArray(schedule.days) ? schedule.days : []
  return `${days.length ? days.join(', ') : 'Days to be confirmed'} · ${formatTime(schedule.time ?? '')}`
}

export const formatCheckoutSchedule = (classRecord: PublicClass) => {
  const { startDate, endDate } = classRecord.schedule
  if (!startDate || !endDate) return formatSchedule(classRecord.schedule)
  const formatDate = (date: string) => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(`${date}T00:00:00`))
  return `${formatSchedule(classRecord.schedule)} · ${formatDate(startDate)}–${formatDate(endDate)}`
}

const findCourse = (courses: Course[], classRecord?: PublicClass, preferInternational = false): CheckoutCourse | null => {
  const candidate = preferInternational
    ? courses.find((course) => course.category.toLowerCase().includes('international') || course.title.toLowerCase().includes('interactive'))
    : classRecord?.courseId !== null && classRecord?.courseId !== undefined
      ? courses.find((course) => Number(course.id) === classRecord.courseId)
      : undefined
  if (!candidate || typeof candidate.id !== 'number') return null
  return { id: candidate.id, title: candidate.title, price: candidate.price }
}

export const getProgramPriceSummary = (program: ProgramDefinition, classes: PublicClass[], courses: Course[]) => {
  if (program.id === 'international-online-interactive') {
    const course = findCourse(courses, undefined, true)
    return course ? { amount: course.price, detail: 'per course' } : null
  }
  const lowestPriceClass = classes.reduce<PublicClass | null>((lowest, classRecord) => !lowest || classRecord.price < lowest.price ? classRecord : lowest, null)
  return lowestPriceClass ? { amount: lowestPriceClass.price, detail: formatClassPriceUnit(lowestPriceClass.billingInterval) } : null
}

export const AvailabilityBadge: FC<{ classRecord: PublicClass }> = ({ classRecord }) => (
  <Chip
    size="small"
    label={classRecord.enrollmentClosed ? 'Enrollment closed' : classRecord.status === 'full' ? 'Full · Email for waitlist' : `${classRecord.enrolledCount}/${classRecord.capacity} spots`}
    color={classRecord.enrollmentClosed ? 'error' : classRecord.status === 'full' ? 'warning' : 'success'}
    variant="outlined"
  />
)

interface BatchCardProps {
  classRecord: PublicClass
  curriculum?: string
  onEnroll: (classRecord: PublicClass) => void
}

const BatchCard: FC<BatchCardProps> = ({ classRecord, curriculum, onEnroll }) => (
  <Card elevation={0} sx={{ border: 1, borderColor: 'divider', backgroundColor: 'background.paper' }}>
    {classRecord.cover && <Box component="img" src={classRecord.cover} alt={`${classRecord.title} thumbnail`} sx={{ display: 'block', width: '100%', aspectRatio: '16 / 9', objectFit: 'cover' }} />}
    <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1} sx={{ mb: 1 }}>
        <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 700 }}>{classRecord.title}</Typography>
        <Typography color="primary.main" variant="subtitle2" sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{formatEnrollmentPrice(classRecord.price)} {formatClassPriceUnit(classRecord.billingInterval)}</Typography>
      </Stack>
      <Stack spacing={0.75} sx={{ mb: 1.5 }}>
        <Typography color="text.secondary" variant="body2">{formatSchedule(classRecord.schedule)}</Typography>
        <Typography color="text.secondary" variant="body2">Tutor: {classRecord.tutorName}</Typography>
        {curriculum && <Typography color="text.secondary" variant="body2">Curriculum: {curriculum}</Typography>}
      </Stack>
      <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
        <AvailabilityBadge classRecord={classRecord} />
        {classRecord.enrollmentClosed ? <Typography color="error.main" variant="caption" sx={{ fontWeight: 700 }}>This batch has already started</Typography> : classRecord.status === 'full' ? <Button component="a" href={getWaitlistEmailHref(classRecord.title)} size="small" variant="outlined">Email to join waitlist</Button> : <Button size="small" variant="contained" onClick={() => onEnroll(classRecord)} disabled={classRecord.status !== 'open'}>Join</Button>}
      </Stack>
    </CardContent>
  </Card>
)

interface BatchDrawerProps {
  programId: ProgramId
  classes: PublicClass[]
  open: boolean
  grade: MinistryGrade
  onGradeChange: (grade: MinistryGrade) => void
  onClose: () => void
  onEnroll: (classRecord: PublicClass) => void
}

const BatchDrawer: FC<BatchDrawerProps> = ({ programId, classes, open, grade, onGradeChange, onClose, onEnroll }) => {
  const visibleClasses = programId === 'ministry-exam-prep'
    ? classes.filter((classRecord) => classRecord.gradeLevel === grade)
    : classes

  return (
    <>
      <Box
        aria-hidden={!open}
        onClick={onClose}
        sx={{
          position: 'absolute',
          inset: 0,
          zIndex: 2,
          backgroundColor: 'var(--app-overlay)',
          opacity: open ? 1 : 0,
          pointerEvents: open ? 'auto' : 'none',
          transition: 'opacity 220ms ease',
        }}
      />
      <Box
        role="dialog"
        aria-label={`${programId === 'summer-camp' ? 'Summer Camp' : 'Ministry Exam Prep'} batches`}
        sx={{
          position: 'absolute',
          top: 0,
          right: 0,
          bottom: 0,
          zIndex: 3,
          width: { xs: '100%', sm: '92%', md: 360 },
          p: { xs: 2, md: 2.5 },
          overflowY: 'auto',
          backgroundColor: 'background.paper',
          boxShadow: 'var(--app-drawer-shadow)',
          transform: open ? 'translateX(0)' : 'translateX(105%)',
          transition: 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)',
          pointerEvents: open ? 'auto' : 'none',
        }}
      >
        <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1} sx={{ mb: 2 }}>
          <Box>
            <Typography component="h3" variant="h6">{programId === 'summer-camp' ? 'Open camp batches' : 'Exam prep batches'}</Typography>
            <Typography color="text.secondary" variant="body2">Choose a schedule that fits your learner.</Typography>
          </Box>
          <IconButton onClick={onClose} size="small" aria-label="Close batches panel"><XMarkIcon width={20} height={20} /></IconButton>
        </Stack>
        {programId === 'ministry-exam-prep' && <Tabs grade={grade} onGradeChange={onGradeChange} />}
        <Stack spacing={1.5}>
          {visibleClasses.length > 0 ? visibleClasses.map((classRecord) => (
            <BatchCard
              key={classRecord.id}
              classRecord={classRecord}
              curriculum={programId === 'ministry-exam-prep' ? `${classRecord.moduleCount ?? 8} modules · ${classRecord.lessonCount ?? 24} lessons` : undefined}
              onEnroll={onEnroll}
            />
          )) : <Typography color="text.secondary" variant="body2">No published batches are available for this grade yet.</Typography>}
        </Stack>
      </Box>
    </>
  )
}

const Tabs: FC<{ grade: MinistryGrade; onGradeChange: (grade: MinistryGrade) => void }> = ({ grade, onGradeChange }) => (
  <Stack direction="row" spacing={0.5} sx={{ mb: 2, p: 0.5, borderRadius: 2, backgroundColor: 'background.default' }}>
    {ministryGrades.map((option) => (
      <Button key={option} fullWidth size="small" variant={grade === option ? 'contained' : 'text'} onClick={() => onGradeChange(option)}>Grade {option}</Button>
    ))}
  </Stack>
)

interface ProgramCardProps {
  program: ProgramDefinition
  classes: PublicClass[]
  courses: Course[]
  isPricingLoading?: boolean
  onEnroll: (classRecord?: PublicClass, preferInternational?: boolean) => void
}

export const ProgramCard: FC<ProgramCardProps> = ({ program, classes, courses, onEnroll, isPricingLoading = false }) => {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const priceSummary = getProgramPriceSummary(program, classes, courses)
  const [grade, setGrade] = useState<MinistryGrade>(6)
  const isBatchProgram = program.id !== 'international-online-interactive'

  return (
    <Card elevation={0} sx={{ position: 'relative', height: '100%', overflow: 'hidden', p: 2, border: '2px solid transparent', borderRadius: 6, backgroundColor: 'background.paper', transition: (theme) => theme.transitions.create(['border-color', 'box-shadow']), '&:hover': { borderColor: 'primary.main', boxShadow: 2 } }}>
      <CardContent sx={{ height: '100%', display: 'flex', flexDirection: 'column', p: 0, '&:last-child': { pb: 0 } }}>
        <Box sx={{ position: 'relative', height: 200, mb: 2, borderRadius: 3, overflow: 'hidden', backgroundColor: 'background.default' }}>
          <Box component="img" src={program.image} alt="" sx={{ display: 'block', width: '100%', height: '100%', objectFit: 'cover' }} />
          <Chip label={program.eyebrow} size="small" sx={{ position: 'absolute', top: 12, left: 12, backgroundColor: 'background.paper', fontSize: 11 }} />
        </Box>
        <Typography component="h3" variant="h4" sx={{ fontSize: '1.4rem', mb: 0.75 }}>{program.title}</Typography>
        <Stack direction="row" alignItems="baseline" spacing={0.5} sx={{ mb: 2 }}>
          <Typography variant="h6" color="primary.main" sx={{ fontWeight: 700 }}>{isPricingLoading && !priceSummary ? <Skeleton width={120} aria-label="Loading price" /> : priceSummary ? `From ${formatEnrollmentPrice(priceSummary.amount)}` : 'Pricing unavailable'}</Typography>
          {priceSummary && <Typography color="text.secondary" variant="caption">{priceSummary.detail}</Typography>}
        </Stack>
        <Typography color="text.secondary" variant="body2" sx={{ minHeight: 68, lineHeight: 1.55, mb: 2 }}>{program.description}</Typography>
        <Stack spacing={1} sx={{ mb: 2.5 }}>
          {program.features.map((feature) => <Box key={feature} sx={{ display: 'flex', alignItems: 'flex-start', gap: 0.75 }}><Box component={CheckCircleIcon} sx={{ mt: 0.15, color: 'primary.main', width: 16, height: 16 }} /><Typography variant="caption" color="text.secondary">{feature}</Typography></Box>)}
        </Stack>
        {isBatchProgram && <Box component="button" type="button" onClick={() => setIsDrawerOpen((current) => !current)} aria-expanded={isDrawerOpen} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', p: 0, mb: 1.5, border: 0, background: 'none', color: 'text.primary', cursor: 'pointer', font: 'inherit', textAlign: 'left' }}><Typography variant="body2" sx={{ fontWeight: 700 }}>{program.id === 'summer-camp' ? 'View open batches' : 'View exam prep batches'}</Typography>{isDrawerOpen ? <Box component={XMarkIcon} aria-hidden="true" sx={{ color: 'primary.main', width: 20, height: 20 }} /> : <Box component={ChevronRightIcon} aria-hidden="true" sx={{ color: 'primary.main', width: 22, height: 22 }} />}</Box>}
        {isBatchProgram && <Divider sx={{ mb: 2 }} />}
        <Box sx={{ mt: 'auto' }}>
          <Button fullWidth variant="contained" onClick={() => isBatchProgram ? setIsDrawerOpen(true) : onEnroll(undefined, true)} sx={{ borderRadius: 999, py: 1.25, fontWeight: 700, textTransform: 'none', boxShadow: 'none', '&:hover': { boxShadow: 'none' } }}>{program.id === 'international-online-interactive' ? 'Enroll Now' : 'Choose a batch'}</Button>
          {program.id === 'international-online-interactive' && <Typography color="text.secondary" variant="caption" sx={{ display: 'block', mt: 1, textAlign: 'center' }}>Pending — we&apos;ll contact you to schedule your class</Typography>}
        </Box>
      </CardContent>
      {isBatchProgram && <BatchDrawer programId={program.id} classes={classes} open={isDrawerOpen} grade={grade} onGradeChange={setGrade} onClose={() => setIsDrawerOpen(false)} onEnroll={(classRecord) => onEnroll(classRecord)} />}
    </Card>
  )
}

interface HomeTrainingProgramsProps {
  courses: Course[]
  coursesLoading?: boolean
}

const HomeTrainingPrograms: FC<HomeTrainingProgramsProps> = ({ courses, coursesLoading = false }) => {
  const [liveClasses, setLiveClasses] = useState<PublicClass[]>([])
  const [classesLoading, setClassesLoading] = useState(true)
  const [classesError, setClassesError] = useState<string | null>(null)
  const [classesAttempt, setClassesAttempt] = useState(0)
  const [enrollmentCourse, setEnrollmentCourse] = useState<CheckoutCourse | null>(null)
  const [enrollmentClassId, setEnrollmentClassId] = useState<number | null>(null)
  const [enrollmentScheduleLabel, setEnrollmentScheduleLabel] = useState<string | undefined>()

  useEffect(() => {
    let isCurrent = true
    setClassesLoading(true)
    setClassesError(null)
    withTimeout(getPublicClasses()).then((records) => {
      if (isCurrent) setLiveClasses(records)
    }).catch((error) => {
      if (isCurrent) setClassesError(error instanceof Error ? error.message : 'Unable to load class schedules.')
    }).finally(() => {
      if (isCurrent) setClassesLoading(false)
    })
    return () => {
      isCurrent = false
    }
  }, [classesAttempt])

  const classesByProgram = useMemo(() => {
    const result = {} as Record<ProgramId, PublicClass[]>
    programs.forEach((program) => {
      const live = liveClasses.filter((classRecord) => classRecord.programId === program.id && classRecord.published && classRecord.status !== 'closed')
      result[program.id] = live
    })
    return result
  }, [liveClasses])

  const handleEnroll = (classRecord?: PublicClass, preferInternational = false) => {
    const course = classRecord
      ? { id: classRecord.courseId ?? classRecord.id, title: classRecord.title, price: classRecord.price }
      : findCourse(courses, undefined, preferInternational)
    if (!course) {
      toast.add({ title: 'Enrollment is not ready', description: 'Create a published International Online Interactive course before checkout can begin.', type: 'error' })
      return
    }
    const isLiveClass = classRecord ? liveClasses.some((liveClass) => liveClass.id === classRecord.id) : false
    setEnrollmentCourse(course)
    setEnrollmentClassId(isLiveClass ? classRecord?.id ?? null : null)
    setEnrollmentScheduleLabel(classRecord ? formatCheckoutSchedule(classRecord) : 'Schedule to be confirmed after enrollment.')
  }

  const closeEnrollment = () => {
    setEnrollmentCourse(null)
    setEnrollmentClassId(null)
    setEnrollmentScheduleLabel(undefined)
  }

  return (
    <Box id="training-programs" sx={{ py: { xs: 7, md: 10 }, backgroundColor: 'background.default' }}>
      <Container maxWidth="lg">
        <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', md: 'flex-end' }} spacing={2} sx={{ mb: 4 }}>
          <Box>
            <Typography color="primary.main" variant="overline" sx={{ letterSpacing: 1.2, fontWeight: 800, lineHeight: 1.4 }}>LEARNING PROGRAMS</Typography>
            <Typography component="h2" variant="h2" sx={{ mt: 0.5, mb: 0.5, fontSize: { xs: '2rem', md: '2.5rem' }, lineHeight: 1.25, fontWeight: 800 }}>Our Training Programs</Typography>
            <Typography color="text.secondary">Choose the learning experience that fits your goals, schedule, and stage.</Typography>
          </Box>
          <Typography color="text.secondary" variant="body2" sx={{ maxWidth: 180 }}>Small groups. Expert tutors. Real progress.</Typography>
        </Stack>
        {classesError && <Box sx={{ mb: 2 }}><ResourceError title="Class schedules are unavailable" message={classesError} onRetry={() => setClassesAttempt((value) => value + 1)} /></Box>}
        <Grid container spacing={2} alignItems="stretch">
          {programs.map((program) => <Grid key={program.id} item xs={12} sm={6} lg={4}><ProgramCard program={program} classes={classesByProgram[program.id]} courses={courses} isPricingLoading={coursesLoading || classesLoading} onEnroll={handleEnroll} /></Grid>)}
        </Grid>
      </Container>
      {enrollmentCourse && <EnrollmentModal course={enrollmentCourse} classId={enrollmentClassId} scheduleLabel={enrollmentScheduleLabel} open={Boolean(enrollmentCourse)} onClose={closeEnrollment} />}
    </Box>
  )
}

export default HomeTrainingPrograms
