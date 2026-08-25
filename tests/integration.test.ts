import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";

const databaseUrl = process.env.DATABASE_URL;
const runIntegration = process.env.RUN_INTEGRATION === "true" && Boolean(databaseUrl);

describe.skipIf(!runIntegration)("PostgreSQL integration", () => {
  const database = new PrismaClient();
  let folderId: string;

  beforeAll(async () => {
    await database.$connect();
    const folder = await database.folder.create({ data: { name: `Integration ${Date.now()}` } });
    folderId = folder.id;
  });

  afterAll(async () => {
    await database.folder.delete({ where: { id: folderId } });
    await database.$disconnect();
  });

  it("persists and reads a bookmark through PostgreSQL", async () => {
    const created = await database.bookmark.create({
      data: { title: "Prisma", url: "https://www.prisma.io", folderId }
    });
    const found = await database.bookmark.findUnique({ where: { id: created.id }, include: { folder: true } });

    expect(found?.title).toBe("Prisma");
    expect(found?.folder.id).toBe(folderId);
  });
});
