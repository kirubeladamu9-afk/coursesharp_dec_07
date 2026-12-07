import { useEffect, useState, type FC, type FormEvent } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import Container from '@mui/material/Container'
import IconButton from '@mui/material/IconButton'
import InputAdornment from '@mui/material/InputAdornment'
import Link from '@mui/material/Link'
import Paper from '@mui/material/Paper'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import ArrowForwardIcon from '@mui/icons-material/ArrowForward'
import LockOutlinedIcon from '@mui/icons-material/LockOutlined'
import MailOutlineIcon from '@mui/icons-material/MailOutline'
import PersonOutlineIcon from '@mui/icons-material/PersonOutline'
import Visibility from '@mui/icons-material/Visibility'
import VisibilityOff from '@mui/icons-material/VisibilityOff'
import { formFieldSx, formPrimaryButtonSx, withLeadingIcon } from '@/components/forms/form-styles'
import { Logo } from '@/components/logo'
import { navigateTo } from '@/lib/navigation'
import { toast } from '@/components/toast'
import { AuthFlowError, saveAuthenticatedUser, submitCredentials } from '@/services/api'
import { LimitedTextField } from '../forms/limited-text-field'

interface SignInPageProps {
  mode: 'sign-in' | 'sign-up'
}

const SignInPage: FC<SignInPageProps> = ({ mode }) => {
  const [isRedirecting, setIsRedirecting] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [captchaRequired, setCaptchaRequired] = useState(false)
  const [captchaToken, setCaptchaToken] = useState('')
  const [twoFactorRequired, setTwoFactorRequired] = useState(false)
  const [twoFactorCode, setTwoFactorCode] = useState('')
  const isSignUp = mode === 'sign-up'
  const turnstileSiteKey = import.meta.env.VITE_CLOUDFLARE_TURNSTILE_SITE_KEY

  useEffect(() => {
    if (!captchaRequired || !turnstileSiteKey) return
    const renderWidget = () => {
      const turnstile = (window as Window & { turnstile?: { render: (element: HTMLElement, options: { sitekey: string; callback: (token: string) => void; 'expired-callback': () => void }) => void } }).turnstile
      const container = document.getElementById('sign-in-turnstile')
      if (turnstile && container && !container.hasChildNodes()) turnstile.render(container, { sitekey: turnstileSiteKey, callback: setCaptchaToken, 'expired-callback': () => setCaptchaToken('') })
    }
    if ((window as Window & { turnstile?: unknown }).turnstile) renderWidget()
    else {
      const script = document.createElement('script')
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
      script.async = true
      script.defer = true
      script.onload = renderWidget
      document.head.appendChild(script)
    }
  }, [captchaRequired, turnstileSiteKey])

  const resetCaptcha = () => {
    setCaptchaToken('')
    const turnstile = (window as Window & { turnstile?: { reset: () => void } }).turnstile
    turnstile?.reset()
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isSubmitting) return
    const formData = new FormData(event.currentTarget)
    setIsSubmitting(true)

    try {
      const { user } = await submitCredentials(mode, String(formData.get('email')), String(formData.get('password')), undefined, { captchaToken, twoFactorCode })
      setCaptchaRequired(false)
      setTwoFactorRequired(false)
      setTwoFactorCode('')
      if (!isSignUp) {
        saveAuthenticatedUser(user)
        if (user.role === 'admin') void import('@/components/admin/admin-dashboard')
        else if (user.role === 'student') void import('@/components/course/student-dashboard')
        setIsRedirecting(true)
        const returnTo = new URLSearchParams(window.location.search).get('returnTo')
        const canReturnToPath = Boolean(returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//') && (
          returnTo === '/security' ||
          user.role === 'student' && (/^\/(?:dashboard|calendar|enrollments|classes|explore-courses|explore-classes|study-planner|quizzes|purchases|profile|payments|cart)(?:\/|$)/.test(returnTo) || /^\/account\/(?:courses|classes)\/\d+(?:\/|$)/.test(returnTo)) ||
          user.role === 'admin' && /^\/admin(?:\/|$)/.test(returnTo) ||
          user.role === 'tutor' && /^\/tutor(?:\/|$)/.test(returnTo)
        ))
        const destination = user.mustResetPassword ? '/security' : canReturnToPath ? returnTo! : user.role === 'admin' ? '/admin' : user.role === 'tutor' ? '/tutor' : '/dashboard'
        navigateTo(destination)
        return
      }
      toast.add({
        title: 'Account created',
        description: 'You can now sign in to Coursesharp.',
        type: 'success',
      })
    } catch (error) {
      if (error instanceof AuthFlowError) {
        setCaptchaRequired(error.captchaRequired)
        setTwoFactorRequired(error.twoFactorRequired)
        if (error.captchaRequired) resetCaptcha()
      }
      toast.add({
        title: 'Unable to complete your request',
        description: error instanceof Error ? error.message : 'Please try again.',
        type: 'error',
        priority: 'high',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return <Box component="section" sx={{ background: 'var(--app-auth-backdrop)', backgroundColor: 'background.default', pt: { xs: 4, md: 7 }, pb: { xs: 8, md: 9 } }}>
    <Container maxWidth="lg" sx={{ px: { xs: 2, sm: 3 } }}>
      <Paper elevation={8} sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 2fr) minmax(0, 3fr)' }, width: '100%', boxSizing: 'border-box', maxWidth: 1000, minHeight: { md: 560 }, mx: 'auto', overflow: 'hidden', borderRadius: { xs: 3, md: 2.5 } }}>
        <Box sx={{ display: { xs: 'none', md: 'flex' }, flexDirection: 'column', justifyContent: 'center', p: 5, color: 'common.white', background: 'var(--app-auth-panel)' }}>
          <Box>
            <Typography variant="overline" sx={{ letterSpacing: 1.2, color: 'rgba(255,255,255,0.72)' }}>Coursesharp learning platform</Typography>
            <Typography component="h2" sx={{ mt: 2, fontSize: { md: 'clamp(2.25rem, 3.5vw, 3rem)' }, lineHeight: 1.05, letterSpacing: '-0.06em', fontWeight: 700 }}>
              Learn with
              <br />
              confidence.
            </Typography>
            <Typography sx={{ mt: { xs: 1, md: 2 }, maxWidth: 330, color: 'rgba(255,255,255,0.72)', lineHeight: 1.45 }}>
              Build practical skills with focused courses, supportive tutors, and relaxed practice that keeps you moving forward.
            </Typography>
          </Box>
          <Box component="img" src="/images/home-hero.png" alt="Learner studying with Coursesharp" sx={{ display: 'block', width: '90%', maxHeight: 260, alignSelf: 'center', mt: 3, objectFit: 'contain', objectPosition: 'bottom' }} />
        </Box>
        <Box component="form" onSubmit={handleSubmit} sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', p: { xs: 3, sm: 5, md: 6 }, backgroundColor: 'background.paper' }}>
          {isRedirecting ? (
            <Box sx={{ display: 'flex', flex: 1, flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2 }} aria-live="polite">
              <CircularProgress aria-label="Signing in" />
              <Typography>Signing you in...</Typography>
            </Box>
          ) : (
            <>
              <Box sx={{ maxWidth: 400, width: '100%', mx: 'auto' }}>
                <Box sx={{ mb: 2 }}><Logo onClick={() => navigateTo('/')} /></Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{isSignUp ? 'Already learning with us?' : 'Secure account access'}</Typography>
                <Typography component="h1" variant="h2" sx={{ mb: 1, fontSize: { xs: '2rem', md: '2.5rem' }, letterSpacing: '-0.05em' }}>{isSignUp ? 'Sign Up' : 'Sign In'}</Typography>
                <Typography color="text.secondary" sx={{ mb: 3 }}>{isSignUp ? 'Create your Coursesharp account.' : 'Welcome back to Coursesharp.'}</Typography>
                <Box sx={{ display: 'grid', gap: 2.5, ...formFieldSx }}>
                  <LimitedTextField maxLength={254} hideCounter required fullWidth label={isSignUp ? 'Email' : 'Email or username'} name="email" type={isSignUp ? 'email' : 'text'} autoComplete={isSignUp ? 'email' : 'username'} variant="outlined" {...withLeadingIcon(isSignUp ? <MailOutlineIcon /> : <PersonOutlineIcon />)} />
                  <LimitedTextField maxLength={128}
                    hideCounter
                    required
                    fullWidth
                    label="Password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={isSignUp ? 'new-password' : 'current-password'}
                    inputProps={isSignUp ? { minLength: 8 } : undefined}
                    variant="outlined"
                    {...withLeadingIcon(<LockOutlinedIcon />, (
                      <InputAdornment position="end">
                        <IconButton type="button" onClick={() => setShowPassword((visible) => !visible)} edge="end" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword}>
                          {showPassword ? <VisibilityOff /> : <Visibility />}
                        </IconButton>
                      </InputAdornment>
                    ))}
                  />
                  {!isSignUp && twoFactorRequired && <LimitedTextField maxLength={32} required label="Authenticator or backup code" value={twoFactorCode} onChange={(event) => setTwoFactorCode(event.target.value)} autoComplete="one-time-code" inputProps={{ inputMode: 'numeric' }} />}
                  {!isSignUp && captchaRequired && (turnstileSiteKey ? <Box id="sign-in-turnstile" sx={{ minHeight: 65, display: 'flex', alignItems: 'center' }} /> : <Typography role="status" variant="caption" color="text.secondary">Human verification is not configured. Please contact support.</Typography>)}
                  {!isSignUp && <Link href="mailto:support@coursesharp.com?subject=Password%20help" underline="hover" variant="body2" sx={{ justifySelf: 'start', fontWeight: 600 }}>
                    Forgot password?
                  </Link>}
                  <Box>
                    <Button
                      type="submit"
                      variant="contained"
                      size="large"
                      disabled={isSubmitting || Boolean(captchaRequired && turnstileSiteKey && !captchaToken) || Boolean(twoFactorRequired && !twoFactorCode)}
                      aria-busy={isSubmitting}
                      endIcon={isSubmitting ? <CircularProgress size={18} color="inherit" /> : <ArrowForwardIcon />}
                      sx={formPrimaryButtonSx}
                    >
                      {isSubmitting ? (isSignUp ? 'Creating account...' : 'Signing in...') : isSignUp ? 'Sign Up' : 'Sign In'}
                    </Button>
                  </Box>
                </Box>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 3 }}>
                  Need help with your account? <Link href="/contact-us" onClick={(event) => { event.preventDefault(); navigateTo('/contact-us') }} underline="hover">Contact us</Link>
                </Typography>
              </Box>
            </>
          )}
        </Box>
      </Paper>
    </Container>
  </Box>
}

export default SignInPage
