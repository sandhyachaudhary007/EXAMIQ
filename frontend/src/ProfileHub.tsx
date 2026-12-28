import { useState, type FormEvent } from "react";
import {
  User,
  WifiOff,
  BellRing,
  GraduationCap,
  CheckCircle2
} from "lucide-react";

import "./Hubs.css";

interface StudentProfile {
  name: string;
  university: string;
  course: string;
  branch: string;
  semester: string;
}

interface ProfileHubProps {
  profile: StudentProfile;
  onSaveProfile: (next: StudentProfile) => void;
  offlineMode: boolean;
  onToggleOffline: (enabled: boolean) => void;
  reminderTime: string;
  onSaveReminderTime: (time: string) => void;
}

function ProfileHub({
  profile,
  onSaveProfile,
  offlineMode,
  onToggleOffline,
  reminderTime,
  onSaveReminderTime
}: ProfileHubProps) {
  const [form, setForm] = useState<StudentProfile>(profile);
  const [savedMsg, setSavedMsg] = useState("");
  const [notifStatus, setNotifStatus] = useState("");

  function handleSave(e: FormEvent) {
    e.preventDefault();
    onSaveProfile({
      name: form.name.trim() || "Learner",
      university: form.university.trim(),
      course: form.course.trim(),
      branch: form.branch.trim(),
      semester: form.semester.trim()
    });
    setSavedMsg("Profile saved!");
    window.setTimeout(() => setSavedMsg(""), 2500);
  }

  async function enableBrowserReminder() {
    if (typeof Notification === "undefined") {
      setNotifStatus("Reminder saved locally for " + reminderTime);
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === "granted") {
      new Notification("ExamIQ Study Reminder", {
        body: `Daily study reminder set for ${reminderTime}. Upload question papers. Discover patterns. Study smarter.`
      });
      setNotifStatus(`Browser notifications enabled for ${reminderTime}!`);
    } else {
      setNotifStatus(`Reminder saved locally for ${reminderTime}.`);
    }
  }

  return (
    <div className="hub-container">
      <div className="profile-grid">
        <section className="hub-card">
          <div className="hub-card-head">
            <div>
              <h3>Academic Profile</h3>
              <p>Used to organise your Saved Papers: University → Course → Branch → Semester</p>
            </div>
            <User size={20} className="hub-accent-icon" />
          </div>

          <form className="profile-form" onSubmit={handleSave}>
            <label>
              Display Name
              <input
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Mia"
              />
            </label>
            <label>
              University
              <input
                value={form.university}
                onChange={e => setForm(f => ({ ...f, university: e.target.value }))}
                placeholder="e.g. KTU / Mumbai University / VTU"
              />
            </label>
            <div className="hub-form-row">
              <label>
                Course
                <input
                  value={form.course}
                  onChange={e => setForm(f => ({ ...f, course: e.target.value }))}
                  placeholder="e.g. B.Tech"
                />
              </label>
              <label>
                Branch
                <input
                  value={form.branch}
                  onChange={e => setForm(f => ({ ...f, branch: e.target.value }))}
                  placeholder="e.g. CSE"
                />
              </label>
              <label>
                Semester
                <input
                  value={form.semester}
                  onChange={e => setForm(f => ({ ...f, semester: e.target.value }))}
                  placeholder="e.g. Sem 5"
                />
              </label>
            </div>

            <div className="profile-save-row">
              <button type="submit" className="hub-btn-primary">
                Save Profile
              </button>
              {savedMsg && (
                <span className="profile-saved">
                  <CheckCircle2 size={15} /> {savedMsg}
                </span>
              )}
            </div>
          </form>
        </section>

        <div className="hub-stack">
          <section className="hub-card">
            <div className="hub-card-head">
              <div>
                <h3>Offline Mode &amp; Reminders</h3>
                <p>Revise anywhere and stay on schedule</p>
              </div>
              <WifiOff size={20} className="hub-accent-icon" />
            </div>

            <div className="profile-toggle-row">
              <div>
                <strong>Offline Revision Cache</strong>
                <p>Automatically cache your Question Bank &amp; Syllabus locally</p>
              </div>
              <button
                type="button"
                className={offlineMode ? "hub-btn-primary" : "hub-btn-soft"}
                onClick={() => onToggleOffline(!offlineMode)}
              >
                {offlineMode ? "Enabled" : "Enable"}
              </button>
            </div>

            <div className="profile-reminder-row">
              <label>
                Daily Study Reminder
                <input
                  type="time"
                  value={reminderTime}
                  onChange={e => onSaveReminderTime(e.target.value)}
                />
              </label>
              <button
                type="button"
                className="hub-btn-soft"
                onClick={() => void enableBrowserReminder()}
              >
                <BellRing size={15} />
                Set Reminder
              </button>
            </div>
            {notifStatus && <small className="profile-hint">{notifStatus}</small>}
          </section>

          <section className="hub-card store-meta-card">
            <div className="hub-card-head">
              <div>
                <h3>ExamIQ · Education</h3>
                <p>PYQ Analyzer &amp; Exam Planner</p>
              </div>
              <GraduationCap size={24} className="hub-accent-icon" />
            </div>
            <p className="store-tagline">
              “Upload question papers. Discover patterns. Study smarter.”
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

export default ProfileHub;
