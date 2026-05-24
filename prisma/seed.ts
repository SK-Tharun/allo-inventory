import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Seeding...");

  await prisma.reservation.deleteMany();
  await prisma.idempotencyRecord.deleteMany();
  await prisma.stockLevel.deleteMany();
  await prisma.product.deleteMany();
  await prisma.warehouse.deleteMany();

  const [wh1, wh2, wh3] = await Promise.all([
    prisma.warehouse.create({ data: { name: "Mumbai Central", location: "Mumbai, MH" } }),
    prisma.warehouse.create({ data: { name: "Delhi North", location: "New Delhi, DL" } }),
    prisma.warehouse.create({ data: { name: "Bangalore Hub", location: "Bengaluru, KA" } }),
  ]);

  const products = [
    { name: "Wireless Headphones Pro", sku: "WHP-001", description: "ANC, 30hr battery, premium over-ear sound." },
    { name: "Mechanical Keyboard TKL", sku: "MKB-002", description: "Cherry MX Browns, RGB, compact tenkeyless." },
    { name: "4K Webcam Ultra", sku: "WCM-003", description: "Auto-focus, built-in mic, low-light correction." },
    { name: "USB-C Hub 7-in-1", sku: "HUB-004", description: "HDMI 4K, 3×USB-A, SD reader, 100W PD." },
    { name: "Ergonomic Vertical Mouse", sku: "MSE-005", description: "Silent clicks, adjustable DPI, USB receiver." },
    { name: "Smart Watch Series X", sku: "SWX-006", description: "GPS, heart rate, SpO2, 7-day battery." },
  ];

  const created = await Promise.all(
    products.map((p) => prisma.product.create({ data: p }))
  );

  const stockMatrix = [
    // [productIdx, warehouseId, total, reserved]
    [0, wh1.id, 50, 3], [0, wh2.id, 30, 2], [0, wh3.id, 2, 1],   // headphones – low in BLR
    [1, wh1.id, 80, 10], [1, wh3.id, 40, 0],
    [2, wh1.id, 25, 5], [2, wh2.id, 15, 3],
    [3, wh1.id, 200, 0], [3, wh2.id, 150, 100], [3, wh3.id, 90, 20],
    [4, wh2.id, 60, 58], [4, wh3.id, 45, 44],
    [5, wh1.id, 3, 3],  [5, wh3.id, 12, 11],                   // smartwatch – very low / sold out
  ] as [number, string, number, number][];

  await Promise.all(
    stockMatrix.map(([pi, wid, total, reserved]) =>
      prisma.stockLevel.create({
        data: { productId: created[pi].id, warehouseId: wid, total, reserved },
      })
    )
  );

  console.log("✅ Done — 3 warehouses, 6 products, stock seeded.");
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
