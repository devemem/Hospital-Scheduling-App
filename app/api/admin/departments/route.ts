import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { z } from "zod";
import { apiError, apiSuccess } from "@/lib/api-response";
import { logger } from "@/lib/logger";

const createDeptSchema = z.object({
  name: z.string().min(2, "Department name must be at least 2 characters"),
  description: z.string().optional().default(""),
});

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || session.user.role !== "ADMIN") {
      return apiError("FORBIDDEN", "Only administrators can create departments.");
    }

    const body = await req.json();
    const parsed = createDeptSchema.safeParse(body);
    if (!parsed.success) {
      return apiError("BAD_REQUEST", parsed.error.issues[0]?.message);
    }

    const { name, description } = parsed.data;

    // Check if department name already exists
    const existing = await db.department.findUnique({
      where: { name }
    });

    if (existing) {
      return apiError("CONFLICT", "A department with this name already exists.");
    }

    const department = await db.department.create({
      data: {
        name,
        description
      }
    });

    logger.info(`Admin successfully created department: ${name}`);
    return apiSuccess(department, 217);
  } catch (error) {
    logger.error("Error in departments POST endpoint", error);
    return apiError("INTERNAL_ERROR");
  }
}
