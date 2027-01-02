import { sendNotification, setVapidDetails } from "web-push";
import { prisma } from "@/lib/prisma";

function configureVapid(): boolean {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject =
    process.env.VAPID_SUBJECT?.trim() || "mailto:admin@lumo.local";

  if (!publicKey || !privateKey) {
    return false;
  }

  setVapidDetails(subject, publicKey, privateKey);
  return true;
}

export async function sendWebPushToAllDevices(payload: {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  renotify?: boolean;
}): Promise<{ sent: number; removed: number }> {
  if (!configureVapid()) {
    return { sent: 0, removed: 0 };
  }

  const subscriptions = await prisma.pushSubscription.findMany();
  if (subscriptions.length === 0) {
    return { sent: 0, removed: 0 };
  }

  const jsonPayload = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url || "/",
    tag: payload.tag || "lumo-general",
    renotify: payload.renotify ?? true,
    silent: false,
    icon: "/icons/icon-192x192.png",
    badge: "/icons/lumo-badge-96.png",
  });

  let sent = 0;
  let removed = 0;

  await Promise.allSettled(
    subscriptions.map(async (sub) => {
      try {
        await sendNotification(
          {
            endpoint: sub.endpoint,
            keys: {
              p256dh: sub.p256dh,
              auth: sub.auth,
            },
          },
          jsonPayload
        );
        sent += 1;
      } catch (error) {
        const statusCode =
          typeof error === "object" &&
          error !== null &&
          "statusCode" in error
            ? Number((error as { statusCode?: number }).statusCode)
            : 0;

        if (statusCode === 404 || statusCode === 410) {
          await prisma.pushSubscription
            .delete({ where: { id: sub.id } })
            .catch(() => undefined);
          removed += 1;
        }
      }
    })
  );

  return { sent, removed };
}
