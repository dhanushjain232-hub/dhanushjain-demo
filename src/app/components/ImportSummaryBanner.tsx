import { useState } from "react";
import { Badge } from "./ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import {
  FileSpreadsheet,
  UserCircle,
  BookOpen,
  GraduationCap,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
} from "lucide-react";
import { useTimetable } from "../context/TimetableContext";

interface ImportSummaryBannerProps {
  importedTeacherIds: string[];
  importedSubjectIds: string[];
  importedStreamIds: string[];
}

export function ImportSummaryBanner({
  importedTeacherIds,
  importedSubjectIds,
  importedStreamIds,
}: ImportSummaryBannerProps) {
  const { state } = useTimetable();
  const [expandedTeachers, setExpandedTeachers] = useState(true);
  const [expandedSubjects, setExpandedSubjects] = useState(true);
  const [expandedStreams, setExpandedStreams] = useState(true);

  const importedTeachers = state.teachers.filter((t) => importedTeacherIds.includes(t.id));
  const importedSubjects = state.subjects.filter((s) => importedSubjectIds.includes(s.id));
  const importedStreams = state.streams.filter((s) => importedStreamIds.includes(s.id));

  const totalImported = importedTeachers.length + importedSubjects.length + importedStreams.length;

  if (totalImported === 0) return null;

  return (
    <Card className="border-green-200 bg-gradient-to-br from-green-50 to-emerald-50 shadow-sm">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base text-green-800">
          <FileSpreadsheet className="w-5 h-5 text-green-600" />
          Excel Import Summary
          <Badge className="bg-green-600 text-white ml-auto text-xs">
            <CheckCircle2 className="w-3 h-3 mr-1" />
            {totalImported} Items Imported
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Streams Section */}
        {importedStreams.length > 0 && (
          <div className="bg-white rounded-lg border border-blue-100 overflow-hidden">
            <button
              onClick={() => setExpandedStreams((v) => !v)}
              className="w-full flex items-center justify-between px-4 py-3 hover:bg-gray-50 transition-colors"
            >
              <div className="flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-blue-600" />
                <span className="text-sm font-semibold text-gray-800">Imported Streams</span>
                <Badge className="bg-blue-100 text-blue-700 border-0 text-xs">
                  {importedStreams.length}
                </Badge>
              </div>
              {expandedStreams ? (
                <ChevronUp className="w-4 h-4 text-gray-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-gray-400" />
              )}
            </button>
            {expandedStreams && (
              <div className="border-t border-blue-100">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-0 divide-y sm:divide-y-0 sm:divide-x divide-blue-50">
                  {importedStreams.map((stream) => (
                    <div
                      key={stream.id}
                      className="flex items-center gap-3 px-4 py-3 hover:bg-blue-50/50 transition-colors"
                    >
                      <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center shrink-0 text-sm font-bold text-blue-700">
                        {stream.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-gray-800 truncate">{stream.name}</p>
                        <div className="flex gap-1 mt-0.5 flex-wrap">
                          {stream.sections.map((sec) => (
                            <span key={sec} className="text-[10px] text-blue-600 font-medium">
                              §{sec}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Teachers Section */}
        {importedTeachers.length > 0 && (
          <div className="bg-white rounded-lg border border-green-100 overflow-hidden">
            <button
              onClick={() => setExpandedTeachers((v) => !v)}
              className="w-full flex items-center justify-between px-4 py-3 hover:bg-gray-50 transition-colors"
            >
              <div className="flex items-center gap-2">
                <UserCircle className="w-4 h-4 text-green-600" />
                <span className="text-sm font-semibold text-gray-800">Imported Teachers</span>
                <Badge className="bg-green-100 text-green-700 border-0 text-xs">
                  {importedTeachers.length}
                </Badge>
              </div>
              {expandedTeachers ? (
                <ChevronUp className="w-4 h-4 text-gray-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-gray-400" />
              )}
            </button>
            {expandedTeachers && (
              <div className="border-t border-green-100">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-0 divide-y sm:divide-y-0 sm:divide-x divide-green-50">
                  {importedTeachers.map((teacher) => (
                    <div
                      key={teacher.id}
                      className="flex items-center gap-3 px-4 py-3 hover:bg-green-50/50 transition-colors"
                    >
                      <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center shrink-0 text-sm font-bold text-green-700">
                        {teacher.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-gray-800 truncate">{teacher.name}</p>
                        <p className="text-xs text-gray-500 truncate">{teacher.email}</p>
                        <p className="text-[10px] text-green-600 font-medium">Max {teacher.maxHoursPerDay} hrs/day</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Subjects Section */}
        {importedSubjects.length > 0 && (
          <div className="bg-white rounded-lg border border-purple-100 overflow-hidden">
            <button
              onClick={() => setExpandedSubjects((v) => !v)}
              className="w-full flex items-center justify-between px-4 py-3 hover:bg-gray-50 transition-colors"
            >
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-purple-600" />
                <span className="text-sm font-semibold text-gray-800">Imported Subjects</span>
                <Badge className="bg-purple-100 text-purple-700 border-0 text-xs">
                  {importedSubjects.length}
                </Badge>
              </div>
              {expandedSubjects ? (
                <ChevronUp className="w-4 h-4 text-gray-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-gray-400" />
              )}
            </button>
            {expandedSubjects && (
              <div className="border-t border-purple-100">
                <div className="divide-y divide-purple-50">
                  {importedSubjects.map((subject, idx) => {
                    const teacher = state.teachers.find((t) => t.id === subject.teacherId);
                    const streams = state.streams.filter((s) => subject.streams.includes(s.id));
                    return (
                      <div
                        key={subject.id}
                        className="flex items-start gap-3 px-4 py-3 hover:bg-purple-50/30 transition-colors"
                      >
                        <div className="w-8 h-8 rounded-full bg-purple-100 flex items-center justify-center shrink-0 mt-0.5 text-xs font-bold text-purple-700">
                          {idx + 1}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-sm font-semibold text-gray-800">{subject.name}</p>
                            <Badge variant="secondary" className="text-[10px] px-1.5">{subject.code}</Badge>
                            <Badge variant="outline" className="text-[10px] px-1.5">Sem {subject.semester}</Badge>
                            {subject.isLab && (
                              <Badge className="bg-purple-100 text-purple-700 text-[10px] border-0 px-1.5">LAB</Badge>
                            )}
                          </div>
                          <p className="text-xs text-gray-500 mt-0.5">
                            {teacher?.name || "Unknown teacher"} · {subject.hoursPerWeek} hrs/week
                          </p>
                          <div className="flex gap-1 mt-1 flex-wrap">
                            {streams.map((s) => (
                              <Badge key={s.id} className="text-[10px] px-1.5 py-0 h-4 bg-blue-100 text-blue-700 border-0">
                                {s.name}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
