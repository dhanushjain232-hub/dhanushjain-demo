import { useState, useRef, useCallback } from "react";
import * as XLSX from "xlsx";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "./ui/dialog";
import {
  Upload,
  FileSpreadsheet,
  Download,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  X,
  BookOpen,
  Info,
} from "lucide-react";
import { useTimetable } from "../context/TimetableContext";
import { Subject } from "../types/timetable";
import { toast } from "sonner";

interface ParsedSubject {
  name: string;
  code: string;
  teacherName: string;
  teacherId: string;
  semester: number;
  hoursPerWeek: number;
  streamNames: string[];
  streamIds: string[];
  isLab: boolean;
  valid: boolean;
  errors: string[];
}

interface ExcelImportSubjectsProps {
  open: boolean;
  onClose: (importedIds?: string[]) => void;
}

export function ExcelImportSubjects({ open, onClose }: ExcelImportSubjectsProps) {
  const { state, addSubject } = useTimetable();
  const [isDragging, setIsDragging] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [parsedData, setParsedData] = useState<ParsedSubject[]>([]);
  const [imported, setImported] = useState(false);
  const [importedSubjects, setImportedSubjects] = useState<Subject[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const downloadTemplate = () => {
    const teacherNames = state.teachers.length > 0
      ? state.teachers.map((t) => t.name).join(" / ")
      : "Dr. John Smith";
    const streamNames = state.streams.length > 0
      ? state.streams.map((s) => s.name).join(" / ")
      : "Computer Science / Electronics";

    const templateData = [
      ["Name", "Code", "TeacherName", "Semester", "HoursPerWeek", "Streams", "IsLab"],
      ["Data Structures", "CS201", teacherNames.split(" / ")[0], 3, 4, streamNames.split(" / ")[0], "No"],
      ["Digital Electronics", "EC301", teacherNames.split(" / ").slice(-1)[0] || teacherNames.split(" / ")[0], 5, 3, streamNames.split(" / ").slice(-1)[0] || streamNames.split(" / ")[0], "No"],
      ["Programming Lab", "CS202L", teacherNames.split(" / ")[0], 3, 4, streamNames.split(" / ")[0], "Yes"],
    ];

    const ws = XLSX.utils.aoa_to_sheet(templateData);
    ws["!cols"] = [{ wch: 28 }, { wch: 12 }, { wch: 28 }, { wch: 10 }, { wch: 14 }, { wch: 40 }, { wch: 8 }];

    // Add a note sheet with instructions
    const noteData = [
      ["INSTRUCTIONS"],
      [""],
      ["Column", "Description", "Example"],
      ["Name", "Full subject name", "Data Structures"],
      ["Code", "Subject code (unique)", "CS201"],
      ["TeacherName", "Must EXACTLY match teacher name in system", teacherNames.split(" / ")[0]],
      ["Semester", "Number from 1 to 8", "3"],
      ["HoursPerWeek", "Teaching hours per week (1-20)", "4"],
      ["Streams", "Comma-separated stream names (must match system)", streamNames.split(" / ")[0]],
      ["IsLab", "Yes or No (Lab subjects need 2 consecutive periods)", "No"],
      [""],
      ["Available Teachers in system:"],
      ...state.teachers.map((t) => [t.name, t.email]),
      [""],
      ["Available Streams in system:"],
      ...state.streams.map((s) => [s.name, `Sections: ${s.sections.join(", ")}`]),
    ];
    const wsNote = XLSX.utils.aoa_to_sheet(noteData);
    wsNote["!cols"] = [{ wch: 20 }, { wch: 50 }, { wch: 40 }];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Subjects");
    XLSX.utils.book_append_sheet(wb, wsNote, "Instructions");
    XLSX.writeFile(wb, "subjects_template.xlsx");
    toast.success("Template downloaded with instructions sheet!");
  };

  const parseFile = (file: File) => {
    setFileName(file.name);
    setParsedData([]);
    setImported(false);
    setImportedSubjects([]);

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        const workbook = XLSX.read(data, { type: "binary" });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const rows: any[][] = XLSX.utils.sheet_to_json(sheet, { header: 1 });

        if (rows.length < 2) {
          toast.error("File is empty or has no data rows");
          return;
        }

        const headers = rows[0].map((h: any) => String(h).trim().toLowerCase().replace(/\s+/g, ""));
        const nameIdx = headers.findIndex((h: string) => h === "name");
        const codeIdx = headers.findIndex((h: string) => h === "code");
        const teacherIdx = headers.findIndex((h: string) => h === "teachername" || h === "teacher");
        const semesterIdx = headers.findIndex((h: string) => h === "semester");
        const hoursIdx = headers.findIndex((h: string) => h === "hoursperweek" || h === "hours");
        const streamsIdx = headers.findIndex((h: string) => h === "streams" || h === "stream");
        const isLabIdx = headers.findIndex((h: string) => h === "islab" || h === "lab");

        if (nameIdx === -1 || codeIdx === -1 || teacherIdx === -1) {
          toast.error("Missing required columns: Name, Code, TeacherName");
          return;
        }

        const existingCodes = new Set(state.subjects.map((s) => s.code.toLowerCase()));

        // Build teacher lookup (case-insensitive)
        const teacherMap = new Map(
          state.teachers.map((t) => [t.name.toLowerCase().trim(), t])
        );

        // Build stream lookup (case-insensitive)
        const streamMap = new Map(
          state.streams.map((s) => [s.name.toLowerCase().trim(), s])
        );

        const parsed: ParsedSubject[] = rows
          .slice(1)
          .filter((row) => row.some((cell: any) => cell !== undefined && cell !== ""))
          .map((row) => {
            const errors: string[] = [];
            const name = String(row[nameIdx] || "").trim();
            const code = String(row[codeIdx] || "").trim();
            const teacherName = String(row[teacherIdx] || "").trim();
            const semester = semesterIdx !== -1 ? parseInt(String(row[semesterIdx] || "1")) : 1;
            const hoursPerWeek = hoursIdx !== -1 ? parseInt(String(row[hoursIdx] || "4")) : 4;
            const streamsRaw = streamsIdx !== -1 ? String(row[streamsIdx] || "").trim() : "";
            const isLabRaw = isLabIdx !== -1 ? String(row[isLabIdx] || "No").trim().toLowerCase() : "no";
            const isLab = isLabRaw === "yes" || isLabRaw === "true" || isLabRaw === "1";

            if (!name) errors.push("Name is required");
            if (!code) errors.push("Code is required");
            else if (existingCodes.has(code.toLowerCase())) errors.push(`Subject code "${code}" already exists`);
            if (!teacherName) errors.push("TeacherName is required");

            // Teacher matching
            const matchedTeacher = teacherMap.get(teacherName.toLowerCase());
            if (teacherName && !matchedTeacher) {
              errors.push(`Teacher "${teacherName}" not found in system`);
            }

            // Stream matching
            const streamNameList = streamsRaw
              ? streamsRaw.split(",").map((s: string) => s.trim()).filter(Boolean)
              : [];
            const matchedStreams: { id: string; name: string }[] = [];
            const unmatchedStreams: string[] = [];

            if (streamNameList.length === 0) {
              errors.push("At least one stream is required");
            } else {
              streamNameList.forEach((sName: string) => {
                const matched = streamMap.get(sName.toLowerCase());
                if (matched) {
                  matchedStreams.push({ id: matched.id, name: matched.name });
                } else {
                  unmatchedStreams.push(sName);
                }
              });
              if (unmatchedStreams.length > 0) {
                errors.push(`Streams not found: ${unmatchedStreams.join(", ")}`);
              }
            }

            if (isNaN(semester) || semester < 1 || semester > 8) errors.push("Semester must be 1–8");
            if (isNaN(hoursPerWeek) || hoursPerWeek < 1 || hoursPerWeek > 20) errors.push("HoursPerWeek must be 1–20");

            return {
              name,
              code,
              teacherName,
              teacherId: matchedTeacher?.id || "",
              semester: isNaN(semester) ? 1 : Math.min(8, Math.max(1, semester)),
              hoursPerWeek: isNaN(hoursPerWeek) ? 4 : Math.min(20, Math.max(1, hoursPerWeek)),
              streamNames: matchedStreams.map((s) => s.name),
              streamIds: matchedStreams.map((s) => s.id),
              isLab,
              valid: errors.length === 0,
              errors,
            };
          });

        setParsedData(parsed);
      } catch {
        toast.error("Failed to parse Excel file. Please use the provided template.");
      }
    };
    reader.readAsBinaryString(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) parseFile(file);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files?.[0];
      if (file && (file.name.endsWith(".xlsx") || file.name.endsWith(".xls") || file.name.endsWith(".csv"))) {
        parseFile(file);
      } else {
        toast.error("Please drop an Excel (.xlsx, .xls) or CSV file");
      }
    },
    [state]
  );

  const handleImport = () => {
    const validSubjects = parsedData.filter((s) => s.valid);
    if (validSubjects.length === 0) {
      toast.error("No valid subjects to import");
      return;
    }

    const newSubjects: Subject[] = validSubjects.map((s, i) => ({
      id: `subject-${Date.now()}-${i}`,
      name: s.name,
      code: s.code,
      teacherId: s.teacherId,
      semester: s.semester,
      hoursPerWeek: s.hoursPerWeek,
      streams: s.streamIds,
      isLab: s.isLab,
    }));

    newSubjects.forEach((s) => addSubject(s));
    setImportedSubjects(newSubjects);
    setImported(true);
    toast.success(`${newSubjects.length} subject(s) imported successfully!`);
  };

  const handleClose = () => {
    const ids = imported ? importedSubjects.map((s) => s.id) : undefined;
    setFileName(null);
    setParsedData([]);
    setImported(false);
    setImportedSubjects([]);
    onClose(ids);
  };

  const validCount = parsedData.filter((s) => s.valid).length;
  const invalidCount = parsedData.filter((s) => !s.valid).length;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <FileSpreadsheet className="w-6 h-6 text-purple-600" />
            Import Subjects from Excel
          </DialogTitle>
          <DialogDescription>
            Upload an Excel file with subject data. Teacher names and stream names must exactly match those in the system.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 mt-2">
          {/* Prerequisites Check */}
          {(state.teachers.length === 0 || state.streams.length === 0) && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-amber-800">Prerequisites Missing</p>
                <ul className="text-sm text-amber-700 mt-1 list-disc list-inside">
                  {state.teachers.length === 0 && <li>No teachers found — add teachers first or import them</li>}
                  {state.streams.length === 0 && <li>No streams found — add streams first in the Streams tab</li>}
                </ul>
              </div>
            </div>
          )}

          {/* Template Info */}
          <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
            <div className="flex items-start gap-3">
              <Info className="w-5 h-5 text-purple-600 mt-0.5 shrink-0" />
              <div className="flex-1">
                <p className="text-sm font-semibold text-purple-800 mb-2">Required Excel Column Format</p>
                <div className="overflow-x-auto">
                  <table className="text-xs text-purple-700 border-collapse">
                    <thead>
                      <tr className="border-b border-purple-200">
                        {["Name *", "Code *", "TeacherName *", "Semester", "HoursPerWeek", "Streams *", "IsLab"].map((h) => (
                          <th key={h} className="pr-4 pb-1 font-semibold text-left whitespace-nowrap">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="pr-4 pt-1 whitespace-nowrap">Data Structures</td>
                        <td className="pr-4 pt-1">CS201</td>
                        <td className="pr-4 pt-1 whitespace-nowrap">Dr. John Smith</td>
                        <td className="pr-4 pt-1">3</td>
                        <td className="pr-4 pt-1">4</td>
                        <td className="pr-4 pt-1 whitespace-nowrap">CS, Electronics</td>
                        <td className="pt-1">No</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <p className="text-xs text-purple-600 mt-2">
                  * Required. <strong>Streams</strong>: comma-separated, must match system names exactly. <strong>IsLab</strong>: Yes/No. Template includes all current teachers & streams.
                </p>
              </div>
              <Button size="sm" variant="outline" onClick={downloadTemplate} className="shrink-0 border-purple-300 text-purple-700 hover:bg-purple-100">
                <Download className="w-4 h-4 mr-1" />
                Download Template
              </Button>
            </div>
          </div>

          {/* Available Data Reference */}
          {(state.teachers.length > 0 || state.streams.length > 0) && (
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-gray-50 border rounded-lg p-3">
                <p className="text-xs font-semibold text-gray-600 mb-2 uppercase tracking-wide">
                  Available Teachers ({state.teachers.length})
                </p>
                <div className="space-y-1 max-h-24 overflow-y-auto">
                  {state.teachers.map((t) => (
                    <p key={t.id} className="text-xs text-gray-700 font-medium">{t.name}</p>
                  ))}
                  {state.teachers.length === 0 && <p className="text-xs text-gray-400 italic">None added</p>}
                </div>
              </div>
              <div className="bg-gray-50 border rounded-lg p-3">
                <p className="text-xs font-semibold text-gray-600 mb-2 uppercase tracking-wide">
                  Available Streams ({state.streams.length})
                </p>
                <div className="space-y-1 max-h-24 overflow-y-auto">
                  {state.streams.map((s) => (
                    <p key={s.id} className="text-xs text-gray-700 font-medium">{s.name}</p>
                  ))}
                  {state.streams.length === 0 && <p className="text-xs text-gray-400 italic">None added</p>}
                </div>
              </div>
            </div>
          )}

          {/* Upload Area */}
          {!imported && (
            <div
              className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors cursor-pointer ${
                isDragging ? "border-purple-500 bg-purple-50" : "border-gray-300 hover:border-purple-400 hover:bg-gray-50"
              }`}
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={handleFileChange}
              />
              <Upload className={`w-10 h-10 mx-auto mb-3 ${isDragging ? "text-purple-500" : "text-gray-400"}`} />
              {fileName ? (
                <div>
                  <p className="text-sm font-semibold text-gray-700">{fileName}</p>
                  <p className="text-xs text-gray-500 mt-1">Click or drop another file to replace</p>
                </div>
              ) : (
                <div>
                  <p className="text-sm font-semibold text-gray-700">Drop your Excel file here</p>
                  <p className="text-xs text-gray-500 mt-1">or click to browse (.xlsx, .xls, .csv)</p>
                </div>
              )}
            </div>
          )}

          {/* Preview Table */}
          {parsedData.length > 0 && !imported && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-gray-800">
                  Preview — {parsedData.length} row(s) found
                </p>
                <div className="flex gap-2">
                  {validCount > 0 && (
                    <Badge className="bg-green-100 text-green-700 border-green-200">
                      <CheckCircle2 className="w-3 h-3 mr-1" />
                      {validCount} valid
                    </Badge>
                  )}
                  {invalidCount > 0 && (
                    <Badge className="bg-red-100 text-red-700 border-red-200">
                      <XCircle className="w-3 h-3 mr-1" />
                      {invalidCount} invalid
                    </Badge>
                  )}
                </div>
              </div>

              <div className="border rounded-lg overflow-hidden">
                <div className="overflow-x-auto max-h-64">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 border-b">
                      <tr>
                        <th className="text-left px-3 py-2 font-semibold text-gray-600 w-6">#</th>
                        <th className="text-left px-3 py-2 font-semibold text-gray-600">Name</th>
                        <th className="text-left px-3 py-2 font-semibold text-gray-600">Code</th>
                        <th className="text-left px-3 py-2 font-semibold text-gray-600">Teacher</th>
                        <th className="text-left px-3 py-2 font-semibold text-gray-600">Sem</th>
                        <th className="text-left px-3 py-2 font-semibold text-gray-600">Hrs</th>
                        <th className="text-left px-3 py-2 font-semibold text-gray-600">Streams</th>
                        <th className="text-left px-3 py-2 font-semibold text-gray-600">Lab</th>
                        <th className="text-left px-3 py-2 font-semibold text-gray-600">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {parsedData.map((row, idx) => (
                        <tr
                          key={idx}
                          className={`border-b last:border-0 ${row.valid ? "bg-white" : "bg-red-50"}`}
                        >
                          <td className="px-3 py-2 text-gray-400 text-xs">{idx + 1}</td>
                          <td className="px-3 py-2 font-medium text-gray-800 whitespace-nowrap">{row.name || "—"}</td>
                          <td className="px-3 py-2 text-gray-600">{row.code || "—"}</td>
                          <td className="px-3 py-2 text-gray-600 whitespace-nowrap">
                            {row.teacherName ? (
                              <span className={row.teacherId ? "text-gray-700" : "text-red-500"}>
                                {row.teacherName}
                              </span>
                            ) : "—"}
                          </td>
                          <td className="px-3 py-2 text-gray-600">{row.semester}</td>
                          <td className="px-3 py-2 text-gray-600">{row.hoursPerWeek}</td>
                          <td className="px-3 py-2 text-gray-600 max-w-[140px]">
                            <div className="flex flex-wrap gap-1">
                              {row.streamNames.length > 0 ? (
                                row.streamNames.map((s) => (
                                  <Badge key={s} variant="secondary" className="text-[10px] px-1 py-0">{s}</Badge>
                                ))
                              ) : "—"}
                            </div>
                          </td>
                          <td className="px-3 py-2">
                            {row.isLab ? (
                              <Badge className="bg-purple-100 text-purple-700 text-[10px] border-0">LAB</Badge>
                            ) : (
                              <span className="text-gray-400 text-xs">No</span>
                            )}
                          </td>
                          <td className="px-3 py-2">
                            {row.valid ? (
                              <span className="inline-flex items-center gap-1 text-xs text-green-700 font-medium whitespace-nowrap">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Valid
                              </span>
                            ) : (
                              <span className="inline-flex items-start gap-1 text-xs text-red-600">
                                <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                                <span className="max-w-[160px]">{row.errors.join("; ")}</span>
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {invalidCount > 0 && (
                <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded px-3 py-2">
                  <AlertTriangle className="w-3.5 h-3.5 inline mr-1" />
                  Invalid rows will be skipped. Only {validCount} valid subject(s) will be imported.
                </p>
              )}

              <div className="flex gap-3 pt-1">
                <Button
                  onClick={handleImport}
                  disabled={validCount === 0}
                  className="bg-purple-600 hover:bg-purple-700"
                >
                  <Upload className="w-4 h-4 mr-2" />
                  Import {validCount} Subject{validCount !== 1 ? "s" : ""}
                </Button>
                <Button variant="outline" onClick={() => { setFileName(null); setParsedData([]); }}>
                  <X className="w-4 h-4 mr-2" />
                  Clear
                </Button>
              </div>
            </div>
          )}

          {/* Import Success Summary */}
          {imported && importedSubjects.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 p-4 bg-green-50 border border-green-200 rounded-lg">
                <CheckCircle2 className="w-6 h-6 text-green-600 shrink-0" />
                <div>
                  <p className="font-semibold text-green-800">Import Successful!</p>
                  <p className="text-sm text-green-700">
                    {importedSubjects.length} subject{importedSubjects.length !== 1 ? "s" : ""} imported from{" "}
                    <span className="font-medium">{fileName}</span>
                  </p>
                </div>
              </div>

              <div className="border rounded-lg overflow-hidden">
                <div className="bg-gray-50 border-b px-4 py-2 flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-gray-500" />
                  <span className="text-sm font-semibold text-gray-700">Imported Subjects List</span>
                  <Badge variant="secondary" className="ml-auto">{importedSubjects.length}</Badge>
                </div>
                <div className="divide-y max-h-72 overflow-y-auto">
                  {importedSubjects.map((subject, idx) => {
                    const teacher = state.teachers.find((t) => t.id === subject.teacherId);
                    const streams = state.streams.filter((s) => subject.streams.includes(s.id));
                    return (
                      <div key={subject.id} className="flex items-start gap-3 px-4 py-3 hover:bg-gray-50">
                        <span className="text-xs text-gray-400 w-6 mt-1">{idx + 1}</span>
                        <div className="w-8 h-8 rounded-full bg-purple-100 flex items-center justify-center shrink-0 mt-0.5">
                          <BookOpen className="w-4 h-4 text-purple-600" />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-sm font-semibold text-gray-800">{subject.name}</p>
                            <Badge variant="secondary" className="text-xs">{subject.code}</Badge>
                            {subject.isLab && (
                              <Badge className="bg-purple-100 text-purple-700 text-xs border-0">LAB</Badge>
                            )}
                            <Badge className="bg-green-100 text-green-700 text-xs border-0">Imported</Badge>
                          </div>
                          <p className="text-xs text-gray-500 mt-0.5">
                            Teacher: <span className="font-medium text-gray-700">{teacher?.name || "Unknown"}</span>
                            {" · "}Sem {subject.semester}
                            {" · "}{subject.hoursPerWeek} hrs/week
                          </p>
                          <div className="flex gap-1 mt-1 flex-wrap">
                            {streams.map((s) => (
                              <Badge key={s.id} className="text-[10px] px-1.5 py-0 h-4">{s.name}</Badge>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex gap-3">
                <Button
                  variant="outline"
                  onClick={() => { setFileName(null); setParsedData([]); setImported(false); setImportedSubjects([]); }}
                >
                  <Upload className="w-4 h-4 mr-2" />
                  Import More
                </Button>
                <Button onClick={handleClose} className="bg-purple-600 hover:bg-purple-700">
                  Done
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}