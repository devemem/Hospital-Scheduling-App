"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { Activity, ShieldAlert, Heart, Calendar, Phone, Award, Dna, ClipboardList } from "lucide-react";

export default function OnboardingPage() {
  const { data: _session, update } = useSession();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [formData, setFormData] = useState({
    phone: "",
    gender: "Male",
    dateOfBirth: "",
    bloodGroup: "O+",
    genotype: "AA",
    medicalHistory: "",
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        setError(result.message || "Failed to submit onboarding profile.");
        setLoading(false);
      } else {
        // Trigger session update and perform full page transition to patient portal
        await update();
        window.location.href = "/patient";
      }
    } catch (_err) {
      setError("An unexpected connection error occurred.");
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-1 items-center justify-center px-4 py-12 sm:px-6 lg:px-8 bg-gradient-to-br from-slate-50 via-teal-50/20 to-slate-100 min-h-screen">
      <div className="w-full max-w-xl space-y-8 bg-white p-8 rounded-2xl border border-slate-200/60 shadow-xl shadow-slate-100 fade-in">
        {/* Header */}
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 mb-4">
            <Heart className="h-7 w-7 text-primary" />
          </div>
          <h2 className="text-heading-md font-extrabold text-slate-800">
            Medical Profile Setup
          </h2>
          <p className="mt-2 text-body-md text-slate-500 font-semibold">
            Please complete your profile to enable real-time clinic bookings.
          </p>
        </div>

        {error && (
          <div className="flex items-center gap-3 rounded-xl bg-destructive/10 p-4 border border-destructive/20 text-body-md font-semibold text-destructive">
            <ShieldAlert className="h-5 w-5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            {/* Phone Number */}
            <div>
              <label className="flex items-center gap-2 text-caption font-bold text-slate-600 mb-2">
                <Phone className="h-4.5 w-4.5 text-slate-400" />
                Phone Number
              </label>
              <input
                type="tel"
                name="phone"
                required
                placeholder="+1 (555) 000-0000"
                value={formData.phone}
                onChange={handleChange}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-body-md focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary bg-slate-50/40 font-semibold"
              />
            </div>

            {/* Gender */}
            <div>
              <label className="flex items-center gap-2 text-caption font-bold text-slate-600 mb-2">
                <Award className="h-4.5 w-4.5 text-slate-400" />
                Gender
              </label>
              <select
                name="gender"
                value={formData.gender}
                onChange={handleChange}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-body-md bg-white focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary bg-slate-50/40 font-semibold"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>

            {/* Date of Birth */}
            <div>
              <label className="flex items-center gap-2 text-caption font-bold text-slate-600 mb-2">
                <Calendar className="h-4.5 w-4.5 text-slate-400" />
                Date of Birth
              </label>
              <input
                type="date"
                name="dateOfBirth"
                required
                max={new Date().toISOString().split("T")[0]}
                value={formData.dateOfBirth}
                onChange={handleChange}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-body-md focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary bg-slate-50/40 font-semibold"
              />
            </div>

            {/* Blood Group */}
            <div>
              <label className="flex items-center gap-2 text-caption font-bold text-slate-600 mb-2">
                <Heart className="h-4.5 w-4.5 text-slate-400" />
                Blood Group
              </label>
              <select
                name="bloodGroup"
                value={formData.bloodGroup}
                onChange={handleChange}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-body-md bg-white focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary bg-slate-50/40 font-semibold"
              >
                <option value="A+">A+</option>
                <option value="A-">A-</option>
                <option value="B+">B+</option>
                <option value="B-">B-</option>
                <option value="AB+">AB+</option>
                <option value="AB-">AB-</option>
                <option value="O+">O+</option>
                <option value="O-">O-</option>
              </select>
            </div>

            {/* Genotype */}
            <div>
              <label className="flex items-center gap-2 text-caption font-bold text-slate-600 mb-2">
                <Dna className="h-4.5 w-4.5 text-slate-400" />
                Genotype
              </label>
              <select
                name="genotype"
                value={formData.genotype}
                onChange={handleChange}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-body-md bg-white focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary bg-slate-50/40 font-semibold"
              >
                <option value="AA">AA</option>
                <option value="AS">AS</option>
                <option value="SS">SS</option>
                <option value="AC">AC</option>
                <option value="SC">SC</option>
              </select>
            </div>
          </div>

          {/* Medical History */}
          <div>
            <label className="flex items-center gap-2 text-caption font-bold text-slate-600 mb-2">
              <ClipboardList className="h-4.5 w-4.5 text-slate-400" />
              Medical History / Allergies / Conditions
            </label>
            <textarea
              name="medicalHistory"
              rows={4}
              placeholder="Describe any conditions, past surgeries, active prescriptions, or specific drug allergies..."
              value={formData.medicalHistory}
              onChange={handleChange}
              className="w-full rounded-xl border border-slate-200 px-4 py-3 text-body-md focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary bg-slate-50/40 font-medium"
            ></textarea>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-body-md font-bold text-white transition-all hover:bg-teal-800 disabled:opacity-50 cursor-pointer shadow-md shadow-primary/10"
          >
            {loading ? (
              <Activity className="h-5 w-5 animate-spin" />
            ) : (
              "Save Profile & Enter Portal"
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
