import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkIdempotency, storeIdempotency } from "@/lib/idempotency";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Tx = any;

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const iKey = req.headers.get("Idempotency-Key") ?? "";
  const endpoint = `POST /api/reservations/${id}/confirm`;

  try {
    if (iKey) {
      const cached = await checkIdempotency(iKey, endpoint);
      if (cached) return cached;
    }

    const result = await prisma.$transaction(async (tx: Tx) => {
      const rows = await tx.$queryRaw<{ id: string; productId: string; warehouseId: string; quantity: number; status: string; expiresAt: Date; createdAt: Date }[]>`
        SELECT id, "productId", "warehouseId", quantity, status, "expiresAt", "createdAt"
        FROM "Reservation" WHERE id = ${id} FOR UPDATE`;

      if (!rows.length) return { ok: false, status: 404, error: "Reservation not found." };
      const res = rows[0];

      if (res.status === "CONFIRMED") {
        const full = await tx.reservation.findUnique({ where: { id }, include: { product: true, warehouse: true } });
        return { ok: true, reservation: full };
      }
      if (res.status === "RELEASED") {
        return { ok: false, status: 410, error: "Reservation already released.", code: "ALREADY_RELEASED" };
      }
      if (new Date() > new Date(res.expiresAt)) {
        // auto-release
        await tx.reservation.update({ where: { id }, data: { status: "RELEASED" } });
        await tx.stockLevel.updateMany({
          where: { productId: res.productId, warehouseId: res.warehouseId },
          data: { reserved: { decrement: res.quantity } },
        });
        return { ok: false, status: 410, error: "Reservation has expired.", code: "EXPIRED" };
      }

      // Confirm: decrement total & reserved together
      await tx.reservation.update({ where: { id }, data: { status: "CONFIRMED" } });
      await tx.stockLevel.updateMany({
        where: { productId: res.productId, warehouseId: res.warehouseId },
        data: { total: { decrement: res.quantity }, reserved: { decrement: res.quantity } },
      });
      const full = await tx.reservation.findUnique({ where: { id }, include: { product: true, warehouse: true } });
      return { ok: true, reservation: full };
    });

    if (!result.ok) {
      const body = { error: result.error, ...("code" in result ? { code: result.code } : {}) };
      const statusCode = result.status ?? 500;
      if (iKey) await storeIdempotency(iKey, endpoint, statusCode, body);
      return NextResponse.json(body, { status: statusCode });
    }

    const r = result.reservation;
    const body = {
      id: r.id, productId: r.productId, productName: r.product.name, productSku: r.product.sku,
      warehouseId: r.warehouseId, warehouseName: r.warehouse.name,
      quantity: r.quantity, status: r.status,
      expiresAt: r.expiresAt.toISOString(), createdAt: r.createdAt.toISOString(),
    };
    if (iKey) await storeIdempotency(iKey, endpoint, 200, body);
    return NextResponse.json(body);
  } catch (e) {
    console.error(`POST /api/reservations/${id}/confirm`, e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
