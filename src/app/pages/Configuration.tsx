import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Badge } from "../components/ui/badge";
import { Checkbox } from "../components/ui/checkbox";
import {
  Trash2,
  Plus,
  UserCircle,
  BookOpen,
  GraduationCap,
  ChevronDown,
  ChevronUp,
  Calendar,
  Clock,
  FileSpreadsheet,
  Star,
  SunMedium,
  Users,
  RotateCcw,
  X,
  Search,
} from "lucide-react";
import { useTimetable } from "../context/TimetableContext";
import { Subject, Teacher, Stream, SectionTeacherOverride } from "../types/timetable";
import { toast } from "sonner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { ExcelImportTeachers } from "../components/ExcelImportTeachers";
import { ExcelImportSubjects } from "../components/ExcelImportSubjects";
import { ExcelImportStreams } from "../components/ExcelImportStreams";
import { ImportSummaryBanner } from "../components/ImportSummaryBanner";

export function Configuration() {
  const { state, addSubject, updateSubject, deleteSubject, clearSubjects, addTeacher, deleteTeacher, updateTeacher, clearTeachers, addStream, deleteStream, clearStreams } = useTimetable();

  // Excel import modals
  const [teacherImportOpen, setTeacherImportOpen] = useState(false);
  const [subjectImportOpen, setSubjectImportOpen] = useState(false);
  const [streamImportOpen, setStreamImportOpen] = useState(false);

  // Track imported IDs to show summary
  const [importedTeacherIds, setImportedTeacherIds] = useState<string[]>([]);
  const [importedSubjectIds, setImportedSubjectIds] = useState<string[]>([]);
  const [importedStreamIds, setImportedStreamIds] = useState<string[]>([]);

  // Teacher form
  const [teacherForm, setTeacherForm] = useState({
    name: "",
    email: "",
    maxHoursPerDay: 6,
  });

  const [expandedTeacherId, setExpandedTeacherId] = useState<string | null>(null);
  const [teacherPrefTab, setTeacherPrefTab] = useState<Record<string, "schedule" | "preferences">>({});
  const [expandedSubjectId, setExpandedSubjectId] = useState<string | null>(null);

  // Search state
  const [teacherSearch, setTeacherSearch] = useState("");
  const [subjectSearch, setSubjectSearch] = useState("");
  const [streamSearch, setStreamSearch] = useState("");

  const getTeacherSchedule = (teacherId: string) => {
    const schedule: Array<{
      day: string;
      slot: string;
      time: string;
      classInfo: string;
      subject: string;
      isLab: boolean;
    }> = [];

    Object.values(state.timetables).forEach((entries) => {
      entries.forEach((entry) => {
        if (entry.teacherId === teacherId) {
          const slot = state.timeSlots.find((s) => s.id === entry.timeSlotId);
          const subject = state.subjects.find((s) => s.id === entry.subjectId);
          const stream = state.streams.find((s) => s.id === entry.streamId);

          schedule.push({
            day: entry.day,
            slot: slot?.label || "Unknown",
            time: `${slot?.startTime} - ${slot?.endTime}`,
            classInfo: `Sem ${entry.semester}, ${stream?.name} (${entry.section})`,
            subject: subject?.name || "Unknown",
            isLab: subject?.isLab || false,
          });
        }
      });
    });

    return schedule.sort((a, b) => {
      const dayOrderIndices: { [key: string]: number } = {
        Monday: 0, Tuesday: 1, Wednesday: 2, Thursday: 3, Friday: 4, Saturday: 5, Sunday: 6,
      };
      const dayDiff = (dayOrderIndices[a.day] ?? 99) - (dayOrderIndices[b.day] ?? 99);
      if (dayDiff !== 0) return dayDiff;
      return a.time.localeCompare(b.time);
    });
  };

  // Stream form
  const [streamForm, setStreamForm] = useState({ name: "", sections: "" });

  // Subject form
  const [subjectForm, setSubjectForm] = useState({
    name: "",
    code: "",
    teacherId: "",
    additionalTeacherIds: [] as string[],
    semester: 1,
    hoursPerWeek: 4,
    streams: [] as string[],
    isLab: false,
  });

  const handleAddTeacher = (e: React.FormEvent) => {
    e.preventDefault();
    if (!teacherForm.name || !teacherForm.email) {
      toast.error("Please fill all required fields");
      return;
    }

    const teacher: Teacher = {
      id: `teacher-${Date.now()}`,
      name: teacherForm.name,
      email: teacherForm.email,
      maxHoursPerDay: teacherForm.maxHoursPerDay,
    };

    addTeacher(teacher);
    setTeacherForm({ name: "", email: "", maxHoursPerDay: 6 });
    toast.success("Teacher added successfully");
  };

  const handleAddStream = (e: React.FormEvent) => {
    e.preventDefault();
    if (!streamForm.name || !streamForm.sections) {
      toast.error("Please fill all required fields");
      return;
    }

    const sections = streamForm.sections.split(",").map((s) => s.trim()).filter(Boolean);
    if (sections.length === 0) {
      toast.error("Please provide at least one section");
      return;
    }

    const stream: Stream = {
      id: `stream-${Date.now()}`,
      name: streamForm.name,
      sections,
    };

    addStream(stream);
    setStreamForm({ name: "", sections: "" });
    toast.success("Stream added successfully");
  };

  const handleAddSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectForm.name || !subjectForm.code || !subjectForm.teacherId || subjectForm.streams.length === 0) {
      toast.error("Please fill all required fields");
      return;
    }

    const subject: Subject = {
      id: `subject-${Date.now()}`,
      name: subjectForm.name,
      code: subjectForm.code,
      teacherId: subjectForm.teacherId,
      additionalTeacherIds: subjectForm.additionalTeacherIds,
      semester: subjectForm.semester,
      hoursPerWeek: subjectForm.hoursPerWeek,
      streams: subjectForm.streams,
      isLab: subjectForm.isLab,
    };

    addSubject(subject);
    setSubjectForm({ name: "", code: "", teacherId: "", additionalTeacherIds: [], semester: 1, hoursPerWeek: 4, streams: [], isLab: false });
    toast.success("Subject added successfully");
  };

  const toggleStreamInSubject = (streamId: string) => {
    setSubjectForm((prev) => ({
      ...prev,
      streams: prev.streams.includes(streamId)
        ? prev.streams.filter((id) => id !== streamId)
        : [...prev.streams, streamId],
    }));
  };

  // After teacher import, capture new IDs
  const handleTeacherImportClose = (importedIds?: string[]) => {
    if (importedIds && importedIds.length > 0) {
      setImportedTeacherIds((prev) => [...prev, ...importedIds]);
    }
    setTeacherImportOpen(false);
  };

  const handleSubjectImportClose = (importedIds?: string[]) => {
    if (importedIds && importedIds.length > 0) {
      setImportedSubjectIds((prev) => [...prev, ...importedIds]);
    }
    setSubjectImportOpen(false);
  };

  const handleStreamImportClose = (importedIds?: string[]) => {
    if (importedIds && importedIds.length > 0) {
      setImportedStreamIds((prev) => [...prev, ...importedIds]);
    }
    setStreamImportOpen(false);
  };

  // Filtered lists
  const filteredTeachers = state.teachers.filter((t) =>
    t.name.toLowerCase().includes(teacherSearch.toLowerCase()) ||
    t.email.toLowerCase().includes(teacherSearch.toLowerCase())
  );
  const filteredStreams = state.streams.filter((s) =>
    s.name.toLowerCase().includes(streamSearch.toLowerCase())
  );
  const filteredSubjects = state.subjects.filter((s) => {
    const q = subjectSearch.toLowerCase();
    const teacher = state.teachers.find((t) => t.id === s.teacherId);
    return (
      s.name.toLowerCase().includes(q) ||
      s.code.toLowerCase().includes(q) ||
      (teacher?.name.toLowerCase().includes(q) ?? false)
    );
  });

  const renderTeacherExpanded = (teacher: Teacher, schedule: Array<{
    day: string;
    slot: string;
    time: string;
    classInfo: string;
    subject: string;
    isLab: boolean;
  }>) => {
    const activeTab = teacherPrefTab[teacher.id] ?? "schedule";
    const classSlots = state.timeSlots.filter((s) => s.type === "class");
    const preferredSlots = new Set(teacher.preferredSlotIds ?? []);
    const preferredDays = new Set(teacher.preferredDays ?? []);

    const togglePreferredSlot = (slotId: string) => {
      const current = teacher.preferredSlotIds ?? [];
      const updated = current.includes(slotId)
        ? current.filter((id) => id !== slotId)
        : [...current, slotId];
      updateTeacher(teacher.id, { preferredSlotIds: updated });
    };

    const togglePreferredDay = (day: string) => {
      const current = teacher.preferredDays ?? [];
      const updated = current.includes(day)
        ? current.filter((d) => d !== day)
        : [...current, day];
      updateTeacher(teacher.id, { preferredDays: updated });
    };

    return (
      <div className="mt-4 pt-4 border-t border-gray-200">
        {/* Tab switcher */}
        <div className="flex gap-2 mb-4">
          <button
            onClick={() => setTeacherPrefTab((prev) => ({ ...prev, [teacher.id]: "schedule" }))}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === "schedule"
                ? "bg-blue-600 text-white shadow"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            Weekly Schedule
          </button>
          <button
            onClick={() => setTeacherPrefTab((prev) => ({ ...prev, [teacher.id]: "preferences" }))}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeTab === "preferences"
                ? "bg-amber-500 text-white shadow"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
          >
            <Star className="w-3.5 h-3.5" />
            Time Preferences
            {(preferredSlots.size > 0 || preferredDays.size > 0) && (
              <span className="ml-1 bg-white/30 rounded-full px-1.5 py-0 text-[10px]">
                {preferredSlots.size + preferredDays.size}
              </span>
            )}
          </button>
        </div>

        {/* ── SCHEDULE TAB ─────────────────────────────── */}
        {activeTab === "schedule" && (
          <>
            {schedule.length === 0 ? (
              <div className="text-center py-4 bg-white/50 rounded-lg">
                <p className="text-sm text-gray-500 italic">No classes assigned yet.</p>
                <p className="text-xs text-gray-400 mt-1">Generate a timetable to see teacher schedules.</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[300px] overflow-y-auto pr-2">
                {schedule.map((entry, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-2 bg-white rounded border border-gray-100 shadow-sm"
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-[10px] h-5">
                          {entry.day}
                        </Badge>
                        <p className="text-sm font-medium">{entry.subject}</p>
                        <Badge variant="outline" className="text-[9px] h-4 px-1 py-0 leading-none">
                          {state.subjects.find((s) => s.name === entry.subject)?.code}
                        </Badge>
                        {entry.isLab && (
                          <Badge className="bg-purple-100 text-purple-700 text-[10px] h-5 hover:bg-purple-100 border-purple-200">
                            LAB
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-gray-500 mt-1 flex items-center">
                        <Clock className="w-3 h-3 mr-1" /> {entry.slot} ({entry.time})
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] text-gray-400 font-medium uppercase tracking-tight">
                        {entry.classInfo}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* ── PREFERENCES TAB ──────────────────────────── */}
        {activeTab === "preferences" && (
          <div className="space-y-5">
            {/* Info banner */}
            <div className="flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg">
              <Star className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
              <p className="text-[11px] text-amber-800 leading-relaxed">
                <strong>Soft constraint:</strong> The timetable generator will try to assign this teacher's classes to the selected periods/days first. If those slots are full, it falls back to any available slot.
              </p>
            </div>

            {/* Preferred Periods */}
            <div>
              <h6 className="text-xs font-bold text-gray-700 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-amber-500" />
                Preferred Periods
                {preferredSlots.size > 0 && (
                  <Badge className="bg-amber-100 text-amber-700 border-0 text-[10px] px-1.5">
                    {preferredSlots.size} selected
                  </Badge>
                )}
              </h6>
              {classSlots.length === 0 ? (
                <p className="text-xs text-gray-400 italic">No class periods defined. Configure time slots first.</p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {classSlots.map((slot) => {
                    const isPref = preferredSlots.has(slot.id);
                    return (
                      <button
                        key={slot.id}
                        onClick={() => togglePreferredSlot(slot.id)}
                        className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border text-left transition-all ${
                          isPref
                            ? "bg-amber-50 border-amber-400 shadow-sm"
                            : "bg-white border-gray-200 hover:border-gray-300"
                        }`}
                      >
                        <div className={`w-4 h-4 rounded flex items-center justify-center shrink-0 ${
                          isPref ? "bg-amber-400" : "bg-gray-200"
                        }`}>
                          {isPref && (
                            <Star className="w-2.5 h-2.5 text-white" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className={`text-xs font-semibold truncate ${isPref ? "text-amber-900" : "text-gray-700"}`}>
                            {slot.label || `Period ${slot.id}`}
                          </p>
                          <p className={`text-[10px] ${isPref ? "text-amber-700" : "text-gray-400"}`}>
                            {slot.startTime}–{slot.endTime}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Preferred Days */}
            <div>
              <h6 className="text-xs font-bold text-gray-700 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                <SunMedium className="w-3.5 h-3.5 text-blue-500" />
                Preferred Days
                {preferredDays.size > 0 && (
                  <Badge className="bg-blue-100 text-blue-700 border-0 text-[10px] px-1.5">
                    {preferredDays.size} selected
                  </Badge>
                )}
              </h6>
              <div className="flex flex-wrap gap-2">
                {state.workingDays.map((day) => {
                  const isPref = preferredDays.has(day);
                  return (
                    <button
                      key={day}
                      onClick={() => togglePreferredDay(day)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-all ${
                        isPref
                          ? "bg-blue-500 border-blue-500 text-white shadow-sm"
                          : "bg-white border-gray-200 text-gray-600 hover:border-gray-300"
                      }`}
                    >
                      {day.slice(0, 3)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Clear all */}
            {(preferredSlots.size > 0 || preferredDays.size > 0) && (
              <button
                onClick={() => updateTeacher(teacher.id, { preferredSlotIds: [], preferredDays: [] })}
                className="text-[11px] text-red-500 hover:text-red-700 underline underline-offset-2"
              >
                Clear all preferences
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold text-gray-900">Configuration</h2>
        <p className="text-gray-600 mt-2">
          Set up teachers, streams, and subjects for your institution
        </p>
      </div>

      {/* Import Summary Banner */}
      <ImportSummaryBanner
        importedTeacherIds={importedTeacherIds}
        importedSubjectIds={importedSubjectIds}
        importedStreamIds={importedStreamIds}
      />

      <Tabs defaultValue="teachers" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="teachers">
            <UserCircle className="w-4 h-4 mr-2" />
            Teachers
          </TabsTrigger>
          <TabsTrigger value="streams">
            <GraduationCap className="w-4 h-4 mr-2" />
            Streams
          </TabsTrigger>
          <TabsTrigger value="subjects">
            <BookOpen className="w-4 h-4 mr-2" />
            Subjects
          </TabsTrigger>
        </TabsList>

        {/* Teachers Tab */}
        <TabsContent value="teachers" className="space-y-6">
          {/* Excel Import Card */}
          <Card className="border-green-200 bg-green-50/40">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base text-green-800">
                <FileSpreadsheet className="w-5 h-5 text-green-600" />
                Bulk Import Teachers from Excel
              </CardTitle>
              <CardDescription className="text-green-700">
                Upload an Excel file (.xlsx) with all your teacher data at once. Download the template to see the exact column format required.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button
                onClick={() => setTeacherImportOpen(true)}
                className="bg-green-600 hover:bg-green-700 text-white"
              >
                <FileSpreadsheet className="w-4 h-4 mr-2" />
                Import Teachers from Excel
              </Button>
              <p className="text-xs text-green-700 mt-2">
                Supports columns: <strong>Name</strong>, <strong>Email</strong>, <strong>MaxHoursPerDay</strong>
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Add New Teacher</CardTitle>
              <CardDescription>Add a teacher manually or use the Excel import above</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddTeacher} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="teacher-name">Teacher Name *</Label>
                    <Input
                      id="teacher-name"
                      placeholder="Dr. John Smith"
                      value={teacherForm.name}
                      onChange={(e) => setTeacherForm({ ...teacherForm, name: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="teacher-email">Email *</Label>
                    <Input
                      id="teacher-email"
                      type="email"
                      placeholder="john.smith@university.edu"
                      value={teacherForm.email}
                      onChange={(e) => setTeacherForm({ ...teacherForm, email: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="max-hours">Max Hours Per Day</Label>
                    <Input
                      id="max-hours"
                      type="number"
                      min="1"
                      max="10"
                      value={teacherForm.maxHoursPerDay}
                      onChange={(e) =>
                        setTeacherForm({ ...teacherForm, maxHoursPerDay: parseInt(e.target.value) })
                      }
                    />
                  </div>
                </div>
                <Button type="submit">
                  <Plus className="w-4 h-4 mr-2" />
                  Add Teacher
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  Teachers List
                  <Badge variant="secondary">{state.teachers.length}</Badge>
                  {importedTeacherIds.filter((id) => state.teachers.some((t) => t.id === id)).length > 0 && (
                    <Badge className="bg-green-100 text-green-700 border-green-200 text-xs">
                      <FileSpreadsheet className="w-3 h-3 mr-1" />
                      {importedTeacherIds.filter((id) => state.teachers.some((t) => t.id === id)).length} from Excel
                    </Badge>
                  )}
                </CardTitle>
                {state.teachers.length > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-red-600 border-red-200 hover:bg-red-50 hover:border-red-400"
                    onClick={() => {
                      if (window.confirm(`Delete all ${state.teachers.length} teachers? This cannot be undone.`)) {
                        clearTeachers();
                        setImportedTeacherIds([]);
                        toast.success("All teachers cleared");
                      }
                    }}
                  >
                    <X className="w-3.5 h-3.5 mr-1" />
                    Clear All
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {state.teachers.length > 0 && (
                <div className="relative mb-4">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
                  <Input
                    placeholder="Search teachers by name or email…"
                    value={teacherSearch}
                    onChange={(e) => setTeacherSearch(e.target.value)}
                    className="pl-8 h-9 text-sm"
                  />
                  {teacherSearch && (
                    <button onClick={() => setTeacherSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}
              <div className="space-y-3">
                {state.teachers.length === 0 ? (
                  <p className="text-gray-500 text-center py-8">No teachers added yet</p>
                ) : filteredTeachers.length === 0 ? (
                  <p className="text-gray-400 text-center py-6 text-sm">No teachers match "{teacherSearch}"</p>
                ) : (
                  filteredTeachers.map((teacher) => {
                    const teacherSchedule = getTeacherSchedule(teacher.id);
                    const isExpanded = expandedTeacherId === teacher.id;
                    const isImported = importedTeacherIds.includes(teacher.id);

                    return (
                      <div
                        key={teacher.id}
                        className="p-4 bg-gray-50 rounded-lg border border-gray-200"
                      >
                        {/* ── teacher header row ── */}
                        <div className="flex items-center justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <h4 className="font-medium text-gray-900">{teacher.name}</h4>
                              {isImported && (
                                <Badge className="bg-green-100 text-green-700 border-0 text-[10px] px-1.5 py-0">
                                  <FileSpreadsheet className="w-2.5 h-2.5 mr-0.5" />
                                  Excel
                                </Badge>
                              )}
                            </div>
                            <p className="text-sm text-gray-600">{teacher.email}</p>
                            <div className="flex gap-4 mt-1">
                              <p className="text-xs text-gray-500">
                                Max {teacher.maxHoursPerDay} hrs/day
                              </p>
                              <p className="text-xs text-blue-600 font-medium">
                                {teacherSchedule.length} Assigned Periods
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setExpandedTeacherId(isExpanded ? null : teacher.id)}
                            >
                              {isExpanded ? (
                                <>
                                  <ChevronUp className="w-4 h-4 mr-1" />
                                  Hide Schedule
                                </>
                              ) : (
                                <>
                                  <ChevronDown className="w-4 h-4 mr-1" />
                                  View Schedule
                                </>
                              )}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                deleteTeacher(teacher.id);
                                setImportedTeacherIds((prev) => prev.filter((id) => id !== teacher.id));
                                toast.success("Teacher deleted");
                              }}
                            >
                              <Trash2 className="w-4 h-4 text-red-600" />
                            </Button>
                          </div>
                        </div>

                        {/* ── expanded panel ── */}
                        {isExpanded && renderTeacherExpanded(teacher, teacherSchedule)}
                      </div>
                    );
                  })
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Streams Tab */}
        <TabsContent value="streams" className="space-y-6">
          {/* Excel Import Card */}
          <Card className="border-blue-200 bg-blue-50/40">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base text-blue-800">
                <FileSpreadsheet className="w-5 h-5 text-blue-600" />
                Bulk Import Streams from Excel
              </CardTitle>
              <CardDescription className="text-blue-700">
                Upload an Excel file (.xlsx) with stream/department names and their section letters. Download the template to see the exact format.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button
                onClick={() => setStreamImportOpen(true)}
                className="bg-blue-600 hover:bg-blue-700 text-white"
              >
                <FileSpreadsheet className="w-4 h-4 mr-2" />
                Import Streams from Excel
              </Button>
              <p className="text-xs text-blue-700 mt-2">
                Supports columns: <strong>Name</strong>, <strong>Sections</strong> (comma-separated e.g. A, B, C)
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Add New Stream</CardTitle>
              <CardDescription>
                Define academic streams (e.g., Computer Science, Electronics) with their sections
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddStream} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="stream-name">Stream Name *</Label>
                    <Input
                      id="stream-name"
                      placeholder="Computer Science"
                      value={streamForm.name}
                      onChange={(e) => setStreamForm({ ...streamForm, name: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="sections">Sections (comma-separated) *</Label>
                    <Input
                      id="sections"
                      placeholder="A, B, C"
                      value={streamForm.sections}
                      onChange={(e) => setStreamForm({ ...streamForm, sections: e.target.value })}
                    />
                  </div>
                </div>
                <Button type="submit">
                  <Plus className="w-4 h-4 mr-2" />
                  Add Stream
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  Streams List
                  <Badge variant="secondary">{state.streams.length}</Badge>
                  {importedStreamIds.filter((id) => state.streams.some((s) => s.id === id)).length > 0 && (
                    <Badge className="bg-blue-100 text-blue-700 border-blue-200 text-xs">
                      <FileSpreadsheet className="w-3 h-3 mr-1" />
                      {importedStreamIds.filter((id) => state.streams.some((s) => s.id === id)).length} from Excel
                    </Badge>
                  )}
                </CardTitle>
                {state.streams.length > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-red-600 border-red-200 hover:bg-red-50 hover:border-red-400"
                    onClick={() => {
                      if (window.confirm(`Delete all ${state.streams.length} streams? This cannot be undone.`)) {
                        clearStreams();
                        setImportedStreamIds([]);
                        toast.success("All streams cleared");
                      }
                    }}
                  >
                    <X className="w-3.5 h-3.5 mr-1" />
                    Clear All
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {state.streams.length > 0 && (
                <div className="relative mb-4">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
                  <Input
                    placeholder="Search streams…"
                    value={streamSearch}
                    onChange={(e) => setStreamSearch(e.target.value)}
                    className="pl-8 h-9 text-sm"
                  />
                  {streamSearch && (
                    <button onClick={() => setStreamSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}
              <div className="space-y-3">
                {state.streams.length === 0 ? (
                  <p className="text-gray-500 text-center py-8">No streams added yet</p>
                ) : filteredStreams.length === 0 ? (
                  <p className="text-gray-400 text-center py-6 text-sm">No streams match "{streamSearch}"</p>
                ) : (
                  filteredStreams.map((stream) => {
                    const isImported = importedStreamIds.includes(stream.id);
                    return (
                    <div
                      key={stream.id}
                      className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-200"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-medium text-gray-900">{stream.name}</h4>
                          {isImported && (
                            <Badge className="bg-blue-100 text-blue-700 border-0 text-[10px] px-1.5 py-0">
                              <FileSpreadsheet className="w-2.5 h-2.5 mr-0.5" />
                              Excel
                            </Badge>
                          )}
                        </div>
                        <div className="flex gap-2 mt-2">
                          {stream.sections.map((section) => (
                            <Badge key={section} variant="secondary">
                              Section {section}
                            </Badge>
                          ))}
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          deleteStream(stream.id);
                          setImportedStreamIds((prev) => prev.filter((id) => id !== stream.id));
                          toast.success("Stream deleted");
                        }}
                      >
                        <Trash2 className="w-4 h-4 text-red-600" />
                      </Button>
                    </div>
                    );
                  })
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Subjects Tab */}
        <TabsContent value="subjects" className="space-y-6">
          {/* Excel Import Card */}
          <Card className="border-purple-200 bg-purple-50/40">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base text-purple-800">
                <FileSpreadsheet className="w-5 h-5 text-purple-600" />
                Bulk Import Subjects from Excel
              </CardTitle>
              <CardDescription className="text-purple-700">
                Upload an Excel file (.xlsx) with all your subject data. Teacher names and stream names in the file must match those already added in the system.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button
                onClick={() => setSubjectImportOpen(true)}
                className="bg-purple-600 hover:bg-purple-700 text-white"
                disabled={state.teachers.length === 0 || state.streams.length === 0}
              >
                <FileSpreadsheet className="w-4 h-4 mr-2" />
                Import Subjects from Excel
              </Button>
              {(state.teachers.length === 0 || state.streams.length === 0) && (
                <p className="text-xs text-amber-700 mt-2">
                  ⚠ Add teachers and streams first before importing subjects.
                </p>
              )}
              {state.teachers.length > 0 && state.streams.length > 0 && (
                <p className="text-xs text-purple-700 mt-2">
                  Supports columns: <strong>Name</strong>, <strong>Code</strong>, <strong>TeacherName</strong>, <strong>Semester</strong>, <strong>HoursPerWeek</strong>, <strong>Streams</strong>, <strong>IsLab</strong>
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Add New Subject</CardTitle>
              <CardDescription>Define a subject manually or use the Excel import above</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddSubject} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="subject-name">Subject Name *</Label>
                    <Input
                      id="subject-name"
                      placeholder="Data Structures"
                      value={subjectForm.name}
                      onChange={(e) => setSubjectForm({ ...subjectForm, name: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="subject-code">Subject Code *</Label>
                    <Input
                      id="subject-code"
                      placeholder="CS201"
                      value={subjectForm.code}
                      onChange={(e) => setSubjectForm({ ...subjectForm, code: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="teacher">Default Teacher *</Label>
                    <Select
                      value={subjectForm.teacherId}
                      onValueChange={(value) =>
                        setSubjectForm({
                          ...subjectForm,
                          teacherId: value,
                          additionalTeacherIds: subjectForm.additionalTeacherIds.filter((id) => id !== value),
                        })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select teacher" />
                      </SelectTrigger>
                      <SelectContent>
                        {state.teachers.map((teacher) => (
                          <SelectItem key={teacher.id} value={teacher.id}>
                            {teacher.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  {subjectForm.teacherId && state.teachers.filter((t) => t.id !== subjectForm.teacherId).length > 0 && (
                    <div className="space-y-2 md:col-span-2">
                      <Label>Additional Teachers <span className="text-gray-400 font-normal">(for section assignments)</span></Label>
                      <div className="flex flex-wrap gap-2 p-3 rounded-lg border border-gray-200 bg-gray-50">
                        {state.teachers
                          .filter((t) => t.id !== subjectForm.teacherId)
                          .map((t) => {
                            const selected = subjectForm.additionalTeacherIds.includes(t.id);
                            return (
                              <Badge
                                key={t.id}
                                variant={selected ? "default" : "outline"}
                                className="cursor-pointer select-none"
                                onClick={() =>
                                  setSubjectForm((prev) => ({
                                    ...prev,
                                    additionalTeacherIds: selected
                                      ? prev.additionalTeacherIds.filter((id) => id !== t.id)
                                      : [...prev.additionalTeacherIds, t.id],
                                  }))
                                }
                              >
                                {t.name}
                              </Badge>
                            );
                          })}
                      </div>
                      <p className="text-[11px] text-gray-500">Select teachers who can also take this subject in specific sections.</p>
                    </div>
                  )}
                  <div className="space-y-2">
                    <Label htmlFor="semester">Semester *</Label>
                    <Select
                      value={subjectForm.semester.toString()}
                      onValueChange={(value) =>
                        setSubjectForm({ ...subjectForm, semester: parseInt(value) })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select semester" />
                      </SelectTrigger>
                      <SelectContent>
                        {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                          <SelectItem key={sem} value={sem.toString()}>
                            Semester {sem} {sem % 2 === 1 ? "(Odd)" : "(Even)"}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="hours-per-week">Hours Per Week</Label>
                    <Input
                      id="hours-per-week"
                      type="number"
                      min="1"
                      max="20"
                      value={subjectForm.hoursPerWeek}
                      onChange={(e) =>
                        setSubjectForm({ ...subjectForm, hoursPerWeek: parseInt(e.target.value) })
                      }
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="is-lab"
                      checked={subjectForm.isLab}
                      onCheckedChange={(checked) =>
                        setSubjectForm({ ...subjectForm, isLab: checked as boolean })
                      }
                    />
                    <Label htmlFor="is-lab" className="cursor-pointer">
                      This is a Lab subject (requires 2 consecutive periods)
                    </Label>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Applicable Streams *</Label>
                  <div className="flex flex-wrap gap-2">
                    {state.streams.length === 0 ? (
                      <p className="text-sm text-gray-500">No streams available. Please add streams first.</p>
                    ) : (
                      state.streams.map((stream) => (
                        <Badge
                          key={stream.id}
                          variant={subjectForm.streams.includes(stream.id) ? "default" : "outline"}
                          className="cursor-pointer"
                          onClick={() => toggleStreamInSubject(stream.id)}
                        >
                          {stream.name}
                        </Badge>
                      ))
                    )}
                  </div>
                </div>

                <Button type="submit" disabled={state.teachers.length === 0 || state.streams.length === 0}>
                  <Plus className="w-4 h-4 mr-2" />
                  Add Subject
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  Subjects List
                  <Badge variant="secondary">{state.subjects.length}</Badge>
                  {importedSubjectIds.filter((id) => state.subjects.some((s) => s.id === id)).length > 0 && (
                    <Badge className="bg-purple-100 text-purple-700 border-purple-200 text-xs">
                      <FileSpreadsheet className="w-3 h-3 mr-1" />
                      {importedSubjectIds.filter((id) => state.subjects.some((s) => s.id === id)).length} from Excel
                    </Badge>
                  )}
                </CardTitle>
                {state.subjects.length > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-red-600 border-red-200 hover:bg-red-50 hover:border-red-400"
                    onClick={() => {
                      if (window.confirm(`Delete all ${state.subjects.length} subjects? This cannot be undone.`)) {
                        clearSubjects();
                        setImportedSubjectIds([]);
                        toast.success("All subjects cleared");
                      }
                    }}
                  >
                    <X className="w-3.5 h-3.5 mr-1" />
                    Clear All
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {state.subjects.length > 0 && (
                <div className="relative mb-4">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
                  <Input
                    placeholder="Search by subject name, code, or teacher…"
                    value={subjectSearch}
                    onChange={(e) => setSubjectSearch(e.target.value)}
                    className="pl-8 h-9 text-sm"
                  />
                  {subjectSearch && (
                    <button onClick={() => setSubjectSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}
              <div className="space-y-3">
                {state.subjects.length === 0 ? (
                  <p className="text-gray-500 text-center py-8">No subjects added yet</p>
                ) : filteredSubjects.length === 0 ? (
                  <p className="text-gray-400 text-center py-6 text-sm">No subjects match "{subjectSearch}"</p>
                ) : (
                  filteredSubjects.map((subject) => {
                    const teacher = state.teachers.find((t) => t.id === subject.teacherId);
                    const streams = state.streams.filter((s) => subject.streams.includes(s.id));
                    const isImported = importedSubjectIds.includes(subject.id);
                    const isExpanded = expandedSubjectId === subject.id;
                    const overrides = subject.sectionTeacherOverrides ?? [];

                    // Count how many section overrides exist for display
                    const overrideCount = overrides.length;

                    const setSectionTeacher = (streamId: string, section: string, teacherId: string | null) => {
                      const current = subject.sectionTeacherOverrides ?? [];
                      let updated: SectionTeacherOverride[];
                      if (teacherId === null) {
                        updated = current.filter((o) => !(o.streamId === streamId && o.section === section));
                      } else {
                        const exists = current.find((o) => o.streamId === streamId && o.section === section);
                        if (exists) {
                          updated = current.map((o) =>
                            o.streamId === streamId && o.section === section ? { ...o, teacherId } : o
                          );
                        } else {
                          updated = [...current, { streamId, section, teacherId }];
                        }
                      }
                      updateSubject(subject.id, { sectionTeacherOverrides: updated });
                    };

                    return (
                      <div
                        key={subject.id}
                        className="bg-gray-50 rounded-lg border border-gray-200 overflow-hidden"
                      >
                        {/* Main subject row */}
                        <div className="flex items-start justify-between p-4">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="font-medium text-gray-900">{subject.name}</h4>
                              <Badge variant="secondary">{subject.code}</Badge>
                              {isImported && (
                                <Badge className="bg-purple-100 text-purple-700 border-0 text-[10px] px-1.5 py-0">
                                  <FileSpreadsheet className="w-2.5 h-2.5 mr-0.5" />
                                  Excel
                                </Badge>
                              )}
                            </div>
                            <p className="text-sm text-gray-600 mt-1">
                              Default Teacher: <span className="font-medium">{teacher?.name || "Unknown"}</span>
                            </p>
                            {(subject.additionalTeacherIds ?? []).length > 0 && (
                              <p className="text-xs text-gray-500 mt-0.5">
                                Also:{" "}
                                {(subject.additionalTeacherIds ?? [])
                                  .map((tid) => state.teachers.find((t) => t.id === tid)?.name)
                                  .filter(Boolean)
                                  .join(", ")}
                              </p>
                            )}
                            <div className="flex gap-2 mt-2 flex-wrap">
                              <Badge variant="outline">
                                Semester {subject.semester} {subject.semester % 2 === 1 ? "(Odd)" : "(Even)"}
                              </Badge>
                              <Badge variant="outline">{subject.hoursPerWeek} hrs/week</Badge>
                              {subject.isLab && (
                                <Badge variant="default" className="bg-purple-600">
                                  LAB (2 consecutive periods)
                                </Badge>
                              )}
                            </div>
                            <div className="flex gap-1 mt-2 flex-wrap">
                              {streams.map((stream) => (
                                <Badge key={stream.id} className="text-xs">
                                  {stream.name}
                                </Badge>
                              ))}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 ml-2 shrink-0">
                            {/* Section assignments toggle */}
                            {streams.some((s) => s.sections.length > 0) && (
                              <button
                                onClick={() => setExpandedSubjectId(isExpanded ? null : subject.id)}
                                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                                  isExpanded
                                    ? "bg-blue-600 text-white border-blue-600"
                                    : "bg-white text-gray-600 border-gray-300 hover:border-blue-400 hover:text-blue-600"
                                }`}
                                title="Assign teachers per section"
                              >
                                <Users className="w-3.5 h-3.5" />
                                Sections
                                {overrideCount > 0 && (
                                  <span className={`rounded-full px-1.5 py-0 text-[10px] font-bold ${isExpanded ? "bg-white/30" : "bg-blue-100 text-blue-700"}`}>
                                    {overrideCount}
                                  </span>
                                )}
                                {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                              </button>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                deleteSubject(subject.id);
                                setImportedSubjectIds((prev) => prev.filter((id) => id !== subject.id));
                                toast.success("Subject deleted");
                              }}
                            >
                              <Trash2 className="w-4 h-4 text-red-600" />
                            </Button>
                          </div>
                        </div>

                        {/* Expanded: per-section teacher assignment */}
                        {isExpanded && (
                          <div className="border-t border-gray-200 bg-white px-4 py-4">
                            {/* ── Eligible teacher pool manager ── */}
                            <div className="mb-5">
                              <h6 className="text-xs font-bold text-gray-700 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                                <Users className="w-3.5 h-3.5 text-blue-500" />
                                Teachers for this Subject
                              </h6>
                              <div className="flex flex-wrap gap-2">
                                {/* Default teacher — always shown, locked */}
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-blue-100 border border-blue-300 text-xs font-semibold text-blue-800">
                                  {teacher?.name || "Unknown"}
                                  <span className="text-[10px] bg-blue-300/50 px-1 rounded">default</span>
                                </span>
                                {/* Additional teachers with remove button */}
                                {(subject.additionalTeacherIds ?? [])
                                  .map((tid) => state.teachers.find((t) => t.id === tid))
                                  .filter(Boolean)
                                  .map((t) => (
                                    <span key={t!.id} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-gray-100 border border-gray-300 text-xs font-medium text-gray-700">
                                      {t!.name}
                                      <button
                                        onClick={() => {
                                          const updated = (subject.additionalTeacherIds ?? []).filter((id) => id !== t!.id);
                                          // Also remove any section overrides pointing to this teacher
                                          const updatedOverrides = (subject.sectionTeacherOverrides ?? []).filter((o) => o.teacherId !== t!.id);
                                          updateSubject(subject.id, { additionalTeacherIds: updated, sectionTeacherOverrides: updatedOverrides });
                                        }}
                                        className="ml-0.5 rounded-full hover:bg-gray-300 p-0.5 text-gray-500 hover:text-red-600 transition-colors"
                                        title={`Remove ${t!.name}`}
                                      >
                                        <X className="w-3 h-3" />
                                      </button>
                                    </span>
                                  ))}
                                {/* Add teacher dropdown */}
                                {state.teachers.filter(
                                  (t) => t.id !== subject.teacherId && !(subject.additionalTeacherIds ?? []).includes(t.id)
                                ).length > 0 && (
                                  <Select
                                    value=""
                                    onValueChange={(val) => {
                                      const updated = [...(subject.additionalTeacherIds ?? []), val];
                                      updateSubject(subject.id, { additionalTeacherIds: updated });
                                    }}
                                  >
                                    <SelectTrigger className="h-8 w-auto min-w-[130px] text-xs border-dashed border-gray-400 bg-white text-gray-500">
                                      <Plus className="w-3 h-3 mr-1" />
                                      <SelectValue placeholder="Add teacher" />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {state.teachers
                                        .filter((t) => t.id !== subject.teacherId && !(subject.additionalTeacherIds ?? []).includes(t.id))
                                        .map((t) => (
                                          <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                                        ))}
                                    </SelectContent>
                                  </Select>
                                )}
                              </div>
                              <p className="text-[11px] text-gray-400 mt-2">Only these teachers will appear in the section dropdowns below.</p>
                            </div>

                            {/* ── Auto-distribute button ── */}
                            {(() => {
                              const eligibleTeachers = [subject.teacherId, ...(subject.additionalTeacherIds ?? [])];
                              const totalSections = streams.reduce((n, s) => n + s.sections.length, 0);
                              if (eligibleTeachers.length < 2 || totalSections === 0) return null;
                              return (
                                <div className="mb-4 flex items-center gap-3 p-3 rounded-lg bg-green-50 border border-green-200">
                                  <div className="flex-1">
                                    <p className="text-xs font-semibold text-green-800">Auto-Distribute Teachers</p>
                                    <p className="text-[11px] text-green-700 mt-0.5">
                                      Assign teachers across sections in rotation — Section A → {state.teachers.find(t=>t.id===eligibleTeachers[0])?.name}, Section B → {state.teachers.find(t=>t.id===eligibleTeachers[1])?.name}, and so on.
                                    </p>
                                  </div>
                                  <button
                                    onClick={() => {
                                      const newOverrides: SectionTeacherOverride[] = [];
                                      let idx = 0;
                                      streams.forEach((stream) => {
                                        stream.sections.forEach((sec) => {
                                          const tid = eligibleTeachers[idx % eligibleTeachers.length];
                                          idx++;
                                          if (tid !== subject.teacherId) {
                                            newOverrides.push({ streamId: stream.id, section: sec, teacherId: tid });
                                          }
                                        });
                                      });
                                      updateSubject(subject.id, { sectionTeacherOverrides: newOverrides });
                                      toast.success("Teachers auto-distributed across sections");
                                    }}
                                    className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-600 hover:bg-green-700 text-white text-xs font-semibold transition-colors"
                                  >
                                    <Users className="w-3.5 h-3.5" />
                                    Auto-Distribute
                                  </button>
                                </div>
                              );
                            })()}

                            <div className="flex items-center justify-between mb-2">
                              <h6 className="text-xs font-bold text-gray-700 uppercase tracking-wide">Section Assignments</h6>
                              {overrides.length > 0 && (
                                <button
                                  onClick={() => updateSubject(subject.id, { sectionTeacherOverrides: [] })}
                                  className="text-[11px] text-red-500 hover:text-red-700 flex items-center gap-1"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  Reset all to default
                                </button>
                              )}
                            </div>

                            <div className="space-y-4">
                              {streams.map((stream) => (
                                <div key={stream.id}>
                                  <h6 className="text-xs font-bold text-gray-600 uppercase tracking-wide mb-2">
                                    {stream.name}
                                  </h6>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    {stream.sections.map((sec) => {
                                      const override = overrides.find(
                                        (o) => o.streamId === stream.id && o.section === sec
                                      );
                                      const assignedTeacherId = override?.teacherId ?? subject.teacherId;
                                      const isOverridden = !!override;

                                      return (
                                        <div
                                          key={sec}
                                          className={`flex items-center gap-2 p-2.5 rounded-lg border ${
                                            isOverridden
                                              ? "border-blue-300 bg-blue-50"
                                              : "border-gray-200 bg-gray-50"
                                          }`}
                                        >
                                          <Badge
                                            variant="outline"
                                            className={`shrink-0 text-xs font-bold ${isOverridden ? "border-blue-400 text-blue-700" : ""}`}
                                          >
                                            Sec {sec}
                                          </Badge>
                                          <Select
                                            value={assignedTeacherId}
                                            onValueChange={(val) => {
                                              if (val === subject.teacherId) {
                                                setSectionTeacher(stream.id, sec, null);
                                              } else {
                                                setSectionTeacher(stream.id, sec, val);
                                              }
                                            }}
                                          >
                                            <SelectTrigger className="h-8 text-xs flex-1 min-w-0">
                                              <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                              <SelectItem value={subject.teacherId}>
                                                {teacher?.name || "Unknown"} (Default)
                                              </SelectItem>
                                              {(subject.additionalTeacherIds ?? [])
                                                .map((tid) => state.teachers.find((t) => t.id === tid))
                                                .filter(Boolean)
                                                .map((t) => (
                                                  <SelectItem key={t!.id} value={t!.id}>
                                                    {t!.name}
                                                  </SelectItem>
                                                ))}
                                            </SelectContent>
                                          </Select>
                                          {isOverridden && (
                                            <button
                                              onClick={() => setSectionTeacher(stream.id, sec, null)}
                                              className="shrink-0 p-1 rounded hover:bg-blue-100 text-blue-500 hover:text-blue-700 transition-colors"
                                              title="Reset to default teacher"
                                            >
                                              <RotateCcw className="w-3.5 h-3.5" />
                                            </button>
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Excel Import Modals */}
      <ExcelImportTeachers
        open={teacherImportOpen}
        onClose={handleTeacherImportClose}
      />
      <ExcelImportSubjects
        open={subjectImportOpen}
        onClose={handleSubjectImportClose}
      />
      <ExcelImportStreams
        open={streamImportOpen}
        onClose={handleStreamImportClose}
      />
    </div>
  );
}