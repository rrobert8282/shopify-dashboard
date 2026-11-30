import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { WIDGET_CATALOG } from "../src/shared/widgets/catalog";

const prisma = new PrismaClient();

async function seedWidgetDefinitions() {
  for (const widget of WIDGET_CATALOG) {
    await prisma.widgetDefinition.upsert({
      where: { key: widget.key },
      update: { title: widget.title, category: widget.category },
      create: { key: widget.key, title: widget.title, category: widget.category },
    });
  }
  console.log(`Seeded ${WIDGET_CATALOG.length} widget definitions.`);
}

async function seedDemoUser() {
  const email = process.env.DEMO_USER_EMAIL;
  const password = process.env.DEMO_USER_PASSWORD;

  if (!email || !password) {
    console.log("DEMO_USER_EMAIL/DEMO_USER_PASSWORD not set — skipping demo user seed.");
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  await prisma.user.upsert({
    where: { email },
    update: { passwordHash },
    create: { email, passwordHash, name: "Demo" },
  });
  console.log(`Seeded demo user: ${email}`);
}

async function main() {
  await seedWidgetDefinitions();
  await seedDemoUser();
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });