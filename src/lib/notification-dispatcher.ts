import { prisma } from "@/lib/prisma";
import { sendTelegramMessage } from "@/lib/telegram";
import { sendWebPushToAllDevices } from "@/lib/webpush";

export type NotificationChannelType =
  | "BRIEFING"
  | "TASK_REMINDER"
  | "CHECKIN"
  | "HABIT"
  | "WEEKLY_WRAP"
  | "CUSTOM";

export async function dispatchNotification(params: {
  title: string;
  body: string;
  channel: NotificationChannelType;
  linkUrl?: string;
  tag?: string;
}) {
  const { title, body, channel, linkUrl = "/", tag } = params;

  await prisma.notificationHistory.create({
    data: {
      title,
      body,
      channel,
      linkUrl,
    },
  });

  const profile = await prisma.userProfile.findUnique({
    where: { id: "fauzan-primary" },
    select: {
      pushEnabled: true,
      telegramEnabled: true,
      telegramChatId: true,
    },
  });

  const tasks: Promise<unknown>[] = [];

  if (profile?.pushEnabled !== false) {
    tasks.push(
      sendWebPushToAllDevices({
        title,
        body,
        url: linkUrl,
        tag: tag || `lumo-${channel.toLowerCase()}`,
        renotify: true,
      })
    );
  }

  if (profile?.telegramEnabled && profile.telegramChatId) {
    tasks.push(
      sendTelegramMessage({
        chatId: profile.telegramChatId,
        title: channel === "CUSTOM" ? `🔔 ${title}` : title,
        text: body,
      })
    );
  }

  await Promise.allSettled(tasks);
}
