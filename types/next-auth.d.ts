import { DefaultSession, DefaultUser } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: "PATIENT" | "DOCTOR" | "ADMIN";
      hasProfile: boolean;
    } & DefaultSession["user"];
  }

  interface User extends DefaultUser {
    role: "PATIENT" | "DOCTOR" | "ADMIN";
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    role: "PATIENT" | "DOCTOR" | "ADMIN";
    hasProfile: boolean;
  }
}
