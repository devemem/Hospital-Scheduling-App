"use client";

import { useEffect, useState } from "react";
import { DashboardHeader } from "@/components/DashboardHeader";
import { 
  Stethoscope, Plus, CheckCircle, AlertCircle, X, 
  User, Mail, Award, FolderPlus, Folder,
  Edit, Trash2, RefreshCw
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
  };
}

interface Department {
  id: string;
  name: string;
  description: string | null;
}

export default function AdminDoctorsPage() {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  
  // Forms
  const [doctorForm, setDoctorForm] = useState({
    name: "",
    email: "",
    specialty: "",
    departmentId: "",
  });

  const [deptForm, setDeptForm] = useState({
    name: "",
    description: "",
  });

  // Edit Doctor Modal State
  const [editingDoctor, setEditingDoctor] = useState<Doctor | null>(null);
  const [editForm, setEditForm] = useState({
    name: "",
    email: "",
    specialty: "",
    departmentId: "",
    isAvailable: true,
  });

  // Delete Doctor Confirmation State
  const [deletingDoctor, setDeletingDoctor] = useState<Doctor | null>(null);

  // Loaders
  const [loadingDoctors, setLoadingDoctors] = useState(false);
  const [loadingDepts, setLoadingDepts] = useState(false);
  const [submittingDoc, setSubmittingDoc] = useState(false);
  const [submittingDept, setSubmittingDept] = useState(false);
  const [updatingDoc, setUpdatingDoc] = useState(false);
  const [deletingDocId, setDeletingDocId] = useState("");

  // Status message
  const [apiMessage, setApiMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const fetchDepartments = async () => {
    setLoadingDepts(true);
    try {
      const res = await fetch("/api/doctors?departments=true");
      const json = await res.json();
      if (json.success) {
        setDepartments(json.data);
        if (json.data.length > 0 && !doctorForm.departmentId) {
          setDoctorForm(prev => ({ ...prev, departmentId: json.data[0].id }));
        }
      }
    } catch (_e) {
      console.error(_e);
    } finally {
      setLoadingDepts(false);
    }
  };

  const fetchDoctors = async () => {
    setLoadingDoctors(true);
    try {
      const res = await fetch("/api/doctors");
      const json = await res.json();
      if (json.success) setDoctors(json.data);
    } catch (_e) {
      console.error(_e);
    } finally {
      setLoadingDoctors(false);
    }
  };

  useEffect(() => {
    fetchDepartments();
    fetchDoctors();
  }, []);

  const handleAddDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingDoc(true);
    setApiMessage(null);

    try {
      const response = await fetch("/api/doctors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(doctorForm),
      });

      const json = await response.json();
      if (!response.ok || !json.success) {
        setApiMessage({ type: "error", text: json.message || "Failed to add doctor." });
      } else {
        setApiMessage({ type: "success", text: `Doctor ${doctorForm.name} successfully registered!` });
        setDoctorForm({
          name: "",
          email: "",
          specialty: "",
          departmentId: departments[0]?.id || "",
        });
        fetchDoctors();
      }
    } catch (err) {
      setApiMessage({ type: "error", text: "Connection error." });
    } finally {
      setSubmittingDoc(false);
    }
  };

  const handleOpenEditModal = (doc: Doctor) => {
    setEditingDoctor(doc);
    setEditForm({
      name: doc.user.name,
      email: doc.user.email,
      specialty: doc.specialty,
      departmentId: doc.department.id,
      isAvailable: doc.isAvailable,
    });
  };

  const handleSaveEditDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDoctor) return;

    setUpdatingDoc(true);
    setApiMessage(null);

    try {
      const response = await fetch("/api/doctors", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          doctorId: editingDoctor.id,
          ...editForm
        }),
      });

      const json = await response.json();
      if (!response.ok || !json.success) {
        setApiMessage({ type: "error", text: json.message || "Failed to update doctor profile." });
      } else {
        setApiMessage({ type: "success", text: `Doctor ${editForm.name} successfully updated!` });
        setEditingDoctor(null);
        fetchDoctors();
      }
    } catch (err) {
      setApiMessage({ type: "error", text: "Connection error." });
    } finally {
      setUpdatingDoc(false);
    }
  };

  const handleDeleteDoctor = async () => {
    if (!deletingDoctor) return;

    setDeletingDocId(deletingDoctor.id);
    setApiMessage(null);

    try {
      const response = await fetch(`/api/doctors?doctorId=${deletingDoctor.id}`, {
        method: "DELETE",
      });

      const json = await response.json();
      if (!response.ok || !json.success) {
        setApiMessage({ type: "error", text: json.message || "Failed to delete doctor account." });
      } else {
        setApiMessage({ type: "success", text: `Doctor ${deletingDoctor.user.name} was removed from the roster.` });
        setDeletingDoctor(null);
        fetchDoctors();
      }
    } catch (err) {
      setApiMessage({ type: "error", text: "Connection error." });
    } finally {
      setDeletingDocId("");
    }
  };

  const handleAddDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingDept(true);
    setApiMessage(null);

    try {
      const response = await fetch("/api/admin/departments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(deptForm),
      });

      const json = await response.json();
      if (!response.ok || !json.success) {
        setApiMessage({ type: "error", text: json.message || "Failed to add department." });
      } else {
        setApiMessage({ type: "success", text: `Department "${deptForm.name}" created!` });
        setDeptForm({ name: "", description: "" });
        fetchDepartments();
      }
    } catch (err) {
      setApiMessage({ type: "error", text: "Connection error." });
    } finally {
      setSubmittingDept(false);
    }
  };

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
        <div className="mb-8">
          <h1 className="text-heading-xl text-slate-800 font-extrabold flex items-center gap-2">
            Doctor & Department Roster Management
            <Stethoscope className="h-7 w-7 text-primary" />
          </h1>
          <p className="text-body-lg text-muted-foreground mt-1 font-medium">
            Pre-register medical consultants, manage specialty departments, and execute full roster CRUD operations.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          
          {/* LEFT: DOCTOR CARDS & ROSTER LISTING (7 Columns) */}
          <div className="lg:col-span-7 space-y-6">
            <div className="rounded-2xl border border-slate-200/50 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-heading-lg text-slate-800 font-extrabold">Hospital Doctor Directory</h2>
                  <p className="text-body-md text-slate-500 font-medium">Active practitioners available for clinic bookings.</p>
                </div>
                <button
                  onClick={fetchDoctors}
                  disabled={loadingDoctors}
                  className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 transition-colors"
                >
                  <RefreshCw className={`h-4 w-4 ${loadingDoctors ? "animate-spin" : ""}`} />
                </button>
              </div>

              {loadingDoctors ? (
                <div className="py-8 text-center text-body-md text-slate-400 font-semibold">Loading doctor directory...</div>
              ) : doctors.length === 0 ? (
                <div className="py-8 text-center text-body-md text-slate-400 font-medium bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
                  No doctors registered yet. Add a doctor using the form on the right.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4">
                  {doctors.map(doc => (
                    <div key={doc.id} className="rounded-xl border border-slate-200 p-4 bg-white hover:bg-slate-50/50 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
                      <div className="flex items-center gap-3">
                        <div className="h-12 w-12 rounded-full bg-teal-50 text-primary font-black text-heading-md flex items-center justify-center border border-teal-150 shrink-0">
                          {doc.user.name.charAt(0)}
                        </div>
                        <div>
                          <h3 className="text-body-md font-extrabold text-slate-800">{doc.user.name}</h3>
                          <p className="text-caption text-slate-500 font-semibold">{doc.user.email}</p>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="inline-flex rounded-md bg-teal-50 px-2 py-0.5 text-caption font-extrabold text-primary border border-teal-150">
                              {doc.specialty}
                            </span>
                            <span className="text-caption font-semibold text-slate-400">
                              &bull; {doc.department.name}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-center">
                        <span className={`inline-flex rounded-full px-2.5 py-0.5 text-caption font-bold border uppercase tracking-wider ${
                          doc.isAvailable ? "bg-teal-50 text-primary border-teal-150" : "bg-red-50 text-red-600 border-red-150"
                        }`}>
                          {doc.isAvailable ? "On Duty" : "Off Duty"}
                        </span>

                        <div className="flex items-center gap-1 ml-2">
                          <button
                            onClick={() => handleOpenEditModal(doc)}
                            className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-primary transition-colors"
                            title="Edit Doctor Profile"
                          >
                            <Edit className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => setDeletingDoctor(doc)}
                            className="p-2 rounded-xl border border-slate-200 text-slate-400 hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-colors"
                            title="Remove Doctor"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT: REGISTRATION FORMS (5 Columns) */}
          <div className="lg:col-span-5 space-y-6">
            
            {/* 1. PRE-REGISTER NEW DOCTOR FORM */}
            <div className="rounded-2xl border border-slate-200/50 bg-white p-6 shadow-sm">
              <h2 className="text-heading-md font-extrabold text-slate-800 mb-1 flex items-center gap-2">
                <Plus className="h-5 w-5 text-primary" />
                Pre-Register New Doctor
              </h2>
              <p className="text-caption text-slate-500 font-medium mb-6">
                Create doctor credentials & assign to department.
              </p>

              <form onSubmit={handleAddDoctor} className="space-y-4">
                <div>
                  <label className="flex items-center gap-2 text-caption font-bold text-slate-600 mb-1.5">
                    <User className="h-4 w-4 text-slate-400" />
                    Doctor Full Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Dr. Sarah Jenkins"
                    value={doctorForm.name}
                    onChange={(e) => setDoctorForm({ ...doctorForm, name: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-body-md focus:border-primary focus:outline-none bg-slate-50/40 font-semibold"
                  />
                </div>

                <div>
                  <label className="flex items-center gap-2 text-caption font-bold text-slate-600 mb-1.5">
                    <Mail className="h-4 w-4 text-slate-400" />
                    Email Address (Login ID)
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="doctor@hospital.com"
                    value={doctorForm.email}
                    onChange={(e) => setDoctorForm({ ...doctorForm, email: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-body-md focus:border-primary focus:outline-none bg-slate-50/40 font-semibold"
                  />
                </div>

                <div>
                  <label className="flex items-center gap-2 text-caption font-bold text-slate-600 mb-1.5">
                    <Award className="h-4 w-4 text-slate-400" />
                    Clinical Specialty
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Consultant Cardiologist"
                    value={doctorForm.specialty}
                    onChange={(e) => setDoctorForm({ ...doctorForm, specialty: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-body-md focus:border-primary focus:outline-none bg-slate-50/40 font-semibold"
                  />
                </div>

                <div>
                  <label className="flex items-center gap-2 text-caption font-bold text-slate-600 mb-1.5">
                    <Folder className="h-4 w-4 text-slate-400" />
                    Hospital Department
                  </label>
                  <select
                    value={doctorForm.departmentId}
                    onChange={(e) => setDoctorForm({ ...doctorForm, departmentId: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-body-md focus:border-primary focus:outline-none bg-slate-50/40 font-semibold"
                  >
                    {departments.map(dept => (
                      <option key={dept.id} value={dept.id}>{dept.name}</option>
                    ))}
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={submittingDoc || departments.length === 0}
                  className="w-full rounded-xl bg-primary py-3 text-caption font-bold text-white shadow-xs hover:bg-teal-800 transition-colors mt-2"
                >
                  {submittingDoc ? "Registering..." : "Add Doctor Profile"}
                </button>
              </form>
            </div>

            {/* 2. CREATE NEW DEPARTMENT FORM */}
            <div className="rounded-2xl border border-slate-200/50 bg-white p-6 shadow-sm">
              <h2 className="text-heading-md font-extrabold text-slate-800 mb-1 flex items-center gap-2">
                <FolderPlus className="h-5 w-5 text-primary" />
                Add Medical Department
              </h2>
              <p className="text-caption text-slate-500 font-medium mb-6">
                Create new clinical unit categories.
              </p>

              <form onSubmit={handleAddDepartment} className="space-y-4">
                <div>
                  <label className="block text-caption font-bold text-slate-600 mb-1.5">Department Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Neurology"
                    value={deptForm.name}
                    onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-body-md focus:border-primary focus:outline-none bg-slate-50/40 font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-caption font-bold text-slate-600 mb-1.5">Description (Optional)</label>
                  <textarea
                    rows={2}
                    placeholder="Clinical description..."
                    value={deptForm.description}
                    onChange={(e) => setDeptForm({ ...deptForm, description: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-4 py-2 text-body-md focus:border-primary focus:outline-none bg-slate-50/40 font-medium"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submittingDept}
                  className="w-full rounded-xl border border-slate-200 bg-white py-3 text-caption font-bold text-slate-700 shadow-xs hover:bg-slate-50 transition-colors"
                >
                  {submittingDept ? "Creating..." : "Create Department"}
                </button>
              </form>
            </div>

          </div>
        </div>

        {/* EDIT DOCTOR MODAL */}
        {editingDoctor && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4 fade-in">
            <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl border border-slate-200 relative">
              <button
                onClick={() => setEditingDoctor(null)}
                className="absolute top-4 right-4 text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>

              <h3 className="text-heading-md font-extrabold text-slate-800 mb-4 flex items-center gap-2">
                <Edit className="h-5 w-5 text-primary" />
                Edit Doctor Profile
              </h3>

              <form onSubmit={handleSaveEditDoctor} className="space-y-4">
                <div>
                  <label className="block text-caption font-bold text-slate-600 mb-1">Doctor Name</label>
                  <input
                    type="text"
                    required
                    value={editForm.name}
                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-body-md font-semibold bg-slate-50/40 focus:border-primary focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-caption font-bold text-slate-600 mb-1">Email Address</label>
                  <input
                    type="email"
                    required
                    value={editForm.email}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-body-md font-semibold bg-slate-50/40 focus:border-primary focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-caption font-bold text-slate-600 mb-1">Specialty</label>
                  <input
                    type="text"
                    required
                    value={editForm.specialty}
                    onChange={(e) => setEditForm({ ...editForm, specialty: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-body-md font-semibold bg-slate-50/40 focus:border-primary focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-caption font-bold text-slate-600 mb-1">Department</label>
                  <select
                    value={editForm.departmentId}
                    onChange={(e) => setEditForm({ ...editForm, departmentId: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-body-md font-semibold bg-slate-50/40 focus:border-primary focus:outline-none"
                  >
                    {departments.map(dept => (
                      <option key={dept.id} value={dept.id}>{dept.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-caption font-bold text-slate-600 mb-1">Duty Status</label>
                  <select
                    value={editForm.isAvailable ? "true" : "false"}
                    onChange={(e) => setEditForm({ ...editForm, isAvailable: e.target.value === "true" })}
                    className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-body-md font-semibold bg-slate-50/40 focus:border-primary focus:outline-none"
                  >
                    <option value="true">On Duty (Available)</option>
                    <option value="false">Off Duty (Unavailable)</option>
                  </select>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setEditingDoctor(null)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-caption font-bold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={updatingDoc}
                    className="rounded-xl bg-primary px-5 py-2 text-caption font-bold text-white shadow-xs hover:bg-teal-800"
                  >
                    {updatingDoc ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* DELETE DOCTOR CONFIRMATION MODAL */}
        {deletingDoctor && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4 fade-in">
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-200 relative text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600 mb-4 border border-red-100">
                <Trash2 className="h-7 w-7" />
              </div>

              <h3 className="text-heading-md font-extrabold text-slate-800">
                Remove Doctor Profile?
              </h3>
              <p className="text-body-md text-slate-500 font-medium mt-2">
                Are you sure you want to remove <span className="font-extrabold text-slate-800">{deletingDoctor.user.name}</span> ({deletingDoctor.specialty}) from the hospital directory?
              </p>

              <div className="flex items-center justify-center gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => setDeletingDoctor(null)}
                  className="flex-1 rounded-xl border border-slate-200 py-2.5 text-caption font-bold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleDeleteDoctor}
                  disabled={deletingDocId === deletingDoctor.id}
                  className="flex-1 rounded-xl bg-destructive py-2.5 text-caption font-bold text-white shadow-xs hover:bg-red-700 transition-colors"
                >
                  {deletingDocId === deletingDoctor.id ? "Deleting..." : "Confirm Delete"}
                </button>
              </div>
            </div>
          </div>
        )}

      </main>
    </div>
  );
}
