/**
 * AI Timetable Generator
 *
 * Core algorithm for generating conflict-free timetables using a constraint
 * satisfaction approach with the following rules:
 *
 * 1. No teacher conflicts: A teacher cannot be in multiple classes at the same time
 * 2. No section conflicts: A section cannot have multiple subjects simultaneously
 * 3. Teacher workload limits: Respects each teacher's maximum hours per day
 * 4. Subject requirements: Allocates the required hours per week for each subject
 * 5. Cross-section awareness: Accounts for existing entries from other sections/semesters
 * 6. Teacher slot preferences: Preferred slots / days are tried first (soft constraint)
 */

import { Subject, Teacher, Stream, TimeSlot, TimetableEntry } from "../types/timetable";

/** Returns the teacher ID to use for a subject in a specific stream+section, respecting overrides. */
function resolveTeacherId(subject: Subject, streamId: string, section: string): string {
  const override = subject.sectionTeacherOverrides?.find(
    (o) => o.streamId === streamId && o.section === section
  );
  return override?.teacherId ?? subject.teacherId;
}

interface GenerationParams {
  semester: number;
  streamId: string;
  section: string;
  subjects: Subject[];
  teachers: Teacher[];
  streams: Stream[];
  timeSlots: TimeSlot[];
  workingDays: string[];
  existingEntries?: TimetableEntry[]; // Entries from already-generated sections/semesters
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Returns class slots ordered so that a teacher's preferred slots come first,
 * followed by the rest in a shuffled order.
 */
function orderedSlotsForTeacher(teacher: Teacher, classSlots: TimeSlot[]): TimeSlot[] {
  const preferredIds = new Set(teacher.preferredSlotIds ?? []);
  if (preferredIds.size === 0) {
    return [...classSlots].sort(() => Math.random() - 0.5);
  }
  // Keep relative order of preferred slots as the user set them, then shuffle the rest
  const preferred = classSlots.filter((s) => preferredIds.has(s.id));
  const others = classSlots.filter((s) => !preferredIds.has(s.id)).sort(() => Math.random() - 0.5);
  return [...preferred, ...others];
}

/**
 * Returns working days ordered so that a teacher's preferred days come first,
 * followed by the rest shuffled.
 */
function orderedDaysForTeacher(teacher: Teacher, workingDays: string[]): string[] {
  const preferredDays = new Set(teacher.preferredDays ?? []);
  if (preferredDays.size === 0) {
    return [...workingDays].sort(() => Math.random() - 0.5);
  }
  const preferred = workingDays.filter((d) => preferredDays.has(d));
  const others = workingDays.filter((d) => !preferredDays.has(d)).sort(() => Math.random() - 0.5);
  return [...preferred, ...others];
}

// ─────────────────────────────────────────────────────────────────────────────
// Main generator
// ─────────────────────────────────────────────────────────────────────────────

export function generateTimetable(params: GenerationParams): TimetableEntry[] {
  const {
    semester,
    streamId,
    section,
    subjects,
    teachers,
    timeSlots,
    workingDays,
    existingEntries = [],
  } = params;

  // Filter subjects for this semester and stream
  const relevantSubjects = subjects.filter(
    (sub) => sub.semester === semester && sub.streams.includes(streamId)
  );

  if (relevantSubjects.length === 0) {
    return [];
  }

  // Get only class slots (not breaks)
  const classSlots = timeSlots.filter((slot) => slot.type === "class");

  // Separate lab and regular subjects
  const labSubjects = relevantSubjects.filter((sub) => sub.isLab);
  const regularSubjects = relevantSubjects.filter((sub) => !sub.isLab);

  // Build schedule grid
  const schedule: TimetableEntry[] = [];
  // Tracks slots used by THIS section
  const usedSlots = new Set<string>(); // "day-timeSlotId"
  // Tracks slots used by each teacher GLOBALLY (including other sections/semesters)
  const teacherSchedule = new Map<string, Set<string>>(); // teacherId -> Set of "day-timeSlotId"

  // Initialize teacher schedules
  teachers.forEach((teacher) => {
    teacherSchedule.set(teacher.id, new Set());
  });

  // Pre-fill teacher schedules with existing entries to avoid cross-section/semester conflicts
  existingEntries.forEach((entry) => {
    if (!teacherSchedule.has(entry.teacherId)) {
      teacherSchedule.set(entry.teacherId, new Set());
    }
    teacherSchedule.get(entry.teacherId)!.add(`${entry.day}-${entry.timeSlotId}`);
  });

  // Calculate how many slots each subject needs
  const subjectAllocations = new Map<string, number>();
  relevantSubjects.forEach((subject) => {
    subjectAllocations.set(subject.id, subject.hoursPerWeek);
  });

  // Helper: check if consecutive slots are available for a lab subject
  // Respects teacher preferred slots (tries pairs that start with a preferred slot first)
  const findConsecutiveSlots = (day: string, subject: Subject): number[] | null => {
    const effectiveTeacherId = resolveTeacherId(subject, streamId, section);
    const teacher = teachers.find((t) => t.id === effectiveTeacherId);
    const preferredIds = new Set(teacher?.preferredSlotIds ?? []);

    // Build list of index pairs to try; preferred-start pairs go first
    const pairs: [number, number][] = [];
    const preferredPairs: [number, number][] = [];

    for (let i = 0; i < classSlots.length - 1; i++) {
      if (preferredIds.has(classSlots[i].id)) {
        preferredPairs.push([i, i + 1]);
      } else {
        pairs.push([i, i + 1]);
      }
    }

    for (const [idx1, idx2] of [...preferredPairs, ...pairs]) {
      const slot1 = classSlots[idx1];
      const slot2 = classSlots[idx2];

      const slotKey1 = `${day}-${slot1.id}`;
      const slotKey2 = `${day}-${slot2.id}`;

      if (usedSlots.has(slotKey1) || usedSlots.has(slotKey2)) continue;

      const teacherSlots = teacherSchedule.get(effectiveTeacherId);
      if (!teacherSlots) continue;
      if (teacherSlots.has(slotKey1) || teacherSlots.has(slotKey2)) continue;

      if (!teacher) continue;
      const teacherDayCount = Array.from(teacherSlots).filter((s) =>
        s.startsWith(day + "-")
      ).length;
      if (teacherDayCount + 2 > teacher.maxHoursPerDay) continue;

      return [idx1, idx2];
    }
    return null;
  };

  // --- Phase 1: Allocate lab subjects (they need consecutive slots) ---
  const maxAttempts = 1000;
  let attempts = 0;

  while (attempts < maxAttempts) {
    attempts++;
    let allLabsAllocated = true;

    for (const subject of labSubjects) {
      const needed = subjectAllocations.get(subject.id) || 0;
      if (needed <= 0) continue;

      allLabsAllocated = false;

      const effectiveTeacherId = resolveTeacherId(subject, streamId, section);
      const teacher = teachers.find((t) => t.id === effectiveTeacherId);
      const orderedDays = teacher ? orderedDaysForTeacher(teacher, workingDays) : [...workingDays].sort(() => Math.random() - 0.5);
      let allocated = false;

      for (const day of orderedDays) {
        const consecutiveIndices = findConsecutiveSlots(day, subject);
        if (!consecutiveIndices) continue;

        const [idx1, idx2] = consecutiveIndices;
        const slot1 = classSlots[idx1];
        const slot2 = classSlots[idx2];

        const teacherSlots = teacherSchedule.get(effectiveTeacherId)!;

        const entry1: TimetableEntry = {
          id: `${semester}-${streamId}-${section}-${day}-${slot1.id}`,
          day,
          timeSlotId: slot1.id,
          subjectId: subject.id,
          teacherId: effectiveTeacherId,
          streamId,
          section,
          semester,
        };

        const entry2: TimetableEntry = {
          id: `${semester}-${streamId}-${section}-${day}-${slot2.id}`,
          day,
          timeSlotId: slot2.id,
          subjectId: subject.id,
          teacherId: effectiveTeacherId,
          streamId,
          section,
          semester,
        };

        schedule.push(entry1, entry2);
        usedSlots.add(`${day}-${slot1.id}`);
        usedSlots.add(`${day}-${slot2.id}`);
        teacherSlots.add(`${day}-${slot1.id}`);
        teacherSlots.add(`${day}-${slot2.id}`);
        subjectAllocations.set(subject.id, Math.max(0, needed - 2));
        allocated = true;
        break;
      }

      if (!allocated) {
        // No slot found this iteration; keep trying
      }
    }

    if (allLabsAllocated) break;

    const remainingLabs = labSubjects.reduce(
      (sum, sub) => sum + (subjectAllocations.get(sub.id) || 0),
      0
    );
    if (remainingLabs === 0) break;
  }

  // --- Phase 2: Allocate regular subjects (respecting teacher preferences) ---
  attempts = 0;

  while (attempts < maxAttempts) {
    attempts++;
    let allAllocated = true;

    for (const subject of regularSubjects) {
      const needed = subjectAllocations.get(subject.id) || 0;
      if (needed <= 0) continue;

      allAllocated = false;
      let allocated = false;

      const effectiveTeacherId = resolveTeacherId(subject, streamId, section);
      const teacher = teachers.find((t) => t.id === effectiveTeacherId);

      // Preferred days first, then the rest (shuffled)
      const orderedDays = teacher
        ? orderedDaysForTeacher(teacher, workingDays)
        : [...workingDays].sort(() => Math.random() - 0.5);

      // Preferred slots first, then the rest (shuffled)
      const orderedSlots = teacher
        ? orderedSlotsForTeacher(teacher, classSlots)
        : [...classSlots].sort(() => Math.random() - 0.5);

      outer: for (const day of orderedDays) {
        for (const slot of orderedSlots) {
          const slotKey = `${day}-${slot.id}`;

          // Section conflict check
          if (usedSlots.has(slotKey)) continue;

          // Teacher availability check (global)
          const teacherSlots = teacherSchedule.get(effectiveTeacherId);
          if (!teacherSlots) continue;
          if (teacherSlots.has(slotKey)) continue;

          // Teacher daily workload check (global)
          if (!teacher) continue;
          const teacherDayCount = Array.from(teacherSlots).filter((s) =>
            s.startsWith(day + "-")
          ).length;
          if (teacherDayCount >= teacher.maxHoursPerDay) continue;

          // Allocate
          const entry: TimetableEntry = {
            id: `${semester}-${streamId}-${section}-${day}-${slot.id}`,
            day,
            timeSlotId: slot.id,
            subjectId: subject.id,
            teacherId: effectiveTeacherId,
            streamId,
            section,
            semester,
          };

          schedule.push(entry);
          usedSlots.add(slotKey);
          teacherSlots.add(slotKey);
          subjectAllocations.set(subject.id, needed - 1);
          allocated = true;
          break outer;
        }
      }

      if (!allocated) {
        // No slot found this iteration; keep trying
      }
    }

    if (allAllocated) break;

    const remainingAllocations = Array.from(subjectAllocations.values()).reduce(
      (sum, val) => sum + val,
      0
    );
    if (remainingAllocations === 0) break;
  }

  return schedule;
}

export function validateTimetable(entries: TimetableEntry[]): {
  valid: boolean;
  conflicts: string[];
} {
  const conflicts: string[] = [];

  // Check for teacher conflicts (same teacher, same time slot, same day)
  const teacherSlots = new Map<string, string>(); // "teacherId-day-slotId" -> entryId

  entries.forEach((entry) => {
    const key = `${entry.teacherId}-${entry.day}-${entry.timeSlotId}`;
    if (teacherSlots.has(key)) {
      conflicts.push(
        `Teacher conflict: Teacher ${entry.teacherId} has multiple classes on ${entry.day} at slot ${entry.timeSlotId}`
      );
    } else {
      teacherSlots.set(key, entry.id);
    }
  });

  // Check for section conflicts (same section, same time slot, same day)
  const sectionSlots = new Map<string, string>(); // "stream-section-sem-day-slotId" -> entryId

  entries.forEach((entry) => {
    const key = `${entry.streamId}-${entry.section}-${entry.semester}-${entry.day}-${entry.timeSlotId}`;
    if (sectionSlots.has(key)) {
      conflicts.push(
        `Section conflict: Section ${entry.section} of ${entry.streamId} (Sem ${entry.semester}) has multiple classes on ${entry.day} at slot ${entry.timeSlotId}`
      );
    } else {
      sectionSlots.set(key, entry.id);
    }
  });

  return {
    valid: conflicts.length === 0,
    conflicts,
  };
}
