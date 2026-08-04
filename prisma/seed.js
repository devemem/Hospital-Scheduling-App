/* eslint-disable @typescript-eslint/no-require-imports, @typescript-eslint/no-unused-vars */
const { PrismaClient } = require("@prisma/client");
const db = new PrismaClient();

async function main() {
  console.log("Seeding database...");

  // 1. Clean existing records (Optional, in reverse order of dependencies)
  await db.notification.deleteMany({});
  await db.ambulanceBooking.deleteMany({});
  await db.appointment.deleteMany({});
  await db.blockedSlot.deleteMany({});
  await db.patientProfile.deleteMany({});
  await db.doctorProfile.deleteMany({});
  await db.department.deleteMany({});
  await db.session.deleteMany({});
  await db.account.deleteMany({});
  await db.user.deleteMany({});

  console.log("Database cleaned.");

  // 2. Create Departments
  const generalMed = await db.department.create({
    data: {
      name: "General Medicine",
      description: "Primary care, health screenings, and general wellness checks.",
    },
  });

  const cardiology = await db.department.create({
    data: {
      name: "Cardiology",
      description: "Heart care, cardiovascular diagnostics, and advanced treatments.",
    },
  });

  const pediatrics = await db.department.create({
    data: {
      name: "Pediatrics",
      description: "Specialized medical care for infants, children, and adolescents.",
    },
  });

  const orthopedics = await db.department.create({
    data: {
      name: "Orthopedics",
      description: "Bone, joint, muscle, and ligament disorders and orthopedic surgeries.",
    },
  });

  const dermatology = await db.department.create({
    data: {
      name: "Dermatology",
      description: "Skin, hair, nail treatments and skin health consultations.",
    },
  });

  console.log("Departments seeded.");

  // 3. Create Administrator User
  const adminEmail = process.env.ADMIN_EMAIL || "adebayoalameen88@gmail.com";
  const adminUser = await db.user.create({
    data: {
      email: adminEmail.toLowerCase().trim(),
      name: "System Admin",
      role: "ADMIN",
    },
  });

  console.log("Admin seeded:", adminUser.email);

  // 4. Create Doctor Users & Profiles
  const doc1User = await db.user.create({
    data: {
      email: "gg.hub88@gmail.com",
      name: "Dr. Sarah Jenkins",
      role: "DOCTOR",
      image: "https://images.unsplash.com/photo-1559839734-2b71ea197ec2?q=80&w=150&auto=format&fit=crop",
    },
  });

  const doc1Profile = await db.doctorProfile.create({
    data: {
      userId: doc1User.id,
      specialty: "Consultant Cardiologist",
      departmentId: cardiology.id,
      isAvailable: true,
    },
  });

  const doc2User = await db.user.create({
    data: {
      email: "doctor2@hospital.com",
      name: "Dr. Michael Vance",
      role: "DOCTOR",
      image: "https://images.unsplash.com/photo-1622253692010-333f2da6031d?q=80&w=150&auto=format&fit=crop",
    },
  });

  await db.doctorProfile.create({
    data: {
      userId: doc2User.id,
      specialty: "Senior Pediatrician",
      departmentId: pediatrics.id,
      isAvailable: true,
    },
  });

  console.log("Doctors seeded.");

  // 5. Create Patient User & Profile
  const patientUser = await db.user.create({
    data: {
      email: "patient@hospital.com",
      name: "Jane Doe",
      role: "PATIENT",
      image: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?q=80&w=150&auto=format&fit=crop",
    },
  });

  const patientProfile = await db.patientProfile.create({
    data: {
      userId: patientUser.id,
      phone: "+1 (555) 019-2834",
      gender: "Female",
      dateOfBirth: new Date("1994-08-15"),
      bloodGroup: "O+",
      genotype: "AA",
      medicalHistory: "Allergic to penicillin. Mild history of exercise-induced asthma. Otherwise healthy.",
    },
  });

  console.log("Patient seeded:", patientUser.email);

  // 6. Seed Sample Appointments for Doctor Dashboard
  const today = new Date();
  const day = today.getDay();
  const diff = today.getDate() - day + (day === 0 ? -6 : 1);
  const mon = new Date(today.setDate(diff));
  mon.setHours(0, 0, 0, 0);

  const wed = new Date(mon);
  wed.setDate(mon.getDate() + 2);

  const fri = new Date(mon);
  fri.setDate(mon.getDate() + 4);

  await db.appointment.create({
    data: {
      patientId: patientProfile.id,
      doctorId: doc1Profile.id,
      date: mon,
      timeSlot: "09:00",
      type: "IN_PERSON",
      urgency: "NORMAL",
      reason: "Cardiology Examination — Patient reported mild dizziness and elevated morning blood pressure. Requesting routine ECG screening and consultation.",
      status: "CONFIRMED",
    },
  });

  await db.appointment.create({
    data: {
      patientId: patientProfile.id,
      doctorId: doc1Profile.id,
      date: wed,
      timeSlot: "11:00",
      type: "VIRTUAL",
      urgency: "NORMAL",
      reason: "Virtual Follow-up — Tele-consultation to review Holter monitor results, discuss lab work, and adjust antihypertensive medication dosage.",
      status: "CONFIRMED",
    },
  });

  await db.appointment.create({
    data: {
      patientId: patientProfile.id,
      doctorId: doc1Profile.id,
      date: fri,
      timeSlot: "14:00",
      type: "IN_PERSON",
      urgency: "URGENT",
      reason: "Emergency Case — Patient arrived with acute chest tightness and shortness of breath following mild exertion. Immediate ECG and oxygen level checks required.",
      status: "CONFIRMED",
    },
  });

  console.log("Sample appointments seeded for doctor workspace.");
  console.log("Database seeding completed successfully!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
