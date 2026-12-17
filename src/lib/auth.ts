import NextAuth from "next-auth";
import { authConfig } from "@/lib/auth.config";
import { prisma } from "@/lib/prisma";

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  callbacks: {
    async signIn({ user }) {
      const allowedEmail = process.env.ALLOWED_USER_EMAIL?.trim().toLowerCase();
      const userEmail = user.email?.trim().toLowerCase();

      if (!allowedEmail || !userEmail || userEmail !== allowedEmail) {
        return false;
      }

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

      return true;
    },
  },
});

export async function requireOwnerSession() {
  const session = await auth();
  const allowedEmail = process.env.ALLOWED_USER_EMAIL?.trim().toLowerCase();
  const sessionEmail = session?.user?.email?.trim().toLowerCase();

  if (!session || !sessionEmail || !allowedEmail || sessionEmail !== allowedEmail) {
    throw new Error("Akses ditolak: Sesi tidak sah.");
  }

  return session;
}
