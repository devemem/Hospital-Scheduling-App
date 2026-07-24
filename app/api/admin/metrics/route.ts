import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { apiError, apiSuccess } from "@/lib/api-response";
import { logger } from "@/lib/logger";

export async function GET(_req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== "ADMIN") {
      return apiError("FORBIDDEN", "Only administrators can access metrics.");
    }

    // 1. Fetch all appointments (excluding CANCELLED) to calculate metrics
    const appointments = await db.appointment.findMany({
      where: {
        status: { not: "CANCELLED" }
      }
    });

    // 2. No-Show Analysis
    let totalScheduled = 0;
    let completedCount = 0;
    let noShowCount = 0;
    let pendingCount = 0;

    appointments.forEach(appt => {
      if (appt.status === "COMPLETED") {
        completedCount++;
      } else if (appt.status === "NO_SHOW") {
        noShowCount++;
      } else if (appt.status === "CONFIRMED" || appt.status === "PENDING") {
        pendingCount++;
      }
      totalScheduled++;
    });

    // 3. Efficiency Report (Average wait time in minutes)
    // Formula: (checkInTime - scheduledTime) in minutes for COMPLETED appointments
    const completedWithCheckIn = appointments.filter(
      appt => appt.status === "COMPLETED" && appt.checkInTime !== null
    );

    let totalWaitTimeMins = 0;
    let waitTimesLogged = 0;

    completedWithCheckIn.forEach(appt => {
      if (appt.checkInTime) {
        const [hours, minutes] = appt.timeSlot.split(":").map(Number);
        
        // Combine appointment date (UTC midnight) with timeSlot
        const scheduledTime = new Date(appt.date);
        scheduledTime.setUTCHours(hours, minutes, 0, 0);

        const checkIn = new Date(appt.checkInTime);
        const diffMs = checkIn.getTime() - scheduledTime.getTime();
        const diffMins = Math.round(diffMs / (1000 * 60));

        // Note: A doctor might check a patient in earlier than scheduled or slightly later.
        // We accumulate absolute wait times or cap at 0 to avoid negative wait times if seen early.
        totalWaitTimeMins += Math.max(0, diffMins);
        waitTimesLogged++;
      }
    });

    const averageWaitTime = waitTimesLogged > 0 
      ? Math.round(totalWaitTimeMins / waitTimesLogged) 
      : 0;

    // 4. Busiest Days Graph Data
    // Days mapping: 0 (Sunday) to 6 (Saturday)
    const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const dayCounts = [0, 0, 0, 0, 0, 0, 0]; // Sun - Sat

    // 5. Busiest Hours Graph Data
    const hourCounts: Record<string, number> = {};

    appointments.forEach(appt => {
      // Busiest Day
      const apptDay = new Date(appt.date).getUTCDay();
      dayCounts[apptDay]++;

      // Busiest Hour
      const slotHour = appt.timeSlot; // e.g. "09:00", "09:30"
      hourCounts[slotHour] = (hourCounts[slotHour] || 0) + 1;
    });

    const busiestDaysData = dayNames.map((name, index) => ({
      day: name,
      count: dayCounts[index]
    }));

    // Busiest hours sorted chronologically
    const busiestHoursData = Object.entries(hourCounts)
      .map(([slot, count]) => ({ slot, count }))
      .sort((a, b) => a.slot.localeCompare(b.slot));

    // Fetch total patient count and patient list with booking counts
    const patientsCount = await db.patientProfile.count();
    const doctorsCount = await db.doctorProfile.count();

    const patientsList = await db.patientProfile.findMany({
      include: {
        user: { select: { name: true, email: true, image: true } },
        _count: { select: { appointments: true } }
      },
      orderBy: { user: { name: "asc" } }
    });

    return apiSuccess({
      counts: {
        total: totalScheduled,
        completed: completedCount,
        noShow: noShowCount,
        pending: pendingCount,
        patients: patientsCount,
        doctors: doctorsCount,
      },
      efficiency: {
        averageWaitTimeMins: averageWaitTime,
        trackedAppointmentsCount: waitTimesLogged
      },
      graphs: {
        busiestDays: busiestDaysData,
        busiestHours: busiestHoursData
      },
      patientsList
    });
  } catch (error) {
    logger.error("Error in admin metrics GET endpoint", error);
    return apiError("INTERNAL_ERROR");
  }
}
