import { useState } from "react";
import { Outlet, Link, useLocation } from "react-router";
import {
  Settings,
  Sparkles,
  Eye,
  Database,
  LogOut,
  GraduationCap,
  Calendar,
  ChevronRight,
  Bell,
} from "lucide-react";
import { TimetableProvider } from "../context/TimetableContext";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { motion, AnimatePresence } from "motion/react";

const NAV = [
  { path: "/", label: "Configuration", icon: Database, desc: "Subjects, teachers & streams" },
  { path: "/time-settings", label: "Time Settings", icon: Settings, desc: "Slots, days & breaks" },
  { path: "/generate", label: "Generate", icon: Sparkles, desc: "Create AI timetables" },
  { path: "/view", label: "View Timetable", icon: Eye, desc: "Browse & export" },
];

const ACCENT_COLORS: Record<string, string> = {
  "/": "#6366f1",
  "/time-settings": "#22d3ee",
  "/generate": "#a78bfa",
  "/view": "#34d399",
};

export function Dashboard() {
  const location = useLocation();
  const navigate = useNavigate();
  const [hovered, setHovered] = useState<string | null>(null);

  const currentUser = JSON.parse(localStorage.getItem("timetable-current-user") || "{}");
  const initials = (currentUser.username || "U").slice(0, 2).toUpperCase();

  const handleLogout = () => {
    localStorage.removeItem("timetable-current-user");
    toast.success("Logged out successfully", {
      description: "Your data has been saved and will be restored on your next login.",
    });
    navigate("/login");
  };

  const isActive = (path: string) =>
    path === "/" ? location.pathname === "/" : location.pathname.startsWith(path);

  const activeItem = NAV.find((item) => isActive(item.path));
  const activeColor = activeItem ? ACCENT_COLORS[activeItem.path] : "#6366f1";

  return (
    <TimetableProvider>
      <div
        className="flex min-h-screen"
        style={{ fontFamily: "var(--font-family, 'Plus Jakarta Sans', sans-serif)", background: "var(--background)" }}
      >
        {/* ── Sidebar ──────────────────────────────────────────────────────── */}
        <aside
          className="fixed inset-y-0 left-0 z-30 flex flex-col"
          style={{
            width: 248,
            background: "linear-gradient(180deg, #080c1a 0%, #0d1025 100%)",
            borderRight: "1px solid rgba(255,255,255,0.06)",
          }}
        >
          {/* Sidebar glow accent */}
          <div
            style={{
              position: "absolute", top: 0, left: 0, right: 0, height: 200,
              background: `radial-gradient(ellipse 100% 80% at 50% -10%, ${activeColor}22 0%, transparent 70%)`,
              pointerEvents: "none",
              transition: "background 0.5s ease",
            }}
          />

          {/* Brand */}
          <div
            className="flex items-center gap-3 px-5 py-5 relative"
            style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}
          >
            <div
              className="flex items-center justify-center w-9 h-9 rounded-xl shrink-0"
              style={{
                background: "linear-gradient(135deg, #5b50f0, #8b5cf6)",
                boxShadow: "0 0 20px rgba(91,80,240,0.5)",
              }}
            >
              <GraduationCap className="w-5 h-5 text-white" />
            </div>
            <div>
              <p className="text-white" style={{ fontSize: 15, fontWeight: 800, letterSpacing: "-0.01em", lineHeight: 1.1 }}>
                AI Timetable
              </p>
              <span
                className="px-1.5 py-0.5 rounded-md"
                style={{ fontSize: 8, fontWeight: 700, background: "rgba(91,80,240,0.3)", color: "#a5b4fc", letterSpacing: "0.12em", textTransform: "uppercase" }}
              >
                PRO
              </span>
            </div>
          </div>

          {/* Institution pill */}
          <div className="mx-4 mt-4 px-3 py-3 rounded-xl relative" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)" }}>
            <p style={{ fontSize: 9, color: "#4b5563", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 3 }}>
              Institution
            </p>
            <p className="truncate" style={{ fontSize: 13, fontWeight: 700, color: "#e0e7ff", lineHeight: 1.2 }}>
              {currentUser.institutionName || "My Institution"}
            </p>
          </div>

          {/* Nav label */}
          <div className="px-5 mt-6 mb-2">
            <p style={{ fontSize: 9, color: "#374151", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.12em" }}>
              Navigation
            </p>
          </div>

          {/* Nav items */}
          <nav className="flex-1 px-3 space-y-1 overflow-y-auto relative">
            {NAV.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.path);
              const color = ACCENT_COLORS[item.path];
              const isHov = hovered === item.path;

              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onMouseEnter={() => setHovered(item.path)}
                  onMouseLeave={() => setHovered(null)}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-xl relative group transition-all"
                  style={{
                    background: active
                      ? `${color}18`
                      : isHov
                      ? "rgba(255,255,255,0.04)"
                      : "transparent",
                    border: active ? `1px solid ${color}30` : "1px solid transparent",
                  }}
                >
                  {/* Active glow dot */}
                  {active && (
                    <motion.div
                      layoutId="activeIndicator"
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full"
                      style={{ background: color, boxShadow: `0 0 8px ${color}` }}
                    />
                  )}

                  {/* Icon box */}
                  <div
                    className="flex items-center justify-center w-8 h-8 rounded-lg shrink-0"
                    style={{
                      background: active ? `${color}25` : isHov ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.04)",
                      border: active ? `1px solid ${color}40` : "1px solid rgba(255,255,255,0.06)",
                      boxShadow: active ? `0 0 12px ${color}30` : "none",
                      transition: "all 0.2s",
                    }}
                  >
                    <Icon
                      className="w-4 h-4"
                      style={{ color: active ? color : isHov ? "#9ca3af" : "#4b5563", transition: "color 0.2s" }}
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <p
                      className="truncate"
                      style={{
                        fontSize: 13,
                        fontWeight: active ? 700 : 500,
                        color: active ? "#f0f4ff" : isHov ? "#d1d5db" : "#6b7280",
                        lineHeight: 1.2,
                        transition: "color 0.2s",
                      }}
                    >
                      {item.label}
                    </p>
                    <p
                      className="truncate mt-0.5"
                      style={{
                        fontSize: 10,
                        color: active ? `${color}cc` : "#374151",
                        lineHeight: 1.3,
                        transition: "color 0.2s",
                      }}
                    >
                      {item.desc}
                    </p>
                  </div>
                </Link>
              );
            })}
          </nav>

          {/* Date widget */}
          <div className="mx-4 mb-3 px-3 py-3 rounded-xl" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.05)" }}>
            <div className="flex items-center gap-2 mb-1">
              <Calendar className="w-3 h-3" style={{ color: "#4f46e5" }} />
              <span style={{ fontSize: 9, color: "#374151", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em" }}>Today</span>
            </div>
            <p style={{ fontSize: 13, fontWeight: 700, color: "#9ca3af" }}>
              {new Date().toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" })}
            </p>
          </div>

          {/* User footer */}
          <div
            className="px-3 pb-4 pt-3"
            style={{ borderTop: "1px solid rgba(255,255,255,0.05)" }}
          >
            <div className="flex items-center gap-3 px-2 py-2 mb-1">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                style={{
                  background: "linear-gradient(135deg, #5b50f0, #8b5cf6)",
                  boxShadow: "0 0 14px rgba(91,80,240,0.4)",
                  color: "#fff",
                  fontSize: 12,
                  fontWeight: 800,
                }}
              >
                {initials}
              </div>
              <div className="flex-1 min-w-0">
                <p className="truncate" style={{ fontSize: 13, fontWeight: 700, color: "#e0e7ff", lineHeight: 1.2 }}>
                  {currentUser.username || "User"}
                </p>
                <p style={{ fontSize: 10, color: "#374151", lineHeight: 1.4 }}>Administrator</p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl transition-all group"
              style={{ color: "#4b5563", fontSize: 12, fontWeight: 600 }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLElement).style.background = "rgba(239,68,68,0.1)";
                (e.currentTarget as HTMLElement).style.color = "#f87171";
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLElement).style.background = "";
                (e.currentTarget as HTMLElement).style.color = "#4b5563";
              }}
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
          </div>
        </aside>

        {/* ── Main ─────────────────────────────────────────────────────────── */}
        <div className="flex flex-col flex-1 min-w-0" style={{ marginLeft: 248 }}>

          {/* Top bar */}
          <header
            className="sticky top-0 z-20 flex items-center gap-4 px-8 shrink-0"
            style={{
              height: 58,
              background: "rgba(244,246,251,0.88)",
              backdropFilter: "blur(20px)",
              WebkitBackdropFilter: "blur(20px)",
              borderBottom: "1px solid rgba(0,0,0,0.06)",
            }}
          >
            <AnimatePresence mode="wait">
              {activeItem && (
                <motion.div
                  key={activeItem.path}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 8 }}
                  transition={{ duration: 0.2 }}
                  className="flex items-center gap-3"
                >
                  <div
                    className="flex items-center justify-center w-8 h-8 rounded-lg"
                    style={{ background: `${activeColor}18`, border: `1px solid ${activeColor}30` }}
                  >
                    <activeItem.icon className="w-4 h-4" style={{ color: activeColor }} />
                  </div>
                  <div>
                    <p style={{ fontSize: 15, fontWeight: 800, color: "#0f1117", letterSpacing: "-0.01em", lineHeight: 1 }}>
                      {activeItem.label}
                    </p>
                    <p style={{ fontSize: 11, color: "#9ca3af", lineHeight: 1.4 }}>{activeItem.desc}</p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="ml-auto flex items-center gap-3">
              {/* AI badge */}
              <div
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full"
                style={{
                  background: "linear-gradient(135deg, rgba(91,80,240,0.12), rgba(139,92,246,0.12))",
                  border: "1px solid rgba(91,80,240,0.2)",
                }}
              >
                <Sparkles className="w-3 h-3" style={{ color: "#818cf8" }} />
                <span style={{ fontSize: 11, fontWeight: 700, color: "#818cf8" }}>AI-Powered</span>
              </div>

              {/* Notification bell */}
              <button
                className="flex items-center justify-center w-8 h-8 rounded-lg transition-colors"
                style={{ background: "rgba(0,0,0,0.04)", border: "1px solid rgba(0,0,0,0.06)" }}
                onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.background = "rgba(91,80,240,0.08)")}
                onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.background = "rgba(0,0,0,0.04)")}
              >
                <Bell className="w-4 h-4" style={{ color: "#9ca3af" }} />
              </button>

              {/* Avatar */}
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center"
                style={{
                  background: "linear-gradient(135deg, #5b50f0, #8b5cf6)",
                  boxShadow: "0 0 12px rgba(91,80,240,0.3)",
                  color: "#fff",
                  fontSize: 11,
                  fontWeight: 800,
                }}
              >
                {initials}
              </div>
            </div>
          </header>

          {/* Page */}
          <main className="flex-1 overflow-y-auto px-8 py-6" style={{ background: "var(--background)" }}>
            <Outlet />
          </main>
        </div>
      </div>
    </TimetableProvider>
  );
}
