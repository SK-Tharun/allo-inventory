"use client";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export function Countdown({ expiresAt, onExpire }: { expiresAt: string; onExpire?: () => void }) {
  const calc = () => Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000));
  const [secs, setSecs] = useState(calc);

  useEffect(() => {
    if (secs <= 0) { onExpire?.(); return; }
    const t = setInterval(() => {
      const remaining = calc();
      setSecs(remaining);
      if (remaining <= 0) { clearInterval(t); onExpire?.(); }
    }, 1000);
    return () => clearInterval(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expiresAt]);

  const m = String(Math.floor(secs / 60)).padStart(2, "0");
  const s = String(secs % 60).padStart(2, "0");
  const urgent = secs > 0 && secs <= 60;
  const expired = secs === 0;

  return (
    <span className={cn(
      "font-mono font-bold tabular-nums",
      expired ? "text-rose-600" : urgent ? "text-amber-600" : "text-emerald-600"
    )}>
      {expired ? "Expired" : `${m}:${s}`}
    </span>
  );
}
