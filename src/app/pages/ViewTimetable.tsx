import { useState, useEffect, useMemo, useCallback } from "react";
import { useLocation } from "react-router";
import { DndProvider } from "react-dnd";
import { HTML5Backend } from "react-dnd-html5-backend";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import { Label } from "../components/ui/label";
import { useTimetable } from "../context/TimetableContext";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../components/ui/table";
import {
  Download,
  Calendar,
  Users,
  BookOpen,
  LayoutGrid,
  ChevronRight,
  Sparkles,
  GraduationCap,
  CheckCircle2,
  Printer,
  Search,
  X,
} from "lucide-react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { toast } from "sonner";
import { DnDCell, DragItem } from "../components/TimetableDnDCell";
import { TimetableAIPanel } from "../components/TimetableAIPanel";
import { TimetableEntry } from "../types/timetable";

interface LocationState {
  autoSemester?: number;
  autoStreamId?: string;
  autoSection?: string;
}

// ─── colour palette per semester ─────────────────────────────────────────────
const SEM_COLORS: Record<
  number,
  { bg: string; text: string; border: string; badge: string }
> = {
  1: { bg: "bg-blue-50",    text: "text-blue-700",   border: "border-blue-200",   badge: "bg-blue-600"   },
  2: { bg: "bg-green-50",   text: "text-green-700",  border: "border-green-200",  badge: "bg-green-600"  },
  3: { bg: "bg-purple-50",  text: "text-purple-700", border: "border-purple-200", badge: "bg-purple-600" },
  4: { bg: "bg-orange-50",  text: "text-orange-700", border: "border-orange-200", badge: "bg-orange-600" },
  5: { bg: "bg-rose-50",    text: "text-rose-700",   border: "border-rose-200",   badge: "bg-rose-600"   },
  6: { bg: "bg-teal-50",    text: "text-teal-700",   border: "border-teal-200",   badge: "bg-teal-600"   },
  7: { bg: "bg-indigo-50",  text: "text-indigo-700", border: "border-indigo-200", badge: "bg-indigo-600" },
  8: { bg: "bg-amber-50",   text: "text-amber-700",  border: "border-amber-200",  badge: "bg-amber-600"  },
};

export function ViewTimetable() {
  const { state, setTimetables, patchTimetable } = useTimetable();
  const location = useLocation();
  const navState = (location.state || {}) as LocationState;

  const [selectedSemester, setSelectedSemester] = useState<number>(
    navState.autoSemester ?? 1
  );
  const [selectedStream, setSelectedStream] = useState<string>(
    navState.autoStreamId ?? ""
  );
  const [selectedSection, setSelectedSection] = useState<string>(
    navState.autoSection ?? ""
  );
  const [activeSemTab, setActiveSemTab] = useState<number | null>(null);
  const [aiPanelOpen, setAiPanelOpen] = useState(false);
  const [dndEnabled, setDndEnabled] = useState(true);
  const [tileSearch, setTileSearch] = useState("");

  // ── Build index of all generated timetable keys ──────────────────────────
  const generatedKeys = useMemo(
    () => Object.keys(state.timetables),
    [state.timetables]
  );

  // Group keys by semester
  const generatedBySemester = useMemo(() => {
    const map: Record<
      number,
      { streamId: string; streamName: string; section: string; key: string; periodCount: number }[]
    > = {};
    generatedKeys.forEach((key) => {
      const firstDash = key.indexOf("-");
      const lastDash = key.lastIndexOf("-");
      const sem = parseInt(key.substring(0, firstDash));
      const streamId = key.substring(firstDash + 1, lastDash);
      const section = key.substring(lastDash + 1);
      const streamName =
        state.streams.find((s) => s.id === streamId)?.name ?? streamId;
      const periodCount = state.timetables[key]?.length ?? 0;
      if (!map[sem]) map[sem] = [];
      map[sem].push({ streamId, streamName, section, key, periodCount });
    });
    return map;
  }, [generatedKeys, state.streams, state.timetables]);

  const semestersWithTimetables = Object.keys(generatedBySemester)
    .map(Number)
    .sort((a, b) => a - b);

  // ── Auto-select on mount / after generation ──────────────────────────────
  useEffect(() => {
    // If navigated with explicit auto-select params, honour them
    if (navState.autoSemester && navState.autoStreamId && navState.autoSection) {
      setSelectedSemester(navState.autoSemester);
      setSelectedStream(navState.autoStreamId);
      setSelectedSection(navState.autoSection);
      setActiveSemTab(navState.autoSemester);
      return;
    }
    // Otherwise auto-select the very first generated timetable
    if (generatedKeys.length > 0 && !selectedStream) {
      const firstKey = generatedKeys[0];
      const parts = firstKey.split("-");
      setSelectedSemester(parseInt(parts[0]));
      setSelectedStream(parts[1]);
      setSelectedSection(parts[2]);
      setActiveSemTab(parseInt(parts[0]));
    }
  }, [generatedKeys]);

  // Keep activeSemTab in sync when selectedSemester changes from dropdowns
  useEffect(() => {
    setActiveSemTab(selectedSemester);
  }, [selectedSemester]);

  // ── Timetable data ────────────────────────────────────────────────────────
  const stream = state.streams.find((s) => s.id === selectedStream);
  const timetableKey = `${selectedSemester}-${selectedStream}-${selectedSection}`;
  const timetableEntries = state.timetables[timetableKey] || [];
  const allSlots = state.timeSlots;
  const classSlots = state.timeSlots.filter((s) => s.type === "class");

  const organizedTimetable = state.workingDays.map((day) => ({
    day,
    slots: allSlots.map((slot) => {
      if (slot.type === "break") return { slot, entry: null, isBreak: true };
      const entry = timetableEntries.find(
        (e) => e.day === day && e.timeSlotId === slot.id
      );
      return { slot, entry: entry ?? null, isBreak: false };
    }),
  }));

  const timetableSubjects = useMemo(() => {
    const ids = new Set(timetableEntries.map((e) => e.subjectId));
    return state.subjects.filter((s) => ids.has(s.id));
  }, [timetableEntries, state.subjects]);

  // ── Handlers ──────────────────────────────────────────────────────────────
  const selectTile = (
    sem: number,
    streamId: string,
    section: string
  ) => {
    setSelectedSemester(sem);
    setSelectedStream(streamId);
    setSelectedSection(section);
    setActiveSemTab(sem);
    // Scroll to timetable view
    setTimeout(() => {
      document
        .getElementById("timetable-view")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  };

  const handleDownload = () => {
    if (!selectedStream || !selectedSection) {
      toast.error("Please select a stream and section");
      return;
    }
    if (timetableEntries.length === 0) {
      toast.error("No timetable data to download");
      return;
    }
    const headers = [
      "Day",
      ...allSlots.map((s) => `${s.label} (${s.startTime}-${s.endTime})`),
    ];
    const rows = state.workingDays.map((day) => {
      const row = [day];
      allSlots.forEach((slot) => {
        if (slot.type === "break") {
          row.push("BREAK");
        } else {
          const entry = timetableEntries.find(
            (e) => e.day === day && e.timeSlotId === slot.id
          );
          if (entry) {
            const sub = state.subjects.find((s) => s.id === entry.subjectId);
            const tch = state.teachers.find((t) => t.id === entry.teacherId);
            row.push(`${sub?.name ?? "Unknown"} (${tch?.name ?? "Unknown"})`);
          } else {
            row.push("Free");
          }
        }
      });
      return row;
    });
    const csv = [headers, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `timetable-sem${selectedSemester}-${stream?.name}-${selectedSection}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Timetable downloaded");
  };

  const handleDownloadAll = () => {
    if (generatedKeys.length === 0) {
      toast.error("No timetables generated yet");
      return;
    }
    const headers = [
      "Semester","Stream","Section","Day","Period","Time",
      "Subject","Subject Code","Teacher","Type",
    ];
    const rows: string[][] = [];
    Object.entries(state.timetables).forEach(([key, entries]) => {
      const firstDash = key.indexOf("-");
      const lastDash = key.lastIndexOf("-");
      const sem = key.substring(0, firstDash);
      const stId = key.substring(firstDash + 1, lastDash);
      const sec = key.substring(lastDash + 1);
      const st = state.streams.find((s) => s.id === stId);
      state.workingDays.forEach((day) => {
        state.timeSlots.forEach((slot) => {
          if (slot.type === "break") {
            rows.push([sem, st?.name ?? "Unknown", sec, day, slot.label ?? "", `${slot.startTime}-${slot.endTime}`, "BREAK", "-", "-", "Break"]);
            return;
          }
          const entry = entries.find((e) => e.day === day && e.timeSlotId === slot.id);
          const sub = entry ? state.subjects.find((s) => s.id === entry.subjectId) : null;
          const tch = entry ? state.teachers.find((t) => t.id === entry.teacherId) : null;
          rows.push([sem, st?.name ?? "Unknown", sec, day, slot.label ?? slot.id, `${slot.startTime}-${slot.endTime}`, sub?.name ?? "FREE", sub?.code ?? "-", tch?.name ?? "-", sub?.isLab ? "Lab" : "Lecture"]);
        });
      });
    });
    const csv = [headers, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `all_timetables_${new Date().toISOString().split("T")[0]}.csv`;
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success("All timetables downloaded!");
  };

  // ── Drag & drop move handler — uses patchTimetable to avoid stale closure ──
  const handleMove = useCallback(
    (drag: DragItem, targetDay: string, targetSlotId: string) => {
      patchTimetable(timetableKey, (entries) => {
        const targetEntry = entries.find(
          (e) => e.day === targetDay && e.timeSlotId === targetSlotId
        );
        if (targetEntry) {
          toast.success("Swapped periods");
          return entries.map((e) => {
            if (
              e.day === drag.sourceDay &&
              e.timeSlotId === drag.sourceSlotId &&
              e.subjectId === drag.entry.subjectId
            )
              return { ...e, day: targetDay, timeSlotId: targetSlotId };
            if (
              e.day === targetDay &&
              e.timeSlotId === targetSlotId &&
              e.subjectId === targetEntry.subjectId
            )
              return { ...e, day: drag.sourceDay, timeSlotId: drag.sourceSlotId };
            return e;
          });
        }
        toast.success("Period moved");
        return entries.map((e) =>
          e.day === drag.sourceDay &&
          e.timeSlotId === drag.sourceSlotId &&
          e.subjectId === drag.entry.subjectId
            ? { ...e, day: targetDay, timeSlotId: targetSlotId }
            : e
        );
      });
    },
    [timetableKey, patchTimetable]
  );

  const totalTimetables = generatedKeys.length;
  const totalPeriods = generatedKeys.reduce(
    (n, k) => n + (state.timetables[k]?.length ?? 0), 0
  );

  const activeColors = SEM_COLORS[selectedSemester] ?? SEM_COLORS[1];

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <DndProvider backend={HTML5Backend}>
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold text-gray-900">View Timetable</h2>
          <p className="text-gray-600 mt-1">
            Browse and download all generated timetables
          </p>
        </div>
        {totalTimetables > 0 && (
          <div className="flex gap-2">
            <Button onClick={handleDownloadAll} variant="outline">
              <Download className="w-4 h-4 mr-2" />
              Download All (CSV)
            </Button>
          </div>
        )}
      </div>

      {/* ── No timetables at all ──────────────────────────────────────────── */}
      {totalTimetables === 0 && (
        <Card className="border-dashed border-2 border-gray-300">
          <CardContent className="py-16 text-center space-y-3">
            <Calendar className="w-14 h-14 text-gray-300 mx-auto" />
            <p className="text-xl font-semibold text-gray-500">
              No timetables generated yet
            </p>
            <p className="text-sm text-gray-400 max-w-sm mx-auto">
              Go to the <strong>Generate</strong> tab and click{" "}
              <em>"Generate All Semesters × All Sections"</em> to create
              timetables for your entire institution in one click.
            </p>
          </CardContent>
        </Card>
      )}

      {/* ── Generated timetables overview ────────────────────────────────── */}
      {totalTimetables > 0 && (
        <Card className="border-indigo-200 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <LayoutGrid className="w-5 h-5 text-indigo-600" />
              All Generated Timetables
              <Badge className="bg-indigo-600 text-white ml-2">
                {totalTimetables} timetable{totalTimetables !== 1 ? "s" : ""}
              </Badge>
              <Badge variant="outline" className="text-gray-600">
                {totalPeriods} total periods
              </Badge>
            </CardTitle>
            <CardDescription>
              Click any card to view that timetable instantly
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Semester tabs */}
            <div className="flex flex-wrap gap-2">
              {semestersWithTimetables.map((sem) => {
                const c = SEM_COLORS[sem] ?? SEM_COLORS[1];
                const isActive = activeSemTab === sem;
                return (
                  <button
                    key={sem}
                    onClick={() => setActiveSemTab(isActive ? null : sem)}
                    className={`px-4 py-1.5 rounded-full text-sm font-semibold border transition-all ${
                      isActive
                        ? `${c.badge} text-white border-transparent shadow`
                        : `${c.bg} ${c.text} ${c.border} hover:shadow-sm`
                    }`}
                  >
                    Semester {sem}
                    <span className="ml-2 opacity-70 text-xs font-normal">
                      ({generatedBySemester[sem]?.length ?? 0})
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Search box */}
            {generatedKeys.length > 3 && (
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
                <Input
                  placeholder="Search by stream, section, teacher, or subject…"
                  value={tileSearch}
                  onChange={(e) => setTileSearch(e.target.value)}
                  className="pl-8 h-9 text-sm"
                />
                {tileSearch && (
                  <button onClick={() => setTileSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}

            {/* Timetable tiles for active semester tab */}
            {activeSemTab !== null &&
              generatedBySemester[activeSemTab] && (() => {
                const q = tileSearch.toLowerCase();
                const filteredTiles = tileSearch
                  ? generatedBySemester[activeSemTab].filter(({ streamId, streamName, section, key }) => {
                      if (streamName.toLowerCase().includes(q)) return true;
                      if (section.toLowerCase().includes(q)) return true;
                      // Search by teacher/subject in the timetable entries
                      const entries = state.timetables[key] ?? [];
                      const teacherMatch = entries.some((e) =>
                        state.teachers.find((t) => t.id === e.teacherId)?.name.toLowerCase().includes(q)
                      );
                      const subjectMatch = entries.some((e) =>
                        state.subjects.find((s) => s.id === e.subjectId)?.name.toLowerCase().includes(q)
                      );
                      return teacherMatch || subjectMatch;
                    })
                  : generatedBySemester[activeSemTab];
                return (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                  {filteredTiles.length === 0 && (
                    <p className="col-span-full text-center text-sm text-gray-400 py-4">No timetables match "{tileSearch}"</p>
                  )}
                  {filteredTiles.map(
                    ({ streamId, streamName, section, periodCount }) => {
                      const isSelected =
                        selectedSemester === activeSemTab &&
                        selectedStream === streamId &&
                        selectedSection === section;
                      const c = SEM_COLORS[activeSemTab] ?? SEM_COLORS[1];
                      return (
                        <button
                          key={`${streamId}-${section}`}
                          onClick={() =>
                            selectTile(activeSemTab, streamId, section)
                          }
                          className={`relative flex flex-col items-start p-3 rounded-xl border-2 text-left transition-all hover:shadow-md ${
                            isSelected
                              ? `${c.border} ${c.bg} shadow-md ring-2 ring-offset-1 ${c.border.replace("border-", "ring-")}`
                              : "border-gray-200 hover:border-gray-300 bg-white"
                          }`}
                        >
                          {isSelected && (
                            <span className="absolute top-2 right-2">
                              <CheckCircle2
                                className={`w-4 h-4 ${c.text}`}
                              />
                            </span>
                          )}
                          <div
                            className={`w-8 h-8 rounded-lg flex items-center justify-center mb-2 ${
                              isSelected ? `${c.badge}` : "bg-gray-100"
                            }`}
                          >
                            <GraduationCap
                              className={`w-4 h-4 ${
                                isSelected ? "text-white" : "text-gray-500"
                              }`}
                            />
                          </div>
                          <p
                            className={`text-xs font-bold leading-tight ${
                              isSelected ? c.text : "text-gray-800"
                            }`}
                          >
                            {streamName}
                          </p>
                          <p className="text-[11px] text-gray-500 mt-0.5">
                            Section {section}
                          </p>
                          <p
                            className={`text-[10px] font-semibold mt-1.5 ${
                              isSelected ? c.text : "text-gray-400"
                            }`}
                          >
                            {periodCount} periods
                          </p>
                        </button>
                      );
                    }
                  )}
                </div>
                );
              })()}

            {activeSemTab === null && (
              <p className="text-sm text-gray-400 text-center py-4">
                Select a semester tab above to browse its timetables
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* ── Manual selector ──────────────────────────────────────────────── */}
      {totalTimetables > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Manual Selection</CardTitle>
            <CardDescription>
              Or use the dropdowns to navigate directly to any timetable
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Semester</Label>
                <Select
                  value={selectedSemester.toString()}
                  onValueChange={(v) => {
                    setSelectedSemester(parseInt(v));
                    setSelectedStream("");
                    setSelectedSection("");
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                      <SelectItem key={sem} value={sem.toString()}>
                        Semester {sem} ({sem % 2 === 1 ? "Odd" : "Even"})
                        {generatedBySemester[sem] ? (
                          <span className="ml-2 text-green-600 text-xs">
                            ✓ {generatedBySemester[sem].length}
                          </span>
                        ) : null}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Stream</Label>
                <Select
                  value={selectedStream}
                  onValueChange={(v) => {
                    setSelectedStream(v);
                    setSelectedSection("");
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select stream" />
                  </SelectTrigger>
                  <SelectContent>
                    {state.streams.map((st) => {
                      const hasGenerated = generatedBySemester[
                        selectedSemester
                      ]?.some((t) => t.streamId === st.id);
                      return (
                        <SelectItem key={st.id} value={st.id}>
                          {st.name}
                          {hasGenerated && (
                            <span className="ml-2 text-green-600 text-xs">✓</span>
                          )}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Section</Label>
                <Select
                  value={selectedSection}
                  onValueChange={setSelectedSection}
                  disabled={!selectedStream}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select section" />
                  </SelectTrigger>
                  <SelectContent>
                    {stream?.sections.map((sec) => {
                      const key = `${selectedSemester}-${selectedStream}-${sec}`;
                      const generated = !!state.timetables[key];
                      return (
                        <SelectItem key={sec} value={sec}>
                          Section {sec}
                          {generated && (
                            <span className="ml-2 text-green-600 text-xs">✓</span>
                          )}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── Timetable display ─────────────────────────────────────────────── */}
      {selectedStream && selectedSection && (
        <div id="timetable-view">
          <Card className={`border-2 ${activeColors.border}`}>
            <CardHeader className={`${activeColors.bg}`}>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <CardTitle className={`flex items-center gap-2 ${activeColors.text}`}>
                    <Calendar className="w-5 h-5" />
                    Semester {selectedSemester} — {stream?.name} / Section{" "}
                    {selectedSection}
                  </CardTitle>
                  <CardDescription className="mt-1">
                    {timetableEntries.length > 0
                      ? `${timetableEntries.length} periods scheduled across ${state.workingDays.length} days`
                      : "No timetable data for this selection"}
                  </CardDescription>
                  <div className="flex flex-wrap gap-2 mt-2">
                    <Badge className={`${activeColors.badge} text-white text-xs`}>
                      <Sparkles className="w-3 h-3 mr-1" />
                      Sem {selectedSemester}
                    </Badge>
                    <Badge variant="outline" className={`${activeColors.text} ${activeColors.border} text-xs`}>
                      {selectedSemester % 2 === 1 ? "Odd Semester" : "Even Semester"}
                    </Badge>
                    {timetableSubjects.some((s) => s.isLab) && (
                      <Badge className="bg-purple-600 text-white text-xs">
                        Contains Lab
                      </Badge>
                    )}
                  </div>
                </div>
                <div className="flex gap-2 no-print flex-wrap justify-end items-center">
                  {dndEnabled && timetableEntries.length > 0 && (
                    <span className="text-[11px] text-blue-600 bg-blue-50 border border-blue-200 rounded-full px-2.5 py-1 font-medium">
                      ↕ Drag to rearrange
                    </span>
                  )}
                  <Button variant="outline" size="sm" onClick={() => window.print()}>
                    <Printer className="w-4 h-4 mr-1.5" />
                    Print / PDF
                  </Button>
                  <Button size="sm" onClick={handleDownload} disabled={timetableEntries.length === 0}>
                    <Download className="w-4 h-4 mr-1.5" />
                    Download CSV
                  </Button>
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-0">
              {timetableEntries.length === 0 ? (
                <div className="text-center py-16 space-y-3">
                  <Calendar className="w-12 h-12 text-gray-300 mx-auto" />
                  <p className="text-gray-500 font-medium">
                    No timetable generated for this combination
                  </p>
                  <p className="text-sm text-gray-400">
                    This may mean no subjects are assigned to this stream for
                    Semester {selectedSemester}.
                  </p>
                </div>
              ) : (
                <>
                  {/* Main grid */}
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className={activeColors.bg}>
                          <TableHead className="font-bold whitespace-nowrap min-w-[90px]">
                            Day / Time
                          </TableHead>
                          {allSlots.map((slot) => (
                            <TableHead
                              key={slot.id}
                              className={`text-center min-w-[140px] ${
                                slot.type === "break"
                                  ? "bg-orange-50"
                                  : ""
                              }`}
                            >
                              <div className="font-semibold">{slot.label}</div>
                              <div className="text-xs text-gray-500 font-normal">
                                {slot.startTime} – {slot.endTime}
                              </div>
                            </TableHead>
                          ))}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {organizedTimetable.map(({ day, slots }) => (
                          <TableRow key={day} className="hover:bg-gray-50/50">
                            <TableCell className="font-semibold text-gray-700 whitespace-nowrap bg-gray-50 border-r">
                              {day}
                            </TableCell>
                            {slots.map(({ slot, entry, isBreak }) => (
                              <TableCell
                                key={slot.id}
                                className="text-center p-1 align-top relative"
                              >
                                {isBreak ? (
                                  <div className="bg-orange-100 text-orange-700 rounded px-1 py-2 min-h-[64px] flex items-center justify-center">
                                    <p className="font-bold text-[10px] uppercase tracking-widest rotate-[-90deg] md:rotate-0">
                                      BREAK
                                    </p>
                                  </div>
                                ) : dndEnabled ? (
                                  <DnDCell
                                    day={day}
                                    slotId={slot.id}
                                    entry={entry}
                                    existingEntry={entry}
                                    subject={state.subjects.find((s) => s.id === entry?.subjectId)}
                                    teacher={state.teachers.find((t) => t.id === entry?.teacherId)}
                                    activeColors={activeColors}
                                    allTimetables={state.timetables}
                                    currentKey={timetableKey}
                                    onMove={handleMove}
                                  />
                                ) : entry ? (
                                  <div
                                    className={`rounded-lg px-2 py-2 min-h-[64px] flex flex-col justify-between h-full transition-all cursor-default ${
                                      state.subjects.find((s) => s.id === entry.subjectId)?.isLab
                                        ? "bg-purple-50 border border-purple-200"
                                        : `${activeColors.bg} border ${activeColors.border}`
                                    }`}
                                  >
                                    <div>
                                      <p className="font-bold text-[10px] text-gray-700 uppercase tracking-wide leading-none">
                                        {state.subjects.find((s) => s.id === entry.subjectId)?.code}
                                      </p>
                                      <p className="text-[11px] text-gray-800 font-semibold mt-0.5 leading-tight">
                                        {state.subjects.find((s) => s.id === entry.subjectId)?.name}
                                      </p>
                                    </div>
                                    <div className="mt-1.5 flex items-center gap-1 flex-wrap justify-center">
                                      <Badge
                                        variant="secondary"
                                        className="text-[9px] px-1 h-auto py-0.5 font-normal bg-white/80 whitespace-normal text-center leading-tight"
                                      >
                                        {state.teachers.find((t) => t.id === entry.teacherId)?.name}
                                      </Badge>
                                      {state.subjects.find((s) => s.id === entry.subjectId)?.isLab && (
                                        <Badge className="text-[8px] px-1 h-4 bg-purple-600 font-bold">LAB</Badge>
                                      )}
                                    </div>
                                  </div>
                                ) : (
                                  <div className="text-gray-300 text-[10px] italic min-h-[64px] flex items-center justify-center">
                                    Free
                                  </div>
                                )}
                              </TableCell>
                            ))}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>

                  {/* Subject allocation */}
                  <div className="p-6 border-t subjects-list">
                    <h3 className="font-semibold mb-3 flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-blue-600" />
                      Subject Allocation
                    </h3>
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                      {timetableSubjects.map((subject) => {
                        const teacher = state.teachers.find(
                          (t) => t.id === subject.teacherId
                        );
                        return (
                          <div
                            key={subject.id}
                            className="p-3 bg-gray-50 border rounded-lg subject-card"
                          >
                            <div className="flex justify-between items-start mb-1">
                              <span className="text-xs font-bold text-gray-900">
                                {subject.code}
                              </span>
                              {subject.isLab && (
                                <Badge
                                  variant="secondary"
                                  className="bg-purple-100 text-purple-700 text-[9px] h-4"
                                >
                                  LAB
                                </Badge>
                              )}
                            </div>
                            <p className="text-[11px] text-gray-800 font-medium leading-tight mb-2">
                              {subject.name}
                            </p>
                            <div className="flex items-center text-[10px] text-gray-500 border-t pt-1">
                              <Users className="w-3 h-3 mr-1" />
                              {teacher?.name ?? "Unknown Teacher"}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Signature section */}
                  <div className="px-6 pb-6 mt-4 signature-section">
                    <div className="border-t border-dashed border-gray-300 pt-6 grid grid-cols-2 gap-8">
                      <div className="text-center">
                        <div className="h-14 border-b border-gray-400 mb-2 mx-auto w-44" />
                        <p className="text-sm font-bold text-gray-800">
                          Coordinator Signature
                        </p>
                        <p className="text-[10px] text-gray-500 uppercase tracking-widest mt-1">
                          Academic Department
                        </p>
                      </div>
                      <div className="text-center">
                        <div className="h-14 border-b border-gray-400 mb-2 mx-auto w-44" />
                        <p className="text-sm font-bold text-gray-800">
                          Principal Signature
                        </p>
                        <p className="text-[10px] text-gray-500 uppercase tracking-widest mt-1">
                          Institutional Head
                        </p>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Statistics */}
      {timetableEntries.length > 0 && (
        <Card className="no-print">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Statistics — {stream?.name} Sem {selectedSemester} / Section {selectedSection}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className={`text-center p-4 ${activeColors.bg} rounded-lg`}>
                <p className={`text-2xl font-bold ${activeColors.text}`}>
                  {timetableEntries.length}
                </p>
                <p className="text-sm text-gray-600 mt-1">Classes / Week</p>
              </div>
              <div className="text-center p-4 bg-green-50 rounded-lg">
                <p className="text-2xl font-bold text-green-600">
                  {new Set(timetableEntries.map((e) => e.subjectId)).size}
                </p>
                <p className="text-sm text-gray-600 mt-1">Subjects</p>
              </div>
              <div className="text-center p-4 bg-purple-50 rounded-lg">
                <p className="text-2xl font-bold text-purple-600">
                  {new Set(timetableEntries.map((e) => e.teacherId)).size}
                </p>
                <p className="text-sm text-gray-600 mt-1">Teachers</p>
              </div>
              <div className="text-center p-4 bg-orange-50 rounded-lg">
                <p className="text-2xl font-bold text-orange-600">
                  {state.workingDays.length * classSlots.length -
                    timetableEntries.length}
                </p>
                <p className="text-sm text-gray-600 mt-1">Free Slots</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Quick-jump: next/prev timetable in same semester */}
      {totalTimetables > 1 && selectedStream && selectedSection && activeSemTab !== null && (
        <Card className="no-print">
          <CardContent className="py-4">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="text-sm text-gray-500 font-medium">
                Other timetables in Sem {activeSemTab}:
              </span>
              {generatedBySemester[activeSemTab]?.map(
                ({ streamId, streamName, section }) => {
                  const isCurrent =
                    streamId === selectedStream && section === selectedSection;
                  const c = SEM_COLORS[activeSemTab] ?? SEM_COLORS[1];
                  return (
                    <button
                      key={`${streamId}-${section}`}
                      disabled={isCurrent}
                      onClick={() => selectTile(activeSemTab, streamId, section)}
                      className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium border transition-all ${
                        isCurrent
                          ? `${c.badge} text-white border-transparent cursor-default`
                          : `${c.bg} ${c.text} ${c.border} hover:shadow-sm`
                      }`}
                    >
                      {streamName} §{section}
                      {!isCurrent && <ChevronRight className="w-3 h-3" />}
                    </button>
                  );
                }
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* AI Panel */}
      {aiPanelOpen && Object.keys(state.timetables).length > 0 && (
        <TimetableAIPanel
          allTimetables={state.timetables}
          teachers={state.teachers}
          subjects={state.subjects}
          timeSlots={state.timeSlots}
          streams={state.streams}
          workingDays={state.workingDays}
          onApplyFix={(updated) => {
            setTimetables(updated);
            toast.success("Conflict fixed automatically");
          }}
          onClose={() => setAiPanelOpen(false)}
        />
      )}

      {/* Floating AI + DnD toggle button */}
      {totalTimetables > 0 && (
        <div className="fixed bottom-6 right-6 flex flex-col gap-2 z-40 no-print">
          <button
            onClick={() => setDndEnabled((v) => !v)}
            title={dndEnabled ? "Disable drag & drop" : "Enable drag & drop"}
            className={`w-12 h-12 rounded-full shadow-lg flex items-center justify-center transition-all border-2 ${
              dndEnabled
                ? "bg-blue-600 border-blue-700 text-white hover:bg-blue-700"
                : "bg-white border-gray-300 text-gray-500 hover:border-blue-400"
            }`}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8h16M4 16h16" />
            </svg>
          </button>
          <button
            onClick={() => setAiPanelOpen((v) => !v)}
            title="AI Timetable Analyzer"
            className={`w-12 h-12 rounded-full shadow-lg flex items-center justify-center transition-all border-2 ${
              aiPanelOpen
                ? "bg-purple-600 border-purple-700 text-white hover:bg-purple-700"
                : "bg-white border-gray-300 text-gray-700 hover:border-purple-400 hover:text-purple-600"
            }`}
          >
            <Sparkles className="w-5 h-5" />
          </button>
        </div>
      )}
    </div>
    </DndProvider>
  );
}