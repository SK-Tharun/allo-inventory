import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Tx = any;

export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const result = await prisma.$transaction(async (tx: Tx) => {
      const rows = await tx.$queryRaw<{ id: string; productId: string; warehouseId: string; quantity: number; status: string; expiresAt: Date; createdAt: Date }[]>`
        SELECT id, "productId", "warehouseId", quantity, status, "expiresAt", "createdAt"
        FROM "Reservation" WHERE id = ${id} FOR UPDATE`;

      if (!rows.length) return { ok: false, status: 404, error: "Reservation not found." };
      const res = rows[0];

      if (res.status === "RELEASED") {
        const full = await tx.reservation.findUnique({ where: { id }, include: { product: true, warehouse: true } });
        return { ok: true, reservation: full };
      }
      if (res.status === "CONFIRMED") {
        return { ok: false, status: 409, error: "Cannot release a confirmed reservation." };
      }

      await tx.reservation.update({ where: { id }, data: { status: "RELEASED" } });
      await tx.stockLevel.updateMany({
        where: { productId: res.productId, warehouseId: res.warehouseId },
        data: { reserved: { decrement: res.quantity } },
      });
      const full = await tx.reservation.findUnique({ where: { id }, include: { product: true, warehouse: true } });
      return { ok: true, reservation: full };
    });

    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });

    const r = result.reservation;
    return NextResponse.json({
      id: r.id, productId: r.productId, productName: r.product.name, productSku: r.product.sku,
      warehouseId: r.warehouseId, warehouseName: r.warehouse.name,
      quantity: r.quantity, status: r.status,
      expiresAt: r.expiresAt.toISOString(), createdAt: r.createdAt.toISOString(),
    });
  } catch (e) {
    console.error(`POST /api/reservations/${id}/release`, e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
