# DHX Smart Hospital — Appointment & Emergency Scheduling System 🏥

A full-stack healthcare scheduling and emergency response management portal built with **Next.js 16**, **React 19**, **TypeScript**, **Prisma ORM**, **PostgreSQL**, **NextAuth.js**, and **Nodemailer**.

Designed for clinical operations, dual-mode patient bookings, emergency transport dispatching, and automated multi-party email notifications.

---

## System Modules & Features

### 1. Patient Portal
* **Dual Booking Modes**:
  * **Selective Practitioner Mode**: Patients can filter doctors by department/specialty and select specific practitioners and available time slots.
  * **Smart Auto-Match Mode**: Patients simply select a department and date; the system automatically routes the booking to the eligible, on-duty doctor with the **lowest daily workload count**.
* **Urgency Triage & Abuse Control**: Enforces triage rules (1 active urgent booking per 7-day period) to prevent scheduling abuse while prioritizing critical consultations.
* **Medical Onboarding Profile**: Captures vital health data (Phone, Gender, Date of Birth, Blood Group, Genotype, Medical History) required before booking.
* **Emergency Transport (Ambulance) Dispatch**: Allows patients to request urgent transport with pickup address and medical description, providing live status tracking (*Pending*, *Dispatched*, *Completed*).

### 2. Doctor Portal
* **Interactive Weekly Schedule**: Visual week-view calendar displaying all booked consultations, patient details, and appointment types (*In-Person* vs. *Virtual Tele-consultation*).
* **Patient Medical Drawer**: One-click drawer to inspect patient phone numbers, age, blood group, genotype, and historical medical notes prior to session.
* **Attendance & Check-in Management**: Mark consultations as *Completed* or *No-Show*.
* **Availability Control**: Toggle on-duty availability or block specific dates/slots for medical leave.

### 3. Administrator Dashboard
* **Dynamic Admin Email Configuration**: The administrator account email is dynamically configurable via `ADMIN_EMAIL` in `.env` (defaults to `udohememisong@gmail.com`).
* **Analytical Metrics**: Live metrics displaying total appointments, completion rates, average patient wait times, busiest weekdays, and peak hour distributions.
* **Emergency Dispatch Station**: Real-time dispatch table to view incoming patient ambulance requests, update status to *Dispatched* or *Completed*, and trigger emergency driver alerts.
* **Registered Patients Directory**: Full directory of registered patients with search functionality, booking statistics, and medical profile drawer.
* **Doctor Full CRUD**: Add new practitioners, edit names/emails/departments/specialties, or delete doctor profiles.

### 4. Automated Email & Reminder System
Integrated with **Nodemailer** for automated multi-party notification delivery:
1. **Emergency Dispatch Admin Alert**: Sends immediate urgent email alerts to the configured `ADMIN_EMAIL` whenever a patient requests an emergency ambulance.
2. **Patient Booking Confirmation**: Sends an automated confirmation email to the patient with session details, time slot breakdown, and type.
3. **Doctor Appointment Notification**: Sends an automated email to the assigned doctor containing patient details, urgency triage level, and medical reason.
4. **Automated Reminders (`/api/cron/reminders`)**: Automated background route that queries upcoming appointments and dispatches reminder emails to **both** the patient and the assigned doctor.

---

## Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Framework** | Next.js 16 (App Router, Turbopack) |
| **Language** | TypeScript (Strict Mode) |
| **UI & Styling** | React 19, Vanilla CSS Design System, Lucide React Icons |
| **Database & ORM** | PostgreSQL (Neon Cloud / Local), Prisma ORM |
| **Authentication** | NextAuth.js (Google OAuth 2.0 & Developer Credentials Backdoor) |
| **Email Delivery** | Nodemailer (SMTP / Gmail / Mailtrap) |
| **Validation** | Zod Schema Validation |

---

## Environment Variables Setup (`.env`)

Create a `.env` file in the root directory and populate the required keys:

```env
DATABASE_URL="***"
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="*******"

# Google OAuth 2.0 Credentials
GOOGLE_CLIENT_ID="+++"
GOOGLE_CLIENT_SECRET="++++"

ADMIN_EMAIL="***"

SMTP_HOST="smtp.gmail.com"
SMTP_PORT="587"
SMTP_USER="your-email@gmail.com"
SMTP_PASS=""
SMTP_FROM=""
```

---

## Getting Started

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/your-username/appointment_scheduling_system.git
cd appointment_scheduling_system
npm install
```

### 2. Push Database Schema & Seed Data
Push the Prisma schema to your PostgreSQL database and seed the default accounts and departments:
```bash
# Push database tables
npx prisma db push

# Seed initial departments, admin, doctors, patients, and sample appointments
npx prisma db seed
```

### 3. Run Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Default Accounts (Developer Backdoor Login)

You can log in instantly via the mock credentials form on the `/login` page using any of the following pre-seeded accounts:

| Role | Email | Capabilities |
| :--- | :--- | :--- |
| **Admin** | `udohememisong@gmail.com` | Analytics, Patient Directory, Doctor CRUD, Ambulance Dispatch |
| **Doctor** | `gg.hub88@gmail.com` | Weekly Schedule, Patient Medical Drawer, Check-in status |
| **Patient using google login** | Dual Booking (Selective / Auto-Match), Ambulance Requests |

---

## 📬 API Routes Overview

| Route | Method | Access | Description |
| :--- | :--- | :--- | :--- |
| `/api/appointments` | `GET` / `POST` / `PATCH` / `PUT` | Authenticated | Fetch slots, book appointments, cancel, or update check-in status |
| `/api/ambulance` | `GET` / `POST` / `PATCH` | Authenticated | Request emergency transport, fetch history, update dispatch status |
| `/api/doctors` | `GET` / `POST` / `PATCH` / `DELETE` | Public / Admin | Fetch doctor directory, add new doctor, edit, or delete practitioner |
| `/api/admin/metrics` | `GET` | Admin | Fetch system analytics, wait times, graphs, and patient records |
| `/api/admin/notifications` | `GET` | Admin | Fetch audit logs and notification history |
| `/api/cron/reminders` | `GET` / `POST` | Public / Cron | Trigger automated email reminders to patients and doctors for upcoming appointments |


---
