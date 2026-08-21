"use client";

import { useEffect, useState } from "react";
import { DashboardHeader } from "@/components/DashboardHeader";
import { useSession } from "next-auth/react";
import { 
  User, CheckCircle, X, AlertTriangle, AlertCircle, Eye, 
  Video, MapPin, ChevronLeft, ChevronRight, Loader2
} from "lucide-react";

interface Patient {
  id: string;
  phone: string;
  gender: string;
  dateOfBirth: string;
  bloodGroup: string;
  genotype: string;
  medicalHistory: string | null;
  user: {
    name: string;
    email: string;
    image: string | null;
  };
}

interface Appointment {
  id: string;
  date: string;
  timeSlot: string;
  type: "IN_PERSON" | "VIRTUAL";
  status: "PENDING" | "CONFIRMED" | "COMPLETED" | "CANCELLED" | "NO_SHOW";
  urgency: "NORMAL" | "URGENT";
  reason: string | null;
  checkInTime: string | null;
  patient: Patient;
}

export default function DoctorDashboard() {
  const { data: session } = useSession();
  
  // Schedule date anchor
  const [anchorDate, setAnchorDate] = useState(new Date());
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loadingSchedule, setLoadingSchedule] = useState(false);
  const [selectedAppt, setSelectedAppt] = useState<Appointment | null>(null);

  // Availability toggle states
  const [isAvailable, setIsAvailable] = useState(true);
  const [dateToBlock, setDateToBlock] = useState(new Date().toISOString().split("T")[0]);
  const [blockingReason, setBlockingReason] = useState("Doctor medical leave");
  const [togglingAvailability, setTogglingAvailability] = useState(false);

  // Status updates loader
  const [updatingApptId, setUpdatingApptId] = useState("");
  const [apiMessage, setApiMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Calculate Monday of the week containing anchorDate
  const getMonday = (d: Date) => {
    const date = new Date(d);
    const day = date.getDay();
    const diff = date.getDate() - day + (day === 0 ? -6 : 1); // Adjust for Sunday
    return new Date(date.setDate(diff));
  };

  const monday = getMonday(anchorDate);

  // Generate 7 weekdays starting from Monday
  const getWeekDays = (startMon: Date) => {
    const days = [];
    for (let i = 0; i < 7; i++) {
      const day = new Date(startMon);
      day.setDate(startMon.getDate() + i);
      days.push(day);
    }
    return days;
  };

  const weekDays = getWeekDays(monday);

  const getYYYYMMDD = (d: Date) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const fetchDoctorState = async () => {
    try {
      const res = await fetch("/api/doctors");
      const json = await res.json();
      if (json.success && session?.user) {
        const self = json.data.find((d: { user: { email: string } }) => d.user.email === session.user.email);
        if (self) {
          setIsAvailable(self.isAvailable);
        }
      }
    } catch (_e) {
      console.error(_e);
    }
  };

  const fetchSchedule = async () => {
    setLoadingSchedule(true);
    try {
      const weekStartStr = getYYYYMMDD(monday);
      const res = await fetch(`/api/appointments?weekStartDate=${weekStartStr}`);
      const json = await res.json();
      if (json.success) {
        setAppointments(json.data);
      }
    } catch (_e) {
      console.error("Failed to fetch schedule range", _e);
    } finally {
      setLoadingSchedule(false);
    }
  };

  useEffect(() => {
    fetchSchedule();
    fetchDoctorState();
  }, [anchorDate]);

  const handleUpdateStatus = async (apptId: string, status: "COMPLETED" | "NO_SHOW") => {
    setUpdatingApptId(apptId);
    setApiMessage(null);

    try {
      const response = await fetch("/api/appointments", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appointmentId: apptId, status }),
      });

      const json = await response.json();
      if (!response.ok || !json.success) {
        setApiMessage({ type: "error", text: json.message || "Failed to update check-in status." });
      } else {
        setApiMessage({ type: "success", text: `Patient successfully marked as ${status.toLowerCase() === "completed" ? "seen" : "no-show"}.` });
        fetchSchedule();
        if (selectedAppt?.id === apptId) {
          setSelectedAppt(prev => prev ? { ...prev, status } : null);
        }
      }
    } catch (err) {
      setApiMessage({ type: "error", text: "Connection error." });
    } finally {
      setUpdatingApptId("");
    }
  };

  const handleToggleAvailability = async () => {
    setTogglingAvailability(true);
    setApiMessage(null);

    try {
      const response = await fetch("/api/doctors", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isAvailable: !isAvailable,
          dateToBlock: !isAvailable ? undefined : dateToBlock,
          reason: blockingReason,
        }),
      });

      const json = await response.json();
      if (!response.ok || !json.success) {
        setApiMessage({ type: "error", text: json.message || "Failed to toggle availability status." });
      } else {
        setIsAvailable(!isAvailable);
        const actionText = !isAvailable 
          ? "You are now on duty." 
          : `Duty status updated. ${json.data?.cancelledCount || 0} upcoming appointments cancelled for ${dateToBlock}. Emails sent to affected patients and doctor.`;
        setApiMessage({ type: "success", text: actionText });
        fetchSchedule();
      }
    } catch (_err) {
      setApiMessage({ type: "error", text: "Failed to communicate with hospital API." });
    } finally {
      setTogglingAvailability(false);
    }
  };

  const handleCancelAppointment = async (apptId: string) => {
    const reason = prompt("Reason for cancelling this patient's appointment:");
    if (reason === null) return;

    setUpdatingApptId(apptId);
    setApiMessage(null);
    try {
      const response = await fetch("/api/appointments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appointmentId: apptId, reason: reason || "Cancelled by doctor" }),
      });

      const json = await response.json();
      if (!response.ok || !json.success) {
        setApiMessage({ type: "error", text: json.message || "Failed to cancel appointment." });
      } else {
        setApiMessage({ type: "success", text: "Appointment cancelled. Confirmation emails sent to patient and doctor." });
        fetchSchedule();
        setSelectedAppt(null);
      }
    } catch (_err) {
      setApiMessage({ type: "error", text: "Failed to connect to server." });
    } finally {
      setUpdatingApptId("");
    }
  };

  const calculateAge = (dobString: string) => {
    const today = new Date();
    const birthDate = new Date(dobString);
    let age = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  };

  const handlePrevWeek = () => {
    const prev = new Date(anchorDate);
    prev.setDate(anchorDate.getDate() - 7);
    setAnchorDate(prev);
  };

  const handleNextWeek = () => {
    const next = new Date(anchorDate);
    next.setDate(anchorDate.getDate() + 7);
    setAnchorDate(next);
  };

  const handleJumpToToday = () => {
    setAnchorDate(new Date());
  };

  // Grid Time Rows (9 AM to 5 PM)
  const timeRows = [
    { label: "9 AM", key: "09:00" },
    { label: "10 AM", key: "10:00" },
    { label: "11 AM", key: "11:00" },
    { label: "12 PM", key: "12:00" },
    { label: "1 PM", key: "13:00" },
    { label: "2 PM", key: "14:00" },
    { label: "3 PM", key: "15:00" },
    { label: "4 PM", key: "16:00" },
    { label: "5 PM", key: "17:00" },
  ];

  // Mini Month Navigator Logic
  const year = anchorDate.getFullYear();
  const month = anchorDate.getMonth();
  const getDaysInMonth = (y: number, m: number) => new Date(y, m + 1, 0).getDate();
  const getFirstDayOfMonth = (y: number, m: number) => new Date(y, m, 1).getDay();

  const generateMiniCalendarCells = () => {
    const daysInCurrentMonth = getDaysInMonth(year, month);
    const firstDayIndex = getFirstDayOfMonth(year, month);
    const cells = [];
    
    // Fill prev month padding
    const prevMonth = month === 0 ? 11 : month - 1;
    const prevYear = month === 0 ? year - 1 : year;
    const daysInPrevMonth = getDaysInMonth(prevYear, prevMonth);
    const padCount = firstDayIndex === 0 ? 6 : firstDayIndex - 1;

    for (let i = padCount - 1; i >= 0; i--) {
      const d = daysInPrevMonth - i;
      const dateStr = `${prevYear}-${String(prevMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      cells.push({ dateString: dateStr, dayNumber: d, isCurrentMonth: false });
    }
    // Fill current month
    for (let d = 1; d <= daysInCurrentMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      cells.push({ dateString: dateStr, dayNumber: d, isCurrentMonth: true });
    }
    // Fill next month padding
    const nextMonth = month === 11 ? 0 : month + 1;
    const nextYear = month === 11 ? year + 1 : year;
    const remaining = 35 - cells.length > 0 ? 35 - cells.length : 42 - cells.length;
    for (let d = 1; d <= remaining; d++) {
      const dateStr = `${nextYear}-${String(nextMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      cells.push({ dateString: dateStr, dayNumber: d, isCurrentMonth: false });
    }
    return cells;
  };

  const miniCalendarCells = generateMiniCalendarCells();
  const miniWeekdays = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
  const monthNames = [
    "January", "February", "March", "April", "May", "June", 
    "July", "August", "September", "October", "November", "December"
  ];

  // Helper color assigner for consultation blocks
  const getBlockStyle = (appt: Appointment) => {
    if (appt.status === "COMPLETED") {
      return "bg-emerald-50 text-emerald-900 border-emerald-200 hover:bg-emerald-100/80";
    }
    if (appt.status === "NO_SHOW") {
      return "bg-rose-50 text-rose-900 border-rose-200 hover:bg-rose-100/80";
    }
    if (appt.urgency === "URGENT") {
      return "bg-amber-50 text-amber-900 border-amber-300 ring-2 ring-amber-400 hover:bg-amber-100";
    }
    if (appt.type === "VIRTUAL") {
      return "bg-sky-50 text-sky-900 border-sky-200 hover:bg-sky-100/80";
    }
    return "bg-indigo-50 text-indigo-900 border-indigo-200 hover:bg-indigo-100/80";
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#f4f6f9] font-sans antialiased text-slate-800">
      <DashboardHeader role="DOCTOR" />
      
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
        
        {/* Banner Alert Message */}
        {apiMessage && (
          <div className={`mb-6 flex items-start gap-4 rounded-xl p-3 border text-body-md font-semibold shadow-xs fade-in ${
            apiMessage.type === "success" 
              ? "bg-teal-50 border-teal-200 text-teal-800" 
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}>
            {apiMessage.type === "success" ? <CheckCircle className="h-4.5 w-4.5 shrink-0 text-teal-600" /> : <AlertCircle className="h-4.5 w-4.5 shrink-0 text-rose-600" />}
            <div className="flex-1 text-xs sm:text-sm">
              {apiMessage.text}
            </div>
            <button onClick={() => setApiMessage(null)} className="text-slate-400 hover:text-slate-600 self-center">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* TOP BAR / TITLE */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Appointment</h1>
            <p className="text-sm font-medium text-slate-500 mt-0.5">
              Doctor Schedule Workspace & Weekly Consultation Timelines
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-lg border border-slate-200 shadow-xs">
              <span className="text-xs font-semibold text-slate-500">Duty Status:</span>
              <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-bold ${
                isAvailable ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"
              }`}>
                {isAvailable ? "ON DUTY" : "OFF DUTY"}
              </span>
              <button
                onClick={handleToggleAvailability}
                disabled={togglingAvailability}
                className="text-xs font-bold text-teal-700 hover:text-teal-900 ml-1"
              >
                Toggle
              </button>
            </div>
          </div>
        </div>

        {/* MAIN CALENDAR CONTAINER CARD */}
        <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
          
          {/* CONTROL BAR */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 border-b border-slate-200 bg-white">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 border border-slate-200 text-slate-700 font-bold text-xs">
                {monthNames[monday.getMonth()].substring(0, 3).toUpperCase()}<br/>
                <span className="text-sm font-extrabold">{monday.getDate()}</span>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold text-slate-900">
                    {monthNames[monday.getMonth()]} {monday.getFullYear()}
                  </h2>
                  <span className="text-xs font-medium text-slate-400 bg-slate-100 px-2 py-0.5 rounded">
                    Week {Math.ceil(monday.getDate() / 7)}
                  </span>
                </div>
                <p className="text-xs font-medium text-slate-500">
                  {getYYYYMMDD(weekDays[0])} &ndash; {getYYYYMMDD(weekDays[6])}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                <button
                  onClick={handlePrevWeek}
                  className="p-1.5 rounded-md hover:bg-white text-slate-600 transition-colors"
                  title="Previous Week"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  onClick={handleJumpToToday}
                  className="px-3 py-1 rounded-md bg-white shadow-xs text-xs font-bold text-slate-800"
                >
                  Today
                </button>
                <button
                  onClick={handleNextWeek}
                  className="p-1.5 rounded-md hover:bg-white text-slate-600 transition-colors"
                  title="Next Week"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <div className="h-6 w-[1px] bg-slate-200 mx-1"></div>

              <span className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700">
                Week view
              </span>
            </div>
          </div>

          {/* GRID & SIDEBAR FLEX LAYOUT */}
          <div className="flex flex-col lg:flex-row">
            
            {/* WEEKLY TIMELINE GRID (7 COLUMNS) */}
            <div className="flex-1 border-r border-slate-200 overflow-x-auto">
              <div className="min-w-[700px]">
                
                {/* DAY HEADERS ROW */}
                <div className="flex border-b border-slate-200 bg-slate-50/50">
                  <div className="w-16 sm:w-20 shrink-0 border-r border-slate-200 p-2 text-center text-xs font-bold text-slate-400">
                    {/* Time Label Header */}
                  </div>
                  <div className="grid grid-cols-7 flex-1">
                    {weekDays.map((day, idx) => {
                      const todayStr = new Date().toISOString().split("T")[0];
                      const isToday = getYYYYMMDD(day) === todayStr;
                      return (
                        <div
                          key={idx}
                          className={`p-2.5 text-center border-r border-slate-200 last:border-r-0 flex items-center justify-center gap-1.5 ${
                            isToday ? "bg-blue-50/50 text-blue-700 font-bold" : "text-slate-600"
                          }`}
                        >
                          <span className="text-xs font-medium text-slate-500">
                            {day.toLocaleDateString("en-US", { weekday: "short" })}
                          </span>
                          <span className={`text-xs font-bold px-1.5 py-0.5 rounded-full ${
                            isToday ? "bg-blue-600 text-white" : "text-slate-800"
                          }`}>
                            {day.getDate()}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* HOURLY GRID ROWS */}
                <div className="relative">
                  {timeRows.map((row, rowIdx) => {
                    const isLunchHour = row.key === "12:00";

                    return (
                      <div key={rowIdx} className="flex border-b border-slate-100 last:border-b-0 min-h-[90px]">
                        {/* Left Time Column */}
                        <div className="w-16 sm:w-20 shrink-0 border-r border-slate-200 p-2 text-center text-xs font-medium text-slate-400 pt-3">
                          {row.label}
                        </div>

                        {/* 7 Days Grid Cells */}
                        <div className="grid grid-cols-7 flex-1">
                          {weekDays.map((day, dayIdx) => {
                            const dateStr = getYYYYMMDD(day);
                            
                            // Filter appointments for this date and matching hour starting key
                            const cellAppts = appointments.filter(a => {
                              const apptDateStr = a.date.includes("T") ? a.date.split("T")[0] : a.date;
                              if (apptDateStr !== dateStr || a.status === "CANCELLED") return false;
                              const slotHour = parseInt(a.timeSlot.split(":")[0], 10);
                              const rowHour = parseInt(row.key.split(":")[0], 10);
                              return slotHour === rowHour;
                            });

                            return (
                              <div
                                key={dayIdx}
                                className="border-r border-slate-100 last:border-r-0 p-1.5 bg-white relative hover:bg-slate-50/60 transition-colors flex flex-col gap-1.5"
                              >
                                {isLunchHour && cellAppts.length === 0 && (
                                  <div className="h-full rounded-lg bg-orange-50/40 border border-orange-100/60 p-2 flex flex-col justify-center items-center text-center">
                                    <span className="text-[11px] font-bold text-orange-700">Lunch Break</span>
                                    <span className="text-[10px] text-orange-500 font-medium">12:00 PM</span>
                                  </div>
                                )}

                                {cellAppts.map(appt => {
                                  const isSelected = selectedAppt?.id === appt.id;
                                  const styleClass = getBlockStyle(appt);

                                  return (
                                    <button
                                      key={appt.id}
                                      onClick={() => setSelectedAppt(appt)}
                                      className={`w-full text-left p-2 rounded-xl border text-xs transition-all shadow-xs flex flex-col justify-between cursor-pointer ${styleClass} ${
                                        isSelected ? "ring-2 ring-blue-600 scale-[1.02] shadow-md z-10" : ""
                                      }`}
                                    >
                                      <div>
                                        <p className="font-bold tracking-tight leading-snug line-clamp-2">
                                          {appt.patient.user.name}
                                        </p>
                                        <p className="text-[10px] opacity-80 font-medium mt-0.5">
                                          {appt.type === "VIRTUAL" ? "Virtual Consultation" : "In-Person Consultation"}
                                        </p>
                                      </div>
                                      
                                      <div className="mt-2 flex items-center justify-between text-[10px] font-bold opacity-90 pt-1 border-t border-black/5">
                                        <span>{appt.timeSlot}</span>
                                        {appt.type === "VIRTUAL" ? <Video className="h-3 w-3" /> : <MapPin className="h-3 w-3" />}
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

              </div>
            </div>

            {/* RIGHT SIDEBAR: DETAILS DRAWER & MINI CALENDAR (3 COLUMNS) */}
            <div className="w-full lg:w-80 shrink-0 bg-slate-50/30 p-4 space-y-5 border-t lg:border-t-0 border-slate-200">
              
              {/* SELECTED PATIENT APPOINTMENT DETAIL */}
              {selectedAppt ? (
                <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm fade-in relative">
                  <button
                    onClick={() => setSelectedAppt(null)}
                    className="absolute top-3.5 right-3.5 text-slate-400 hover:text-slate-600"
                  >
                    <X className="h-4 w-4" />
                  </button>

                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1">
                    <User className="h-3.5 w-3.5" />
                    Appointment Details
                  </h3>

                  <div className="border-b border-slate-100 pb-3 mb-3">
                    <h4 className="text-base font-extrabold text-slate-900">{selectedAppt.patient.user.name}</h4>
                    <p className="text-xs font-semibold text-slate-500">{selectedAppt.patient.user.email}</p>
                  </div>

                  <div className="space-y-3 text-xs">
                    <div className="grid grid-cols-2 gap-2 text-center">
                      <div className="rounded-lg bg-slate-50 p-2 border border-slate-100">
                        <span className="text-[10px] text-slate-400 font-bold uppercase">Blood Group</span>
                        <p className="font-extrabold text-teal-700 mt-0.5">{selectedAppt.patient.bloodGroup}</p>
                      </div>
                      <div className="rounded-lg bg-slate-50 p-2 border border-slate-100">
                        <span className="text-[10px] text-slate-400 font-bold uppercase">Genotype</span>
                        <p className="font-extrabold text-teal-700 mt-0.5">{selectedAppt.patient.genotype}</p>
                      </div>
                    </div>

                    <div className="space-y-1.5 text-slate-600 font-medium">
                      <div className="flex justify-between">
                        <span className="text-slate-400">Date:</span>
                        <span className="font-bold text-slate-800">{selectedAppt.date.split("T")[0]}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Time:</span>
                        <span className="font-bold text-slate-800">{selectedAppt.timeSlot}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Format:</span>
                        <span className="font-bold text-slate-800">{selectedAppt.type}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Phone:</span>
                        <span className="font-bold text-slate-800">{selectedAppt.patient.phone}</span>
                      </div>
                    </div>

                    <div>
                      <span className="text-slate-400 font-bold block mb-1">Medical Description:</span>
                      <p className="text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-100 leading-relaxed max-h-28 overflow-y-auto font-medium">
                        {selectedAppt.reason || selectedAppt.patient.medicalHistory || "No specific medical reason provided."}
                      </p>
                    </div>

                    {selectedAppt.patient.medicalHistory && selectedAppt.reason && (
                      <div>
                        <span className="text-slate-400 font-bold block mb-1">Background Patient Allergies / History:</span>
                        <p className="text-slate-500 bg-slate-50/70 p-2 rounded-lg border border-slate-100 leading-relaxed text-[11px] font-medium">
                          {selectedAppt.patient.medicalHistory}
                        </p>
                      </div>
                    )}

                    {/* Check-In & Cancellation Controls */}
                    {(selectedAppt.status === "CONFIRMED" || selectedAppt.status === "PENDING") && (
                      <div className="space-y-2 pt-2 border-t border-slate-100">
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleUpdateStatus(selectedAppt.id, "NO_SHOW")}
                            disabled={updatingApptId === selectedAppt.id}
                            className="flex-1 rounded-lg border border-slate-200 py-1.5 text-xs font-bold text-slate-600 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition-colors"
                          >
                            No Show
                          </button>
                          <button
                            onClick={() => handleUpdateStatus(selectedAppt.id, "COMPLETED")}
                            disabled={updatingApptId === selectedAppt.id}
                            className="flex-1 rounded-lg bg-teal-700 py-1.5 text-xs font-bold text-white hover:bg-teal-800 transition-colors shadow-xs"
                          >
                            Mark Seen
                          </button>
                        </div>
                        <button
                          onClick={() => handleCancelAppointment(selectedAppt.id)}
                          disabled={updatingApptId === selectedAppt.id}
                          className="w-full rounded-lg border border-rose-200 bg-rose-50/50 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 transition-colors flex items-center justify-center gap-1.5 disabled:opacity-60 disabled:cursor-not-allowed"
                        >
                          {updatingApptId === selectedAppt.id ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              Cancelling & Notifying...
                            </>
                          ) : (
                            "Cancel Appointment & Notify Patient"
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 bg-white p-5 text-center text-slate-400">
                  <Eye className="h-6 w-6 mx-auto text-slate-300 mb-2" />
                  <p className="text-xs font-bold text-slate-700">Select Appointment Block</p>
                  <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                    Click on any appointment card in the weekly grid to inspect patient details and complete check-ins.
                  </p>
                </div>
              )}

              {/* MINI MONTH CALENDAR NAVIGATOR */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex items-center justify-between mb-3 border-b border-slate-100 pb-2">
                  <h3 className="text-xs font-bold text-slate-800">
                    {monthNames[month]} {year}
                  </h3>
                  <div className="flex gap-1">
                    <button
                      onClick={() => setAnchorDate(new Date(year, month - 1, 1))}
                      className="p-1 rounded hover:bg-slate-100 text-slate-500"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => setAnchorDate(new Date(year, month + 1, 1))}
                      className="p-1 rounded hover:bg-slate-100 text-slate-500"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Day Header Row */}
                <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-400 mb-1">
                  {miniWeekdays.map((wd, i) => (
                    <div key={i}>{wd}</div>
                  ))}
                </div>

                {/* Day Cells Grid */}
                <div className="grid grid-cols-7 gap-1">
                  {miniCalendarCells.map((cell, idx) => {
                    const cellDate = new Date(cell.dateString + "T00:00:00");
                    const isCurrentWeek = weekDays.some(wd => getYYYYMMDD(wd) === cell.dateString);
                    const isSelectedDate = getYYYYMMDD(anchorDate) === cell.dateString;

                    return (
                      <button
                        key={idx}
                        onClick={() => setAnchorDate(cellDate)}
                        className={`py-1 text-center text-xs rounded font-medium transition-all ${
                          !cell.isCurrentMonth
                            ? "text-slate-300 font-normal"
                            : isSelectedDate
                              ? "bg-blue-600 text-white font-bold shadow-xs"
                              : isCurrentWeek
                                ? "bg-blue-50 text-blue-700 font-bold"
                                : "text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        {cell.dayNumber}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* REPORT DUTY LEAVE CARD */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5 text-rose-500" />
                  Report Duty Leave
                </h3>
                
                <div className="space-y-2 text-xs">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Date to Block:</label>
                    <input
                      type="date"
                      min={new Date().toISOString().split("T")[0]}
                      value={dateToBlock}
                      onChange={(e) => setDateToBlock(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Reason:</label>
                    <input
                      type="text"
                      value={blockingReason}
                      onChange={(e) => setBlockingReason(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                  <button
                    onClick={handleToggleAvailability}
                    disabled={togglingAvailability}
                    className="w-full rounded-lg bg-rose-600 py-2 text-xs font-bold text-white hover:bg-rose-700 transition-colors shadow-xs flex items-center justify-center gap-1.5 disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {togglingAvailability ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Processing Leave & Emails...
                      </>
                    ) : (
                      "Block Date & Cancel Bookings"
                    )}
                  </button>
                </div>
              </div>

            </div>

          </div>

        </div>
      </main>
    </div>
  );
}
