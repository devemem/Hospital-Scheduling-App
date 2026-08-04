import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { z } from "zod";
import { apiError, apiSuccess } from "@/lib/api-response";
import { logger } from "@/lib/logger";
import { sendBookingConfirmationEmail, sendCancellationEmail, sendDoctorNewBookingNotificationEmail } from "@/lib/email";

// Predefined slots: 8:00 AM to 5:00 PM (excluding 12:00 PM - 1:00 PM for lunch)
// Each slot represents 20 mins consultation + 10 mins buffer (30 mins step)
export const TIME_SLOTS = [
  "08:00", "08:30", "09:00", "09:30", "10:00", "10:30", "11:00", "11:30",
  "13:00", "13:30", "14:00", "14:30", "15:00", "15:30", "16:00", "16:30"
];

// Helper to normalize date to midnight UTC
export function normalizeToMidnight(dateVal: Date | string): Date {
  const d = new Date(dateVal);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0));
}

// 1. GET - Fetch appointments history OR check doctor availability slots
export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return apiError("UNAUTHORIZED");
    }

    const { searchParams } = new URL(req.url);
    const doctorId = searchParams.get("doctorId");
    const dateStr = searchParams.get("date");

    const departmentIdQuery = searchParams.get("departmentId");

    // Case A1: Querying aggregated availability slots for a department on a specific date
    if (departmentIdQuery && dateStr) {
      const targetDate = normalizeToMidnight(dateStr);
      
      const doctors = await db.doctorProfile.findMany({
        where: { departmentId: departmentIdQuery, isAvailable: true },
        include: { user: true }
      });

      if (doctors.length === 0) {
        const slots = TIME_SLOTS.map(slot => ({
          timeSlot: slot,
          available: false,
          reason: "No on-duty doctors in this department"
        }));
        return apiSuccess({ slots, availableDoctorCount: 0 });
      }

      const doctorIds = doctors.map(d => d.id);

      const booked = await db.appointment.findMany({
        where: {
          doctorId: { in: doctorIds },
          date: targetDate,
          status: { not: "CANCELLED" }
        },
        select: { doctorId: true, timeSlot: true }
      });

      const blocked = await db.blockedSlot.findMany({
        where: {
          doctorId: { in: doctorIds },
          date: targetDate
        },
        select: { doctorId: true, timeSlot: true }
      });

      const doctorUnavailableMap = new Map<string, Set<string>>();
      doctorIds.forEach(id => doctorUnavailableMap.set(id, new Set()));

      booked.forEach(b => doctorUnavailableMap.get(b.doctorId)?.add(b.timeSlot));
      blocked.forEach(b => doctorUnavailableMap.get(b.doctorId)?.add(b.timeSlot));

      const now = new Date();
      const isToday = normalizeToMidnight(now).getTime() === targetDate.getTime();

      const slots = TIME_SLOTS.map(slot => {
        let freeDoctorCount = 0;
        doctorIds.forEach(docId => {
          const unavail = doctorUnavailableMap.get(docId);
          if (!unavail?.has(slot)) {
            freeDoctorCount++;
          }
        });

        let available = freeDoctorCount > 0;
        let reason = available ? "" : "All doctors booked";

        if (available && isToday) {
          const [hours, minutes] = slot.split(":").map(Number);
          const slotTime = new Date();
          slotTime.setHours(hours, minutes, 0, 0);
          if (slotTime.getTime() <= now.getTime()) {
            available = false;
            reason = "Time elapsed";
          }
        }

        return { timeSlot: slot, available, reason, freeDoctorCount };
      });

      return apiSuccess({ slots, availableDoctorCount: doctors.length });
    }

    // Case A2: Querying availability slots for a specific doctor on a specific date
    if (doctorId && dateStr) {
      const targetDate = normalizeToMidnight(dateStr);
      
      // Fetch doctor availability status
      const doctor = await db.doctorProfile.findUnique({
        where: { id: doctorId },
        include: { user: true }
      });

      if (!doctor) {
        return apiError("NOT_FOUND", "Doctor not found.");
      }

      if (!doctor.isAvailable) {
        // Doctor is completely unavailable, return all slots as booked/unavailable
        const slots = TIME_SLOTS.map(slot => ({
          timeSlot: slot,
          available: false,
          reason: "Doctor marked unavailable"
        }));
        return apiSuccess({ slots });
      }

      // Fetch booked appointments for doctor on targetDate (excluding cancelled ones)
      const booked = await db.appointment.findMany({
        where: {
          doctorId,
          date: targetDate,
          status: { not: "CANCELLED" }
        },
        select: { timeSlot: true }
      });

      // Fetch blocked slots (specific breaks or unavailability set by doctor)
      const blocked = await db.blockedSlot.findMany({
        where: {
          doctorId,
          date: targetDate
        },
        select: { timeSlot: true, reason: true }
      });

      const bookedSet = new Set(booked.map(b => b.timeSlot));
      const blockedMap = new Map(blocked.map(b => [b.timeSlot, b.reason || "Blocked"]));

      const now = new Date();
      const isToday = normalizeToMidnight(now).getTime() === targetDate.getTime();

      const slots = TIME_SLOTS.map(slot => {
        let available = true;
        let reason = "";

        if (bookedSet.has(slot)) {
          available = false;
          reason = "Already Booked";
        } else if (blockedMap.has(slot)) {
          available = false;
          reason = blockedMap.get(slot) || "Blocked";
        }

        // If checking for today, prevent booking past slots
        if (available && isToday) {
          const [hours, minutes] = slot.split(":").map(Number);
          const slotTime = new Date();
          slotTime.setHours(hours, minutes, 0, 0);
          if (slotTime.getTime() <= now.getTime()) {
            available = false;
            reason = "Time elapsed";
          }
        }

        return { timeSlot: slot, available, reason };
      });

      return apiSuccess({ slots, doctorName: doctor.user.name });
    }

    // Case B: Listing appointments history based on role
    const role = session.user.role;
    const userId = session.user.id;

    if (role === "PATIENT") {
      const patient = await db.patientProfile.findUnique({
        where: { userId }
      });

      if (!patient) {
        return apiSuccess([]); // Patient hasn't finished onboarding yet
      }

      const appointments = await db.appointment.findMany({
        where: { patientId: patient.id },
        include: {
          doctor: {
            include: { user: true, department: true }
          }
        },
        orderBy: [
          { date: "desc" },
          { timeSlot: "desc" }
        ]
      });

      return apiSuccess(appointments);
    } 
    
    if (role === "DOCTOR") {
      const doctor = await db.doctorProfile.findUnique({
        where: { userId }
      });

      if (!doctor) {
        return apiError("NOT_FOUND", "Doctor profile not found.");
      }

      const dateFilter = searchParams.get("viewDate");
      const weekStartFilter = searchParams.get("weekStartDate");
      
      let dateCondition: { gte?: Date; lte?: Date } | Date;
      if (weekStartFilter) {
        const start = normalizeToMidnight(weekStartFilter);
        const end = new Date(start);
        end.setDate(start.getDate() + 6);
        dateCondition = {
          gte: start,
          lte: end
        };
      } else {
        dateCondition = dateFilter ? normalizeToMidnight(dateFilter) : normalizeToMidnight(new Date());
      }

      const appointments = await db.appointment.findMany({
        where: {
          doctorId: doctor.id,
          date: dateCondition,
        },
        include: {
          patient: {
            include: { user: true }
          }
        },
        orderBy: { timeSlot: "asc" }
      });

      return apiSuccess(appointments);
    }

    if (role === "ADMIN") {
      const appointments = await db.appointment.findMany({
        include: {
          patient: { include: { user: true } },
          doctor: { include: { user: true, department: true } }
        },
        orderBy: [
          { date: "desc" },
          { timeSlot: "desc" }
        ],
        take: 100 // Cap at 100 recent ones for performance
      });
      return apiSuccess(appointments);
    }

    return apiError("FORBIDDEN");
  } catch (error) {
    logger.error("Error in appointments GET endpoint", error);
    return apiError("INTERNAL_ERROR");
  }
}

// Validation schemas for POST / PATCH / PUT
const bookSchema = z.object({
  doctorId: z.string().optional(),
  departmentId: z.string().optional(),
  autoMatch: z.boolean().optional().default(false),
  date: z.string().transform((val) => normalizeToMidnight(val)),
  timeSlot: z.string().refine(val => TIME_SLOTS.includes(val), "Invalid time slot"),
  type: z.enum(["IN_PERSON", "VIRTUAL"]),
  urgency: z.enum(["NORMAL", "URGENT"]),
  reason: z.string().optional(),
});

const cancelSchema = z.object({
  appointmentId: z.string().min(1),
  reason: z.string().optional().default("Patient choice"),
});

const seenSchema = z.object({
  appointmentId: z.string().min(1),
  status: z.enum(["COMPLETED", "NO_SHOW"]),
});

// 2. POST - Book an Appointment
export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return apiError("UNAUTHORIZED");
    }

    if (session.user.role !== "PATIENT") {
      return apiError("FORBIDDEN", "Only patients can book appointments.");
    }

    const body = await req.json();
    const parsed = bookSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("BAD_REQUEST", parsed.error.issues[0]?.message);
    }

    const { departmentId, autoMatch, date, timeSlot, type, urgency, reason } = parsed.data;
    let doctorId = parsed.data.doctorId;
    const userId = session.user.id;

    // Get patient profile
    const patient = await db.patientProfile.findUnique({
      where: { userId },
      include: { user: true }
    });

    if (!patient) {
      return apiError("FORBIDDEN", "Please complete your medical onboarding profile first.");
    }

    // Smart Auto-Match Load-Balanced Routing: if autoMatch is true or doctorId is omitted
    if (autoMatch || (!doctorId && departmentId)) {
      if (!departmentId) {
        return apiError("BAD_REQUEST", "Please select a department for Smart Auto-Match booking.");
      }

      // 1. Fetch on-duty doctors in department
      const onDutyDoctors = await db.doctorProfile.findMany({
        where: { departmentId, isAvailable: true },
        include: { user: true, department: true }
      });

      if (onDutyDoctors.length === 0) {
        return apiError("NOT_FOUND", "No on-duty doctors currently available in this department.");
      }

      // 2. Filter doctors who have timeSlot free on date
      const doctorIds = onDutyDoctors.map(d => d.id);

      const bookedDocs = await db.appointment.findMany({
        where: {
          doctorId: { in: doctorIds },
          date,
          timeSlot,
          status: { not: "CANCELLED" }
        },
        select: { doctorId: true }
      });

      const blockedDocs = await db.blockedSlot.findMany({
        where: {
          doctorId: { in: doctorIds },
          date,
          timeSlot
        },
        select: { doctorId: true }
      });

      const busyDoctorIds = new Set([
        ...bookedDocs.map(b => b.doctorId),
        ...blockedDocs.map(b => b.doctorId)
      ]);

      const eligibleDoctors = onDutyDoctors.filter(d => !busyDoctorIds.has(d.id));

      if (eligibleDoctors.length === 0) {
        return apiError("CONFLICT", "All doctors in this department are booked at this time slot. Please pick another time slot.");
      }

      // 3. Workload Load-Balancing: Count total bookings for each eligible doctor on target date
      const doctorLoads = await Promise.all(
        eligibleDoctors.map(async (doc) => {
          const count = await db.appointment.count({
            where: { doctorId: doc.id, date, status: { not: "CANCELLED" } }
          });
          return { doctor: doc, count };
        })
      );

      // Sort ascending by booking count (fewest bookings first for workload balance)
      doctorLoads.sort((a, b) => a.count - b.count);
      const chosenDoctor = doctorLoads[0].doctor;
      doctorId = chosenDoctor.id;
    }

    if (!doctorId) {
      return apiError("BAD_REQUEST", "Doctor selection or department is required.");
    }

    // Get doctor profile
    const doctor = await db.doctorProfile.findUnique({
      where: { id: doctorId },
      include: { user: true }
    });

    if (!doctor) {
      return apiError("NOT_FOUND", "Selected doctor does not exist.");
    }

    if (!doctor.isAvailable) {
      return apiError("CONFLICT", "This doctor is marked as unavailable today.");
    }

    // Smart Validation: Double booking check (Prisma unique constraint handles this, but we query proactively for user-friendly error)
    const existingBooking = await db.appointment.findFirst({
      where: {
        doctorId,
        date,
        timeSlot,
        status: { not: "CANCELLED" }
      }
    });

    if (existingBooking) {
      return apiError("CONFLICT", "This slot has already been booked. Please pick another time.");
    }

    // Check if slot is blocked by doctor
    const isBlocked = await db.blockedSlot.findFirst({
      where: { doctorId, date, timeSlot }
    });

    if (isBlocked) {
      return apiError("CONFLICT", "This time slot is blocked by the doctor.");
    }

    // Smart Validation: Urgency Triage Abuse Control (1 active urgent booking per week)
    if (urgency === "URGENT") {
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

      const recentUrgent = await db.appointment.findFirst({
        where: {
          patientId: patient.id,
          urgency: "URGENT",
          createdAt: { gte: sevenDaysAgo },
          status: { in: ["PENDING", "CONFIRMED"] }
        }
      });

      if (recentUrgent) {
        return apiError("URGENCY_LIMIT", "You have already scheduled an urgent appointment in the last 7 days. Please book a normal appointment or contact emergency services.");
      }
    }

    // Create the appointment
    const appointment = await db.appointment.create({
      data: {
        patientId: patient.id,
        doctorId,
        date,
        timeSlot,
        type,
        urgency,
        reason: reason || "General Consultation Request",
        status: "CONFIRMED", // Auto-confirm bookings in our workflow
      }
    });

    logger.info(`Appointment booked successfully: ID ${appointment.id} for patient ${patient.id} with doctor ${doctorId}`);

    // Send automated email notifications (Runs async in background, error caught inside method)
    const dateStrFormatted = date.toLocaleDateString("en-US", {
      weekday: "long", year: "numeric", month: "long", day: "numeric"
    });
    
    // 1. Send confirmation copy to Patient
    sendBookingConfirmationEmail(
      patient.userId,
      patient.user.email || "",
      patient.user.name || "Patient",
      doctor.user.name || "Doctor",
      dateStrFormatted,
      timeSlot,
      type
    );

    // 2. Send appointment notification copy to assigned Doctor
    sendDoctorNewBookingNotificationEmail(
      doctor.userId,
      doctor.user.email || "gg.hub88@gmail.com",
      doctor.user.name || "Doctor",
      patient.user.name || "Patient",
      dateStrFormatted,
      timeSlot,
      type,
      urgency,
      reason
    );

    return apiSuccess(appointment);
  } catch (error) {
    logger.error("Error in appointments POST endpoint", error);
    return apiError("INTERNAL_ERROR");
  }
}

// 3. PATCH - Cancel an Appointment
export async function PATCH(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return apiError("UNAUTHORIZED");
    }

    const body = await req.json();
    const parsed = cancelSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("BAD_REQUEST", parsed.error.issues[0]?.message);
    }

    const { appointmentId, reason } = parsed.data;

    // Fetch the appointment
    const appointment = await db.appointment.findUnique({
      where: { id: appointmentId },
      include: {
        patient: { include: { user: true } },
        doctor: { include: { user: true } }
      }
    });

    if (!appointment) {
      return apiError("NOT_FOUND", "Appointment not found.");
    }

    // Access control: Only patients, their doctor, or admins can cancel
    const userId = session.user.id;
    const isPatient = appointment.patient.userId === userId;
    const isDoctor = appointment.doctor.userId === userId;
    const isAdmin = session.user.role === "ADMIN";

    if (!isPatient && !isDoctor && !isAdmin) {
      return apiError("FORBIDDEN", "You do not have permission to cancel this appointment.");
    }

    if (appointment.status === "CANCELLED") {
      return apiError("BAD_REQUEST", "Appointment is already cancelled.");
    }

    // Cancel appointment
    const updated = await db.appointment.update({
      where: { id: appointmentId },
      data: { status: "CANCELLED" }
    });

    logger.info(`Appointment ${appointmentId} was cancelled by ${session.user.role}`);

    // Notify other party via email
    const dateStrFormatted = appointment.date.toLocaleDateString("en-US", {
      weekday: "long", year: "numeric", month: "long", day: "numeric"
    });

    if (isPatient) {
      // Notify Doctor
      sendCancellationEmail(
        appointment.doctor.userId,
        appointment.doctor.user.email || "",
        appointment.doctor.user.name || "Doctor",
        appointment.patient.user.name || "Patient",
        dateStrFormatted,
        appointment.timeSlot,
        "Patient",
        reason
      );
    } else {
      // Notify Patient (Cancelled by Doctor or Admin)
      const actor = isDoctor ? "Doctor" : "Hospital Administration";
      sendCancellationEmail(
        appointment.patient.userId,
        appointment.patient.user.email || "",
        appointment.patient.user.name || "Patient",
        appointment.doctor.user.name || "Doctor",
        dateStrFormatted,
        appointment.timeSlot,
        actor,
        reason
      );
    }

    return apiSuccess(updated);
  } catch (error) {
    logger.error("Error in appointments PATCH endpoint", error);
    return apiError("INTERNAL_ERROR");
  }
}

// 4. PUT - Doctor check-in: mark patient as SEEN/COMPLETED or NO-SHOW
export async function PUT(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return apiError("UNAUTHORIZED");
    }

    if (session.user.role !== "DOCTOR") {
      return apiError("FORBIDDEN", "Only doctors can update check-in status.");
    }

    const body = await req.json();
    const parsed = seenSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("BAD_REQUEST", parsed.error.issues[0]?.message);
    }

    const { appointmentId, status } = parsed.data;

    // Get doctor profile
    const doctor = await db.doctorProfile.findUnique({
      where: { userId: session.user.id }
    });

    if (!doctor) {
      return apiError("NOT_FOUND", "Doctor profile not found.");
    }

    // Verify appointment belongs to this doctor
    const appointment = await db.appointment.findUnique({
      where: { id: appointmentId }
    });

    if (!appointment || appointment.doctorId !== doctor.id) {
      return apiError("FORBIDDEN", "You cannot modify appointments for other doctors.");
    }

    if (appointment.status !== "CONFIRMED" && appointment.status !== "PENDING") {
      return apiError("BAD_REQUEST", "Only scheduled appointments can be marked seen.");
    }

    // Mark as completed/seen or no_show
    const updated = await db.appointment.update({
      where: { id: appointmentId },
      data: {
        status,
        checkInTime: status === "COMPLETED" ? new Date() : null // Log actual seen timestamp
      }
    });

    logger.info(`Doctor checked-in/completed appointment ${appointmentId} as ${status}`);
    return apiSuccess(updated);
  } catch (error) {
    logger.error("Error in appointments PUT endpoint", error);
    return apiError("INTERNAL_ERROR");
  }
}
