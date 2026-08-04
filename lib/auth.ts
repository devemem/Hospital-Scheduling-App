import { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import CredentialsProvider from "next-auth/providers/credentials";
import { PrismaAdapter } from "@next-auth/prisma-adapter";
import { db } from "./db";
import { logger } from "./logger";

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(db),
  secret: process.env.NEXTAUTH_SECRET,
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/login",
  },
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID || "mock-id",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || "mock-secret",
      // Custom user creation handling
      profile(profile) {
        const adminEmail = (process.env.ADMIN_EMAIL || "adebayoalameen88@gmail.com").toLowerCase().trim();
        const userEmail = (profile.email || "").toLowerCase().trim();
        return {
          id: profile.sub,
          name: profile.name,
          email: profile.email,
          image: profile.picture,
          role: userEmail === adminEmail ? "ADMIN" : "PATIENT",
        };
      },
    }),
    // Developer Backdoor Credentials provider for testing roles
    CredentialsProvider({
      name: "Developer Backdoor",
      credentials: {
        email: { label: "Email", type: "email", placeholder: "patient@hospital.com" },
      },
      async authorize(credentials) {
        if (!credentials?.email) {
          return null;
        }

        const email = credentials.email.toLowerCase().trim();
        const configuredAdminEmail = (process.env.ADMIN_EMAIL || "adebayoalameen88@gmail.com").toLowerCase().trim();
        logger.info(`Backdoor login attempt for email: ${email}`);

        try {
          // Check if user exists
          let user = await db.user.findUnique({
            where: { email },
            include: {
              patientProfile: true,
              doctorProfile: true,
            },
          });

          // Self-seeding mock accounts if they don't exist in DB to make testing seamless
          if (!user) {
            logger.info(`Mock user not found. Self-seeding mock user for: ${email}`);
            
            if (email === configuredAdminEmail || email === "admin@hospital.com") {
              user = await db.user.create({
                data: {
                  email,
                  name: "System Admin",
                  role: "ADMIN",
                },
                include: { patientProfile: true, doctorProfile: true },
              });
            } else if (email === "doctor@hospital.com" || email === "gg.hub88@gmail.com") {
              // Ensure we have at least one department
              let dept = await db.department.findFirst();
              if (!dept) {
                dept = await db.department.create({
                  data: {
                    name: "General Medicine",
                    description: "Primary outpatient clinic",
                  },
                });
              }

              user = await db.user.create({
                data: {
                  email,
                  name: "Dr. Sarah Jenkins",
                  role: "DOCTOR",
                  doctorProfile: {
                    create: {
                      specialty: "General Medicine Consultant",
                      departmentId: dept.id,
                      isAvailable: true,
                    },
                  },
                },
                include: { patientProfile: true, doctorProfile: true },
              });
            } else if (email === "doctor2@hospital.com") {
              let dept = await db.department.findFirst({
                where: { name: "Pediatrics" },
              });
              if (!dept) {
                dept = await db.department.create({
                  data: {
                    name: "Pediatrics",
                    description: "Children's health department",
                  },
                });
              }

              user = await db.user.create({
                data: {
                  email,
                  name: "Dr. Michael Vance (Mock)",
                  role: "DOCTOR",
                  doctorProfile: {
                    create: {
                      specialty: "Senior Pediatrician",
                      departmentId: dept.id,
                      isAvailable: true,
                    },
                  },
                },
                include: { patientProfile: true, doctorProfile: true },
              });
            } else if (email === "patient@hospital.com") {
              user = await db.user.create({
                data: {
                  email,
                  name: "Jane Patient (Mock)",
                  role: "PATIENT",
                  patientProfile: {
                    create: {
                      phone: "+1 (555) 123-4567",
                      gender: "Female",
                      dateOfBirth: new Date("1996-05-18"),
                      bloodGroup: "O+",
                      genotype: "AA",
                      medicalHistory: "No allergies. Healthy condition.",
                    },
                  },
                },
                include: { patientProfile: true, doctorProfile: true },
              });
            } else {
              // Create a default patient profile for any other email for ease of use
              user = await db.user.create({
                data: {
                  email,
                  name: email.split("@")[0],
                  role: "PATIENT",
                },
                include: { patientProfile: true, doctorProfile: true },
              });
            }
          }

          return {
            id: user.id,
            name: user.name,
            email: user.email,
            image: user.image,
            role: user.role,
          };
        } catch (error) {
          logger.error(`Error in Credentials Authorization for ${email}`, error);
          return null;
        }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.role = user.role;
        token.id = user.id;
      }

      // Handle updates to session (e.g. after onboarding)
      if (trigger === "update" && session) {
        if (session.role) token.role = session.role;
        if (session.name) token.name = session.name;
      }

      // Fetch the latest profile state to know if patient has onboarding
      if (token.role === "PATIENT") {
        const targetUserId = (token.id || token.sub) as string;
        let patientProfile = targetUserId ? await db.patientProfile.findUnique({
          where: { userId: targetUserId },
        }) : null;

        if (!patientProfile && token.email) {
          const userRec = await db.user.findUnique({
            where: { email: token.email },
            include: { patientProfile: true }
          });
          if (userRec) {
            token.id = userRec.id;
            patientProfile = userRec.patientProfile;
          }
        }
        token.hasProfile = !!patientProfile;
      } else {
        token.hasProfile = true; // non-patients don't need onboarding
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.role = token.role as "PATIENT" | "DOCTOR" | "ADMIN";
        session.user.id = token.id as string;
        session.user.hasProfile = token.hasProfile as boolean;
      }
      return session;
    },
  },
};
