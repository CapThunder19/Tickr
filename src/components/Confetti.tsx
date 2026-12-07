"use client";

const COLORS = ["#3dff9a", "#ffcf3f", "#b26bff", "#3fd8ff", "#ff4f8b"];

// One-shot burst. Re-mount it (change the key) to fire again.
export default function Confetti({ count = 28 }: { count?: number }) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-visible">
      {Array.from({ length: count }, (_, i) => {
        const angle = (i / count) * Math.PI * 2;
        const dist = 70 + (i % 5) * 22;
        return (
          <span
            key={i}
            className="confetti-bit left-1/2 top-1/2"
            style={
              {
                background: COLORS[i % COLORS.length],
                "--dx": `${Math.cos(angle) * dist}px`,
                "--dy": `${Math.sin(angle) * dist - 30}px`,
                "--rot": `${(i * 47) % 360}deg`,
              } as React.CSSProperties
            }
          />
        );
      })}
    </div>
  );
}
