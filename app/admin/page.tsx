"use client";

import { useEffect, useState } from "react";
import { DashboardHeader } from "@/components/DashboardHeader";
import { 
  Activity, Users, Clock, Truck, RefreshCw, CheckCircle, 
  X, AlertCircle, Check, ShieldAlert, FileText, MapPin, CalendarDays,
  Search, Heart, Dna, User, Eye, UserCheck, Stethoscope
} from "lucide-react";
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  AreaChart, Area 
} from "recharts";

interface MetricCounts {
  total: number;
  completed: number;
  noShow: number;
  pending: number;
  patients?: number;
  doctors?: number;
}

interface PatientRecord {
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
  _count: {
    appointments: number;
  };
}

interface AmbulanceRequest {
  id: string;
  pickupAddress: string;
  requestTime: string;
  status: "PENDING" | "DISPATCHED" | "COMPLETED" | "CANCELLED";
  notes: string | null;
  patient: {
    user: {
      name: string;
      email: string;
    };
  };
}

interface AuditLog {
  id: string;
  message: string;
  type: string;
  status: string;
  createdAt: string;
  user: {
    name: string;
    email: string;
  };
}

export default function AdminDashboard() {
  // Navigation tabs
  const [activeTab, setActiveTab] = useState<"OVERVIEW" | "PATIENTS">("OVERVIEW");

  // Analytical metrics
  const [counts, setCounts] = useState<MetricCounts>({ total: 0, completed: 0, noShow: 0, pending: 0, patients: 0, doctors: 0 });
  const [avgWaitMins, setAvgWaitMins] = useState(0);
  const [busiestDays, setBusiestDays] = useState<{ day: string; count: number }[]>([]);
  const [busiestHours, setBusiestHours] = useState<{ slot: string; count: number }[]>([]);
  
  // Lists
  const [patients, setPatients] = useState<PatientRecord[]>([]);
  const [ambulances, setAmbulances] = useState<AmbulanceRequest[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<PatientRecord | null>(null);
  const [patientSearch, setPatientSearch] = useState("");

  // Loaders
  const [loadingMetrics, setLoadingMetrics] = useState(false);
  const [loadingAmbulances, setLoadingAmbulances] = useState(false);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [updatingAmbulanceId, setUpdatingAmbulanceId] = useState("");

  const [apiMessage, setApiMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const fetchMetrics = async () => {
    setLoadingMetrics(true);
    try {
      const res = await fetch("/api/admin/metrics");
      const json = await res.json();
      if (json.success) {
        setCounts(json.data.counts);
        setAvgWaitMins(json.data.efficiency.averageWaitTimeMins);
        setBusiestDays(json.data.graphs.busiestDays);
        setBusiestHours(json.data.graphs.busiestHours);
        if (json.data.patientsList) {
          setPatients(json.data.patientsList);
        }
      }
    } catch (_e) {
      console.error("Failed to load metrics", _e);
    } finally {
      setLoadingMetrics(false);
    }
  };

  const fetchAmbulances = async () => {
    setLoadingAmbulances(true);
    try {
      const res = await fetch("/api/ambulance");
      const json = await res.json();
      if (json.success) setAmbulances(json.data);
    } catch (_e) {
      console.error(_e);
    } finally {
      setLoadingAmbulances(false);
    }
  };

  const fetchAuditLogs = async () => {
    setLoadingLogs(true);
    try {
      const res = await fetch("/api/admin/notifications");
      const json = await res.json();
      if (json.success) setAuditLogs(json.data);
    } catch (_e) {
      console.error(_e);
    } finally {
      setLoadingLogs(false);
    }
  };

  useEffect(() => {
    fetchMetrics();
    fetchAmbulances();
    fetchAuditLogs();
  }, []);

  const handleUpdateAmbulance = async (id: string, status: "DISPATCHED" | "COMPLETED" | "CANCELLED") => {
    setUpdatingAmbulanceId(id);
    setApiMessage(null);

    try {
      const res = await fetch("/api/ambulance", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId: id, status }),
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        setApiMessage({ type: "error", text: json.message || "Failed to update ambulance status." });
      } else {
        setApiMessage({ type: "success", text: `Ambulance booking successfully set to ${status.toLowerCase()}.` });
        fetchAmbulances();
      }
    } catch (e) {
      setApiMessage({ type: "error", text: "Connection error." });
    } finally {
      setUpdatingAmbulanceId("");
    }
  };

  const showRate = counts.completed + counts.noShow > 0
    ? Math.round((counts.completed / (counts.completed + counts.noShow)) * 100)
    : 100;

  const formatLogTime = (dateStr: string) => {
    return new Date(dateStr).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  };

  const calculateAge = (dobString: string) => {
    if (!dobString) return "N/A";
    const today = new Date();
    const birthDate = new Date(dobString);
    let age = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  };

  const filteredPatients = patients.filter(p => {
    const q = patientSearch.toLowerCase();
    return (
      p.user.name?.toLowerCase().includes(q) ||
      p.user.email?.toLowerCase().includes(q) ||
      p.phone?.toLowerCase().includes(q) ||
      p.bloodGroup?.toLowerCase().includes(q) ||
      p.genotype?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex flex-col min-h-screen bg-slate-50/50">
      <DashboardHeader role="ADMIN" />
      
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        
        {/* Banner Alert Message */}
        {apiMessage && (
          <div className={`mb-8 flex items-start gap-4 rounded-2xl p-4 border text-body-md font-semibold shadow-sm fade-in ${
            apiMessage.type === "success" 
              ? "bg-teal-50 border-teal-200 text-teal-800" 
              : "bg-destructive/10 border-destructive/20 text-destructive"
          }`}>
            {apiMessage.type === "success" ? <CheckCircle className="h-5 w-5 shrink-0 text-teal-600" /> : <AlertCircle className="h-5 w-5 shrink-0 text-destructive" />}
            <div className="flex-1">
              {apiMessage.text}
            </div>
            <button onClick={() => setApiMessage(null)} className="text-slate-400 hover:text-slate-600 self-center">
              <X className="h-5 w-5" />
            </button>
          </div>
        )}

        {/* HERO TITLE BLOCK */}
        <div className="mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-heading-xl text-slate-800 font-extrabold flex items-center gap-2">
              Hospital Administration Panel
              <Activity className="h-7 w-7 text-primary" />
            </h1>
            <p className="text-body-lg text-muted-foreground mt-1 font-medium">
              Monitor clinical efficiency logs, dispatch ambulance vehicles, and manage patient rosters.
            </p>
          </div>

          {/* TAB CONTROLS */}
          <div className="flex items-center gap-2 bg-white p-1 rounded-xl border border-slate-200 shadow-xs self-start md:self-auto">
            <button
              onClick={() => setActiveTab("OVERVIEW")}
              className={`px-4 py-2 rounded-lg text-caption font-bold transition-all ${
                activeTab === "OVERVIEW"
                  ? "bg-primary text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              Analytics Overview
            </button>
            <button
              onClick={() => setActiveTab("PATIENTS")}
              className={`px-4 py-2 rounded-lg text-caption font-bold transition-all flex items-center gap-1.5 ${
                activeTab === "PATIENTS"
                  ? "bg-primary text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Users className="h-4 w-4" />
              Patients Directory ({counts.patients || patients.length})
            </button>
          </div>
        </div>

        {/* 1. KEY METRICS STATS GRID */}
        <div className="grid grid-cols-2 gap-4 md:grid-cols-5 mb-8">
          
          {/* Average Wait Time */}
          <div className="rounded-2xl border border-slate-200/50 bg-white p-5 shadow-sm flex items-center gap-4">
            <div className="rounded-xl bg-teal-50 p-3.5 text-primary border border-teal-100/50">
              <Clock className="h-6 w-6" />
            </div>
            <div>
              <p className="text-caption font-bold text-slate-400 uppercase tracking-wider">Avg Wait Time</p>
              <h3 className="text-heading-md font-black text-slate-800">{avgWaitMins} mins</h3>
              <p className="text-xs-caption text-slate-450 mt-0.5 font-semibold">Seen delay</p>
            </div>
          </div>

          {/* Show Rate */}
          <div className="rounded-2xl border border-slate-200/50 bg-white p-5 shadow-sm flex items-center gap-4">
            <div className="rounded-xl bg-teal-50 p-3.5 text-primary border border-teal-100/50">
              <Users className="h-6 w-6" />
            </div>
            <div>
              <p className="text-caption font-bold text-slate-400 uppercase tracking-wider">Show Rate</p>
              <h3 className="text-heading-md font-black text-slate-800">{showRate}%</h3>
              <p className="text-xs-caption text-slate-450 mt-0.5 font-semibold">Attendance</p>
            </div>
          </div>

          {/* Total Appointments */}
          <div className="rounded-2xl border border-slate-200/50 bg-white p-5 shadow-sm flex items-center gap-4">
            <div className="rounded-xl bg-teal-50 p-3.5 text-primary border border-teal-100/50">
              <CalendarDays className="h-6 w-6" />
            </div>
            <div>
              <p className="text-caption font-bold text-slate-400 uppercase tracking-wider">Total Bookings</p>
              <h3 className="text-heading-md font-black text-slate-800">{counts.total}</h3>
              <p className="text-xs-caption text-slate-450 mt-0.5 font-semibold">Scheduled</p>
            </div>
          </div>

          {/* Total Registered Patients */}
          <div className="rounded-2xl border border-slate-200/50 bg-white p-5 shadow-sm flex items-center gap-4">
            <div className="rounded-xl bg-teal-50 p-3.5 text-primary border border-teal-100/50">
              <UserCheck className="h-6 w-6" />
            </div>
            <div>
              <p className="text-caption font-bold text-slate-400 uppercase tracking-wider">Registered Patients</p>
              <h3 className="text-heading-md font-black text-slate-800">{counts.patients || patients.length}</h3>
              <p className="text-xs-caption text-slate-450 mt-0.5 font-semibold">Hospital records</p>
            </div>
          </div>

          {/* Active Doctors Roster */}
          <div className="rounded-2xl border border-slate-200/50 bg-white p-5 shadow-sm flex items-center gap-4 col-span-2 md:col-span-1">
            <div className="rounded-xl bg-teal-50 p-3.5 text-primary border border-teal-100/50">
              <Stethoscope className="h-6 w-6" />
            </div>
            <div>
              <p className="text-caption font-bold text-slate-400 uppercase tracking-wider">Hospital Doctors</p>
              <h3 className="text-heading-md font-black text-slate-800">{counts.doctors || 2}</h3>
              <p className="text-xs-caption text-slate-450 mt-0.5 font-semibold">Active roster</p>
            </div>
          </div>

        </div>

        {/* TAB 1: OVERVIEW & ANALYTICS */}
        {activeTab === "OVERVIEW" && (
          <div className="space-y-8 fade-in">
            
            {/* AMBULANCE DISPATCH FLEET MONITOR */}
            <div className="rounded-2xl border border-red-150 bg-white p-6 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <div>
                  <h2 className="text-heading-lg text-slate-800 font-extrabold flex items-center gap-2">
                    <Truck className="h-6 w-6 text-destructive" />
                    Ambulance Dispatch Tracker
                  </h2>
                  <p className="text-body-md text-slate-500 font-medium">
                    Monitor emergency transport requests and manage vehicle dispatch statuses.
                  </p>
                </div>
                <button
                  onClick={fetchAmbulances}
                  disabled={loadingAmbulances}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-caption font-bold text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  <RefreshCw className={`h-4 w-4 ${loadingAmbulances ? "animate-spin" : ""}`} />
                  Refresh Fleet
                </button>
              </div>

              {loadingAmbulances ? (
                <div className="py-8 text-center text-body-md text-slate-400 font-semibold">Updating ambulance dispatch logs...</div>
              ) : ambulances.length === 0 ? (
                <div className="py-8 text-center text-body-md text-slate-400 font-medium bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
                  No emergency ambulance dispatches requested today.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-body-md">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/60 text-caption font-bold uppercase tracking-wider text-slate-500">
                        <th className="p-3.5 rounded-l-xl">Patient Name</th>
                        <th className="p-3.5">Pickup Location</th>
                        <th className="p-3.5">Request Time</th>
                        <th className="p-3.5">Dispatch Status</th>
                        <th className="p-3.5 text-right rounded-r-xl">Dispatch Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {ambulances.map((amb) => {
                        const isPending = amb.status === "PENDING";
                        const isDispatched = amb.status === "DISPATCHED";
                        const isCompleted = amb.status === "COMPLETED";

                        return (
                          <tr key={amb.id} className="hover:bg-slate-50/60 transition-colors">
                            <td className="p-3.5">
                              <p className="font-extrabold text-slate-800">{amb.patient.user.name}</p>
                              <p className="text-caption text-slate-400 font-semibold">{amb.patient.user.email}</p>
                            </td>
                            <td className="p-3.5">
                              <p className="font-bold text-slate-700 flex items-center gap-1.5">
                                <MapPin className="h-4 w-4 text-destructive shrink-0" />
                                {amb.pickupAddress}
                              </p>
                              {amb.notes && <p className="text-caption text-slate-450 mt-0.5">{amb.notes}</p>}
                            </td>
                            <td className="p-3.5 text-caption font-bold text-slate-600">
                              {formatLogTime(amb.requestTime)}
                            </td>
                            <td className="p-3.5">
                              <span className={`inline-flex rounded-full px-2.5 py-1 text-caption font-extrabold border uppercase tracking-wider ${
                                isPending
                                  ? "bg-amber-50 text-amber-700 border-amber-200 animate-pulse"
                                  : isDispatched
                                    ? "bg-sky-50 text-sky-700 border-sky-200"
                                    : isCompleted
                                      ? "bg-teal-50 text-teal-800 border-teal-200"
                                      : "bg-slate-100 text-slate-500 border-slate-200"
                              }`}>
                                {amb.status}
                              </span>
                            </td>
                            <td className="p-3.5 text-right">
                              <div className="flex items-center justify-end gap-2">
                                {isPending && (
                                  <button
                                    onClick={() => handleUpdateAmbulance(amb.id, "DISPATCHED")}
                                    disabled={updatingAmbulanceId === amb.id}
                                    className="inline-flex items-center gap-1 rounded-xl bg-destructive px-3 py-1.5 text-caption font-bold text-white hover:bg-red-700 transition-colors shadow-xs"
                                  >
                                    <Truck className="h-3.5 w-3.5" />
                                    Dispatch Unit
                                  </button>
                                )}
                                {isDispatched && (
                                  <button
                                    onClick={() => handleUpdateAmbulance(amb.id, "COMPLETED")}
                                    disabled={updatingAmbulanceId === amb.id}
                                    className="inline-flex items-center gap-1 rounded-xl bg-primary px-3 py-1.5 text-caption font-bold text-white hover:bg-teal-800 transition-colors shadow-xs"
                                  >
                                    <Check className="h-3.5 w-3.5" />
                                    Mark Arrived
                                  </button>
                                )}
                                <button
                                  onClick={() => handleUpdateAmbulance(amb.id, "CANCELLED")}
                                  disabled={updatingAmbulanceId === amb.id}
                                  className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-caption font-bold text-slate-500 hover:bg-slate-100 transition-colors"
                                >
                                  Cancel
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* VISUALIZATION CHARTS */}
            <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
              {/* Busiest Days Graph */}
              <div className="rounded-2xl border border-slate-200/50 bg-white p-6 shadow-sm">
                <h3 className="text-heading-md font-extrabold text-slate-800 mb-1">Peak Booking Days</h3>
                <p className="text-body-md text-slate-500 font-medium mb-6">Distribution of appointments across days of the week.</p>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={busiestDays}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="day" stroke="#94a3b8" fontSize={11} tickLine={false} />
                      <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} allowDecimals={false} />
                      <Tooltip 
                        contentStyle={{ backgroundColor: "#ffffff", borderRadius: "12px", border: "1px solid #e2e8f0" }}
                      />
                      <Bar dataKey="count" fill="#0f766e" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Busiest Hours Graph */}
              <div className="rounded-2xl border border-slate-200/50 bg-white p-6 shadow-sm">
                <h3 className="text-heading-md font-extrabold text-slate-800 mb-1">Peak Consultation Hours</h3>
                <p className="text-body-md text-slate-500 font-medium mb-6">Patient volume distribution across hourly time slots.</p>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={busiestHours}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="slot" stroke="#94a3b8" fontSize={11} tickLine={false} />
                      <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} allowDecimals={false} />
                      <Tooltip 
                        contentStyle={{ backgroundColor: "#ffffff", borderRadius: "12px", border: "1px solid #e2e8f0" }}
                      />
                      <Area type="monotone" dataKey="count" stroke="#0f766e" fill="#ccfbf1" strokeWidth={2} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* AUDIT NOTIFICATION LOGS */}
            <div className="rounded-2xl border border-slate-200/50 bg-white p-6 shadow-sm">
              <h2 className="text-heading-lg font-extrabold text-slate-800 mb-4 flex items-center gap-2">
                <FileText className="h-6 w-6 text-primary" />
                Notification Audit Logs
              </h2>
              {loadingLogs ? (
                <div className="py-6 text-center text-body-md text-slate-400 font-semibold">Loading system audit logs...</div>
              ) : auditLogs.length === 0 ? (
                <div className="py-6 text-center text-body-md text-slate-400 font-medium">No recent notification logs found.</div>
              ) : (
                <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                  {auditLogs.map((log) => (
                    <div key={log.id} className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/50 p-3.5 text-body-md">
                      <ShieldAlert className="h-5 w-5 shrink-0 text-primary mt-0.5" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-extrabold text-slate-800 truncate">{log.user?.name || "System User"}</p>
                          <span className="text-caption text-slate-400 font-semibold">{formatLogTime(log.createdAt)}</span>
                        </div>
                        <p className="text-caption text-slate-600 mt-1 font-medium leading-relaxed">{log.message}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>
        )}

        {/* TAB 2: REGISTERED PATIENTS DIRECTORY */}
        {activeTab === "PATIENTS" && (
          <div className="space-y-6 fade-in">
            
            {/* Search and Filters Header */}
            <div className="rounded-2xl border border-slate-200/60 bg-white p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search patients by name, email, phone, blood group..."
                  value={patientSearch}
                  onChange={(e) => setPatientSearch(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 pl-10 pr-4 py-2.5 text-body-md font-medium focus:border-primary focus:outline-none bg-slate-50/40"
                />
              </div>
              <div className="text-caption font-extrabold text-slate-500">
                Showing {filteredPatients.length} of {patients.length} registered patients
              </div>
            </div>

            {/* Patients Table & Detail Drawer Flex Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              
              {/* Patient Table (8 Columns if drawer open, 12 if closed) */}
              <div className={`${selectedPatient ? "lg:col-span-8" : "lg:col-span-12"} transition-all`}>
                <div className="rounded-2xl border border-slate-200/60 bg-white p-5 shadow-xs overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-body-md">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/60 text-caption font-bold uppercase tracking-wider text-slate-500">
                          <th className="p-3.5 rounded-l-xl">Patient Name</th>
                          <th className="p-3.5">Contact Details</th>
                          <th className="p-3.5">Gender & Age</th>
                          <th className="p-3.5">Blood / Genotype</th>
                          <th className="p-3.5 text-center">Bookings</th>
                          <th className="p-3.5 text-right rounded-r-xl">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredPatients.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="py-8 text-center text-body-md text-slate-400 font-medium">
                              No registered patient records match your search criteria.
                            </td>
                          </tr>
                        ) : (
                          filteredPatients.map(p => {
                            const isSelected = selectedPatient?.id === p.id;
                            return (
                              <tr 
                                key={p.id} 
                                className={`hover:bg-slate-50/60 transition-colors ${
                                  isSelected ? "bg-teal-50/20" : ""
                                }`}
                              >
                                <td className="p-3.5">
                                  <div className="flex items-center gap-3">
                                    {p.user.image ? (
                                      <img src={p.user.image} alt="" className="h-9 w-9 rounded-full object-cover border border-slate-100 shrink-0" />
                                    ) : (
                                      <div className="h-9 w-9 rounded-full bg-teal-50 text-primary font-bold text-body-md flex items-center justify-center border border-teal-100/60 shrink-0">
                                        {p.user.name?.charAt(0).toUpperCase()}
                                      </div>
                                    )}
                                    <div>
                                      <p className="font-extrabold text-slate-800">{p.user.name}</p>
                                      <p className="text-caption text-slate-400 font-semibold">{p.user.email}</p>
                                    </div>
                                  </div>
                                </td>
                                <td className="p-3.5 text-caption font-bold text-slate-650">
                                  {p.phone}
                                </td>
                                <td className="p-3.5 text-caption font-bold text-slate-650">
                                  {p.gender} ({calculateAge(p.dateOfBirth)} yrs)
                                </td>
                                <td className="p-3.5">
                                  <div className="flex items-center gap-1.5 text-caption font-extrabold">
                                    <span className="rounded-md bg-red-50 text-red-650 border border-red-150 px-2 py-0.5">
                                      {p.bloodGroup}
                                    </span>
                                    <span className="rounded-md bg-teal-50 text-primary border border-teal-150 px-2 py-0.5">
                                      {p.genotype}
                                    </span>
                                  </div>
                                </td>
                                <td className="p-3.5 text-center">
                                  <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-caption font-black text-slate-700">
                                    {p._count?.appointments || 0}
                                  </span>
                                </td>
                                <td className="p-3.5 text-right">
                                  <button
                                    onClick={() => setSelectedPatient(p)}
                                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-caption font-bold text-slate-700 hover:bg-slate-50 transition-colors shadow-2xs"
                                  >
                                    <Eye className="h-3.5 w-3.5 text-primary" />
                                    View File
                                  </button>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* Patient Record Drawer (4 Columns) */}
              {selectedPatient && (
                <div className="lg:col-span-4 fade-in">
                  <div className="rounded-2xl border border-primary/20 bg-white p-6 shadow-xs relative">
                    <button
                      onClick={() => setSelectedPatient(null)}
                      className="absolute top-4 right-4 text-slate-400 hover:text-slate-650"
                    >
                      <X className="h-5 w-5" />
                    </button>

                    <h3 className="text-caption font-black uppercase tracking-wider text-slate-400 mb-4 flex items-center gap-1.5">
                      <User className="h-4 w-4 text-primary" />
                      Patient Medical Profile
                    </h3>

                    <div className="flex flex-col items-center text-center pb-4 border-b border-slate-100 mb-4">
                      {selectedPatient.user.image ? (
                        <img src={selectedPatient.user.image} alt="" className="h-16 w-16 rounded-full object-cover mb-2 border border-slate-100 shadow-xs" />
                      ) : (
                        <div className="h-16 w-16 rounded-full bg-teal-50 text-primary font-black text-heading-lg flex items-center justify-center mb-2 border border-teal-150">
                          {selectedPatient.user.name.charAt(0)}
                        </div>
                      )}
                      <h4 className="text-heading-md font-black text-slate-800">{selectedPatient.user.name}</h4>
                      <p className="text-caption text-slate-450 font-semibold">{selectedPatient.user.email}</p>
                    </div>

                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-2 text-center text-caption font-bold">
                        <div className="rounded-xl bg-slate-50 p-2.5 border border-slate-100">
                          <p className="text-[10px] text-slate-400 uppercase">Blood Group</p>
                          <p className="text-body-md text-red-600 flex items-center justify-center gap-1 mt-0.5 font-black">
                            <Heart className="h-3.5 w-3.5 fill-red-500 text-red-500" />
                            {selectedPatient.bloodGroup}
                          </p>
                        </div>
                        <div className="rounded-xl bg-slate-50 p-2.5 border border-slate-100">
                          <p className="text-[10px] text-slate-400 uppercase">Genotype</p>
                          <p className="text-body-md text-primary flex items-center justify-center gap-1 mt-0.5 font-black">
                            <Dna className="h-3.5 w-3.5 text-primary" />
                            {selectedPatient.genotype}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-2 text-caption font-bold text-slate-650">
                        <div className="flex justify-between border-b border-slate-50 pb-2">
                          <span className="text-slate-400">Gender:</span>
                          <span className="text-slate-800">{selectedPatient.gender}</span>
                        </div>
                        <div className="flex justify-between border-b border-slate-50 pb-2">
                          <span className="text-slate-400">Age:</span>
                          <span className="text-slate-800">{calculateAge(selectedPatient.dateOfBirth)} years</span>
                        </div>
                        <div className="flex justify-between border-b border-slate-50 pb-2">
                          <span className="text-slate-400">Phone:</span>
                          <span className="text-slate-800">{selectedPatient.phone}</span>
                        </div>
                        <div className="flex justify-between pb-2">
                          <span className="text-slate-400">Total Consultations:</span>
                          <span className="text-primary font-black">{selectedPatient._count?.appointments || 0} Bookings</span>
                        </div>
                      </div>

                      <div>
                        <span className="flex items-center gap-1 text-caption font-bold text-slate-500 mb-1.5">
                          <FileText className="h-3.5 w-3.5 text-slate-400" />
                          Medical History & Allergies:
                        </span>
                        <div className="text-caption text-slate-600 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-100 max-h-36 overflow-y-auto font-medium whitespace-pre-line">
                          {selectedPatient.medicalHistory || "No previous history registered."}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

            </div>

          </div>
        )}

      </main>
    </div>
  );
}
