import { useEffect, useRef, useState } from "react";
import animePoint from "./assets/anime-point.png";
import "./StudyBuddy.css";

interface ClickPointer {
  id: number;
  x: number;
  y: number;
  flipLeft: boolean;
}

const STUDY_REACTIONS = [
  "Look right here!",
  "Nice click! Keep going!",
  "You've got this!",
  "Smart study move!",
  "One step closer!"
];

/**
 * Interactive cute anime character that pops up and points toward whatever you click,
 * plus a floating companion in the corner that hops and cheers you on.
 */
function StudyBuddy() {
  const [pointers, setPointers] = useState<ClickPointer[]>([]);
  const [hopping, setHopping] = useState(false);
  const [reaction, setReaction] = useState("Click anything!");
  const [showBubble, setShowBubble] = useState(false);
  const nextId = useRef(1);
  const timerRef = useRef<number | null>(null);
  const bubbleRef = useRef<number | null>(null);

  useEffect(() => {
    function handleGlobalClick(e: PointerEvent) {
      const id = nextId.current++;
      // If clicked near left edge, character stands on right & flips to point left; otherwise stands left & points right
      const flipLeft = e.clientX < 90;
      setPointers(prev => [...prev.slice(-2), { id, x: e.clientX, y: e.clientY, flipLeft }]);

      setHopping(true);
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setHopping(false), 450);

      const target = e.target as HTMLElement | null;
      const isInteractive = Boolean(
        target?.closest("button, a, input, select, textarea, article")
      );
      if (isInteractive) {
        const msg = STUDY_REACTIONS[id % STUDY_REACTIONS.length];
        setReaction(msg);
        setShowBubble(true);
        if (bubbleRef.current) window.clearTimeout(bubbleRef.current);
        bubbleRef.current = window.setTimeout(() => setShowBubble(false), 1800);
      }

      window.setTimeout(() => {
        setPointers(prev => prev.filter(p => p.id !== id));
      }, 900);
    }

    window.addEventListener("pointerdown", handleGlobalClick);
    return () => {
      window.removeEventListener("pointerdown", handleGlobalClick);
      if (timerRef.current) window.clearTimeout(timerRef.current);
      if (bubbleRef.current) window.clearTimeout(bubbleRef.current);
    };
  }, []);

  return (
    <>
      {/* Cute anime character that appears & points directly at your click */}
      {pointers.map(pt => (
        <div
          key={pt.id}
          className={`anime-click-pointer ${pt.flipLeft ? "flip-left" : ""}`}
          style={{ left: pt.x, top: pt.y }}
          aria-hidden="true"
        >
          <span className="pointer-sparkle" />
          <div className="pointer-avatar">
            <img src={animePoint} alt="" />
          </div>
        </div>
      ))}

      {/* Floating Anime Study Companion */}
      <div className="study-buddy-dock" aria-hidden="true">
        {showBubble && <div className="study-buddy-bubble">{reaction}</div>}
        <div className={`study-buddy-mascot anime-dock-orb ${hopping ? "hopping" : ""}`}>
          <img src={animePoint} alt="Anime study buddy" />
        </div>
      </div>
    </>
  );
}

export default StudyBuddy;
