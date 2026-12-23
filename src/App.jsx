import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ExternalLink, KeyRound, LogOut, Moon, Search, ShieldCheck, Sun, Trash2, User, UserPlus } from "lucide-react";
import { supabase } from "./lib/supabase";
import Login from "./components/Login";
import Dashboard from "./components/Dashboard";
import MergePdfTool from "./components/MergePdfTool";
import LabelCropperTool from "./components/LabelCropperTool";
import egLogo from "./assets/eg-logo.png";

const THEME_KEY = "eg_tools_theme";
const EGLABELS_URL = import.meta.env.VITE_EGLABELS_URL || "http://localhost:5174";

export default function App() {
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [allowed, setAllowed] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem(THEME_KEY) || "light");
  const [activeTool, setActiveTool] = useState(null); // null | "cropper" | "merge" | "branding" | "access" | "password"
  const [searchQuery, setSearchQuery] = useState("");
  const [profileOpen, setProfileOpen] = useState(false);
  const [allowedList, setAllowedList] = useState([]);
  const [newEmail, setNewEmail] = useState("");
  const [accessError, setAccessError] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passMsg, setPassMsg] = useState("");
  const profileRef = useRef(null);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    const onDocClick = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const checkAccess = async (email) => {
    if (!email) {
      setAllowed(false);
      setIsOwner(false);
      return;
    }
    const { data, error } = await supabase
      .from("allowed_users")
      .select("email, is_owner")
      .eq("email", email.toLowerCase())
      .maybeSingle();

    if (error || !data) {
      setAllowed(false);
      setIsOwner(false);
    } else {
      setAllowed(true);
      setIsOwner(Boolean(data.is_owner));
    }
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      checkAccess(data.session?.user?.email).finally(() => setAuthLoading(false));
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      checkAccess(nextSession?.user?.email);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  const loadAllowedList = async () => {
    const { data } = await supabase
      .from("allowed_users")
      .select("email, is_owner")
      .order("created_at", { ascending: true });
    if (data) setAllowedList(data);
  };

  useEffect(() => {
    if (activeTool === "access" && isOwner) {
      loadAllowedList();
    }
  }, [activeTool, isOwner]);

  const handleAddEmail = async (e) => {
    e.preventDefault();
    const email = newEmail.trim().toLowerCase();
    if (!email) return;
    setAccessError("");
    const { error } = await supabase.from("allowed_users").insert({ email, is_owner: false });
    if (error) {
      setAccessError(error.message);
    } else {
      setNewEmail("");
      loadAllowedList();
    }
  };

  const handleRemoveEmail = async (email) => {
    await supabase.from("allowed_users").delete().eq("email", email);
    loadAllowedList();
  };

  const handleSetPassword = async (e) => {
    e.preventDefault();
    setPassMsg("");
    if (newPassword.length < 6) {
      setPassMsg("Password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPassMsg("Passwords do not match.");
      return;
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      setPassMsg(error.message);
    } else {
      setNewPassword("");
      setConfirmPassword("");
      setPassMsg("Password updated! You can now sign in with email & password too.");
    }
  };

  const handleLogout = async () => {
    setProfileOpen(false);
    await supabase.auth.signOut();
    setActiveTool(null);
  };

  if (authLoading) {
    return (
      <div className="login-wrap">
        <p style={{ color: "var(--text-muted)" }}>Checking access...</p>
      </div>
    );
  }

  if (!session) {
    return <Login />;
  }

  if (!allowed) {
    return (
      <div className="login-wrap">
        <div className="login-card" style={{ textAlign: "center" }}>
          <h1 style={{ marginBottom: 10 }}>Access Denied</h1>
          <p style={{ color: "var(--text-muted)", fontSize: "0.92rem", marginBottom: 22 }}>
            <strong>{session.user.email}</strong> is not approved yet. Please ask the Owner to grant access.
          </p>
          <button className="btn btn-secondary" style={{ width: "100%" }} onClick={handleLogout}>
            <LogOut size={16} /> Sign Out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <button className="brand" onClick={() => setActiveTool(null)}>
          <div className="brand-badge">
            <img src="/favicon.png" alt="EG" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          </div>
          <span>EG Tools</span>
        </button>

        <div className="topbar-actions" style={{ flex: 1, justifyContent: "flex-end" }}>
          {!activeTool && (
            <div className="search-bar" style={{ maxWidth: 280 }}>
              <Search size={15} style={{ color: "var(--text-muted)", flexShrink: 0 }} />
              <input
                type="text"
                placeholder="Search tools..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          )}

          <div className="profile-wrap" ref={profileRef}>
            <button
              className="profile-btn"
              onClick={() => setProfileOpen((o) => !o)}
              aria-label="Profile menu"
            >
              <User size={18} />
            </button>

            {profileOpen && (
              <div className="profile-menu">
                <div className="profile-email">{session.user.email}</div>

                <button
                  className="profile-item"
                  onClick={() => {
                    setTheme((t) => (t === "dark" ? "light" : "dark"));
                  }}
                >
                  {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
                  <span>{theme === "dark" ? "Light Mode" : "Dark Mode"}</span>
                </button>

                <button
                  className="profile-item"
                  onClick={() => {
                    setProfileOpen(false);
                    setPassMsg("");
                    setActiveTool("password");
                  }}
                >
                  <KeyRound size={16} />
                  <span>Set Password</span>
                </button>

                {isOwner && (
                  <button
                    className="profile-item"
                    onClick={() => {
                      setProfileOpen(false);
                      setActiveTool("access");
                    }}
                  >
                    <ShieldCheck size={16} />
                    <span>Manage Access</span>
                  </button>
                )}

                <button className="profile-item danger" onClick={handleLogout}>
                  <LogOut size={16} />
                  <span>Logout</span>
                </button>
              </div>
            )}
          </div>
        </div>
        </div>
      </header>

      <main className="main-container">
        {!activeTool && <Dashboard searchQuery={searchQuery} onSelectTool={setActiveTool} />}
        {activeTool === "merge" && <MergePdfTool onBack={() => setActiveTool(null)} />}
        {activeTool === "cropper" && <LabelCropperTool onBack={() => setActiveTool(null)} />}
        {activeTool === "branding" && (
          <div>
            <div className="tool-header">
              <div className="tool-header-left">
                <button className="btn btn-secondary" onClick={() => setActiveTool(null)}>
                  <ArrowLeft size={16} /> Back
                </button>
                <div>
                  <h1>Label Branding (QR + Logo)</h1>
                  <p>Existing ElectroGlobal Label Studio (running untouched).</p>
                </div>
              </div>
              <a href={EGLABELS_URL} target="_blank" rel="noreferrer" className="btn btn-secondary">
                <ExternalLink size={16} /> Open in New Tab
              </a>
            </div>
            <div className="panel" style={{ padding: 0, overflow: "hidden", height: "75vh" }}>
              <iframe
                src={EGLABELS_URL}
                title="ElectroGlobal Label Studio"
                style={{ width: "100%", height: "100%", border: "none", background: "#fff" }}
              />
            </div>
          </div>
        )}
        {activeTool === "password" && (
          <div>
            <div className="tool-header">
              <div className="tool-header-left">
                <button className="btn btn-secondary" onClick={() => setActiveTool(null)}>
                  <ArrowLeft size={16} /> Back
                </button>
                <div>
                  <h1>Set Password</h1>
                  <p>Set a password so you can also sign in using Email &amp; Password.</p>
                </div>
              </div>
            </div>
            <div className="panel" style={{ maxWidth: 460 }}>
              {passMsg && (
                <div className="error-box" style={{ color: "var(--text)", borderColor: "var(--border-strong)", background: "var(--primary-soft)" }}>
                  {passMsg}
                </div>
              )}
              <form onSubmit={handleSetPassword}>
                <div className="form-group">
                  <label htmlFor="new-pass">New Password (min 6 characters)</label>
                  <input
                    id="new-pass"
                    type="password"
                    className="input"
                    placeholder="Enter new password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="confirm-pass">Confirm Password</label>
                  <input
                    id="confirm-pass"
                    type="password"
                    className="input"
                    placeholder="Re-enter new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />
                </div>
                <button type="submit" className="btn btn-primary">
                  <KeyRound size={16} /> Save Password
                </button>
              </form>
            </div>
          </div>
        )}
        {activeTool === "access" && isOwner && (
          <div>
            <div className="tool-header">
              <div className="tool-header-left">
                <button className="btn btn-secondary" onClick={() => setActiveTool(null)}>
                  <ArrowLeft size={16} /> Back
                </button>
                <div>
                  <h1>Manage Access</h1>
                  <p>Add or remove Gmail addresses allowed to use EG Tools.</p>
                </div>
              </div>
            </div>
            <div className="panel" style={{ maxWidth: 600 }}>
              {accessError && <div className="error-box">{accessError}</div>}
              <form onSubmit={handleAddEmail} style={{ display: "flex", gap: 10, marginBottom: 20 }}>
                <input
                  type="email"
                  className="input"
                  placeholder="Enter user email (e.g. team@gmail.com)"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  required
                />
                <button type="submit" className="btn btn-primary" style={{ flexShrink: 0 }}>
                  <UserPlus size={16} /> Add User
                </button>
              </form>
              <div className="file-list">
                {allowedList.map((u) => (
                  <div key={u.email} className="file-item">
                    <div className="file-meta">
                      <span className="file-name">{u.email}</span>
                      {u.is_owner && <span className="badge">Owner</span>}
                    </div>
                    {!u.is_owner && (
                      <button className="btn btn-danger-ghost" onClick={() => handleRemoveEmail(u.email)}>
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
