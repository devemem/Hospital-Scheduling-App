"use client";

import { signOut, useSession } from "next-auth/react";
import Link from "next/link";
import { LogOut, Activity, Calendar, Stethoscope, Truck } from "lucide-react";
import { usePathname } from "next/navigation";

interface HeaderProps {
  role: "PATIENT" | "DOCTOR" | "ADMIN";
}

export function DashboardHeader({ role }: HeaderProps) {
  const { data: session } = useSession();
  const pathname = usePathname();
  const user = session?.user;

  // Navigation items based on role
  const getNavLinks = () => {
    switch (role) {
      case "PATIENT":
        return [
          { href: "/patient", label: "Appointments Dashboard", icon: Calendar },
          { href: "/patient/ambulance", label: "Book Ambulance", icon: Truck },
        ];
      case "DOCTOR":
        return [
          { href: "/doctor", label: "Patient Schedule", icon: Stethoscope },
        ];
      case "ADMIN":
        return [
          { href: "/admin", label: "Hospital Analytics", icon: Activity },
          { href: "/admin/doctors", label: "Manage Doctors", icon: Stethoscope },
        ];
      default:
        return [];
    }
  };

  const links = getNavLinks();

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border bg-card/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Left side: Brand Logo */}
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2 font-semibold text-primary">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
              <Activity className="h-5 w-5 text-primary" />
            </div>
            <span className="hidden text-base font-bold tracking-tight sm:block text-slate-800">
              DHX Smart Clinic
            </span>
          </Link>

          {/* Nav links (hidden on mobile, shown on md+) */}
          <nav className="hidden gap-1 md:flex">
            {links.map((link) => {
              const Icon = link.icon;
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`flex items-center gap-2 rounded-md px-3.5 py-2 text-body-md font-bold transition-colors ${
                    isActive
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                  }`}
                >
                  <Icon className="h-4.5 w-4.5" />
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Right side: User info & logout */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-3 border-r border-border pr-4">
            {/* User Avatar */}
            {user?.image ? (
              <img
                src={user.image}
                alt={user.name || "User Avatar"}
                className="h-10 w-10 rounded-full object-cover ring-2 ring-primary/20"
              />
            ) : (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 font-bold text-primary ring-2 ring-primary/20 text-body-md">
                {user?.name?.charAt(0).toUpperCase() || "U"}
              </div>
            )}

            {/* User details */}
            <div className="hidden flex-col text-left sm:flex">
              <span className="text-body-md font-extrabold text-slate-700">{user?.name}</span>
              <span className="inline-flex max-w-fit items-center rounded-full bg-primary/10 px-2 py-0.5 text-xs-caption font-bold text-primary tracking-wide">
                {role}
              </span>
            </div>
          </div>

          {/* Logout Button */}
          <button
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-border text-muted-foreground transition-all hover:bg-destructive/10 hover:text-destructive hover:border-destructive/20 cursor-pointer"
            title="Sign Out"
          >
            <LogOut className="h-4.5 w-4.5" />
          </button>
        </div>
      </div>

      {/* Mobile nav indicator bar (simple link strip shown under header) */}
      <div className="flex w-full border-t border-border bg-card px-2 py-1.5 md:hidden justify-around">
        {links.map((link) => {
          const Icon = link.icon;
          const isActive = pathname === link.href;
          return (
            <Link
              key={link.href}
              href={link.href}
              className={`flex flex-col items-center gap-0.5 rounded-md px-3 py-1.5 text-caption font-bold transition-colors ${
                isActive ? "text-primary" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="h-5 w-5" />
              {link.label.split(" ")[0]} {/* Shorten label for mobile */}
            </Link>
          );
        })}
      </div>
    </header>
  );
}
