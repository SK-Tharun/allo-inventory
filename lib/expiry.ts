// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Tx = any;
import { prisma } from "./prisma";

export async function releaseExpiredReservations(): Promise<number> {
  const expired = await prisma.reservation.findMany({
    where: { status: "PENDING", expiresAt: { lt: new Date() } },
  });
  if (!expired.length) return 0;

  await prisma.$transaction(async (tx: Tx) => {
    for (const r of expired) {
      await tx.reservation.update({ where: { id: r.id }, data: { status: "RELEASED" } });
      await tx.stockLevel.updateMany({
        where: { productId: r.productId, warehouseId: r.warehouseId },
        data: { reserved: { decrement: r.quantity } },
      });
    }
  });
  return expired.length;
}
