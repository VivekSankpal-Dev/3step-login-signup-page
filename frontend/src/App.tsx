import { useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import "./App.css";

const API = "http://localhost:3000";

type DocType = "PROFILE_IMAGE" | "IDENTITY_PROOF" | "ADDRESS_PROOF";

type DocumentItem = {
  id: string;
  type: DocType;
  fileName: string;
  mimeType: string;
  fileSize: number;
};

type User = {
  id: string;
  fullName: string;
  email: string;
  mobile: string;
  address: string;
  dateOfBirth: string;
  gender: string;
  isVerified: boolean;
  documents?: DocumentItem[];
};

type Page = "register" | "upload" | "otp" | "login" | "dashboard";

type FormData = {
  fullName: string;
  email: string;
  mobile: string;
  address: string;
  dateOfBirth: string;
  gender: string;
  password: string;
  confirmPassword: string;
};

async function apiRequest(path: string, options: RequestInit = {}) {
  const response = await fetch(`${API}${path}`, options);
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      Array.isArray(data.message)
        ? data.message.join(", ")
        : data.message || "Something went wrong",
    );
  }

  return data;
}

function App() {
  const [page, setPage] = useState<Page>("register");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const [registrationToken, setRegistrationToken] = useState("");
  const [user, setUser] = useState<User | null>(null);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [documentLoading, setDocumentLoading] = useState<DocType | null>(null);
  const [otp, setOtp] = useState("");
  const [bio, setBio] = useState("");

  const [form, setForm] = useState<FormData>({
    fullName: "",
    email: "",
    mobile: "",
    address: "",
    dateOfBirth: "",
    gender: "OTHER",
    password: "",
    confirmPassword: "",
  });

  const [files, setFiles] = useState<Record<DocType, File | null>>({
    PROFILE_IMAGE: null,
    IDENTITY_PROOF: null,
    ADDRESS_PROOF: null,
  });

  function updateForm(
    e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function showError(err: unknown) {
    setError(err instanceof Error ? err.message : "Something went wrong");
    setMessage("");
  }

  function clearAlerts() {
    setError("");
    setMessage("");
  }

  async function register(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    clearAlerts();

    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    if (form.password.length < 8) {
      setError("Password must contain at least 8 characters");
      return;
    }

    const normalizedMobile = form.mobile.replace(/[\s-]/g, "");

    const mobileRegex = /^(?:\+91)?[6-9][0-9]{9}$/;

    if (!mobileRegex.test(normalizedMobile)) {
      setError(
        "Enter a valid Indian mobile number, e.g. +919876543210 or 9876543210",
      );
      return;
    }

    setLoading(true);

    try {
      const data = await apiRequest("/auth/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...form,
          mobile: normalizedMobile,
          email: form.email.trim().toLowerCase(),
        }),
      });

      if (!data.registrationToken) {
        throw new Error("Registration token was not returned by the server.");
      }

      setEmail(form.email.trim().toLowerCase());
      setRegistrationToken(data.registrationToken);
      setPage("upload");
      setMessage(
        "Personal information saved. Upload all three required documents.",
      );
    } catch (err) {
      showError(err);
    } finally {
      setLoading(false);
    }
  }

  function selectFile(type: DocType, file: File | null) {
    clearAlerts();

    if (!file) return;

    const allowed =
      type === "PROFILE_IMAGE"
        ? ["image/jpeg", "image/png"]
        : ["image/jpeg", "image/png", "application/pdf"];

    if (!allowed.includes(file.type)) {
      setError(
        type === "PROFILE_IMAGE"
          ? "Profile image must be JPG or PNG."
          : "Only JPG, PNG and PDF files are allowed.",
      );
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Each file must be 5 MB or smaller.");
      return;
    }

    setFiles((previous) => ({
      ...previous,
      [type]: file,
    }));
  }

  async function uploadAndSendOtp() {
    clearAlerts();

    const required: DocType[] = [
      "PROFILE_IMAGE",
      "IDENTITY_PROOF",
      "ADDRESS_PROOF",
    ];

    const missing = required.filter((type) => !files[type]);

    if (missing.length) {
      setError(
        "Please select your profile image, identity proof and address proof.",
      );
      return;
    }

    if (!registrationToken) {
      setError("Registration session expired. Please register again.");
      return;
    }

    setLoading(true);

    try {
      for (const type of required) {
        const body = new FormData();

        body.append("type", type);
        body.append("file", files[type] as File);

        await apiRequest("/auth/documents", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${registrationToken}`,
          },
          body,
        });
      }

      await apiRequest("/auth/registration/bio", {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${registrationToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ bio: bio.trim() }),
      });

      await apiRequest("/auth/send-otp", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${registrationToken}`,
        },
      });

      setPage("otp");
      setMessage(
        `A 6-digit OTP has been sent to ${email}. It expires in 5 minutes.`,
      );
    } catch (err) {
      showError(err);
    } finally {
      setLoading(false);
    }
  }

  async function verifyOtp(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    clearAlerts();

    if (!/^[0-9]{6}$/.test(otp)) {
      setError("Please enter a valid 6-digit OTP.");
      return;
    }

    setLoading(true);

    try {
      await apiRequest("/auth/verify-otp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          otp,
        }),
      });

      setRegistrationToken("");
      setPage("login");
      setMessage(
        "Email verified successfully. Your account is active. Please login.",
      );
    } catch (err) {
      showError(err);
    } finally {
      setLoading(false);
    }
  }

  async function resendOtp() {
    clearAlerts();
    setLoading(true);

    try {
      await apiRequest("/auth/resend-otp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
        }),
      });

      setOtp("");
      setMessage(
        "A new OTP has been sent. The previous OTP is no longer valid.",
      );
    } catch (err) {
      showError(err);
    } finally {
      setLoading(false);
    }
  }

  async function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    clearAlerts();
    setLoading(true);

    try {
      const loginEmail = (form.email || email).trim().toLowerCase();

      const data = await apiRequest("/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: loginEmail,
          password: form.password,
        }),
      });

      const token = data.accessToken;

      if (!token) {
        throw new Error("Server did not return an access token.");
      }

      const profile = await apiRequest("/auth/profile", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      localStorage.setItem("task01_access_token", token);

      setUser(profile.user);
      setDocuments(profile.user.documents || []);

      setPage("dashboard");
      setMessage("Login successful.");
    } catch (err) {
      showError(err);
    } finally {
      setLoading(false);
    }
  }

  function logout() {
    localStorage.removeItem("task01_access_token");

    setUser(null);
    setDocuments([]);

    setPage("login");
    setMessage("You have been logged out.");
    setError("");
  }

  const fileLabel = (type: DocType) => files[type]?.name || "No file selected";
  async function refreshDashboardProfile() {
    const token = localStorage.getItem("task01_access_token");

    if (!token) {
      throw new Error("Session expired. Please login again.");
    }

    const profile = await apiRequest("/auth/profile", {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    setUser(profile.user);
    setDocuments(profile.user.documents || []);
  }
  async function uploadDashboardDocument(type: DocType, file: File) {
    clearAlerts();

    const allowed =
      type === "PROFILE_IMAGE"
        ? ["image/jpeg", "image/png"]
        : ["image/jpeg", "image/png", "application/pdf"];

    if (!allowed.includes(file.type)) {
      setError(
        type === "PROFILE_IMAGE"
          ? "Profile image must be JPG or PNG."
          : "Only JPG, PNG and PDF files are allowed.",
      );
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("File must be 5 MB or smaller.");
      return;
    }

    const token = localStorage.getItem("task01_access_token");

    if (!token) {
      setError("Session expired. Please login again.");
      return;
    }

    setDocumentLoading(type);

    try {
      const body = new FormData();
      body.append("type", type);
      body.append("file", file);

      await apiRequest("/auth/dashboard/documents", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body,
      });

      await refreshDashboardProfile();
      setMessage("Document uploaded successfully.");
    } catch (err) {
      showError(err);
    } finally {
      setDocumentLoading(null);
    }
  }
  async function deleteDashboardDocument(documentId: string) {
    clearAlerts();

    const token = localStorage.getItem("task01_access_token");

    if (!token) {
      setError("Session expired. Please login again.");
      return;
    }

    const document = documents.find((doc) => doc.id === documentId);

    if (!document) {
      setError("Document not found.");
      return;
    }

    if (
      !window.confirm(`Are you sure you want to delete ${document.fileName}?`)
    ) {
      return;
    }

    setDocumentLoading(document.type);

    try {
      await apiRequest(`/auth/documents/${documentId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      await refreshDashboardProfile();
      setMessage("Document deleted successfully.");
    } catch (err) {
      showError(err);
    } finally {
      setDocumentLoading(null);
    }
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand">
          <span className="brand-icon">T</span> TaskFlow
        </div>

        <span className="topbar-caption">Secure Signup &amp; Login System</span>
      </header>

      <section className="main-content">
        <div className="intro">
          <span className="eyebrow">TASK 01 · AUTHENTICATION</span>

          <h1>
            Welcome to your
            <br />
            <span>secure workspace.</span>
          </h1>

          <p>
            Create your account, verify your email and manage your profile
            securely.
          </p>

          <div className="feature-list">
            <div>✓ Secure password encryption</div>
            <div>✓ Email OTP verification</div>
            <div>✓ JWT protected dashboard</div>
            <div>✓ Profile and document uploads</div>
          </div>
        </div>

        <div className="auth-card">
          {page !== "dashboard" && page !== "otp" && page !== "upload" && (
            <div className="tabs">
              <button
                type="button"
                className={page === "register" ? "active" : ""}
                onClick={() => {
                  setPage("register");
                  clearAlerts();
                }}
              >
                Sign up
              </button>

              <button
                type="button"
                className={page === "login" ? "active" : ""}
                onClick={() => {
                  setPage("login");
                  clearAlerts();
                }}
              >
                Login
              </button>
            </div>
          )}

          {error && <div className="alert error">{error}</div>}
          {message && <div className="alert success">{message}</div>}

          {page === "register" && (
            <>
              <div className="card-heading">
                <h2>Create your account</h2>
                <p>Step 1 of 3 · Personal information</p>
              </div>

              <div className="step-indicator">
                <span className="current">01 Personal info</span>
                <span>02 Documents</span>
                <span>03 Email OTP</span>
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
                      maxLength={100}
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
                      type="tel"
                      value={form.mobile}
                      onChange={updateForm}
                      required
                      pattern="(?:\+91)?[6-9][0-9]{9}"
                      title="Enter a valid Indian mobile number, e.g. +919876543210 or 9876543210"
                      placeholder="+919876543210"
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
                      max={new Date().toISOString().slice(0, 10)}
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

                  <label className="full-width">
                    Full address
                    <textarea
                      name="address"
                      value={form.address}
                      onChange={updateForm}
                      required
                      maxLength={300}
                      rows={2}
                      placeholder="House no., street, city, state, PIN code"
                    />
                  </label>

                  <label>
                    Password
                    <input
                      name="password"
                      type="password"
                      value={form.password}
                      onChange={updateForm}
                      required
                      minLength={8}
                      maxLength={50}
                      placeholder="Minimum 8 characters"
                    />
                  </label>

                  <label>
                    Confirm password
                    <input
                      name="confirmPassword"
                      type="password"
                      value={form.confirmPassword}
                      onChange={updateForm}
                      required
                      minLength={8}
                      placeholder="Re-enter password"
                    />
                  </label>
                </div>

                <div className="password-strength">
                  <span>Password strength:</span>{" "}
                  {form.password.length < 8
                    ? "Weak"
                    : /[A-Z]/.test(form.password) &&
                        /[0-9]/.test(form.password) &&
                        /[^A-Za-z0-9]/.test(form.password)
                      ? "Strong"
                      : "Medium"}
                </div>

                <button className="primary-button" disabled={loading}>
                  {loading ? "Saving..." : "Continue to documents →"}
                </button>
              </form>

              <p className="switch-text">
                Already registered?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setPage("login");
                    clearAlerts();
                  }}
                >
                  Login
                </button>
              </p>
            </>
          )}

          {page === "upload" && (
            <>
              <div className="card-heading">
                <h2>Profile &amp; document upload</h2>
                <p>
                  Step 2 of 3 · All documents are required (maximum 5 MB each).
                </p>
              </div>

              <div className="step-indicator">
                <span>01 Personal info ✓</span>
                <span className="current">02 Documents</span>
                <span>03 Email OTP</span>
              </div>

              <div className="upload-section">
                <label>
                  Bio (optional)
                  <textarea
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    maxLength={300}
                    rows={3}
                    placeholder="Tell us a little about yourself"
                  />
                </label>
                <small>{bio.length}/300</small>

                <label>
                  Profile image (JPG / PNG)
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                    onChange={(e) =>
                      selectFile("PROFILE_IMAGE", e.target.files?.[0] || null)
                    }
                  />
                </label>

                <small>{fileLabel("PROFILE_IMAGE")}</small>

                {files.PROFILE_IMAGE && (
                  <button
                    type="button"
                    className="text-button"
                    onClick={() =>
                      setFiles((old) => ({
                        ...old,
                        PROFILE_IMAGE: null,
                      }))
                    }
                  >
                    Remove profile image
                  </button>
                )}

                <label>
                  Identity proof (PDF / JPG / PNG)
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                    onChange={(e) =>
                      selectFile("IDENTITY_PROOF", e.target.files?.[0] || null)
                    }
                  />
                </label>

                <small>{fileLabel("IDENTITY_PROOF")}</small>

                {files.IDENTITY_PROOF && (
                  <button
                    type="button"
                    className="text-button"
                    onClick={() =>
                      setFiles((old) => ({
                        ...old,
                        IDENTITY_PROOF: null,
                      }))
                    }
                  >
                    Remove identity proof
                  </button>
                )}

                <label>
                  Address proof (PDF / JPG / PNG)
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                    onChange={(e) =>
                      selectFile("ADDRESS_PROOF", e.target.files?.[0] || null)
                    }
                  />
                </label>

                <small>{fileLabel("ADDRESS_PROOF")}</small>

                {files.ADDRESS_PROOF && (
                  <button
                    type="button"
                    className="text-button"
                    onClick={() =>
                      setFiles((old) => ({
                        ...old,
                        ADDRESS_PROOF: null,
                      }))
                    }
                  >
                    Remove address proof
                  </button>
                )}
              </div>

              <button
                type="button"
                className="primary-button"
                disabled={loading}
                onClick={uploadAndSendOtp}
              >
                {loading
                  ? "Uploading & sending OTP..."
                  : "Upload documents & send OTP →"}
              </button>

              <button
                type="button"
                className="text-button"
                onClick={() => {
                  setPage("register");
                  clearAlerts();
                }}
              >
                ← Back to personal information
              </button>
            </>
          )}

          {page === "otp" && (
            <>
              <div className="card-heading">
                <div className="otp-icon">✉</div>
                <h2>Verify your email</h2>
                <p>
                  Step 3 of 3 · Enter the 6-digit OTP sent to{" "}
                  <strong>{email}</strong>.
                </p>
              </div>

              <form onSubmit={verifyOtp}>
                <label>
                  Email OTP
                  <input
                    className="otp-input"
                    value={otp}
                    onChange={(e) =>
                      setOtp(e.target.value.replace(/[^0-9]/g, "").slice(0, 6))
                    }
                    required
                    minLength={6}
                    maxLength={6}
                    inputMode="numeric"
                    placeholder="000000"
                  />
                </label>

                <button className="primary-button" disabled={loading}>
                  {loading ? "Verifying..." : "Verify OTP & activate account →"}
                </button>
              </form>

              <button
                type="button"
                className="text-button"
                onClick={resendOtp}
                disabled={loading}
              >
                Resend OTP
              </button>
            </>
          )}

          {page === "login" && (
            <>
              <div className="card-heading">
                <h2>Welcome back</h2>
                <p>Login with your verified email and password.</p>
              </div>

              <form onSubmit={login}>
                <label>
                  Email address
                  <input
                    type="email"
                    name="email"
                    value={form.email || email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setForm((old) => ({
                        ...old,
                        email: e.target.value,
                      }));
                    }}
                    required
                    placeholder="you@example.com"
                  />
                </label>

                <label>
                  Password
                  <input
                    type="password"
                    name="password"
                    value={form.password}
                    onChange={updateForm}
                    required
                    placeholder="Enter your password"
                  />
                </label>

                <button className="primary-button" disabled={loading}>
                  {loading ? "Logging in..." : "Login →"}
                </button>
              </form>

              <p className="switch-text">
                New here?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setPage("register");
                    clearAlerts();
                  }}
                >
                  Create an account
                </button>
              </p>
            </>
          )}

{page === "dashboard" && user && (
  <div className="admin-dashboard">
    {/* Sidebar */}
    <aside className="dashboard-sidebar">
      <div className="sidebar-brand">
        <span className="brand-icon">T</span>
        <span>TaskFlow</span>
      </div>

      <div className="sidebar-menu">
        <span className="sidebar-label">MAIN MENU</span>

        <a href="#overview" className="sidebar-link active">
          <span>▦</span> Overview
        </a>

        <a href="#personal-details" className="sidebar-link">
          <span>♙</span> Personal Details
        </a>

        <a href="#documents" className="sidebar-link">
          <span>▤</span> My Documents
        </a>
      </div>

      <div className="sidebar-bottom">
        <div className="sidebar-user">
          <div className="sidebar-avatar">
            {user.fullName.charAt(0).toUpperCase()}
          </div>
          <div>
            <strong>{user.fullName}</strong>
            <span>{user.email}</span>
          </div>
        </div>

        <button
          type="button"
          className="sidebar-logout"
          onClick={logout}
        >
          ↪ Logout
        </button>
      </div>
    </aside>

    {/* Main Content */}
    <div className="dashboard-main">
      {/* Topbar */}
      <header className="dashboard-topbar">
        <div>
          <span className="topbar-label">ACCOUNT MANAGEMENT</span>
          <h2>My Dashboard</h2>
        </div>

        <div className="topbar-profile">
          <div className="topbar-avatar">
            {user.fullName.charAt(0).toUpperCase()}
          </div>
          <div>
            <strong>{user.fullName}</strong>
            <span>Account User</span>
          </div>
        </div>
      </header>

      {/* Overview */}
      <section id="overview" className="dashboard-content">
        <div className="welcome-section">
          <div>
            <span className="eyebrow">WELCOME BACK</span>
            <h1>Hello, {user.fullName}!</h1>
            <p>Here is your account overview.</p>
          </div>

          <span className="welcome-status">
            {user.isVerified ? "✓ Verified Account" : "Not Verified"}
          </span>
        </div>

        {/* Statistics */}
        <div className="dashboard-stats">
          <div className="stat-card">
            <div className="stat-icon blue">♙</div>
            <div>
              <span>Account Status</span>
              <strong>{user.isVerified ? "Active" : "Pending"}</strong>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon green">✓</div>
            <div>
              <span>Email Verification</span>
              <strong>{user.isVerified ? "Verified" : "Pending"}</strong>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon purple">▤</div>
            <div>
              <span>Uploaded Documents</span>
              <strong>{documents.length} / 3</strong>
            </div>
          </div>
        </div>

        {/* Personal Details */}
        <section
          id="personal-details"
          className="dashboard-panel"
        >
          <div className="panel-heading">
            <div>
              <span className="eyebrow">YOUR INFORMATION</span>
              <h3>Personal Details</h3>
            </div>
            <span className="panel-badge">Profile</span>
          </div>

          <div className="profile-overview">
            <div className="large-avatar">
              {user.fullName.charAt(0).toUpperCase()}
            </div>

            <div>
              <h3>{user.fullName}</h3>
              <p>{user.email}</p>
              <span className="verified">
                {user.isVerified ? "✓ Email verified" : "Email not verified"}
              </span>
            </div>
          </div>

          <div className="profile-details">
            <div>
              <span>Full Name</span>
              <strong>{user.fullName || "Not available"}</strong>
            </div>

            <div>
              <span>Email Address</span>
              <strong>{user.email || "Not available"}</strong>
            </div>

            <div>
              <span>Mobile Number</span>
              <strong>{user.mobile || "Not available"}</strong>
            </div>

            <div>
              <span>Date of Birth</span>
              <strong>
                {user.dateOfBirth
                  ? user.dateOfBirth.slice(0, 10)
                  : "Not available"}
              </strong>
            </div>

            <div>
              <span>Gender</span>
              <strong>{user.gender || "Not available"}</strong>
            </div>

            <div>
              <span>Address</span>
              <strong>{user.address || "Not available"}</strong>
            </div>
          </div>
        </section>

        {/* Document Management */}
        <section id="documents" className="dashboard-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">YOUR FILES</span>
              <h3>Document Management</h3>
              <p>Upload, replace or remove your documents.</p>
            </div>

            <span className="panel-badge">
              {documents.length} / 3 Uploaded
            </span>
          </div>

          <div className="document-list">
            {(
              [
                "PROFILE_IMAGE",
                "IDENTITY_PROOF",
                "ADDRESS_PROOF",
              ] as DocType[]
            ).map((type) => {
              const doc = documents.find((item) => item.type === type);
              const isProfileImage = type === "PROFILE_IMAGE";
              const isLoading = documentLoading === type;

              const title = type.replaceAll("_", " ");

              return (
                <div className="document-row" key={type}>
                  <div className="document-info">
                    <div className="document-icon">
                      {isProfileImage ? "▣" : "▤"}
                    </div>

                    <div>
                      <span>{title}</span>
                      <strong>
                        {doc ? doc.fileName : "No document uploaded"}
                      </strong>
                      <small>
                        {doc ? "Document uploaded" : "Upload required"}
                      </small>
                    </div>
                  </div>

                  <div className="document-actions">
                    <label className="text-button upload-button">
                      {isLoading
                        ? "Uploading..."
                        : doc
                          ? "Replace"
                          : "Upload"}

                      <input
                        type="file"
                        accept={
                          isProfileImage
                            ? ".jpg,.jpeg,.png,image/jpeg,image/png"
                            : ".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                        }
                        hidden
                        disabled={isLoading}
                        onChange={(e) => {
                          const file = e.target.files?.[0];

                          if (file) {
                            void uploadDashboardDocument(type, file);
                          }

                          e.target.value = "";
                        }}
                      />
                    </label>

                    {doc && (
                      <button
                        type="button"
                        className="text-button delete-button"
                        disabled={isLoading}
                        onClick={() => deleteDashboardDocument(doc.id)}
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              );
})}
          </div>
        </section>
      </section>

      <footer className="dashboard-footer">
        © 2026 TaskFlow · Secure Account Management
      </footer>
    </div>
  </div>
)}

        </div>
      </section>
    </main>
  );
}

export default App;