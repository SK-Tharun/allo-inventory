import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = await prisma.reservation.findUnique({
    where: { id },
    include: { product: true, warehouse: true },
  });
  if (!r) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({
    id: r.id,
    productId: r.productId, productName: r.product.name, productSku: r.product.sku,
    warehouseId: r.warehouseId, warehouseName: r.warehouse.name,
    quantity: r.quantity, status: r.status,
    expiresAt: r.expiresAt.toISOString(), createdAt: r.createdAt.toISOString(),
  });
}
