import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { apiError, apiSuccess } from "@/lib/api-response";
import { logger } from "@/lib/logger";

export async function GET(_req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== "ADMIN") {
      return apiError("FORBIDDEN", "Only administrators can access notifications logs.");
    }

    // Fetch recent notifications with user details
    const logs = await db.notification.findMany({
      take: 20,
      orderBy: { createdAt: "desc" },
      include: {
        user: {
          select: {
            name: true,
            email: true,
          }
        }
      }
    });

    return apiSuccess(logs);
  } catch (error) {
    logger.error("Error in admin notifications GET endpoint", error);
    return apiError("INTERNAL_ERROR");
  }
}
