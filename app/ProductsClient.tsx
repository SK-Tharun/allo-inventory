"use client";
import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import type { ProductDTO, StockEntry } from "@/lib/schemas";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/* ─────────────── Reserve Modal ─────────────── */
function ReserveModal({
  product, stock, onClose,
}: {
  product: ProductDTO;
  stock: StockEntry;
  onClose: () => void;
}) {
  const router = useRouter();
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: product.id, warehouseId: stock.warehouseId, quantity: qty }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Something went wrong.");
        return;
      }
      router.push(`/reservation/${data.id}`);
    } catch {
      setError("Network error — please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden" onClick={(e) => e.stopPropagation()}>
        {/* Modal header */}
        <div className="bg-indigo-600 px-6 py-5">
          <p className="text-xs font-semibold text-indigo-200 uppercase tracking-wider mb-1">Reserve Stock</p>
          <h2 className="text-lg font-bold text-white leading-snug">{product.name}</h2>
          <p className="text-sm text-indigo-200 mt-0.5">SKU: {product.sku}</p>
        </div>

        <div className="p-6 space-y-5">
          {/* Warehouse info */}
          <div className="flex items-start gap-3 bg-slate-50 rounded-xl p-4">
            <div className="mt-0.5">
              <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
              </svg>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-slate-800">{stock.warehouseName}</p>
              <p className="text-xs text-slate-500 mt-0.5">{stock.location}</p>
              <div className="flex items-center gap-3 mt-2 text-xs">
                <span className="text-slate-600">Total <strong>{stock.total}</strong></span>
                <span className="text-amber-600">Reserved <strong>{stock.reserved}</strong></span>
                <span className="text-emerald-600">Available <strong>{stock.available}</strong></span>
              </div>
            </div>
          </div>

          {/* Quantity picker */}
          <div>
            <label className="text-sm font-semibold text-slate-700 mb-2 block">Quantity</label>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                disabled={qty <= 1}
                className="w-9 h-9 rounded-lg border border-slate-300 flex items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-40 text-lg leading-none"
              >−</button>
              <span className="w-10 text-center text-xl font-bold text-slate-900">{qty}</span>
              <button
                onClick={() => setQty((q) => Math.min(stock.available, q + 1))}
                disabled={qty >= stock.available}
                className="w-9 h-9 rounded-lg border border-slate-300 flex items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-40 text-lg leading-none"
              >+</button>
              <span className="text-xs text-slate-500 ml-1">of {stock.available} available</span>
            </div>
          </div>

          {/* Hold notice */}
          <div className="flex items-start gap-2 text-xs text-amber-700 bg-amber-50 rounded-lg px-3 py-2.5">
            <svg className="w-4 h-4 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>Items will be held for <strong>10 minutes</strong>. Confirm your purchase before the timer runs out.</span>
          </div>

          {/* Error */}
          {error && (
            <div className="flex items-start gap-2 text-sm text-rose-700 bg-rose-50 rounded-lg px-3 py-2.5">
              <svg className="w-4 h-4 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <span>{error}</span>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3 pt-1">
            <Button variant="outline" className="flex-1" onClick={onClose} disabled={loading}>Cancel</Button>
            <Button variant="primary" className="flex-1" onClick={submit} disabled={loading || stock.available === 0}>
              {loading ? (
                <span className="flex items-center gap-2"><svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>Reserving…</span>
              ) : "Reserve Now"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─────────────── Product Card ─────────────── */
function StockBadge({ available }: { available: number }) {
  if (available === 0) return <Badge variant="red">Out of stock</Badge>;
  if (available <= 3) return <Badge variant="yellow">Only {available} left</Badge>;
  return <Badge variant="green">In stock</Badge>;
}

function ProductCard({ product, onReserve }: { product: ProductDTO; onReserve: (p: ProductDTO, s: StockEntry) => void }) {
  const totalAvailable = product.stock.reduce((s, sl) => s + sl.available, 0);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200">
      {/* Card header strip */}
      <div className="h-1.5 bg-gradient-to-r from-indigo-500 to-violet-500" />

      <div className="p-5">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div>
            <h3 className="font-bold text-slate-900 text-[15px] leading-snug">{product.name}</h3>
            <p className="text-xs text-slate-400 font-mono mt-0.5">{product.sku}</p>
          </div>
          <StockBadge available={totalAvailable} />
        </div>

        {product.description && (
          <p className="text-sm text-slate-500 mb-4 leading-relaxed line-clamp-2">{product.description}</p>
        )}

        {/* Warehouse rows */}
        <div className="space-y-2">
          {product.stock.map((sl) => (
            <div key={sl.warehouseId} className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-700 truncate">{sl.warehouseName}</p>
                <div className="flex items-center gap-2 mt-0.5 text-xs text-slate-500">
                  <span>{sl.available} avail</span>
                  {sl.reserved > 0 && <span className="text-amber-600">· {sl.reserved} reserved</span>}
                  <span className="text-slate-300">/ {sl.total} total</span>
                </div>
              </div>
              {/* Mini stock bar */}
              <div className="w-16 shrink-0">
                <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className={cn("h-full rounded-full transition-all", sl.available === 0 ? "bg-rose-400" : sl.available <= 3 ? "bg-amber-400" : "bg-emerald-400")}
                    style={{ width: `${sl.total ? Math.round((sl.available / sl.total) * 100) : 0}%` }}
                  />
                </div>
              </div>
              <Button
                size="sm"
                variant={sl.available === 0 ? "outline" : "primary"}
                disabled={sl.available === 0}
                onClick={() => onReserve(product, sl)}
                className="shrink-0 text-xs"
              >
                {sl.available === 0 ? "N/A" : "Reserve"}
              </Button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ─────────────── Main Products Client ─────────────── */
export function ProductsClient({ initialProducts }: { initialProducts: ProductDTO[] }) {
  const [products, setProducts] = useState<ProductDTO[]>(initialProducts);
  const [loading, setLoading] = useState(false);
  const [modal, setModal] = useState<{ product: ProductDTO; stock: StockEntry } | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/products");
      if (res.ok) setProducts(await res.json());
    } finally {
      setLoading(false);
    }
  }, []);

  const totalProducts = products.length;
  const inStock = products.filter((p) => p.stock.some((s) => s.available > 0)).length;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      {/* Page header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Product Catalog</h1>
          <p className="text-sm text-slate-500 mt-1">
            {inStock} of {totalProducts} products in stock across all warehouses
          </p>
        </div>
        <button
          onClick={refresh}
          disabled={loading}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-300 rounded-lg px-3.5 py-2 hover:bg-slate-50 transition-colors disabled:opacity-50 shadow-sm"
        >
          <svg className={cn("w-4 h-4", loading && "animate-spin")} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      {/* Products grid */}
      {products.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-slate-400">
          <svg className="w-16 h-16 mb-4 opacity-30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
          </svg>
          <p className="font-semibold text-lg">No products found</p>
          <p className="text-sm mt-1">Make sure the database is seeded and env vars are set.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} onReserve={(prod, stock) => setModal({ product: prod, stock })} />
          ))}
        </div>
      )}

      {modal && (
        <ReserveModal
          product={modal.product}
          stock={modal.stock}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  );
}
