import { ProductsClient } from "./ProductsClient";

export const dynamic = "force-dynamic";

async function getProducts() {
  const base = process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:3000";
  try {
    const res = await fetch(`${base}/api/products`, { cache: "no-store" });
    if (!res.ok) return [];
    return res.json();
  } catch { return []; }
}

export default async function HomePage() {
  const products = await getProducts();
  return <ProductsClient initialProducts={products} />;
}
