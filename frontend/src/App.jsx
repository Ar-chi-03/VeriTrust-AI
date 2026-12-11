
import { useState, useEffect } from 'react'

import {
  ShieldCheck, LayoutDashboard, Upload, History,
  Settings, FileCheck, AlertTriangle, Ban,
  CheckCircle, Search, Bell, Sun, Moon,
  Menu, X, Image, Shield, Fingerprint,
  Copyright, Globe, Lock, ArrowUpRight,
  Activity, Eye, FileText, Download,
  ChevronRight, Sparkles, LogOut, Database,
  CircleUserRound, CloudUpload, ScanSearch,
  Server, Brain, RefreshCw, UserRound,
  SlidersHorizontal, BellRing, Palette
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

  const [search, setSearch] = useState('')
  const [registryItems, setRegistryItems] = useState([])

  const [reviewNote, setReviewNote] = useState('')
  const [reviewSubmitting, setReviewSubmitting] = useState(false)

  const [aiSensitivity, setAiSensitivity] = useState(
    () => localStorage.getItem('vt_aiSensitivity') || 'medium'
  )

  const [missingProvenanceAlert, setMissingProvenanceAlert] = useState(
    () => localStorage.getItem('vt_missingProvenanceAlert') !== 'false'
  )

  const [rightsMatchAlert, setRightsMatchAlert] = useState(
    () => localStorage.getItem('vt_rightsMatchAlert') !== 'false'
  )

  const [reviewRequiredAlert, setReviewRequiredAlert] = useState(
    () => localStorage.getItem('vt_reviewRequiredAlert') !== 'false'
  )

  const [verificationCompleteAlert, setVerificationCompleteAlert] = useState(
    () => localStorage.getItem('vt_verificationCompleteAlert') !== 'false'
  )

  const [serviceStatus, setServiceStatus] = useState({
    backend: 'checking',
    ai: 'checking',
    rights: 'checking'
  })

  const [checkingServices, setCheckingServices] = useState(false)
  const [lastHealthCheck, setLastHealthCheck] = useState(null)

  // Load registry and previous assets from backend
  const loadWorkspaceData = async () => {
    try {
      const response = await fetch('http://localhost:8002/registry')
      if (response.ok) {
        const data = await response.json()
        if (data?.assets) setRegistryItems(data.assets)
      }
    } catch (error) {
      console.error('Registry loading error:', error)
    }

    try {
      const response = await fetch('http://localhost:5000/api/assets')
      if (response.ok) {
        const data = await response.json()

        if (Array.isArray(data?.assets)) {
          setHistory(
            data.assets.map(asset => ({
              id: asset.id,
              name: asset.filename,
              date: new Date(asset.createdAt).toLocaleString(),
              status: asset.status
            }))
          )
        }
      }
    } catch (error) {
      console.error('History loading error:', error)
    }
  }

  useEffect(() => {
    loadWorkspaceData()
  }, [])

  // Save browser preferences
  useEffect(() => {
    localStorage.setItem('vt_aiSensitivity', aiSensitivity)
  }, [aiSensitivity])

  useEffect(() => {
    localStorage.setItem(
      'vt_missingProvenanceAlert',
      String(missingProvenanceAlert)
    )
  }, [missingProvenanceAlert])

  useEffect(() => {
    localStorage.setItem('vt_rightsMatchAlert', String(rightsMatchAlert))
  }, [rightsMatchAlert])

  useEffect(() => {
    localStorage.setItem(
      'vt_reviewRequiredAlert',
      String(reviewRequiredAlert)
    )
  }, [reviewRequiredAlert])

  useEffect(() => {
    localStorage.setItem(
      'vt_verificationCompleteAlert',
      String(verificationCompleteAlert)
    )
  }, [verificationCompleteAlert])

  const checkServiceHealth = async () => {
    setCheckingServices(true)

    setServiceStatus({
      backend: 'checking',
      ai: 'checking',
      rights: 'checking'
    })

    const checkEndpoint = async url => {
      try {
        const response = await fetch(url, {
          signal: AbortSignal.timeout(5000)
        })
        return response.ok ? 'online' : 'offline'
      } catch {
        return 'offline'
      }
    }

    const [backend, ai, rights] = await Promise.all([
      checkEndpoint('http://localhost:5000/api/health'),
      checkEndpoint('http://127.0.0.1:8001/health'),
      checkEndpoint('http://127.0.0.1:8002/health')
    ])

    setServiceStatus({ backend, ai, rights })
    setLastHealthCheck(new Date().toLocaleTimeString())
    setCheckingServices(false)
  }

  useEffect(() => {
    if (activeSection === 'settings') {
      checkServiceHealth()
    }
  }, [activeSection])

  const handleLogin = event => {
    event.preventDefault()

    if (!email || !password) {
      alert('Please enter your email and password.')
      return
    }

    setLoggedIn(true)
  }

  // Select and validate image
  const handleFile = event => {
    const selected = event.target.files?.[0]
    if (!selected) return

    const validTypes = [
      'image/jpeg',
      'image/png',
      'image/webp'
    ]

    if (!validTypes.includes(selected.type)) {
      setFileError('Please select a JPEG, PNG or WEBP image.')
      event.target.value = ''
      return
    }

    if (selected.size > 50 * 1024 * 1024) {
      setFileError('File must be 50 MB or smaller.')
      event.target.value = ''
      return
    }

    if (preview) URL.revokeObjectURL(preview)

    setFile(selected)
    setPreview(URL.createObjectURL(selected))
    setFileError('')
    setAnalyzed(false)
    setReviewResult(null)
  }

  const removeFile = () => {
    if (preview) URL.revokeObjectURL(preview)

    setFile(null)
    setPreview('')
    setFileError('')
    setAnalyzed(false)
    setReviewResult(null)
  }

  // Upload and verify through the Express backend
  const analyzeFile = async () => {
    if (!file) return

    setLoading(true)
    setAnalyzed(false)
    setReviewResult(null)
    setFileError('')

    try {
      const formData = new FormData()
      formData.append('image', file)

      const uploadResponse = await fetch(
        'http://localhost:5000/api/assets/upload',
        {
          method: 'POST',
          body: formData
        }
      )

      const uploadData = await uploadResponse.json()

      if (!uploadResponse.ok || !uploadData.success) {
        throw new Error(uploadData.message || 'Image upload failed.')
      }

      const assetId = uploadData.asset?.id

      if (!assetId) {
        throw new Error('The backend did not return an asset ID.')
      }

      const verifyResponse = await fetch(
        `http://localhost:5000/api/assets/${assetId}/verify`,
        { method: 'POST' }
      )

      const verifyData = await verifyResponse.json()

      if (!verifyResponse.ok || !verifyData.success) {
        throw new Error(verifyData.message || 'Verification failed.')
      }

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

      setHistory(prev => [
        {
          id: assetId,
          name: file.name,
          date: new Date().toLocaleString(),
          status: verifyData.decision
        },
        ...prev.filter(item => item.id !== assetId)
      ])

      setAnalyzed(true)
      setActiveSection('evidence')
    } catch (error) {
      console.error('Analysis error:', error)
      setFileError(error.message || 'Verification failed.')
    } finally {
      setLoading(false)
    }
  }

  // Human review submission
  const submitHumanReview = async humanDecision => {
    if (!reviewResult?.assetId) return

    setReviewSubmitting(true)
    setFileError('')

    try {
      const response = await fetch(
        `http://localhost:5000/api/assets/${reviewResult.assetId}/review`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            decision: humanDecision,
            notes: reviewNote
          })
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Review update failed.')
      }

      setReviewResult(prev => ({
        ...prev,
        decision: data.decision,
        certificateSignature: data.certificateSignature || null,
        evidence: [
          ...(prev?.evidence || []),
          ...(data.auditNote ? [data.auditNote] : [])
        ]
      }))

      setHistory(prev =>
        prev.map(item =>
          item.id === reviewResult.assetId
            ? { ...item, status: data.decision }
            : item
        )
      )

      setReviewNote('')
    } catch (error) {
      setFileError(error.message || 'Unable to submit human review.')
    } finally {
      setReviewSubmitting(false)
    }
  }

  // Theme classes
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

  const decisionColor = value => {
    if (value === 'GO') return 'text-emerald-400'
    if (value === 'BLOCK') return 'text-rose-400'
    return 'text-amber-400'
  }

  const totalCount = history.length
  const goCount = history.filter(item => item.status === 'GO').length
  const flagCount = history.filter(item => item.status === 'FLAG').length
  const blockCount = history.filter(item => item.status === 'BLOCK').length

  const percentage = value =>
    totalCount ? Math.round((value / totalCount) * 100) : 0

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
    <div className={`${card} group relative overflow-hidden rounded-2xl border p-6 transition hover:-translate-y-1 hover:border-violet-500/50`}>
      <div className={`absolute -right-8 -top-8 h-28 w-28 rounded-full ${color} opacity-10 blur-2xl`} />

      <div className="relative flex items-center justify-between">
        <p className={`text-sm ${muted}`}>{title}</p>
        <div className={`rounded-xl p-3 ${color} bg-opacity-15`}>
          <Icon size={21} />
        </div>
      </div>

      <h3 className="relative mt-5 text-3xl font-bold">{value}</h3>
      <p className="relative mt-2 text-xs text-emerald-400">{change}</p>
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
      {subtitle && <p className={`mt-2 text-sm ${muted}`}>{subtitle}</p>}
    </div>
  )

  const SettingsCard = ({ icon: Icon, title, description, children }) => (
    <section className={`${card} rounded-2xl border p-6 md:p-7`}>
      <div className="mb-6 flex items-start gap-4">
        <div className="rounded-xl bg-violet-500/10 p-3 text-violet-400">
          <Icon size={22} />
        </div>
        <div>
          <h3 className="font-bold">{title}</h3>
          {description && (
            <p className={`mt-1 text-sm leading-6 ${muted}`}>
              {description}
            </p>
          )}
        </div>
      </div>
      <div className="space-y-5">{children}</div>
    </section>
  )

  const PreferenceToggle = ({ title, description, checked, onChange }) => (
    <div className="flex items-center justify-between gap-5">
      <div>
        <p className="text-sm font-semibold">{title}</p>
        <p className={`mt-1 text-xs leading-5 ${muted}`}>{description}</p>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-7 w-12 shrink-0 rounded-full transition ${
          checked ? 'bg-violet-600' : 'bg-slate-500/40'
        }`}
      >
        <span
          className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${
            checked ? 'left-6' : 'left-1'
          }`}
        />
      </button>
    </div>
  )

  const ServiceRow = ({ icon: Icon, name, description, status }) => {
    const config = {
      online: {
        label: 'Connected',
        style: 'bg-emerald-500/10 text-emerald-400',
        dot: 'bg-emerald-400'
      },
      offline: {
        label: 'Unavailable',
        style: 'bg-rose-500/10 text-rose-400',
        dot: 'bg-rose-400'
      },
      checking: {
        label: 'Checking...',
        style: 'bg-amber-500/10 text-amber-400',
        dot: 'bg-amber-400'
      }
    }

    const current = config[status] || config.checking

    return (
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-violet-500/10 p-3 text-violet-400">
            <Icon size={20} />
          </div>
          <div>
            <p className="text-sm font-semibold">{name}</p>
            <p className={`mt-1 text-xs ${muted}`}>{description}</p>
          </div>
        </div>

        <span className={`inline-flex items-center gap-2 rounded-full px-3 py-2 text-xs font-semibold ${current.style}`}>
          <span className={`h-2 w-2 rounded-full ${current.dot}`} />
          {current.label}
        </span>
      </div>
    )
  }

  // Login screen
  if (!loggedIn) {
    return (
      <div className="flex min-h-screen bg-[#080B16] text-white">
        <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden p-12 lg:flex">
          <div className="absolute inset-0 bg-gradient-to-br from-violet-950 via-[#10152B] to-cyan-950" />
          <div className="absolute left-20 top-40 h-72 w-72 rounded-full bg-violet-600/30 blur-[120px]" />
          <div className="absolute bottom-20 right-20 h-72 w-72 rounded-full bg-cyan-500/20 blur-[120px]" />

          <div className="relative z-10 flex items-center gap-3">
            <div className="rounded-xl bg-violet-600 p-3">
              <ShieldCheck size={28} />
            </div>
            <span className="text-2xl font-bold">
              VeriTrust <span className="text-violet-400">AI</span>
            </span>
          </div>

          <div className="relative z-10 max-w-xl">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-violet-400/30 bg-violet-500/10 px-4 py-2 text-xs text-violet-300">
              <Sparkles size={15} />
              INTELLIGENCE BEYOND AUTHENTICITY
            </div>

            <h1 className="text-6xl font-bold leading-tight">
              Trust what
              <br />
              <span className="bg-gradient-to-r from-violet-400 to-cyan-400 bg-clip-text text-transparent">
                you publish.
              </span>
            </h1>

            <p className="mt-7 max-w-md text-base leading-8 text-slate-300">
              A unified intelligence platform for media provenance,
              rights exposure and responsible digital publishing.
            </p>

            <div className="mt-12 grid grid-cols-3 gap-4">
              {[
                { icon: Fingerprint, label: 'Provenance' },
                { icon: Copyright, label: 'Rights' },
                { icon: Globe, label: 'Compliance' }
              ].map((item, index) => (
                <div key={index} className="rounded-2xl border border-white/10 bg-white/5 p-5">
                  <item.icon className="mb-4 text-violet-400" size={25} />
                  <p className="text-sm font-semibold">{item.label}</p>
                </div>
              ))}
            </div>
          </div>

          <p className="relative z-10 text-xs text-slate-500">
            © 2026 VeriTrust AI
          </p>
        </div>

        <div className="flex flex-1 items-center justify-center p-6">
          <div className="w-full max-w-md">
            <div className="mb-10 lg:hidden">
              <ShieldCheck className="mb-4 text-violet-400" size={40} />
              <h1 className="text-3xl font-bold">VeriTrust AI</h1>
            </div>

            <div className="mb-9">
              <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-violet-400">
                Welcome back
              </p>
              <h2 className="text-4xl font-bold">Sign in to your workspace</h2>
              <p className="mt-3 text-sm text-slate-400">
                Access your media verification intelligence.
              </p>
            </div>

            <form onSubmit={handleLogin} className="space-y-6">
              <div>
                <label className="mb-2 block text-sm text-slate-300">
                  Email address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={event => setEmail(event.target.value)}
                  placeholder="you@company.com"
                  className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-4 text-white outline-none focus:border-violet-500"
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
                    onChange={event => setPassword(event.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-4 pr-14 text-white outline-none focus:border-violet-500"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-4 text-slate-400"
                  >
                    <Eye size={20} />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-sm">
                <label className="flex items-center gap-2 text-slate-400">
                  <input type="checkbox" className="accent-violet-500" />
                  Remember me
                </label>
                <span className="text-violet-400">Demo access</span>
              </div>

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-3 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 py-4 font-bold shadow-lg transition hover:scale-[1.02]"
              >
                Enter Workspace
                <ArrowUpRight size={19} />
              </button>
            </form>

            <div className="mt-8 rounded-xl border border-amber-400/20 bg-amber-400/5 p-4 text-xs leading-5 text-amber-200/80">
              Demo login: enter any valid email address and a password.
              This is a prototype login, not production authentication.
            </div>
          </div>
        </div>
      </div>
    )
  }

  // Main application
  return (
    <div className={`min-h-screen transition-colors duration-300 ${bg}`}>
      {/* SIDEBAR */}
      <aside className={`fixed left-0 top-0 z-40 flex h-screen w-72 flex-col border-r p-6 transition-transform duration-300 ${
        dark ? 'border-white/10 bg-[#0D1220]' : 'border-slate-200 bg-white'
      } ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="mb-12 flex items-center gap-3">
          <div className="rounded-xl bg-gradient-to-br from-violet-600 to-blue-600 p-3">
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
                    ? 'bg-gradient-to-r from-violet-600 to-blue-600 text-white'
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

        <div className={`mt-6 rounded-2xl border p-4 ${card}`}>
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Activity size={17} className="text-emerald-400" />
            System Status
          </div>
          <p className={`mt-2 text-xs ${muted}`}>
            Verification workspace.
          </p>
          <div className="mt-4 flex items-center gap-2 text-xs text-emerald-400">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
            Demo environment active
          </div>
        </div>
      </aside>

      {/* MAIN AREA */}
      <main className={`min-h-screen transition-all duration-300 ${sidebarOpen ? 'md:ml-72' : 'ml-0'}`}>
        {/* TOP BAR */}
        <header className={`sticky top-0 z-30 flex flex-wrap items-center justify-between gap-4 border-b px-5 py-5 backdrop-blur-xl md:px-9 ${
          dark ? 'border-white/10 bg-[#080B16]/80' : 'border-slate-200 bg-white/80'
        }`}>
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
            <div className={`hidden items-center gap-2 rounded-xl border px-3 py-2 sm:flex ${card}`}>
              <Search size={16} className={muted} />
              <input
                value={search}
                onChange={event => setSearch(event.target.value)}
                placeholder="Search..."
                className="w-28 bg-transparent text-sm outline-none md:w-40"
              />
            </div>

            <button className={`rounded-xl border p-3 ${card}`} title="Notifications">
              <Bell size={19} />
            </button>

            <button
              onClick={() => setDark(!dark)}
              className="rounded-xl bg-violet-600 p-3 text-white"
              title="Toggle theme"
            >
              {dark ? <Sun size={19} /> : <Moon size={19} />}
            </button>

            <div className="hidden items-center gap-2 rounded-xl border border-white/10 p-2 sm:flex">
              <CircleUserRound size={22} className="text-violet-400" />
              <span className="text-xs font-semibold">Admin</span>
            </div>

            <button
              onClick={() => setLoggedIn(false)}
              className={`rounded-xl p-3 ${button}`}
              title="Log out"
            >
              <LogOut size={19} />
            </button>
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
                  <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs text-cyan-200">
                    <Sparkles size={15} />
                    INTELLIGENCE DASHBOARD
                  </div>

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
                    className="mt-8 flex items-center gap-3 rounded-xl bg-white px-6 py-4 font-bold text-slate-900 transition hover:scale-105"
                  >
                    <Upload size={19} />
                    Review New Media
                    <ArrowUpRight size={18} />
                  </button>
                </div>

                <div className="absolute right-12 top-1/2 hidden -translate-y-1/2 lg:block">
                  <div className="relative flex h-64 w-64 items-center justify-center rounded-full border border-cyan-300/20">
                    <div className="absolute inset-5 animate-pulse rounded-full border border-violet-400/40" />
                    <div className="absolute inset-12 rounded-full border border-cyan-400/30" />
                    <div className="flex h-28 w-28 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-cyan-500">
                      <ShieldCheck size={55} />
                    </div>
                  </div>
                </div>
              </div>

              <div className="mb-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard
                  title="Total Reviews"
                  value={totalCount}
                  change="Live database history"
                  icon={FileCheck}
                  color="text-violet-400 bg-violet-500"
                />
                <StatCard
                  title="Approved Assets"
                  value={goCount}
                  change={`${percentage(goCount)}% · GO`}
                  icon={CheckCircle}
                  color="text-emerald-400 bg-emerald-500"
                />
                <StatCard
                  title="Flagged Assets"
                  value={flagCount}
                  change={`${percentage(flagCount)}% · FLAG`}
                  icon={AlertTriangle}
                  color="text-amber-400 bg-amber-500"
                />
                <StatCard
                  title="Blocked Assets"
                  value={blockCount}
                  change={`${percentage(blockCount)}% · BLOCK`}
                  icon={Ban}
                  color="text-rose-400 bg-rose-500"
                />
              </div>

              <div className="mb-8 grid gap-6 xl:grid-cols-3">
                <div className={`${card} rounded-2xl border p-6 xl:col-span-2`}>
                  <h3 className="font-bold">Review Activity</h3>
                  <p className={`mt-1 text-xs ${muted}`}>
                    Illustrative weekly activity
                  </p>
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
                        <Tooltip />
                        <Area type="monotone" dataKey="reviews" stroke="#A78BFA" strokeWidth={3} fill="url(#reviewGradient)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className={`${card} rounded-2xl border p-6`}>
                  <h3 className="font-bold">Decision Distribution</h3>
                  <p className={`mt-1 text-xs ${muted}`}>Illustrative data</p>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={65} outerRadius={95} paddingAngle={5}>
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

              <div className="mb-8">
                <h3 className="mb-5 text-xl font-bold">Three Layers of Intelligence</h3>
                <div className="grid gap-5 lg:grid-cols-3">
                  {[
                    {
                      icon: Fingerprint,
                      title: 'Provenance Intelligence',
                      desc: 'C2PA credentials, metadata integrity, synthetic-media indicators and content origin.',
                      color: 'text-violet-400',
                      tag: 'SOURCE AUTHENTICITY'
                    },
                    {
                      icon: Copyright,
                      title: 'Rights Intelligence',
                      desc: 'Potential copyright matches, trademark exposure and identity consent risks.',
                      color: 'text-cyan-400',
                      tag: 'RIGHTS & CONSENT'
                    },
                    {
                      icon: Globe,
                      title: 'Deployment Readiness',
                      desc: 'Brand policy validation and regional publishing requirements.',
                      color: 'text-emerald-400',
                      tag: 'POLICY COMPLIANCE'
                    }
                  ].map((item, index) => (
                    <div key={index} className={`${card} rounded-2xl border p-7 transition hover:-translate-y-1 hover:border-violet-500/50`}>
                      <item.icon size={32} className={item.color} />
                      <h4 className="mt-5 text-lg font-bold">{item.title}</h4>
                      <p className={`mt-3 text-sm leading-7 ${muted}`}>{item.desc}</p>
                      <p className={`mt-6 text-xs font-bold tracking-widest ${item.color}`}>{item.tag}</p>
                    </div>
                  ))}
                </div>
              </div>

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
                      <Radar dataKey="score" stroke="#A78BFA" fill="#8B5CF6" fillOpacity={0.35} />
                      <Tooltip />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </>
          )}

          {/* MEDIA REVIEW */}
          {activeSection === 'upload' && (
            <>
              <SectionTitle
                title="Media Review Studio"
                subtitle="Upload an image to run the backend verification workflow."
              />

              <div className={`${card} rounded-3xl border p-7 md:p-10`}>
                <div className="mb-7 flex items-center justify-between">
                  <div>
                    <h3 className="text-xl font-bold">Upload your image</h3>
                    <p className={`mt-2 text-sm ${muted}`}>
                      Supported formats: JPEG, PNG and WEBP. Maximum size: 50 MB.
                    </p>
                  </div>
                  <CloudUpload size={32} className="text-violet-400" />
                </div>

                <label className="group flex cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed border-violet-500/40 bg-violet-500/5 px-5 py-16 text-center transition hover:border-violet-400 hover:bg-violet-500/10">
                  <div className="mb-6 rounded-2xl bg-gradient-to-br from-violet-600 to-blue-600 p-5">
                    <Upload size={35} />
                  </div>
                  <h4 className="text-xl font-bold">Select an image to review</h4>
                  <p className={`mt-3 text-sm ${muted}`}>
                    Or browse files from your computer
                  </p>
                  <span className="mt-7 rounded-xl bg-violet-600 px-7 py-3 font-semibold text-white">
                    Browse Files
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleFile}
                    className="hidden"
                  />
                </label>

                {fileError && (
                  <p className="mt-4 text-sm text-rose-400">{fileError}</p>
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
                      <img
                        src={preview}
                        alt="Selected image preview"
                        className="mt-6 max-h-80 w-full rounded-xl object-contain"
                      />
                    )}
                  </div>
                )}

                <div className="mt-7 flex flex-wrap items-center justify-between gap-4">
                  <p className={`text-xs ${muted}`}>
                    The backend returns a GO, FLAG or BLOCK decision.
                  </p>
                  <button
                    onClick={analyzeFile}
                    disabled={!file || loading}
                    className="rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-7 py-4 font-bold text-white disabled:opacity-40"
                  >
                    {loading ? 'Verifying Image...' : 'Start Review →'}
                  </button>
                </div>

                {loading && (
                  <div className="mt-8 rounded-2xl border border-violet-500/30 bg-violet-500/5 p-6">
                    <div className="mb-4 flex items-center gap-3">
                      <ScanSearch className="animate-pulse text-violet-400" />
                      <p className="font-semibold">Uploading and verifying image...</p>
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
                  <h3 className="mt-5 text-xl font-bold">No analysis available</h3>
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
                  <div className={`${card} rounded-2xl border p-7`}>
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <p className={`text-sm ${muted}`}>Reviewed Asset</p>
                        <h3 className="mt-2 break-all text-xl font-bold">{file?.name}</h3>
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
                        <p className={`text-sm ${muted}`}>Backend verification decision</p>
                        <h2 className={`mt-2 text-4xl font-bold ${decisionColor(reviewResult?.decision)}`}>
                          {reviewResult?.decision}
                        </h2>
                      </div>

                      <div>
                        <p className="text-sm font-semibold">SHA-256 File Hash</p>
                        <p className={`mt-2 break-all text-xs leading-6 ${muted}`}>
                          {reviewResult?.sha256 || 'Not available'}
                        </p>
                      </div>

                      <div className="grid gap-4 pt-2 sm:grid-cols-3">
                        <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                          <p className={`text-xs ${muted}`}>AI Provenance Risk</p>
                          <p className="mt-1 text-2xl font-bold text-violet-400">
                            {reviewResult?.aiAnalysis?.risk_score ?? '--'}
                            <span className="text-sm font-normal text-slate-400">
                              {reviewResult?.aiAnalysis ? '/100' : ''}
                            </span>
                          </p>
                          <p className={`mt-1 text-xs ${muted}`}>
                            {reviewResult?.aiAnalysis?.confidence != null
                              ? `Confidence: ${Math.round(reviewResult.aiAnalysis.confidence * 100)}%`
                              : 'Not available'}
                          </p>
                        </div>

                        <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                          <p className={`text-xs ${muted}`}>Rights Similarity</p>
                          <p className="mt-1 text-2xl font-bold text-cyan-400">
                            {reviewResult?.rightsAnalysis?.similarity != null
                              ? `${reviewResult.rightsAnalysis.similarity}%`
                              : '--'}
                          </p>
                          <p className={`mt-1 text-xs ${muted}`}>
                            {reviewResult?.rightsAnalysis?.matched_asset || 'No match reported'}
                          </p>
                        </div>

                        <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                          <p className={`text-xs ${muted}`}>Asset ID</p>
                          <p className="mt-1 text-2xl font-bold">
                            #{reviewResult?.assetId ?? '--'}
                          </p>
                          <p className="mt-1 text-xs text-amber-400">
                            {(reviewResult?.aiAnalysis?.details?.required_labels || []).join(', ') || 'No label reported'}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className={`${card} rounded-2xl border p-7`}>
                    <h3 className="text-xl font-bold">Verification Evidence</h3>
                    <p className={`mt-2 text-sm ${muted}`}>
                      Evidence messages returned by the backend verification workflow.
                    </p>

                    {reviewResult?.evidence?.length > 0 ? (
                      <ul className="mt-5 space-y-4">
                        {reviewResult.evidence.map((item, index) => (
                          <li key={index} className="flex items-start gap-3">
                            <CheckCircle size={18} className="mt-0.5 shrink-0 text-violet-400" />
                            <span className={`text-sm leading-6 ${muted}`}>{item}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className={`mt-5 text-sm ${muted}`}>
                        No evidence messages were returned by the backend.
                      </p>
                    )}
                  </div>

                  <div className={`${card} rounded-2xl border p-7`}>
                    <h3 className="text-xl font-bold">Publishing Decision</h3>
                    <p className={`mt-2 text-sm ${muted}`}>
                      Decision returned by the backend verification workflow.
                    </p>
                    <p className={`mt-5 text-3xl font-bold ${decisionColor(reviewResult?.decision)}`}>
                      {reviewResult?.decision}
                    </p>
                    <p className={`mt-4 text-sm leading-7 ${muted}`}>
                      {reviewResult?.decision === 'GO'
                        ? 'The backend returned GO under its current verification rules. This does not prove authenticity or establish copyright permission.'
                        : reviewResult?.decision === 'FLAG'
                          ? 'This asset requires further review before a publishing decision.'
                          : 'The backend returned BLOCK. Do not publish this asset under the current decision.'}
                    </p>

                    {reviewResult?.decision === 'FLAG' && (
                      <div className="mt-6 rounded-2xl border border-amber-400/30 bg-amber-500/5 p-5">
                        <p className="text-sm font-bold text-amber-300">
                          Human Review
                        </p>
                        <p className={`mt-1 text-xs ${muted}`}>
                          Record an authorized reviewer decision after inspecting the available evidence.
                        </p>

                        <input
                          type="text"
                          value={reviewNote}
                          onChange={event => setReviewNote(event.target.value)}
                          placeholder="Optional reviewer note"
                          className="mt-4 w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm outline-none focus:border-violet-500"
                        />

                        <div className="mt-4 flex flex-wrap gap-3">
                          <button
                            onClick={() => submitHumanReview('GO')}
                            disabled={reviewSubmitting}
                            className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
                          >
                            {reviewSubmitting ? 'Submitting...' : 'Approve (GO)'}
                          </button>

                          <button
                            onClick={() => submitHumanReview('BLOCK')}
                            disabled={reviewSubmitting}
                            className="rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
                          >
                            {reviewSubmitting ? 'Submitting...' : 'Reject (BLOCK)'}
                          </button>
                        </div>

                        {fileError && (
                          <p className="mt-3 text-sm text-rose-400">{fileError}</p>
                        )}
                      </div>
                    )}

                    {reviewResult?.decision === 'GO' && (
                      <button
                        onClick={() => setActiveSection('certificates')}
                        className="mt-5 inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white"
                      >
                        <FileCheck size={17} />
                        View Release Certificate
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
                subtitle="Assets retrieved from the backend and reviewed during this session."
              />

              <div className={`${card} overflow-hidden rounded-2xl border`}>
                {history.length === 0 ? (
                  <div className="p-12 text-center">
                    <History className="mx-auto text-violet-400" size={40} />
                    <h3 className="mt-5 font-bold">No reviews yet</h3>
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
                          .filter(item => item.name?.toLowerCase().includes(search.toLowerCase()))
                          .map(item => (
                            <tr key={item.id} className="border-t border-white/10">
                              <td className="p-5 font-semibold">{item.name}</td>
                              <td className={`p-5 ${muted}`}>{item.date}</td>
                              <td className={`p-5 ${muted}`}>{item.id}</td>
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
            const detector = ai?.details?.ai_detector
            const ela = ai?.details?.ela

            const cards = [
              {
                title: 'C2PA Credentials',
                desc: !ai
                  ? 'Inspect content credentials and provenance claims after reviewing an image.'
                  : !c2pa?.checked
                    ? 'C2PA validation was unavailable or not reported.'
                    : !c2pa?.present
                      ? 'No embedded C2PA manifest was found.'
                      : c2pa?.valid
                        ? `Valid C2PA signature issued by ${c2pa.issuer || 'verified signer'}.`
                        : 'C2PA signature validation failed.',
                badge: !ai ? 'Awaiting asset review' : c2pa?.valid ? 'Verified valid' : c2pa?.present ? 'Invalid signature' : 'No manifest found',
                ok: c2pa?.valid,
                Icon: Fingerprint
              },
              {
                title: 'Metadata Inspection',
                desc: !ai
                  ? 'Review available EXIF and embedded metadata.'
                  : meta?.ai_software_hint
                    ? `Software tag detected: ${meta.ai_software_hint}.`
                    : meta?.has_exif
                      ? `EXIF metadata is available${meta.software ? ` (${meta.software})` : ''}.`
                      : 'EXIF metadata was not found or was stripped.',
                badge: !ai ? 'Awaiting asset review' : meta?.ai_software_hint ? 'Software tag found' : meta?.has_exif ? 'EXIF available' : 'Metadata missing',
                ok: meta?.has_exif && !meta?.ai_software_hint,
                Icon: FileText
              },
              {
                title: 'Synthetic Indicators',
                desc: !ai
                  ? 'Assess forensic signals associated with synthetic media.'
                  : detector?.available
                    ? `The detector estimated ${Math.round((detector.p_ai || 0) * 100)}% AI probability. This is a model estimate, not proof.`
                    : 'AI detector unavailable; other checks may still be reported.',
                badge: !ai ? 'Awaiting asset review' : detector?.available ? `${Math.round((detector.p_ai || 0) * 100)}% estimated AI probability` : 'Detector unavailable',
                ok: detector?.available && (detector?.p_ai || 0) < 0.6,
                Icon: ScanSearch
              },
              {
                title: 'Provenance Integrity & ELA',
                desc: !ai
                  ? 'Identify missing or inconsistent provenance information.'
                  : ela && !ela.error
                    ? `Error Level Analysis completed. Aggregate risk score: ${ai.risk_score ?? 'Not reported'}/100.`
                    : `Reported aggregate provenance risk score: ${ai.risk_score ?? 'Not available'}.`,
                badge: !ai ? 'Awaiting asset review' : `Status: ${String(ai.status || 'unknown').toUpperCase()}`,
                ok: ai?.status === 'pass',
                Icon: Shield
              }
            ]

            return (
              <>
                <SectionTitle
                  title="Provenance Intelligence"
                  subtitle={analyzed ? `Analysis details for ${file?.name}` : 'Upload and review an image to inspect provenance and metadata signals.'}
                />
                <div className="grid gap-5 md:grid-cols-2">
                  {cards.map(({ title, desc, badge, ok, Icon }) => (
                    <div key={title} className={`${card} rounded-2xl border p-7`}>
                      <Icon size={30} className="text-violet-400" />
                      <h3 className="mt-5 text-lg font-bold">{title}</h3>
                      <p className={`mt-3 text-sm leading-7 ${muted}`}>{desc}</p>
                      <span className={`mt-5 inline-block rounded-full px-3 py-1.5 text-xs font-semibold ${
                        !ai
                          ? 'bg-slate-500/10 text-slate-400'
                          : ok
                            ? 'bg-emerald-500/10 text-emerald-400'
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
                desc: !rights
                  ? 'Compare media against registered protected works.'
                  : best
                    ? `Potential match: "${best.matched_asset}" (${best.owner}), similarity ${best.similarity}%.`
                    : `Checked ${rights.evidence?.registry_checked ?? registryItems.length} registered works; no match was reported.`,
                badge: !rights ? 'Awaiting asset review' : best ? 'Potential match found' : 'No registry match reported',
                ok: !best,
                Icon: Copyright
              },
              {
                title: 'Trademark Detection',
                desc: !rights
                  ? 'Identify potential brand and logo references.'
                  : best?.category === 'trademark' || best?.category === 'brand'
                    ? `Potential protected brand reference: ${best.matched_asset}.`
                    : 'No restricted brand match was reported by the current registry check.',
                badge: !rights ? 'Awaiting asset review' : `Service status: ${rights.status || 'Unknown'}`,
                ok: rights?.status === 'PASS',
                Icon: ShieldCheck
              },
              {
                title: 'Face Consent',
                desc: 'A rights registry match is not a substitute for verifying identity consent. Dedicated consent verification is not confirmed.',
                badge: 'Consent verification not confirmed',
                ok: false,
                Icon: CircleUserRound
              },
              {
                title: 'Voice & Audio Consent',
                desc: 'Voice and audio consent verification is not part of the currently confirmed image workflow.',
                badge: 'Integration not confirmed',
                ok: false,
                Icon: Activity
              }
            ]

            return (
              <>
                <SectionTitle
                  title="Rights Intelligence"
                  subtitle={analyzed ? `Rights service results for ${file?.name}` : 'Evaluate potential rights conflicts and consent exposure.'}
                />
                <div className="grid gap-5 md:grid-cols-2">
                  {cards.map(({ title, desc, badge, ok, Icon }) => (
                    <div key={title} className={`${card} rounded-2xl border p-7`}>
                      <Icon size={30} className="text-cyan-400" />
                      <h3 className="mt-5 text-lg font-bold">{title}</h3>
                      <p className={`mt-3 text-sm leading-7 ${muted}`}>{desc}</p>
                      <span className={`mt-5 inline-block rounded-full px-3 py-1.5 text-xs font-semibold ${
                        !rights && title !== 'Face Consent' && title !== 'Voice & Audio Consent'
                          ? 'bg-slate-500/10 text-slate-400'
                          : ok
                            ? 'bg-emerald-500/10 text-emerald-400'
                            : 'bg-amber-500/10 text-amber-400'
                      }`}>
                        {badge}
                      </span>
                    </div>
                  ))}
                </div>
                <p className={`mt-5 text-xs leading-6 ${muted}`}>
                  Registry similarity indicates a potential rights issue, not a legal determination.
                  No match does not guarantee legal clearance.
                </p>
              </>
            )
          })()}

          {/* DEPLOYMENT */}
          {activeSection === 'deployment' && (() => {
            const labels = reviewResult?.aiAnalysis?.details?.required_labels || []
            const policyName = reviewResult?.rightsAnalysis?.evidence?.policy_name

            const cards = [
              {
                title: 'Brand Guidelines',
                desc: !analyzed
                  ? 'Check alignment with company brand standards.'
                  : `Rights service result: ${reviewResult?.rightsAnalysis?.status || 'Not available'}. ${policyName ? `Policy: ${policyName}.` : ''}`,
                badge: !analyzed ? 'Awaiting asset review' : reviewResult?.rightsAnalysis?.status || 'Not reported',
                ok: reviewResult?.rightsAnalysis?.status === 'PASS',
                Icon: Shield
              },
              {
                title: 'Regional Policies',
                desc: 'Regional publishing requirements should be checked against the applicable jurisdiction and current policy.',
                badge: 'Manual policy review recommended',
                ok: false,
                Icon: Globe
              },
              {
                title: 'Disclosure Requirements',
                desc: !analyzed
                  ? 'Review any synthetic-media disclosure labels reported by the provenance service.'
                  : labels.length
                    ? `The service reported these labels: ${labels.join(', ')}.`
                    : 'No disclosure labels were reported by the provenance service.',
                badge: !analyzed ? 'Awaiting asset review' : labels.length ? 'Labels reported' : 'No labels reported',
                ok: labels.length === 0,
                Icon: FileCheck
              },
              {
                title: 'Publishing Gate Decision',
                desc: !analyzed
                  ? 'Review the final verification decision before publishing.'
                  : `Backend decision: ${reviewResult?.decision}.`,
                badge: !analyzed ? 'Awaiting asset review' : `Decision: ${reviewResult?.decision}`,
                ok: reviewResult?.decision === 'GO',
                Icon: Lock
              }
            ]

            return (
              <>
                <SectionTitle
                  title="Deployment Readiness"
                  subtitle="Review brand policies, disclosure signals and publishing decisions."
                />
                <div className="grid gap-5 md:grid-cols-2">
                  {cards.map(({ title, desc, badge, ok, Icon }) => (
                    <div key={title} className={`${card} rounded-2xl border p-7`}>
                      <Icon size={30} className="text-emerald-400" />
                      <h3 className="mt-5 text-lg font-bold">{title}</h3>
                      <p className={`mt-3 text-sm leading-7 ${muted}`}>{desc}</p>
                      <span className={`mt-5 inline-block rounded-full px-3 py-1.5 text-xs font-semibold ${
                        !analyzed && title !== 'Regional Policies'
                          ? 'bg-slate-500/10 text-slate-400'
                          : ok
                            ? 'bg-emerald-500/10 text-emerald-400'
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
                subtitle="Review release information for an approved asset."
              />

              <div className={`${card} rounded-3xl border p-8`}>
                {analyzed && reviewResult?.decision !== 'GO' ? (
                  <div className="mx-auto max-w-xl rounded-2xl border border-amber-400/30 bg-amber-500/5 p-8 text-center">
                    <AlertTriangle className="mx-auto text-amber-400" size={48} />
                    <h3 className="mt-4 text-2xl font-bold">
                      Release Certificate Not Available
                    </h3>
                    <p className={`mt-3 text-sm leading-7 ${muted}`}>
                      {reviewResult?.decision === 'FLAG'
                        ? 'This asset requires human review before release.'
                        : 'This asset has been blocked by the verification workflow.'}
                    </p>
                    <button
                      onClick={() => setActiveSection('evidence')}
                      className="mt-6 rounded-xl bg-violet-600 px-6 py-3 text-sm font-semibold text-white"
                    >
                      Open Evidence Centre
                    </button>
                  </div>
                ) : (
                  <div className="mx-auto max-w-2xl rounded-2xl border-2 border-violet-500/30 bg-gradient-to-br from-violet-500/5 to-cyan-500/5 p-8">
                    <div className="text-center">
                      <ShieldCheck className="mx-auto text-violet-400" size={55} />
                      <p className="mt-5 text-xs font-bold tracking-[0.3em] text-violet-400">
                        VERITRUST AI
                      </p>
                      <h2 className="mt-3 text-3xl font-bold">Release Record</h2>
                      <p className={`mt-3 text-sm ${muted}`}>
                        Pre-publication verification summary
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
                        <span className={`font-semibold ${decisionColor(reviewResult?.decision)}`}>
                          {analyzed ? reviewResult?.decision : 'Pending'}
                        </span>
                      </div>

                      <div>
                        <p className={muted}>Asset SHA-256 Hash</p>
                        <p className="mt-2 break-all font-mono text-xs leading-6">
                          {analyzed ? reviewResult?.sha256 || 'Not available' : '--'}
                        </p>
                      </div>

                      <div>
                        <p className={muted}>Certificate Signature</p>
                        <p className="mt-2 break-all font-mono text-xs leading-6 text-emerald-400">
                          {analyzed && reviewResult?.decision === 'GO'
                            ? reviewResult?.certificateSignature || 'Not returned by backend'
                            : '--'}
                        </p>
                      </div>

                      <div className="flex justify-between gap-4">
                        <span className={muted}>Certificate Status</span>
                        <span className="font-semibold text-amber-400">
                          {analyzed && reviewResult?.decision === 'GO'
                            ? reviewResult?.certificateSignature
                              ? 'Signature returned by backend'
                              : 'GO decision · No signature returned'
                            : 'Awaiting GO decision'}
                        </span>
                      </div>
                    </div>

                    <div className="my-8 border-t border-dashed border-slate-500/40" />

                    <p className={`text-center text-xs leading-6 ${muted}`}>
                      This record displays the information returned by the verification
                      backend. A GO decision does not prove authenticity or establish
                      copyright permission.
                    </p>

                    <button
                      onClick={() => window.print()}
                      disabled={!analyzed || reviewResult?.decision !== 'GO'}
                      className="mt-8 flex items-center gap-3 rounded-xl bg-violet-600 px-6 py-4 font-semibold text-white disabled:opacity-40"
                    >
                      <Download size={19} />
                      Print / Save as PDF
                    </button>
                  </div>
                )}
              </div>
            </>
          )}

          {/* RIGHTS REGISTRY */}
          {activeSection === 'registry' && (
            <>
              <SectionTitle
                title="Rights Registry"
                subtitle="Protected assets and reference records loaded from the Rights Service."
              />

              <div className="grid gap-5 md:grid-cols-3">
                {[
                  ['Copyright Records', Copyright, 'Protected creative works'],
                  ['Trademark Records', ShieldCheck, 'Brand identity references'],
                  ['Consent Records', CircleUserRound, 'Consent reference records']
                ].map(([title, Icon, description]) => (
                  <div key={title} className={`${card} rounded-2xl border p-7`}>
                    <Icon size={32} className="text-violet-400" />
                    <h3 className="mt-5 font-bold">{title}</h3>
                    <p className={`mt-2 text-sm ${muted}`}>{description}</p>
                    <p className="mt-6 text-xs font-semibold text-emerald-400">
                      {registryItems.length} reference asset(s) loaded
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
              <SectionTitle title="Workspace Settings" />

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
                      <p className="font-semibold">Workspace Admin</p>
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
                      onClick={() => setLoggedIn(false)}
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
        </div>
      </main>
    </div>
  )
}

export default App
