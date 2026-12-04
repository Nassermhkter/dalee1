import { and, isNotNull, lte, eq, inArray } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { advertisementCredits, advertisements, packagePurchases } from '../db/schema.ts';

let lastSweepAt = 0;

export async function syncExpiredAdvertisements(force = false): Promise<number> {
  const nowMs = Date.now();
  if (!force && nowMs - lastSweepAt < 15_000) {
    return 0;
  }
  lastSweepAt = nowMs;
  try {
    const now = new Date();
    const [updatedAds] = await Promise.all([
      db
        .update(advertisements)
        .set({ status: 'expired', updatedAt: now })
        .where(
          and(
            eq(advertisements.status, 'active'),
            isNotNull(advertisements.expiresAt),
            lte(advertisements.expiresAt, now)
          )
        )
        .returning({ id: advertisements.id }),
      db
        .update(packagePurchases)
        .set({ status: 'expired', updatedAt: now })
        .where(
          and(
            eq(packagePurchases.status, 'active'),
            isNotNull(packagePurchases.expiresAt),
            lte(packagePurchases.expiresAt, now)
          )
        ),
      db
        .update(advertisementCredits)
        .set({ status: 'expired', updatedAt: now })
        .where(
          and(
            inArray(advertisementCredits.status, ['active', 'exhausted']),
            lte(advertisementCredits.expiresAt, now)
          )
        ),
    ]);

    return updatedAds.length;
  } catch (error) {
    console.error('Error syncing expired records:', error);
    return 0;
  }
}
