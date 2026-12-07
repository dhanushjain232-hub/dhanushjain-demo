import { useState } from "react";
import { useNavigate } from "react-router";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import {
  User,
  Lock,
  Eye,
  EyeOff,
  ShieldCheck,
  Loader2,
  LogIn,
  GraduationCap,
  Sparkles,
  ArrowRight,
  CheckCircle,
} from "lucide-react";
import { toast } from "sonner";
import { loginUser } from "../utils/api";
import { motion, AnimatePresence } from "motion/react";
import { TimetableModel3D } from "../components/TimetableModel3D";

const STATS = [
  { value: "10K+", label: "Institutions" },
  { value: "2M+", label: "Timetables" },
  { value: "99.9%", label: "Uptime" },
];

const FEATURES = [
  "Zero teacher conflicts guaranteed",
  "Per-section teacher assignments",
  "AI workload balancing & analytics",
  "Drag-and-drop timetable editor",
];

export function Login() {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState({ username: "", password: "", institutionName: "" });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.username || !formData.password || !formData.institutionName) {
      toast.error("Please fill in all required fields");
      return;
    }
    setIsLoading(true);
    try {
      const result = await loginUser(formData.username.trim(), formData.password, formData.institutionName.trim());
      const { user, isNew, state, isLocalFallback } = result;
      localStorage.setItem("timetable-current-user", JSON.stringify(user));
      const userStateKey = `timetable-state-${user.id}`;
      if (isNew) {
        localStorage.removeItem(userStateKey);
        toast.success(`Account created! Welcome to ${user.institutionName}`, {
          description: isLocalFallback
            ? "Running in offline mode — data saved locally in this browser."
            : "Starting with a clean slate.",
          duration: 5000,
          icon: "🎉",
        });
      } else {
        if (state) {
          localStorage.setItem(userStateKey, JSON.stringify(state));
          const sc = state.subjects?.length ?? 0, tc = state.teachers?.length ?? 0, strc = state.streams?.length ?? 0;
          toast.success(`Welcome back to ${user.institutionName}!`, {
            description: `Restored ${sc} subjects, ${tc} teachers, ${strc} streams${isLocalFallback ? " (offline)" : ""}.`,
            duration: 5000,
            icon: "👋",
          });
        } else {
          localStorage.removeItem(userStateKey);
          toast.success(`Welcome back to ${user.institutionName}!`, { description: "Starting fresh.", duration: 4000 });
        }
      }
      navigate("/");
    } catch (err: any) {
      const message = err?.message ?? "Something went wrong";
      if (message.toLowerCase().includes("incorrect password")) {
        toast.error("Incorrect password", { description: "The password entered does not match this account." });
      } else {
        toast.error("Login failed", { description: message });
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen flex"
      style={{
        background: "#050810",
        fontFamily: "var(--font-family, 'Plus Jakarta Sans', sans-serif)",
        overflow: "hidden",
      }}
    >
      {/* ── Ambient background ──────────────────────────────────────────────── */}
      <div style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 0 }}>
        {/* Large orbs */}
        <div style={{
          position: "absolute", top: "10%", left: "5%",
          width: 500, height: 500, borderRadius: "50%",
          background: "radial-gradient(circle, rgba(91,80,240,0.18) 0%, transparent 70%)",
          filter: "blur(40px)",
          animation: "floatA 8s ease-in-out infinite",
        }} />
        <div style={{
          position: "absolute", bottom: "5%", right: "5%",
          width: 600, height: 600, borderRadius: "50%",
          background: "radial-gradient(circle, rgba(139,92,246,0.14) 0%, transparent 70%)",
          filter: "blur(50px)",
          animation: "floatB 10s ease-in-out infinite",
        }} />
        <div style={{
          position: "absolute", top: "40%", left: "40%",
          width: 300, height: 300, borderRadius: "50%",
          background: "radial-gradient(circle, rgba(34,211,238,0.08) 0%, transparent 70%)",
          filter: "blur(40px)",
          animation: "floatA 12s ease-in-out infinite reverse",
        }} />
        {/* Grid overlay */}
        <div style={{
          position: "absolute", inset: 0,
          backgroundImage: `
            linear-gradient(rgba(255,255,255,0.025) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,255,255,0.025) 1px, transparent 1px)
          `,
          backgroundSize: "48px 48px",
        }} />
        {/* Top vignette */}
        <div style={{
          position: "absolute", inset: 0,
          background: "radial-gradient(ellipse 80% 60% at 50% 0%, rgba(91,80,240,0.08) 0%, transparent 60%)",
        }} />
      </div>

      {/* ── Left — form panel ────────────────────────────────────────────────── */}
      <div className="relative z-10 flex flex-col justify-center px-10 lg:px-16 py-10 w-full lg:max-w-[520px] shrink-0">
        {/* Logo */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="flex items-center gap-3 mb-12"
        >
          <div
            className="flex items-center justify-center w-10 h-10 rounded-xl"
            style={{
              background: "linear-gradient(135deg, #5b50f0, #8b5cf6)",
              boxShadow: "0 0 24px rgba(91,80,240,0.5)",
            }}
          >
            <GraduationCap className="w-5 h-5 text-white" />
          </div>
          <div>
            <span className="text-white" style={{ fontSize: 16, fontWeight: 800, letterSpacing: "-0.01em" }}>
              AI Timetable
            </span>
            <span
              className="ml-2 px-2 py-0.5 rounded-full align-middle"
              style={{ fontSize: 9, fontWeight: 700, background: "rgba(91,80,240,0.3)", color: "#a5b4fc", letterSpacing: "0.08em", textTransform: "uppercase" }}
            >
              PRO
            </span>
          </div>
        </motion.div>

        {/* Headline */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="mb-8"
        >
          <h1
            style={{
              fontSize: 32,
              fontWeight: 800,
              color: "#ffffff",
              lineHeight: 1.18,
              letterSpacing: "-0.02em",
              marginBottom: 12,
            }}
          >
            Smart scheduling
            <br />
            <span style={{
              backgroundImage: "linear-gradient(90deg, #818cf8, #c084fc, #38bdf8)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              backgroundClip: "text",
            }}>
              for every institution
            </span>
          </h1>
          <p style={{ fontSize: 14, color: "#6b7a99", lineHeight: 1.6 }}>
            Sign in or create your account instantly — your timetables are cloud-synced and ready.
          </p>
        </motion.div>

        {/* Glassmorphism form card */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.2 }}
          style={{
            background: "rgba(255,255,255,0.04)",
            backdropFilter: "blur(24px)",
            WebkitBackdropFilter: "blur(24px)",
            border: "1px solid rgba(255,255,255,0.08)",
            borderRadius: 20,
            padding: "28px 28px",
            boxShadow: "0 8px 32px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.07)",
          }}
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Institution */}
            <div>
              <Label
                htmlFor="institution"
                style={{ fontSize: 12, fontWeight: 600, color: "#9ca3af", display: "block", marginBottom: 6, letterSpacing: "0.04em", textTransform: "uppercase" }}
              >
                Institution Name
              </Label>
              <div className="relative">
                <ShieldCheck className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: "#4b5563" }} />
                <input
                  id="institution"
                  value={formData.institutionName}
                  onChange={(e) => setFormData({ ...formData, institutionName: e.target.value })}
                  disabled={isLoading}
                  placeholder="e.g. Stanford University"
                  style={{
                    width: "100%",
                    height: 44,
                    paddingLeft: 40,
                    paddingRight: 14,
                    background: "rgba(255,255,255,0.06)",
                    border: "1px solid rgba(255,255,255,0.1)",
                    borderRadius: 12,
                    color: "#f1f5f9",
                    fontSize: 14,
                    outline: "none",
                    fontFamily: "inherit",
                    transition: "border-color 0.2s",
                  }}
                  onFocus={(e) => (e.target.style.borderColor = "rgba(91,80,240,0.7)")}
                  onBlur={(e) => (e.target.style.borderColor = "rgba(255,255,255,0.1)")}
                />
              </div>
            </div>

            {/* Username */}
            <div>
              <Label
                htmlFor="username"
                style={{ fontSize: 12, fontWeight: 600, color: "#9ca3af", display: "block", marginBottom: 6, letterSpacing: "0.04em", textTransform: "uppercase" }}
              >
                Username
              </Label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: "#4b5563" }} />
                <input
                  id="username"
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                  disabled={isLoading}
                  placeholder="admin_123"
                  style={{
                    width: "100%",
                    height: 44,
                    paddingLeft: 40,
                    paddingRight: 14,
                    background: "rgba(255,255,255,0.06)",
                    border: "1px solid rgba(255,255,255,0.1)",
                    borderRadius: 12,
                    color: "#f1f5f9",
                    fontSize: 14,
                    outline: "none",
                    fontFamily: "inherit",
                    transition: "border-color 0.2s",
                  }}
                  onFocus={(e) => (e.target.style.borderColor = "rgba(91,80,240,0.7)")}
                  onBlur={(e) => (e.target.style.borderColor = "rgba(255,255,255,0.1)")}
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <Label
                htmlFor="password"
                style={{ fontSize: 12, fontWeight: 600, color: "#9ca3af", display: "block", marginBottom: 6, letterSpacing: "0.04em", textTransform: "uppercase" }}
              >
                Password
              </Label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: "#4b5563" }} />
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  disabled={isLoading}
                  placeholder="••••••••"
                  style={{
                    width: "100%",
                    height: 44,
                    paddingLeft: 40,
                    paddingRight: 44,
                    background: "rgba(255,255,255,0.06)",
                    border: "1px solid rgba(255,255,255,0.1)",
                    borderRadius: 12,
                    color: "#f1f5f9",
                    fontSize: 14,
                    outline: "none",
                    fontFamily: "inherit",
                    transition: "border-color 0.2s",
                  }}
                  onFocus={(e) => (e.target.style.borderColor = "rgba(91,80,240,0.7)")}
                  onBlur={(e) => (e.target.style.borderColor = "rgba(255,255,255,0.1)")}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 transition-colors"
                  style={{ color: "#4b5563" }}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Submit */}
            <motion.button
              type="submit"
              disabled={isLoading}
              whileHover={{ scale: isLoading ? 1 : 1.02 }}
              whileTap={{ scale: isLoading ? 1 : 0.98 }}
              className="w-full flex items-center justify-center gap-2.5 mt-2"
              style={{
                height: 48,
                background: isLoading
                  ? "rgba(91,80,240,0.4)"
                  : "linear-gradient(135deg, #5b50f0 0%, #7c3aed 100%)",
                borderRadius: 12,
                border: "none",
                color: "#fff",
                fontSize: 15,
                fontWeight: 700,
                cursor: isLoading ? "not-allowed" : "pointer",
                boxShadow: isLoading ? "none" : "0 0 24px rgba(91,80,240,0.45), 0 4px 12px rgba(0,0,0,0.3)",
                transition: "box-shadow 0.2s",
                fontFamily: "inherit",
              }}
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Authenticating…
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" />
                  Enter Dashboard
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </motion.button>
          </form>
        </motion.div>

        {/* Feature pills */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.5 }}
          className="mt-6 space-y-2"
        >
          {FEATURES.map((f, i) => (
            <div key={i} className="flex items-center gap-2.5">
              <CheckCircle className="w-3.5 h-3.5 shrink-0" style={{ color: "#6366f1" }} />
              <span style={{ fontSize: 12, color: "#6b7a99" }}>{f}</span>
            </div>
          ))}
        </motion.div>

        {/* Stats row */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.7 }}
          className="mt-8 flex items-center gap-8"
        >
          {STATS.map((s, i) => (
            <div key={i}>
              <p style={{ fontSize: 18, fontWeight: 800, color: "#fff", lineHeight: 1 }}>{s.value}</p>
              <p style={{ fontSize: 11, color: "#4b5563", marginTop: 3 }}>{s.label}</p>
            </div>
          ))}
        </motion.div>

        <p className="mt-6" style={{ fontSize: 10, color: "#374151", textTransform: "uppercase", letterSpacing: "0.14em", fontWeight: 600 }}>
          Secured by Supabase • End-to-end encrypted
        </p>
      </div>

      {/* ── Right — 3D timetable showcase ──────────────────────────────────── */}
      <div
        className="hidden lg:flex flex-1 relative z-10 items-center justify-center"
        style={{ perspective: "1200px" }}
      >
        {/* Glow behind model */}
        <div style={{
          position: "absolute",
          width: 400, height: 400,
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(91,80,240,0.25) 0%, transparent 70%)",
          filter: "blur(60px)",
        }} />

        {/* Floating label chips */}
        <motion.div
          animate={{ y: [0, -10, 0] }}
          transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
          style={{
            position: "absolute", top: "18%", left: "10%",
            background: "rgba(99,102,241,0.15)",
            backdropFilter: "blur(16px)",
            border: "1px solid rgba(99,102,241,0.3)",
            borderRadius: 100,
            padding: "6px 14px",
            display: "flex", alignItems: "center", gap: 8,
          }}
        >
          <Sparkles className="w-3.5 h-3.5" style={{ color: "#818cf8" }} />
          <span style={{ fontSize: 12, fontWeight: 700, color: "#c7d2fe" }}>AI-Generated</span>
        </motion.div>

        <motion.div
          animate={{ y: [0, 8, 0] }}
          transition={{ duration: 4, repeat: Infinity, ease: "easeInOut", delay: 1 }}
          style={{
            position: "absolute", top: "22%", right: "8%",
            background: "rgba(52,211,153,0.12)",
            backdropFilter: "blur(16px)",
            border: "1px solid rgba(52,211,153,0.25)",
            borderRadius: 100,
            padding: "6px 14px",
            display: "flex", alignItems: "center", gap: 6,
          }}
        >
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#34d399" }} />
          <span style={{ fontSize: 12, fontWeight: 700, color: "#6ee7b7" }}>Zero conflicts</span>
        </motion.div>

        <motion.div
          animate={{ y: [0, -6, 0] }}
          transition={{ duration: 5, repeat: Infinity, ease: "easeInOut", delay: 2 }}
          style={{
            position: "absolute", bottom: "22%", left: "8%",
            background: "rgba(251,146,60,0.12)",
            backdropFilter: "blur(16px)",
            border: "1px solid rgba(251,146,60,0.25)",
            borderRadius: 100,
            padding: "6px 14px",
          }}
        >
          <span style={{ fontSize: 12, fontWeight: 700, color: "#fdba74" }}>5 streams • 12 sections</span>
        </motion.div>

        <motion.div
          animate={{ y: [0, 10, 0] }}
          transition={{ duration: 3.5, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
          style={{
            position: "absolute", bottom: "18%", right: "10%",
            background: "rgba(139,92,246,0.12)",
            backdropFilter: "blur(16px)",
            border: "1px solid rgba(139,92,246,0.3)",
            borderRadius: 100,
            padding: "6px 14px",
          }}
        >
          <span style={{ fontSize: 12, fontWeight: 700, color: "#c4b5fd" }}>Generated in 0.3s</span>
        </motion.div>

        {/* 3D model container */}
        <div
          style={{
            width: 440,
            height: 340,
            transformStyle: "preserve-3d",
          }}
        >
          <TimetableModel3D />
        </div>

        {/* Brand watermark */}
        <div
          style={{
            position: "absolute", bottom: 32, left: "50%", transform: "translateX(-50%)",
            display: "flex", flexDirection: "column", alignItems: "center", gap: 8,
          }}
        >
          <p style={{ fontSize: 11, color: "#374151", letterSpacing: "0.12em", textTransform: "uppercase", fontWeight: 600 }}>
            Live timetable preview
          </p>
          <div style={{ display: "flex", gap: 6 }}>
            {["#6366f1", "#8b5cf6", "#22d3ee", "#fb923c", "#34d399"].map((c, i) => (
              <div key={i} style={{ width: 8, height: 8, borderRadius: 2, background: c, opacity: 0.7 }} />
            ))}
          </div>
        </div>
      </div>

      {/* Float keyframes */}
      <style>{`
        @keyframes floatA {
          0%, 100% { transform: translateY(0px) scale(1); }
          50% { transform: translateY(-30px) scale(1.05); }
        }
        @keyframes floatB {
          0%, 100% { transform: translateY(0px) scale(1); }
          50% { transform: translateY(20px) scale(0.97); }
        }
      `}</style>
    </div>
  );
}
