import { describe, expect, it } from "vitest";
import { resolvers } from "../src/schema.js";
import type { Context } from "../src/schema.js";
import { NotFoundError, ValidationError } from "../src/errors.js";

function contextWith(database: Record<string, unknown>): Context {
  return { db: database as unknown as Context["db"] };
}

const folder = { id: "folder-1", name: "Reading", createdAt: new Date(), updatedAt: new Date(), bookmarks: [] };
const bookmark = { id: "bookmark-1", title: "GraphQL", url: "https://graphql.org", notes: null, folder, createdAt: new Date(), updatedAt: new Date() };

describe("GraphQL resolvers", () => {
  it("creates a bookmark in an existing folder", async () => {
    const database = {
      folder: { findUnique: async () => ({ id: folder.id }) },
      bookmark: { create: async () => bookmark }
    };

    const result = await resolvers.Mutation.createBookmark(null, {
      input: { title: "GraphQL", url: "https://graphql.org", folderId: folder.id }
    }, contextWith(database));

    expect(result).toEqual(bookmark);
  });

  it("rejects a bookmark when its folder does not exist", async () => {
    const database = { folder: { findUnique: async () => null } };

    await expect(resolvers.Mutation.createBookmark(null, {
      input: { title: "GraphQL", url: "https://graphql.org", folderId: "missing" }
    }, contextWith(database))).rejects.toBeInstanceOf(NotFoundError);
  });

  it("rejects invalid bookmark URLs before persistence", async () => {
    let created = false;
    const database = {
      folder: { findUnique: async () => ({ id: folder.id }) },
      bookmark: { create: async () => { created = true; return bookmark; } }
    };

    await expect(resolvers.Mutation.createBookmark(null, {
      input: { title: "GraphQL", url: "not-a-url", folderId: folder.id }
    }, contextWith(database))).rejects.toBeInstanceOf(ValidationError);
    expect(created).toBe(false);
  });

  it("moves a bookmark to an existing folder", async () => {
    let movedFolderId: string | undefined;
    const database = {
      bookmark: {
        findUnique: async () => ({ id: bookmark.id }),
        update: async ({ data }: { data: { folder: { connect: { id: string } } } }) => {
          movedFolderId = data.folder.connect.id;
          return { ...bookmark, folderId: movedFolderId };
        }
      },
      folder: { findUnique: async () => ({ id: "folder-2" }) }
    };

    const result = await resolvers.Mutation.moveBookmark(null, {
      id: bookmark.id,
      targetFolderId: "folder-2"
    }, contextWith(database));

    expect(result.folderId).toBe("folder-2");
    expect(movedFolderId).toBe("folder-2");
  });

  it("returns a not found error when moving an unknown bookmark", async () => {
    const database = {
      bookmark: { findUnique: async () => null },
      folder: { findUnique: async () => ({ id: "folder-2" }) }
    };

    await expect(resolvers.Mutation.moveBookmark(null, {
      id: "invalid-id",
      targetFolderId: "folder-2"
    }, contextWith(database))).rejects.toBeInstanceOf(NotFoundError);
  });
});
