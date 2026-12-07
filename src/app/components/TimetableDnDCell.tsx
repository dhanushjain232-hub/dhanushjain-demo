import { useRef } from "react";
import { useDrag, useDrop } from "react-dnd";
import { Badge } from "./ui/badge";
import { TimetableEntry, Subject, Teacher } from "../types/timetable";

export const DND_TYPE = "TIMETABLE_ENTRY";

export interface DragItem {
  sourceDay: string;
  sourceSlotId: string;
  entry: TimetableEntry;
}

/** Returns true if a teacher is already teaching at day+slot in any timetable except the current section. */
export function isTeacherConflict(
  teacherId: string,
  day: string,
  slotId: string,
  allTimetables: Record<string, TimetableEntry[]>,
  currentKey: string
): boolean {
  return Object.entries(allTimetables).some(([key, entries]) => {
    if (key === currentKey) return false;
    return entries.some(
      (e) => e.teacherId === teacherId && e.day === day && e.timeSlotId === slotId
    );
  });
}

interface DnDCellProps {
  day: string;
  slotId: string;
  entry: TimetableEntry | null;
  existingEntry: TimetableEntry | null; // what's already in this target cell
  subject: Subject | undefined;
  teacher: Teacher | undefined;
  activeColors: { bg: string; border: string; text: string };
  allTimetables: Record<string, TimetableEntry[]>;
  currentKey: string;
  onMove: (drag: DragItem, targetDay: string, targetSlotId: string) => void;
}

export function DnDCell({
  day,
  slotId,
  entry,
  existingEntry,
  subject,
  teacher,
  activeColors,
  allTimetables,
  currentKey,
  onMove,
}: DnDCellProps) {
  const ref = useRef<HTMLDivElement>(null);

  // ── Drag ──────────────────────────────────────────────────────────────────
  const [{ isDragging }, drag] = useDrag<DragItem, void, { isDragging: boolean }>({
    type: DND_TYPE,
    item: { sourceDay: day, sourceSlotId: slotId, entry: entry! },
    canDrag: () => !!entry,
    collect: (monitor) => ({ isDragging: monitor.isDragging() }),
  });

  // ── Drop ──────────────────────────────────────────────────────────────────
  const [{ isOver, canDrop }, drop] = useDrop<DragItem, void, { isOver: boolean; canDrop: boolean }>({
    accept: DND_TYPE,
    canDrop: (item) => {
      // Ignore drop onto itself
      if (item.sourceDay === day && item.sourceSlotId === slotId) return false;

      // Check drag entry's teacher is free at target slot in other sections
      if (isTeacherConflict(item.entry.teacherId, day, slotId, allTimetables, currentKey)) return false;

      // If target already has an entry, also check that entry's teacher is free at drag source slot
      if (existingEntry) {
        if (isTeacherConflict(existingEntry.teacherId, item.sourceDay, item.sourceSlotId, allTimetables, currentKey))
          return false;
      }

      return true;
    },
    drop: (item) => onMove(item, day, slotId),
    collect: (monitor) => ({
      isOver: monitor.isOver(),
      canDrop: monitor.canDrop(),
    }),
  });

  // Combine drag + drop on same element
  drag(drop(ref));

  // ── Visual state ──────────────────────────────────────────────────────────
  let borderCls = "";
  let bgOverlay = "";
  if (isOver) {
    borderCls = canDrop ? "ring-2 ring-green-400 ring-inset" : "ring-2 ring-red-400 ring-inset";
    bgOverlay = canDrop ? "bg-green-50" : "bg-red-50";
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  if (!entry) {
    // Free slot — drop target only
    return (
      <div
        ref={ref}
        className={`min-h-[64px] flex items-center justify-center rounded-lg transition-all ${borderCls} ${bgOverlay}`}
      >
        {isOver && canDrop ? (
          <p className="text-xs text-green-600 font-semibold">Move here</p>
        ) : isOver && !canDrop ? (
          <p className="text-xs text-red-500 font-semibold">Conflict!</p>
        ) : (
          <p className="text-gray-300 text-[10px] italic">Free</p>
        )}
      </div>
    );
  }

  return (
    <div
      ref={ref}
      className={`rounded-lg px-2 py-2 min-h-[64px] flex flex-col justify-between h-full transition-all select-none
        ${subject?.isLab
          ? "bg-purple-50 border border-purple-200"
          : `${activeColors.bg} border ${activeColors.border}`
        }
        ${isDragging ? "opacity-40 scale-95" : "cursor-grab active:cursor-grabbing hover:shadow-md hover:-translate-y-0.5"}
        ${borderCls}
        ${isOver && !canDrop ? "bg-red-50" : ""}
        ${isOver && canDrop ? "bg-green-50" : ""}
      `}
    >
      <div>
        <p className="font-bold text-[10px] text-gray-700 uppercase tracking-wide leading-none">
          {subject?.code}
        </p>
        <p className="text-[11px] text-gray-800 font-semibold mt-0.5 leading-tight">
          {subject?.name}
        </p>
      </div>
      <div className="mt-1.5 flex items-center gap-1 flex-wrap justify-center">
        <Badge
          variant="secondary"
          className="text-[9px] px-1 h-auto py-0.5 font-normal bg-white/80 whitespace-normal text-center leading-tight"
        >
          {teacher?.name}
        </Badge>
        {subject?.isLab && (
          <Badge className="text-[8px] px-1 h-4 bg-purple-600 font-bold">LAB</Badge>
        )}
      </div>
      {isOver && !canDrop && (
        <div className="absolute inset-0 rounded-lg bg-red-100/70 flex items-center justify-center">
          <p className="text-[10px] text-red-600 font-bold">Conflict!</p>
        </div>
      )}
    </div>
  );
}
