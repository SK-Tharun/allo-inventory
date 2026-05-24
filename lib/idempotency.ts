import { prisma } from "./prisma";
import { NextResponse } from "next/server";

export async function checkIdempotency(key: string, endpoint: string): Promise<NextResponse | null> {
  if (!key) return null;
  const rec = await prisma.idempotencyRecord.findUnique({ where: { key } });
  if (rec && rec.endpoint === endpoint) {
    return NextResponse.json(JSON.parse(rec.responseBody), { status: rec.statusCode });
  }
  return null;
}

export async function storeIdempotency(
  key: string, endpoint: string, statusCode: number, body: unknown
): Promise<void> {
  if (!key) return;
  await prisma.idempotencyRecord.upsert({
    where: { key },
    create: { key, endpoint, statusCode, responseBody: JSON.stringify(body) },
    update: {},
  });
}
