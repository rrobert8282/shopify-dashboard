import { prisma } from "@/server/db";

const WINDOW_MS = 60_000;
const MAX_ACTIONS_PER_WINDOW = 5;

/**
 * Records the action and returns true while the user is under the rolling
 * limit. Stored in Postgres because serverless instances share no memory.
 */
export async function checkRateLimit(userId: string, action: string): Promise<boolean> {
  const windowStart = new Date(Date.now() - WINDOW_MS);
  const recentCount = await prisma.rateLimitEvent.count({
    where: { userId, createdAt: { gte: windowStart } },
  });

  if (recentCount >= MAX_ACTIONS_PER_WINDOW) return false;

  await prisma.rateLimitEvent.create({ data: { userId, action } });
  return true;
}
