import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { NotFoundError, ValidationError } from "./errors.js";
import type { Database } from "./db.js";

const idSchema = z.string().min(1);
const nameSchema = z.string().trim().min(1).max(120);
const urlSchema = z.string().url().max(2048);
const pageSizeSchema = z.number().int().min(1).max(100).default(20);

type PageArgs = { first?: number | null; after?: string | null };
type BookmarkFilter = { folderId?: string | null; search?: string | null };

export function encodeCursor(id: string): string {
  return Buffer.from(id).toString("base64url");
}

export function decodeCursor(cursor: string): string {
  try {
    const id = Buffer.from(cursor, "base64url").toString("utf8");
    idSchema.parse(id);
    return id;
  } catch {
    throw new ValidationError("Invalid pagination cursor");
  }
}

function pageInfo<T extends { id: string }>(items: T[], requestedSize: number) {
  const hasNextPage = items.length > requestedSize;
  const pageItems = hasNextPage ? items.slice(0, requestedSize) : items;
  return {
    items: pageItems,
    pageInfo: {
      hasNextPage,
      hasPreviousPage: false,
      startCursor: pageItems[0] ? encodeCursor(pageItems[0].id) : null,
      endCursor: pageItems.at(-1) ? encodeCursor(pageItems.at(-1)!.id) : null
    }
  };
}

function pagination(args: PageArgs): { take: number; cursor?: { id: string }; skip?: number } {
  const first = pageSizeSchema.parse(args.first ?? 20);
  if (!args.after) return { take: first + 1 };
  return { take: first + 1, cursor: { id: decodeCursor(args.after) }, skip: 1 };
}

export async function listFolders(database: Database, args: PageArgs) {
  const requestedSize = pageSizeSchema.parse(args.first ?? 20);
  const [result, totalCount] = await Promise.all([
    database.folder.findMany({
      ...pagination(args),
      orderBy: { id: "asc" },
      include: { bookmarks: { orderBy: { createdAt: "desc" } } }
    }),
    database.folder.count()
  ]);
  return { ...pageInfo(result, requestedSize), totalCount };
}

export async function listBookmarks(database: Database, args: PageArgs, filter: BookmarkFilter) {
  const requestedSize = pageSizeSchema.parse(args.first ?? 20);
  const where: Prisma.BookmarkWhereInput = {};
  if (filter.folderId) where.folderId = idSchema.parse(filter.folderId);
  if (filter.search?.trim()) {
    where.OR = [
      { title: { contains: filter.search.trim(), mode: "insensitive" } },
      { url: { contains: filter.search.trim(), mode: "insensitive" } },
      { notes: { contains: filter.search.trim(), mode: "insensitive" } }
    ];
  }
  const [result, totalCount] = await Promise.all([
    database.bookmark.findMany({
      ...pagination(args),
      where,
      orderBy: { id: "asc" },
      include: { folder: true }
    }),
    database.bookmark.count({ where })
  ]);
  return { ...pageInfo(result, requestedSize), totalCount };
}

export async function createFolder(database: Database, name: string) {
  const parsedName = nameSchema.parse(name);
  try {
    return await database.folder.create({ data: { name: parsedName } });
  } catch (error) {
    if (error instanceof Error && error.message.includes("Unique constraint")) {
      throw new ValidationError("A folder with that name already exists");
    }
    throw error;
  }
}

export async function createBookmark(database: Database, input: { title: string; url: string; notes?: string | null; folderId: string }) {
  let title: string;
  let url: string;
  let folderId: string;
  try {
    title = nameSchema.parse(input.title);
    url = urlSchema.parse(input.url);
    folderId = idSchema.parse(input.folderId);
  } catch (error) {
    if (error instanceof z.ZodError) throw new ValidationError(error.issues[0]?.message ?? "Invalid bookmark input");
    throw error;
  }
  if (!(await database.folder.findUnique({ where: { id: folderId }, select: { id: true } }))) {
    throw new NotFoundError("Folder", folderId);
  }
  return database.bookmark.create({ data: { title, url, notes: input.notes?.trim() || null, folderId }, include: { folder: true } });
}

export async function updateBookmark(database: Database, id: string, input: { title?: string | null; url?: string | null; notes?: string | null; folderId?: string | null }) {
  const bookmarkId = idSchema.parse(id);
  if (!(await database.bookmark.findUnique({ where: { id: bookmarkId }, select: { id: true } }))) {
    throw new NotFoundError("Bookmark", bookmarkId);
  }
  const data: Prisma.BookmarkUpdateInput = {};
  if (input.title !== undefined && input.title !== null) data.title = nameSchema.parse(input.title);
  if (input.url !== undefined && input.url !== null) data.url = urlSchema.parse(input.url);
  if (input.notes !== undefined) data.notes = input.notes?.trim() || null;
  if (input.folderId !== undefined && input.folderId !== null) {
    const folderId = idSchema.parse(input.folderId);
    if (!(await database.folder.findUnique({ where: { id: folderId }, select: { id: true } }))) throw new NotFoundError("Folder", folderId);
    data.folder = { connect: { id: folderId } };
  }
  return database.bookmark.update({ where: { id: bookmarkId }, data, include: { folder: true } });
}

export async function moveBookmark(database: Database, id: string, targetFolderId: string) {
  const bookmarkId = idSchema.parse(id);
  const folderId = idSchema.parse(targetFolderId);
  const bookmark = await database.bookmark.findUnique({ where: { id: bookmarkId }, select: { id: true } });
  if (!bookmark) throw new NotFoundError("Bookmark", bookmarkId);
  const folder = await database.folder.findUnique({ where: { id: folderId }, select: { id: true } });
  if (!folder) throw new NotFoundError("Folder", folderId);
  return database.bookmark.update({
    where: { id: bookmarkId },
    data: { folder: { connect: { id: folderId } } },
    include: { folder: true }
  });
}

export async function deleteBookmark(database: Database, id: string) {
  const bookmarkId = idSchema.parse(id);
  try {
    return await database.bookmark.delete({ where: { id: bookmarkId } });
  } catch (error) {
    if (error instanceof Error && error.message.includes("Record to delete does not exist")) throw new NotFoundError("Bookmark", bookmarkId);
    throw error;
  }
}
