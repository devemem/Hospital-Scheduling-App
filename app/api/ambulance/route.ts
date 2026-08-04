import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { z } from "zod";
import { apiError, apiSuccess } from "@/lib/api-response";
import { logger } from "@/lib/logger";
import { sendEmergencyAmbulanceAdminAlertEmail } from "@/lib/email";

const ambulanceSchema = z.object({
  pickupAddress: z.string().min(5, "Pickup address is too short"),
  notes: z.string().optional().default(""),
});

const updateStatusSchema = z.object({
  bookingId: z.string().min(1),
  status: z.enum(["PENDING", "DISPATCHED", "COMPLETED", "CANCELLED"]),
});

// 1. GET - Fetch ambulance bookings
export async function GET(_req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return apiError("UNAUTHORIZED");
    }

    const role = session.user.role;
    const userId = session.user.id;

    if (role === "PATIENT") {
      const patient = await db.patientProfile.findUnique({
        where: { userId }
      });

      if (!patient) {
        return apiSuccess([]);
      }

      const bookings = await db.ambulanceBooking.findMany({
        where: { patientId: patient.id },
        orderBy: { requestTime: "desc" }
      });

      return apiSuccess(bookings);
    }

    if (role === "ADMIN") {
      const bookings = await db.ambulanceBooking.findMany({
        include: {
          patient: {
            include: { user: true }
          }
        },
        orderBy: { requestTime: "desc" }
      });

      return apiSuccess(bookings);
    }

    return apiError("FORBIDDEN", "Only patients or admins can access ambulance bookings.");
  } catch (error) {
    logger.error("Error in ambulance GET endpoint", error);
    return apiError("INTERNAL_ERROR");
  }
}

// 2. POST - Book an ambulance (Patient only)
export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return apiError("UNAUTHORIZED");
    }

    if (session.user.role !== "PATIENT") {
      return apiError("FORBIDDEN", "Only patients can book ambulances.");
    }

    const body = await req.json();
    const parsed = ambulanceSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("BAD_REQUEST", parsed.error.issues[0]?.message);
    }

    const { pickupAddress, notes } = parsed.data;
    const userId = session.user.id;

    // Get patient profile
    const patient = await db.patientProfile.findUnique({
      where: { userId },
      include: { user: true }
    });

    if (!patient) {
      return apiError("FORBIDDEN", "Please complete your medical onboarding profile first.");
    }

    // Create booking
    const booking = await db.ambulanceBooking.create({
      data: {
        patientId: patient.id,
        pickupAddress,
        notes,
        status: "PENDING"
      }
    });

    logger.info(`Ambulance requested by patient ${patient.id} to address: ${pickupAddress}`);

    // Fetch Admin user for notification ID, falling back to system admin
    const adminEmail = process.env.ADMIN_EMAIL || "adebayoalameen88@gmail.com";
    const adminUser = await db.user.findFirst({
      where: { OR: [{ email: adminEmail }, { role: "ADMIN" }] }
    });

    // Send immediate email alert to Admin
    sendEmergencyAmbulanceAdminAlertEmail(
      adminUser?.id || userId,
      patient.user.name || "Patient",
      patient.phone || "N/A",
      pickupAddress,
      notes
    );

    return apiSuccess(booking);
  } catch (error) {
    logger.error("Error in ambulance POST endpoint", error);
    return apiError("INTERNAL_ERROR");
  }
}

// 3. PATCH - Update dispatch status (Admin only)
export async function PATCH(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== "ADMIN") {
      return apiError("FORBIDDEN", "Only admins can update ambulance status.");
    }

    const body = await req.json();
    const parsed = updateStatusSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("BAD_REQUEST", parsed.error.issues[0]?.message);
    }

    const { bookingId, status } = parsed.data;

    const booking = await db.ambulanceBooking.findUnique({
      where: { id: bookingId }
    });

    if (!booking) {
      return apiError("NOT_FOUND", "Ambulance booking not found.");
    }

    const updated = await db.ambulanceBooking.update({
      where: { id: bookingId },
      data: { status }
    });

    logger.info(`Ambulance booking ${bookingId} status updated to ${status} by admin.`);
    return apiSuccess(updated);
  } catch (error) {
    logger.error("Error in ambulance PATCH endpoint", error);
    return apiError("INTERNAL_ERROR");
  }
}
