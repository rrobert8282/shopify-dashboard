import { PrismaClient } from "@prisma/client";
import { WIDGET_CATALOG } from "../lib/widgets/catalog";

const prisma = new PrismaClient();

async function main() {
  for (const widget of WIDGET_CATALOG) {
    await prisma.widgetDefinition.upsert({
      where: { key: widget.key },
      update: { title: widget.title, category: widget.category },
      create: { key: widget.key, title: widget.title, category: widget.category },
    });
  }
  console.log(`Seeded ${WIDGET_CATALOG.length} widget definitions.`);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });