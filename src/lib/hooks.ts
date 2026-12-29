import { useEffect, useRef, useState } from "react";
import { useApp } from "./store";

export function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/** Facteur d'animation effectif (0 = aucune animation). */
export function useMotion(): number {
  const { settings } = useApp();
  if (settings.lite || prefersReducedMotion()) return 0;
  return settings.motion / 100;
}

/** Compteur animé : ne tourne que le temps d'une transition quand la valeur réelle change. */
export function useCountUp(value: number | null | undefined, ms = 800): number | null {
  const m = useMotion();
  const [shown, setShown] = useState<number | null>(value ?? null);
  const from = useRef<number>(0);
  const cur = useRef<number | null>(value ?? null);
  useEffect(() => {
    if (value == null) {
      cur.current = null;
      setShown(null);
      return;
    }
    if (m === 0) {
      cur.current = value;
      setShown(value);
      return;
    }
    from.current = cur.current ?? 0;
    const start = performance.now();
    const dur = ms * m;
    const a = from.current;
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / dur);
      const e = 1 - Math.pow(1 - k, 4);
      const v = a + (value - a) * e;
      cur.current = v;
      setShown(v);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, ms, m]);
  return shown;
}

/** Garde un élément monté le temps de son animation de sortie. */
export function usePresence(open: boolean, ms = 200) {
  const m = useMotion();
  const [mounted, setMounted] = useState(open);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (open) {
      setMounted(true);
      setLeaving(false);
      return;
    }
    if (!mounted) return;
    setLeaving(true);
    const t = setTimeout(() => {
      setMounted(false);
      setLeaving(false);
    }, ms * m);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  return { mounted, leaving };
}

export function fmtBytes(n: number | undefined | null, digits = 1): string {
  if (n == null) return "—";
  const u = ["o", "Ko", "Mo", "Go", "To"];
  let i = 0;
  let v = n;
  while (v >= 1024 && i < u.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toLocaleString("fr-FR", { maximumFractionDigits: i > 1 ? digits : 0 })} ${u[i]}`;
}

export function fmtDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  if (m < 1) return sec > 0 ? "< 1 min" : "0 min";
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return `${h} h ${String(m % 60).padStart(2, "0")}`;
}

export function fmtDate(ts: number | null | undefined): string {
  if (!ts) return "Jamais";
  return new Date(ts).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
}

export function hexToRgb(hex: string): string {
  const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(hex);
  if (!m) return "143 220 234";
  return `${parseInt(m[1], 16)} ${parseInt(m[2], 16)} ${parseInt(m[3], 16)}`;
}
