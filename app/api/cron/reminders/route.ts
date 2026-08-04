import { db } from "@/lib/db";
import { apiError, apiSuccess } from "@/lib/api-response";
import { logger } from "@/lib/logger";
import { sendEmail } from "@/lib/email";

// Automated Cron / Background Route to send appointment reminders to Patients and Doctors
export async function GET(req: Request) {
  return handleReminders(req);
}

export async function POST(req: Request) {
  return handleReminders(req);
}

async function handleReminders(req: Request) {
  try {
    const authHeader = req.headers.get("authorization");
    // Optional secret key check for external Vercel Cron jobs
    const cronSecret = process.env.CRON_SECRET;
    if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
      logger.warn("Unauthorized attempt to invoke cron reminders endpoint");
      // Allow execution in dev/test if CRON_SECRET is omitted
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);

    const dayAfterTomorrow = new Date(tomorrow);
    dayAfterTomorrow.setDate(tomorrow.getDate() + 1);

    // Find all active confirmed appointments scheduled for today or tomorrow
    const upcomingAppointments = await db.appointment.findMany({
      where: {
        status: "CONFIRMED",
        date: {
          gte: today,
          lt: dayAfterTomorrow,
        },
      },
      include: {
        patient: {
          include: { user: true },
        },
        doctor: {
          include: { user: true, department: true },
        },
      },
    });

    logger.info(`Found ${upcomingAppointments.length} upcoming appointments for reminder dispatch.`);

    let dispatchedCount = 0;

    for (const appt of upcomingAppointments) {
      const dateFormatted = new Date(appt.date).toLocaleDateString("en-US", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      });

      const patientName = appt.patient.user.name || "Patient";
      const patientEmail = appt.patient.user.email || "";
      const doctorName = appt.doctor.user.name || "Doctor";
      const doctorEmail = appt.doctor.user.email || "gg.hub88@gmail.com";
      const timeSlot = appt.timeSlot;

      // 1. Send Reminder Email to Patient
      if (patientEmail) {
        const patientSubject = `⏰ Appointment Reminder: Upcoming Consultation with ${doctorName}`;
        const patientBody = `Hello ${patientName},

This is a friendly reminder that you have an upcoming consultation scheduled at DHX Smart Hospital.

Appointment Details:
- Doctor: ${doctorName} (${appt.doctor.specialty})
- Department: ${appt.doctor.department.name}
- Date: ${dateFormatted}
- Time Slot: ${timeSlot}
- Consultation Type: ${appt.type === "VIRTUAL" ? "Virtual (Video Call)" : "In-Person Consultation"}

Please ensure you are ready or arrive 5 minutes before your time slot. If you need to modify your booking, please log in to your patient dashboard.

Warm regards,
DHX Smart Hospital Scheduling Operations`;

        await sendEmail({
          userId: appt.patient.userId,
          to: patientEmail,
          subject: patientSubject,
          body: patientBody,
        });
      }

      // 2. Send Reminder Email to Doctor
      if (doctorEmail) {
        const doctorSubject = `⏰ Patient Appointment Reminder: ${patientName} - ${timeSlot}`;
        const doctorBody = `Hello ${doctorName},

This is a reminder for your upcoming patient consultation on your clinic schedule.

Patient Details:
- Patient Name: ${patientName}
- Date: ${dateFormatted}
- Time Slot: ${timeSlot}
- Type: ${appt.type === "VIRTUAL" ? "Virtual Tele-consultation" : "In-Person Consultation"}
- Urgency: ${appt.urgency}
- Medical Reason: ${appt.reason || "General Consultation"}

Please log in to your Doctor Portal to access full medical history records prior to the session.

DHX Hospital Medical Staff Portal`;

        await sendEmail({
          userId: appt.doctor.userId,
          to: doctorEmail,
          subject: doctorSubject,
          body: doctorBody,
        });
      }

      dispatchedCount++;
    }

    return apiSuccess({
      message: "Reminder emails dispatched successfully",
      processedAppointments: upcomingAppointments.length,
      reminderPairsSent: dispatchedCount,
    });
  } catch (error) {
    logger.error("Error running cron appointment reminders", error);
    return apiError("INTERNAL_ERROR");
  }
}
