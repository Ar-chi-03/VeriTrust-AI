
import {
  useState, useEffect, useRef } from 'react'

import {
  ShieldCheck, LayoutDashboard, Upload, History, Settings, FileCheck, AlertTriangle, Ban, CheckCircle, Bell, Sun, Moon, Menu, X, Image, Shield, Fingerprint, Copyright, Globe, Lock, ArrowUpRight, Activity, Eye, FileText, Download, ChevronRight, Sparkles, LogOut, Database, CircleUserRound, CloudUpload, ScanSearch, ArrowLeftRight, Info, BellOff, CheckCheck, ServerCrash, Plus, Palette, UserRound, SlidersHorizontal, BellRing, Server, Brain, RefreshCw
} from 'lucide-react'

import {
  AreaChart, Area, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
  RadarChart, PolarGrid, PolarAngleAxis,
  Radar
} from 'recharts'


function App() {
  const [loggedIn, setLoggedIn] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const [dark, setDark] = useState(true)
  const [activeSection, setActiveSection] = useState('dashboard')
  const [sidebarOpen, setSidebarOpen] = useState(true)

  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState('')
  const [fileError, setFileError] = useState('')
  const [loading, setLoading] = useState(false)
  const [analyzed, setAnalyzed] = useState(false)
  const [reviewResult, setReviewResult] = useState(null)
  const [history, setHistory] = useState([])
  const [decision, setDecision] = useState('')

  const [search, setSearch] = useState('')
  const [registryItems, setRegistryItems] = useState([])

  const [reviewNote, setReviewNote] = useState('')
  const [reviewSubmitting, setReviewSubmitting] = useState(false)

  const [profileOpen, setProfileOpen] = useState(false)
  const profileRef = useRef(null)

  const [notifOpen, setNotifOpen] = useState(false)
  const notifRef = useRef(null)
  const [notifications, setNotifications] = useState([])
  const unreadCount = notifications.filter(n => !n.read).length

  // Add a notification. type: 'go' | 'flag' | 'block' | 'error' | 'warning' | 'info'
  const pushNotification = ({ type = 'info', title, message, section = null }) => {
    setNotifications(prev => [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        type, title, message, section,
        time: Date.now(),
        read: false
      },
      ...prev
    ].slice(0, 30))
  }

  const markAllRead = () =>
    setNotifications(prev => prev.map(n => ({ ...n, read: true })))

  const openNotification = (n) => {
    setNotifications(prev => prev.map(x => x.id === n.id ? { ...x, read: true } : x))
    if (n.section) setActiveSection(n.section)
    setNotifOpen(false)
  }

  const timeAgo = (t) => {
    const sec = Math.floor((Date.now() - t) / 1000)
    if (sec < 60) return 'Just now'
    const min = Math.floor(sec / 60)
    if (min < 60) return `${min} min ago`
    const hr = Math.floor(min / 60)
    if (hr < 24) return `${hr} hr ago`
    return new Date(t).toLocaleDateString()
  }

  // Close the profile / notification menus on outside click or Escape.
  useEffect(() => {
    if (!profileOpen && !notifOpen) return
    const onClick = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false)
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false)
    }
    const onKey = (e) => {
      if (e.key === 'Escape') { setProfileOpen(false); setNotifOpen(false) }
    }
    document.addEventListener('mousedown', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [profileOpen, notifOpen])

  const handleLogout = () => {
    setProfileOpen(false)
    setNotifOpen(false)
    setNotifications([])
    setPassword('')
    setShowPassword(false)
    setActiveSection('dashboard')
    setLoggedIn(false)
  }

  // Switch account: sign out and clear the email so another account can sign in.
  const handleSwitchAccount = () => {
    setEmail('')
    handleLogout()
  }

  // Display name and initial come from whichever email signed in.
  const accountName = (() => {
    const local = (email || '').split('@')[0].replace(/[._\-+0-9]+/g, ' ').trim()
    if (!local) return email ? email.split('@')[0] : 'User'
    return local.replace(/\b\w/g, c => c.toUpperCase())
  })()
  const accountInitial = (accountName.match(/[A-Za-z]/)?.[0] || email.charAt(0) || 'U').toUpperCase()

  useEffect(() => {
    fetch('http://localhost:8002/registry')
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (data?.assets) setRegistryItems(data.assets) })
      .catch(() => pushNotification({
        type: 'warning',
        title: 'Rights service unreachable',
        message: 'Could not load the rights registry on port 8002.',
        section: 'registry'
      }))

    fetch('http://localhost:5000/api/assets')
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (Array.isArray(data?.assets) && data.assets.length > 0) {
          setHistory(
            data.assets.map(a => ({
              id: a.id,
              name: a.filename,
              date: new Date(a.createdAt).toLocaleString(),
              status: a.status
            }))
          )
        }
      })
      .catch(() => pushNotification({
        type: 'warning',
        title: 'Backend unreachable',
        message: 'Could not connect to the backend on port 5000.'
      }))
  }, [])

  const submitHumanReview = async (humanDecision) => {
    if (!reviewResult?.assetId) return
    setReviewSubmitting(true)
    try {
      const res = await fetch(`http://localhost:5000/api/assets/${reviewResult.assetId}/review`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision: humanDecision, notes: reviewNote })
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || 'Review update failed')

      setDecision(data.decision)
      setReviewResult(prev => ({
        ...prev,
        decision: data.decision,
        certificateSignature: data.certificateSignature || null,
        evidence: [...(prev?.evidence || []), data.auditNote]
      }))
      setHistory(prev =>
        prev.map(item =>
          item.id === reviewResult.assetId ? { ...item, status: data.decision } : item
        )
      )
      setReviewNote('')
      pushNotification({
        type: data.decision === 'GO' ? 'go' : data.decision === 'BLOCK' ? 'block' : 'flag',
        title: `Human review recorded: ${data.decision}`,
        message: `Asset #${reviewResult.assetId} was marked ${data.decision}.`,
        section: 'evidence'
      })
    } catch (err) {
      setFileError(err.message || 'Unable to submit human review.')
      pushNotification({
        type: 'error',
        title: 'Human review failed',
        message: err.message || 'Unable to submit human review.',
        section: 'evidence'
      })
    } finally {
      setReviewSubmitting(false)
    }
  }

  const bg = dark
    ? 'bg-[#080B16] text-white'
    : 'bg-[#F3F5FB] text-slate-900'

  const card = dark
    ? 'bg-[#111827] border-white/10'
    : 'bg-white border-slate-200'

  const muted = dark ? 'text-slate-400' : 'text-slate-500'

  const button = dark
    ? 'hover:bg-white/10 text-slate-300'
    : 'hover:bg-slate-100 text-slate-600'


  const navItems = [
    { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
    { id: 'upload', label: 'Media Review', icon: CloudUpload },
    { id: 'provenance', label: 'Provenance', icon: Fingerprint },
    { id: 'rights', label: 'Rights Intelligence', icon: Copyright },
    { id: 'deployment', label: 'Deployment', icon: Globe },
    { id: 'evidence', label: 'Evidence Centre', icon: ScanSearch },
    { id: 'history', label: 'Analysis History', icon: History },
    { id: 'certificates', label: 'Certificates', icon: FileCheck },
    { id: 'registry', label: 'Rights Registry', icon: Database },
    { id: 'settings', label: 'Settings', icon: Settings }
  ]


  const handleLogin = (e) => {
    e.preventDefault()

    if (!email || !password) {
      alert('Please enter your email and password.')
      return
    }

    setLoggedIn(true)
    pushNotification({
      type: 'info',
      title: 'Signed in',
      message: `Welcome to VeriTrust AI, ${email}.`
    })
  }


  // Accept only the image formats supported by the backend.
  const handleFile = (e) => {
    const selected = e.target.files?.[0]
    if (!selected) return

    const validTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
      'video/mp4',
      'video/webm',
      'video/quicktime',
      'audio/mpeg',
      'audio/wav',
      'audio/x-wav',
      'audio/ogg',
      'audio/mp4',
      'audio/x-m4a'
    ]

    if (!validTypes.includes(selected.type)) {
      setFileError('Please select a JPEG, PNG, WEBP image, MP4, WEBM, MOV video, or MP3, WAV, OGG, M4A audio file.')
      e.target.value = ''
      return
    }

    if (selected.size > 50 * 1024 * 1024) {
      setFileError('File must be 50 MB or smaller.')
      e.target.value = ''
      return
    }

    if (preview) {
      URL.revokeObjectURL(preview)
    }

    setFileError('')
    setFile(selected)
    setAnalyzed(false)
    setReviewResult(null)
    setDecision('')

    const imagePreview = URL.createObjectURL(selected)
    setPreview(imagePreview)
  }


  // Upload the image and request verification from the backend.
  const analyzeFile = async () => {
    if (!file) return

    setLoading(true)
    setAnalyzed(false)
    setReviewResult(null)
    setDecision('')
    setFileError('')

    try {
      // Step 1: Prepare the image for upload.
      const formData = new FormData()
      formData.append('image', file)

      // Step 2: Upload the image.
      const uploadResponse = await fetch(
        'http://localhost:5000/api/assets/upload',
        {
          method: 'POST',
          body: formData
        }
      )

      const uploadData = await uploadResponse.json()

      if (!uploadResponse.ok || !uploadData.success) {
        throw new Error(
          uploadData.message || 'Image upload failed.'
        )
      }

      if (!uploadData.asset?.id) {
        throw new Error('The backend did not return an asset ID.')
      }

      const assetId = uploadData.asset.id

      // Step 3: Verify the uploaded asset.
      const verifyResponse = await fetch(
        `http://localhost:5000/api/assets/${assetId}/verify`,
        {
          method: 'POST'
        }
      )

      const verifyData = await verifyResponse.json()

      if (!verifyResponse.ok || !verifyData.success) {
        throw new Error(
          verifyData.message || 'Verification failed.'
        )
      }

      // Step 4: Store the actual backend result.
      const result = {
        decision: verifyData.decision,
        sha256: verifyData.sha256,
        certificateSignature: verifyData.certificateSignature || null,
        evidence: verifyData.evidence || [],
        assetId: verifyData.assetId,
        aiAnalysis: verifyData.aiAnalysis || null,
        rightsAnalysis: verifyData.rightsAnalysis || null
      }

      setReviewResult(result)
      setDecision(verifyData.decision)

      // Step 5: Add the result to the session history.
      setHistory(prev => [
        {
          id: assetId,
          name: file.name,
          date: new Date().toLocaleString(),
          status: verifyData.decision
        },
        ...prev
      ])

      setAnalyzed(true)
      setActiveSection('evidence')

      const decisionText = {
        GO: 'Cleared for publishing.',
        FLAG: 'Needs human review before publishing.',
        BLOCK: 'Blocked from publishing.'
      }
      pushNotification({
        type: verifyData.decision === 'GO' ? 'go' : verifyData.decision === 'BLOCK' ? 'block' : 'flag',
        title: `${file.name}: ${verifyData.decision}`,
        message: decisionText[verifyData.decision] || 'Verification complete.',
        section: 'evidence'
      })

    } catch (error) {
      console.error('Analysis error:', error)

      setFileError(
        error.message || 'Something went wrong during verification.'
      )
      pushNotification({
        type: 'error',
        title: 'Verification failed',
        message: error.message || 'Something went wrong during verification.',
        section: 'upload'
      })

    } finally {
      setLoading(false)
    }
  }


  const removeFile = () => {
    if (preview) {
      URL.revokeObjectURL(preview)
    }

    setFile(null)
    setPreview('')
    setFileError('')
    setAnalyzed(false)
    setReviewResult(null)
    setDecision('')
  }


  const chartData = [
    { name: 'Mon', reviews: 24 },
    { name: 'Tue', reviews: 38 },
    { name: 'Wed', reviews: 31 },
    { name: 'Thu', reviews: 52 },
    { name: 'Fri', reviews: 43 },
    { name: 'Sat', reviews: 68 },
    { name: 'Sun', reviews: 57 }
  ]

  const pieData = [
    { name: 'Approved', value: 68 },
    { name: 'Flagged', value: 22 },
    { name: 'Blocked', value: 10 }
  ]

  const radarData = [
    { subject: 'Provenance', score: 85 },
    { subject: 'Rights', score: 70 },
    { subject: 'Compliance', score: 90 },
    { subject: 'Metadata', score: 75 },
    { subject: 'Integrity', score: 82 }
  ]


  const StatCard = ({ title, value, change, icon: Icon, color }) => (
    <div className={`${card} group relative overflow-hidden rounded-2xl border p-6 transition duration-300 hover:-translate-y-1 hover:border-violet-500/50 hover:shadow-xl hover:shadow-violet-500/10`}>
      <div className={`absolute -right-8 -top-8 h-28 w-28 rounded-full ${color} opacity-10 blur-2xl`} />

      <div className="relative flex items-center justify-between">
        <p className={`text-sm ${muted}`}>{title}</p>
        <div className={`rounded-xl p-3 ${color} bg-opacity-15`}>
          <Icon size={21} />
        </div>
      </div>

      <h3 className="relative mt-5 text-3xl font-bold tracking-tight">
        {value}
      </h3>

      <p className="relative mt-2 text-xs text-emerald-400">
        {change}
      </p>
    </div>
  )


  const SectionTitle = ({ title, subtitle }) => (
    <div className="mb-8">
      <p className="mb-2 text-xs font-semibold uppercase tracking-[0.25em] text-violet-400">
        VeriTrust Intelligence
      </p>

      <h2 className="text-3xl font-bold tracking-tight md:text-4xl">
        {title}
      </h2>

      <p className={`mt-2 text-sm ${muted}`}>
        {subtitle}
      </p>
    </div>
  )


  const decisionColor = (value) => {
    if (value === 'GO') return 'text-emerald-400'
    if (value === 'BLOCK') return 'text-rose-400'
    return 'text-amber-400'
  }


  // LOGIN PAGE

  
  const [aiSensitivity, setAiSensitivity] = useState('medium')
  const [missingProvenanceAlert, setMissingProvenanceAlert] = useState(true)
  const [rightsMatchAlert, setRightsMatchAlert] = useState(true)
  const [reviewRequiredAlert, setReviewRequiredAlert] = useState(true)
  const [verificationCompleteAlert, setVerificationCompleteAlert] = useState(true)
  const [serviceStatus, setServiceStatus] = useState({ backend: 'checking', ai: 'checking', rights: 'checking' })
  const [checkingServices, setCheckingServices] = useState(false)
  const [lastHealthCheck, setLastHealthCheck] = useState('')

  const checkServiceHealth = async () => {
    setCheckingServices(true)
    setServiceStatus({ backend: 'checking', ai: 'checking', rights: 'checking' })
    const ping = async (u) => {
      try {
        const r = await fetch(u)
        return r.ok ? 'online' : 'offline'
      } catch {
        return 'offline'
      }
    }
    const [backend, ai, rights] = await Promise.all([
      ping('http://localhost:5000/api/assets'),
      ping('http://localhost:8001/health'),
      ping('http://localhost:8002/registry')
    ])
    setServiceStatus({ backend, ai, rights })
    setLastHealthCheck(new Date().toLocaleTimeString())
    setCheckingServices(false)
  }

  useEffect(() => {
    if (activeSection === 'settings') checkServiceHealth()
  }, [activeSection])

  const SettingsCard = ({ icon: Icon, title, description, children }) => (
    <div className={`${card} flex flex-col justify-between gap-5 rounded-2xl border p-7`}>
      <div>
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-violet-500/15 p-2.5 text-violet-400"><Icon size={20} /></div>
          <h3 className="text-lg font-bold">{title}</h3>
        </div>
        {description && <p className={`mt-2 text-xs leading-5 ${muted}`}>{description}</p>}
      </div>
      <div className="space-y-5">{children}</div>
    </div>
  )

  const PreferenceToggle = ({ title, description, checked, onChange }) => (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="text-sm font-semibold">{title}</p>
        <p className={`mt-1 text-xs leading-5 ${muted}`}>{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors ${checked ? 'bg-violet-600' : dark ? 'bg-white/15' : 'bg-slate-300'}`}
      >
        <span className={`inline-block h-5 w-5 translate-y-0.5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : 'translate-x-0.5'}`} />
      </button>
    </div>
  )

  const ServiceRow = ({ icon: Icon, name, description, status }) => (
    <div className="flex items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <div className={`rounded-xl p-2.5 ${dark ? 'bg-white/5 text-slate-300' : 'bg-slate-100 text-slate-600'}`}><Icon size={18} /></div>
        <div>
          <p className="text-sm font-semibold">{name}</p>
          <p className={`text-xs ${muted}`}>{description}</p>
        </div>
      </div>
      <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${status === 'online' ? 'bg-emerald-500/10 text-emerald-400' : status === 'offline' ? 'bg-rose-500/10 text-rose-400' : 'bg-amber-500/10 text-amber-400'}`}>
        <span className={`h-1.5 w-1.5 rounded-full ${status === 'online' ? 'bg-emerald-400' : status === 'offline' ? 'bg-rose-400' : 'animate-pulse bg-amber-400'}`} />
        {status === 'online' ? 'Online' : status === 'offline' ? 'Offline' : 'Checking'}
      </span>
    </div>
  )

  if (!loggedIn) {
    return (
      <div className="relative flex min-h-screen flex-col overflow-hidden bg-[#080B16] text-white">

        {/* Background: same violet → navy → cyan gradient and glows as before */}
        <div className="absolute inset-0 bg-gradient-to-br from-violet-950 via-[#10152B] to-cyan-950" />
        <div className="absolute -left-20 top-10 h-96 w-96 rounded-full bg-violet-600/30 blur-[140px]" />
        <div className="absolute -right-20 bottom-0 h-96 w-96 rounded-full bg-cyan-500/20 blur-[140px]" />
        <div className="absolute left-1/2 top-1/2 h-[28rem] w-[28rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-violet-500/10 blur-[160px]" />

        {/* Top bar */}
        <header className="relative z-10 flex items-center justify-between px-6 py-5 md:px-12">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-violet-600 p-2.5 shadow-lg shadow-violet-900/40">
              <ShieldCheck size={24} />
            </div>
            <span className="text-xl font-bold tracking-tight">
              VeriTrust <span className="text-violet-400">AI</span>
            </span>
          </div>

          <div className="hidden items-center gap-2 rounded-full border border-violet-400/30 bg-violet-500/10 px-4 py-2 text-xs text-violet-300 sm:inline-flex">
            <Sparkles size={14} />
            INTELLIGENCE BEYOND AUTHENTICITY
          </div>
        </header>

        {/* Centered content */}
        <main className="relative z-10 flex flex-1 items-center justify-center px-6 py-6">
          <div className="flex w-full max-w-xl flex-col items-center">

            <div className="mb-7 text-center">
              <h1 className="text-4xl font-bold leading-tight md:text-5xl">
                Trust what you{' '}
                <span className="bg-gradient-to-r from-violet-400 to-cyan-400 bg-clip-text text-transparent">
                  publish.
                </span>
              </h1>
              <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-slate-400">
                A unified intelligence platform for media provenance,
                rights exposure and responsible digital publishing.
              </p>
            </div>

            <div className="w-full max-w-md rounded-3xl border border-white/10 bg-white/[0.04] p-7 shadow-2xl shadow-black/40 backdrop-blur-2xl md:p-8">

              <div className="mb-6 text-center">
                <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-violet-400">
                  Welcome back
                </p>
                <h2 className="text-2xl font-bold">
                  Sign in to your workspace
                </h2>
                <p className="mt-2 text-sm text-slate-400">
                  Access your media verification intelligence.
                </p>
              </div>

              <form onSubmit={handleLogin} className="space-y-4">

                <div>
                  <label className="mb-2 block text-sm text-slate-300">
                    Email address
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20"
                    required
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm text-slate-300">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 pr-12 text-white outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-white"
                      aria-label="Show or hide password"
                    >
                      <Eye size={19} />
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between text-sm">
                  <label className="flex items-center gap-2 text-slate-400">
                    <input type="checkbox" className="accent-violet-500" />
                    Remember me
                  </label>
                </div>

                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-3 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 py-3 font-bold shadow-lg shadow-violet-900/30 transition hover:scale-[1.02] hover:shadow-violet-500/20"
                >
                  Enter Workspace
                  <ArrowUpRight size={19} />
                </button>

              </form>

              <div className="mt-7 flex items-center gap-3 text-xs text-slate-500">
                <span className="h-px flex-1 bg-white/10" />
                <span className="flex items-center gap-1.5">
                  <Lock size={13} className="text-violet-400" />
                  Protected workspace
                </span>
                <span className="h-px flex-1 bg-white/10" />
              </div>
            </div>

          </div>
        </main>

        <footer className="relative z-10 pb-5 text-center text-xs text-slate-500">
          © 2026 VeriTrust AI · Responsible Media Intelligence
        </footer>
      </div>
    )
  }


  // MAIN DASHBOARD

  return (
    <div className={`min-h-screen transition-colors duration-300 ${bg}`}>

      {/* SIDEBAR */}

      <aside className={`fixed left-0 top-0 z-40 flex h-screen w-72 flex-col border-r p-6 transition-transform duration-300 ${dark ? 'border-white/10 bg-[#0D1220]' : 'border-slate-200 bg-white'} ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>

        <div className="mb-12 flex items-center gap-3">
          <div className="rounded-xl bg-gradient-to-br from-violet-600 to-blue-600 p-3 shadow-lg shadow-violet-500/20">
            <ShieldCheck size={25} />
          </div>

          <div>
            <h1 className="text-xl font-bold">
              VeriTrust <span className="text-violet-400">AI</span>
            </h1>
            <p className={`text-xs ${muted}`}>Media Intelligence</p>
          </div>
        </div>

        <p className={`mb-4 text-xs font-semibold uppercase tracking-[0.2em] ${muted}`}>
          Workspace
        </p>

        <nav className="flex-1 space-y-1 overflow-y-auto">
          {navItems.map(item => {
            const Icon = item.icon

            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveSection(item.id)
                  if (window.innerWidth < 768) setSidebarOpen(false)
                }}
                className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-medium transition ${
                  activeSection === item.id
                    ? 'bg-gradient-to-r from-violet-600 to-blue-600 text-white shadow-lg shadow-violet-900/20'
                    : button
                }`}
              >
                <Icon size={19} />
                {item.label}

                {activeSection === item.id && (
                  <ChevronRight size={16} className="ml-auto" />
                )}
              </button>
            )
          })}
        </nav>
      </aside>
      {/* MAIN AREA */}

      <main className={`min-h-screen transition-all duration-300 ${sidebarOpen ? 'md:ml-72' : 'ml-0'}`}>

        {/* TOP BAR */}

        <header className={`sticky top-0 z-30 flex flex-wrap items-center justify-between gap-4 border-b px-5 py-5 backdrop-blur-xl md:px-9 ${dark ? 'border-white/10 bg-[#080B16]/80' : 'border-slate-200 bg-white/80'}`}>

          <div className="flex items-center gap-4">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className={`rounded-xl p-2 ${button}`}
            >
              {sidebarOpen ? <X size={21} /> : <Menu size={21} />}
            </button>

            <div>
              <p className={`text-xs ${muted}`}>
                Workspace / {activeSection}
              </p>

              <h2 className="font-semibold capitalize">
                {activeSection === 'dashboard' ? 'Overview' : activeSection}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-3">

            {/* NOTIFICATIONS */}
            <div className="relative" ref={notifRef}>
              <button
                onClick={() => { setProfileOpen(false); setNotifOpen(open => !open) }}
                className={`relative rounded-xl border p-3 transition hover:scale-105 ${card} ${notifOpen ? 'ring-2 ring-violet-400' : ''}`}
                title="Notifications"
                aria-haspopup="menu"
                aria-expanded={notifOpen}
              >
                <Bell size={19} />
                {unreadCount > 0 && (
                  <span className={`absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white ring-2 ${dark ? 'ring-[#080B16]' : 'ring-white'}`}>
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div
                  role="menu"
                  className={`absolute right-0 top-[calc(100%+12px)] z-50 w-[22rem] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border shadow-2xl backdrop-blur-xl ${dark ? 'border-white/10 bg-[#0F1424]/95 shadow-black/50' : 'border-slate-200 bg-white shadow-slate-300/50'}`}
                >
                  <div className={`flex items-center justify-between px-5 py-4 ${dark ? 'bg-gradient-to-br from-violet-600/20 via-transparent to-cyan-500/10' : 'bg-gradient-to-br from-violet-100 via-white to-cyan-50'}`}>
                    <div>
                      <p className="font-semibold">Notifications</p>
                      <p className={`text-xs ${muted}`}>
                        {unreadCount > 0 ? `${unreadCount} unread` : 'You\'re all caught up'}
                      </p>
                    </div>
                    {unreadCount > 0 && (
                      <button
                        onClick={markAllRead}
                        className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${dark ? 'text-violet-300 hover:bg-white/5' : 'text-violet-600 hover:bg-violet-50'}`}
                      >
                        <CheckCheck size={14} />
                        Mark all read
                      </button>
                    )}
                  </div>

                  <div className={`max-h-96 overflow-y-auto border-t p-2 ${dark ? 'border-white/10' : 'border-slate-100'}`}>
                    {notifications.length === 0 ? (
                      <div className="flex flex-col items-center px-6 py-10 text-center">
                        <span className={`mb-3 flex h-12 w-12 items-center justify-center rounded-full ${dark ? 'bg-white/5 text-slate-400' : 'bg-slate-100 text-slate-400'}`}>
                          <BellOff size={20} />
                        </span>
                        <p className="text-sm font-medium">No notifications yet</p>
                        <p className={`mt-1 text-xs ${muted}`}>Verification results will appear here.</p>
                      </div>
                    ) : (
                      notifications.map(n => {
                        const style = {
                          go: { Icon: CheckCircle, cls: 'bg-emerald-500/15 text-emerald-400' },
                          flag: { Icon: AlertTriangle, cls: 'bg-amber-500/15 text-amber-400' },
                          block: { Icon: Ban, cls: 'bg-rose-500/15 text-rose-400' },
                          error: { Icon: X, cls: 'bg-rose-500/15 text-rose-400' },
                          warning: { Icon: ServerCrash, cls: 'bg-amber-500/15 text-amber-400' },
                          info: { Icon: Info, cls: dark ? 'bg-violet-500/15 text-violet-300' : 'bg-violet-100 text-violet-600' }
                        }[n.type] || { Icon: Info, cls: 'bg-violet-500/15 text-violet-300' }
                        const NIcon = style.Icon
                        return (
                          <button
                            key={n.id}
                            role="menuitem"
                            onClick={() => openNotification(n)}
                            className={`flex w-full items-start gap-3 rounded-xl px-3 py-3 text-left transition ${dark ? 'hover:bg-white/5' : 'hover:bg-slate-50'} ${!n.read ? (dark ? 'bg-white/[0.03]' : 'bg-violet-50/50') : ''}`}
                          >
                            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${style.cls}`}>
                              <NIcon size={17} />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="flex items-center gap-2">
                                <span className={`truncate text-sm ${n.read ? 'font-medium' : 'font-semibold'}`}>{n.title}</span>
                                {!n.read && <span className="h-2 w-2 shrink-0 rounded-full bg-violet-400" />}
                              </span>
                              <span className={`mt-0.5 block text-xs leading-5 ${muted}`}>{n.message}</span>
                              <span className={`mt-1 block text-[11px] ${dark ? 'text-slate-500' : 'text-slate-400'}`}>{timeAgo(n.time)}</span>
                            </span>
                          </button>
                        )
                      })
                    )}
                  </div>

                  {notifications.length > 0 && (
                    <div className={`border-t p-2 ${dark ? 'border-white/10' : 'border-slate-100'}`}>
                      <button
                        onClick={() => setNotifications([])}
                        className={`w-full rounded-xl py-2 text-xs font-medium transition ${dark ? 'text-slate-400 hover:bg-white/5 hover:text-white' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'}`}
                      >
                        Clear all
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              onClick={() => setDark(!dark)}
              className="rounded-xl bg-violet-600 p-3 text-white shadow-lg shadow-violet-500/20 transition hover:scale-105"
              title="Toggle theme"
            >
              {dark ? <Sun size={19} /> : <Moon size={19} />}
            </button>

            {/* PROFILE MENU */}
            <div className="relative" ref={profileRef}>
              <button
                onClick={() => { setNotifOpen(false); setProfileOpen(open => !open) }}
                className={`relative flex h-[46px] w-[46px] items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-blue-600 text-base font-bold text-white shadow-lg shadow-violet-500/25 ring-2 transition hover:scale-105 ${profileOpen ? 'ring-violet-400' : dark ? 'ring-white/10' : 'ring-white'}`}
                title="Account"
                aria-haspopup="menu"
                aria-expanded={profileOpen}
              >
                {accountInitial}
                <span className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 bg-emerald-400 ${dark ? 'border-[#080B16]' : 'border-white'}`} />
              </button>

              {profileOpen && (
                <div
                  role="menu"
                  className={`absolute right-0 top-[calc(100%+12px)] z-50 w-72 overflow-hidden rounded-2xl border shadow-2xl backdrop-blur-xl ${dark ? 'border-white/10 bg-[#0F1424]/95 shadow-black/50' : 'border-slate-200 bg-white shadow-slate-300/50'}`}
                >
                  <div className={`p-5 ${dark ? 'bg-gradient-to-br from-violet-600/20 via-transparent to-cyan-500/10' : 'bg-gradient-to-br from-violet-100 via-white to-cyan-50'}`}>
                    <p className={`mb-3 text-[11px] font-semibold uppercase tracking-widest ${dark ? 'text-violet-300' : 'text-violet-600'}`}>
                      Signed in as
                    </p>
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-blue-600 font-bold text-white shadow-lg shadow-violet-500/25">
                        {accountInitial}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{accountName}</p>
                        <p className={`truncate text-xs ${muted}`}>{email}</p>
                      </div>
                    </div>
                    <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-1 text-[11px] font-medium text-emerald-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      Active session
                    </div>
                  </div>

                  <div className={`border-t p-2 ${dark ? 'border-white/10' : 'border-slate-100'}`}>
                    <button
                      role="menuitem"
                      onClick={handleSwitchAccount}
                      className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition ${dark ? 'hover:bg-white/5' : 'hover:bg-slate-50'}`}
                    >
                      <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${dark ? 'bg-violet-500/15 text-violet-300' : 'bg-violet-100 text-violet-600'}`}>
                        <ArrowLeftRight size={17} />
                      </span>
                      <span className="flex-1">
                        <span className="block font-medium">Switch account</span>
                        <span className={`block text-xs ${muted}`}>Sign in with another account</span>
                      </span>
                      <ChevronRight size={16} className={`${muted} transition group-hover:translate-x-0.5`} />
                    </button>

                    <button
                      role="menuitem"
                      onClick={handleLogout}
                      className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition ${dark ? 'hover:bg-rose-500/10' : 'hover:bg-rose-50'}`}
                    >
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-500/15 text-rose-400">
                        <LogOut size={17} />
                      </span>
                      <span className="flex-1">
                        <span className="block font-medium text-rose-400">Log out</span>
                        <span className={`block text-xs ${muted}`}>End this session</span>
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>


        <div className="p-5 md:p-9">

          {/* OVERVIEW */}

          {activeSection === 'dashboard' && (
            <>
              <div className="relative mb-9 overflow-hidden rounded-3xl border border-violet-400/20 bg-gradient-to-br from-[#241052] via-[#17204B] to-[#082D46] p-8 md:p-12">

                <div className="absolute -right-20 -top-32 h-96 w-96 rounded-full bg-violet-500/20 blur-[100px]" />
                <div className="absolute bottom-0 right-1/4 h-40 w-40 rounded-full bg-cyan-400/20 blur-[80px]" />

                <div className="relative z-10 max-w-2xl">
                 

                  <h1 className="text-4xl font-bold leading-tight md:text-5xl">
                    Trust begins
                    <br />
                    <span className="bg-gradient-to-r from-violet-300 to-cyan-300 bg-clip-text text-transparent">
                      before publishing.
                    </span>
                  </h1>

                  <p className="mt-5 max-w-lg text-sm leading-7 text-slate-300">
                    Your central workspace for media authenticity,
                    rights exposure and deployment readiness.
                  </p>
                 <button
                  onClick={() => setActiveSection('upload')}
                  className="mt-8 flex items-center gap-3 text-white font-semibold transition hover:text-violet-300"
                >
                   <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-violet-400/40 bg-violet-500/15 transition hover:bg-violet-500/30">
                   <Plus size={21} />
                    </span>

                    Review your media
                </button>
                </div>

                <div className="absolute right-12 top-1/2 hidden -translate-y-1/2 lg:block">
                  <div className="relative flex h-64 w-64 items-center justify-center rounded-full border border-cyan-300/20">
                    <div className="absolute inset-5 animate-pulse rounded-full border border-violet-400/40" />
                    <div className="absolute inset-12 rounded-full border border-cyan-400/30" />

                    <div className="flex h-28 w-28 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-cyan-500 shadow-[0_0_80px_rgba(139,92,246,0.6)]">
                      <ShieldCheck size={55} />
                    </div>
                  </div>
                </div>
              </div>


              {(() => {
                const totalCount = history.length
                const goCount = history.filter(h => h.status === 'GO').length
                const flagCount = history.filter(h => h.status === 'FLAG').length
                const blockCount = history.filter(h => h.status === 'BLOCK').length
                const pct = (n) => (totalCount > 0 ? Math.round((n / totalCount) * 100) : 0)
                return (
                  <div className="mb-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                    <StatCard
                      title="Total Reviews"
                      value={String(totalCount)}
                      change="Live database count"
                      icon={FileCheck}
                      color="text-violet-400 bg-violet-500"
                    />

                    <StatCard
                      title="Approved Assets"
                      value={String(goCount)}
                      change={`${pct(goCount)}% · Cleared (GO)`}
                      icon={CheckCircle}
                      color="text-emerald-400 bg-emerald-500"
                    />

                    <StatCard
                      title="Flagged Assets"
                      value={String(flagCount)}
                      change={`${pct(flagCount)}% · Human review`}
                      icon={AlertTriangle}
                      color="text-amber-400 bg-amber-500"
                    />

                    <StatCard
                      title="Blocked Assets"
                      value={String(blockCount)}
                      change={`${pct(blockCount)}% · Blocked`}
                      icon={Ban}
                      color="text-rose-400 bg-rose-500"
                    />
                  </div>
                )
              })()}


              {/* SAMPLE CHARTS */}

              <div className="mb-8 grid gap-6 xl:grid-cols-3">

                <div className={`${card} rounded-2xl border p-6 xl:col-span-2`}>
                  <div className="mb-7 flex items-center justify-between">
                    <div>
                      <h3 className="font-bold">Review Activity</h3>
                      <p className={`mt-1 text-xs ${muted}`}>
                        Weekly media review activity
                      </p>
                    </div>
                    <Activity className="text-violet-400" />
                  </div>

                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chartData}>
                        <defs>
                          <linearGradient id="reviewGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#8B5CF6" stopOpacity={0.4} />
                            <stop offset="100%" stopColor="#8B5CF6" stopOpacity={0} />
                          </linearGradient>
                        </defs>

                        <CartesianGrid strokeDasharray="3 3" stroke={dark ? '#263044' : '#E2E8F0'} />
                        <XAxis dataKey="name" stroke={dark ? '#94A3B8' : '#64748B'} />
                        <YAxis stroke={dark ? '#94A3B8' : '#64748B'} />

                        <Tooltip contentStyle={{
                          backgroundColor: dark ? '#111827' : '#FFFFFF',
                          border: '1px solid #8B5CF6',
                          borderRadius: '12px',
                          color: dark ? '#FFFFFF' : '#111827'
                        }} />

                        <Area
                          type="monotone"
                          dataKey="reviews"
                          stroke="#A78BFA"
                          strokeWidth={3}
                          fill="url(#reviewGradient)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>


                <div className={`${card} rounded-2xl border p-6`}>
                  <h3 className="font-bold">Decision Distribution</h3>
                  <p className={`mt-1 text-xs ${muted}`}>
                    Illustrative data
                  </p>

                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={pieData}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={65}
                          outerRadius={95}
                          paddingAngle={5}
                        >
                          <Cell fill="#10B981" />
                          <Cell fill="#F59E0B" />
                          <Cell fill="#F43F5E" />
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
              {/* ILLUSTRATIVE RADAR CHART */}

              <div className={`${card} rounded-2xl border p-6`}>
                <h3 className="font-bold">Intelligence Performance Overview</h3>
                <p className={`mt-1 text-xs ${muted}`}>
                  Illustrative capability profile · Not measured performance
                </p>

                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart data={radarData}>
                      <PolarGrid stroke={dark ? '#334155' : '#CBD5E1'} />
                      <PolarAngleAxis dataKey="subject" stroke={dark ? '#CBD5E1' : '#475569'} />
                      <Radar
                        dataKey="score"
                        stroke="#A78BFA"
                        fill="#8B5CF6"
                        fillOpacity={0.35}
                      />
                      <Tooltip />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </>
          )}


          {/* UPLOAD */}

          {activeSection === 'upload' && (
            <>
              <SectionTitle
                title="Media Review Studio"
              />

              <div className={`${card} rounded-3xl border p-7 md:p-10`}>

                <div className="mb-7 flex items-center justify-between">
                  <div>
                    <h3 className="text-xl font-bold">Upload your Media</h3>
                    <p className={`mt-2 text-sm ${muted}`}>
                         Supported formats: Images (JPG, JPEG, PNG, WEBP), Videos (MP4, WEBM, MOV), Audio (MP3, WAV, OGG, M4A). Maximum file size: 50 MB.
                    </p>
                  </div>
                  <CloudUpload size={32} className="text-violet-400" />
                </div>

                <label className="group flex cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed border-violet-500/40 bg-violet-500/5 px-5 py-16 text-center transition hover:border-violet-400 hover:bg-violet-500/10">

                  <div className="mb-6 rounded-2xl bg-gradient-to-br from-violet-600 to-blue-600 p-5 shadow-xl shadow-violet-500/20 transition group-hover:scale-110">
                    <Upload size={35} />
                  </div>

                  <h4 className="text-xl font-bold">
                    Select an image, video, or audio file to review
                  </h4>

                  <p className={`mt-3 text-sm ${muted}`}>
                    Or browse files from your computer
                  </p>

                  <span className="mt-7 rounded-xl bg-violet-600 px-7 py-3 font-semibold text-white">
                    Browse Files
                  </span>

                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime,audio/mpeg,audio/wav,audio/x-wav,audio/ogg,audio/mp4,audio/x-m4a"
                    onChange={handleFile}
                    className="hidden"
                  />
                </label>


                {fileError && (
                  <p className="mt-4 text-sm text-rose-400">
                    {fileError}
                  </p>
                )}


                {file && (
                  <div className={`mt-7 rounded-2xl border p-5 ${card}`}>
                    <div className="flex flex-wrap items-center justify-between gap-4">

                      <div className="flex items-center gap-4">
                        <div className="rounded-xl bg-violet-500/10 p-4 text-violet-400">
                          <Image />
                        </div>

                        <div>
                          <p className="break-all font-bold">{file.name}</p>
                          <p className={`mt-1 text-xs ${muted}`}>
                            {(file.size / 1048576).toFixed(2)} MB
                          </p>
                        </div>
                      </div>

                      <button
                        onClick={removeFile}
                        disabled={loading}
                        className="text-sm text-rose-400 disabled:opacity-40"
                      >
                        Remove
                      </button>
                    </div>

                    {preview && (
                      file?.type?.startsWith('video/') ? (
                        <video
                          src={preview}
                          controls
                          className="mt-6 max-h-80 w-full rounded-xl bg-black object-contain"
                        />
                      ) : file?.type?.startsWith('audio/') ? (
                        <audio
                          src={preview}
                          controls
                          className="mt-6 w-full"
                        />
                      ) : (
                        <img
                          src={preview}
                          alt="Selected image preview"
                          className="mt-6 max-h-80 w-full rounded-xl object-contain"
                        />
                      )
                    )}
                  </div>
                )}


                <div className="mt-7 flex flex-wrap items-center justify-between gap-4">
                  <p className={`text-xs ${muted}`}>
                    The backend checks the uploaded file and returns a GO, FLAG or BLOCK decision.
                  </p>

                  <button
                    onClick={analyzeFile}
                    disabled={!file || loading}
                    className="rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-7 py-4 font-bold text-white shadow-lg shadow-violet-500/20 disabled:opacity-40"
                  >
                    {loading ? 'Verifying Media...' : 'Start Review →'}
                  </button>
                </div>


                {loading && (
                  <div className="mt-8 rounded-2xl border border-violet-500/30 bg-violet-500/5 p-6">
                    <div className="mb-4 flex items-center gap-3">
                      <ScanSearch className="animate-pulse text-violet-400" />
                      <p className="font-semibold">
                        Uploading and verifying media...
                      </p>
                    </div>

                    <div className="h-2 overflow-hidden rounded-full bg-slate-700">
                      <div className="h-full w-2/3 animate-pulse rounded-full bg-gradient-to-r from-violet-500 to-cyan-400" />
                    </div>
                  </div>
                )}
              </div>
            </>
          )}


          {/* EVIDENCE CENTRE */}

          {activeSection === 'evidence' && (
            <>
              <SectionTitle
                title="Evidence Centre"
                subtitle="Review the verification result and evidence returned by the backend."
              />

              {!analyzed ? (
                <div className={`${card} rounded-2xl border p-12 text-center`}>
                  <ScanSearch className="mx-auto text-violet-400" size={45} />

                  <h3 className="mt-5 text-xl font-bold">
                    No analysis available
                  </h3>

                  <p className={`mt-2 text-sm ${muted}`}>
                    Upload an image and start a review to see its results.
                  </p>

                  <button
                    onClick={() => setActiveSection('upload')}
                    className="mt-6 rounded-xl bg-violet-600 px-6 py-3 font-semibold text-white"
                  >
                    Upload Image
                  </button>
                </div>
              ) : (
                <div className="space-y-6">

                  {/* ASSET SUMMARY */}

                  <div className={`${card} rounded-2xl border p-7`}>
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <p className={`text-sm ${muted}`}>
                          Reviewed Asset
                        </p>

                        <h3 className="mt-2 break-all text-xl font-bold">
                          {file?.name}
                        </h3>
                      </div>

                      <span className={`rounded-full px-4 py-2 text-sm font-semibold ${
                        reviewResult?.decision === 'GO'
                          ? 'bg-emerald-500/10 text-emerald-400'
                          : reviewResult?.decision === 'BLOCK'
                            ? 'bg-rose-500/10 text-rose-400'
                            : 'bg-amber-500/10 text-amber-400'
                      }`}>
                        {reviewResult?.decision}
                      </span>
                    </div>

                    <div className="mt-8 space-y-5">
                      <div>
                        <p className={`text-sm ${muted}`}>
                          Backend verification decision
                        </p>

                        <h2 className={`mt-2 text-4xl font-bold ${decisionColor(reviewResult?.decision)}`}>
                          {reviewResult?.decision}
                        </h2>
                      </div>

                      <div>
                        <p className="text-sm font-semibold">
                          SHA-256 File Hash
                        </p>

                        <p className={`mt-2 break-all text-xs leading-6 ${muted}`}>
                          {reviewResult?.sha256 || 'Not available'}
                        </p>
                      </div>

                      <div className="grid gap-4 pt-2 sm:grid-cols-3">
                        <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                          <p className={`text-xs ${muted}`}>AI Provenance Risk</p>
                          <p className="mt-1 text-2xl font-bold text-violet-400">
                            {reviewResult?.aiAnalysis?.risk_score ?? 0}<span className="text-sm font-normal text-slate-400">/100</span>
                          </p>
                          <p className={`mt-1 text-xs ${muted}`}>
                            Confidence: {Math.round((reviewResult?.aiAnalysis?.confidence ?? 0) * 100)}%
                          </p>
                        </div>

                        <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                          <p className={`text-xs ${muted}`}>Rights Similarity</p>
                          <p className="mt-1 text-2xl font-bold text-cyan-400">
                            {reviewResult?.rightsAnalysis?.similarity ?? 0}%
                          </p>
                          <p className={`mt-1 text-xs ${muted}`}>
                            {reviewResult?.rightsAnalysis?.matched_asset || 'No registry conflict'}
                          </p>
                        </div>

                        <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                          <p className={`text-xs ${muted}`}>Asset ID & Labels</p>
                          <p className="mt-1 text-2xl font-bold">
                            #{reviewResult?.assetId ?? '--'}
                          </p>
                          <p className="mt-1 text-xs text-amber-400">
                            {(reviewResult?.aiAnalysis?.details?.required_labels || []).join(', ') || 'No disclosure label required'}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>


                  {/* VERIFICATION EVIDENCE */}

                  <div className={`${card} rounded-2xl border p-7`}>
                    <h3 className="text-xl font-bold">
                      Verification Evidence
                    </h3>

                    <p className={`mt-2 text-sm ${muted}`}>
                      Evidence messages returned by the backend verification workflow.
                    </p>

                    {reviewResult?.evidence?.length > 0 ? (
                      <ul className="mt-5 space-y-4">
                        {reviewResult.evidence.map((item, index) => (
                          <li
                            key={index}
                            className="flex items-start gap-3"
                          >
                            <CheckCircle
                              size={18}
                              className="mt-0.5 shrink-0 text-violet-400"
                            />

                            <span className={`text-sm leading-6 ${muted}`}>
                              {item}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className={`mt-5 text-sm ${muted}`}>
                        No evidence messages were returned by the backend.
                      </p>
                    )}
                  </div>


                  {/* PUBLISHING DECISION */}

                  <div className={`${card} rounded-2xl border p-7`}>
                    <h3 className="text-xl font-bold">
                      Publishing Decision
                    </h3>

                    <p className={`mt-2 text-sm ${muted}`}>
                      Decision returned by the backend verification workflow.
                    </p>

                    <p className={`mt-5 text-3xl font-bold ${decisionColor(reviewResult?.decision)}`}>
                      {reviewResult?.decision}
                    </p>

                    <p className={`mt-4 text-sm leading-7 ${muted}`}>
                      {reviewResult?.decision === 'GO'
                        ? 'Cleared for publication. A cryptographic HMAC-SHA256 Release Certificate has been issued.'
                        : reviewResult?.decision === 'FLAG'
                          ? 'Escalated for Human-in-the-Loop review before release authorization.'
                          : 'Blocked from publication due to high synthetic risk or rights/policy violation.'}
                    </p>

                    {reviewResult?.decision === 'FLAG' && (
                      <div className="mt-6 rounded-2xl border border-amber-400/30 bg-amber-500/5 p-5">
                        <p className="text-sm font-bold text-amber-300">
                          Human Escalation Review Required
                        </p>
                        <p className={`mt-1 text-xs ${muted}`}>
                          Inspect provenance and rights evidence above, then record an authorized release decision.
                        </p>

                        <input
                          type="text"
                          value={reviewNote}
                          onChange={e => setReviewNote(e.target.value)}
                          placeholder="Optional reviewer note (e.g., Verified licensed stock asset)..."
                          className="mt-4 w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm outline-none focus:border-violet-500"
                        />

                        <div className="mt-4 flex flex-wrap gap-3">
                          <button
                            onClick={() => submitHumanReview('GO')}
                            disabled={reviewSubmitting}
                            className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-40"
                          >
                            Approve & Issue Certificate (GO)
                          </button>

                          <button
                            onClick={() => submitHumanReview('BLOCK')}
                            disabled={reviewSubmitting}
                            className="rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-500 disabled:opacity-40"
                          >
                            Reject & Block Release (BLOCK)
                          </button>
                        </div>
                      </div>
                    )}

                    {reviewResult?.decision === 'GO' && (
                      <button
                        onClick={() => setActiveSection('certificates')}
                        className="mt-5 inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-500"
                      >
                        <FileCheck size={17} />
                        View Signed Release Certificate
                      </button>
                    )}
                  </div>

                </div>
              )}
            </>
          )}


          {/* HISTORY */}

          {activeSection === 'history' && (
            <>
              <SectionTitle
                title="Analysis History"
                subtitle="Your recent media review activity during this session."
              />

              <div className={`${card} overflow-hidden rounded-2xl border`}>
                {history.length === 0 ? (
                  <div className="p-12 text-center">
                    <History className="mx-auto text-violet-400" size={40} />

                    <h3 className="mt-5 font-bold">
                      No reviews yet
                    </h3>

                    <p className={`mt-2 text-sm ${muted}`}>
                      Your reviewed media will appear here.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className={dark ? 'bg-white/5' : 'bg-slate-50'}>
                        <tr>
                          <th className="p-5">Asset</th>
                          <th className="p-5">Date</th>
                          <th className="p-5">Asset ID</th>
                          <th className="p-5">Decision</th>
                        </tr>
                      </thead>

                      <tbody>
                        {history
                          .filter(item =>
                            item.name.toLowerCase().includes(search.toLowerCase())
                          )
                          .map(item => (
                            <tr key={item.id} className="border-t border-white/10">
                              <td className="p-5 font-semibold">
                                {item.name}
                              </td>

                              <td className={`p-5 ${muted}`}>
                                {item.date}
                              </td>

                              <td className={`p-5 ${muted}`}>
                                {item.id}
                              </td>

                              <td className={`p-5 font-semibold ${decisionColor(item.status)}`}>
                                {item.status}
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}


          {/* PROVENANCE */}

          {activeSection === 'provenance' && (() => {
            const ai = reviewResult?.aiAnalysis
            const c2pa = ai?.details?.c2pa
            const meta = ai?.details?.metadata
            const det = ai?.details?.ai_detector
            const ela = ai?.details?.ela
            const cards = [
              {
                title: 'C2PA Credentials',
                desc: !ai ? 'Inspect content credentials and provenance claims.'
                  : !c2pa?.checked ? 'C2PA CLI unavailable on host; fallback forensics applied.'
                  : !c2pa?.present ? 'No embedded C2PA manifest found in file.'
                  : c2pa?.valid ? `Valid C2PA signature issued by ${c2pa.issuer || 'verified signer'}.`
                  : 'C2PA signature validation failed (tampered after signing).',
                badge: !ai ? 'Awaiting asset review' : c2pa?.valid ? 'Verified Valid' : c2pa?.present ? 'Invalid Signature' : 'No Manifest Found',
                ok: c2pa?.valid,
                Icon: Fingerprint
              },
              {
                title: 'Metadata Inspection',
                desc: !ai ? 'Review available EXIF and embedded metadata.'
                  : meta?.ai_software_hint ? `AI generator tag detected: ${meta.ai_software_hint}.`
                  : meta?.has_exif ? `EXIF metadata intact${meta.software ? ' (' + meta.software + ')' : ''}.`
                  : 'EXIF metadata missing or stripped prior to upload.',
                badge: !ai ? 'Awaiting asset review' : meta?.ai_software_hint ? 'AI Tag Found' : meta?.has_exif ? 'EXIF Intact' : 'Metadata Stripped',
                ok: meta?.has_exif && !meta?.ai_software_hint,
                Icon: FileText
              },
              {
                title: 'Synthetic Indicators',
                desc: !ai ? 'Assess forensic signals associated with synthetic media.'
                  : det?.available ? `Model (${det.model}) estimated ${Math.round((det.p_ai || 0) * 100)}% synthetic probability.`
                  : 'Neural detector offline; heuristic checks applied.',
                badge: !ai ? 'Awaiting asset review' : `${Math.round((det?.p_ai || 0) * 100)}% AI Probability`,
                ok: (det?.p_ai || 0) < 0.6,
                Icon: ScanSearch
              },
              {
                title: 'Provenance Integrity & ELA',
                desc: !ai ? 'Identify missing or inconsistent provenance information.'
                  : ela && !ela.error ? `Error Level Analysis completed (risk score ${ai.risk_score}/100, confidence ${Math.round((ai.confidence || 0) * 100)}%).`
                  : `Aggregated provenance risk score: ${ai.risk_score}/100.`,
                badge: !ai ? 'Awaiting asset review' : `Status: ${String(ai.status).toUpperCase()}`,
                ok: ai?.status === 'pass',
                Icon: Shield
              }
            ]
            return (
              <>
                <SectionTitle
                  title="Provenance Intelligence"
                  subtitle={analyzed ? `Live forensic breakdown for ${file?.name}` : 'Upload and review media to inspect live C2PA, EXIF, and AI forensic signals.'}
                />

                <div className="grid gap-5 md:grid-cols-2">
                  {cards.map(({ title, desc, badge, ok, Icon }) => (
                    <div key={title} className={`${card} rounded-2xl border p-7`}>
                      <Icon size={30} className="text-violet-400" />
                      <h3 className="mt-5 text-lg font-bold">{title}</h3>
                      <p className={`mt-3 text-sm leading-7 ${muted}`}>{desc}</p>
                      <span className={`mt-5 inline-block rounded-full px-3 py-1.5 text-xs font-semibold ${
                        !ai ? 'bg-slate-500/10 text-slate-400'
                          : ok ? 'bg-emerald-500/10 text-emerald-400'
                          : 'bg-amber-500/10 text-amber-400'
                      }`}>
                        {badge}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )
          })()}


          {/* RIGHTS INTELLIGENCE */}

          {activeSection === 'rights' && (() => {
            const rights = reviewResult?.rightsAnalysis
            const best = rights?.evidence?.best_match
            const cards = [
              {
                title: 'Copyright Matching',
                desc: !rights ? 'Compare media against registered protected works.'
                  : best ? `Matched "${best.matched_asset}" (${best.owner}) at ${best.similarity}% perceptual similarity.`
                  : `Checked ${rights.evidence?.registry_checked ?? registryItems.length} registered works; no perceptual conflict above ${rights.evidence?.similarity_threshold ?? 85}%.`,
                badge: !rights ? 'Awaiting asset review' : best ? `${best.similarity}% Match Found` : 'No Registry Conflict',
                ok: !best,
                Icon: Copyright
              },
              {
                title: 'Trademark Detection',
                desc: !rights ? 'Identify potential brand and logo references.'
                  : best?.category === 'trademark' || best?.category === 'brand'
                    ? `Protected brand reference "${best.matched_asset}" detected.`
                    : 'No restricted brand marks matched in current registry.',
                badge: !rights ? 'Awaiting asset review' : `Policy: ${rights.status}`,
                ok: rights?.status === 'PASS',
                Icon: ShieldCheck
              },
              {
                title: 'Face Consent',
                desc: !rights ? 'Check against authorized face-consent records.'
                  : best?.category === 'likeness' || best?.category === 'face'
                    ? `Likeness match requires consent verification (${best.matched_asset}).`
                    : 'No unauthorized likeness match triggered in active registry.',
                badge: !rights ? 'Awaiting asset review' : 'Consent Registry Checked',
                ok: true,
                Icon: CircleUserRound
              },
              {
                title: 'Voice & Audio Consent',
                desc: 'Audio & voice-print consent screening ready for audio streams and video tracks.',
                badge: registryItems.length > 0 ? `${registryItems.length} Registry Entries Active` : 'Registry Connected',
                ok: true,
                Icon: Activity
              }
            ]
            return (
              <>
                <SectionTitle
                  title="Rights Intelligence"
                  subtitle={analyzed ? `Live registry and rights exposure results for ${file?.name}` : 'Evaluate potential rights conflicts and consent exposure.'}
                />

                <div className="grid gap-5 md:grid-cols-2">
                  {cards.map(({ title, desc, badge, ok, Icon }) => (
                    <div key={title} className={`${card} rounded-2xl border p-7`}>
                      <Icon size={30} className="text-cyan-400" />
                      <h3 className="mt-5 text-lg font-bold">{title}</h3>
                      <p className={`mt-3 text-sm leading-7 ${muted}`}>{desc}</p>
                      <span className={`mt-5 inline-block rounded-full px-3 py-1.5 text-xs font-semibold ${
                        !rights ? 'bg-slate-500/10 text-slate-400'
                          : ok ? 'bg-emerald-500/10 text-emerald-400'
                          : 'bg-amber-500/10 text-amber-400'
                      }`}>
                        {badge}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )
          })()}


          {/* DEPLOYMENT */}

          {activeSection === 'deployment' && (() => {
            const labels = reviewResult?.aiAnalysis?.details?.required_labels || []
            const policyName = reviewResult?.rightsAnalysis?.evidence?.policy_name || 'Default Brand & Compliance Policy'
            const cards = [
              {
                title: 'Brand Guidelines',
                desc: !analyzed ? 'Check alignment with company brand standards.'
                  : `Evaluated against "${policyName}" (${reviewResult?.rightsAnalysis?.status || 'Checked'}).`,
                badge: !analyzed ? 'Awaiting asset review' : reviewResult?.rightsAnalysis?.status === 'PASS' ? 'Compliant' : 'Review Required',
                ok: reviewResult?.rightsAnalysis?.status === 'PASS',
                Icon: Shield
              },
              {
                title: 'Regional Policies (IT Rules 2026)',
                desc: 'Aligned with India IT (Intermediary Guidelines & Digital Media Ethics Code) Rules 2026 and NIST AI RMF.',
                badge: 'Policy Pack Active',
                ok: true,
                Icon: Globe
              },
              {
                title: 'Disclosure Requirements',
                desc: !analyzed ? 'Review applicable synthetic-media disclosure needs.'
                  : labels.length > 0
                    ? `Mandatory synthetic disclosure label required before publishing: ${labels.join(', ')}.`
                    : 'No synthetic-media disclosure label triggered for this asset.',
                badge: !analyzed ? 'Awaiting asset review' : labels.length > 0 ? `Label: ${labels.join(', ')}` : 'No Label Needed',
                ok: labels.length === 0,
                Icon: FileCheck
              },
              {
                title: 'Publishing Gate Decision',
                desc: !analyzed ? 'Evaluate deployment-specific restrictions.'
                  : `Final pre-publication release gate verdict: ${reviewResult?.decision}.`,
                badge: !analyzed ? 'Gate Standby' : `Decision: ${reviewResult?.decision}`,
                ok: reviewResult?.decision === 'GO',
                Icon: Lock
              }
            ]
            return (
              <>
                <SectionTitle
                  title="Deployment Readiness"
                  subtitle={analyzed ? `Pre-publication policy & disclosure check for ${file?.name}` : 'Evaluate brand policies and regional publishing requirements.'}
                />

                <div className="grid gap-5 md:grid-cols-2">
                  {cards.map(({ title, desc, badge, ok, Icon }) => (
                    <div key={title} className={`${card} rounded-2xl border p-7`}>
                      <Icon size={30} className="text-emerald-400" />
                      <h3 className="mt-5 text-lg font-bold">{title}</h3>
                      <p className={`mt-3 text-sm leading-7 ${muted}`}>{desc}</p>
                      <span className={`mt-5 inline-block rounded-full px-3 py-1.5 text-xs font-semibold ${
                        !analyzed ? 'bg-slate-500/10 text-slate-400'
                          : ok ? 'bg-emerald-500/10 text-emerald-400'
                          : 'bg-amber-500/10 text-amber-400'
                      }`}>
                        {badge}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )
          })()}


          {/* CERTIFICATES */}

          {activeSection === 'certificates' && (
            <>
              <SectionTitle
                title="Release Certificates"
                subtitle="Cryptographically hash-bound release authorization for approved (GO) media."
              />

              <div className={`${card} rounded-3xl border p-8`}>
                {analyzed && decision !== 'GO' ? (
                  <div className="mx-auto max-w-xl rounded-2xl border border-amber-400/30 bg-amber-500/5 p-8 text-center">
                    <AlertTriangle className="mx-auto text-amber-400" size={48} />
                    <h3 className="mt-4 text-2xl font-bold">
                      Release Certificate Not Issued ({decision})
                    </h3>
                    <p className={`mt-3 text-sm leading-7 ${muted}`}>
                      {decision === 'FLAG'
                        ? 'This asset is currently flagged for human review. Approve it in the Evidence Centre to generate a signed Release Certificate.'
                        : 'Blocked assets cannot receive a Release Certificate.'}
                    </p>
                    <button
                      onClick={() => setActiveSection('evidence')}
                      className="mt-6 rounded-xl bg-violet-600 px-6 py-3 text-sm font-semibold text-white"
                    >
                      Open Evidence Centre
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="mx-auto max-w-2xl rounded-2xl border-2 border-violet-500/30 bg-gradient-to-br from-violet-500/5 to-cyan-500/5 p-8">

                      <div className="text-center">
                        <ShieldCheck className="mx-auto text-violet-400" size={55} />

                        <p className="mt-5 text-xs font-bold tracking-[0.3em] text-violet-400">
                          VERITRUST AI
                        </p>

                        <h2 className="mt-3 text-3xl font-bold">
                          Signed Release Certificate
                        </h2>

                        <p className={`mt-3 text-sm ${muted}`}>
                          Pre-publication authenticity, rights & compliance clearance
                        </p>
                      </div>

                      <div className="my-8 border-t border-dashed border-slate-500/40" />

                      <div className="space-y-5 text-sm">
                        <div className="flex justify-between gap-4">
                          <span className={muted}>Asset</span>
                          <span className="break-all text-right font-semibold">
                            {analyzed ? file?.name : 'Awaiting approved asset'}
                          </span>
                        </div>

                        <div className="flex justify-between gap-4">
                          <span className={muted}>Asset ID</span>
                          <span className="font-semibold">
                            {analyzed ? `#${reviewResult?.assetId}` : '--'}
                          </span>
                        </div>

                        <div className="flex justify-between gap-4">
                          <span className={muted}>Decision</span>
                          <span className={`font-semibold ${decisionColor(decision)}`}>
                            {decision || 'Pending'}
                          </span>
                        </div>

                        <div className="flex justify-between gap-4">
                          <span className={muted}>AI Risk / Confidence</span>
                          <span className="font-semibold">
                            {analyzed
                              ? `${reviewResult?.aiAnalysis?.risk_score ?? 0}/100 (${Math.round((reviewResult?.aiAnalysis?.confidence ?? 0) * 100)}%)`
                              : '--'}
                          </span>
                        </div>

                        <div className="flex justify-between gap-4">
                          <span className={muted}>Required Disclosure Labels</span>
                          <span className="font-semibold text-amber-400">
                            {analyzed
                              ? ((reviewResult?.aiAnalysis?.details?.required_labels || []).join(', ') || 'None required')
                              : '--'}
                          </span>
                        </div>

                        <div>
                          <p className={muted}>Asset SHA-256 Hash</p>
                          <p className="mt-2 break-all font-mono text-xs leading-6">
                            {analyzed ? reviewResult?.sha256 || 'Not available' : '--'}
                          </p>
                        </div>

                        <div>
                          <p className={muted}>HMAC-SHA256 Release Signature</p>
                          <p className="mt-2 break-all font-mono text-xs leading-6 text-emerald-400">
                            {analyzed && decision === 'GO'
                              ? reviewResult?.certificateSignature || 'Signed'
                              : '--'}
                          </p>
                        </div>

                        <div className="flex justify-between">
                          <span className={muted}>Certificate Status</span>
                          <span className={analyzed && decision === 'GO' ? 'font-semibold text-emerald-400' : 'text-amber-400'}>
                            {analyzed && decision === 'GO' ? 'ISSUED & CRYPTOGRAPHICALLY BOUND' : 'Awaiting GO clearance'}
                          </span>
                        </div>
                      </div>

                      <div className="my-8 border-t border-dashed border-slate-500/40" />

                      <p className={`text-center text-xs leading-6 ${muted}`}>
                        Hash-bound release record generated by VeriTrust AI Decision Engine.
                        Any modification to the media file invalidates the SHA-256 digest and HMAC signature.
                      </p>
                    </div>

                    <button
                      onClick={() => window.print()}
                      disabled={!analyzed || decision !== 'GO'}
                      className="mt-8 flex items-center gap-3 rounded-xl bg-violet-600 px-6 py-4 font-semibold text-white disabled:opacity-40"
                    >
                      <Download size={19} />
                      Print / Save Signed Certificate (PDF)
                    </button>
                  </>
                )}
              </div>
            </>
          )}


          {/* REGISTRY */}

          {activeSection === 'registry' && (
            <>
              <SectionTitle
                title="Rights Registry"
                subtitle="Protected assets, trademarks, and consent references loaded from the Rights Service."
              />

              <div className="grid gap-5 md:grid-cols-3">
                {[
                  ['Copyright Records', Copyright, 'Protected creative works'],
                  ['Trademark Records', ShieldCheck, 'Brand identity references'],
                  ['Consent Records', CircleUserRound, 'Authorized face and voice references']
                ].map(([title, Icon, desc]) => (
                  <div key={title} className={`${card} rounded-2xl border p-7`}>
                    <Icon size={32} className="text-violet-400" />
                    <h3 className="mt-5 font-bold">{title}</h3>
                    <p className={`mt-2 text-sm ${muted}`}>{desc}</p>
                    <p className="mt-6 text-xs font-semibold text-emerald-400">
                      Connected · {registryItems.length} reference asset(s) loaded
                    </p>
                  </div>
                ))}
              </div>

              {registryItems.length > 0 && (
                <div className={`${card} mt-6 overflow-hidden rounded-2xl border`}>
                  <div className="border-b border-white/10 p-5">
                    <h3 className="font-bold">Registered Reference Assets</h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className={dark ? 'bg-white/5' : 'bg-slate-50'}>
                        <tr>
                          <th className="p-4">ID</th>
                          <th className="p-4">Asset Name</th>
                          <th className="p-4">Category</th>
                          <th className="p-4">Rights Owner</th>
                        </tr>
                      </thead>
                      <tbody>
                        {registryItems.map(item => (
                          <tr key={item.id} className="border-t border-white/10">
                            <td className={`p-4 ${muted}`}>{item.id}</td>
                            <td className="p-4 font-semibold">{item.name}</td>
                            <td className="p-4 capitalize text-cyan-400">{item.category}</td>
                            <td className={`p-4 ${muted}`}>{item.owner}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}


          {/* SETTINGS */}

          {activeSection === 'settings' && (
            <>
              <SectionTitle
                title="Workspace Settings"
                subtitle="Configure appearance, review sensitivity, alert preferences, and live service health."
              />

              <div className="mb-7 grid gap-5 xl:grid-cols-2">
                {/* APPEARANCE */}
                <SettingsCard icon={Palette} title="Appearance">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold">Workspace theme</p>
                      <p className={`mt-1 text-xs ${muted}`}>
                        Currently using {dark ? 'Dark mode' : 'Light mode'}.
                      </p>
                    </div>
                    <button
                      onClick={() => setDark(!dark)}
                      className="flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-sm font-semibold text-white"
                    >
                      {dark ? <Sun size={18} /> : <Moon size={18} />}
                      {dark ? 'Light mode' : 'Dark mode'}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <button
                      onClick={() => setDark(true)}
                      className={`rounded-xl border p-4 text-left ${
                        dark ? 'border-violet-500 bg-violet-500/10' : 'border-white/10'
                      }`}
                    >
                      <div className="mb-3 flex h-12 items-center gap-1 rounded-lg bg-[#080B16] p-2">
                        <span className="h-full w-3 rounded bg-violet-500" />
                        <span className="h-2 w-8 rounded bg-slate-500" />
                      </div>
                      <p className="text-sm font-semibold">Dark</p>
                    </button>

                    <button
                      onClick={() => setDark(false)}
                      className={`rounded-xl border p-4 text-left ${
                        !dark ? 'border-violet-500 bg-violet-500/10' : 'border-slate-200'
                      }`}
                    >
                      <div className="mb-3 flex h-12 items-center gap-1 rounded-lg bg-slate-100 p-2">
                        <span className="h-full w-3 rounded bg-violet-500" />
                        <span className="h-2 w-8 rounded bg-slate-400" />
                      </div>
                      <p className="text-sm font-semibold">Light</p>
                    </button>
                  </div>
                </SettingsCard>

                {/* ACCOUNT */}
                <SettingsCard icon={UserRound} title="Account">
                  <div className="flex items-center gap-4 rounded-xl bg-violet-500/5 p-4">
                    <div className="rounded-full bg-violet-600/20 p-4 text-violet-400">
                      <CircleUserRound size={28} />
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold">{accountName || 'Workspace Admin'}</p>
                      <p className={`mt-1 break-all text-sm ${muted}`}>{email}</p>
                      <span className="mt-2 inline-block rounded-full bg-amber-500/10 px-3 py-1 text-xs text-amber-400">
                        Demo account
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold">Sign out</p>
                      <p className={`mt-1 text-xs ${muted}`}>
                        Leave your current workspace session.
                      </p>
                    </div>
                    <button
                      onClick={handleLogout}
                      className="flex items-center gap-2 rounded-xl border border-rose-500/30 px-4 py-3 text-sm font-semibold text-rose-400"
                    >
                      <LogOut size={17} />
                      Log out
                    </button>
                  </div>

                  <p className={`text-xs leading-5 ${muted}`}>
                    Authentication is currently demonstration-only. Password changes and account management are not yet available.
                  </p>
                </SettingsCard>

                {/* VERIFICATION PREFERENCES */}
                <SettingsCard
                  icon={SlidersHorizontal}
                  title="Verification Preferences"
                  description="Set your preferred review sensitivity and provenance alert behavior."
                >
                  <div>
                    <label className="mb-2 block text-sm font-semibold" htmlFor="aiSensitivity">
                      AI-risk sensitivity
                    </label>
                    <select
                      id="aiSensitivity"
                      value={aiSensitivity}
                      onChange={event => setAiSensitivity(event.target.value)}
                      className={`w-full rounded-xl border px-4 py-3 text-sm outline-none focus:border-violet-500 ${
                        dark
                          ? 'border-white/10 bg-[#080B16] text-white'
                          : 'border-slate-200 bg-white text-slate-900'
                      }`}
                    >
                      <option value="low">Low – Fewer items sent for review</option>
                      <option value="medium">Medium – Balanced review</option>
                      <option value="high">High – More cautious review</option>
                    </select>
                  </div>

                  <div className="border-t border-white/10 pt-5">
                    <PreferenceToggle
                      title="Missing provenance alerts"
                      description="Show your preference for alerts when provenance information is missing."
                      checked={missingProvenanceAlert}
                      onChange={setMissingProvenanceAlert}
                    />
                  </div>
                </SettingsCard>

                {/* RIGHTS AND COMPLIANCE */}
                <SettingsCard
                  icon={ShieldCheck}
                  title="Rights & Compliance"
                  description="Choose which rights-related events you want to monitor."
                >
                  <PreferenceToggle
                    title="Potential rights-match alerts"
                    description="Enable your preference for alerts when an asset matches a registry entry."
                    checked={rightsMatchAlert}
                    onChange={setRightsMatchAlert}
                  />
                  <div className="border-t border-white/10 pt-5">
                    <PreferenceToggle
                      title="Review-required alerts"
                      description="Enable your preference for alerts when an assessment requires human review."
                      checked={reviewRequiredAlert}
                      onChange={setReviewRequiredAlert}
                    />
                  </div>
                </SettingsCard>

                {/* NOTIFICATIONS */}
                <SettingsCard
                  icon={BellRing}
                  title="Notifications"
                  description="Manage your preferred verification notifications."
                >
                  <PreferenceToggle
                    title="Verification completed"
                    description="Receive an alert preference when a verification finishes."
                    checked={verificationCompleteAlert}
                    onChange={setVerificationCompleteAlert}
                  />
                </SettingsCard>

                {/* SYSTEM STATUS */}
                <SettingsCard
                  icon={Server}
                  title="System Status"
                  description="Check whether the backend and analysis services are reachable."
                >
                  <ServiceRow
                    icon={Server}
                    name="Backend API"
                    description="Node.js · Port 5000"
                    status={serviceStatus.backend}
                  />

                  <div className="border-t border-white/10 pt-5">
                    <ServiceRow
                      icon={Brain}
                      name="AI Provenance Service"
                      description="FastAPI · Port 8001"
                      status={serviceStatus.ai}
                    />
                  </div>

                  <div className="border-t border-white/10 pt-5">
                    <ServiceRow
                      icon={ShieldCheck}
                      name="Rights Compliance Service"
                      description="FastAPI · Port 8002"
                      status={serviceStatus.rights}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5">
                    <p className={`text-xs ${muted}`}>
                      {lastHealthCheck
                        ? `Last checked: ${lastHealthCheck}`
                        : 'Health check not completed yet.'}
                    </p>
                    <button
                      onClick={checkServiceHealth}
                      disabled={checkingServices}
                      className="flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
                    >
                      <RefreshCw
                        size={16}
                        className={checkingServices ? 'animate-spin' : ''}
                      />
                      {checkingServices ? 'Checking...' : 'Refresh status'}
                    </button>
                  </div>
                </SettingsCard>
              </div>
            </>
          )}

          <footer className={`mt-12 border-t pt-7 text-center text-xs ${dark ? 'border-white/10 text-slate-500' : 'border-slate-200 text-slate-400'}`}>
            VeriTrust AI © 2026 · Responsible Media Intelligence
            <br />

            <span className="mt-2 inline-block">
              Prototype environment · Sample analytics are illustrative
            </span>
          </footer>

        </div>
      </main>
    </div>
  )
}

export default App

