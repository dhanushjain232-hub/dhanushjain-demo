export interface SectionTeacherOverride {
  streamId: string;
  section: string;
  teacherId: string;
}

export interface Subject {
  id: string;
  name: string;
  code: string;
  teacherId: string; // default teacher for all sections
  additionalTeacherIds?: string[]; // other teachers eligible to teach this subject
  semester: number; // 1-8
  hoursPerWeek: number;
  streams: string[]; // Array of stream IDs
  isLab: boolean; // Lab subjects require consecutive slots
  sectionTeacherOverrides?: SectionTeacherOverride[]; // per-section teacher overrides
}

export interface Teacher {
  id: string;
  name: string;
  email: string;
  maxHoursPerDay: number;
  preferredSlotIds?: string[];  // time slot IDs the teacher prefers (soft constraint)
  preferredDays?: string[];      // days the teacher prefers to teach
}

export interface Stream {
  id: string;
  name: string; // e.g., "Computer Science", "Electronics"
  sections: string[]; // e.g., ["A", "B", "C"]
}

export interface TimeSlot {
  id: string;
  startTime: string;
  endTime: string;
  type: "class" | "break";
  label?: string;
}

export interface TimetableEntry {
  id: string;
  day: string;
  timeSlotId: string;
  subjectId: string;
  teacherId: string;
  streamId: string;
  section: string;
  semester: number;
}

export interface AppState {
  subjects: Subject[];
  teachers: Teacher[];
  streams: Stream[];
  timeSlots: TimeSlot[];
  timetables: {
    [key: string]: TimetableEntry[]; // key format: "semester-stream-section"
  };
  workingDays: string[];
}