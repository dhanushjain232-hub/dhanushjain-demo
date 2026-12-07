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
  UserCircle,
  Info,
} from "lucide-react";
import { useTimetable } from "../context/TimetableContext";
import { Teacher } from "../types/timetable";
import { toast } from "sonner";

interface ParsedTeacher {
  name: string;
  email: string;
  maxHoursPerDay: number;
  valid: boolean;
  errors: string[];
}

interface ExcelImportTeachersProps {
  open: boolean;
  onClose: (importedIds?: string[]) => void;
}

export function ExcelImportTeachers({ open, onClose }: ExcelImportTeachersProps) {
  const { state, addTeacher } = useTimetable();
  const [isDragging, setIsDragging] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [parsedData, setParsedData] = useState<ParsedTeacher[]>([]);
  const [imported, setImported] = useState(false);
  const [importedTeachers, setImportedTeachers] = useState<Teacher[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const downloadTemplate = () => {
    const templateData = [
      ["Name", "Email", "MaxHoursPerDay"],
      ["Dr. John Smith", "john.smith@university.edu", 6],
      ["Prof. Alice Johnson", "alice.johnson@university.edu", 5],
      ["Dr. Bob Williams", "bob.williams@university.edu", 7],
    ];
    const ws = XLSX.utils.aoa_to_sheet(templateData);
    ws["!cols"] = [{ wch: 30 }, { wch: 35 }, { wch: 18 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Teachers");
    XLSX.writeFile(wb, "teachers_template.xlsx");
    toast.success("Template downloaded!");
  };

  const parseFile = (file: File) => {
    setFileName(file.name);
    setParsedData([]);
    setImported(false);
    setImportedTeachers([]);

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

        const headers = rows[0].map((h: any) => String(h).trim().toLowerCase());
        const nameIdx = headers.findIndex((h: string) => h === "name");
        const emailIdx = headers.findIndex((h: string) => h === "email");
        const maxHoursIdx = headers.findIndex(
          (h: string) => h === "maxhoursperday" || h === "max hours per day" || h === "maxhours"
        );

        if (nameIdx === -1 || emailIdx === -1) {
          toast.error("Missing required columns: Name, Email");
          return;
        }

        const existingEmails = new Set(state.teachers.map((t) => t.email.toLowerCase()));

        const parsed: ParsedTeacher[] = rows.slice(1).filter((row) => row.some((cell: any) => cell !== undefined && cell !== "")).map((row) => {
          const errors: string[] = [];
          const name = String(row[nameIdx] || "").trim();
          const email = String(row[emailIdx] || "").trim();
          const maxHours = maxHoursIdx !== -1 ? parseInt(String(row[maxHoursIdx] || "6")) : 6;

          if (!name) errors.push("Name is required");
          if (!email) errors.push("Email is required");
          else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push("Invalid email format");
          else if (existingEmails.has(email.toLowerCase())) errors.push("Teacher with this email already exists");
          if (isNaN(maxHours) || maxHours < 1 || maxHours > 12) errors.push("MaxHoursPerDay must be between 1 and 12");

          return {
            name,
            email,
            maxHoursPerDay: isNaN(maxHours) ? 6 : maxHours,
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

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && (file.name.endsWith(".xlsx") || file.name.endsWith(".xls") || file.name.endsWith(".csv"))) {
      parseFile(file);
    } else {
      toast.error("Please drop an Excel (.xlsx, .xls) or CSV file");
    }
  }, [state.teachers]);

  const handleImport = () => {
    const validTeachers = parsedData.filter((t) => t.valid);
    if (validTeachers.length === 0) {
      toast.error("No valid teachers to import");
      return;
    }

    const newTeachers: Teacher[] = validTeachers.map((t, i) => ({
      id: `teacher-${Date.now()}-${i}`,
      name: t.name,
      email: t.email,
      maxHoursPerDay: t.maxHoursPerDay,
    }));

    newTeachers.forEach((t) => addTeacher(t));
    setImportedTeachers(newTeachers);
    setImported(true);
    toast.success(`${newTeachers.length} teacher(s) imported successfully!`);
  };

  const handleClose = () => {
    const ids = imported ? importedTeachers.map((t) => t.id) : undefined;
    setFileName(null);
    setParsedData([]);
    setImported(false);
    setImportedTeachers([]);
    onClose(ids);
  };

  const validCount = parsedData.filter((t) => t.valid).length;
  const invalidCount = parsedData.filter((t) => !t.valid).length;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <FileSpreadsheet className="w-6 h-6 text-green-600" />
            Import Teachers from Excel
          </DialogTitle>
          <DialogDescription>
            Upload an Excel file with teacher data. Download the template to see the required format.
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
                        <th className="pr-6 pb-1 font-semibold text-left">Name *</th>
                        <th className="pr-6 pb-1 font-semibold text-left">Email *</th>
                        <th className="pb-1 font-semibold text-left">MaxHoursPerDay</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="pr-6 pt-1">Dr. John Smith</td>
                        <td className="pr-6 pt-1">john@uni.edu</td>
                        <td className="pt-1">6</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <p className="text-xs text-blue-600 mt-2">* Required columns. MaxHoursPerDay defaults to 6 if omitted.</p>
              </div>
              <Button size="sm" variant="outline" onClick={downloadTemplate} className="shrink-0 border-blue-300 text-blue-700 hover:bg-blue-100">
                <Download className="w-4 h-4 mr-1" />
                Download Template
              </Button>
            </div>
          </div>

          {/* Upload Area */}
          {!imported && (
            <div
              className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors cursor-pointer ${
                isDragging ? "border-green-500 bg-green-50" : "border-gray-300 hover:border-green-400 hover:bg-gray-50"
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
              <Upload className={`w-10 h-10 mx-auto mb-3 ${isDragging ? "text-green-500" : "text-gray-400"}`} />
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
                        <th className="text-left px-3 py-2 font-semibold text-gray-600">Email</th>
                        <th className="text-left px-3 py-2 font-semibold text-gray-600">Max Hrs/Day</th>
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
                          <td className="px-3 py-2 font-medium text-gray-800">{row.name || <span className="text-red-400 italic">—</span>}</td>
                          <td className="px-3 py-2 text-gray-600">{row.email || <span className="text-red-400 italic">—</span>}</td>
                          <td className="px-3 py-2 text-gray-600">{row.maxHoursPerDay}</td>
                          <td className="px-3 py-2">
                            {row.valid ? (
                              <span className="inline-flex items-center gap-1 text-xs text-green-700 font-medium">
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
                  Invalid rows will be skipped. Only {validCount} valid teacher(s) will be imported.
                </p>
              )}

              <div className="flex gap-3 pt-1">
                <Button
                  onClick={handleImport}
                  disabled={validCount === 0}
                  className="bg-green-600 hover:bg-green-700"
                >
                  <Upload className="w-4 h-4 mr-2" />
                  Import {validCount} Teacher{validCount !== 1 ? "s" : ""}
                </Button>
                <Button variant="outline" onClick={() => { setFileName(null); setParsedData([]); }}>
                  <X className="w-4 h-4 mr-2" />
                  Clear
                </Button>
              </div>
            </div>
          )}

          {/* Import Success Summary */}
          {imported && importedTeachers.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 p-4 bg-green-50 border border-green-200 rounded-lg">
                <CheckCircle2 className="w-6 h-6 text-green-600 shrink-0" />
                <div>
                  <p className="font-semibold text-green-800">Import Successful!</p>
                  <p className="text-sm text-green-700">
                    {importedTeachers.length} teacher{importedTeachers.length !== 1 ? "s" : ""} imported from <span className="font-medium">{fileName}</span>
                  </p>
                </div>
              </div>

              <div className="border rounded-lg overflow-hidden">
                <div className="bg-gray-50 border-b px-4 py-2 flex items-center gap-2">
                  <UserCircle className="w-4 h-4 text-gray-500" />
                  <span className="text-sm font-semibold text-gray-700">Imported Teachers List</span>
                  <Badge variant="secondary" className="ml-auto">{importedTeachers.length}</Badge>
                </div>
                <div className="divide-y max-h-60 overflow-y-auto">
                  {importedTeachers.map((teacher, idx) => (
                    <div key={teacher.id} className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50">
                      <span className="text-xs text-gray-400 w-6">{idx + 1}</span>
                      <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center shrink-0">
                        <UserCircle className="w-5 h-5 text-green-600" />
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-semibold text-gray-800">{teacher.name}</p>
                        <p className="text-xs text-gray-500">{teacher.email}</p>
                      </div>
                      <Badge variant="outline" className="text-xs">
                        Max {teacher.maxHoursPerDay} hrs/day
                      </Badge>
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
                  onClick={() => { setFileName(null); setParsedData([]); setImported(false); setImportedTeachers([]); }}
                >
                  <Upload className="w-4 h-4 mr-2" />
                  Import More
                </Button>
                <Button onClick={handleClose} className="bg-green-600 hover:bg-green-700">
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