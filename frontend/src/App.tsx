
import { useState } from 'react'
import './App.css'

const API = 'http://localhost:3000'

type Document = {
  id: string
  type: 'PROFILE_IMAGE' | 'IDENTITY_PROOF' | 'ADDRESS_PROOF'
  fileName: string
  mimeType: string
  fileSize: number
}

type User = {
  id: string
  fullName: string
  email: string
  mobile: string
  dateOfBirth: string
  gender: string
  bio?: string | null
  isVerified: boolean
  documents?: Document[]
}

async function apiRequest(path: string, options: RequestInit = {}) {
  const response = await fetch(`${API}${path}`, options)
  const data = await response.json().catch(() => ({}))

  if (!response.ok) {
    throw new Error(
      Array.isArray(data.message)
        ? data.message.join(', ')
        : data.message || 'Something went wrong',
    )
  }

  return data
}

function App() {
  const [page, setPage] = useState<'register' | 'otp' | 'login' | 'dashboard'>('register')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [email, setEmail] = useState('')
  const [token, setToken] = useState('')
  const [user, setUser] = useState<User | null>(null)
  const [documents, setDocuments] = useState<Document[]>([])

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    mobile: '',
    dateOfBirth: '',
    gender: 'OTHER',
    password: '',
    confirmPassword: '',
  })

  const [otp, setOtp] = useState('')
  const [files, setFiles] = useState({
    PROFILE_IMAGE: null as File | null,
    IDENTITY_PROOF: null as File | null,
    ADDRESS_PROOF: null as File | null,
  })

  const [bio, setBio] = useState('')

  function updateForm(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  function showError(err: unknown) {
    setError(err instanceof Error ? err.message : 'Something went wrong')
    setMessage('')
  }

  function authHeaders() {
    return {
      Authorization: `Bearer ${token}`,
    }
  }

  // =========================
  // REGISTER
  // =========================
  async function register(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setMessage('')

    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match')
      return
    }

    setLoading(true)

    try {
      await apiRequest('/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })

      setEmail(form.email)
      setPage('otp')
      setMessage('Registration successful. Please verify your email OTP.')
    } catch (err) {
      showError(err)
    } finally {
      setLoading(false)
    }
  }

  // =========================
  // VERIFY OTP
  // =========================
  async function verifyOtp(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    setMessage('')

    try {
      await apiRequest('/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, otp }),
      })

      setPage('login')
      setMessage('Email verified successfully. Please login.')
    } catch (err) {
      showError(err)
    } finally {
      setLoading(false)
    }
  }

  // =========================
  // RESEND OTP
  // =========================
  async function resendOtp() {
    setLoading(true)
    setError('')
    setMessage('')

    try {
      await apiRequest('/auth/resend-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })

      setMessage('A new OTP has been requested.')
    } catch (err) {
      showError(err)
    } finally {
      setLoading(false)
    }
  }

  // =========================
  // LOGIN
  // =========================
  async function login(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    setMessage('')

    const loginEmail = email || form.email

    try {
      const data = await apiRequest('/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: loginEmail,
          password: form.password,
        }),
      })

      const accessToken = data.accessToken || data.access_token

      if (!accessToken) {
        throw new Error('Access token was not returned by the server')
      }

      setToken(accessToken)
      localStorage.setItem('task01_access_token', accessToken)

      const profile = await apiRequest('/auth/profile', {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      })

      setUser(profile.user)
      setBio(profile.user.bio || '')
      setDocuments(profile.user.documents || [])
      setPage('dashboard')
      setMessage('Login successful.')
    } catch (err) {
      showError(err)
    } finally {
      setLoading(false)
    }
  }

  // =========================
  // UPLOAD DOCUMENT
  // =========================
  async function uploadDocument(
    type: 'PROFILE_IMAGE' | 'IDENTITY_PROOF' | 'ADDRESS_PROOF',
  ) {
    const file = files[type]

    if (!file) {
      setError(`Please select a file for ${type.replaceAll('_', ' ').toLowerCase()}`)
      return
    }

    const allowed = ['image/jpeg', 'image/png', 'application/pdf']

    if (!allowed.includes(file.type)) {
      setError('Only JPG, PNG and PDF files are allowed')
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('File size must be less than 5 MB')
      return
    }

    if (type === 'PROFILE_IMAGE' && file.type === 'application/pdf') {
      setError('Profile image must be JPG or PNG')
      return
    }

    const body = new FormData()
    body.append('type', type)
    body.append('file', file)

    setLoading(true)
    setError('')
    setMessage('')

    try {
      const data = await apiRequest('/auth/documents', {
        method: 'POST',
        headers: authHeaders(),
        body,
      })

      if (data.document) {
        setDocuments((previous) => [
          ...previous,
          data.document,
        ])
      }

      setMessage(`${type.replaceAll('_', ' ')} uploaded successfully.`)

      setFiles((previous) => ({
        ...previous,
        [type]: null,
      }))
    } catch (err) {
      showError(err)
    } finally {
      setLoading(false)
    }
  }

  // =========================
  // SAVE BIO
  // =========================
  async function saveBio() {
    setLoading(true)
    setError('')
    setMessage('')

    try {
      const data = await apiRequest('/auth/profile', {
        method: 'PATCH',
        headers: {
          ...authHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ bio }),
      })

      setUser(data.user)
      setBio(data.user.bio || '')
      setMessage('Profile bio updated successfully.')
    } catch (err) {
      showError(err)
    } finally {
      setLoading(false)
    }
  }

  // =========================
  // DELETE DOCUMENT
  // =========================
  async function deleteDocument(documentId: string) {
    const confirmed = window.confirm(
      'Are you sure you want to delete this document?',
    )

    if (!confirmed) return

    setLoading(true)
    setError('')
    setMessage('')

    try {
      await apiRequest(`/auth/documents/${documentId}`, {
        method: 'DELETE',
        headers: authHeaders(),
      })

      setDocuments((previous) =>
        previous.filter((document) => document.id !== documentId),
      )

      setMessage('Document deleted successfully.')
    } catch (err) {
      showError(err)
    } finally {
      setLoading(false)
    }
  }

  // =========================
  // LOGOUT
  // =========================
  function logout() {
    localStorage.removeItem('task01_access_token')
    setToken('')
    setUser(null)
    setDocuments([])
    setBio('')
    setPage('login')
    setMessage('You have been logged out.')
    setError('')
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand">
          <span className="brand-icon">T</span> TaskFlow
        </div>
        <span className="topbar-caption">Secure Signup & Login System</span>
      </header>

      <section className="main-content">
        <div className="intro">
          <span className="eyebrow">TASK 01 · AUTHENTICATION</span>
          <h1>
            Welcome to your<br />
            <span>secure workspace.</span>
          </h1>
          <p>
            Create your account, verify your email and manage your profile securely.
          </p>

          <div className="feature-list">
            <div>✓ Secure password encryption</div>
            <div>✓ Email OTP verification</div>
            <div>✓ JWT protected profile</div>
            <div>✓ Document upload support</div>
          </div>
        </div>

        <div className="auth-card">
          {page !== 'dashboard' && (
            <div className="tabs">
              <button
                className={page === 'register' || page === 'otp' ? 'active' : ''}
                onClick={() => {
                  setPage('register')
                  setError('')
                  setMessage('')
                }}
              >
                Sign up
              </button>

              <button
                className={page === 'login' ? 'active' : ''}
                onClick={() => {
                  setPage('login')
                  setError('')
                  setMessage('')
                }}
              >
                Login
              </button>
            </div>
          )}

          {error && <div className="alert error">{error}</div>}
          {message && <div className="alert success">{message}</div>}

          {/* REGISTER */}
          {page === 'register' && (
            <>
              <div className="card-heading">
                <h2>Create your account</h2>
                <p>Enter your personal details to get started.</p>
              </div>

              <div className="step-indicator">
                <span className="current">01 Personal details</span>
                <span>02 Verify email</span>
              </div>

              <form onSubmit={register}>
                <div className="form-grid">
                  <label>
                    Full name
                    <input
                      name="fullName"
                      value={form.fullName}
                      onChange={updateForm}
                      required
                      placeholder="Your full name"
                    />
                  </label>

                  <label>
                    Email address
                    <input
                      name="email"
                      type="email"
                      value={form.email}
                      onChange={updateForm}
                      required
                      placeholder="you@example.com"
                    />
                  </label>

                  <label>
                    Mobile number
                    <input
                      name="mobile"
                      value={form.mobile}
                      onChange={updateForm}
                      required
                      placeholder="+91 9876543210"
                    />
                  </label>

                  <label>
                    Date of birth
                    <input
                      name="dateOfBirth"
                      type="date"
                      value={form.dateOfBirth}
                      onChange={updateForm}
                      required
                    />
                  </label>

                  <label>
                    Gender
                    <select
                      name="gender"
                      value={form.gender}
                      onChange={updateForm}
                    >
                      <option value="OTHER">Other</option>
                      <option value="MALE">Male</option>
                      <option value="FEMALE">Female</option>
                    </select>
                  </label>

                  <div />

                  <label>
                    Password
                    <input
                      name="password"
                      type="password"
                      minLength={8}
                      value={form.password}
                      onChange={updateForm}
                      required
                      placeholder="Minimum 8 characters"
                    />
                  </label>

                  <label>
                    Confirm password
                    <input
                      name="confirmPassword"
                      type="password"
                      minLength={8}
                      value={form.confirmPassword}
                      onChange={updateForm}
                      required
                      placeholder="Re-enter password"
                    />
                  </label>
                </div>

                <button className="primary-button" disabled={loading}>
                  {loading ? 'Please wait...' : 'Create account →'}
                </button>
              </form>

              <p className="switch-text">
                Already have an account?{' '}
                <button onClick={() => setPage('login')}>Login</button>
              </p>
            </>
          )}

          {/* OTP */}
          {page === 'otp' && (
            <>
              <div className="card-heading">
                <div className="otp-icon">✉</div>
                <h2>Verify your email</h2>
                <p>
                  Enter the 6-digit OTP sent to <strong>{email}</strong>.
                </p>
              </div>

              <form onSubmit={verifyOtp}>
                <label>
                  Email OTP
                  <input
                    className="otp-input"
                    value={otp}
                    onChange={(e) =>
                      setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))
                    }
                    required
                    minLength={6}
                    maxLength={6}
                    inputMode="numeric"
                    placeholder="000000"
                  />
                </label>

                <button className="primary-button" disabled={loading}>
                  {loading ? 'Verifying...' : 'Verify email →'}
                </button>
              </form>

              <button
                className="text-button"
                onClick={resendOtp}
                disabled={loading}
              >
                Resend OTP
              </button>
            </>
          )}

          {/* LOGIN */}
          {page === 'login' && (
            <>
              <div className="card-heading">
                <h2>Welcome back</h2>
                <p>Login with your registered email and password.</p>
              </div>

              <form onSubmit={login}>
                <label>
                  Email address
                  <input
                    type="email"
                    value={email || form.email}
                    onChange={(e) => {
                      setEmail(e.target.value)
                      setForm({ ...form, email: e.target.value })
                    }}
                    required
                    placeholder="you@example.com"
                  />
                </label>

                <label>
                  Password
                  <input
                    type="password"
                    value={form.password}
                    onChange={(e) =>
                      setForm({ ...form, password: e.target.value })
                    }
                    required
                    placeholder="Enter your password"
                  />
                </label>

                <button className="primary-button" disabled={loading}>
                  {loading ? 'Logging in...' : 'Login →'}
                </button>
              </form>

              <p className="switch-text">
                New here?{' '}
                <button onClick={() => setPage('register')}>
                  Create an account
                </button>
              </p>
            </>
          )}

          {/* DASHBOARD */}
          {page === 'dashboard' && user && (
            <>
              <div className="dashboard-heading">
                <div>
                  <span className="eyebrow">YOUR ACCOUNT</span>
                  <h2>Dashboard</h2>
                </div>

                <button className="logout-button" onClick={logout}>
                  Logout
                </button>
              </div>

              <div className="profile-card">
                <div className="avatar">
                  {user.fullName?.charAt(0).toUpperCase()}
                </div>

                <div>
                  <strong>{user.fullName}</strong>
                  <p>{user.email}</p>
                  <span className="verified">✓ Email verified</span>
                </div>
              </div>

              <div className="profile-details">
                <div>
                  <span>Mobile</span>
                  <strong>{user.mobile}</strong>
                </div>

                <div>
                  <span>Date of birth</span>
                  <strong>{user.dateOfBirth?.slice(0, 10)}</strong>
                </div>

                <div>
                  <span>Gender</span>
                  <strong>{user.gender}</strong>
                </div>
              </div>

              {/* BIO */}
              <div className="upload-section">
                <h3>Profile Bio</h3>

                <label>
                  Bio
                  <textarea
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    rows={3}
                    maxLength={300}
                    placeholder="Write a short bio..."
                  />
                </label>

                <button
                  className="upload-button"
                  onClick={saveBio}
                  disabled={loading}
                >
                  {loading ? 'Please wait...' : 'Save Bio'}
                </button>
              </div>

              {/* DOCUMENT UPLOAD */}
              <div className="upload-section">
                <h3>Profile & Documents</h3>
                <p>Upload JPG, PNG or PDF files. Maximum size: 5 MB.</p>

                <label>
                  Profile image (JPG / PNG)
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                    onChange={(e) =>
                      setFiles({
                        ...files,
                        PROFILE_IMAGE: e.target.files?.[0] || null,
                      })
                    }
                  />
                </label>

                <button
                  className="upload-button"
                  disabled={loading}
                  onClick={() => uploadDocument('PROFILE_IMAGE')}
                >
                  Upload profile image
                </button>

                <label>
                  Identity proof (JPG / PNG / PDF)
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                    onChange={(e) =>
                      setFiles({
                        ...files,
                        IDENTITY_PROOF: e.target.files?.[0] || null,
                      })
                    }
                  />
                </label>

                <button
                  className="upload-button"
                  disabled={loading}
                  onClick={() => uploadDocument('IDENTITY_PROOF')}
                >
                  Upload identity proof
                </button>

                <label>
                  Address proof (JPG / PNG / PDF)
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                    onChange={(e) =>
                      setFiles({
                        ...files,
                        ADDRESS_PROOF: e.target.files?.[0] || null,
                      })
                    }
                  />
                </label>

                <button
                  className="upload-button"
                  disabled={loading}
                  onClick={() => uploadDocument('ADDRESS_PROOF')}
                >
                  Upload address proof
                </button>
              </div>

              {/* DOCUMENT LIST */}
              <div className="upload-section">
                <h3>Uploaded Documents</h3>

                {documents.length === 0 ? (
                  <p>No documents uploaded yet.</p>
                ) : (
                  documents.map((document) => (
                    <div
                      key={document.id}
                      className="profile-details"
                    >
                      <div>
                        <span>
                          {document.type.replaceAll('_', ' ')}
                        </span>
                        <strong>{document.fileName}</strong>
                      </div>

                      <button
                        className="logout-button"
                        disabled={loading}
                        onClick={() => deleteDocument(document.id)}
                      >
                        Remove
                      </button>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>
      </section>

      <footer>
        © 2026 TaskFlow · Secure Account Management
      </footer>
    </main>
  )
}

export default App
