"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { DashboardHeader } from "@/components/DashboardHeader";
import { useSession } from "next-auth/react";
import { 
  Calendar as CalendarIcon, Search, Stethoscope, Video, User, AlertTriangle, 
  MapPin, Clock, X, CheckCircle, AlertCircle, Compass, ChevronRight, 
  Sparkles, ChevronLeft, Zap
} from "lucide-react";

interface Doctor {
  id: string;
  specialty: string;
  isAvailable: boolean;
  department: {
    id: string;
    name: string;
  };
  user: {
    name: string;
    email: string;
    image: string | null;
  };
}

interface Department {
  id: string;
  name: string;
  description: string | null;
}

interface Appointment {
  id: string;
  date: string;
  timeSlot: string;
  type: "IN_PERSON" | "VIRTUAL";
  status: "PENDING" | "CONFIRMED" | "COMPLETED" | "CANCELLED" | "NO_SHOW";
  urgency: "NORMAL" | "URGENT";
  doctor: {
    specialty: string;
    department: { name: string };
    user: { name: string };
  };
}

export default function PatientDashboard() {
  const { data: session } = useSession();
  
  // Booking Mode State
  const [bookingMode, setBookingMode] = useState<"SELECTIVE" | "AUTO_MATCH">("SELECTIVE");

  // States for Doctors list & Departments
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [search, setSearch] = useState("");
  const [selectedDeptFilter, setSelectedDeptFilter] = useState("");
  const [loadingDocs, setLoadingDocs] = useState(false);

  // States for Selected Booking
  const [selectedDoctor, setSelectedDoctor] = useState<Doctor | null>(null);
  const [autoMatchDeptId, setAutoMatchDeptId] = useState<string>("");
  const [selectedDate, setSelectedDate] = useState("");
  const [availableSlots, setAvailableSlots] = useState<{ timeSlot: string; available: boolean; reason?: string; freeDoctorCount?: number }[]>([]);
  const [selectedSlot, setSelectedSlot] = useState("");
  const [bookingType, setBookingType] = useState<"IN_PERSON" | "VIRTUAL">("IN_PERSON");
  const [isUrgent, setIsUrgent] = useState(false);
  const [bookingReason, setBookingReason] = useState("");
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [bookingInProgress, setBookingInProgress] = useState(false);

  // States for Appointments History
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loadingAppts, setLoadingAppts] = useState(false);

  // Notifications/Errors
  const [apiMessage, setApiMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Month navigation state
  const [currentDate, setCurrentDate] = useState(new Date());
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth(); // 0-indexed

  const fetchDepartments = async () => {
    try {
      const res = await fetch("/api/doctors?departments=true");
      const json = await res.json();
      if (json.success) {
        setDepartments(json.data);
        if (json.data.length > 0 && !autoMatchDeptId) {
          setAutoMatchDeptId(json.data[0].id);
        }
      }
    } catch (_e) {
      console.error(_e);
    }
  };

  const fetchDoctors = async () => {
    setLoadingDocs(true);
    try {
      const params = new URLSearchParams();
      if (search) params.append("search", search);
      if (selectedDeptFilter) params.append("departmentId", selectedDeptFilter);
      const res = await fetch(`/api/doctors?${params.toString()}`);
      const json = await res.json();
      if (json.success) setDoctors(json.data);
    } catch (_e) {
      console.error(_e);
    } finally {
      setLoadingDocs(false);
    }
  };

  const fetchAppointments = async () => {
    setLoadingAppts(true);
    try {
      const res = await fetch("/api/appointments");
      const json = await res.json();
      if (json.success) setAppointments(json.data);
    } catch (_e) {
      console.error(_e);
    } finally {
      setLoadingAppts(false);
    }
  };

  const fetchDoctorSlots = async (doctorId: string, date: string) => {
    setLoadingSlots(true);
    setSelectedSlot("");
    try {
      const res = await fetch(`/api/appointments?doctorId=${doctorId}&date=${date}`);
      const json = await res.json();
      if (json.success) setAvailableSlots(json.data.slots);
    } catch (_e) {
      console.error(_e);
    } finally {
      setLoadingSlots(false);
    }
  };

  const fetchDepartmentSlots = async (deptId: string, date: string) => {
    setLoadingSlots(true);
    setSelectedSlot("");
    try {
      const res = await fetch(`/api/appointments?departmentId=${deptId}&date=${date}`);
      const json = await res.json();
      if (json.success) setAvailableSlots(json.data.slots);
    } catch (_e) {
      console.error(_e);
    } finally {
      setLoadingSlots(false);
    }
  };

  // Fetch doctors & departments
  useEffect(() => {
    fetchDepartments();
    fetchDoctors();
    fetchAppointments();
  }, []);

  useEffect(() => {
    fetchDoctors();
  }, [search, selectedDeptFilter]);

  // Auto-select first department when departments load for Auto-Match mode
  useEffect(() => {
    if (departments.length > 0 && !autoMatchDeptId) {
      setAutoMatchDeptId(departments[0].id);
    }
  }, [departments, autoMatchDeptId]);

  // Fetch slots when selected doctor, department, or date changes
  useEffect(() => {
    if (selectedDate) {
      if (bookingMode === "SELECTIVE" && selectedDoctor) {
        fetchDoctorSlots(selectedDoctor.id, selectedDate);
      } else if (bookingMode === "AUTO_MATCH" && autoMatchDeptId) {
        fetchDepartmentSlots(autoMatchDeptId, selectedDate);
      }
    }
  }, [selectedDoctor, autoMatchDeptId, selectedDate, bookingMode]);

  const handleBookAppointment = async () => {
    if (!selectedDate || !selectedSlot) return;
    if (bookingMode === "SELECTIVE" && !selectedDoctor) return;
    if (bookingMode === "AUTO_MATCH" && !autoMatchDeptId) return;
    
    setBookingInProgress(true);
    setApiMessage(null);

    const payload = bookingMode === "AUTO_MATCH"
      ? {
          departmentId: autoMatchDeptId,
          autoMatch: true,
          date: selectedDate,
          timeSlot: selectedSlot,
          type: bookingType,
          urgency: isUrgent ? "URGENT" : "NORMAL",
          reason: bookingReason,
        }
      : {
          doctorId: selectedDoctor?.id,
          date: selectedDate,
          timeSlot: selectedSlot,
          type: bookingType,
          urgency: isUrgent ? "URGENT" : "NORMAL",
          reason: bookingReason,
        };

    try {
      const response = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await response.json();
      if (!response.ok || !json.success) {
        setApiMessage({ type: "error", text: json.message || "Booking failed." });
      } else {
        const assignedDoc = json.data.doctor;
        const assignedName = assignedDoc?.user?.name || selectedDoctor?.user?.name || "assigned doctor";
        const assignedSpecialty = assignedDoc?.specialty || selectedDoctor?.specialty || "";
        
        setApiMessage({ 
          type: "success", 
          text: bookingMode === "AUTO_MATCH"
            ? `Appointment booked! Smart Auto-Match assigned your consultation to ${assignedName} (${assignedSpecialty}).`
            : `Appointment successfully confirmed with ${assignedName}!`
        });

        setSelectedSlot("");
        setIsUrgent(false);
        setBookingReason("");
        setAvailableSlots([]);
        setLoadingSlots(true);
        fetchAppointments();

        if (bookingMode === "SELECTIVE" && selectedDoctor) {
          fetchDoctorSlots(selectedDoctor.id, selectedDate);
        } else if (bookingMode === "AUTO_MATCH" && autoMatchDeptId) {
          fetchDepartmentSlots(autoMatchDeptId, selectedDate);
        }
      }
    } catch (_err) {
      setApiMessage({ type: "error", text: "A connection error occurred." });
    } finally {
      setBookingInProgress(false);
    }
  };

  const handleCancelAppointment = async (apptId: string) => {
    const reason = prompt("Reason for cancellation:");
    if (reason === null) return;

    setApiMessage(null);
    try {
      const response = await fetch("/api/appointments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appointmentId: apptId, reason: reason || "Cancelled by patient" }),
      });

      const json = await response.json();
      if (!response.ok || !json.success) {
        setApiMessage({ type: "error", text: json.message || "Failed to cancel." });
      } else {
        setApiMessage({ type: "success", text: "Appointment cancelled." });
        fetchAppointments();
        if (selectedDate) {
          if (bookingMode === "SELECTIVE" && selectedDoctor) {
            fetchDoctorSlots(selectedDoctor.id, selectedDate);
          } else if (bookingMode === "AUTO_MATCH" && autoMatchDeptId) {
            fetchDepartmentSlots(autoMatchDeptId, selectedDate);
          }
        }
      }
    } catch (_e) {
      setApiMessage({ type: "error", text: "Failed to connect to server." });
    }
  };

  // Monthly Calendar Grid Generator
  const generateCalendarCells = () => {
    const firstDayOfMonth = new Date(year, month, 1);
    const startingDayOfWeek = firstDayOfMonth.getDay(); // 0 = Sun
    const daysInCurrentMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();
    
    const cells = [];

    // Previous month filler days
    const prevMonth = month === 0 ? 11 : month - 1;
    const prevYear = month === 0 ? year - 1 : year;
    for (let i = startingDayOfWeek - 1; i >= 0; i--) {
      const dayNum = daysInPrevMonth - i;
      const dateStr = `${prevYear}-${String(prevMonth + 1).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
      cells.push({ dateString: dateStr, dayNumber: dayNum, isCurrentMonth: false });
    }

    // Current month days
    for (let d = 1; d <= daysInCurrentMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      cells.push({ dateString: dateStr, dayNumber: d, isCurrentMonth: true });
    }

    // Next month filler days
    const nextMonth = month === 11 ? 0 : month + 1;
    const nextYear = month === 11 ? year + 1 : year;
    const totalCellsSoFar = cells.length;
    const remaining = totalCellsSoFar <= 35 ? 35 - totalCellsSoFar : 42 - totalCellsSoFar;
    
    for (let d = 1; d <= remaining; d++) {
      const dateStr = `${nextYear}-${String(nextMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      cells.push({ dateString: dateStr, dayNumber: d, isCurrentMonth: false });
    }
    
    return cells;
  };

  const handlePrevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const handleJumpToToday = () => {
    setCurrentDate(new Date());
    setSelectedDate(new Date().toISOString().split("T")[0]);
    setAvailableSlots([]);
    setSelectedSlot("");
    if (selectedDoctor || autoMatchDeptId) setLoadingSlots(true);
  };

  const monthNames = [
    "January", "February", "March", "April", "May", "June", 
    "July", "August", "September", "October", "November", "December"
  ];

  const calendarDays = generateCalendarCells();
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  const formatDateLabel = (dateStr: string) => {
    const cleanDate = dateStr.includes("T") ? dateStr.split("T")[0] : dateStr;
    const d = new Date(cleanDate + "T00:00:00");
    return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
  };

  const filterUpcoming = appointments.filter(a => a.status === "CONFIRMED" || a.status === "PENDING");

  return (
    <div className="flex flex-col min-h-screen bg-slate-50/50">
      <DashboardHeader role="PATIENT" />
      
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
        
        {/* Banner Alert Message */}
        {apiMessage && (
          <div className={`mb-6 flex items-start gap-4 rounded-xl p-3 border text-body-md font-semibold shadow-xs fade-in ${
            apiMessage.type === "success" 
              ? "bg-teal-50 border-teal-200 text-teal-800" 
              : "bg-destructive/10 border-destructive/20 text-destructive"
          }`}>
            {apiMessage.type === "success" ? <CheckCircle className="h-4.5 w-4.5 shrink-0 text-teal-600" /> : <AlertCircle className="h-4.5 w-4.5 shrink-0 text-destructive" />}
            <div className="flex-1 text-xs sm:text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span>{apiMessage.text}</span>
              {apiMessage.text.toLowerCase().includes("onboarding") && (
                <Link
                  href="/onboarding"
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-destructive text-white font-bold text-xs hover:opacity-90 transition-opacity shadow-xs shrink-0 self-start sm:self-auto"
                >
                  Complete Onboarding Now &rarr;
                </Link>
              )}
            </div>
            <button onClick={() => setApiMessage(null)} className="text-slate-400 hover:text-slate-600 self-center">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* HERO TITLE BLOCK & MODE TOGGLE */}
        <div className="mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-heading-xl text-slate-800 font-extrabold flex items-center gap-1.5">
              Appointments Calendar
              <Sparkles className="h-5 w-5 text-teal-600 animate-pulse" />
            </h1>
            <p className="text-body-lg text-slate-500 font-medium mt-0.5">
              Choose your booking method: Selective Practitioner or Smart Auto-Match routing.
            </p>
          </div>

          {/* DUAL BOOKING MODE TOGGLE */}
          <div className="flex items-center gap-2 bg-white p-1 rounded-xl border border-slate-200 shadow-xs self-start md:self-auto">
            <button
              onClick={() => {
                setBookingMode("SELECTIVE");
                setAvailableSlots([]);
                setSelectedSlot("");
              }}
              className={`px-3.5 py-2 rounded-lg text-caption font-bold transition-all flex items-center gap-1.5 ${
                bookingMode === "SELECTIVE"
                  ? "bg-primary text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <User className="h-4 w-4" />
              Selective Doctor
            </button>
            <button
              onClick={() => {
                setBookingMode("AUTO_MATCH");
                setAvailableSlots([]);
                setSelectedSlot("");
              }}
              className={`px-3.5 py-2 rounded-lg text-caption font-bold transition-all flex items-center gap-1.5 ${
                bookingMode === "AUTO_MATCH"
                  ? "bg-primary text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Zap className="h-4 w-4 text-amber-300" />
              Smart Auto-Match
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          
          {/* LEFT: MONTH VIEW CALENDAR GRID (7 Columns) */}
          <div className="lg:col-span-7 space-y-6">
            <div className="rounded-xl border border-slate-200/50 bg-white p-4 shadow-xs">
              
              {/* Calendar Controls Header */}
              <div className="flex items-center justify-between mb-4 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-1.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-primary">
                    <CalendarIcon className="h-4.5 w-4.5" />
                  </div>
                  <h2 className="text-heading-lg text-slate-850 font-extrabold">
                    {monthNames[month]} {year}
                  </h2>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handlePrevMonth}
                    className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 transition-colors"
                  >
                    <ChevronLeft className="h-4.5 w-4.5" />
                  </button>
                  <button
                    onClick={handleJumpToToday}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-caption font-bold text-slate-650 transition-colors"
                  >
                    Today
                  </button>
                  <button
                    onClick={handleNextMonth}
                    className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 transition-colors"
                  >
                    <ChevronRight className="h-4.5 w-4.5" />
                  </button>
                </div>
              </div>

              {/* Day of Week Label Strips */}
              <div className="grid grid-cols-7 gap-1 text-center text-caption font-bold text-slate-500 mb-1">
                {weekdays.map(d => (
                  <div key={d} className="py-1">{d}</div>
                ))}
              </div>

              {/* Month calendar cells grid */}
              <div className="grid grid-cols-7 gap-1 bg-slate-100 border border-slate-100 rounded-lg overflow-hidden">
                {calendarDays.map((cell, idx) => {
                  const dayAppts = appointments.filter(a => a.date === cell.dateString && a.status !== "CANCELLED");
                  const isSelected = selectedDate === cell.dateString;
                  
                  // Today check
                  const todayStr = new Date().toISOString().split("T")[0];
                  const isToday = cell.dateString === todayStr;

                  return (
                    <button
                      key={idx}
                      onClick={() => {
                        setSelectedDate(cell.dateString);
                        setAvailableSlots([]);
                        setSelectedSlot("");
                        if (selectedDoctor || autoMatchDeptId) setLoadingSlots(true);
                      }}
                      className={`min-h-[85px] p-1.5 text-left flex flex-col justify-between transition-all bg-white relative hover:bg-slate-50/70 group ${
                        !cell.isCurrentMonth ? "text-slate-300 bg-slate-50/20" : "text-slate-700"
                      } ${
                        isSelected 
                          ? "ring-2 ring-primary ring-inset bg-teal-50/10 z-10" 
                          : ""
                      }`}
                    >
                      {/* Day Number Label */}
                      <span className={`text-caption font-bold self-end rounded-md px-1.5 py-0.5 ${
                        isToday 
                          ? "bg-primary text-white scale-105" 
                          : isSelected 
                            ? "text-primary" 
                            : "text-slate-500"
                      }`}>
                        {cell.dayNumber}
                      </span>

                      {/* Day Booked Badges */}
                      <div className="flex-1 w-full mt-1.5 space-y-1 overflow-y-auto max-h-[55px] scrollbar-none">
                        {dayAppts.map(appt => (
                          <div
                            key={appt.id}
                            title={`${appt.timeSlot} - ${appt.doctor.user.name} (${appt.type})`}
                            className={`px-1.5 py-0.5 rounded text-[9px] font-bold leading-tight truncate ${
                              appt.urgency === "URGENT"
                                ? "bg-red-50 text-red-600 border border-red-100"
                                : "bg-teal-50 text-primary border border-teal-100/50"
                            }`}
                          >
                            {appt.timeSlot} {appt.doctor.user.name.split(" ").slice(-1)[0]}
                          </div>
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* UPCOMING SESSION STATUS LIST */}
            <div className="rounded-xl border border-slate-200/50 bg-white p-4 shadow-xs">
              <h2 className="text-heading-md text-slate-800 font-extrabold flex items-center gap-1.5 mb-3">
                <Clock className="h-4.5 w-4.5 text-slate-500" />
                Active scheduled consultations
              </h2>
              
              {loadingAppts ? (
                <div className="py-4 text-center text-caption text-slate-400 font-semibold">Updating calendar records...</div>
              ) : filterUpcoming.length === 0 ? (
                <div className="py-6 text-center text-caption text-slate-400 font-medium bg-slate-50/50 rounded-lg border border-dashed border-slate-200">
                  No upcoming bookings. Click a date on the calendar grid to schedule an appointment.
                </div>
              ) : (
                <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                  {filterUpcoming.map(appt => (
                    <div key={appt.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50/50 transition-colors gap-3">
                      <div className="flex items-start gap-2.5">
                        <div className="h-8 w-8 rounded-lg bg-teal-50 text-primary font-bold text-caption flex items-center justify-center border border-teal-100 shrink-0 mt-0.5">
                          {appt.doctor.user.name.charAt(0)}
                        </div>
                        <div>
                          <p className="font-extrabold text-slate-800 text-body-md">{appt.doctor.user.name}</p>
                          <p className="text-caption text-slate-500 font-semibold">{appt.doctor.specialty} &bull; {appt.doctor.department.name}</p>
                          <div className="flex items-center gap-2 mt-1 text-xs-caption font-bold text-slate-650">
                            <span className="text-primary">{formatDateLabel(appt.date)}</span>
                            <span>&bull;</span>
                            <span>{appt.timeSlot}</span>
                            <span>&bull;</span>
                            <span className={appt.type === "VIRTUAL" ? "text-sky-600 font-extrabold" : "text-slate-600"}>{appt.type}</span>
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-2 self-end sm:self-center">
                        <button
                          onClick={() => handleCancelAppointment(appt.id)}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs-caption font-bold text-slate-500 hover:bg-red-50 hover:text-red-650 hover:border-red-200 transition-colors"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>

          {/* RIGHT: BOOKING CONFIGURATOR PANEL (5 Columns) */}
          <div className="lg:col-span-5 space-y-6">
            
            {/* BOOKING SLOT SELECTOR PANEL */}
            {selectedDate ? (
              <div className="rounded-xl border border-primary/20 bg-teal-50/15 p-5 shadow-xs fade-in relative">
                <button
                  onClick={() => setSelectedDate("")}
                  className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 transition-colors"
                >
                  <X className="h-4.5 w-4.5" />
                </button>

                <h3 className="text-heading-md font-extrabold text-slate-800 flex items-center gap-1.5 mb-2">
                  <Sparkles className="h-4.5 w-4.5 text-primary" />
                  Booking for {formatDateLabel(selectedDate)}
                </h3>
                
                {/* 1. SELECTIVE MODE: Selected Doctor Card */}
                {bookingMode === "SELECTIVE" && selectedDoctor && (
                  <div className="flex items-center gap-3 p-3 rounded-xl border border-teal-100 bg-white shadow-xs my-3">
                    {selectedDoctor.user.image ? (
                      <img src={selectedDoctor.user.image} alt="" className="h-10 w-10 rounded-full object-cover ring-2 ring-primary/10" />
                    ) : (
                      <div className="h-10 w-10 rounded-full bg-teal-50 flex items-center justify-center text-primary font-bold text-body-md">
                        {selectedDoctor.user.name.charAt(0)}
                      </div>
                    )}
                    <div>
                      <h4 className="text-body-md font-extrabold text-slate-800">{selectedDoctor.user.name}</h4>
                      <p className="text-caption text-slate-400 font-semibold">{selectedDoctor.specialty} &bull; {selectedDoctor.department.name}</p>
                    </div>
                    <button
                      onClick={() => {
                        setSelectedDoctor(null);
                        setAvailableSlots([]);
                        setSelectedSlot("");
                      }}
                      className="ml-auto text-caption font-bold text-primary hover:text-teal-850 transition-colors"
                    >
                      Change
                    </button>
                  </div>
                )}

                {/* 2. SMART AUTO-MATCH MODE: Department Selector */}
                {bookingMode === "AUTO_MATCH" && (
                  <div className="my-3 space-y-2">
                    <span className="block text-caption font-bold text-slate-600 flex items-center gap-1">
                      <Zap className="h-3.5 w-3.5 text-amber-500 fill-amber-400" />
                      Select Department for Auto-Matching
                    </span>
                    <select
                      value={autoMatchDeptId}
                      onChange={(e) => {
                        setAutoMatchDeptId(e.target.value);
                        setAvailableSlots([]);
                        setSelectedSlot("");
                      }}
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-body-md font-extrabold focus:border-primary focus:outline-none bg-white shadow-xs"
                    >
                      {departments.map(dept => (
                        <option key={dept.id} value={dept.id}>{dept.name} Department</option>
                      ))}
                    </select>
                  </div>
                )}

                {/* CONFIGURATION FORM */}
                {(bookingMode === "AUTO_MATCH" || (bookingMode === "SELECTIVE" && selectedDoctor)) ? (
                  <div className="space-y-4 mt-4">
                    {/* Consultation Type Selector */}
                    <div>
                      <span className="block text-caption font-bold text-slate-500 mb-1.5">Consultation Format</span>
                      <div className="flex gap-2">
                        <button
                          onClick={() => setBookingType("IN_PERSON")}
                          className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl border text-caption font-bold transition-all ${
                            bookingType === "IN_PERSON"
                              ? "border-primary bg-primary/5 text-primary shadow-xs ring-1 ring-primary/10"
                              : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
                          }`}
                        >
                          <MapPin className="h-3.5 w-3.5" />
                          In-Person
                        </button>
                        <button
                          onClick={() => setBookingType("VIRTUAL")}
                          className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl border text-caption font-bold transition-all ${
                            bookingType === "VIRTUAL"
                              ? "border-primary bg-primary/5 text-primary shadow-xs ring-1 ring-primary/10"
                              : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
                          }`}
                        >
                          <Video className="h-3.5 w-3.5" />
                          Virtual
                        </button>
                      </div>
                    </div>

                    {/* Urgent Checkbox */}
                    <label className={`flex items-center justify-between p-3 rounded-xl border transition-all cursor-pointer bg-white ${
                      isUrgent 
                        ? "border-destructive/30 bg-destructive/5 text-destructive" 
                        : "border-slate-100 text-slate-650 hover:bg-slate-50"
                    }`}>
                      <div className="flex items-center gap-2">
                        <AlertTriangle className={`h-4 w-4 shrink-0 ${isUrgent ? "text-destructive" : "text-slate-400"}`} />
                        <div>
                          <p className="text-caption font-extrabold">Mark as Urgent Priority</p>
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={isUrgent}
                        onChange={(e) => setIsUrgent(e.target.checked)}
                        className="rounded border-slate-350 text-destructive focus:ring-destructive h-3.5 w-3.5 cursor-pointer accent-red-650"
                      />
                    </label>

                    {/* Medical Description / Visit Reason */}
                    <div>
                      <span className="block text-caption font-bold text-slate-500 mb-1">Medical Description / Reason for Visit (Optional)</span>
                      <textarea
                        rows={2}
                        value={bookingReason}
                        onChange={(e) => setBookingReason(e.target.value)}
                        placeholder="Describe your symptoms or consultation goals..."
                        className="w-full rounded-xl border border-slate-200 p-2.5 text-caption font-medium focus:border-primary focus:outline-none bg-white shadow-xs"
                      />
                    </div>

                    {/* Time Slots Grid */}
                    <div>
                      <span className="block text-caption font-bold text-slate-500 mb-2">Available Daily Slots</span>
                      {loadingSlots ? (
                        <div className="grid grid-cols-4 gap-1.5 animate-pulse">
                          {[...Array(8)].map((_, i) => (
                            <div key={i} className="h-8 rounded-lg bg-slate-200 border border-slate-100"></div>
                          ))}
                        </div>
                      ) : availableSlots.length === 0 ? (
                        <div className="py-4 text-center text-caption text-slate-400 font-semibold">No slots available. Choose another date.</div>
                      ) : (
                        <div className="grid grid-cols-4 gap-1.5">
                          {availableSlots.map(slot => {
                            const isSelected = selectedSlot === slot.timeSlot;
                            return (
                              <button
                                key={slot.timeSlot}
                                disabled={!slot.available}
                                onClick={() => setSelectedSlot(slot.timeSlot)}
                                title={slot.freeDoctorCount ? `${slot.freeDoctorCount} doctors free` : undefined}
                                className={`py-1.5 text-center rounded-lg border text-caption font-extrabold transition-all relative ${
                                  !slot.available
                                    ? "bg-slate-50 border-slate-100 text-slate-300 cursor-not-allowed line-through"
                                    : isSelected
                                      ? "bg-primary border-primary text-white shadow-xs scale-102"
                                      : "bg-white border-teal-100 text-primary hover:bg-teal-50/50 hover:scale-101"
                                }`}
                              >
                                {slot.timeSlot}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Action Reserve Button */}
                    <button
                      onClick={handleBookAppointment}
                      disabled={bookingInProgress || !selectedSlot}
                      className="w-full rounded-xl bg-primary py-2.5 text-body-md font-bold text-white shadow-xs hover:bg-teal-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                    >
                      {bookingInProgress
                        ? "Matching practitioner..."
                        : bookingMode === "AUTO_MATCH"
                          ? "Auto-Match Doctor & Confirm Booking"
                          : "Confirm Appointment Booking"}
                    </button>
                  </div>
                ) : (
                  <div className="mt-4 p-4 rounded-xl border border-dashed border-primary/20 bg-white/40 text-center">
                    <Stethoscope className="h-8 w-8 mx-auto text-primary/30 mb-2" />
                    <p className="text-caption font-bold text-slate-650">Select a Practitioner First</p>
                    <p className="text-xs-caption text-slate-450 mt-1 leading-relaxed font-semibold">
                      Please select a doctor from the available directory listing below to configure appointment options.
                    </p>
                  </div>
                )}
              </div>
            ) : null}

            {/* PRACTITIONER REGISTRY DIRECTORY (Shown in Selective Mode) */}
            {bookingMode === "SELECTIVE" && (
              <div className="rounded-xl border border-slate-200/50 bg-white p-4 shadow-xs fade-in">
                <h2 className="text-heading-md text-slate-800 font-extrabold mb-3 flex items-center gap-1.5">
                  <Compass className="h-4.5 w-4.5 text-primary" />
                  Hospital Doctor Directory
                </h2>

                <div className="space-y-3">
                  <div className="relative">
                    <Search className="absolute top-2.5 left-3 h-4 w-4 text-slate-450" />
                    <input
                      type="text"
                      placeholder="Search specialty or doctor..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-body-md focus:border-primary focus:outline-none bg-slate-50/40 font-medium"
                    />
                  </div>
                  
                  {/* Department quick-filter tab list */}
                  <div className="flex gap-1 overflow-x-auto pb-1 scrollbar-none">
                    <button
                      onClick={() => setSelectedDeptFilter("")}
                      className={`px-3 py-1 rounded-full text-caption font-bold shrink-0 transition-colors ${
                        selectedDeptFilter === ""
                          ? "bg-primary text-white shadow-xs"
                          : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                      }`}
                    >
                      All
                    </button>
                    {departments.map(d => (
                      <button
                        key={d.id}
                        onClick={() => setSelectedDeptFilter(d.id)}
                        className={`px-3 py-1 rounded-full text-caption font-bold shrink-0 transition-colors ${
                          selectedDeptFilter === d.id
                            ? "bg-primary text-white shadow-xs"
                            : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                        }`}
                      >
                        {d.name}
                      </button>
                    ))}
                  </div>

                  {/* Doctors cards lists */}
                  <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                    {loadingDocs ? (
                      <div className="space-y-2 animate-pulse">
                        {[...Array(3)].map((_, i) => (
                          <div key={i} className="h-[66px] rounded-xl border border-slate-100 bg-slate-100"></div>
                        ))}
                      </div>
                    ) : doctors.length === 0 ? (
                      <div className="py-6 text-center text-caption text-slate-400 font-semibold">No doctors found.</div>
                    ) : (
                      doctors.map(doc => {
                        const isSelected = selectedDoctor?.id === doc.id;
                        return (
                          <button
                            key={doc.id}
                            onClick={() => {
                              setSelectedDoctor(doc);
                              setSelectedSlot("");
                              setAvailableSlots([]);
                              if (selectedDate) setLoadingSlots(true);
                            }}
                            className={`w-full flex items-center gap-3 rounded-xl border p-3 text-left transition-all ${
                              isSelected
                                ? "border-primary bg-primary/5 ring-1 ring-primary/20"
                                : "border-slate-100 bg-white hover:bg-slate-50/50"
                            }`}
                          >
                            {doc.user.image ? (
                              <img src={doc.user.image} alt="" className="h-10 w-10 rounded-full object-cover shrink-0 border border-slate-100" />
                            ) : (
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-50 font-bold text-primary text-body-md border border-teal-100/50">
                                {doc.user.name?.charAt(0).toUpperCase()}
                              </div>
                            )}
                            
                            <div className="flex-1 min-w-0">
                              <h4 className="text-body-md font-extrabold text-slate-800 truncate">{doc.user.name}</h4>
                              <p className="text-caption text-slate-450 font-bold mt-0.2">{doc.specialty}</p>
                              <p className="text-xs-caption font-semibold text-slate-400 mt-0.5">{doc.department.name}</p>
                            </div>

                            <div className="shrink-0 flex items-center gap-2">
                              {doc.isAvailable ? (
                                <span className="rounded bg-teal-50 border border-teal-100/50 px-2 py-0.5 text-xs-caption font-bold text-primary uppercase">
                                  Duty
                                </span>
                              ) : (
                                <span className="rounded bg-slate-100 border border-slate-200 px-2 py-0.5 text-xs-caption font-bold text-slate-400 uppercase">
                                  Away
                                </span>
                              )}
                              <ChevronRight className="h-4 w-4 text-slate-350" />
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* AUTO-MATCH INFO CALLOUT (Shown in Auto-Match Mode) */}
            {bookingMode === "AUTO_MATCH" && (
              <div className="rounded-xl border border-amber-200/60 bg-amber-50/40 p-4 shadow-xs fade-in space-y-2">
                <div className="flex items-center gap-2 text-amber-900 font-extrabold text-body-md">
                  <Zap className="h-4.5 w-4.5 text-amber-500 fill-amber-400" />
                  How Smart Auto-Match Works
                </div>
                <p className="text-caption text-amber-800 leading-relaxed font-medium">
                  When you select a department and time slot, our routing algorithm checks all on-duty specialists in that department and automatically assigns your appointment to the doctor with the lowest daily booking load.
                </p>
              </div>
            )}

          </div>
        </div>
      </main>
    </div>
  );
}
