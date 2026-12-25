import { cache } from "react";
import NextAuth from "next-auth";
import { authConfig } from "@/lib/auth.config";
import { prisma } from "@/lib/prisma";

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  logger: {
    error(error) {
      const err = error as {
        name?: unknown;
        type?: unknown;
        cause?: { err?: { name?: unknown; code?: unknown }; name?: unknown; code?: unknown };
      } | null;
      const causeObj = err?.cause?.err ?? err?.cause;
      console.error("[auth]", {
        name: typeof err?.name === "string" ? err.name : "AuthError",
        type: typeof err?.type === "string" ? err.type : undefined,
        causeName:
          typeof causeObj?.name === "string" ? causeObj.name : undefined,
        causeCode:
          typeof causeObj?.code === "string" ? causeObj.code : undefined,
      });
    },
  },
  callbacks: {
    async signIn({ user }) {
      const allowedEmail = process.env.ALLOWED_USER_EMAIL?.trim().toLowerCase();
      const userEmail = user.email?.trim().toLowerCase();

      if (!allowedEmail || !userEmail || userEmail !== allowedEmail) {
        return false;
      }

      try {
        await prisma.userProfile.upsert({
          where: { id: "fauzan-primary" },
          update: {
            email: userEmail,
            ...(user.name ? { name: user.name } : {}),
          },
          create: {
            id: "fauzan-primary",
            email: userEmail,
            name: user.name || "Fauzan",
          },
        });
      } catch (error) {
        const err = error as {
          name?: unknown;
          code?: unknown;
          clientVersion?: unknown;
          meta?: { table?: unknown };
        } | null;
        console.error("[auth/signIn]", {
          name: typeof err?.name === "string" ? err.name : "UnknownError",
          code: typeof err?.code === "string" ? err.code : undefined,
          table:
            typeof err?.meta?.table === "string" ? err.meta.table : undefined,
          clientVersion:
            typeof err?.clientVersion === "string"
              ? err.clientVersion
              : undefined,
        });
        throw error;
      }

      return true;
    },
  },
});

export const getCachedSession = cache(async () => auth());

export async function requireOwnerSession() {
  const session = await getCachedSession();
  const allowedEmail = process.env.ALLOWED_USER_EMAIL?.trim().toLowerCase();
  const sessionEmail = session?.user?.email?.trim().toLowerCase();

  if (!session || !sessionEmail || !allowedEmail || sessionEmail !== allowedEmail) {
    throw new Error("Akses ditolak: Sesi tidak sah.");
  }

  return session;
}
