interface PriorityMascotProps {
  level: "Must Do" | "Practise More" | "Revise Later";
  size?: number;
}

/**
 * Cute claymorphic SVG characters representing study priority situations (no emojis).
 */
function PriorityMascot({ level, size = 24 }: PriorityMascotProps) {
  if (level === "Must Do") {
    // Focused kawaii bunny-star with determined brows & rosy cheeks
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        aria-hidden="true"
        style={{ flexShrink: 0 }}
      >
        <circle cx="18" cy="19" r="13" fill="#FAD2D8" stroke="#E8758E" strokeWidth="2" />
        <ellipse cx="12" cy="8" rx="3.2" ry="6" fill="#FAD2D8" stroke="#E8758E" strokeWidth="1.8" />
        <ellipse cx="24" cy="8" rx="3.2" ry="6" fill="#FAD2D8" stroke="#E8758E" strokeWidth="1.8" />
        <path d="M11.5 16.5 L15 18" stroke="#2D2346" strokeWidth="2" strokeLinecap="round" />
        <path d="M24.5 16.5 L21 18" stroke="#2D2346" strokeWidth="2" strokeLinecap="round" />
        <circle cx="13.5" cy="19.5" r="1.6" fill="#2D2346" />
        <circle cx="22.5" cy="19.5" r="1.6" fill="#2D2346" />
        <ellipse cx="10.5" cy="22.5" rx="2.2" ry="1.3" fill="#F087A0" opacity="0.75" />
        <ellipse cx="25.5" cy="22.5" rx="2.2" ry="1.3" fill="#F087A0" opacity="0.75" />
        <path d="M15.5 23.5 Q18 25.5 20.5 23.5" stroke="#2D2346" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }

  if (level === "Practise More") {
    // Cozy study bear-cub with round glasses
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        aria-hidden="true"
        style={{ flexShrink: 0 }}
      >
        <circle cx="9.5" cy="10.5" r="4" fill="#FFE099" stroke="#E5A93B" strokeWidth="1.8" />
        <circle cx="26.5" cy="10.5" r="4" fill="#FFE099" stroke="#E5A93B" strokeWidth="1.8" />
        <circle cx="18" cy="19.5" r="12.5" fill="#FFF0C2" stroke="#E5A93B" strokeWidth="2" />
        <circle cx="13.2" cy="18.5" r="3.4" fill="#FFFFFF" stroke="#5A4E76" strokeWidth="1.6" />
        <circle cx="22.8" cy="18.5" r="3.4" fill="#FFFFFF" stroke="#5A4E76" strokeWidth="1.6" />
        <line x1="16.6" y1="18.5" x2="19.4" y2="18.5" stroke="#5A4E76" strokeWidth="1.6" />
        <circle cx="13.2" cy="18.5" r="1.3" fill="#2D2346" />
        <circle cx="22.8" cy="18.5" r="1.3" fill="#2D2346" />
        <ellipse cx="9.5" cy="22.5" rx="2" ry="1.2" fill="#F59AB0" opacity="0.65" />
        <ellipse cx="26.5" cy="22.5" rx="2" ry="1.2" fill="#F59AB0" opacity="0.65" />
        <path d="M16 24 Q18 25.5 20 24" stroke="#2D2346" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }

  // Revise Later: relaxed smiling pastel cloud character
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <path
        d="M9 26 H27 C30.3 26 32.5 23.8 32.5 20.8 C32.5 18.1 30.6 15.9 28 15.5 C27.2 11.4 23.6 8.5 19.2 8.5 C15.2 8.5 11.8 11 10.6 14.6 C7.2 15 4.5 17.7 4.5 21 C4.5 23.9 6.5 26 9 26 Z"
        fill="#DFF5E7"
        stroke="#5EA97C"
        strokeWidth="2"
      />
      <path d="M12.5 18.5 Q14 17 15.5 18.5" stroke="#2D2346" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M21 18.5 Q22.5 17 24 18.5" stroke="#2D2346" strokeWidth="1.8" strokeLinecap="round" />
      <ellipse cx="11.5" cy="21" rx="1.8" ry="1.1" fill="#F59AB0" opacity="0.65" />
      <ellipse cx="25" cy="21" rx="1.8" ry="1.1" fill="#F59AB0" opacity="0.65" />
      <path d="M16 21.5 Q18.2 23.5 20.5 21.5" stroke="#2D2346" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export default PriorityMascot;
