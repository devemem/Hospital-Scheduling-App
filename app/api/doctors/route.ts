import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { z } from "zod";
import { apiError, apiSuccess } from "@/lib/api-response";
import { logger } from "@/lib/logger";
import { normalizeToMidnight, TIME_SLOTS } from "../appointments/route";
import { sendDoctorUnavailableEmail, sendDoctorLeaveConfirmationEmail } from "@/lib/email";

// Validation schemas
const createDoctorSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Invalid email address"),
  specialty: z.string().min(1, "Specialty is required"),
  departmentId: z.string().min(1, "Department is required"),
});

const toggleAvailabilitySchema = z.object({
  isAvailable: z.boolean(),
  dateToBlock: z.string().optional(), // Date format YYYY-MM-DD
  reason: z.string().optional().default("Doctor unavailable"),
});

// 1. GET - Fetch doctors list for search, or departments
export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return apiError("UNAUTHORIZED");
    }

    const { searchParams } = new URL(req.url);
    const getDepartments = searchParams.get("departments") === "true";

    // Return departments list
    if (getDepartments) {
      const departments = await db.department.findMany({
        orderBy: { name: "asc" }
      });
      return apiSuccess(departments);
    }

    // Return doctors list with search and filters
    const search = searchParams.get("search") || "";
    const departmentId = searchParams.get("departmentId") || "";

    const doctors = await db.doctorProfile.findMany({
      where: {
        AND: [
          departmentId ? { departmentId } : {},
          search ? {
            OR: [
              { user: { name: { contains: search, mode: "insensitive" } } },
              { specialty: { contains: search, mode: "insensitive" } }
            ]
          } : {}
        ]
      },
      include: {
        user: {
          select: { name: true, email: true, image: true }
        },
        department: true
      },
      orderBy: {
        user: { name: "asc" }
      }
    });

    return apiSuccess(doctors);
  } catch (error) {
    logger.error("Error in doctors GET endpoint", error);
    return apiError("INTERNAL_ERROR");
  }
}

// 2. POST - Admin adds a Doctor (Doctors are pre-created)
export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== "ADMIN") {
      return apiError("FORBIDDEN", "Only administrators can add doctors.");
    }

    const body = await req.json();
    const parsed = createDoctorSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("BAD_REQUEST", parsed.error.issues[0]?.message);
    }

    const { name, email, specialty, departmentId } = parsed.data;
    const formattedEmail = email.toLowerCase().trim();

    // Check if user already exists
    let user = await db.user.findUnique({
      where: { email: formattedEmail }
    });

    if (user && user.role === "DOCTOR") {
      return apiError("CONFLICT", "A doctor with this email already exists.");
    }

    // If user exists as patient, upgrade them to doctor, otherwise create user
    if (user) {
      user = await db.user.update({
        where: { id: user.id },
        data: { role: "DOCTOR", name }
      });
    } else {
      user = await db.user.create({
        data: {
          email: formattedEmail,
          name,
          role: "DOCTOR"
        }
      });
    }

    // Check if doctor profile already exists (edge case)
    const existingProfile = await db.doctorProfile.findUnique({
      where: { userId: user.id }
    });

    if (existingProfile) {
      return apiSuccess(existingProfile);
    }

    const doctorProfile = await db.doctorProfile.create({
      data: {
        userId: user.id,
        specialty,
        departmentId,
        isAvailable: true
      }
    });

    logger.info(`Admin successfully created doctor profile for ${formattedEmail}`);
    return apiSuccess(doctorProfile, 217); // 217 Created or 201
  } catch (error) {
    logger.error("Error in doctors POST endpoint", error);
    return apiError("INTERNAL_ERROR");
  }
}

// 3. PUT - Doctor toggles general availability or blocks a specific date
export async function PUT(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== "DOCTOR") {
      return apiError("FORBIDDEN", "Only doctors can toggle availability.");
    }

    const body = await req.json();
    const parsed = toggleAvailabilitySchema.safeParse(body);
    if (!parsed.success) {
      return apiError("BAD_REQUEST", parsed.error.issues[0]?.message);
    }

    const { isAvailable, dateToBlock, reason } = parsed.data;
    const userId = session.user.id;

    // Fetch doctor profile
    const doctor = await db.doctorProfile.findUnique({
      where: { userId },
      include: { user: true }
    });

    if (!doctor) {
      return apiError("NOT_FOUND", "Doctor profile not found.");
    }

    // Update general availability toggle
    await db.doctorProfile.update({
      where: { id: doctor.id },
      data: { isAvailable }
    });

    const affectedPatients: string[] = [];

    // If marking as unavailable for a specific date, cancel all appointments and block slots
    if (dateToBlock) {
      const targetDate = normalizeToMidnight(dateToBlock);
      logger.info(`Doctor ${doctor.id} marking unavailable for date ${dateToBlock}. Cancelling existing appointments.`);

      // 1. Fetch all active appointments on that date
      const appointmentsToCancel = await db.appointment.findMany({
        where: {
          doctorId: doctor.id,
          date: targetDate,
          status: { in: ["PENDING", "CONFIRMED"] }
        },
        include: {
          patient: { include: { user: true } }
        }
      });

      // 2. Cancel them in database
      if (appointmentsToCancel.length > 0) {
        const appointmentIds = appointmentsToCancel.map(a => a.id);
        await db.appointment.updateMany({
          where: { id: { in: appointmentIds } },
          data: { status: "CANCELLED" }
        });

        // 3. Notify patients and log notifications
        const dateStrFormatted = targetDate.toLocaleDateString("en-US", {
          weekday: "long", year: "numeric", month: "long", day: "numeric"
        });

        for (const appt of appointmentsToCancel) {
          affectedPatients.push(appt.patient.user.name || "Patient");
          // Run email sending in background
          sendDoctorUnavailableEmail(
            appt.patient.userId,
            appt.patient.user.email || "",
            appt.patient.user.name || "Patient",
            doctor.user.name || "Doctor",
            dateStrFormatted,
            appt.timeSlot,
            reason
          );
        }
      }

      // 4. Create BlockedSlot records for all 16 slots on that date to prevent new bookings
      if (!isAvailable || dateToBlock) {
        const blockedSlotsData = TIME_SLOTS.map(slot => ({
          doctorId: doctor.id,
          date: targetDate,
          timeSlot: slot,
          reason: reason
        }));

        for (const slotData of blockedSlotsData) {
          await db.blockedSlot.upsert({
            where: {
              doctorId_date_timeSlot: {
                doctorId: slotData.doctorId,
                date: slotData.date,
                timeSlot: slotData.timeSlot
              }
            },
            update: { reason: slotData.reason },
            create: slotData
          });
        }

        // 5. Send confirmation email to the Doctor detailing their leave & affected appointments
        const dateStrFormatted = targetDate.toLocaleDateString("en-US", {
          weekday: "long", year: "numeric", month: "long", day: "numeric"
        });
        sendDoctorLeaveConfirmationEmail(
          doctor.userId,
          doctor.user.email || "gg.hub88@gmail.com",
          doctor.user.name || "Doctor",
          dateStrFormatted,
          reason,
          affectedPatients.length
        );
      }
    }

    logger.info(`Doctor ${doctor.id} availability updated. isAvailable: ${isAvailable}`);
    return apiSuccess({
      isAvailable,
      dateBlocked: dateToBlock || null,
      cancelledCount: affectedPatients.length,
      notifiedPatients: affectedPatients
    });
  } catch (error) {
    logger.error("Error in doctors PUT endpoint", error);
    return apiError("INTERNAL_ERROR");
  }
}

// 4. PATCH - Admin updates Doctor Profile details
export async function PATCH(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== "ADMIN") {
      return apiError("FORBIDDEN", "Only administrators can edit doctor profiles.");
    }

    const body = await req.json();
    const { doctorId, name, email, specialty, departmentId, isAvailable } = body;

    if (!doctorId) {
      return apiError("BAD_REQUEST", "Doctor ID is required.");
    }

    const doctor = await db.doctorProfile.findUnique({
      where: { id: doctorId },
      include: { user: true }
    });

    if (!doctor) {
      return apiError("NOT_FOUND", "Doctor profile not found.");
    }

    // Update Doctor Profile
    const updatedDoctor = await db.doctorProfile.update({
      where: { id: doctorId },
      data: {
        specialty: specialty || doctor.specialty,
        departmentId: departmentId || doctor.departmentId,
        isAvailable: typeof isAvailable === "boolean" ? isAvailable : doctor.isAvailable,
      },
      include: { user: true, department: true }
    });

    // Update User Name and Email if provided
    if (name || email) {
      await db.user.update({
        where: { id: doctor.userId },
        data: {
          name: name || doctor.user.name,
          email: email ? email.toLowerCase().trim() : doctor.user.email,
        }
      });
    }

    logger.info(`Admin updated Doctor profile ID ${doctorId}`);
    return apiSuccess(updatedDoctor);
  } catch (error) {
    logger.error("Error in doctors PATCH endpoint", error);
    return apiError("INTERNAL_ERROR");
  }
}

// 5. DELETE - Admin deletes a Doctor Profile
export async function DELETE(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== "ADMIN") {
      return apiError("FORBIDDEN", "Only administrators can delete doctor profiles.");
    }

    const { searchParams } = new URL(req.url);
    const doctorId = searchParams.get("doctorId");

    if (!doctorId) {
      return apiError("BAD_REQUEST", "Doctor ID is required.");
    }

    const doctor = await db.doctorProfile.findUnique({
      where: { id: doctorId },
    });

    if (!doctor) {
      return apiError("NOT_FOUND", "Doctor profile not found.");
    }

    // Delete user (Prisma cascade delete removes profile & appointments)
    await db.user.delete({
      where: { id: doctor.userId }
    });

    logger.info(`Admin deleted Doctor profile ID ${doctorId}`);
    return apiSuccess({ deleted: true, doctorId });
  } catch (error) {
    logger.error("Error in doctors DELETE endpoint", error);
    return apiError("INTERNAL_ERROR");
  }
}
