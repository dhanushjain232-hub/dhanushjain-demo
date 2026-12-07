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
  GraduationCap,
  Info,
} from "lucide-react";
import { useTimetable } from "../context/TimetableContext";
import { Stream } from "../types/timetable";
import { toast } from "sonner";

interface ParsedStream {
  name: string;
  sections: string[];
  valid: boolean;
  errors: string[];
}

interface ExcelImportStreamsProps {
  open: boolean;
  onClose: (importedIds?: string[]) => void;
}

export function ExcelImportStreams({ open, onClose }: ExcelImportStreamsProps) {
  const { state, addStream } = useTimetable();
  const [isDragging, setIsDragging] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [parsedData, setParsedData] = useState<ParsedStream[]>([]);
  const [imported, setImported] = useState(false);
  const [importedStreams, setImportedStreams] = useState<Stream[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const downloadTemplate = () => {
    const templateData = [
      ["Name", "Sections"],
      ["Computer Science", "A, B, C"],
      ["Electronics", "A, B"],
      ["Mechanical Engineering", "A"],
      ["Civil Engineering", "A, B"],
    ];
    const ws = XLSX.utils.aoa_to_sheet(templateData);
    ws["!cols"] = [{ wch: 32 }, { wch: 20 }];

    const noteData = [
      ["INSTRUCTIONS"],
      [""],
      ["Column", "Description", "Example"],
      ["Name", "Full name of the academic stream/department", "Computer Science"],
      ["Sections", "Comma-separated section letters", "A, B, C"],
      [""],
      ["NOTES:"],
      ["- Each section letter will create a separate timetable slot"],
      ["- Sections are typically single letters: A, B, C, D, etc."],
      ["- Stream names must be unique"],
    ];
    const wsNote = XLSX.utils.aoa_to_sheet(noteData);
    wsNote["!cols"] = [{ wch: 20 }, { wch: 50 }, { wch: 30 }];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Streams");
    XLSX.utils.book_append_sheet(wb, wsNote, "Instructions");
    XLSX.writeFile(wb, "streams_template.xlsx");
    toast.success("Template downloaded!");
  };

  const parseFile = (file: File) => {
    setFileName(file.name);
    setParsedData([]);
    setImported(false);
    setImportedStreams([]);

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

        const headers = rows[0].map((h: any) =>
          String(h).trim().toLowerCase().replace(/\s+/g, "")
        );
        const nameIdx = headers.findIndex((h: string) => h === "name");
        const sectionsIdx = headers.findIndex(
          (h: string) => h === "sections" || h === "section"
        );

        if (nameIdx === -1 || sectionsIdx === -1) {
          toast.error("Missing required columns: Name, Sections");
          return;
        }

        const existingNames = new Set(
          state.streams.map((s) => s.name.toLowerCase().trim())
        );

        const seenNames = new Set<string>();

        const parsed: ParsedStream[] = rows
          .slice(1)
          .filter((row) => row.some((cell: any) => cell !== undefined && cell !== ""))
          .map((row) => {
            const errors: string[] = [];
            const name = String(row[nameIdx] || "").trim();
            const sectionsRaw = String(row[sectionsIdx] || "").trim();
            const sections = sectionsRaw
              .split(",")
              .map((s: string) => s.trim())
              .filter(Boolean);

            if (!name) errors.push("Name is required");
            else if (existingNames.has(name.toLowerCase())) {
              errors.push(`Stream "${name}" already exists`);
            } else if (seenNames.has(name.toLowerCase())) {
              errors.push(`Duplicate stream name in file`);
            } else {
              seenNames.add(name.toLowerCase());
            }

            if (sections.length === 0) {
              errors.push("At least one section is required");
            }

            return {
              name,
              sections,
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
      if (
        file &&
        (file.name.endsWith(".xlsx") ||
          file.name.endsWith(".xls") ||
          file.name.endsWith(".csv"))
      ) {
        parseFile(file);
      } else {
        toast.error("Please drop an Excel (.xlsx, .xls) or CSV file");
      }
    },
    [state.streams]
  );

  const handleImport = () => {
    const validStreams = parsedData.filter((s) => s.valid);
    if (validStreams.length === 0) {
      toast.error("No valid streams to import");
      return;
    }

    const newStreams: Stream[] = validStreams.map((s, i) => ({
      id: `stream-${Date.now()}-${i}`,
      name: s.name,
      sections: s.sections,
    }));

    newStreams.forEach((s) => addStream(s));
    setImportedStreams(newStreams);
    setImported(true);
    toast.success(`${newStreams.length} stream(s) imported successfully!`);
  };

  const handleClose = () => {
    const ids = imported ? importedStreams.map((s) => s.id) : undefined;
    setFileName(null);
    setParsedData([]);
    setImported(false);
    setImportedStreams([]);
    onClose(ids);
  };

  const validCount = parsedData.filter((s) => s.valid).length;
  const invalidCount = parsedData.filter((s) => !s.valid).length;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <FileSpreadsheet className="w-6 h-6 text-blue-600" />
            Import Streams from Excel
          </DialogTitle>
          <DialogDescription>
            Upload an Excel file with stream/department data including sections.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 mt-2">
          {/* Template Info */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <div className="flex items-start gap-3">
              <Info className="w-5 h-5 text-blue-600 mt-0.5 shrink-0" />
              <div className="flex-1">
                <p className="text-sm font-semibold text-blue-800 mb-1">Required Excel Column Format</p>
                <div className="overflow-x-auto">
                  <table className="text-xs text-blue-700 border-collapse">
                    <thead>
                      <tr className="border-b border-blue-200">
                        <th className="pr-8 pb-1 font-semibold text-left">Name *</th>
                        <th className="pb-1 font-semibold text-left">Sections *</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="pr-8 pt-1">Computer Science</td>
                        <td className="pt-1">A, B, C</td>
                      </tr>
                      <tr>
                        <td className="pr-8 pt-1">Electronics</td>
                        <td className="pt-1">A, B</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <p className="text-xs text-blue-600 mt-2">
                  * Both columns required. Sections should be comma-separated letters (A, B, C…).
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={downloadTemplate}
                className="shrink-0 border-blue-300 text-blue-700 hover:bg-blue-100"
              >
                <Download className="w-4 h-4 mr-1" />
                Download Template
              </Button>
            </div>
          </div>

          {/* Upload Area */}
          {!imported && (
            <div
              className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors cursor-pointer ${
                isDragging
                  ? "border-blue-500 bg-blue-50"
                  : "border-gray-300 hover:border-blue-400 hover:bg-gray-50"
              }`}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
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
              <Upload
                className={`w-10 h-10 mx-auto mb-3 ${
                  isDragging ? "text-blue-500" : "text-gray-400"
                }`}
              />
              {fileName ? (
                <div>
                  <p className="text-sm font-semibold text-gray-700">{fileName}</p>
                  <p className="text-xs text-gray-500 mt-1">
                    Click or drop another file to replace
                  </p>
                </div>
              ) : (
                <div>
                  <p className="text-sm font-semibold text-gray-700">
                    Drop your Excel file here
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    or click to browse (.xlsx, .xls, .csv)
                  </p>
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
                        <th className="text-left px-3 py-2 font-semibold text-gray-600 w-6">
                          #
                        </th>
                        <th className="text-left px-3 py-2 font-semibold text-gray-600">
                          Stream Name
                        </th>
                        <th className="text-left px-3 py-2 font-semibold text-gray-600">
                          Sections
                        </th>
                        <th className="text-left px-3 py-2 font-semibold text-gray-600">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {parsedData.map((row, idx) => (
                        <tr
                          key={idx}
                          className={`border-b last:border-0 ${
                            row.valid ? "bg-white" : "bg-red-50"
                          }`}
                        >
                          <td className="px-3 py-2 text-gray-400 text-xs">{idx + 1}</td>
                          <td className="px-3 py-2 font-medium text-gray-800">
                            {row.name || <span className="text-red-400 italic">—</span>}
                          </td>
                          <td className="px-3 py-2">
                            <div className="flex flex-wrap gap-1">
                              {row.sections.length > 0 ? (
                                row.sections.map((sec) => (
                                  <Badge
                                    key={sec}
                                    variant="secondary"
                                    className="text-[10px] px-1.5"
                                  >
                                    {sec}
                                  </Badge>
                                ))
                              ) : (
                                <span className="text-red-400 italic text-xs">—</span>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-2">
                            {row.valid ? (
                              <span className="inline-flex items-center gap-1 text-xs text-green-700 font-medium whitespace-nowrap">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Valid
                              </span>
                            ) : (
                              <span className="inline-flex items-start gap-1 text-xs text-red-600">
                                <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                                <span>{row.errors.join("; ")}</span>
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
                  Invalid rows will be skipped. Only {validCount} valid stream(s) will be
                  imported.
                </p>
              )}

              <div className="flex gap-3 pt-1">
                <Button
                  onClick={handleImport}
                  disabled={validCount === 0}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  <Upload className="w-4 h-4 mr-2" />
                  Import {validCount} Stream{validCount !== 1 ? "s" : ""}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    setFileName(null);
                    setParsedData([]);
                  }}
                >
                  <X className="w-4 h-4 mr-2" />
                  Clear
                </Button>
              </div>
            </div>
          )}

          {/* Import Success Summary */}
          {imported && importedStreams.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 p-4 bg-green-50 border border-green-200 rounded-lg">
                <CheckCircle2 className="w-6 h-6 text-green-600 shrink-0" />
                <div>
                  <p className="font-semibold text-green-800">Import Successful!</p>
                  <p className="text-sm text-green-700">
                    {importedStreams.length} stream{importedStreams.length !== 1 ? "s" : ""}{" "}
                    imported from <span className="font-medium">{fileName}</span>
                  </p>
                </div>
              </div>

              <div className="border rounded-lg overflow-hidden">
                <div className="bg-gray-50 border-b px-4 py-2 flex items-center gap-2">
                  <GraduationCap className="w-4 h-4 text-gray-500" />
                  <span className="text-sm font-semibold text-gray-700">
                    Imported Streams List
                  </span>
                  <Badge variant="secondary" className="ml-auto">
                    {importedStreams.length}
                  </Badge>
                </div>
                <div className="divide-y max-h-60 overflow-y-auto">
                  {importedStreams.map((stream, idx) => (
                    <div
                      key={stream.id}
                      className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50"
                    >
                      <span className="text-xs text-gray-400 w-6">{idx + 1}</span>
                      <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center shrink-0">
                        <GraduationCap className="w-5 h-5 text-blue-600" />
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-semibold text-gray-800">{stream.name}</p>
                        <div className="flex gap-1 mt-1 flex-wrap">
                          {stream.sections.map((sec) => (
                            <Badge
                              key={sec}
                              variant="secondary"
                              className="text-[10px] px-1.5"
                            >
                              Section {sec}
                            </Badge>
                          ))}
                        </div>
                      </div>
                      <Badge className="bg-green-100 text-green-700 text-xs border-0">
                        Imported
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex gap-3">
                <Button
                  variant="outline"
                  onClick={() => {
                    setFileName(null);
                    setParsedData([]);
                    setImported(false);
                    setImportedStreams([]);
                  }}
                >
                  <Upload className="w-4 h-4 mr-2" />
                  Import More
                </Button>
                <Button onClick={handleClose} className="bg-blue-600 hover:bg-blue-700">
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
