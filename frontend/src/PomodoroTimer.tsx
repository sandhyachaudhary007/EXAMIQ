import { useEffect, useState } from "react";
import { Play, Pause, RotateCcw, Timer } from "lucide-react";

/**
 * Compact Pomodoro Study Timer in the topbar so students can run timed focus sessions.
 */
function PomodoroTimer() {
  const [mode, setMode] = useState<"focus" | "break">("focus");
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [sessions, setSessions] = useState<number>(() => {
    try {
      return Number(localStorage.getItem("examiq-focus-sessions") || "0");
    } catch {
      return 0;
    }
  });

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setSecondsLeft(prev => {
        if (prev <= 1) {
          setRunning(false);
          if (mode === "focus") {
            setSessions(s => {
              const next = s + 1;
              try {
                localStorage.setItem("examiq-focus-sessions", String(next));
              } catch {
                // ignore
              }
              return next;
            });
            setMode("break");
            return 5 * 60;
          } else {
            setMode("focus");
            return 25 * 60;
          }
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [running, mode]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");

  function reset() {
    setRunning(false);
    setSecondsLeft(mode === "focus" ? 25 * 60 : 5 * 60);
  }

  return (
    <div className={`pomo-pill ${mode}`} title="Pomodoro Study Timer">
      <Timer size={15} />
      <span className="pomo-time">
        {mins}:{secs}
      </span>
      <button
        type="button"
        onClick={() => setRunning(r => !r)}
        aria-label={running ? "Pause timer" : "Start timer"}
      >
        {running ? <Pause size={13} /> : <Play size={13} fill="currentColor" />}
      </button>
      <button type="button" onClick={reset} aria-label="Reset timer">
        <RotateCcw size={13} />
      </button>
      {sessions > 0 && <span className="pomo-count">{sessions}</span>}
    </div>
  );
}

export default PomodoroTimer;
