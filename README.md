# Book Manager GraphQL API

A small TypeScript GraphQL API for organizing bookmarks into folders. It uses Apollo Server, Prisma, PostgreSQL, and Vitest.

## Setup

Requirements: [Bun](https://bun.sh) and Docker Desktop.

```sh
git clone <your-repository-url>
cd book_manager
copy .env.example .env          # PowerShell: Copy-Item .env.example .env
docker compose up -d
bun install
bun run gendb
bun run db:migrate
bun run dev
```

The API is available at `http://localhost:4000/`.

## Environment Variables

- `DATABASE_URL`: PostgreSQL connection string. The example points to the included Docker database.
- `PORT`: HTTP port, defaulting to `4000`.

## Database

`docker compose up -d` starts PostgreSQL 16 with database `book_manager`, user `book_manager`, and password `book_manager`. Prisma models live in `prisma/schema.prisma`; migrations are generated with `bun run db:migrate` and applied in deployed environments with `bunx prisma migrate deploy`.

## Running Tests

```sh
bun run test                 # unit tests
bun run test:integration     # requires Docker PostgreSQL and applies migrations first
bun run sanity               # lint, typecheck, and unit tests
```

The integration test uses the real database when `RUN_INTEGRATION=true`.

## API

Queries:

- `bookmarks(first, after, folderId, search)`: paginated bookmarks with `totalCount`, optionally filtered by folder and case-insensitive search across title, URL, and notes.
- `folders(first, after)`: paginated folders with nested bookmarks and `totalCount`.

Mutations:

- `createFolder(name)`
- `createBookmark(title, url, notes, folderId)`
- `updateBookmark(id, input)`: update fields and optionally move to another folder.
- `moveBookmark(id, targetFolderId)`: move a bookmark to another existing folder.
- `deleteBookmark(id)`

Invalid URLs, empty names, invalid cursors, duplicate folder names, and missing folders/bookmarks return clear GraphQL errors.

## How I'd Extend This

For production, I would add authentication and authorization at the context boundary, cursor indexes tuned to the chosen sort order, a search index for larger collections, request-level caching, structured logs and tracing, rate limits, and API versioning. Horizontal scaling would use stateless API instances with managed PostgreSQL connection pooling and migration deployment in CI.
