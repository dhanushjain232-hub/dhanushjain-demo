import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Badge } from "../components/ui/badge";
import { Trash2, Plus, Clock, Calendar as CalendarIcon } from "lucide-react";
import { useTimetable } from "../context/TimetableContext";
import { TimeSlot } from "../types/timetable";
import { toast } from "sonner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Checkbox } from "../components/ui/checkbox";

const allDays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export function TimeSettings() {
  const { state, setTimeSlots, setWorkingDays } = useTimetable();
  
  const [slots, setSlots] = useState<TimeSlot[]>(state.timeSlots);
  const [workingDays, setLocalWorkingDays] = useState<string[]>(state.workingDays);
  
  const [newSlot, setNewSlot] = useState({
    startTime: "",
    endTime: "",
    type: "class" as "class" | "break",
    label: "",
  });

  useEffect(() => {
    setSlots(state.timeSlots);
    setLocalWorkingDays(state.workingDays);
  }, [state.timeSlots, state.workingDays]);

  const handleAddSlot = () => {
    if (!newSlot.startTime || !newSlot.endTime || !newSlot.label) {
      toast.error("Please fill all fields");
      return;
    }

    const slot: TimeSlot = {
      id: `slot-${Date.now()}`,
      startTime: newSlot.startTime,
      endTime: newSlot.endTime,
      type: newSlot.type,
      label: newSlot.label,
    };

    const updatedSlots = [...slots, slot].sort((a, b) => {
      return a.startTime.localeCompare(b.startTime);
    });

    setSlots(updatedSlots);
    setNewSlot({ startTime: "", endTime: "", type: "class", label: "" });
    toast.success("Time slot added");
  };

  const handleDeleteSlot = (id: string) => {
    setSlots(slots.filter((s) => s.id !== id));
    toast.success("Time slot deleted");
  };

  const handleSave = () => {
    if (slots.length === 0) {
      toast.error("Please add at least one time slot");
      return;
    }

    if (workingDays.length === 0) {
      toast.error("Please select at least one working day");
      return;
    }

    setTimeSlots(slots);
    setWorkingDays(workingDays);
    toast.success("Time settings saved successfully");
  };

  const toggleDay = (day: string) => {
    if (workingDays.includes(day)) {
      setLocalWorkingDays(workingDays.filter((d) => d !== day));
    } else {
      setLocalWorkingDays([...workingDays, day]);
    }
  };

  const classSlots = slots.filter((s) => s.type === "class");
  const breakSlots = slots.filter((s) => s.type === "break");

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold text-gray-900">Time Settings</h2>
        <p className="text-gray-600 mt-2">
          Configure class timings, break periods, and working days
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Add Time Slot */}
        <Card>
          <CardHeader>
            <CardTitle>Add Time Slot</CardTitle>
            <CardDescription>Define class periods and break times</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="slot-label">Label</Label>
              <Input
                id="slot-label"
                placeholder="Period 1"
                value={newSlot.label}
                onChange={(e) => setNewSlot({ ...newSlot, label: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="start-time">Start Time</Label>
                <Input
                  id="start-time"
                  type="time"
                  value={newSlot.startTime}
                  onChange={(e) => setNewSlot({ ...newSlot, startTime: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="end-time">End Time</Label>
                <Input
                  id="end-time"
                  type="time"
                  value={newSlot.endTime}
                  onChange={(e) => setNewSlot({ ...newSlot, endTime: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="slot-type">Type</Label>
              <Select
                value={newSlot.type}
                onValueChange={(value: "class" | "break") => setNewSlot({ ...newSlot, type: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="class">Class Period</SelectItem>
                  <SelectItem value="break">Break Time</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Button onClick={handleAddSlot} className="w-full">
              <Plus className="w-4 h-4 mr-2" />
              Add Slot
            </Button>
          </CardContent>
        </Card>

        {/* Working Days */}
        <Card>
          <CardHeader>
            <CardTitle>Working Days</CardTitle>
            <CardDescription>Select the days when classes are held</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {allDays.map((day) => (
                <div key={day} className="flex items-center space-x-2">
                  <Checkbox
                    id={day}
                    checked={workingDays.includes(day)}
                    onCheckedChange={() => toggleDay(day)}
                  />
                  <Label htmlFor={day} className="cursor-pointer flex-1">
                    {day}
                  </Label>
                  <CalendarIcon className="w-4 h-4 text-gray-400" />
                </div>
              ))}
            </div>
            <div className="mt-4 pt-4 border-t">
              <p className="text-sm text-gray-600">
                {workingDays.length} working {workingDays.length === 1 ? "day" : "days"} selected
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Time Slots Display */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Class Periods */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="w-5 h-5" />
              Class Periods ({classSlots.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {classSlots.length === 0 ? (
                <p className="text-gray-500 text-center py-8">No class periods added yet</p>
              ) : (
                classSlots.map((slot) => (
                  <div
                    key={slot.id}
                    className="flex items-center justify-between p-3 bg-blue-50 rounded-lg border border-blue-200"
                  >
                    <div>
                      <p className="font-medium text-gray-900">{slot.label}</p>
                      <p className="text-sm text-gray-600">
                        {slot.startTime} - {slot.endTime}
                      </p>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => handleDeleteSlot(slot.id)}>
                      <Trash2 className="w-4 h-4 text-red-600" />
                    </Button>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        {/* Break Periods */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="w-5 h-5" />
              Break Periods ({breakSlots.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {breakSlots.length === 0 ? (
                <p className="text-gray-500 text-center py-8">No break periods added yet</p>
              ) : (
                breakSlots.map((slot) => (
                  <div
                    key={slot.id}
                    className="flex items-center justify-between p-3 bg-orange-50 rounded-lg border border-orange-200"
                  >
                    <div>
                      <p className="font-medium text-gray-900">{slot.label}</p>
                      <p className="text-sm text-gray-600">
                        {slot.startTime} - {slot.endTime}
                      </p>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => handleDeleteSlot(slot.id)}>
                      <Trash2 className="w-4 h-4 text-red-600" />
                    </Button>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Save Button */}
      <div className="flex justify-end">
        <Button onClick={handleSave} size="lg">
          Save Time Settings
        </Button>
      </div>
    </div>
  );
}
