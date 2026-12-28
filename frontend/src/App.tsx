import { useEffect, useState } from "react";
import {
  Home,
  FolderOpen,
  BarChart3,
  CalendarDays,
  User,
  GraduationCap,
  Search,
  Bell,
  ArrowUpRight,
  BookOpen,
  Crown,
  WifiOff,
  X
} from "lucide-react";

import { fetchSubjects, type Subject } from "./api";

import "./App.css";
import DashboardOverview from "./DashboardOverview";
import StudyRecommendation from "./StudyRecommendation";
import PapersHub, { type PapersSubTab } from "./PapersHub";
import InsightsHub, { type InsightsSubTab } from "./InsightsHub";
import PlanHub from "./PlanHub";
import ProfileHub from "./ProfileHub";
import StudyBuddy from "./StudyBuddy";
import PomodoroTimer from "./PomodoroTimer";
import avatarCharacter from "./assets/avatar-character.jpg";

type MainTab = "home" | "papers" | "insights" | "plan" | "profile";

interface StudentProfile {
  name: string;
  university: string;
  course: string;
  branch: string;
  semester: string;
}

function App() {
  const [tab, setTab] = useState<MainTab>("home");
  const [papersSubTab, setPapersSubTab] = useState<PapersSubTab>("vault");
  const [insightsSubTab, setInsightsSubTab] = useState<InsightsSubTab>("topics");

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const [profile, setProfile] = useState<StudentProfile>(() => {
    try {
      const raw = localStorage.getItem("examiq-profile");
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return {
      name: localStorage.getItem("examiq-learner-name") || "Learner",
      university: "",
      course: "",
      branch: "",
      semester: ""
    };
  });

  const [offlineMode, setOfflineMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem("examiq-offline-mode") === "true";
    } catch {
      return false;
    }
  });

  const [reminderTime, setReminderTime] = useState<string>(() => {
    try {
      return localStorage.getItem("examiq-reminder-time") || "20:00";
    } catch {
      return "20:00";
    }
  });

  useEffect(() => {
    async function loadSubjects() {
      try {
        const data = await fetchSubjects();
        setSubjects(data);
        if (data.length > 0) {
          setSelectedId(prev => prev ?? data[0].id);
        }
        setError("");
        if (offlineMode) {
          try {
            localStorage.setItem("examiq-offline-subjects", JSON.stringify(data));
          } catch {
            // ignore
          }
        }
      } catch {
        if (offlineMode) {
          try {
            const cached = localStorage.getItem("examiq-offline-subjects");
            if (cached) {
              const parsed = JSON.parse(cached) as Subject[];
              setSubjects(parsed);
              if (parsed.length > 0) setSelectedId(parsed[0].id);
              return;
            }
          } catch {
            // ignore
          }
        }
        setError("Could not connect to the ExamIQ backend.");
      }
    }

    void loadSubjects();
  }, [offlineMode]);

  function saveProfile(next: StudentProfile) {
    setProfile(next);
    try {
      localStorage.setItem("examiq-profile", JSON.stringify(next));
      localStorage.setItem("examiq-learner-name", next.name);
    } catch {
      // ignore
    }
  }

  function toggleOffline(enabled: boolean) {
    setOfflineMode(enabled);
    try {
      localStorage.setItem("examiq-offline-mode", String(enabled));
    } catch {
      // ignore
    }
  }

  function saveReminderTime(time: string) {
    setReminderTime(time);
    try {
      localStorage.setItem("examiq-reminder-time", time);
    } catch {
      // ignore
    }
  }

  function openTab(next: MainTab) {
    setTab(next);
    window.scrollTo(0, 0);
  }

  const pageTitle =
    tab === "home"
      ? "Home"
      : tab === "papers"
        ? "Papers"
        : tab === "insights"
          ? "Insights"
          : tab === "plan"
            ? "Study Plan"
            : "Profile";

  return (
    <div className="app-layout">
      {/* LEFT CLAYMORPHIC SIDEBAR (5 TABS) */}
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <GraduationCap size={26} />
          </div>
          <div>
            <h2>ExamIQ</h2>
            <p>PYQ Analyzer &amp; Planner</p>
          </div>
        </div>

        <div className="sidebar-intro">
          <div className="avatar">
            <img
              src={avatarCharacter}
              alt={`${profile.name} avatar`}
              className="avatar-img"
            />
          </div>
          <h3>Hi, {profile.name}!</h3>
          <p>
            {profile.university || "Upload papers. Study smarter."}
          </p>
        </div>

        <nav className="navigation" aria-label="Main navigation">
          <p className="nav-label">WORKSPACE</p>

          <button
            type="button"
            className={tab === "home" ? "nav-item active" : "nav-item"}
            onClick={() => openTab("home")}
          >
            <Home size={20} />
            Home
          </button>

          <button
            type="button"
            className={tab === "papers" ? "nav-item active" : "nav-item"}
            onClick={() => openTab("papers")}
          >
            <FolderOpen size={20} />
            Papers
          </button>

          <button
            type="button"
            className={tab === "insights" ? "nav-item active" : "nav-item"}
            onClick={() => openTab("insights")}
          >
            <BarChart3 size={20} />
            Insights
          </button>

          <button
            type="button"
            className={tab === "plan" ? "nav-item active" : "nav-item"}
            onClick={() => openTab("plan")}
          >
            <CalendarDays size={20} />
            Plan
          </button>

          <button
            type="button"
            className={tab === "profile" ? "nav-item active" : "nav-item"}
            onClick={() => openTab("profile")}
          >
            <User size={20} />
            Profile
          </button>
        </nav>

        <div className="sidebar-promo">
          <div className="sidebar-promo-icon">
            <Crown size={22} />
          </div>
          <h4>Upload Papers</h4>
          <p>Drop PDFs &amp; discover repeat patterns</p>
          <button
            type="button"
            className="sidebar-promo-btn"
            onClick={() => {
              setPapersSubTab("vault");
              openTab("papers");
            }}
          >
            Upload PDF
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT SHELL */}
      <main className="main-content">
        <header className="topbar">
          <div>
            <h1>{pageTitle}</h1>
          </div>

          <div className="topbar-search">
            <Search size={17} className="topbar-search-icon" />
            <input
              type="search"
              placeholder="Search subjects..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              aria-label="Search subjects"
            />
            {searchQuery.trim() && (
              <div className="search-dropdown">
                {subjects.filter(s =>
                  s.name.toLowerCase().includes(searchQuery.trim().toLowerCase())
                ).length === 0 ? (
                  <div className="search-empty">No matching subjects</div>
                ) : (
                  subjects
                    .filter(s =>
                      s.name.toLowerCase().includes(searchQuery.trim().toLowerCase())
                    )
                    .map(s => (
                      <button
                        type="button"
                        key={s.id}
                        className="search-result-item"
                        onClick={() => {
                          setSearchQuery("");
                          setSelectedId(s.id);
                          setInsightsSubTab("syllabus");
                          openTab("insights");
                        }}
                      >
                        <BookOpen size={15} />
                        <span>{s.name}</span>
                        <ArrowUpRight size={14} />
                      </button>
                    ))
                )}
              </div>
            )}
          </div>

          <div className="topbar-actions">
            <PomodoroTimer />

            {offlineMode && (
              <span className="offline-pill" title="Offline Revision Cache Active">
                <WifiOff size={14} />
                Offline
              </span>
            )}

            <div className="notification-wrap">
              <button
                type="button"
                className="icon-button"
                aria-label="Study Reminders"
                onClick={() => setNotificationsOpen(prev => !prev)}
              >
                <Bell size={20} />
              </button>

              {notificationsOpen && (
                <div className="notif-popover">
                  <div className="notif-popover-header">
                    <strong>Study Reminders</strong>
                    <button
                      type="button"
                      onClick={() => setNotificationsOpen(false)}
                      aria-label="Close reminders"
                    >
                      <X size={15} />
                    </button>
                  </div>
                  <p className="notif-empty">
                    Daily reminder set for <strong>{reminderTime}</strong>.
                  </p>
                  <button
                    type="button"
                    className="hub-btn-soft"
                    style={{ marginTop: "8px", width: "100%", justifyContent: "center" }}
                    onClick={() => {
                      setNotificationsOpen(false);
                      openTab("profile");
                    }}
                  >
                    Manage in Profile
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              className="icon-button profile-button"
              aria-label="Open Profile"
              onClick={() => openTab("profile")}
            >
              <User size={20} />
            </button>
          </div>
        </header>

        {error && (
          <p className="error-message" role="alert">
            {error}
          </p>
        )}

        {tab === "home" && (
          <DashboardOverview
            subjects={subjects}
            learnerName={profile.name}
            onOpenSubject={subjectId => {
              setSelectedId(subjectId);
              setInsightsSubTab("syllabus");
              openTab("insights");
            }}
            onOpenSubjectsPage={() => {
              setInsightsSubTab("syllabus");
              openTab("insights");
            }}
            onOpenPlanner={subjectId => {
              setSelectedId(subjectId);
              openTab("plan");
            }}
            onOpenAnalytics={() => {
              setPapersSubTab("vault");
              openTab("papers");
            }}
          >
            <StudyRecommendation
              subjects={subjects}
              onPractice={(subjectId) => {
                setSelectedId(subjectId);
                setPapersSubTab("bank");
                openTab("papers");
              }}
            />
          </DashboardOverview>
        )}

        {tab === "papers" && (
          <PapersHub
            key={`papers-${papersSubTab}`}
            subjects={subjects}
            selectedSubjectId={selectedId}
            onSelectSubject={id => setSelectedId(id)}
            initialSubTab={papersSubTab}
            studentMeta={profile}
            offlineMode={offlineMode}
          />
        )}

        {tab === "insights" && (
          <InsightsHub
            key={`insights-${insightsSubTab}`}
            subjects={subjects}
            selectedSubjectId={selectedId}
            onSelectSubject={id => setSelectedId(id)}
            onSubjectsChanged={setSubjects}
            onPracticeTopic={(subjectId) => {
              setSelectedId(subjectId);
              setPapersSubTab("bank");
              openTab("papers");
            }}
            studentMeta={profile}
            initialSubTab={insightsSubTab}
          />
        )}

        {tab === "plan" && (
          <PlanHub
            subjects={subjects}
            selectedSubjectId={selectedId}
            onSelectSubject={id => setSelectedId(id)}
            onPracticeTopic={(subjectId) => {
              setSelectedId(subjectId);
              setPapersSubTab("bank");
              openTab("papers");
            }}
          />
        )}

        {tab === "profile" && (
          <ProfileHub
            profile={profile}
            onSaveProfile={saveProfile}
            offlineMode={offlineMode}
            onToggleOffline={toggleOffline}
            reminderTime={reminderTime}
            onSaveReminderTime={saveReminderTime}
          />
        )}

        <footer className="footer">
          ExamIQ · Upload question papers. Discover patterns. Study smarter.
        </footer>
      </main>

      {/* MOBILE BOTTOM NAVIGATION (EXACT 5 TABS) */}
      <nav className="bottom-nav" aria-label="Bottom navigation">
        <button
          type="button"
          className={tab === "home" ? "bottom-nav-item active" : "bottom-nav-item"}
          onClick={() => openTab("home")}
        >
          <Home size={20} />
          <span>Home</span>
        </button>
        <button
          type="button"
          className={tab === "papers" ? "bottom-nav-item active" : "bottom-nav-item"}
          onClick={() => openTab("papers")}
        >
          <FolderOpen size={20} />
          <span>Papers</span>
        </button>
        <button
          type="button"
          className={tab === "insights" ? "bottom-nav-item active" : "bottom-nav-item"}
          onClick={() => openTab("insights")}
        >
          <BarChart3 size={20} />
          <span>Insights</span>
        </button>
        <button
          type="button"
          className={tab === "plan" ? "bottom-nav-item active" : "bottom-nav-item"}
          onClick={() => openTab("plan")}
        >
          <CalendarDays size={20} />
          <span>Plan</span>
        </button>
        <button
          type="button"
          className={tab === "profile" ? "bottom-nav-item active" : "bottom-nav-item"}
          onClick={() => openTab("profile")}
        >
          <User size={20} />
          <span>Profile</span>
        </button>
      </nav>

      <StudyBuddy />
    </div>
  );
}

export default App;
