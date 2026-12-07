import { useEffect, useRef } from "react";

const DAYS = ["MON", "TUE", "WED", "THU", "FRI"];
const SLOTS = 6;

const CELL_COLORS = [
  "rgba(99,102,241,0.85)",
  "rgba(139,92,246,0.85)",
  "rgba(34,211,238,0.75)",
  "rgba(251,146,60,0.75)",
  "rgba(52,211,153,0.75)",
  "rgba(248,113,113,0.75)",
];

const SUBJECTS = ["MATH", "PHY", "CS", "ENG", "LAB", "CHEM"];

// Pre-seeded random grid so it's stable (no re-render flicker)
const GRID: Array<{ color: string; subject: string } | null> = Array.from({ length: DAYS.length * SLOTS }, (_, i) => {
  const seed = (i * 7 + 13) % 17;
  if (seed < 3) return null;
  const ci = (i * 3 + 5) % CELL_COLORS.length;
  const si = (i * 2 + 1) % SUBJECTS.length;
  return { color: CELL_COLORS[ci], subject: SUBJECTS[si] };
});

export function TimetableModel3D() {
  const containerRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<number>(0);
  const angleRef = useRef(0);

  useEffect(() => {
    let lastTime = 0;
    const animate = (time: number) => {
      const delta = time - lastTime;
      lastTime = time;
      angleRef.current += delta * 0.012; // ~12 deg/sec
      if (containerRef.current) {
        const a = angleRef.current;
        containerRef.current.style.transform = `
          perspective(900px)
          rotateX(22deg)
          rotateY(${a}deg)
        `;
      }
      frameRef.current = requestAnimationFrame(animate);
    };
    frameRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frameRef.current);
  }, []);

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        transformStyle: "preserve-3d",
      }}
    >
      {/* Outer rotating wrapper */}
      <div
        ref={containerRef}
        style={{
          transformStyle: "preserve-3d",
          transition: "none",
          willChange: "transform",
        }}
      >
        {/* Main timetable face */}
        <div
          style={{
            transformStyle: "preserve-3d",
            background: "rgba(10,12,30,0.92)",
            border: "1px solid rgba(91,80,240,0.4)",
            borderRadius: 16,
            padding: "16px 16px 16px 16px",
            boxShadow: "0 0 60px rgba(91,80,240,0.3), 0 0 120px rgba(91,80,240,0.1), inset 0 1px 0 rgba(255,255,255,0.08)",
          }}
        >
          {/* Header row */}
          <div style={{ display: "flex", gap: 6, marginBottom: 6, paddingLeft: 36 }}>
            {DAYS.map((d) => (
              <div
                key={d}
                style={{
                  width: 54,
                  textAlign: "center",
                  fontSize: 9,
                  fontWeight: 700,
                  color: "#7c85d4",
                  letterSpacing: "0.1em",
                  fontFamily: "'Plus Jakarta Sans', sans-serif",
                }}
              >
                {d}
              </div>
            ))}
          </div>

          {/* Rows */}
          {Array.from({ length: SLOTS }).map((_, rowIdx) => (
            <div key={rowIdx} style={{ display: "flex", gap: 6, marginBottom: 6 }}>
              {/* Time label */}
              <div
                style={{
                  width: 30,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 8,
                  color: "#4a5568",
                  fontWeight: 600,
                  fontFamily: "'Inter', sans-serif",
                }}
              >
                {8 + rowIdx}:00
              </div>

              {/* Day cells */}
              {DAYS.map((_, colIdx) => {
                const cell = GRID[rowIdx * DAYS.length + colIdx];
                return (
                  <div
                    key={colIdx}
                    style={{
                      width: 54,
                      height: 36,
                      borderRadius: 8,
                      background: cell ? cell.color : "rgba(255,255,255,0.03)",
                      border: cell
                        ? "1px solid rgba(255,255,255,0.15)"
                        : "1px solid rgba(255,255,255,0.05)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 9,
                      fontWeight: 700,
                      color: cell ? "#fff" : "transparent",
                      letterSpacing: "0.05em",
                      fontFamily: "'Plus Jakarta Sans', sans-serif",
                      boxShadow: cell ? `0 2px 12px ${cell.color}` : "none",
                      transition: "none",
                    }}
                  >
                    {cell?.subject}
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        {/* Bottom face (3D depth extrusion) */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: 16,
            background: "rgba(30,20,80,0.6)",
            transform: "translateZ(-24px)",
            boxShadow: "0 0 40px rgba(91,80,240,0.15)",
          }}
        />

        {/* Reflection below */}
        <div
          style={{
            position: "absolute",
            bottom: -50,
            left: "10%",
            right: "10%",
            height: 40,
            borderRadius: "50%",
            background: "rgba(91,80,240,0.18)",
            filter: "blur(20px)",
            transform: "translateZ(-20px)",
          }}
        />
      </div>
    </div>
  );
}
