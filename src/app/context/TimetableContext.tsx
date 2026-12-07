import React, { createContext, useContext, useState, useEffect, useRef } from "react";
import { AppState, Subject, Teacher, Stream, TimeSlot, TimetableEntry } from "../types/timetable";
import { saveUserState } from "../utils/api";

interface TimetableContextType {
  state: AppState;
  addSubject: (subject: Subject) => void;
  updateSubject: (id: string, subject: Partial<Subject>) => void;
  deleteSubject: (id: string) => void;
  clearSubjects: () => void;
  addTeacher: (teacher: Teacher) => void;
  updateTeacher: (id: string, teacher: Partial<Teacher>) => void;
  deleteTeacher: (id: string) => void;
  clearTeachers: () => void;
  addStream: (stream: Stream) => void;
  updateStream: (id: string, stream: Partial<Stream>) => void;
  deleteStream: (id: string) => void;
  clearStreams: () => void;
  setTimeSlots: (slots: TimeSlot[]) => void;
  setWorkingDays: (days: string[]) => void;
  setTimetables: (timetables: { [key: string]: TimetableEntry[] }) => void;
  /** Atomically patch one section's entries using the latest state — no stale-closure risk. */
  patchTimetable: (key: string, updater: (entries: TimetableEntry[]) => TimetableEntry[]) => void;
  clearAll: () => void;
}

const TimetableContext = createContext<TimetableContextType | undefined>(undefined);

const defaultTimeSlots: TimeSlot[] = [
  { id: "1", startTime: "09:00", endTime: "10:00", type: "class", label: "Period 1" },
  { id: "2", startTime: "10:00", endTime: "11:00", type: "class", label: "Period 2" },
  { id: "3", startTime: "11:00", endTime: "11:15", type: "break", label: "Short Break" },
  { id: "4", startTime: "11:15", endTime: "12:15", type: "class", label: "Period 3" },
  { id: "5", startTime: "12:15", endTime: "13:15", type: "class", label: "Period 4" },
  { id: "6", startTime: "13:15", endTime: "14:00", type: "break", label: "Lunch Break" },
  { id: "7", startTime: "14:00", endTime: "15:00", type: "class", label: "Period 5" },
  { id: "8", startTime: "15:00", endTime: "16:00", type: "class", label: "Period 6" },
];

const defaultWorkingDays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

const emptyState: AppState = {
  subjects: [],
  teachers: [],
  streams: [],
  timeSlots: defaultTimeSlots,
  timetables: {},
  workingDays: defaultWorkingDays,
};

/** Returns the localStorage key scoped to the current logged-in user. */
function getUserStateKey(): string {
  try {
    const raw = localStorage.getItem("timetable-current-user");
    if (raw) {
      const user = JSON.parse(raw) as { id?: string };
      if (user?.id) return `timetable-state-${user.id}`;
    }
  } catch {
    // fall through
  }
  return "timetable-app-state"; // fallback (legacy / no user)
}

/** Returns the current user id, or null. */
function getCurrentUserId(): string | null {
  try {
    const raw = localStorage.getItem("timetable-current-user");
    if (raw) {
      const user = JSON.parse(raw) as { id?: string };
      return user?.id ?? null;
    }
  } catch {
    // ignore
  }
  return null;
}

/** Load the app state for the current user from localStorage. */
function loadStateFromStorage(): AppState {
  const key = getUserStateKey();
  const saved = localStorage.getItem(key);
  if (saved) {
    try {
      return JSON.parse(saved) as AppState;
    } catch {
      // corrupted — fall through to empty
    }
  }
  return emptyState;
}

export const TimetableProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AppState>(loadStateFromStorage);

  // Skip the Supabase sync on the very first render (state was just loaded)
  const isFirstRender = useRef(true);

  // ── Persist to user-scoped localStorage + debounced Supabase sync ──────────
  useEffect(() => {
    const key = getUserStateKey();
    localStorage.setItem(key, JSON.stringify(state));

    if (isFirstRender.current) {
      isFirstRender.current = false;
      return; // no cloud sync on mount
    }

    // Debounce: sync to Supabase 1.5 s after last change
    const timerId = setTimeout(() => {
      const userId = getCurrentUserId();
      if (userId) {
        saveUserState(userId, state);
      }
    }, 1500);

    return () => clearTimeout(timerId);
  }, [state]);

  // ── Actions ────────────────────────────────────────────────────────────────

  const addSubject = (subject: Subject) =>
    setState((prev) => ({ ...prev, subjects: [...prev.subjects, subject] }));

  const updateSubject = (id: string, updates: Partial<Subject>) =>
    setState((prev) => ({
      ...prev,
      subjects: prev.subjects.map((s) => (s.id === id ? { ...s, ...updates } : s)),
    }));

  const deleteSubject = (id: string) =>
    setState((prev) => ({ ...prev, subjects: prev.subjects.filter((s) => s.id !== id) }));

  const clearSubjects = () => setState((prev) => ({ ...prev, subjects: [] }));

  const addTeacher = (teacher: Teacher) =>
    setState((prev) => ({ ...prev, teachers: [...prev.teachers, teacher] }));

  const updateTeacher = (id: string, updates: Partial<Teacher>) =>
    setState((prev) => ({
      ...prev,
      teachers: prev.teachers.map((t) => (t.id === id ? { ...t, ...updates } : t)),
    }));

  const deleteTeacher = (id: string) =>
    setState((prev) => ({ ...prev, teachers: prev.teachers.filter((t) => t.id !== id) }));

  const clearTeachers = () => setState((prev) => ({ ...prev, teachers: [] }));

  const addStream = (stream: Stream) =>
    setState((prev) => ({ ...prev, streams: [...prev.streams, stream] }));

  const updateStream = (id: string, updates: Partial<Stream>) =>
    setState((prev) => ({
      ...prev,
      streams: prev.streams.map((s) => (s.id === id ? { ...s, ...updates } : s)),
    }));

  const deleteStream = (id: string) =>
    setState((prev) => ({ ...prev, streams: prev.streams.filter((s) => s.id !== id) }));

  const clearStreams = () => setState((prev) => ({ ...prev, streams: [] }));

  const setTimeSlots = (slots: TimeSlot[]) =>
    setState((prev) => ({ ...prev, timeSlots: slots }));

  const setWorkingDays = (days: string[]) =>
    setState((prev) => ({ ...prev, workingDays: days }));

  const setTimetables = (timetables: { [key: string]: TimetableEntry[] }) =>
    setState((prev) => ({ ...prev, timetables }));

  const patchTimetable = (key: string, updater: (entries: TimetableEntry[]) => TimetableEntry[]) =>
    setState((prev) => ({
      ...prev,
      timetables: { ...prev.timetables, [key]: updater(prev.timetables[key] ?? []) },
    }));

  const clearAll = () => setState(emptyState);

  return (
    <TimetableContext.Provider
      value={{
        state,
        addSubject,
        updateSubject,
        deleteSubject,
        clearSubjects,
        addTeacher,
        updateTeacher,
        deleteTeacher,
        clearTeachers,
        addStream,
        updateStream,
        deleteStream,
        clearStreams,
        setTimeSlots,
        setWorkingDays,
        setTimetables,
        patchTimetable,
        clearAll,
      }}
    >
      {children}
    </TimetableContext.Provider>
  );
};

export const useTimetable = () => {
  const context = useContext(TimetableContext);
  if (!context) {
    throw new Error("useTimetable must be used within TimetableProvider");
  }
  return context;
};
