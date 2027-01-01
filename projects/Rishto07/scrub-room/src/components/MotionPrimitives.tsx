import type { MouseEvent, ReactNode } from 'react';

interface SpotlightCardProps {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
}

/**
 * Pointer-reactive spotlight card that tracks cursor coordinates via CSS variables
 * without causing React re-renders.
 */
export function SpotlightCard({ children, className = '', onClick }: SpotlightCardProps) {
  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--spot-x', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--spot-y', `${e.clientY - rect.top}px`);
  };

  return (
    <div onMouseMove={handleMouseMove} onClick={onClick} className={`spotlight-card ${className}`}>
      {children}
    </div>
  );
}

/**
 * Animated laser scanning beam overlay shown during deterministic detection,
 * Tesseract OCR, or contextual AI review.
 */
export function ScanBeam({ active }: { active: boolean }) {
  if (!active) return null;
  return (
    <div className="scan-beam-overlay" aria-hidden="true">
      <div className="scan-beam-line" />
    </div>
  );
}
