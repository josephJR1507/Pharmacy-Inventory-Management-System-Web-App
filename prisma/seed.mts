import { PrismaClient } from "../src/generated/prisma/client.js";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import bcryptjs from "bcryptjs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.resolve(__dirname, "dev.db");

const adapter = new PrismaBetterSqlite3({
  url: `file:${dbPath}`,
});
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log("Seeding database...");

  const branch = await prisma.branch.upsert({
    where: { id: "default-branch" },
    update: {},
    create: {
      id: "default-branch",
      name: "Woodwards Pharmacy - Main",
      address: "",
      phone: "",
      email: "",
    },
  });

  console.log(`Branch created: ${branch.name}`);

  const passwordHash = await bcryptjs.hash("admin123", 12);

  const owner = await prisma.user.upsert({
    where: { email: "admin@woodwards.ph" },
    update: {},
    create: {
      firstName: "Admin",
      lastName: "Owner",
      email: "admin@woodwards.ph",
      passwordHash,
      role: "OWNER",
      branchId: branch.id,
    },
  });

  console.log(`Owner created: ${owner.email} (password: admin123)`);

  const defaultCategories = [
    "Analgesics",
    "Antibiotics",
    "Antacids",
    "Antihistamines",
    "Vitamins & Supplements",
    "Cough & Cold",
    "Dermatological",
    "Cardiovascular",
    "Gastrointestinal",
    "Personal Care",
    "Medical Supplies",
    "Baby Care",
    "Others",
  ];

  for (const name of defaultCategories) {
    await prisma.category.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }

  console.log(`${defaultCategories.length} categories created`);

  const defaultDiscounts = [
    { name: "Senior Citizen (20%)", type: "PERCENTAGE" as const, value: 20 },
    { name: "PWD (20%)", type: "PERCENTAGE" as const, value: 20 },
  ];

  for (const discount of defaultDiscounts) {
    await prisma.discount.upsert({
      where: { id: discount.name.toLowerCase().replace(/[^a-z0-9]/g, "-") },
      update: {},
      create: {
        id: discount.name.toLowerCase().replace(/[^a-z0-9]/g, "-"),
        name: discount.name,
        type: discount.type,
        value: discount.value,
      },
    });
  }

  console.log(`${defaultDiscounts.length} default discounts created`);

  console.log("\nSeed complete!");
  console.log("Login with: admin@woodwards.ph / admin123");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
