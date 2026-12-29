import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "../utils/cn";
import { fmtDuration, useCountUp, usePresence } from "../lib/hooks";
import { Icon, type IconName } from "./Icon";

export function Glass({ className, style, children, lift, radius, ...rest }: React.HTMLAttributes<HTMLDivElement> & { lift?: boolean; radius?: string }) {
  return (
    <div data-glow className={cn("glass", lift && "lift", className)} style={{ ...(radius ? ({ "--r": radius } as CSSProperties) : {}), ...style }} {...rest}>
      {children}
    </div>
  );
}

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "glass" | "ghost" | "accent" | "danger";
  size?: "md" | "sm";
  icon?: boolean;
  tip?: string;
};

export function Btn({ variant = "glass", size = "md", icon, tip, className, children, ...rest }: BtnProps) {
  return (
    <button
      data-tip={tip}
      className={cn("btn", `btn-${variant}`, size === "sm" && "btn-sm", icon && "btn-icon", className)}
      {...rest}
    >
      {children}
    </button>
  );
}

export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className="switch disabled:opacity-40"
      onClick={() => onChange(!checked)}
    />
  );
}

export function Slider({
  value,
  min,
  max,
  step = 1,
  onChange,
  format,
  disabled,
  label,
}: {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
  disabled?: boolean;
  label: string;
}) {
  const [drag, setDrag] = useState(false);
  const p = Math.max(0, Math.min(1, (value - min) / (max - min)));
  return (
    <div
      className="slider"
      data-drag={drag}
      data-off={disabled}
      style={{ "--p": p } as CSSProperties}
      onPointerDown={() => {
        if (disabled) return;
        setDrag(true);
        window.addEventListener("pointerup", () => setDrag(false), { once: true });
        window.addEventListener("pointercancel", () => setDrag(false), { once: true });
      }}
    >
      <div className="slider-track" />
      <div className="slider-fill" />
      <div className="slider-thumb" />
      <div className="slider-bubble">{format ? format(value) : value}</div>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        onBlur={() => setDrag(false)}
      />
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  className,
}: {
  value: T;
  options: { value: T; label: ReactNode }[];
  onChange: (v: T) => void;
  className?: string;
}) {
  const i = Math.max(0, options.findIndex((o) => o.value === value));
  return (
    <div className={cn("seg", className)} style={{ "--n": options.length, "--i": i } as CSSProperties} role="group">
      <div className="seg-ind" />
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Select<T extends string>({
  value,
  options,
  onChange,
  className,
  label,
}: {
  value: T;
  options: { value: T; label: string; hint?: string }[];
  onChange: (v: T) => void;
  className?: string;
  label: string;
}) {
  const [open, setOpen] = useState(false);
  const { mounted, leaving } = usePresence(open, 140);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, [open]);
  const cur = options.find((o) => o.value === value);
  return (
    <div ref={ref} className={cn("relative", className)}>
      <button
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="btn btn-glass w-full justify-between"
      >
        <span className="truncate">{cur?.label ?? "—"}</span>
        <Icon name="chevD" size={16} className={cn("transition-transform duration-300", open && "rotate-180")} />
      </button>
      {mounted && (
        <div className="menu top-[calc(100%+6px)] left-0" role="listbox" data-leaving={leaving}>
          {options.map((o) => (
            <button
              key={o.value}
              role="option"
              aria-selected={o.value === value}
              onClick={() => {
                onChange(o.value);
                setOpen(false);
              }}
            >
              <span>
                {o.label}
                {o.hint && <span className="faint block text-[0.7rem]">{o.hint}</span>}
              </span>
              {o.value === value && <Icon name="check" size={15} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  eyebrow,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  eyebrow?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const { mounted, leaving } = usePresence(open, 180);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [open, onClose]);
  if (!mounted) return null;
  return createPortal(
    <div className="scrim" data-leaving={leaving} onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <Glass className="modal p-7" radius="1.6rem" role="dialog" aria-modal="true" aria-label={title}>
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            {eyebrow && <div className="eyebrow mb-2">{eyebrow}</div>}
            <h2 className="title text-[1.6rem]">{title}</h2>
          </div>
          <Btn variant="ghost" size="sm" icon onClick={onClose} aria-label="Fermer">
            <Icon name="x" size={18} />
          </Btn>
        </div>
        <div className="text-[0.88rem] leading-relaxed">{children}</div>
        {footer && <div className="mt-7 flex flex-wrap justify-end gap-2.5">{footer}</div>}
      </Glass>
    </div>,
    document.body,
  );
}

export function PageHeader({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <header className="rise mb-8 flex flex-wrap items-end justify-between gap-4" style={{ "--i": 0 } as CSSProperties}>
      <div>
        <div className="eyebrow mb-3">{eyebrow}</div>
        <h1 className="title text-[2.4rem]">{title}</h1>
      </div>
      {children && <div className="flex items-center gap-2.5">{children}</div>}
    </header>
  );
}

export function AnimatedValue({ value, format }: { value: number | null | undefined; format: (n: number) => string }) {
  const v = useCountUp(value);
  return <>{v == null ? "—" : format(v)}</>;
}

export function Duration({ seconds }: { seconds: number }) {
  const v = useCountUp(Math.floor(seconds / 60) * 60);
  return <>{fmtDuration(v ?? 0)}</>;
}

export function Stat({
  icon,
  label,
  children,
  sub,
  i = 0,
}: {
  icon: IconName;
  label: string;
  children: ReactNode;
  sub?: ReactNode;
  i?: number;
}) {
  return (
    <Glass className="rise p-5" lift radius="1.3rem" style={{ "--i": i } as CSSProperties}>
      <div className="mb-5 flex items-center justify-between">
        <span className="eyebrow">{label}</span>
        <Icon name={icon} size={17} className="faint" />
      </div>
      <div className="title text-[1.9rem] tabular-nums">{children}</div>
      {sub && <div className="faint mt-1.5 text-[0.76rem] leading-snug">{sub}</div>}
    </Glass>
  );
}

export function Empty({ icon, title, children, action }: { icon: IconName; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="inset flex flex-col items-center px-6 py-10 text-center">
      <div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl border border-white/10 bg-white/5">
        <Icon name={icon} size={22} className="muted" />
      </div>
      <div className="mb-1.5 text-[0.95rem]">{title}</div>
      {children && <p className="muted mb-5 max-w-sm text-[0.8rem] leading-relaxed">{children}</p>}
      {action}
    </div>
  );
}

export function Row({ title, desc, children }: { title: string; desc?: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-6 py-3.5">
      <div className="min-w-0">
        <div className="text-[0.88rem]">{title}</div>
        {desc && <div className="faint mt-0.5 text-[0.75rem] leading-snug">{desc}</div>}
      </div>
      <div className="flex flex-none items-center gap-3">{children}</div>
    </div>
  );
}

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "ok" | "warn" | "accent" }) {
  const t = {
    neutral: "border-white/10 bg-white/5 text-[var(--fg-2)]",
    ok: "border-emerald-300/25 bg-emerald-300/10 text-emerald-200/90",
    warn: "border-amber-300/25 bg-amber-300/10 text-amber-200/90",
    accent: "border-[rgb(var(--accent)/.35)] bg-[rgb(var(--accent)/.1)] text-[rgb(var(--accent))]",
  }[tone];
  return <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.7rem] tracking-wide", t)}>{children}</span>;
}

export function Dot({ tone }: { tone: "ok" | "warn" | "off" | "busy" }) {
  const c = { ok: "bg-emerald-300", warn: "bg-amber-300", off: "bg-white/30", busy: "bg-[rgb(var(--accent))]" }[tone];
  return <span className={cn("inline-block h-1.5 w-1.5 rounded-full", c)} />;
}

export function Progress({ value }: { value: number }) {
  return (
    <div className="bar">
      <i style={{ "--v": Math.max(0, Math.min(1, value)) } as CSSProperties} />
    </div>
  );
}
