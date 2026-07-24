"use client";

import { signIn, useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Activity, ShieldAlert, User, ArrowRight, Stethoscope, Shield } from "lucide-react";

export default function LoginPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [backdoorEmail, setBackdoorEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (status === "authenticated" && session?.user) {
      const { role, hasProfile } = session.user;
      if (role === "PATIENT") {
        router.push(hasProfile ? "/patient" : "/onboarding");
      } else if (role === "DOCTOR") {
        router.push("/doctor");
      } else if (role === "ADMIN") {
        router.push("/admin");
      }
    }
  }, [session, status, router]);

  const handleGoogleLogin = async () => {
    setLoading(true);
    try {
      await signIn("google");
    } catch (_err) {
      setError("Failed to sign in with Google.");
      setLoading(false);
    }
  };

  const handleBackdoorLogin = async (email: string) => {
    setLoading(true);
    setError("");
    try {
      const result = await signIn("credentials", {
        email,
        redirect: false,
      });

      if (result?.error) {
        setError("Invalid mock credentials login.");
        setLoading(false);
      } else {
        router.refresh();
      }
    } catch (_err) {
      setError("An unexpected error occurred.");
      setLoading(false);
    }
  };

  if (status === "loading" || status === "authenticated") {
    return (
      <div className="flex flex-1 items-center justify-center bg-background min-h-screen">
        <div className="flex flex-col items-center gap-4">
          <Activity className="h-12 w-12 animate-pulse text-primary" />
          <p className="text-body-md font-semibold text-slate-500">Redirecting to dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 items-center justify-center px-4 py-12 sm:px-6 lg:px-8 bg-gradient-to-br from-slate-50 via-teal-50/20 to-slate-100 min-h-screen">
      <div className="w-full max-w-md space-y-8 bg-white p-8 rounded-2xl border border-slate-200/60 shadow-xl shadow-slate-100 fade-in">
        {/* Logo and Header */}
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 mb-4">
            <Activity className="h-7 w-7 text-primary" />
          </div>
          <h2 className="text-heading-md font-extrabold text-slate-800">
            Welcome to DHX Smart Clinic
          </h2>
          <p className="mt-2 text-body-md text-slate-500 font-semibold">
            Public hospital appointment booking & dispatch portal
          </p>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-xl bg-destructive/10 p-4 border border-destructive/20 text-body-md font-semibold text-destructive">
            <ShieldAlert className="h-5 w-5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Primary Action: Google Sign-in */}
        <div className="space-y-4">
          <button
            onClick={handleGoogleLogin}
            disabled={loading}
            className="flex w-full items-center justify-center gap-3 rounded-xl bg-slate-900 px-4 py-3.5 text-body-md font-bold text-white transition-all hover:bg-slate-800 shadow-md shadow-slate-900/10 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            <svg className="h-4.5 w-4.5 fill-current text-white" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path d="M12.24 10.285V14.4h6.887c-.648 2.41-2.519 4.114-5.136 4.114-3.414 0-6.19-2.776-6.19-6.19 0-3.414 2.776-6.19 6.19-6.19 1.707 0 3.078.614 4.095 1.561l3.155-3.156C19.23 2.115 16.035 1 12.24 1 6.033 1 1 6.033 1 12.24s5.033 11.24 11.24 11.24c6.478 0 11.24-4.558 11.24-11.24 0-.785-.078-1.547-.22-2.285h-11.02Z"/>
            </svg>
            Sign in with Google
          </button>
          
          <div className="relative my-8">
            <div className="absolute inset-0 flex items-center" aria-hidden="true">
              <div className="w-full border-t border-slate-200"></div>
            </div>
            <div className="relative flex justify-center text-xs font-bold uppercase tracking-wider">
              <span className="bg-white px-4 text-slate-400">Developer Backdoor</span>
            </div>
          </div>

          {/* Backdoor Login for Testing */}
          <div className="space-y-4">
            <p className="text-center text-caption text-slate-400 font-bold">
              Simulate role accounts locally without OAuth setup:
            </p>
            
            <div className="grid grid-cols-1 gap-2.5">
              <button
                onClick={() => handleBackdoorLogin("patient@hospital.com")}
                disabled={loading}
                className="flex items-center justify-between rounded-xl border border-slate-200 p-4 text-left transition-all hover:bg-teal-50/40 hover:border-primary/30 group cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-50 text-primary group-hover:bg-primary/10 transition-colors">
                    <User className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-body-md font-extrabold text-slate-700">Test Patient</p>
                    <p className="text-caption text-slate-400 font-semibold">patient@hospital.com</p>
                  </div>
                </div>
                <ArrowRight className="h-5 w-5 text-slate-300 group-hover:text-primary group-hover:translate-x-0.5 transition-all" />
              </button>

              <button
                onClick={() => handleBackdoorLogin("doctor@hospital.com")}
                disabled={loading}
                className="flex items-center justify-between rounded-xl border border-slate-200 p-4 text-left transition-all hover:bg-teal-50/40 hover:border-primary/30 group cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-50 text-primary group-hover:bg-primary/10 transition-colors">
                    <Stethoscope className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-body-md font-extrabold text-slate-700">Test Doctor (Cardiology)</p>
                    <p className="text-caption text-slate-400 font-semibold">doctor@hospital.com</p>
                  </div>
                </div>
                <ArrowRight className="h-5 w-5 text-slate-300 group-hover:text-primary group-hover:translate-x-0.5 transition-all" />
              </button>

              <button
                onClick={() => handleBackdoorLogin("admin@hospital.com")}
                disabled={loading}
                className="flex items-center justify-between rounded-xl border border-slate-200 p-4 text-left transition-all hover:bg-teal-50/40 hover:border-primary/30 group cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-50 text-primary group-hover:bg-primary/10 transition-colors">
                    <Shield className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-body-md font-extrabold text-slate-700">Test Admin</p>
                    <p className="text-caption text-slate-400 font-semibold">admin@hospital.com</p>
                  </div>
                </div>
                <ArrowRight className="h-5 w-5 text-slate-300 group-hover:text-primary group-hover:translate-x-0.5 transition-all" />
              </button>
            </div>

            <div className="mt-4 flex gap-2">
              <input
                type="email"
                placeholder="custom@hospital.com"
                value={backdoorEmail}
                onChange={(e) => setBackdoorEmail(e.target.value)}
                className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2.5 text-body-md focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary font-semibold"
              />
              <button
                onClick={() => handleBackdoorLogin(backdoorEmail)}
                disabled={loading || !backdoorEmail}
                className="rounded-xl bg-teal-50 border border-primary/20 px-4 py-2.5 text-caption font-extrabold text-primary hover:bg-primary/10 transition-colors disabled:opacity-50 cursor-pointer"
              >
                Go
              </button>
            </div>
          </div>
        </div>

        {/* Footer info */}
        <div className="pt-4 text-center">
          <p className="text-xs-caption text-slate-400 font-bold">
            Standard Google login creates a Patient account by default.
          </p>
        </div>
      </div>
    </div>
  );
}
