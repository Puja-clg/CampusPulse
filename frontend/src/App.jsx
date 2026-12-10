import { useCallback, useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import {
  Activity,
  BookOpen,
  CheckCircle2,
  Copy,
  Cpu,
  KeyRound,
  Lock,
  Mail,
  MapPin,
  Radar,
  Search,
  ShieldCheck,
  Sparkles,
  Upload,
  UserRound,
} from 'lucide-react'
import './App.css'

const API_BASE = 'http://localhost:8080/api/lost-found'
const CATEGORIES = ['Electronics', 'ID Card', 'Accessories', 'Books/Notes', 'Keys', 'Other']
const LOCATIONS = [
  'Main Library',
  'CSE Block',
  'Admin Block',
  'Cafeteria',
  'Auditorium',
  'Sports Complex',
  'Hostel Zone',
  'Custom…',
]

const categoryClass = (category = '') => {
  const key = category.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  if (key.includes('electronic')) return 'electronics'
  if (key.includes('id')) return 'id-card'
  if (key.includes('accessor')) return 'accessories'
  if (key.includes('book')) return 'books-notes'
  if (key.includes('key')) return 'keys'
  return 'other'
}

const formatTime = (value) => {
  if (!value) return 'Just now'
  try {
    return new Date(value).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    })
  } catch {
    return String(value)
  }
}

function App() {
  const [tab, setTab] = useState('board')
  const [reportType, setReportType] = useState('LOST')
  const [publicItems, setPublicItems] = useState([])
  const [boardLoading, setBoardLoading] = useState(false)
  const [boardError, setBoardError] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [boardSearch, setBoardSearch] = useState('')

  const [form, setForm] = useState({
    reporterName: '',
    reporterEmail: '',
    category: 'Electronics',
    campusLocation: 'Main Library',
    customLocation: '',
    publicTitle: '',
    privateDescription: '',
    securityQuestion: '',
    securityAnswer: '',
  })
  const [imageFile, setImageFile] = useState(null)
  const [imagePreview, setImagePreview] = useState('')
  const [dragging, setDragging] = useState(false)
  const [submitLoading, setSubmitLoading] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [submitSuccess, setSubmitSuccess] = useState(null)

  const [matchEmail, setMatchEmail] = useState('')
  const [matches, setMatches] = useState([])
  const [matchLoading, setMatchLoading] = useState(false)
  const [matchError, setMatchError] = useState('')
  const [answers, setAnswers] = useState({})
  const [verifyLoading, setVerifyLoading] = useState({})
  const [verifyMessages, setVerifyMessages] = useState({})
  const [copiedId, setCopiedId] = useState('')

  const fetchPublicBoard = useCallback(async () => {
    setBoardLoading(true)
    setBoardError('')
    try {
      const { data } = await axios.get(`${API_BASE}/public-found`)
      setPublicItems(Array.isArray(data) ? data : [])
    } catch (err) {
      const msg = err.response?.data?.error || err.message || 'Unable to load public found board.'
      setBoardError(msg)
      setPublicItems([])
    } finally {
      setBoardLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchPublicBoard()
  }, [fetchPublicBoard])

  useEffect(() => {
    return () => {
      if (imagePreview) URL.revokeObjectURL(imagePreview)
    }
  }, [imagePreview])

  const filteredItems = useMemo(() => {
    const q = boardSearch.trim().toLowerCase()
    return publicItems.filter((item) => {
      const catOk = categoryFilter === 'All' || item.category === categoryFilter
      if (!catOk) return false
      if (!q) return true
      return (
        String(item.publicTitle || '').toLowerCase().includes(q) ||
        String(item.campusLocation || '').toLowerCase().includes(q) ||
        String(item.category || '').toLowerCase().includes(q)
      )
    })
  }, [publicItems, categoryFilter, boardSearch])

  const updateForm = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const acceptImage = (file) => {
    if (!file || !file.type.startsWith('image/')) return
    if (imagePreview) URL.revokeObjectURL(imagePreview)
    setImageFile(file)
    setImagePreview(URL.createObjectURL(file))
  }

  const goToReportLost = () => {
    setReportType('LOST')
    setTab('report')
  }

  const handleSubmitReport = async (e) => {
    e.preventDefault()
    setSubmitLoading(true)
    setSubmitError('')
    setSubmitSuccess(null)

    const location =
      form.campusLocation === 'Custom…'
        ? form.customLocation.trim()
        : form.campusLocation

    if (!location) {
      setSubmitError('Please provide a campus location.')
      setSubmitLoading(false)
      return
    }

    const body = new FormData()
    body.append('reporterName', form.reporterName.trim())
    body.append('reporterEmail', form.reporterEmail.trim())
    body.append('reportType', reportType)
    body.append('category', form.category)
    body.append('publicTitle', form.publicTitle.trim())
    body.append('privateDescription', form.privateDescription.trim())
    body.append('campusLocation', location)
    if (reportType === 'FOUND') {
      body.append('securityQuestion', form.securityQuestion.trim())
      body.append('securityAnswer', form.securityAnswer.trim())
    }
    if (imageFile) body.append('image', imageFile)

    try {
      const { data } = await axios.post(`${API_BASE}/report`, body, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      setSubmitSuccess({
        message: data.message || 'Report submitted securely!',
        itemId: data.itemId,
      })
      setMatchEmail(form.reporterEmail.trim())
      setImageFile(null)
      if (imagePreview) URL.revokeObjectURL(imagePreview)
      setImagePreview('')
      setForm((prev) => ({
        ...prev,
        publicTitle: '',
        privateDescription: '',
        securityQuestion: '',
        securityAnswer: '',
        customLocation: '',
      }))
      if (reportType === 'FOUND') fetchPublicBoard()
    } catch (err) {
      const msg =
        err.response?.data?.error ||
        err.response?.data?.message ||
        err.message ||
        'Report submission failed.'
      setSubmitError(msg)
    } finally {
      setSubmitLoading(false)
    }
  }

  const scanMatches = async (emailOverride) => {
    const email = (emailOverride ?? matchEmail).trim()
    if (!email) {
      setMatchError('Enter the campus email used when reporting a lost item.')
      return
    }
    setMatchLoading(true)
    setMatchError('')
    try {
      const { data } = await axios.get(`${API_BASE}/matches`, { params: { email } })
      setMatches(Array.isArray(data) ? data : [])
      if (!Array.isArray(data) || data.length === 0) {
        setMatchError('No neural matches found yet for this email. Check back after AI scoring runs.')
      }
    } catch (err) {
      const msg = err.response?.data?.error || err.message || 'Failed to load matches.'
      setMatchError(msg)
      setMatches([])
    } finally {
      setMatchLoading(false)
    }
  }

  const verifyMatch = async (matchId) => {
    const answer = (answers[matchId] || '').trim()
    if (!answer) {
      setVerifyMessages((prev) => ({ ...prev, [matchId]: 'Enter an answer to continue.' }))
      return
    }
    setVerifyLoading((prev) => ({ ...prev, [matchId]: true }))
    setVerifyMessages((prev) => ({ ...prev, [matchId]: '' }))
    try {
      const { data } = await axios.post(`${API_BASE}/matches/${matchId}/verify`, { answer })
      if (data.verified) {
        setMatches((prev) =>
          prev.map((m) =>
            m.matchId === matchId
              ? {
                  ...m,
                  verificationStatus: 'VERIFIED',
                  finderName: data.finderName,
                  finderEmail: data.finderEmail,
                  privateDescription: m.privateDescription,
                }
              : m
          )
        )
        setVerifyMessages((prev) => ({
          ...prev,
          [matchId]: data.message || 'Ownership verified!',
        }))
        await scanMatches(matchEmail)
      } else {
        setVerifyMessages((prev) => ({
          ...prev,
          [matchId]: data.message || 'Answer did not match. Try again.',
        }))
      }
    } catch (err) {
      const msg = err.response?.data?.error || err.message || 'Verification failed.'
      setVerifyMessages((prev) => ({ ...prev, [matchId]: msg }))
    } finally {
      setVerifyLoading((prev) => ({ ...prev, [matchId]: false }))
    }
  }

  const copyEmail = async (email, id) => {
    try {
      await navigator.clipboard.writeText(email)
      setCopiedId(id)
      setTimeout(() => setCopiedId(''), 1800)
    } catch {
      setCopiedId('')
    }
  }

  return (
    <div className="app-shell">
      <header className="hero">
        <div className="hero-top">
          <div className="brand-block">
            <h1>CampusPulse | AI Privacy-Preserving Lost &amp; Found</h1>
            <p>
              Command-center matching that keeps photos, serial marks, and finder identity sealed
              until ownership is proven.
            </p>
          </div>
          <div className="status-pill" aria-live="polite">
            <span className="status-dot" />
            AI Neural Matcher Active • Zero-Leak Privacy Shield
          </div>
        </div>

        <div className="stats-row">
          <div className="stat-card">
            <span className="label">Active Masked Reports</span>
            <span className="value accent-indigo">{publicItems.length}</span>
          </div>
          <div className="stat-card">
            <span className="label">Privacy Protection</span>
            <span className="value accent-emerald">100%</span>
          </div>
          <div className="stat-card">
            <span className="label">AI Engine</span>
            <span className="value accent-cyan">MobileNetV2 + TF-IDF</span>
          </div>
        </div>

        <nav className="nav-tabs" aria-label="Primary">
          <button
            type="button"
            className={`nav-tab ${tab === 'board' ? 'active' : ''}`}
            onClick={() => setTab('board')}
          >
            <ShieldCheck size={16} /> Public Found Board
          </button>
          <button
            type="button"
            className={`nav-tab ${tab === 'report' ? 'active' : ''}`}
            onClick={() => setTab('report')}
          >
            <Sparkles size={16} /> Report Lost / Found
          </button>
          <button
            type="button"
            className={`nav-tab ${tab === 'matches' ? 'active' : ''}`}
            onClick={() => setTab('matches')}
          >
            <Radar size={16} /> My AI Matches
          </button>
        </nav>
      </header>

      {tab === 'board' && (
        <section className="panel">
          <div className="panel-toolbar">
            <div>
              <h2 className="section-title">Privacy-Masked Found Feed</h2>
              <p className="section-sub">
                Public titles only — sensitive media stays encrypted behind the ownership challenge.
              </p>
            </div>
            <div className="search-box">
              <Search size={16} color="#64748b" />
              <input
                value={boardSearch}
                onChange={(e) => setBoardSearch(e.target.value)}
                placeholder="Search title, location, category…"
                aria-label="Search found items"
              />
            </div>
          </div>

          <div className="filter-bar">
            {['All', ...CATEGORIES].map((cat) => (
              <button
                key={cat}
                type="button"
                className={`chip ${categoryFilter === cat ? 'active' : ''}`}
                onClick={() => setCategoryFilter(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          {boardError && <div className="error-banner">{boardError}</div>}

          {boardLoading ? (
            <div className="loading-state">
              <div className="spinner" />
              Syncing masked campus reports…
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="empty-state">
              <Lock size={28} color="#64748b" />
              No masked found items match this filter yet.
            </div>
          ) : (
            <div className="cards-grid">
              {filteredItems.map((item) => (
                <article key={item.id} className="glass-card">
                  <div className="card-body">
                    <span className={`badge ${categoryClass(item.category)}`}>{item.category}</span>
                    <h3 className="card-title">{item.publicTitle}</h3>
                    <div className="meta-row">
                      <span>
                        <MapPin size={14} /> {item.campusLocation}
                      </span>
                      <span>
                        <Activity size={14} /> {formatTime(item.createdAt)}
                      </span>
                    </div>
                    <div className="privacy-lock">
                      <div className="lock-icon">
                        <Lock size={20} />
                      </div>
                      <strong>Privacy Shield Locked</strong>
                      <p>
                        Photo, serial details &amp; finder identity encrypted until ownership
                        challenge is passed.
                      </p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}

          <div className="cta-strip">
            <p>
              <strong>Lost something similar?</strong> Submit a private report and let MobileNetV2 +
              NLP hunt for a sealed match.
            </p>
            <button type="button" className="btn btn-primary" onClick={goToReportLost}>
              Lost Something Similar? Submit Private Report
            </button>
          </div>
        </section>
      )}

      {tab === 'report' && (
        <section className="panel">
          <div className="panel-toolbar">
            <div>
              <h2 className="section-title">Smart Submission Studio</h2>
              <p className="section-sub">
                Private details never hit the public board — they feed the neural matcher only.
              </p>
            </div>
          </div>

          <div className="studio-card">
            <div className="segmented" role="tablist" aria-label="Report type">
              <button
                type="button"
                className={`segment lost ${reportType === 'LOST' ? 'active' : ''}`}
                onClick={() => setReportType('LOST')}
              >
                <KeyRound size={16} /> Report Lost Item
              </button>
              <button
                type="button"
                className={`segment found ${reportType === 'FOUND' ? 'active' : ''}`}
                onClick={() => setReportType('FOUND')}
              >
                <CheckCircle2 size={16} /> Report Found Item
              </button>
            </div>

            {submitError && <div className="error-banner">{submitError}</div>}
            {submitSuccess && (
              <div className="success-banner">
                <div>
                  <strong>{submitSuccess.message}</strong>
                  <div>Item ID: {submitSuccess.itemId}</div>
                </div>
                <button
                  type="button"
                  className="btn btn-emerald"
                  onClick={() => {
                    setTab('matches')
                    if (matchEmail) scanMatches(matchEmail)
                  }}
                >
                  Jump to My AI Matches
                </button>
              </div>
            )}

            <form onSubmit={handleSubmitReport}>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="reporterName">Reporter Name</label>
                  <input
                    id="reporterName"
                    required
                    value={form.reporterName}
                    onChange={(e) => updateForm('reporterName', e.target.value)}
                    placeholder="Alex Rivera"
                  />
                </div>
                <div className="field">
                  <label htmlFor="reporterEmail">Student / Campus Email</label>
                  <input
                    id="reporterEmail"
                    type="email"
                    required
                    value={form.reporterEmail}
                    onChange={(e) => updateForm('reporterEmail', e.target.value)}
                    placeholder="alex@campus.edu"
                  />
                </div>

                <div className="field">
                  <label htmlFor="category">Category</label>
                  <select
                    id="category"
                    value={form.category}
                    onChange={(e) => updateForm('category', e.target.value)}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="campusLocation">Campus Location</label>
                  <select
                    id="campusLocation"
                    value={form.campusLocation}
                    onChange={(e) => updateForm('campusLocation', e.target.value)}
                  >
                    {LOCATIONS.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>

                {form.campusLocation === 'Custom…' && (
                  <div className="field full">
                    <label htmlFor="customLocation">Custom Location</label>
                    <input
                      id="customLocation"
                      required
                      value={form.customLocation}
                      onChange={(e) => updateForm('customLocation', e.target.value)}
                      placeholder="e.g., North Gate Parking"
                    />
                  </div>
                )}

                <div className="field full">
                  <label htmlFor="publicTitle">Public Title</label>
                  <input
                    id="publicTitle"
                    required
                    value={form.publicTitle}
                    onChange={(e) => updateForm('publicTitle', e.target.value)}
                    placeholder="Black Wireless Earbuds"
                  />
                  <span className="hint">
                    <BookOpen size={13} /> Safe generic title shown publicly, e.g., &quot;Black
                    Wireless Earbuds&quot;
                  </span>
                </div>

                <div className="field full">
                  <label htmlFor="privateDescription">Private Description</label>
                  <textarea
                    id="privateDescription"
                    required
                    value={form.privateDescription}
                    onChange={(e) => updateForm('privateDescription', e.target.value)}
                    placeholder="Unique marks, case color, serial fragments, sticker details…"
                  />
                  <span className="hint">
                    <Lock size={13} /> Hidden from public board — used exclusively by MobileNetV2 +
                    NLP AI to find your match
                  </span>
                </div>

                <label
                  className={`upload-zone ${dragging ? 'dragging' : ''}`}
                  onDragOver={(e) => {
                    e.preventDefault()
                    setDragging(true)
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault()
                    setDragging(false)
                    acceptImage(e.dataTransfer.files?.[0])
                  }}
                >
                  <Upload size={28} color="#67e8f9" />
                  <div style={{ marginTop: 10, fontWeight: 600 }}>
                    Drag &amp; drop image, or click to upload
                  </div>
                  <div style={{ color: '#64748b', fontSize: '0.8rem', marginTop: 4 }}>
                    Optional · JPG/PNG · feeds visual embeddings
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => acceptImage(e.target.files?.[0])}
                  />
                  {imagePreview && (
                    <div className="upload-preview">
                      <img src={imagePreview} alt="Upload preview" />
                    </div>
                  )}
                </label>

                {reportType === 'FOUND' && (
                  <div className="challenge-box">
                    <h3>
                      <ShieldCheck size={18} /> Ownership Challenge Setup
                    </h3>
                    <div className="field">
                      <label htmlFor="securityQuestion">Security Question</label>
                      <input
                        id="securityQuestion"
                        required
                        value={form.securityQuestion}
                        onChange={(e) => updateForm('securityQuestion', e.target.value)}
                        placeholder="What sticker or wallpaper is on the device?"
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="securityAnswer">Secret Answer</label>
                      <input
                        id="securityAnswer"
                        required
                        value={form.securityAnswer}
                        onChange={(e) => updateForm('securityAnswer', e.target.value)}
                        placeholder="Only the true owner should know"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="form-actions">
                <button type="submit" className="btn btn-primary" disabled={submitLoading}>
                  {submitLoading ? (
                    <>
                      <span className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} />
                      Securing report…
                    </>
                  ) : (
                    <>
                      <Cpu size={16} /> Submit Secure Report
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </section>
      )}

      {tab === 'matches' && (
        <section className="panel">
          <div className="panel-toolbar">
            <div>
              <h2 className="section-title">My AI Matches &amp; Verification Center</h2>
              <p className="section-sub">
                Scan neural scores, pass the ownership challenge, then unlock finder contact.
              </p>
            </div>
          </div>

          <div className="lookup-bar">
            <div className="search-box">
              <Mail size={16} color="#64748b" />
              <input
                type="email"
                value={matchEmail}
                onChange={(e) => setMatchEmail(e.target.value)}
                placeholder="Campus email used on your LOST report"
                aria-label="Match lookup email"
              />
            </div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => scanMatches()}
              disabled={matchLoading}
            >
              {matchLoading ? (
                <>
                  <span className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} />
                  Scanning…
                </>
              ) : (
                <>
                  <Radar size={16} /> Scan Neural Matches
                </>
              )}
            </button>
          </div>

          {matchError && matches.length === 0 && (
            <div className="error-banner">{matchError}</div>
          )}
          {matchError && matches.length > 0 && (
            <div className="error-banner">{matchError}</div>
          )}

          {matchLoading ? (
            <div className="loading-state">
              <div className="spinner" />
              Querying AI match graph…
            </div>
          ) : matches.length === 0 ? (
            <div className="empty-state">
              <Radar size={28} color="#64748b" />
              Enter your email and scan to surface confidence-ranked matches.
            </div>
          ) : (
            <div className="match-list">
              {matches.map((m) => {
                const pct = Number(m.confidencePercent ?? Math.round((m.finalScore || 0) * 100))
                const verified = String(m.verificationStatus || '').toUpperCase() === 'VERIFIED'
                return (
                  <article key={m.matchId} className="glass-card match-card">
                    <div className="match-header">
                      <div className="score-meter">
                        <div className="score-ring" style={{ '--pct': pct }}>
                          <span>{pct}%</span>
                        </div>
                        <div>
                          <div style={{ fontWeight: 700, fontFamily: 'var(--font-display)' }}>
                            {pct}% Match
                          </div>
                          <div className="meta-row" style={{ marginBottom: 0 }}>
                            <span>
                              <MapPin size={14} /> {m.campusLocation}
                            </span>
                          </div>
                        </div>
                      </div>
                      <span className={`badge ${verified ? 'verified' : 'pending'}`}>
                        {verified ? 'VERIFIED' : 'PENDING'}
                      </span>
                    </div>

                    <div className="match-titles">
                      <div>
                        <span>Lost · </span>
                        <strong>{m.lostItemTitle}</strong>
                      </div>
                      <div>
                        <span>Found · </span>
                        <strong>{m.foundItemTitle}</strong>
                      </div>
                    </div>

                    {!verified && (
                      <div className="verify-panel">
                        <h4>Ownership Verification Challenge</h4>
                        <p>{m.securityQuestion || 'Describe a unique mark on this item.'}</p>
                        <div className="verify-row">
                          <input
                            value={answers[m.matchId] || ''}
                            onChange={(e) =>
                              setAnswers((prev) => ({ ...prev, [m.matchId]: e.target.value }))
                            }
                            placeholder="Your answer"
                          />
                          <button
                            type="button"
                            className="btn btn-amber"
                            disabled={verifyLoading[m.matchId]}
                            onClick={() => verifyMatch(m.matchId)}
                          >
                            {verifyLoading[m.matchId] ? 'Verifying…' : 'Verify & Unlock Contact'}
                          </button>
                        </div>
                        {verifyMessages[m.matchId] && (
                          <p style={{ marginTop: 10, marginBottom: 0 }}>{verifyMessages[m.matchId]}</p>
                        )}
                      </div>
                    )}

                    {verified && (
                      <div className="verified-access">
                        <h4>
                          <CheckCircle2 size={18} /> Verified Owner Access Card
                        </h4>
                        <div className="contact-grid">
                          <div className="contact-row">
                            <div>
                              <span className="label">Finder Name</span>
                              <strong>
                                <UserRound size={14} style={{ verticalAlign: -2, marginRight: 6 }} />
                                {m.finderName || '—'}
                              </strong>
                            </div>
                          </div>
                          <div className="contact-row">
                            <div>
                              <span className="label">Finder Email</span>
                              <strong>{m.finderEmail || '—'}</strong>
                            </div>
                            {m.finderEmail && (
                              <div className="contact-actions">
                                <button
                                  type="button"
                                  className="btn btn-ghost"
                                  onClick={() => copyEmail(m.finderEmail, m.matchId)}
                                >
                                  <Copy size={14} />
                                  {copiedId === m.matchId ? 'Copied' : 'Copy Email'}
                                </button>
                                <a className="btn btn-emerald" href={`mailto:${m.finderEmail}`}>
                                  <Mail size={14} /> Mailto
                                </a>
                              </div>
                            )}
                          </div>
                          <div className="contact-row">
                            <div>
                              <span className="label">Private Description</span>
                              <div>{m.privateDescription || 'Unlocked after verification.'}</div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </article>
                )
              })}
            </div>
          )}
        </section>
      )}
    </div>
  )
}

export default App
