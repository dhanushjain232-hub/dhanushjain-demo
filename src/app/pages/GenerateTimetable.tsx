import { useState, useEffect, useRef } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Label } from "../components/ui/label";
import { Badge } from "../components/ui/badge";
import { Progress } from "../components/ui/progress";
import {
  Sparkles,
  CheckCircle,
  AlertCircle,
  Loader2,
  Eye,
  Download,
  BookOpen,
  Zap,
  GraduationCap,
  Users,
  Clock,
  LayoutGrid,
} from "lucide-react";
import { useTimetable } from "../context/TimetableContext";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import { Checkbox } from "../components/ui/checkbox";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "../components/ui/accordion";
import {
  generateTimetable,
  validateTimetable,
} from "../utils/timetableGenerator";
import { TimetableEntry } from "../types/timetable";
import { useNavigate } from "react-router";

interface GenerationProgress {
  currentSemester: number;
  currentStream: string;
  currentSection: string;
  completedSections: number;
  totalSections: number;
  log: string[];
}

interface GenerationResults {
  success: boolean;
  message: string;
  conflicts: string[];
  totalPeriods: number;
  semesterBreakdown: { sem: number; sections: number; periods: number }[];
}

export function GenerateTimetable() {
  const { state, setTimetables } = useTimetable();
  const navigate = useNavigate();

  const [selectedSemester, setSelectedSemester] = useState<number>(1);
  const [generating, setGenerating] = useState(false);
  const [progress, setProgress] = useState<GenerationProgress | null>(null);
  const [generationResults, setGenerationResults] =
    useState<GenerationResults | null>(null);
  const [activeMode, setActiveMode] = useState<"single" | "all" | null>(null);
  const logRef = useRef<HTMLDivElement>(null);

  // Track which subjects the user wants to include
  const [includedSubjectIds, setIncludedSubjectIds] = useState<Set<string>>(
    new Set()
  );

  useEffect(() => {
    setIncludedSubjectIds(new Set(state.subjects.map((s) => s.id)));
  }, [state.subjects]);

  // Auto-scroll log
  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [progress?.log]);

  const toggleSubject = (subjectId: string) => {
    const next = new Set(includedSubjectIds);
    if (next.has(subjectId)) next.delete(subjectId);
    else next.add(subjectId);
    setIncludedSubjectIds(next);
  };

  // ── One-Click: Generate ALL Semesters × Sections ──────────────────────────
  const handleGenerateEverything = async () => {
    if (
      state.teachers.length === 0 ||
      state.streams.length === 0 ||
      state.subjects.length === 0
    ) {
      toast.error("Please complete the configuration first (teachers, streams, subjects)");
      return;
    }

    // Count total sections across all semesters
    const jobs: { semester: number; streamId: string; streamName: string; section: string }[] = [];
    for (let sem = 1; sem <= 8; sem++) {
      const hasSubjects = state.subjects.some(
        (s) => s.semester === sem && includedSubjectIds.has(s.id)
      );
      if (!hasSubjects) continue;
      for (const stream of state.streams) {
        const hasStreamSubjects = state.subjects.some(
          (s) =>
            s.semester === sem &&
            includedSubjectIds.has(s.id) &&
            s.streams.includes(stream.id)
        );
        if (!hasStreamSubjects) continue;
        for (const section of stream.sections) {
          jobs.push({ semester: sem, streamId: stream.id, streamName: stream.name, section });
        }
      }
    }

    if (jobs.length === 0) {
      toast.error("No subjects selected or no matching stream assignments found");
      return;
    }

    setGenerating(true);
    setActiveMode("all");
    setGenerationResults(null);
    setProgress({
      currentSemester: 0,
      currentStream: "",
      currentSection: "",
      completedSections: 0,
      totalSections: jobs.length,
      log: [`🚀 Starting full generation: ${jobs.length} section-timetables to create...`],
    });

    await new Promise((r) => setTimeout(r, 100));

    try {
      const newTimetables: { [key: string]: TimetableEntry[] } = {};
      let totalEntries: TimetableEntry[] = [];
      const semBreakdown: { [sem: number]: { sections: number; periods: number } } = {};

      for (let i = 0; i < jobs.length; i++) {
        const { semester, streamId, streamName, section } = jobs[i];

        setProgress((prev) =>
          prev
            ? {
                ...prev,
                currentSemester: semester,
                currentStream: streamName,
                currentSection: section,
                completedSections: i,
                log: [
                  ...prev.log,
                  `📅 Sem ${semester} › ${streamName} › Section ${section}…`,
                ],
              }
            : prev
        );

        // tiny yield so React re-renders
        await new Promise((r) => setTimeout(r, 10));

        const relevantSubjects = state.subjects.filter(
          (s) =>
            s.semester === semester &&
            includedSubjectIds.has(s.id) &&
            s.streams.includes(streamId)
        );

        const entries = generateTimetable({
          semester,
          streamId,
          section,
          subjects: relevantSubjects,
          teachers: state.teachers,
          streams: state.streams,
          timeSlots: state.timeSlots,
          workingDays: state.workingDays,
          existingEntries: totalEntries,
        });

        const key = `${semester}-${streamId}-${section}`;
        newTimetables[key] = entries;
        totalEntries = [...totalEntries, ...entries];

        if (!semBreakdown[semester])
          semBreakdown[semester] = { sections: 0, periods: 0 };
        semBreakdown[semester].sections += 1;
        semBreakdown[semester].periods += entries.length;

        setProgress((prev) =>
          prev
            ? {
                ...prev,
                completedSections: i + 1,
                log: [
                  ...prev.log,
                  `  ✅ ${entries.length} periods scheduled`,
                ],
              }
            : prev
        );
      }

      const validation = validateTimetable(totalEntries);
      setTimetables(newTimetables);

      const breakdown = Object.entries(semBreakdown).map(([sem, data]) => ({
        sem: parseInt(sem),
        sections: data.sections,
        periods: data.periods,
      }));

      setGenerating(false);
      setProgress((prev) =>
        prev
          ? {
              ...prev,
              completedSections: jobs.length,
              log: [
                ...prev.log,
                "",
                `🎉 Done! ${totalEntries.length} total periods across ${jobs.length} sections`,
                validation.valid
                  ? "✅ Zero conflicts detected!"
                  : `⚠️ ${validation.conflicts.length} conflict(s) found`,
              ],
            }
          : prev
      );

      setGenerationResults({
        success: validation.valid,
        message: validation.valid
          ? `All timetables generated with zero conflicts! ${totalEntries.length} periods across ${jobs.length} sections.`
          : `Generated with ${validation.conflicts.length} conflict(s). ${totalEntries.length} periods scheduled.`,
        conflicts: validation.conflicts.slice(0, 8),
        totalPeriods: totalEntries.length,
        semesterBreakdown: breakdown,
      });

      if (validation.valid) {
        toast.success("All timetables generated successfully!");
      } else {
        toast.warning("Timetables generated with some conflicts");
      }
    } catch {
      setGenerating(false);
      toast.error("Failed to generate timetables");
    }
  };

  // ── Generate for a single semester ──────────────────────────────────────────
  const handleGenerateForSemester = async () => {
    if (state.teachers.length === 0) {
      toast.error("Please add teachers first");
      return;
    }
    if (state.streams.length === 0) {
      toast.error("Please add streams first");
      return;
    }
    if (state.subjects.length === 0) {
      toast.error("Please add subjects first");
      return;
    }

    const relevantSubjects = state.subjects.filter(
      (s) => s.semester === selectedSemester && includedSubjectIds.has(s.id)
    );
    if (relevantSubjects.length === 0) {
      toast.error(`No selected subjects found for semester ${selectedSemester}`);
      return;
    }

    const jobs: { streamId: string; streamName: string; section: string }[] = [];
    for (const stream of state.streams) {
      const hasSubjects = relevantSubjects.some((s) => s.streams.includes(stream.id));
      if (!hasSubjects) continue;
      for (const section of stream.sections) {
        jobs.push({ streamId: stream.id, streamName: stream.name, section });
      }
    }

    setGenerating(true);
    setActiveMode("single");
    setGenerationResults(null);
    setProgress({
      currentSemester: selectedSemester,
      currentStream: "",
      currentSection: "",
      completedSections: 0,
      totalSections: jobs.length,
      log: [`🚀 Generating Semester ${selectedSemester} — ${jobs.length} section(s)…`],
    });

    await new Promise((r) => setTimeout(r, 100));

    try {
      const newTimetables: { [key: string]: TimetableEntry[] } = {
        ...state.timetables,
      };

      let allEntries: TimetableEntry[] = [];
      Object.entries(newTimetables).forEach(([key, entries]) => {
        if (!key.startsWith(`${selectedSemester}-`))
          allEntries = [...allEntries, ...entries];
      });

      for (let i = 0; i < jobs.length; i++) {
        const { streamId, streamName, section } = jobs[i];

        setProgress((prev) =>
          prev
            ? {
                ...prev,
                currentStream: streamName,
                currentSection: section,
                completedSections: i,
                log: [
                  ...prev.log,
                  `📅 ${streamName} › Section ${section}…`,
                ],
              }
            : prev
        );

        await new Promise((r) => setTimeout(r, 10));

        const entries = generateTimetable({
          semester: selectedSemester,
          streamId,
          section,
          subjects: relevantSubjects,
          teachers: state.teachers,
          streams: state.streams,
          timeSlots: state.timeSlots,
          workingDays: state.workingDays,
          existingEntries: allEntries,
        });

        const key = `${selectedSemester}-${streamId}-${section}`;
        newTimetables[key] = entries;
        allEntries = [...allEntries, ...entries];

        setProgress((prev) =>
          prev
            ? {
                ...prev,
                completedSections: i + 1,
                log: [...prev.log, `  ✅ ${entries.length} periods`],
              }
            : prev
        );
      }

      const semesterEntries = Object.entries(newTimetables)
        .filter(([key]) => key.startsWith(`${selectedSemester}-`))
        .flatMap(([, e]) => e);

      const validation = validateTimetable(semesterEntries);
      setTimetables(newTimetables);
      setGenerating(false);

      setProgress((prev) =>
        prev
          ? {
              ...prev,
              completedSections: jobs.length,
              log: [
                ...prev.log,
                "",
                `🎉 Done! ${semesterEntries.length} periods scheduled`,
                validation.valid ? "✅ Zero conflicts!" : `⚠️ ${validation.conflicts.length} conflict(s)`,
              ],
            }
          : prev
      );

      setGenerationResults({
        success: validation.valid,
        message: validation.valid
          ? `Semester ${selectedSemester} generated with zero conflicts!`
          : `Semester ${selectedSemester} generated with ${validation.conflicts.length} conflict(s).`,
        conflicts: validation.conflicts.slice(0, 8),
        totalPeriods: semesterEntries.length,
        semesterBreakdown: [
          { sem: selectedSemester, sections: jobs.length, periods: semesterEntries.length },
        ],
      });

      if (validation.valid) toast.success("Timetable generated successfully!");
      else toast.warning("Generated with some conflicts");
    } catch {
      setGenerating(false);
      toast.error("Failed to generate timetable");
    }
  };

  // ── CSV download ─────────────────────────────────────────────────────────────
  const handleDownloadComplete = () => {
    if (Object.keys(state.timetables).length === 0) {
      toast.error("No timetables generated yet");
      return;
    }

    const headers = [
      "Semester", "Stream", "Section", "Day",
      "Period", "Time", "Subject", "Subject Code", "Teacher", "Type",
    ];

    const rows: string[][] = [];

    Object.entries(state.timetables).forEach(([key, entries]) => {
      const firstDash = key.indexOf("-");
      const lastDash = key.lastIndexOf("-");
      const semester = key.substring(0, firstDash);
      const streamId = key.substring(firstDash + 1, lastDash);
      const section = key.substring(lastDash + 1);
      const stream = state.streams.find((s) => s.id === streamId);

      state.workingDays.forEach((day) => {
        state.timeSlots.forEach((slot) => {
          if (slot.type === "break") {
            rows.push([
              semester, stream?.name || "Unknown", section, day,
              slot.label || "Break", `${slot.startTime}-${slot.endTime}`,
              "BREAK", "-", "-", "Break",
            ]);
            return;
          }

          const entry = entries.find(
            (e) => e.day === day && e.timeSlotId === slot.id
          );
          const subject = entry
            ? state.subjects.find((s) => s.id === entry.subjectId)
            : null;
          const teacher = entry
            ? state.teachers.find((t) => t.id === entry.teacherId)
            : null;

          rows.push([
            semester, stream?.name || "Unknown", section, day,
            slot.label || slot.id, `${slot.startTime}-${slot.endTime}`,
            subject?.name || "FREE", subject?.code || "-",
            teacher?.name || "-", subject?.isLab ? "Lab" : "Lecture",
          ]);
        });
      });
    });

    const csvContent = [headers, ...rows]
      .map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")
      )
      .join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute(
      "download",
      `complete_timetable_${new Date().toISOString().split("T")[0]}.csv`
    );
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    toast.success("Complete timetable downloaded!");
  };

  const semesterType = selectedSemester % 2 === 1 ? "Odd" : "Even";
  const subjectsForSemester = state.subjects.filter(
    (s) => s.semester === selectedSemester
  );
  const selectedCountForSemester = subjectsForSemester.filter((s) =>
    includedSubjectIds.has(s.id)
  ).length;

  const totalSections = state.streams.reduce(
    (n, s) => n + s.sections.length, 0
  );
  const semestersWithSubjects = [1,2,3,4,5,6,7,8].filter((sem) =>
    state.subjects.some((s) => s.semester === sem && includedSubjectIds.has(s.id))
  ).length;

  const progressPct = progress
    ? Math.round((progress.completedSections / Math.max(progress.totalSections, 1)) * 100)
    : 0;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold text-gray-900">Generate Timetable</h2>
        <p className="text-gray-600 mt-2">
          Generate conflict-free timetables for all streams and sections using
          the AI scheduler
        </p>
      </div>

      {/* Configuration Summary */}
      <Card>
        <CardHeader>
          <CardTitle>Configuration Summary</CardTitle>
          <CardDescription>Current system configuration</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center p-4 bg-blue-50 rounded-lg">
              <p className="text-3xl font-bold text-blue-600">
                {state.teachers.length}
              </p>
              <p className="text-sm text-gray-600 mt-1">Teachers</p>
            </div>
            <div className="text-center p-4 bg-green-50 rounded-lg">
              <p className="text-3xl font-bold text-green-600">
                {state.streams.length}
              </p>
              <p className="text-sm text-gray-600 mt-1">Streams</p>
            </div>
            <div className="text-center p-4 bg-purple-50 rounded-lg">
              <p className="text-3xl font-bold text-purple-600">
                {state.subjects.length}
              </p>
              <p className="text-sm text-gray-600 mt-1">Subjects</p>
            </div>
            <div className="text-center p-4 bg-orange-50 rounded-lg">
              <p className="text-3xl font-bold text-orange-600">
                {state.timeSlots.filter((s) => s.type === "class").length}
              </p>
              <p className="text-sm text-gray-600 mt-1">Class Periods</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ── ONE-CLICK GENERATE ALL ───────────────────────────────────────────── */}
      <Card className="border-2 border-indigo-300 bg-gradient-to-br from-indigo-50 via-purple-50 to-blue-50 shadow-md">
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-3 text-xl text-indigo-900">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center shadow">
              <Zap className="w-5 h-5 text-white" />
            </div>
            One-Click: Generate Everything
          </CardTitle>
          <CardDescription className="text-indigo-700 text-sm">
            Instantly create all timetables for <strong>every semester × every stream × every section</strong> simultaneously. Teacher conflicts are resolved globally across all combinations.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* Stats row */}
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-white/70 rounded-xl p-3 text-center border border-indigo-100">
              <div className="flex items-center justify-center gap-1.5 mb-1">
                <Clock className="w-4 h-4 text-indigo-500" />
                <span className="text-xs font-semibold text-indigo-600 uppercase tracking-wide">Semesters</span>
              </div>
              <p className="text-2xl font-bold text-indigo-800">{semestersWithSubjects}</p>
              <p className="text-xs text-gray-500">with subjects</p>
            </div>
            <div className="bg-white/70 rounded-xl p-3 text-center border border-indigo-100">
              <div className="flex items-center justify-center gap-1.5 mb-1">
                <GraduationCap className="w-4 h-4 text-purple-500" />
                <span className="text-xs font-semibold text-purple-600 uppercase tracking-wide">Streams</span>
              </div>
              <p className="text-2xl font-bold text-purple-800">{state.streams.length}</p>
              <p className="text-xs text-gray-500">departments</p>
            </div>
            <div className="bg-white/70 rounded-xl p-3 text-center border border-indigo-100">
              <div className="flex items-center justify-center gap-1.5 mb-1">
                <Users className="w-4 h-4 text-blue-500" />
                <span className="text-xs font-semibold text-blue-600 uppercase tracking-wide">Sections</span>
              </div>
              <p className="text-2xl font-bold text-blue-800">{totalSections}</p>
              <p className="text-xs text-gray-500">total sections</p>
            </div>
          </div>

          {/* Progress block — shown while generating */}
          {generating && activeMode === "all" && progress && (
            <div className="space-y-3 bg-white/80 rounded-xl border border-indigo-200 p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Loader2 className="w-4 h-4 text-indigo-600 animate-spin" />
                  <span className="text-sm font-semibold text-indigo-800">
                    Generating…
                  </span>
                </div>
                <span className="text-sm font-bold text-indigo-700">
                  {progress.completedSections} / {progress.totalSections}
                </span>
              </div>
              <Progress value={progressPct} className="h-2.5" />
              {progress.currentSemester > 0 && (
                <div className="flex flex-wrap gap-2">
                  <Badge className="bg-indigo-100 text-indigo-700 border-0">
                    Sem {progress.currentSemester}
                  </Badge>
                  <Badge className="bg-purple-100 text-purple-700 border-0">
                    {progress.currentStream}
                  </Badge>
                  <Badge className="bg-blue-100 text-blue-700 border-0">
                    Section {progress.currentSection}
                  </Badge>
                </div>
              )}
              {/* Live log */}
              <div
                ref={logRef}
                className="bg-gray-900 rounded-lg p-3 h-28 overflow-y-auto font-mono text-xs space-y-0.5"
              >
                {progress.log.map((line, i) => (
                  <p
                    key={i}
                    className={
                      line.startsWith("  ✅")
                        ? "text-green-400"
                        : line.startsWith("🎉") || line.startsWith("✅")
                        ? "text-emerald-300 font-bold"
                        : line.startsWith("⚠️")
                        ? "text-yellow-400"
                        : line.startsWith("🚀")
                        ? "text-blue-300 font-bold"
                        : "text-gray-300"
                    }
                  >
                    {line || " "}
                  </p>
                ))}
              </div>
            </div>
          )}

          <Button
            onClick={handleGenerateEverything}
            disabled={
              generating ||
              state.teachers.length === 0 ||
              state.streams.length === 0 ||
              state.subjects.length === 0
            }
            size="lg"
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white text-base font-semibold h-14 shadow-md"
          >
            {generating && activeMode === "all" ? (
              <>
                <Loader2 className="w-5 h-5 mr-3 animate-spin" />
                Generating All Sections…
              </>
            ) : (
              <>
                <Zap className="w-5 h-5 mr-3" />
                Generate All Semesters × All Sections in One Click
              </>
            )}
          </Button>

          {(state.teachers.length === 0 || state.streams.length === 0 || state.subjects.length === 0) && (
            <p className="text-xs text-center text-amber-700 bg-amber-50 border border-amber-200 rounded px-3 py-2">
              ⚠ Complete configuration first: add teachers, streams, and subjects.
            </p>
          )}
        </CardContent>
      </Card>

      {/* ── Generation Results (One-Click or All-Semesters) ─────────────────── */}
      {generationResults && activeMode === "all" && (
        <Card
          className={
            generationResults.success
              ? "border-green-200 bg-green-50/30"
              : "border-yellow-200 bg-yellow-50/30"
          }
        >
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {generationResults.success ? (
                <CheckCircle className="w-5 h-5 text-green-600" />
              ) : (
                <AlertCircle className="w-5 h-5 text-yellow-600" />
              )}
              Generation Complete
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p
              className={
                generationResults.success
                  ? "text-green-800 font-medium"
                  : "text-yellow-800 font-medium"
              }
            >
              {generationResults.message}
            </p>

            {/* Per-semester breakdown */}
            {generationResults.semesterBreakdown.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {generationResults.semesterBreakdown.map(({ sem, sections, periods }) => (
                  <div
                    key={sem}
                    className="bg-white rounded-lg border p-3 text-center"
                  >
                    <p className="text-xs font-semibold text-gray-500 uppercase">
                      Sem {sem}
                    </p>
                    <p className="text-lg font-bold text-indigo-700 mt-1">
                      {periods}
                    </p>
                    <p className="text-[10px] text-gray-400">
                      {sections} section{sections !== 1 ? "s" : ""}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center gap-2 bg-white rounded-lg border p-3">
              <LayoutGrid className="w-4 h-4 text-indigo-500" />
              <span className="text-sm text-gray-700">
                Total periods scheduled:{" "}
                <strong className="text-indigo-700">
                  {generationResults.totalPeriods}
                </strong>
              </span>
            </div>

            {generationResults.conflicts.length > 0 && (
              <div className="space-y-2">
                <p className="font-medium text-gray-900">Conflicts Detected:</p>
                <ul className="space-y-1">
                  {generationResults.conflicts.map((conflict, index) => (
                    <li key={index} className="text-sm text-gray-600 pl-4">
                      • {conflict}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex flex-wrap gap-3 pt-2">
              <Button onClick={() => navigate("/view", {
                state: {
                  autoSemester: generationResults.semesterBreakdown[0]?.sem,
                  autoStreamId: state.streams[0]?.id,
                  autoSection: state.streams[0]?.sections[0],
                }
              })} variant="default">
                <Eye className="w-4 h-4 mr-2" />
                View Timetables
              </Button>
              <Button
                onClick={handleDownloadComplete}
                variant="outline"
                className="border-green-600 text-green-700 hover:bg-green-50"
              >
                <Download className="w-4 h-4 mr-2" />
                Download CSV
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── Divider ─────────────────────────────────────────────────────────── */}
      <div className="relative">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-gray-200" />
        </div>
        <div className="relative flex justify-center">
          <span className="bg-gray-50 px-4 text-sm text-gray-500">
            — or generate per semester —
          </span>
        </div>
      </div>

      {/* ── Single Semester + All Semesters Review cards ─────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Single Semester */}
        <Card>
          <CardHeader>
            <CardTitle>Generate for Specific Semester</CardTitle>
            <CardDescription>
              Create timetables for all streams &amp; sections of one semester
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Select Semester</Label>
              <Select
                value={selectedSemester.toString()}
                onValueChange={(v) => setSelectedSemester(parseInt(v))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                    <SelectItem key={sem} value={sem.toString()}>
                      Semester {sem} ({sem % 2 === 1 ? "Odd" : "Even"})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="p-4 bg-gray-50 rounded-lg space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Semester Type:</span>
                <Badge variant="secondary">{semesterType}</Badge>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Working Days:</span>
                <span className="font-medium">{state.workingDays.length}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Streams / Sections:</span>
                <span className="font-medium">
                  {state.streams.length} stream(s),{" "}
                  {totalSections} section(s)
                </span>
              </div>
            </div>

            {/* Subject checklist */}
            <div className="space-y-3 pt-2">
              <Label className="flex items-center gap-2">
                <BookOpen className="w-4 h-4" />
                Select Subjects for Semester {selectedSemester}
              </Label>
              <div className="border rounded-md divide-y max-h-[250px] overflow-y-auto bg-white">
                {subjectsForSemester.length === 0 ? (
                  <p className="p-4 text-sm text-gray-500 text-center">
                    No subjects assigned to this semester yet.
                  </p>
                ) : (
                  subjectsForSemester.map((subject) => (
                    <div
                      key={subject.id}
                      className="flex items-center space-x-3 p-3 hover:bg-gray-50"
                    >
                      <Checkbox
                        id={`subject-${subject.id}`}
                        checked={includedSubjectIds.has(subject.id)}
                        onCheckedChange={() => toggleSubject(subject.id)}
                      />
                      <div className="flex-1 space-y-1">
                        <Label
                          htmlFor={`subject-${subject.id}`}
                          className="font-medium cursor-pointer"
                        >
                          {subject.name} ({subject.code})
                        </Label>
                        <div className="flex gap-2 text-xs text-gray-500">
                          <span>{subject.hoursPerWeek} hrs/week</span>
                          {subject.isLab && (
                            <span className="text-purple-600 font-medium">
                              LAB
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Progress block for single semester */}
            {generating && activeMode === "single" && progress && (
              <div className="space-y-2 bg-gray-50 rounded-lg border p-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Loader2 className="w-4 h-4 text-blue-600 animate-spin" />
                    <span className="text-sm font-semibold text-gray-700">
                      Generating…
                    </span>
                  </div>
                  <span className="text-xs text-gray-500">
                    {progress.completedSections}/{progress.totalSections}
                  </span>
                </div>
                <Progress value={progressPct} className="h-2" />
                {progress.currentStream && (
                  <p className="text-xs text-gray-600">
                    {progress.currentStream} › Section {progress.currentSection}
                  </p>
                )}
              </div>
            )}

            <Button
              onClick={handleGenerateForSemester}
              disabled={generating || selectedCountForSemester === 0}
              className="w-full"
              size="lg"
            >
              {generating && activeMode === "single" ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Generating…
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 mr-2" />
                  Generate Semester {selectedSemester} (All Sections)
                </>
              )}
            </Button>

            {/* Single semester results */}
            {generationResults && activeMode === "single" && (
              <div
                className={`rounded-lg border p-4 space-y-3 ${
                  generationResults.success
                    ? "border-green-200 bg-green-50"
                    : "border-yellow-200 bg-yellow-50"
                }`}
              >
                <div className="flex items-center gap-2">
                  {generationResults.success ? (
                    <CheckCircle className="w-4 h-4 text-green-600" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-yellow-600" />
                  )}
                  <p
                    className={`text-sm font-medium ${
                      generationResults.success
                        ? "text-green-800"
                        : "text-yellow-800"
                    }`}
                  >
                    {generationResults.message}
                  </p>
                </div>
                {generationResults.conflicts.length > 0 && (
                  <ul className="space-y-1 pl-4">
                    {generationResults.conflicts.map((c, i) => (
                      <li key={i} className="text-xs text-yellow-700">
                        • {c}
                      </li>
                    ))}
                  </ul>
                )}
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => navigate("/view", {
                    state: {
                      autoSemester: selectedSemester,
                      autoStreamId: state.streams[0]?.id,
                      autoSection: state.streams[0]?.sections[0],
                    }
                  })}>
                    <Eye className="w-3.5 h-3.5 mr-1.5" /> View
                  </Button>
                  <Button size="sm" variant="outline" onClick={handleDownloadComplete}>
                    <Download className="w-3.5 h-3.5 mr-1.5" /> CSV
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* All Semesters subject review */}
        <Card>
          <CardHeader>
            <CardTitle>Subject Selection Review</CardTitle>
            <CardDescription>
              Review subjects included across all semesters for one-click generation
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Accordion type="single" collapsible className="w-full">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => {
                const semsSubjects = state.subjects.filter(
                  (s) => s.semester === sem
                );
                const selectedCount = semsSubjects.filter((s) =>
                  includedSubjectIds.has(s.id)
                ).length;

                if (semsSubjects.length === 0) return null;

                return (
                  <AccordionItem key={sem} value={`sem-${sem}`}>
                    <AccordionTrigger className="hover:no-underline py-3">
                      <div className="flex justify-between items-center w-full pr-4">
                        <span className="font-medium">
                          Semester {sem}{" "}
                          <span className="text-gray-400 font-normal text-xs">
                            ({sem % 2 === 1 ? "Odd" : "Even"})
                          </span>
                        </span>
                        <Badge
                          variant={
                            selectedCount > 0 ? "default" : "secondary"
                          }
                        >
                          {selectedCount} / {semsSubjects.length} selected
                        </Badge>
                      </div>
                    </AccordionTrigger>
                    <AccordionContent>
                      <div className="space-y-2 pt-2 pb-2 pl-1 pr-1 max-h-[200px] overflow-y-auto">
                        {semsSubjects.map((subject) => (
                          <div
                            key={subject.id}
                            className="flex items-center space-x-3 p-2 bg-gray-50 rounded-md"
                          >
                            <Checkbox
                              id={`all-subject-${subject.id}`}
                              checked={includedSubjectIds.has(subject.id)}
                              onCheckedChange={() => toggleSubject(subject.id)}
                            />
                            <Label
                              htmlFor={`all-subject-${subject.id}`}
                              className="font-medium cursor-pointer text-sm"
                            >
                              {subject.name}
                              {subject.isLab && (
                                <span className="ml-2 text-purple-600 text-xs font-bold">
                                  LAB
                                </span>
                              )}
                            </Label>
                          </div>
                        ))}
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                );
              })}
            </Accordion>

            {state.subjects.length === 0 && (
              <p className="text-center text-gray-500 text-sm py-4">
                No subjects configured yet.
              </p>
            )}

            <div className="p-4 bg-indigo-50 border border-indigo-200 rounded-lg">
              <p className="text-sm text-indigo-800">
                Use the checkboxes above to control exactly which subjects are
                included in the{" "}
                <strong>One-Click Generate Everything</strong> above. Changes
                here also apply to the single-semester generator.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}