import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { acquireLock, releaseLock } from "@/lib/redis";
import { ReserveBodySchema } from "@/lib/schemas";
import { checkIdempotency, storeIdempotency } from "@/lib/idempotency";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Tx = any;

const EXPIRY_MIN = Number(process.env.RESERVATION_EXPIRY_MINUTES ?? "10");

export async function POST(req: NextRequest) {
  let lockKey: string | null = null;
  try {
    const body = await req.json();
    const parsed = ReserveBodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid input", details: parsed.error.flatten() }, { status: 400 });
    }
    const { productId, warehouseId, quantity } = parsed.data;

    // Idempotency check
    const iKey = req.headers.get("Idempotency-Key") ?? "";
    const endpoint = "POST /api/reservations";
    if (iKey) {
      const cached = await checkIdempotency(iKey, endpoint);
      if (cached) return cached;
    }

    // Distributed lock — one request per product+warehouse at a time
    lockKey = `${productId}:${warehouseId}`;
    const got = await acquireLock(lockKey, 10);
    if (!got) {
      return NextResponse.json(
        { error: "Reservation in progress for this item, retry in a moment.", code: "LOCK_CONTENTION" },
        { status: 503 }
      );
    }

    // Transaction with SELECT FOR UPDATE
    const result = await prisma.$transaction(async (tx: Tx) => {
      const rows = await tx.$queryRaw<{ id: string; total: number; reserved: number }[]>`
        SELECT id, total, reserved FROM "StockLevel"
        WHERE "productId" = ${productId} AND "warehouseId" = ${warehouseId}
        FOR UPDATE`;

      if (!rows.length) return { ok: false, status: 404, error: "No stock record for this product/warehouse." };

      const { id: slId, total, reserved } = rows[0];
      const available = total - reserved;
      if (available < quantity) {
        return { ok: false, status: 409, error: `Not enough stock. Available: ${available}, requested: ${quantity}.`, code: "INSUFFICIENT_STOCK" };
      }

      await tx.stockLevel.update({ where: { id: slId }, data: { reserved: { increment: quantity } } });

      const expiresAt = new Date(Date.now() + EXPIRY_MIN * 60_000);
      const reservation = await tx.reservation.create({
        data: { productId, warehouseId, quantity, status: "PENDING", expiresAt },
        include: { product: true, warehouse: true },
      });

      return { ok: true, reservation };
    });

    if (!result.ok) {
      const resBody = { error: result.error, ...("code" in result ? { code: result.code } : {}) };
      const statusCode = result.status ?? 500;
      if (iKey) await storeIdempotency(iKey, endpoint, statusCode, resBody);
      return NextResponse.json(resBody, { status: statusCode });
    }

    const r = result.reservation;
    const resBody = {
      id: r.id,
      productId: r.productId, productName: r.product.name, productSku: r.product.sku,
      warehouseId: r.warehouseId, warehouseName: r.warehouse.name,
      quantity: r.quantity, status: r.status,
      expiresAt: r.expiresAt.toISOString(), createdAt: r.createdAt.toISOString(),
    };
    if (iKey) await storeIdempotency(iKey, endpoint, 201, resBody);
    return NextResponse.json(resBody, { status: 201 });
  } catch (e) {
    console.error("POST /api/reservations", e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  } finally {
    if (lockKey) await releaseLock(lockKey).catch(() => {});
  }
}
