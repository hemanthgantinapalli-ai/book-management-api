import { ApolloServer } from "@apollo/server";
import { startStandaloneServer } from "@apollo/server/standalone";
import { db } from "./db.js";
import { typeDefs, resolvers } from "./schema.js";

const server = new ApolloServer({ typeDefs, resolvers });
const port = Number(process.env.PORT ?? 4000);

const { url } = await startStandaloneServer(server, {
  listen: { port },
  context: async () => ({ db })
});
console.log(`GraphQL API ready at ${url}`);

process.on("SIGTERM", async () => {
  await db.$disconnect();
});
