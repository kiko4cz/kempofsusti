import { internalMutation } from "./_generated/server";
import { hashPassword } from "./auth";

export const resetAdmin = internalMutation({
  args: {},
  handler: async (ctx) => {
    // List of all auth-related tables in this version of @convex-dev/auth
    const tables = [
      "users",
      "authAccounts",
      "authSessions",
      "authRefreshTokens",
      "authVerificationCodes",
      "authVerifiers",
      "authRateLimits"
    ] as const;

    console.log("Cleaning up auth tables...");
    for (const table of tables) {
      try {
        const docs = await ctx.db.query(table as any).collect();
        for (const doc of docs) {
          await ctx.db.delete(doc._id);
        }
      } catch (e) {
        console.log(`Table ${table} might not exist or encountered an error, skipping.`);
      }
    }

    console.log("Creating fresh admin user...");
    const userId = await ctx.db.insert("users", {
      email: "admin@kempofsusti.cz",
      name: "Admin",
      role: "admin",
    });

    await ctx.db.insert("authAccounts", {
      userId,
      provider: "password",
      providerAccountId: "admin@kempofsusti.cz",
      secret: await hashPassword("KempOfs2026!Adm#9x"),
    });

    console.log("Admin user created: admin@kempofsusti.cz / KempOfs2026!Adm#9x");
    return { success: true };
  },
});
