"use client";
import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import type { ReservationDTO } from "@/lib/schemas";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Countdown } from "@/components/Countdown";
import { cn } from "@/lib/utils";

function StatusBanner({ status, expired }: { status: string; expired: boolean }) {
  const cfg = {
    PENDING:   { bg: "bg-indigo-600", label: "Reservation Pending", icon: "clock" },
    CONFIRMED: { bg: "bg-emerald-600", label: "Purchase Confirmed", icon: "check" },
    RELEASED:  { bg: "bg-slate-500",   label: "Reservation Released", icon: "x" },
  }[status] ?? { bg: "bg-slate-500", label: status, icon: "x" };

  const effectiveLabel = expired && status === "PENDING" ? "Reservation Expired" : cfg.label;
  const effectiveBg    = expired && status === "PENDING" ? "bg-rose-600" : cfg.bg;

  return (
    <div className={cn("px-6 py-5 text-white", effectiveBg)}>
      <div className="flex items-center gap-3 mb-1">
        {cfg.icon === "clock" && !expired && (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        )}
        {(cfg.icon === "check" || (expired && status === "PENDING")) && (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            {status === "CONFIRMED"
              ? <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              : <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M12 3a9 9 0 100 18A9 9 0 0012 3z" />}
          </svg>
        )}
        {cfg.icon === "x" && status === "RELEASED" && (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        )}
        <span className="text-xs font-semibold uppercase tracking-wider opacity-80">
          {expired && status === "PENDING" ? "Expired" : status}
        </span>
      </div>
      <h1 className="text-xl font-extrabold">{effectiveLabel}</h1>
    </div>
  );
}

export function ReservationClient({ initial }: { initial: ReservationDTO }) {
  const router = useRouter();
  const [res, setRes] = useState<ReservationDTO>(initial);
  const [expired, setExpired] = useState(() => new Date(initial.expiresAt) <= new Date());
  const [confirming, setConfirming] = useState(false);
  const [releasing, setReleasing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (new Date(res.expiresAt) <= new Date()) setExpired(true);
  }, [res.expiresAt]);

  const handleExpire = useCallback(() => setExpired(true), []);

  async function confirm() {
    setConfirming(true);
    setError(null);
    try {
      const r = await fetch(`/api/reservations/${res.id}/confirm`, { method: "POST" });
      const data = await r.json();
      if (!r.ok) { setError(data.error ?? "Failed to confirm."); if (r.status === 410) setExpired(true); return; }
      setRes(data);
    } catch { setError("Network error. Try again."); }
    finally { setConfirming(false); }
  }

  async function release() {
    setReleasing(true);
    setError(null);
    try {
      const r = await fetch(`/api/reservations/${res.id}/release`, { method: "POST" });
      const data = await r.json();
      if (!r.ok) { setError(data.error ?? "Failed to cancel."); return; }
      setRes(data);
    } catch { setError("Network error. Try again."); }
    finally { setReleasing(false); }
  }

  const isActive = res.status === "PENDING" && !expired;

  return (
    <div className="max-w-lg mx-auto px-4 py-8">
      {/* Back */}
      <button onClick={() => router.push("/")} className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800 mb-5 transition-colors">
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
        </svg>
        Back to catalog
      </button>

      <div className="bg-white rounded-2xl shadow-md overflow-hidden border border-slate-200">
        <StatusBanner status={res.status} expired={expired} />

        <div className="p-6 space-y-5">
          {/* Reservation ID */}
          <div className="text-xs font-mono text-slate-400">
            Reservation <span className="text-slate-600">{res.id}</span>
          </div>

          {/* Details grid */}
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: "Product", value: res.productName },
              { label: "SKU", value: res.productSku },
              { label: "Warehouse", value: res.warehouseName },
              { label: "Quantity", value: `${res.quantity} unit${res.quantity !== 1 ? "s" : ""}` },
              { label: "Created", value: new Date(res.createdAt).toLocaleString() },
              { label: "Status", value: (
                  <Badge variant={res.status === "CONFIRMED" ? "green" : res.status === "RELEASED" ? "gray" : expired ? "red" : "indigo"}>
                    {expired && res.status === "PENDING" ? "Expired" : res.status}
                  </Badge>
              )},
            ].map(({ label, value }) => (
              <div key={label} className="bg-slate-50 rounded-xl px-4 py-3">
                <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-1">{label}</p>
                <div className="text-sm font-semibold text-slate-800">{value}</div>
              </div>
            ))}
          </div>

          {/* Countdown — only for active pending */}
          {res.status === "PENDING" && (
            <div className={cn(
              "flex items-center justify-between rounded-xl px-4 py-3",
              expired ? "bg-rose-50 border border-rose-200" : "bg-indigo-50 border border-indigo-200"
            )}>
              <div>
                <p className="text-xs font-medium text-slate-500 uppercase tracking-wide mb-0.5">
                  {expired ? "Reservation expired" : "Time remaining"}
                </p>
                <div className="text-2xl font-black">
                  <Countdown expiresAt={res.expiresAt} onExpire={handleExpire} />
                </div>
              </div>
              {!expired && (
                <svg className="w-8 h-8 text-indigo-400 opacity-60" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              )}
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="flex items-start gap-2 text-sm text-rose-700 bg-rose-50 rounded-xl px-4 py-3 border border-rose-200">
              <svg className="w-4 h-4 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <span>{error}</span>
            </div>
          )}

          {/* Actions */}
          {isActive && (
            <div className="flex gap-3 pt-1">
              <Button variant="outline" className="flex-1" onClick={release} disabled={releasing || confirming}>
                {releasing ? (
                  <span className="flex items-center gap-2"><svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>Cancelling…</span>
                ) : (
                  <span className="flex items-center gap-1.5">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                    Cancel
                  </span>
                )}
              </Button>
              <Button variant="success" className="flex-1" onClick={confirm} disabled={confirming || releasing}>
                {confirming ? (
                  <span className="flex items-center gap-2"><svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>Confirming…</span>
                ) : (
                  <span className="flex items-center gap-1.5">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                    Confirm Purchase
                  </span>
                )}
              </Button>
            </div>
          )}

          {res.status === "CONFIRMED" && (
            <div className="space-y-3">
              <div className="flex items-start gap-3 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3">
                <svg className="w-5 h-5 text-emerald-600 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <div>
                  <p className="text-sm font-semibold text-emerald-800">Purchase confirmed!</p>
                  <p className="text-xs text-emerald-700 mt-0.5">Your order has been placed and stock has been decremented.</p>
                </div>
              </div>
              <Button variant="primary" className="w-full" onClick={() => router.push("/")}>
                Continue Shopping
              </Button>
            </div>
          )}

          {(res.status === "RELEASED" || (expired && res.status === "PENDING")) && (
            <div className="space-y-3">
              <div className="flex items-start gap-3 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3">
                <svg className="w-5 h-5 text-slate-400 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <p className="text-sm text-slate-600">
                  {res.status === "RELEASED"
                    ? "This reservation has been released. Items are available for others."
                    : "Your hold expired. Items have been returned to stock."}
                </p>
              </div>
              <Button variant="outline" className="w-full" onClick={() => router.push("/")}>
                Back to Products
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
