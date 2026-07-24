import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";

export default async function Home() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/login");
  }

  const role = session.user.role;
  const userId = session.user.id;

  if (role === "ADMIN") {
    redirect("/admin");
  }

  if (role === "DOCTOR") {
    redirect("/doctor");
  }

  // Check if patient profile onboarding is completed
  const profile = await db.patientProfile.findUnique({
    where: { userId }
  });

  if (!profile) {
    redirect("/onboarding");
  }

  redirect("/patient");
}
