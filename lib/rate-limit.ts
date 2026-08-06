import { prisma } from "@/lib/prisma";

const WINDOW_MS = 60_000;
const MAX_ACTIONS_PER_WINDOW = 5;

/**
 * Returns true and records the action when the user remains under the
 * rolling limit; otherwise returns false.
 */
export async function checkRateLimit(
  userId: string,
  action: string
): Promise<boolean> {
  const windowStart = new Date(Date.now() - WINDOW_MS);

  const recentCount = await prisma.rateLimitEvent.count({
    where: {
      userId,
      createdAt: {
        gte: windowStart,
      },
    },
  });

  if (recentCount >= MAX_ACTIONS_PER_WINDOW) {
    return false;
  }

  await prisma.rateLimitEvent.create({
    data: {
      userId,
      action,
    },
  });

  return true;
}