import { useState } from 'react'
import { ArrowRight, Bot, Check, Eye, EyeOff, HeartPulse, KeyRound, LockKeyhole, Mail, ShieldCheck, UserRound } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'

const initialForm = { name: '', email: '', password: '', confirmPassword: '' }

function Auth() {
  const { login } = useAuth()
  const [isLogin, setIsLogin] = useState(false)
  const [loginMethod, setLoginMethod] = useState('password')
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [otpRequested, setOtpRequested] = useState(false)
  const [otpCode, setOtpCode] = useState('')
  const [notice, setNotice] = useState('')
  const [formData, setFormData] = useState(initialForm)
  const [errors, setErrors] = useState({})

  const updateField = (event) => {
    const { name, value } = event.target
    setFormData((current) => ({ ...current, [name]: value }))
    setErrors((current) => ({ ...current, [name]: '', general: '' }))
    if (name === 'email' && otpRequested) {
      setOtpRequested(false)
      setOtpCode('')
      setNotice('')
    }
  }

  const validate = () => {
    const next = {}
    const email = formData.email.trim()

    if (!isLogin && formData.name.trim().length < 2) {
      next.name = 'Enter your name (at least 2 characters).'
    }
    if (!email) {
      next.email = 'Enter your email address.'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      next.email = 'Enter a valid email address.'
    }
    if (isLogin && loginMethod === 'otp' && otpRequested) {
      if (!/^\d{6}$/.test(otpCode.trim())) next.otpCode = 'Enter the 6-digit code from your email.'
    } else if (!isLogin || loginMethod === 'password') {
      if (!formData.password) {
        next.password = 'Enter your password.'
      } else if (!isLogin && formData.password.length < 8) {
        next.password = 'Use at least 8 characters.'
      }
    }
    if (!isLogin && formData.password !== formData.confirmPassword) {
      next.confirmPassword = 'The passwords do not match.'
    }

    setErrors(next)
    return Object.keys(next).length === 0
  }

  const requestOtp = async () => {
    const email = formData.email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setErrors({ email: 'Enter a valid email address.' })
      return
    }
    setLoading(true)
    setErrors({})
    setNotice('')
    try {
      const response = await fetch('/api/auth/otp/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ email }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok || !data.success) {
        setErrors({ general: data.message || 'We couldn’t send a sign-in code. Please try again.' })
        return
      }
      setOtpRequested(true)
      setNotice(data.message || 'If an account exists for that email, a sign-in code will arrive shortly.')
    } catch (error) {
      console.error('OTP request failed:', error)
      setErrors({ general: 'We couldn’t reach the server. Check your connection and try again.' })
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (loading || !validate()) return

    if (isLogin && loginMethod === 'otp' && !otpRequested) {
      await requestOtp()
      return
    }

    setLoading(true)
    try {
      const otpMode = isLogin && loginMethod === 'otp'
      const response = await fetch(otpMode ? '/api/auth/otp/verify' : `/api/auth/${isLogin ? 'login' : 'register'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(otpMode
          ? { email: formData.email.trim().toLowerCase(), code: otpCode.trim() }
          : {
              ...(isLogin ? {} : { name: formData.name.trim() }),
              email: formData.email.trim().toLowerCase(),
              password: formData.password,
            }),
      })

      const data = await response.json().catch(() => ({}))
      if (!response.ok || !data.success || !data.user || !data.token) {
        setErrors({ general: data.message || 'We couldn’t complete your request. Please try again.' })
        return
      }

      login(data.user, data.token)
    } catch (error) {
      console.error('Authentication request failed:', error)
      setErrors({ general: 'We couldn’t reach the server. Check your connection and try again.' })
    } finally {
      setLoading(false)
    }
  }

  const changeMode = (nextMode) => {
    setIsLogin(nextMode)
    setErrors({})
    setFormData(initialForm)
    setShowPassword(false)
    setLoginMethod('password')
    setOtpRequested(false)
    setOtpCode('')
    setNotice('')
  }

  const inputClass = (name) => `w-full rounded-xl border bg-[#0e1216] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-teal-400 focus:ring-2 focus:ring-teal-400/15 ${errors[name] ? 'border-rose-400/70' : 'border-white/10'}`

  return (
    <main className="min-h-screen bg-[#090d10] text-white lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(440px,0.9fr)]">
      <section className="relative hidden min-h-screen overflow-hidden border-r border-white/[0.06] bg-[#0c1316] p-12 lg:flex lg:flex-col lg:justify-between xl:p-16">
        <div className="pointer-events-none absolute -left-40 top-1/4 h-[30rem] w-[30rem] rounded-full bg-teal-500/[0.08] blur-3xl" />
        <div className="pointer-events-none absolute -right-32 bottom-0 h-96 w-96 rounded-full bg-cyan-500/[0.06] blur-3xl" />
        <Brand />

        <div className="relative z-10 max-w-xl">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-teal-300/15 bg-teal-300/[0.06] px-3 py-1.5 text-xs font-medium text-teal-200">
            <HeartPulse className="h-4 w-4" /> Health information, made easier to understand
          </div>
          <h1 className="text-4xl font-semibold leading-tight tracking-tight xl:text-5xl">
            A clearer next step for your health questions.
          </h1>
          <p className="mt-5 max-w-lg text-base leading-7 text-slate-400">
            Explore general health information, understand common symptoms, and learn when it may be time to speak with a healthcare professional.
          </p>

          <div className="mt-10 space-y-3">
            <Feature icon={Bot} title="Helpful, structured answers" detail="Explore health topics in plain language." />
            <Feature icon={ShieldCheck} title="Conversation history" detail="Pick up your conversations on this device." />
            <Feature icon={Check} title="Clear safety guidance" detail="Know when professional care matters." />
          </div>
        </div>

        <p className="relative z-10 max-w-lg text-xs leading-5 text-slate-500">
          MediAI provides general information and does not diagnose conditions or replace care from a qualified clinician.
        </p>
      </section>

      <section className="flex min-h-screen items-center justify-center px-5 py-10 sm:px-8 lg:px-12">
        <div className="w-full max-w-[440px]">
          <div className="mb-9 lg:hidden"><Brand /></div>
          <div className="mb-8">
            <p className="mb-3 text-sm font-medium text-teal-300">{isLogin ? 'Welcome back' : 'Get started with MediAI'}</p>
            <h2 className="text-3xl font-semibold tracking-tight">{isLogin ? 'Sign in to your account' : 'Create your account'}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              {isLogin ? 'Pick up where you left off.' : 'A few details and you’re ready to go.'}
            </p>
          </div>

          <div className="mb-7 grid grid-cols-2 rounded-xl border border-white/10 bg-white/[0.025] p-1" role="tablist" aria-label="Account access">
            <button type="button" role="tab" aria-selected={!isLogin} onClick={() => changeMode(false)} className={`rounded-lg px-3 py-2.5 text-sm font-medium transition ${!isLogin ? 'bg-teal-400 text-[#071112] shadow-sm' : 'text-slate-400 hover:text-white'}`}>
              Create account
            </button>
            <button type="button" role="tab" aria-selected={isLogin} onClick={() => changeMode(true)} className={`rounded-lg px-3 py-2.5 text-sm font-medium transition ${isLogin ? 'bg-teal-400 text-[#071112] shadow-sm' : 'text-slate-400 hover:text-white'}`}>
              Sign in
            </button>
          </div>

          {isLogin && (
            <div className="mb-5 flex items-center gap-5 border-b border-white/[0.07] pb-3" aria-label="Sign-in method">
              <button type="button" onClick={() => { setLoginMethod('password'); setErrors({}); setNotice(''); setOtpRequested(false) }} className={`text-sm ${loginMethod === 'password' ? 'font-medium text-white' : 'text-slate-500 hover:text-slate-300'}`} aria-pressed={loginMethod === 'password'}>Password</button>
              <button type="button" onClick={() => { setLoginMethod('otp'); setErrors({}); setNotice(''); setOtpRequested(false) }} className={`text-sm ${loginMethod === 'otp' ? 'font-medium text-white' : 'text-slate-500 hover:text-slate-300'}`} aria-pressed={loginMethod === 'otp'}>Email code</button>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4" aria-busy={loading}>
            {errors.general && (
              <div role="alert" className="rounded-xl border border-rose-400/20 bg-rose-400/[0.08] px-4 py-3 text-sm leading-5 text-rose-200">
                {errors.general}
              </div>
            )}
            {notice && <div role="status" className="rounded-xl border border-teal-300/15 bg-teal-300/[0.06] px-4 py-3 text-sm leading-5 text-teal-100">{notice}</div>}

            {!isLogin && (
              <Field label="Full name" icon={UserRound} name="name" id="auth-name" error={errors.name}>
                <input id="auth-name" name="name" type="text" autoComplete="name" autoCapitalize="words" maxLength={100} required value={formData.name} onChange={updateField} placeholder="Your name" className={`${inputClass('name')} pl-11`} aria-invalid={!!errors.name} aria-describedby={errors.name ? 'auth-name-error' : undefined} />
              </Field>
            )}

            <Field label="Email address" icon={Mail} name="email" id="auth-email" error={errors.email}>
              <input id="auth-email" name="email" type="email" autoComplete="email" autoCapitalize="none" spellCheck="false" maxLength={254} required value={formData.email} onChange={updateField} placeholder="you@example.com" className={`${inputClass('email')} pl-11`} aria-invalid={!!errors.email} aria-describedby={errors.email ? 'auth-email-error' : undefined} />
            </Field>

            {isLogin && loginMethod === 'otp' && otpRequested && (
              <Field label="6-digit email code" icon={KeyRound} name="otpCode" id="auth-otp" error={errors.otpCode}>
                <input id="auth-otp" name="otpCode" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={otpCode} onChange={(event) => { setOtpCode(event.target.value.replace(/\D/g, '').slice(0, 6)); setErrors((current) => ({ ...current, otpCode: '', general: '' })) }} placeholder="Enter 6-digit code" className={`${inputClass('otpCode')} pl-11 tracking-[0.3em]`} aria-invalid={!!errors.otpCode} aria-describedby={errors.otpCode ? 'auth-otpCode-error' : undefined} />
              </Field>
            )}

            {(!isLogin || loginMethod === 'password') && <Field label="Password" icon={LockKeyhole} name="password" id="auth-password" error={errors.password}>
              <div className="relative">
                <input id="auth-password" name="password" type={showPassword ? 'text' : 'password'} autoComplete={isLogin ? 'current-password' : 'new-password'} minLength={isLogin ? undefined : 8} maxLength={72} required value={formData.password} onChange={updateField} placeholder={isLogin ? 'Enter your password' : 'At least 8 characters'} className={`${inputClass('password')} pl-11 pr-12`} aria-invalid={!!errors.password} aria-describedby={errors.password ? 'auth-password-error' : !isLogin ? 'auth-password-hint' : undefined} />
                <button type="button" onClick={() => setShowPassword((visible) => !visible)} className="absolute inset-y-0 right-0 inline-flex w-11 items-center justify-center text-slate-400 transition hover:text-white focus:outline-none focus:ring-2 focus:ring-inset focus:ring-teal-400/50" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword}>
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {!isLogin && !errors.password && <p id="auth-password-hint" className="mt-1.5 text-xs text-slate-500">Use 8 or more characters.</p>}
            </Field>}

            {!isLogin && (
              <Field label="Confirm password" icon={LockKeyhole} name="confirmPassword" id="auth-confirm-password" error={errors.confirmPassword}>
                <input id="auth-confirm-password" name="confirmPassword" type={showPassword ? 'text' : 'password'} autoComplete="new-password" maxLength={72} required value={formData.confirmPassword} onChange={updateField} placeholder="Enter your password again" className={`${inputClass('confirmPassword')} pl-11`} aria-invalid={!!errors.confirmPassword} aria-describedby={errors.confirmPassword ? 'auth-confirmPassword-error' : undefined} />
              </Field>
            )}

            {isLogin && loginMethod === 'otp' && otpRequested && (
              <button type="button" onClick={requestOtp} disabled={loading} className="text-sm font-medium text-teal-300 hover:text-teal-200 disabled:opacity-50">Send a new code</button>
            )}

            <button type="submit" disabled={loading} className="group mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-teal-400 px-4 py-3.5 text-sm font-semibold text-[#071112] transition hover:bg-teal-300 focus:outline-none focus:ring-2 focus:ring-teal-300 focus:ring-offset-2 focus:ring-offset-[#090d10] disabled:cursor-wait disabled:opacity-60">
              {loading ? (isLogin && loginMethod === 'otp' && !otpRequested ? 'Sending code…' : isLogin ? 'Signing in…' : 'Creating your account…') : isLogin && loginMethod === 'otp' ? otpRequested ? 'Verify code' : 'Email me a sign-in code' : isLogin ? 'Sign in' : 'Create account'}
              {!loading && <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />}
            </button>
          </form>

          <p className="mt-6 text-center text-xs leading-5 text-slate-500">
            By continuing, you understand that MediAI is for general information only and is not a substitute for professional medical advice.
          </p>
        </div>
      </section>
    </main>
  )
}

function Brand() {
  return (
    <div className="relative z-10 flex items-center gap-3">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-400 text-[#061113]">
        <Bot className="h-5 w-5" />
      </div>
      <span className="text-lg font-semibold tracking-tight">MediAI</span>
    </div>
  )
}

function Feature({ icon: Icon, title, detail }) {
  return (
    <div className="flex items-center gap-4 rounded-xl border border-white/[0.07] bg-white/[0.025] p-4">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-300/[0.09] text-teal-300"><Icon className="h-5 w-5" /></div>
      <div>
        <h3 className="text-sm font-medium text-slate-100">{title}</h3>
        <p className="mt-0.5 text-sm text-slate-400">{detail}</p>
      </div>
    </div>
  )
}

function Field({ label, icon: Icon, name, id, error, children }) {
  const errorId = `auth-${name}-error`
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-medium text-slate-200">{label}</label>
      <div className="relative">
        <Icon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
        {children}
      </div>
      {error && <p id={errorId} className="mt-1.5 text-xs text-rose-300">{error}</p>}
    </div>
  )
}

export default Auth
