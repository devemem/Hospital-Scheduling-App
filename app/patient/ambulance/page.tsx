"use client";

import { useEffect, useState } from "react";
import { DashboardHeader } from "@/components/DashboardHeader";
import { useSession } from "next-auth/react";
import { 
  Truck, MapPin, Clipboard, Send, CheckCircle, AlertCircle, X, 
  Clock, RefreshCw, Navigation, PhoneCall
} from "lucide-react";

interface AmbulanceRequest {
  id: string;
  pickupAddress: string;
  requestTime: string;
  status: "PENDING" | "DISPATCHED" | "COMPLETED" | "CANCELLED";
  notes: string | null;
}

export default function AmbulanceBookingPage() {
  const { data: _session } = useSession();
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [bookings, setBookings] = useState<AmbulanceRequest[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  
  // Alert banner
  const [apiMessage, setApiMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const fetchAmbulanceRequests = async () => {
    setLoadingHistory(true);
    try {
      const res = await fetch("/api/ambulance");
      const json = await res.json();
      if (json.success) setBookings(json.data);
    } catch (_e) {
      console.error("Failed to fetch ambulance bookings", _e);
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    fetchAmbulanceRequests();
  }, []);

  const handleBookAmbulance = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setApiMessage(null);

    try {
      const response = await fetch("/api/ambulance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pickupAddress: address, notes }),
      });

      const json = await response.json();
      if (!response.ok || !json.success) {
        setApiMessage({ type: "error", text: json.message || "Failed to submit request." });
      } else {
        setApiMessage({ type: "success", text: "Emergency transport requested. Alert dispatched!" });
        setAddress("");
        setNotes("");
        fetchAmbulanceRequests();
      }
    } catch (_err) {
      setApiMessage({ type: "error", text: "Connection error. Failed to reach dispatcher." });
    } finally {
      setLoading(false);
    }
  };

  const formatTime = (timeStr: string) => {
    const d = new Date(timeStr);
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" }) + " at " + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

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
            <div className="flex-1 text-xs sm:text-sm">
              {apiMessage.text}
            </div>
            <button onClick={() => setApiMessage(null)} className="text-slate-400 hover:text-slate-600 self-center">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* HERO TITLE BLOCK */}
        <div className="mb-6">
          <h1 className="text-heading-xl text-slate-800 font-extrabold flex items-center gap-2">
            Ambulance Booking Center
            <Truck className="h-6.5 w-6.5 text-primary" />
          </h1>
          <p className="text-body-lg text-slate-500 mt-0.5 font-medium">
            Request emergency hospital dispatch and track responder status.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          
          {/* LEFT: Dispatch Request Form (5 Columns) */}
          <div className="lg:col-span-5 space-y-6">
            <div className="rounded-xl border border-slate-200/50 bg-white p-5 shadow-xs">
              <h2 className="text-heading-md text-slate-850 font-extrabold mb-1.5 flex items-center gap-2">
                <Navigation className="h-4.5 w-4.5 text-primary" />
                Emergency Booking Form
              </h2>
              <p className="text-caption text-slate-400 font-semibold mb-5">
                Provide location detail to alert our paramedic dispatch station.
              </p>

              <form onSubmit={handleBookAmbulance} className="space-y-4">
                <div>
                  <label className="flex items-center gap-1.5 text-caption font-bold text-slate-650 mb-1.5">
                    <MapPin className="h-4 w-4 text-slate-400" />
                    Pickup Address
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Enter street, landmark, floor..."
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-body-md focus:border-primary focus:outline-none bg-slate-50/40 font-semibold"
                  />
                </div>

                <div>
                  <label className="flex items-center gap-1.5 text-caption font-bold text-slate-650 mb-1.5">
                    <Clipboard className="h-4 w-4 text-slate-400" />
                    Medical Description / Symptoms
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Briefly state symptoms or emergency circumstances..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-body-md focus:border-primary focus:outline-none bg-slate-50/40 font-medium"
                  ></textarea>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-body-md font-bold text-white shadow-xs hover:bg-teal-800 transition-all disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  {loading ? "Filing request..." : "Dispatch Ambulance Unit"}
                </button>
              </form>
            </div>

            {/* Emergency Hotline Panel */}
            <div className="rounded-xl border border-red-200/50 bg-red-50/50 p-5 shadow-xs">
              <h3 className="text-heading-md font-extrabold text-red-800 flex items-center gap-1.5 mb-1.5">
                <PhoneCall className="h-4.5 w-4.5" />
                Critical Priority?
              </h3>
              <p className="text-caption text-red-700 leading-relaxed mb-3.5 font-bold">
                If the patient has ceased breathing, is bleeding severely, or is experiencing chest pain, dial emergency lines immediately.
              </p>
              <div className="text-center">
                <span className="inline-flex rounded-xl bg-red-650 px-4 py-2 text-body-md font-black text-white tracking-widest hover:bg-red-700 transition-colors cursor-pointer shadow-xs">
                  +1 (555) 911-0000
                </span>
              </div>
            </div>
          </div>

          {/* RIGHT: MAP TRACKER & REQUESTS HISTORY (7 Columns) */}
          <div className="lg:col-span-7 space-y-6">
            


            {/* Ambulance Bookings History List */}
            <div className="rounded-xl border border-slate-200/50 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3.5 mb-4">
                <h2 className="text-heading-md text-slate-800 font-extrabold flex items-center gap-1.5">
                  <Clock className="h-4.5 w-4.5 text-slate-550" />
                  Ambulance Dispatch Logs
                </h2>
                <button
                  onClick={fetchAmbulanceRequests}
                  className="text-caption text-primary hover:text-teal-800 flex items-center gap-1 font-bold transition-colors"
                >
                  <RefreshCw className="h-3 w-3" />
                  Refresh Queue
                </button>
              </div>

              {loadingHistory ? (
                <div className="py-6 text-center text-body-md text-slate-400 font-semibold">Checking queue files...</div>
              ) : bookings.length === 0 ? (
                <div className="py-6 text-center text-body-md text-slate-400 font-medium">No transport requests filed.</div>
              ) : (
                <div className="space-y-3 max-h-[220px] overflow-y-auto pr-1">
                  {bookings.map(book => {
                    const isPending = book.status === "PENDING";
                    const isDispatched = book.status === "DISPATCHED";
                    const isCompleted = book.status === "COMPLETED";

                    return (
                      <div key={book.id} className="p-3 rounded-xl border border-slate-100 bg-white hover:border-slate-200 hover:shadow-xs transition-all">
                        <div className="flex items-center justify-between gap-3 mb-2">
                          <span className="text-caption font-bold text-slate-400">{formatTime(book.requestTime)}</span>
                          <span className={`inline-flex rounded-full px-2 py-0.5 text-caption font-extrabold border ${
                            isPending
                              ? "bg-yellow-50 text-yellow-600 border-yellow-100"
                              : isDispatched
                                ? "bg-teal-50 text-primary border-teal-100 animate-pulse"
                                : isCompleted
                                  ? "bg-green-50 text-green-600 border-green-100"
                                  : "bg-slate-50 text-slate-400 border-slate-100"
                          }`}>
                            {book.status}
                          </span>
                        </div>

                        <p className="text-body-md font-extrabold text-slate-800 mb-1.5 flex items-start gap-1.5">
                          <MapPin className="h-4.5 w-4.5 text-slate-400 shrink-0 mt-0.5" />
                          {book.pickupAddress}
                        </p>

                        {book.notes && (
                          <p className="text-caption text-slate-500 pl-6 font-semibold italic">
                            &ldquo;{book.notes}&rdquo;
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

        </div>
      </main>
    </div>
  );
}
