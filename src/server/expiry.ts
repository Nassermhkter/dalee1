import { and, isNotNull, lte, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { advertisements } from '../db/schema.ts';

let lastSweepAt = 0;

export async function syncExpiredAdvertisements(force = false): Promise<number> {
  const nowMs = Date.now();
  if (!force && nowMs - lastSweepAt < 15_000) {
    return 0;
  }
  lastSweepAt = nowMs;
  try {
    const now = new Date();
    const updated = await db
      .update(advertisements)
      .set({ status: 'expired', updatedAt: now })
      .where(
        and(
          eq(advertisements.status, 'active'),
          isNotNull(advertisements.expiresAt),
          lte(advertisements.expiresAt, now)
        )
      )
      .returning({ id: advertisements.id });

    return updated.length;
  } catch (error) {
    console.error('Error syncing expired advertisements:', error);
    return 0;
  }
}
