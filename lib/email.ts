import nodemailer from "nodemailer";
import { db } from "./db";
import { logger } from "./logger";

// Create nodemailer transporter using environment variables
const createTransporter = () => {
  const host = process.env.SMTP_HOST;
  const port = process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT) : 2525;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  // Check if we are using mock settings
  if (!host || user === "mock-smtp-user" || !pass) {
    logger.warn("SMTP settings are using mock placeholders. Emails will be logged to terminal.");
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    auth: {
      user,
      pass,
    },
  });
};

const transporter = createTransporter();
const smtpFrom = process.env.SMTP_FROM || "appointments@hospital.com";

interface EmailOptions {
  userId: string;
  to: string;
  subject: string;
  body: string;
}

export async function sendEmail({ userId, to, subject, body }: EmailOptions) {
  logger.info(`Attempting to send email to ${to}: ${subject}`);
  let status = "SENT";

  try {
    if (transporter) {
      await transporter.sendMail({
        from: smtpFrom,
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

  // Always log the notification in the database for admin audit
  try {
    await db.notification.create({
      data: {
        userId,
        message: `Subject: ${subject} | Body: ${body.substring(0, 150)}...`,
        type: "EMAIL",
        status,
      },
    });
  } catch (dbErr) {
    logger.error("Failed to save notification record to database", dbErr);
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

export async function sendDoctorUnavailableEmail(
  userId: string,
  userEmail: string,
  userName: string,
  doctorName: string,
  dateStr: string,
  timeSlot: string
) {
  const subject = "Urgent: Doctor Unavailable - Appointment Cancelled";
  const body = `Hello ${userName},

We regret to inform you that your appointment with ${doctorName} scheduled for ${dateStr} at ${timeSlot} has been cancelled because the doctor has marked themselves as Unavailable.

We apologize for any inconvenience caused. We have automatically released this slot and logged this event. Please log back in to your dashboard to select another time slot or request a different practitioner.

Sincerely,
DHX Smart Scheduling System`;

  await sendEmail({ userId, to: userEmail, subject, body });
}
