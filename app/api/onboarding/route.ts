import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { z } from "zod";
import { apiError, apiSuccess } from "@/lib/api-response";
import { logger } from "@/lib/logger";

const onboardingSchema = z.object({
  phone: z.string().min(5, "Phone number is too short"),
  gender: z.string().min(1, "Gender is required"),
  dateOfBirth: z.string().transform((val) => new Date(val)),
  bloodGroup: z.string().min(1, "Blood group is required"),
  genotype: z.string().min(1, "Genotype is required"),
  medicalHistory: z.string().optional().default(""),
});

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return apiError("UNAUTHORIZED");
    }

    const body = await req.json();
    const parsed = onboardingSchema.safeParse(body);
    if (!parsed.success) {
      const firstError = parsed.error.issues[0]?.message || "Invalid input parameters";
      return apiError("BAD_REQUEST", firstError);
    }

    const { phone, gender, dateOfBirth, bloodGroup, genotype, medicalHistory } = parsed.data;

    // 1. Verify User record exists in DB (handles cases where DB was re-seeded while session cookie persisted)
    let user = await db.user.findUnique({
      where: { id: session.user.id }
    });

    if (!user && session.user.email) {
      user = await db.user.findUnique({
        where: { email: session.user.email }
      });
    }

    if (!user) {
      user = await db.user.create({
        data: {
          id: session.user.id,
          email: session.user.email || `patient_${Date.now()}@hospital.com`,
          name: session.user.name || "Patient",
          role: "PATIENT",
        }
      });
    }

    const userId = user.id;

    // 2. Create or update patient profile seamlessly
    const profile = await db.patientProfile.upsert({
      where: { userId },
      update: {
        phone,
        gender,
        dateOfBirth,
        bloodGroup,
        genotype,
        medicalHistory,
      },
      create: {
        userId,
        phone,
        gender,
        dateOfBirth,
        bloodGroup,
        genotype,
        medicalHistory,
      },
    });

    logger.info(`Successfully created/updated patient profile for user ${userId}`);
    return apiSuccess({ profile, role: user.role });
  } catch (error) {
    logger.error("Error in onboarding POST endpoint", error);
    return apiError("INTERNAL_ERROR");
  }
}
