import type { Database } from "./db.js";
import * as service from "./services.js";

export type Context = { db: Database };

export const typeDefs = `#graphql
  type Folder { id: ID!, name: String!, bookmarks: [Bookmark!]!, createdAt: String!, updatedAt: String! }
  type Bookmark { id: ID!, title: String!, url: String!, notes: String, folderId: ID!, folder: Folder!, createdAt: String!, updatedAt: String! }
  type PageInfo { hasNextPage: Boolean!, hasPreviousPage: Boolean!, startCursor: String, endCursor: String }
  type FolderConnection { items: [Folder!]!, pageInfo: PageInfo!, totalCount: Int! }
  type BookmarkConnection { items: [Bookmark!]!, pageInfo: PageInfo!, totalCount: Int! }
  input CreateBookmarkInput { title: String!, url: String!, notes: String, folderId: ID! }
  input UpdateBookmarkInput { title: String, url: String, notes: String, folderId: ID }
  type Query {
    folders(first: Int, after: String): FolderConnection!
    bookmarks(first: Int, after: String, folderId: ID, search: String): BookmarkConnection!
  }
  type Mutation {
    createFolder(name: String!): Folder!
    createBookmark(title: String!, url: String!, notes: String, folderId: ID!): Bookmark!
    updateBookmark(id: ID!, input: UpdateBookmarkInput!): Bookmark!
    moveBookmark(id: ID!, targetFolderId: ID!): Bookmark!
    deleteBookmark(id: ID!): Bookmark!
  }
`;

export const resolvers = {
  Query: {
    folders: (_parent: unknown, args: { first?: number; after?: string }, context: Context) => service.listFolders(context.db, args),
    bookmarks: (_parent: unknown, args: { first?: number; after?: string; folderId?: string; search?: string }, context: Context) => service.listBookmarks(context.db, args, args)
  },
  Mutation: {
    createFolder: (_parent: unknown, args: { name: string }, context: Context) => service.createFolder(context.db, args.name),
    createBookmark: (_parent: unknown, args: { title?: string; url?: string; notes?: string | null; folderId?: string; input?: { title: string; url: string; notes?: string | null; folderId: string } }, context: Context) => {
      const input = args.input ?? { title: args.title!, url: args.url!, notes: args.notes, folderId: args.folderId! };
      return service.createBookmark(context.db, input);
    },
    updateBookmark: (_parent: unknown, args: { id: string; input: { title?: string | null; url?: string | null; notes?: string | null; folderId?: string | null } }, context: Context) => service.updateBookmark(context.db, args.id, args.input),
    moveBookmark: (_parent: unknown, args: { id: string; targetFolderId: string }, context: Context) => service.moveBookmark(context.db, args.id, args.targetFolderId),
    deleteBookmark: (_parent: unknown, args: { id: string }, context: Context) => service.deleteBookmark(context.db, args.id)
  }
};
