import { useMemo, useState, useEffect } from "react";
import {
  X, Sparkles, AlertTriangle, CheckCircle2, Users, TrendingUp,
  Lightbulb, RefreshCw, ChevronDown, ChevronUp, Zap,
  UserCheck, BarChart3, BookOpen, Clock, Search, Shield,
  ArrowRight, AlertCircle, Calendar,
} from "lucide-react";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { TimetableEntry, Teacher, Subject, TimeSlot, Stream } from "../types/timetable";

interface Props {
  allTimetables: Record<string, TimetableEntry[]>;
  teachers: Teacher[];
  subjects: Subject[];
  timeSlots: TimeSlot[];
  streams: Stream[];
  workingDays: string[];
  onApplyFix: (updatedTimetables: Record<string, TimetableEntry[]>) => void;
  onClose: () => void;
}

// ── Shared utilities ──────────────────────────────────────────────────────────

interface Conflict {
  type: "teacher" | "section";
  description: string;
  affectedKeys: string[];
  day: string;
  slotId: string;
  teacherId?: string;
  entries: TimetableEntry[];
}

function detectConflicts(allTimetables: Record<string, TimetableEntry[]>): Conflict[] {
  const conflicts: Conflict[] = [];
  const allEntries = Object.values(allTimetables).flat();

  const teacherSlotMap = new Map<string, TimetableEntry[]>();
  allEntries.forEach((e) => {
    const key = `${e.teacherId}::${e.day}::${e.timeSlotId}`;
    if (!teacherSlotMap.has(key)) teacherSlotMap.set(key, []);
    teacherSlotMap.get(key)!.push(e);
  });
  teacherSlotMap.forEach((entries, key) => {
    if (entries.length > 1) {
      const [teacherId, day, slotId] = key.split("::");
      conflicts.push({
        type: "teacher",
        description: `Teacher double-booked on ${day}`,
        affectedKeys: [...new Set(entries.map((e) => `${e.semester}-${e.streamId}-${e.section}`))],
        day, slotId, teacherId, entries,
      });
    }
  });

  const sectionSlotMap = new Map<string, TimetableEntry[]>();
  Object.entries(allTimetables).forEach(([key, entries]) => {
    entries.forEach((e) => {
      const k = `${key}::${e.day}::${e.timeSlotId}`;
      if (!sectionSlotMap.has(k)) sectionSlotMap.set(k, []);
      sectionSlotMap.get(k)!.push(e);
    });
  });
  sectionSlotMap.forEach((entries, key) => {
    if (entries.length > 1) {
      const parts = key.split("::");
      conflicts.push({
        type: "section",
        description: `Section has 2 subjects in same slot on ${parts[1]}`,
        affectedKeys: [parts[0]], day: parts[1], slotId: parts[2], entries,
      });
    }
  });

  return conflicts;
}

interface WorkloadStat {
  teacher: Teacher;
  totalPeriods: number;
  perDay: Record<string, number>;
  maxPerDay: number;
  isOverloaded: boolean;
}

function analyzeWorkload(allTimetables: Record<string, TimetableEntry[]>, teachers: Teacher[]): WorkloadStat[] {
  const allEntries = Object.values(allTimetables).flat();
  return teachers
    .map((teacher) => {
      const mine = allEntries.filter((e) => e.teacherId === teacher.id);
      const perDay: Record<string, number> = {};
      mine.forEach((e) => { perDay[e.day] = (perDay[e.day] ?? 0) + 1; });
      const maxPerDay = Math.max(0, ...Object.values(perDay));
      return { teacher, totalPeriods: mine.length, perDay, maxPerDay, isOverloaded: maxPerDay > teacher.maxHoursPerDay };
    })
    .filter((s) => s.totalPeriods > 0)
    .sort((a, b) => b.totalPeriods - a.totalPeriods);
}

function qualityScore(
  allTimetables: Record<string, TimetableEntry[]>,
  teachers: Teacher[],
  subjects: Subject[],
  workingDays: string[]
) {
  const allEntries = Object.values(allTimetables).flat();
  const conflicts = detectConflicts(allTimetables);
  const workload = analyzeWorkload(allTimetables, teachers);

  const conflictPenalty = conflicts.length * 15;
  const overloadPenalty = workload.filter((w) => w.isOverloaded).length * 10;

  let balanceScore = 0;
  let totalSections = 0;
  Object.values(allTimetables).forEach((entries) => {
    if (!entries.length) return;
    totalSections++;
    const perDay: Record<string, number> = {};
    entries.forEach((e) => { perDay[e.day] = (perDay[e.day] ?? 0) + 1; });
    const vals = Object.values(perDay);
    const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
    const variance = vals.reduce((a, b) => a + Math.abs(b - avg), 0) / vals.length;
    balanceScore += Math.max(0, 10 - variance * 2);
  });
  const avgBalance = totalSections > 0 ? balanceScore / totalSections : 10;

  let prefAdherence = 0, prefTotal = 0;
  teachers.forEach((t) => {
    if (!t.preferredSlotIds?.length && !t.preferredDays?.length) return;
    const mine = allEntries.filter((e) => e.teacherId === t.id);
    mine.forEach((e) => {
      prefTotal++;
      if ((!t.preferredSlotIds?.length || t.preferredSlotIds.includes(e.timeSlotId)) &&
          (!t.preferredDays?.length || t.preferredDays.includes(e.day))) prefAdherence++;
    });
  });
  const prefScore = prefTotal > 0 ? (prefAdherence / prefTotal) * 10 : 10;
  const score = Math.min(100, Math.max(0, Math.round(100 - conflictPenalty - overloadPenalty + avgBalance - 10 + prefScore - 10)));

  return {
    score,
    breakdown: [
      { label: "No conflicts", value: Math.max(0, 40 - conflictPenalty), max: 40, ok: conflicts.length === 0 },
      { label: "Teacher workload", value: Math.max(0, 30 - overloadPenalty), max: 30, ok: workload.filter((w) => w.isOverloaded).length === 0 },
      { label: "Day balance", value: Math.round(avgBalance), max: 10, ok: avgBalance >= 8 },
      { label: "Preference adherence", value: Math.round(prefScore), max: 10, ok: prefScore >= 8 },
    ],
  };
}

function findAlternativeSlot(
  entry: TimetableEntry,
  allTimetables: Record<string, TimetableEntry[]>,
  workingDays: string[],
  classSlotIds: string[]
): { day: string; slotId: string } | null {
  const currentKey = `${entry.semester}-${entry.streamId}-${entry.section}`;
  const sectionEntries = allTimetables[currentKey] ?? [];
  for (const day of workingDays) {
    for (const slotId of classSlotIds) {
      if (day === entry.day && slotId === entry.timeSlotId) continue;
      if (sectionEntries.some((e) => e.day === day && e.timeSlotId === slotId)) continue;
      const teacherBusy = Object.entries(allTimetables).some(([key, entries]) => {
        if (key === currentKey) return false;
        return entries.some((e) => e.teacherId === entry.teacherId && e.day === day && e.timeSlotId === slotId);
      });
      if (!teacherBusy) return { day, slotId };
    }
  }
  return null;
}

// ── Sub-components ────────────────────────────────────────────────────────────

function Tip({ icon, title, body, color }: { icon: React.ReactNode; title: string; body: string; color: string }) {
  const colors: Record<string, string> = {
    red: "border-red-200 bg-red-50", amber: "border-amber-200 bg-amber-50",
    blue: "border-blue-200 bg-blue-50", purple: "border-purple-200 bg-purple-50",
    indigo: "border-indigo-200 bg-indigo-50", green: "border-green-200 bg-green-50",
  };
  return (
    <div className={`p-3 rounded-lg border ${colors[color] ?? "border-gray-200 bg-gray-50"} flex gap-2`}>
      <div className="shrink-0 mt-0.5">{icon}</div>
      <div>
        <p className="text-xs font-semibold text-gray-800">{title}</p>
        <p className="text-[11px] text-gray-600 mt-0.5 leading-relaxed">{body}</p>
      </div>
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────

type Tab = "conflicts" | "workload" | "substitute" | "coverage" | "analytics" | "score";

export function TimetableAIPanel({ allTimetables, teachers, subjects, timeSlots, streams, workingDays, onApplyFix, onClose }: Props) {
  const [activeTab, setActiveTab] = useState<Tab>("conflicts");
  const [expandedConflict, setExpandedConflict] = useState<number | null>(null);
  const [fixing, setFixing] = useState<number | null>(null);
  const [fixingAll, setFixingAll] = useState(false);

  // Substitute finder state
  const [subAbsentTeacher, setSubAbsentTeacher] = useState("");
  const [subDay, setSubDay] = useState<string>(() => workingDays[0] ?? "");

  // Keep subDay valid if workingDays prop arrives late or changes
  useEffect(() => {
    if (workingDays.length > 0 && (!subDay || !workingDays.includes(subDay))) {
      setSubDay(workingDays[0]);
    }
  }, [workingDays]);

  const classSlotIds = timeSlots.filter((s) => s.type === "class").map((s) => s.id);
  const allEntries = useMemo(() => Object.values(allTimetables).flat(), [allTimetables]);

  const conflicts = useMemo(() => detectConflicts(allTimetables), [allTimetables]);
  const workload = useMemo(() => analyzeWorkload(allTimetables, teachers), [allTimetables, teachers]);
  const { score, breakdown } = useMemo(() => qualityScore(allTimetables, teachers, subjects, workingDays), [allTimetables, teachers, subjects, workingDays]);

  // ── Back-to-back detection ─────────────────────────────────────────────────
  const backToBackWarnings = useMemo(() => {
    const warnings: { teacher: Teacher; day: string; slots: string[]; count: number }[] = [];
    const classSlots = timeSlots.filter((s) => s.type === "class");
    teachers.forEach((teacher) => {
      workingDays.forEach((day) => {
        const teacherSlots = allEntries
          .filter((e) => e.teacherId === teacher.id && e.day === day)
          .map((e) => e.timeSlotId);
        const consecutive = classSlots.filter((s) => teacherSlots.includes(s.id));
        if (consecutive.length >= 3) {
          warnings.push({ teacher, day, slots: consecutive.map((s) => s.label ?? s.id), count: consecutive.length });
        }
      });
    });
    return warnings;
  }, [allEntries, teachers, workingDays, timeSlots]);

  // ── Coverage checker ──────────────────────────────────────────────────────
  const coverageIssues = useMemo(() => {
    const issues: { subject: Subject; streamName: string; section: string; required: number; actual: number; gap: number; semKey: string }[] = [];
    Object.entries(allTimetables).forEach(([key, entries]) => {
      // Parse "sem-streamId-section" — streamId may itself contain dashes so we use
      // first dash for sem and last dash for section boundary.
      const firstDash = key.indexOf("-");
      const lastDash = key.lastIndexOf("-");
      if (firstDash === -1 || lastDash <= firstDash) return;
      const sem = parseInt(key.substring(0, firstDash));
      if (isNaN(sem)) return;
      const streamId = key.substring(firstDash + 1, lastDash);
      const section = key.substring(lastDash + 1);
      const stream = streams.find((s) => s.id === streamId);

      const relevantSubjects = subjects.filter((s) => s.semester === sem && s.streams.includes(streamId));
      relevantSubjects.forEach((subject) => {
        const actual = entries.filter((e) => e.subjectId === subject.id).length;
        // Clamp gap to ≥ 0 — over-allocated subjects should not show as issues
        const gap = Math.max(0, subject.hoursPerWeek - actual);
        if (gap > 0) {
          issues.push({
            subject,
            streamName: stream?.name ?? streamId,
            section,
            required: subject.hoursPerWeek,
            actual,
            gap,
            semKey: key,
          });
        }
      });
    });
    // Sort biggest gap first (most urgent)
    return issues.sort((a, b) => b.gap - a.gap);
  }, [allTimetables, subjects, streams]);

  // ── Teacher workload map (total periods across all sections) ─────────────
  const teacherPeriodCount = useMemo(() => {
    const map = new Map<string, number>();
    allEntries.forEach((e) => map.set(e.teacherId, (map.get(e.teacherId) ?? 0) + 1));
    return map;
  }, [allEntries]);

  // ── Substitute finder ─────────────────────────────────────────────────────
  const substituteResults = useMemo(() => {
    if (!subAbsentTeacher || !subDay) return [];
    const absentEntries = allEntries.filter((e) => e.teacherId === subAbsentTeacher && e.day === subDay);
    // Sort by time slot order for clarity
    const classSlotOrder = timeSlots.filter((s) => s.type === "class").map((s) => s.id);
    const sorted = [...absentEntries].sort(
      (a, b) => classSlotOrder.indexOf(a.timeSlotId) - classSlotOrder.indexOf(b.timeSlotId)
    );
    return sorted.map((e) => {
      const slot = timeSlots.find((s) => s.id === e.timeSlotId);
      const subject = subjects.find((s) => s.id === e.subjectId);
      const stream = streams.find((s) => s.id === e.streamId);
      // All teachers already teaching at this day+slot (excluding the absent teacher)
      const busyTeacherIds = new Set(
        allEntries
          .filter((x) => x.teacherId !== subAbsentTeacher && x.day === subDay && x.timeSlotId === e.timeSlotId)
          .map((x) => x.teacherId)
      );
      // Free teachers sorted by current weekly load (least loaded first)
      const available = teachers
        .filter((t) => t.id !== subAbsentTeacher && !busyTeacherIds.has(t.id))
        .sort((a, b) => (teacherPeriodCount.get(a.id) ?? 0) - (teacherPeriodCount.get(b.id) ?? 0));
      return { entry: e, slot, subject, stream, available };
    });
  }, [subAbsentTeacher, subDay, allEntries, teachers, subjects, streams, timeSlots, teacherPeriodCount]);

  // ── Analytics ─────────────────────────────────────────────────────────────
  const analytics = useMemo(() => {
    const totalPeriods = allEntries.length;
    const totalSections = Object.keys(allTimetables).length;
    const periodsByDay: Record<string, number> = {};
    workingDays.forEach((d) => { periodsByDay[d] = allEntries.filter((e) => e.day === d).length; });
    const busiestDay = workingDays.reduce((a, b) => (periodsByDay[a] >= periodsByDay[b] ? a : b), workingDays[0] ?? "");
    const lightestDay = workingDays.reduce((a, b) => (periodsByDay[a] <= periodsByDay[b] ? a : b), workingDays[0] ?? "");

    const subjectUsage = subjects
      .map((s) => ({ subject: s, count: allEntries.filter((e) => e.subjectId === s.id).length }))
      .filter((x) => x.count > 0)
      .sort((a, b) => b.count - a.count);

    const semesterCompletion: Record<number, { generated: number; total: number }> = {};
    streams.forEach((stream) => {
      [1,2,3,4,5,6,7,8].forEach((sem) => {
        const hasSubjects = subjects.some((s) => s.semester === sem && s.streams.includes(stream.id));
        if (!hasSubjects) return;
        if (!semesterCompletion[sem]) semesterCompletion[sem] = { generated: 0, total: 0 };
        stream.sections.forEach((sec) => {
          semesterCompletion[sem].total++;
          if (allTimetables[`${sem}-${stream.id}-${sec}`]) semesterCompletion[sem].generated++;
        });
      });
    });

    return { totalPeriods, totalSections, periodsByDay, busiestDay, lightestDay, subjectUsage, semesterCompletion };
  }, [allEntries, allTimetables, workingDays, subjects, streams]);

  // ── Handlers ─────────────────────────────────────────────────────────────

  const handleAutoFix = (conflictIdx: number) => {
    setFixing(conflictIdx);
    const conflict = conflicts[conflictIdx];
    const updated = { ...allTimetables };
    for (const entry of conflict.entries.slice(1)) {
      const key = `${entry.semester}-${entry.streamId}-${entry.section}`;
      const alt = findAlternativeSlot(entry, updated, workingDays, classSlotIds);
      if (alt) {
        updated[key] = (updated[key] ?? []).map((e) =>
          e.day === entry.day && e.timeSlotId === entry.timeSlotId && e.teacherId === entry.teacherId
            ? { ...e, day: alt.day, timeSlotId: alt.slotId }
            : e
        );
        break;
      }
    }
    onApplyFix(updated);
    setTimeout(() => setFixing(null), 600);
  };

  const handleFixAll = () => {
    setFixingAll(true);
    let updated = { ...allTimetables };
    let fixed = 0;
    for (let i = 0; i < conflicts.length; i++) {
      const c = conflicts[i];
      if (c.type !== "teacher") continue;
      for (const entry of c.entries.slice(1)) {
        const key = `${entry.semester}-${entry.streamId}-${entry.section}`;
        const alt = findAlternativeSlot(entry, updated, workingDays, classSlotIds);
        if (alt) {
          updated[key] = (updated[key] ?? []).map((e) =>
            e.day === entry.day && e.timeSlotId === entry.timeSlotId && e.teacherId === entry.teacherId
              ? { ...e, day: alt.day, timeSlotId: alt.slotId }
              : e
          );
          fixed++;
          break;
        }
      }
    }
    onApplyFix(updated);
    setTimeout(() => setFixingAll(false), 800);
  };

  const scoreColor = score >= 80 ? "text-green-600" : score >= 60 ? "text-amber-500" : "text-red-600";
  const scoreBg = score >= 80 ? "bg-green-50 border-green-200" : score >= 60 ? "bg-amber-50 border-amber-200" : "bg-red-50 border-red-200";

  const tabs: { id: Tab; label: string; icon: React.ReactNode; badge?: number; badgeColor?: string }[] = [
    { id: "conflicts", label: "Conflicts", icon: <AlertTriangle className="w-3 h-3" />, badge: conflicts.length, badgeColor: conflicts.length > 0 ? "bg-red-500" : "bg-green-500" },
    { id: "workload", label: "Workload", icon: <Users className="w-3 h-3" />, badge: workload.filter((w) => w.isOverloaded).length || undefined, badgeColor: "bg-amber-500" },
    { id: "substitute", label: "Substitute", icon: <UserCheck className="w-3 h-3" /> },
    { id: "coverage", label: "Coverage", icon: <BookOpen className="w-3 h-3" />, badge: coverageIssues.length || undefined, badgeColor: "bg-orange-500" },
    { id: "analytics", label: "Analytics", icon: <BarChart3 className="w-3 h-3" /> },
    { id: "score", label: "Score", icon: <Shield className="w-3 h-3" /> },
  ];

  return (
    <div className="fixed right-0 top-0 h-full w-[400px] bg-white border-l border-gray-200 shadow-2xl z-50 flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-purple-600 to-indigo-600 text-white shrink-0">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4" />
          <div>
            <p className="font-bold text-sm">AI Timetable Analyzer</p>
            <p className="text-[11px] opacity-75">{Object.keys(allTimetables).length} sections · {Object.values(allTimetables).flat().length} periods</p>
          </div>
        </div>
        <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/20 transition-colors">
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Score pill */}
      <div className={`mx-3 mt-3 p-3 rounded-xl border flex items-center justify-between shrink-0 ${scoreBg}`}>
        <div>
          <p className="text-[11px] text-gray-500 font-medium">Quality Score</p>
          <p className={`text-3xl font-black ${scoreColor}`}>{score}<span className="text-sm font-normal opacity-60">/100</span></p>
        </div>
        <div className="text-right space-y-0.5">
          <p className="text-[11px] text-gray-500">{conflicts.length} conflict{conflicts.length !== 1 ? "s" : ""}</p>
          <p className="text-[11px] text-gray-500">{backToBackWarnings.length} back-to-back</p>
          <p className="text-[11px] text-gray-500">{coverageIssues.length} coverage gap{coverageIssues.length !== 1 ? "s" : ""}</p>
        </div>
      </div>

      {/* Tabs — scrollable row */}
      <div className="flex border-b border-gray-200 shrink-0 overflow-x-auto">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex-shrink-0 py-2 px-2.5 text-[11px] font-semibold flex items-center gap-1 border-b-2 transition-colors whitespace-nowrap ${
              activeTab === tab.id ? "border-purple-500 text-purple-700" : "border-transparent text-gray-500 hover:text-gray-700"
            }`}
          >
            {tab.icon}
            {tab.label}
            {tab.badge !== undefined && (
              <span className={`rounded-full px-1.5 text-[9px] ${tab.badge > 0 ? tab.badgeColor : "bg-green-500"} text-white font-bold`}>
                {tab.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3">

        {/* ── CONFLICTS ── */}
        {activeTab === "conflicts" && (
          <>
            {conflicts.length > 1 && (
              <Button
                size="sm"
                className="w-full h-8 text-xs bg-red-600 hover:bg-red-700 text-white"
                onClick={handleFixAll}
                disabled={fixingAll}
              >
                {fixingAll
                  ? <><RefreshCw className="w-3 h-3 mr-1.5 animate-spin" /> Fixing all…</>
                  : <><Zap className="w-3 h-3 mr-1.5" /> Auto-Fix All {conflicts.length} Conflicts</>}
              </Button>
            )}
            {conflicts.length === 0 ? (
              <div className="text-center py-10">
                <CheckCircle2 className="w-10 h-10 text-green-500 mx-auto mb-2" />
                <p className="font-semibold text-green-700">No conflicts!</p>
                <p className="text-xs text-gray-400 mt-1">All timetables are conflict-free.</p>
              </div>
            ) : (
              conflicts.map((c, idx) => {
                const teacherName = c.teacherId ? teachers.find((t) => t.id === c.teacherId)?.name : undefined;
                const slot = timeSlots.find((s) => s.id === c.slotId);
                const isExpanded = expandedConflict === idx;
                return (
                  <div key={idx} className="rounded-lg border border-red-200 bg-red-50 overflow-hidden">
                    <button onClick={() => setExpandedConflict(isExpanded ? null : idx)} className="w-full flex items-start gap-2 p-3 text-left">
                      <AlertTriangle className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-red-800">{c.description}</p>
                        {teacherName && <p className="text-[11px] text-red-600 mt-0.5">{teacherName}</p>}
                        <p className="text-[11px] text-red-500">{c.day} — {slot?.label ?? c.slotId}</p>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {c.affectedKeys.map((k) => <Badge key={k} className="text-[9px] bg-red-100 text-red-700 border-red-200 px-1.5">{k}</Badge>)}
                        </div>
                      </div>
                      {isExpanded ? <ChevronUp className="w-3.5 h-3.5 text-red-400 shrink-0" /> : <ChevronDown className="w-3.5 h-3.5 text-red-400 shrink-0" />}
                    </button>
                    {isExpanded && (
                      <div className="px-3 pb-3 border-t border-red-200 pt-2 space-y-1">
                        {c.entries.map((e, i) => {
                          const sub = subjects.find((s) => s.id === e.subjectId);
                          const stream = streams.find((s) => s.id === e.streamId);
                          return (
                            <p key={i} className="text-[11px] text-red-600">
                              • {sub?.name ?? "Unknown"} — Sem {e.semester}, {stream?.name} / Sec {e.section}
                            </p>
                          );
                        })}
                        {c.type === "teacher" && (
                          <Button size="sm" className="mt-2 h-7 text-xs bg-red-600 hover:bg-red-700 text-white w-full" onClick={() => handleAutoFix(idx)} disabled={fixing === idx}>
                            {fixing === idx ? <><RefreshCw className="w-3 h-3 mr-1 animate-spin" /> Fixing…</> : <><Zap className="w-3 h-3 mr-1" /> Auto-Fix</>}
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {/* Back-to-back warnings */}
            {backToBackWarnings.length > 0 && (
              <div className="mt-2">
                <p className="text-[11px] font-bold text-amber-700 uppercase tracking-wide mb-2 flex items-center gap-1">
                  <Clock className="w-3 h-3" /> Back-to-Back Warnings ({backToBackWarnings.length})
                </p>
                {backToBackWarnings.map((w, i) => (
                  <div key={i} className="p-2.5 rounded-lg border border-amber-200 bg-amber-50 mb-2">
                    <p className="text-xs font-semibold text-amber-800">{w.teacher.name}</p>
                    <p className="text-[11px] text-amber-700">{w.day}: {w.count} consecutive periods</p>
                    <p className="text-[10px] text-amber-600 mt-0.5">{w.slots.join(" → ")}</p>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* ── WORKLOAD ── */}
        {activeTab === "workload" && (
          <>
            <p className="text-xs text-gray-500">
              Weekly periods per teacher across all sections. Max = days × daily limit.
            </p>
            {workload.length === 0
              ? <p className="text-center text-gray-400 text-sm py-8">No timetable data yet.</p>
              : workload.map((w) => {
                  const maxPossible = workingDays.length * w.teacher.maxHoursPerDay;
                  const fillPct = Math.min(100, (w.totalPeriods / Math.max(maxPossible, 1)) * 100);
                  // Per-day: flag any day over the limit
                  const dayEntries = Object.entries(w.perDay);
                  const overloadedDays = dayEntries.filter(([, c]) => c > w.teacher.maxHoursPerDay);
                  return (
                    <div key={w.teacher.id} className={`p-3 rounded-lg border ${w.isOverloaded ? "border-red-200 bg-red-50" : "border-gray-200 bg-gray-50"}`}>
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <Users className="w-3.5 h-3.5 text-gray-500 shrink-0" />
                          <span className="text-xs font-semibold text-gray-800 truncate max-w-[140px]">{w.teacher.name}</span>
                          {w.isOverloaded && (
                            <Badge className="text-[9px] bg-red-500 text-white px-1.5 h-4 shrink-0">Overloaded</Badge>
                          )}
                        </div>
                        <div className="text-right shrink-0 ml-2">
                          <span className="text-xs font-bold text-gray-700">{w.totalPeriods}</span>
                          <span className="text-[10px] text-gray-400">/{maxPossible}</span>
                        </div>
                      </div>
                      {/* Weekly load bar */}
                      <div className="h-2 bg-gray-200 rounded-full overflow-hidden mb-1.5">
                        <div
                          className={`h-full rounded-full transition-all ${
                            fillPct >= 100 ? "bg-red-500" : fillPct >= 80 ? "bg-amber-500" : "bg-blue-500"
                          }`}
                          style={{ width: `${fillPct}%` }}
                        />
                      </div>
                      {/* Per-day breakdown */}
                      <div className="flex flex-wrap gap-x-3 gap-y-0.5">
                        {workingDays.map((day) => {
                          const count = w.perDay[day] ?? 0;
                          const over = count > w.teacher.maxHoursPerDay;
                          return (
                            <span key={day} className={`text-[10px] ${over ? "text-red-600 font-bold" : "text-gray-500"}`}>
                              {day.slice(0, 3)}: <strong>{count}</strong>
                              {over && " ⚠"}
                            </span>
                          );
                        })}
                      </div>
                      {overloadedDays.length > 0 && (
                        <p className="text-[10px] text-red-600 mt-1">
                          Exceeds {w.teacher.maxHoursPerDay}h/day on:{" "}
                          {overloadedDays.map(([d]) => d.slice(0, 3)).join(", ")}
                        </p>
                      )}
                    </div>
                  );
                })}
          </>
        )}

        {/* ── SUBSTITUTE FINDER ── */}
        {activeTab === "substitute" && (
          <>
            <div className="p-3 rounded-lg bg-blue-50 border border-blue-200">
              <p className="text-xs font-semibold text-blue-800 flex items-center gap-1 mb-1">
                <UserCheck className="w-3.5 h-3.5" /> Teacher Substitution Finder
              </p>
              <p className="text-[11px] text-blue-700">Select an absent teacher and day to find available substitutes for each of their classes.</p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-[11px] font-semibold text-gray-600 uppercase tracking-wide">Absent Teacher</label>
                <select
                  value={subAbsentTeacher}
                  onChange={(e) => setSubAbsentTeacher(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-gray-200 text-xs px-3 py-2 bg-white focus:outline-none focus:border-blue-400"
                >
                  <option value="">Select teacher…</option>
                  {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-semibold text-gray-600 uppercase tracking-wide">Absent Day</label>
                <select
                  value={subDay}
                  onChange={(e) => setSubDay(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-gray-200 text-xs px-3 py-2 bg-white focus:outline-none focus:border-blue-400"
                >
                  {workingDays.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
            </div>

            {subAbsentTeacher && (
              <div className="space-y-2 mt-1">
                {substituteResults.length === 0 ? (
                  <div className="text-center py-6">
                    <CheckCircle2 className="w-8 h-8 text-green-400 mx-auto mb-1" />
                    <p className="text-xs text-gray-500">No classes on {subDay} for this teacher.</p>
                  </div>
                ) : (
                  <>
                    <p className="text-[11px] font-bold text-gray-600 uppercase tracking-wide">
                      {substituteResults.length} class{substituteResults.length > 1 ? "es" : ""} need{substituteResults.length === 1 ? "s" : ""} a substitute
                    </p>
                    {substituteResults.map((r, i) => (
                      <div key={i} className="p-3 rounded-lg border border-gray-200 bg-white">
                        <div className="flex items-start justify-between mb-2">
                          <div>
                            <p className="text-xs font-semibold text-gray-800">{r.subject?.name ?? "Unknown"}</p>
                            <p className="text-[11px] text-gray-500">{r.slot?.label} — {r.stream?.name} / Sec {r.entry.section}</p>
                          </div>
                          <Badge variant="outline" className="text-[10px] shrink-0">Sem {r.entry.semester}</Badge>
                        </div>
                        {r.available.length === 0 ? (
                          <p className="text-[11px] text-red-500 flex items-center gap-1"><AlertCircle className="w-3 h-3" /> No free teacher available at this slot</p>
                        ) : (
                          <div>
                            <p className="text-[11px] text-green-700 font-semibold mb-1.5">
                              Available substitutes — sorted by least load:
                            </p>
                            <div className="space-y-1">
                              {r.available.slice(0, 6).map((t) => {
                                const load = teacherPeriodCount.get(t.id) ?? 0;
                                const maxLoad = workingDays.length * t.maxHoursPerDay;
                                const overloaded = load > maxLoad;
                                return (
                                  <div key={t.id} className="flex items-center justify-between px-2 py-1.5 rounded-md bg-green-50 border border-green-200">
                                    <span className="flex items-center gap-1 text-[11px] text-green-800 font-medium">
                                      <UserCheck className="w-2.5 h-2.5 shrink-0" />
                                      {t.name}
                                    </span>
                                    <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${overloaded ? "bg-red-100 text-red-600" : "bg-blue-50 text-blue-600"}`}>
                                      {load}/{maxLoad} periods
                                    </span>
                                  </div>
                                );
                              })}
                              {r.available.length > 6 && (
                                <p className="text-[11px] text-gray-400 pl-1">+{r.available.length - 6} more available</p>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </>
                )}
              </div>
            )}
          </>
        )}

        {/* ── COVERAGE CHECKER ── */}
        {activeTab === "coverage" && (
          <>
            <div className="p-3 rounded-lg bg-orange-50 border border-orange-200">
              <p className="text-xs font-semibold text-orange-800 flex items-center gap-1 mb-1">
                <BookOpen className="w-3.5 h-3.5" /> Subject Coverage Checker
              </p>
              <p className="text-[11px] text-orange-700">Compares each subject's required hours/week against the periods actually scheduled.</p>
            </div>
            {coverageIssues.length === 0 ? (
              <div className="text-center py-10">
                <CheckCircle2 className="w-10 h-10 text-green-500 mx-auto mb-2" />
                <p className="font-semibold text-green-700">Full coverage!</p>
                <p className="text-xs text-gray-400 mt-1">Every subject has all required periods scheduled.</p>
              </div>
            ) : (
              coverageIssues.map((issue, i) => {
                const { gap } = issue; // already clamped to ≥ 0 in computation
                const pct = issue.required > 0 ? Math.round((issue.actual / issue.required) * 100) : 0;
                return (
                  <div key={i} className="p-3 rounded-lg border border-orange-200 bg-orange-50">
                    <div className="flex items-start justify-between mb-1.5">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-gray-800 truncate">{issue.subject.name}</p>
                        <p className="text-[11px] text-gray-500">{issue.streamName} / Sec {issue.section}</p>
                      </div>
                      <Badge className="text-[9px] bg-orange-500 text-white shrink-0 ml-2">
                        Missing {gap} period{gap !== 1 ? "s" : ""}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
                        <div className="h-full bg-orange-400 rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="text-[10px] text-gray-600 shrink-0">{issue.actual}/{issue.required}</span>
                    </div>
                    <p className="text-[10px] text-orange-700 mt-1">
                      {issue.actual === 0
                        ? "No periods scheduled yet — regenerate this section"
                        : `Scheduled ${issue.actual} of ${issue.required} required — regenerate to fill gap`}
                    </p>
                  </div>
                );
              })
            )}
          </>
        )}

        {/* ── ANALYTICS ── */}
        {activeTab === "analytics" && (
          <>
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: "Total Periods", value: analytics.totalPeriods, color: "bg-blue-50 text-blue-700" },
                { label: "Sections", value: analytics.totalSections, color: "bg-indigo-50 text-indigo-700" },
                { label: "Active Teachers", value: workload.length, color: "bg-green-50 text-green-700" },
                { label: "Coverage Gaps", value: coverageIssues.length, color: coverageIssues.length > 0 ? "bg-orange-50 text-orange-700" : "bg-green-50 text-green-700" },
              ].map((stat) => (
                <div key={stat.label} className={`rounded-xl p-3 ${stat.color}`}>
                  <p className="text-2xl font-black">{stat.value}</p>
                  <p className="text-[11px] font-medium opacity-80">{stat.label}</p>
                </div>
              ))}
            </div>

            {/* Day distribution */}
            <div>
              <p className="text-[11px] font-bold text-gray-600 uppercase tracking-wide mb-2">Periods per Day</p>
              <div className="space-y-1.5">
                {workingDays.map((day) => {
                  const count = analytics.periodsByDay[day] ?? 0;
                  const max = Math.max(...Object.values(analytics.periodsByDay), 1);
                  return (
                    <div key={day} className="flex items-center gap-2">
                      <span className="text-[11px] text-gray-600 w-16 shrink-0">{day.slice(0, 3)}</span>
                      <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${day === analytics.busiestDay ? "bg-purple-500" : "bg-blue-400"}`}
                          style={{ width: `${(count / max) * 100}%` }}
                        />
                      </div>
                      <span className="text-[11px] text-gray-500 w-8 text-right">{count}</span>
                    </div>
                  );
                })}
              </div>
              <p className="text-[10px] text-gray-400 mt-1.5">
                Busiest: <strong>{analytics.busiestDay}</strong> · Lightest: <strong>{analytics.lightestDay}</strong>
              </p>
            </div>

            {/* Semester completion */}
            {Object.entries(analytics.semesterCompletion).length > 0 && (
              <div>
                <p className="text-[11px] font-bold text-gray-600 uppercase tracking-wide mb-2">Semester Completion</p>
                <div className="space-y-1.5">
                  {Object.entries(analytics.semesterCompletion)
                    .sort(([a], [b]) => Number(a) - Number(b))
                    .map(([sem, { generated, total }]) => {
                      const pct = total > 0 ? Math.round((generated / total) * 100) : 0;
                      return (
                        <div key={sem} className="flex items-center gap-2">
                          <span className="text-[11px] text-gray-600 w-14 shrink-0">Sem {sem}</span>
                          <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                            <div className={`h-full rounded-full ${pct === 100 ? "bg-green-500" : pct > 0 ? "bg-blue-400" : "bg-gray-300"}`} style={{ width: `${pct}%` }} />
                          </div>
                          <span className="text-[11px] text-gray-500 w-12 text-right shrink-0">{generated}/{total}</span>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}

            {/* Top subjects */}
            {analytics.subjectUsage.length > 0 && (
              <div>
                <p className="text-[11px] font-bold text-gray-600 uppercase tracking-wide mb-2">Most Scheduled Subjects</p>
                {analytics.subjectUsage.slice(0, 5).map((item, i) => (
                  <div key={item.subject.id} className="flex items-center gap-2 mb-1.5">
                    <span className="text-[10px] font-bold text-gray-400 w-4">{i + 1}</span>
                    <span className="text-[11px] text-gray-700 flex-1 truncate">{item.subject.name}</span>
                    <Badge variant="outline" className="text-[10px] shrink-0">{item.count}</Badge>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* ── SCORE ── */}
        {activeTab === "score" && (
          <>
            <div className={`text-center py-4 rounded-xl border ${scoreBg}`}>
              <p className={`text-5xl font-black ${scoreColor}`}>{score}</p>
              <p className="text-xs text-gray-500 mt-1">out of 100</p>
            </div>
            <div className="space-y-2.5">
              {breakdown.map((b) => (
                <div key={b.label} className="flex items-center gap-3">
                  <div className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${b.ok ? "bg-green-100" : "bg-amber-100"}`}>
                    {b.ok ? <CheckCircle2 className="w-3 h-3 text-green-600" /> : <AlertTriangle className="w-3 h-3 text-amber-500" />}
                  </div>
                  <div className="flex-1">
                    <div className="flex justify-between text-xs mb-0.5">
                      <span className="text-gray-700 font-medium">{b.label}</span>
                      <span className="text-gray-500">{b.value}/{b.max}</span>
                    </div>
                    <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${b.ok ? "bg-green-500" : "bg-amber-400"}`} style={{ width: `${(b.value / b.max) * 100}%` }} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-2 p-3 bg-indigo-50 border border-indigo-200 rounded-xl">
              <p className="text-xs text-indigo-800 font-semibold mb-2 flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5" /> Improvement plan
              </p>
              <div className="space-y-1.5">
                {conflicts.length > 0 && (
                  <p className="text-[11px] text-indigo-700 flex items-center gap-1.5">
                    <ArrowRight className="w-3 h-3 shrink-0" /> Fix {conflicts.length} conflict{conflicts.length > 1 ? "s" : ""} → +{Math.min(40, conflicts.length * 15)} pts
                  </p>
                )}
                {workload.filter((w) => w.isOverloaded).length > 0 && (
                  <p className="text-[11px] text-indigo-700 flex items-center gap-1.5">
                    <ArrowRight className="w-3 h-3 shrink-0" /> Resolve {workload.filter((w) => w.isOverloaded).length} overload{workload.filter((w) => w.isOverloaded).length > 1 ? "s" : ""} → +{workload.filter((w) => w.isOverloaded).length * 10} pts
                  </p>
                )}
                {backToBackWarnings.length > 0 && (
                  <p className="text-[11px] text-indigo-700 flex items-center gap-1.5">
                    <ArrowRight className="w-3 h-3 shrink-0" /> Reduce {backToBackWarnings.length} back-to-back session{backToBackWarnings.length > 1 ? "s" : ""} for better teacher welfare
                  </p>
                )}
                {teachers.some((t) => !t.preferredSlotIds?.length) && (
                  <p className="text-[11px] text-indigo-700 flex items-center gap-1.5">
                    <ArrowRight className="w-3 h-3 shrink-0" /> Set slot preferences for teachers to improve adherence score
                  </p>
                )}
              </div>
            </div>

            {/* Suggestions */}
            <div className="space-y-2 mt-1">
              <p className="text-[11px] font-bold text-gray-600 uppercase tracking-wide">Quick Tips</p>
              {conflicts.length > 0 && <Tip icon={<AlertTriangle className="w-4 h-4 text-red-500" />} title={`${conflicts.length} conflict${conflicts.length > 1 ? "s" : ""} detected`} body='Go to Conflicts tab and click "Auto-Fix All" for one-click resolution.' color="red" />}
              {backToBackWarnings.length > 0 && <Tip icon={<Clock className="w-4 h-4 text-amber-500" />} title="Back-to-back teaching detected" body="Use drag & drop in the timetable to insert a free period between consecutive classes." color="amber" />}
              <Tip icon={<Lightbulb className="w-4 h-4 text-purple-500" />} title="Drag & Drop to fine-tune" body="Drag subject cards within any timetable to reschedule. Green = valid, Red = conflict." color="purple" />
              {!workload.some((w) => w.isOverloaded) && conflicts.length === 0 && (
                <Tip icon={<CheckCircle2 className="w-4 h-4 text-green-500" />} title="Excellent timetable!" body="No conflicts or overloads. The timetable is production-ready." color="green" />
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
