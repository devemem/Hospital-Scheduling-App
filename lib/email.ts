import nodemailer from "nodemailer";
import { db } from "./db";
import { logger } from "./logger";

// Create nodemailer transporter using environment variables
const createTransporter = () => {
  const host = process.env.SMTP_HOST;
  const port = process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT) : 465;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  // Check if we are using mock settings
  if (!host || user === "mock-smtp-user" || !user || !pass) {
    logger.warn("SMTP settings are using mock placeholders. Emails will be logged to terminal.");
    return null;
  }

  const isSecure = port === 465;

  return nodemailer.createTransport({
    host,
    port,
    secure: isSecure, // true for 465, false for other ports
    auth: {
      user,
      pass,
    },
    connectionTimeout: 10000, // 10s connection timeout
    greetingTimeout: 10000,   // 10s greeting timeout
    socketTimeout: 15000,     // 15s socket timeout
    tls: {
      rejectUnauthorized: false, // Prevents certificate handshake blocks
    },
  });
};

interface EmailOptions {
  userId: string;
  to: string;
  subject: string;
  body: string;
}

export async function sendEmail({ userId, to, subject, body }: EmailOptions) {
  logger.info(`Attempting to send email to ${to}: ${subject}`);
  let status = "SENT";
  const activeTransporter = createTransporter();
  
  // Cleanly extract email address for RFC 5321 compliance
  const rawFrom = process.env.SMTP_FROM || process.env.SMTP_USER || "appointments@hospital.com";
  const match = rawFrom.match(/<([^>]+)>/);
  const cleanEmail = match ? match[1] : rawFrom.replace(/[\"\\]/g, "").trim();

  const fromSender = {
    name: "DHX Smart Hospital",
    address: cleanEmail,
  };

  try {
    if (activeTransporter) {
      await activeTransporter.sendMail({
        from: fromSender,
        to,
        subject,
        text: body,
        html: `
          <div style="font-family: sans-serif; padding: 20px; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; rounded: 8px;">
            <h2 style="color: #0f766e; margin-top: 0;">DHX Smart Hospital</h2>
            <hr style="border: 0; border-top: 1px solid #e2e8f0; margin-bottom: 20px;" />
            <div style="font-size: 16px; line-height: 1.5; color: #1e293b;">
              ${body.replace(/\n/g, "<br />")}
            </div>
            <hr style="border: 0; border-top: 1px solid #e2e8f0; margin-top: 30px; margin-bottom: 10px;" />
            <p style="font-size: 12px; color: #64748b; text-align: center; margin: 0;">
              This is an automated message from the DHX Smart Appointment Scheduling System. Please do not reply.
            </p>
          </div>
        `,
      });
      logger.info(`Email sent successfully to ${to}`);
    } else {
      // Mock email delivery log
      logger.info(`[MOCK EMAIL SENT]
To: ${to}
Subject: ${subject}
Body:
${body}`);
      status = "SENT_MOCK";
    }
  } catch (error) {
    logger.error(`Failed to send email to ${to}`, error);
    status = "FAILED";
  }

  // Log notification in database for admin audit (with automatic reconnect retry)
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      await db.notification.create({
        data: {
          userId,
          message: `Subject: ${subject} | Body: ${body.substring(0, 150)}...`,
          type: "EMAIL",
          status,
        },
      });
      break; // Succeeded
    } catch (dbErr) {
      if (attempt === 2) {
        logger.error("Failed to save notification record to database after retry", dbErr);
      } else {
        // Small 300ms pause before retrying on dropped connection
        await new Promise((r) => setTimeout(r, 300));
      }
    }
  }
}

// Helper methods for specific notifications
export async function sendBookingConfirmationEmail(
  userId: string,
  userEmail: string,
  userName: string,
  doctorName: string,
  dateStr: string,
  timeSlot: string,
  type: string
) {
  const subject = "Appointment Booking Confirmed";
  const body = `Hello ${userName},

Your appointment has been successfully booked at DHX Smart Hospital.

Details:
- Doctor: ${doctorName}
- Date: ${dateStr}
- Time Slot: ${timeSlot} (Includes 20 minutes consultation + 10 minutes buffer)
- Type: ${type === "VIRTUAL" ? "Virtual (Video Call)" : "In-Person Consultation"}

Thank you,
DHX Hospital Administration`;

  await sendEmail({ userId, to: userEmail, subject, body });
}

export async function sendBookingReminderEmail(
  userId: string,
  userEmail: string,
  userName: string,
  doctorName: string,
  dateStr: string,
  timeSlot: string
) {
  const subject = "Reminder: Upcoming Appointment Tomorrow";
  const body = `Hello ${userName},

This is a friendly reminder that you have an upcoming appointment scheduled at DHX Smart Hospital.

Details:
- Doctor: ${doctorName}
- Date: ${dateStr}
- Time Slot: ${timeSlot}

Please ensure you arrive 5 minutes before your scheduled slot. If you need to reschedule or cancel, please do so through your dashboard at least 2 hours in advance.

Best regards,
DHX Hospital Team`;

  await sendEmail({ userId, to: userEmail, subject, body });
}

export async function sendCancellationEmail(
  userId: string,
  userEmail: string,
  userName: string,
  doctorName: string,
  dateStr: string,
  timeSlot: string,
  cancelledBy: string,
  reason?: string
) {
  const subject = "Appointment Cancelled";
  const body = `Hello ${userName},

Your appointment scheduled for ${dateStr} at ${timeSlot} with ${doctorName} has been CANCELLED by the ${cancelledBy}.

${reason ? `Reason: ${reason}\n` : ""}
If this was unexpected, please log in to your dashboard to book a new slot with another doctor or department.

Thank you,
DHX Hospital Administration`;

  await sendEmail({ userId, to: userEmail, subject, body });
}

export async function sendEmergencyAmbulanceAdminAlertEmail(
  adminUserId: string,
  patientName: string,
  patientPhone: string,
  pickupAddress: string,
  notes?: string
) {
  const adminEmail = process.env.ADMIN_EMAIL || "adebayoalameen88@gmail.com";
  const subject = "🚨 EMERGENCY: New Ambulance Transport Requested!";
  const body = `CRITICAL AMBULANCE DISPATCH ALERT:

An emergency ambulance unit has been requested on the portal.

Patient Details:
- Patient Name: ${patientName}
- Contact Phone: ${patientPhone}
- Pickup Address: ${pickupAddress}
- Medical Notes / Symptoms: ${notes || "None provided"}
- Request Time: ${new Date().toLocaleString()}

Action Required:
Please dispatch the nearest emergency unit immediately or contact the patient at ${patientPhone}.

DHX Smart Hospital Dispatch Operations`;

  await sendEmail({ userId: adminUserId, to: adminEmail, subject, body });
}

export async function sendDoctorNewBookingNotificationEmail(
  doctorUserId: string,
  doctorEmail: string,
  doctorName: string,
  patientName: string,
  dateStr: string,
  timeSlot: string,
  type: string,
  urgency: string,
  reason?: string
) {
  const subject = `[New Appointment] Patient ${patientName} - ${dateStr} at ${timeSlot}`;
  const body = `Hello ${doctorName},

A new appointment has been scheduled on your consultation calendar at DHX Smart Hospital.

Patient & Consultation Details:
- Patient Name: ${patientName}
- Date: ${dateStr}
- Time Slot: ${timeSlot}
- Type: ${type === "VIRTUAL" ? "Virtual Tele-consultation" : "In-Person Consultation"}
- Urgency Triage: ${urgency}
- Patient Reason / Notes: ${reason || "Routine Consultation"}

Please review your Doctor Dashboard for patient medical history and details.

DHX Hospital Medical Staff Portal`;

  await sendEmail({ userId: doctorUserId, to: doctorEmail, subject, body });
}

export async function sendDoctorUnavailableEmail(
  userId: string,
  userEmail: string,
  userName: string,
  doctorName: string,
  dateStr: string,
  timeSlot: string,
  reason?: string
) {
  const subject = "Urgent: Doctor Unavailable - Appointment Cancelled";
  const body = `Hello ${userName},

We regret to inform you that your appointment with ${doctorName} scheduled for ${dateStr} at ${timeSlot} has been CANCELLED due to doctor duty leave / unavailability.

${reason ? `Reason provided by doctor: ${reason}\n` : ""}
We apologize for any inconvenience caused. We have automatically released this slot. Please log back in to your dashboard to select another time slot or request a different practitioner.

Sincerely,
DHX Smart Scheduling System`;

  await sendEmail({ userId, to: userEmail, subject, body });
}

export async function sendDoctorLeaveConfirmationEmail(
  doctorUserId: string,
  doctorEmail: string,
  doctorName: string,
  dateStr: string,
  reason: string,
  cancelledCount: number
) {
  const subject = `[Duty Leave Confirmed] Date Blocked: ${dateStr}`;
  const body = `Hello ${doctorName},

Your duty leave request for ${dateStr} has been successfully processed and your consultation schedule for this date is now BLOCKED.

Leave Details:
- Date Blocked: ${dateStr}
- Reason: ${reason}
- Cancelled Patient Appointments: ${cancelledCount}

All affected patients have been automatically notified via email with your cancellation reason attached.

DHX Hospital Medical Operations`;

  await sendEmail({ userId: doctorUserId, to: doctorEmail, subject, body });
}
