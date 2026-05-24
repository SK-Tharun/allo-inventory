import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { releaseExpiredReservations } from "@/lib/expiry";
import type { ProductDTO } from "@/lib/schemas";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyProduct = any;

export async function GET() {
  await releaseExpiredReservations();

  const products: AnyProduct[] = await prisma.product.findMany({
    include: { stockLevels: { include: { warehouse: true } } },
    orderBy: { name: "asc" },
  });

  const data: ProductDTO[] = products.map((p: AnyProduct) => ({
    id: p.id,
    name: p.name,
    description: p.description,
    sku: p.sku,
    stock: p.stockLevels.map((sl: AnyProduct) => ({
      warehouseId: sl.warehouseId,
      warehouseName: sl.warehouse.name,
      location: sl.warehouse.location,
      total: sl.total,
      reserved: sl.reserved,
      available: Math.max(0, sl.total - sl.reserved),
    })),
  }));

  return NextResponse.json(data);
}
