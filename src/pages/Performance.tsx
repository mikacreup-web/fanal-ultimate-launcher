import type { CSSProperties } from "react";
import { GAMES, LEVELS, PRESETS, FPS_OPTIONS, fpsLabel, loadIndex, presetValues, type PerfKey } from "../data/games";
import FanalPerformance from "../components/FanalPerformance";
import { useApp } from "../lib/store";
import type { GameId, PerfValues, PresetId } from "../types";
import { GameTabs } from "../components/GameTabs";
import { Icon } from "../components/Icon";
import { AnimatedValue, Badge, Btn, Glass, PageHeader, Slider, Switch } from "../components/ui";
import { cn } from "../utils/cn";

function recommend(sys: ReturnType<typeof useApp>["system"]): { id: PresetId; why: string } | null {
  if (!sys) return null;
  const gb = sys.totalMem ? sys.totalMem / 1024 ** 3 : undefined;
  const cores = sys.cores;
  if (gb == null && cores == null) return null;
  const bits = [cores ? `${cores} threads` : null, gb ? `${gb.toLocaleString("fr-FR", { maximumFractionDigits: 0 })} Go de mémoire` : null].filter(Boolean).join(" · ");
  if ((gb != null && gb <= 4) || (cores != null && cores <= 2) || /Intel.*(?:HD|UHD)|Radeon\(TM\) Graphics/i.test(sys.gpu??"")) return { id: "ultralight", why: `${bits} — configuration modeste` };
  if ((gb != null && gb <= 8) || (cores != null && cores <= 4)) return { id: "balanced", why: `${bits} — configuration intermédiaire` };
  return { id: "balanced", why: `${bits} — configuration confortable` };
}

function same(a: PerfValues, b: PerfValues) {
  return (Object.keys(a) as (keyof PerfValues)[]).every((k) => a[k] === b[k]);
}

export default function Performance() {
  const { gameFilter: id, s, patch, toast, system } = useApp();
  if(id==="fanal")return <div><PageHeader eyebrow="Graphismes" title="Performances"><GameTabs/></PageHeader><FanalPerformance/></div>;
  const g = GAMES[id];
  const cfg = s.perf[id];
  const v = cfg.values;
  const idx = loadIndex(id, v);
  const rec = recommend(system);
  const presetIdx = PRESETS.findIndex((p) => p.id === cfg.preset);

  const setPerf = (gid: GameId, preset: PresetId | "custom", values: PerfValues) =>
    patch((p) => ({ ...p, perf: { ...p.perf, [gid]: { preset, values } } }));

  const apply = (p: PresetId) => setPerf(id, p, presetValues(id, p));

  const change = <K extends keyof PerfValues>(k: K, val: PerfValues[K]) => {
    const next = { ...v, [k]: val, ...(k === "fps" ? { adaptive: false } : {}) };
    const match = PRESETS.find((p) => same(next, presetValues(id, p.id)));
    setPerf(id, match ? match.id : "custom", next);
  };

  const reset = () => {
    const before = cfg;
    setPerf(id, "normal", presetValues(id, "normal"));
    toast({
      kind: "success",
      title: "Restauration programmée au prochain lancement",
      body: g.name,
      action: { label: "Annuler", run: () => setPerf(id, before.preset, before.values) },
    });
  };

  const binary = (_k: string) => false;
  const levelLabel = (k: "shadows" | "effects" | "lighting" | "textures", n: number) => binary(k) ? n > 0 ? "Activé" : "Désactivé" : LEVELS[k][n];
  const level = (k: "shadows" | "effects" | "lighting" | "textures") => ({
    min: 0, max: binary(k) ? 1 : 3, format: (n: number) => levelLabel(k,n),
  });

  const controls: { key: PerfKey; title: string; desc: string; node: (off: boolean) => React.ReactNode; value: string }[] = [
    {
      key: "viewDistance",
      title: "Distance d'affichage",
      desc: "Le réglage le plus coûteux : réduisez-le en premier sur un ancien PC.",
      value: `${v.viewDistance} ${g.vd.unit}`,
      node: (off) => <Slider label="Distance d'affichage" min={g.vd.min} max={g.vd.max} value={v.viewDistance} onChange={(n) => change("viewDistance", n)} format={(n) => `${n} ${g.vd.unit}`} disabled={off} />,
    },
    {
      key: "renderScale",
      title: "Résolution interne",
      desc: "Affiche le jeu à une définition plus basse, puis l'adapte à l'écran.",
      value: `${v.renderScale} %`,
      node: (off) => <Slider label="Résolution interne" min={50} max={100} step={5} value={v.renderScale} onChange={(n) => change("renderScale", n)} format={(n) => `${n} %`} disabled={off} />,
    },
    {
      key: "shadows",
      title: "Ombres",
      desc: "Qualité et portée des ombres projetées.",
      value: levelLabel("shadows", v.shadows),
      node: (off) => <Slider label="Ombres" {...level("shadows")} value={binary("shadows") ? Number(v.shadows>0) : v.shadows} onChange={(n) => change("shadows", n)} disabled={off} />,
    },
    {
      key: "effects",
      title: "Effets graphiques",
      desc: "Particules, météo, post-traitement.",
      value: levelLabel("effects", v.effects),
      node: (off) => <Slider label="Effets graphiques" {...level("effects")} value={binary("effects") ? Number(v.effects>0) : v.effects} onChange={(n) => change("effects", n)} disabled={off} />,
    },
    {
      key: "lighting",
      title: "Éclairage",
      desc: "Complexité du calcul de la lumière.",
      value: levelLabel("lighting", v.lighting),
      node: (off) => <Slider label="Éclairage" {...level("lighting")} value={v.lighting} onChange={(n) => change("lighting", n)} disabled={off} />,
    },
    {
      key: "textures",
      title: "Textures",
      desc: "Définition des textures chargées en mémoire graphique.",
      value: levelLabel("textures", v.textures),
      node: (off) => <Slider label="Textures" {...level("textures")} value={v.textures} onChange={(n) => change("textures", n)} disabled={off} />,
    },
  ];

  const R = 54;
  const C = 2 * Math.PI * R;
  const tone = idx < 34 ? "Légère" : idx < 62 ? "Modérée" : idx < 82 ? "Élevée" : "Intense";

  return (
    <div>
      <PageHeader eyebrow="Optimisation" title="Centre de performances">
        <GameTabs />
        <Btn variant="accent" onClick={() => { patch(p => ({...p,perf:{...p.perf,veloren:{preset:rec?.id??"ultralight",values:presetValues("veloren",rec?.id??"ultralight")}}})); toast({kind:"success",title:"Profil conseillé activé pour Veloren",body:"Appliqué au prochain lancement de Veloren."}); }}><Icon name="bolt" size={16}/> Optimiser Veloren</Btn>
        <Btn tip="Revenir aux réglages d'origine du jeu" onClick={reset}>
          <Icon name="restore" size={16} /> Restaurer
        </Btn>
      </PageHeader>

      {/* Profils */}
      <div className="relative mb-6 grid grid-cols-2 gap-3 xl:grid-cols-5" style={{ "--i": presetIdx < 0 ? 0 : presetIdx } as CSSProperties}>
        <div
          className="pointer-events-none absolute left-0 top-0 h-full rounded-[1.3rem] border border-[rgb(var(--accent)/.5)] bg-[rgb(var(--accent)/.07)] shadow-[0_0_40px_-8px_rgb(var(--accent)/.35)] max-xl:hidden"
          style={{
            width: "calc((100% - 4 * 0.75rem) / 5)",
            transform: `translateX(calc(${Math.max(0, presetIdx)} * (100% + 0.75rem)))`,
            opacity: presetIdx < 0 ? 0 : 1,
            transition: "transform calc(.65s * var(--m)) var(--spring), opacity .3s",
            zIndex: 2,
          }}
        />
        {PRESETS.map((p, i) => {
          const on = p.id === cfg.preset;
          return (
            <Glass
              key={p.id}
              radius="1.3rem"
              lift
              className={cn("rise cursor-pointer p-5 text-left", on && "max-xl:!border-[rgb(var(--accent)/.5)]")}
              style={{ "--i": i + 1 } as CSSProperties}
              role="button"
              tabIndex={0}
              aria-pressed={on}
              onClick={() => apply(p.id)}
              onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && apply(p.id)}
            >
              <div className="mb-4 flex items-center justify-between">
                <span className={cn("grid h-8 w-8 place-items-center rounded-xl border", on ? "border-[rgb(var(--accent)/.5)] text-[rgb(var(--accent))]" : "border-white/10 muted")}>
                  <Icon name={(["bolt", "gauge", "eye", "clock", "restore"] as const)[i]} size={16} />
                </span>
                {rec?.id === p.id && <Badge tone="accent">Recommandé</Badge>}
              </div>
              <div className="text-[0.95rem]">{p.name}</div>
              <div className="faint mt-1 text-[0.74rem]">{p.desc}</div>
            </Glass>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Glass className="rise p-7 xl:col-span-2" radius="1.6rem" style={{ "--i": 5 } as CSSProperties}>
          <div className="mb-2 flex items-center justify-between">
            <div className="eyebrow">Réglages · {g.name}</div>
            {cfg.preset === "custom" && <Badge>Personnalisé</Badge>}
          </div>
          <div className="divide-y divide-white/[0.05]">
            {controls.map((c) => {
              const off = !g.supports[c.key];
              return (
                <div key={c.key} className="py-5">
                  <div className="mb-2.5 flex items-baseline justify-between gap-4">
                    <div>
                      <span className={cn("text-[0.9rem]", off && "faint")}>{c.title}</span>
                      <span className="faint ml-3 text-[0.74rem]">{off ? "Non pris en charge par ce jeu" : c.desc}</span>
                    </div>
                    <span className={cn("accent-text min-w-[5.5rem] text-right text-[0.88rem] tabular-nums", off && "!text-[var(--fg-3)]")}>{off ? "—" : c.value}</span>
                  </div>
                  {c.node(off)}
                </div>
              );
            })}

            <div className="flex items-center justify-between gap-6 py-5">
              <div>
                <div className={cn("text-[0.9rem]", !g.supports.vsync && "faint")}>Synchronisation verticale</div>
                <div className="faint text-[0.74rem]">Supprime le déchirement d'image, peut ajouter de la latence.</div>
              </div>
              <div className="flex items-center gap-3">
                <span className="muted text-[0.8rem] tabular-nums">{v.vsync ? "Activée" : "Désactivée"}</span>
                <Switch label="Synchronisation verticale" checked={v.vsync} onChange={(b) => change("vsync", b)} disabled={!g.supports.vsync} />
              </div>
            </div>

            <div className="py-5">
              <div className="mb-3 flex items-center justify-between gap-4">
                <div>
                  <span className="text-[0.9rem]">{"Limite de FPS"}</span>
                  <div className="faint mt-1 text-[0.74rem]">{"Veloren limite le nombre d’images, sans qualité adaptative."}</div>
                </div>
                <span className="accent-text text-[0.88rem] tabular-nums">{fpsLabel(v.fps)}</span>
              </div>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">{FPS_OPTIONS.map(n=><button key={n} className={cn("fps-choice",v.fps===n&&"active")} aria-pressed={v.fps===n} onClick={()=>change("fps",n)}>{n===0?"Libre":n}</button>)}</div>
            </div>
          </div>
        </Glass>

        <div className="flex flex-col gap-5">
          <Glass className="rise flex flex-col items-center p-7" radius="1.6rem" style={{ "--i": 6 } as CSSProperties}>
            <div className="eyebrow mb-5 self-start">Indice de charge</div>
            <div className="relative h-40 w-40">
              <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
                <circle cx="70" cy="70" r={R} fill="none" stroke="rgb(255 255 255 / .07)" strokeWidth="6" />
                <circle className="ring-fg" cx="70" cy="70" r={R} fill="none" stroke="rgb(var(--accent))" strokeWidth="6" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - (cfg.preset==="normal"?0:idx) / 100)} style={{ filter: "drop-shadow(0 0 8px rgb(var(--accent) / .45))" }} />
              </svg>
              <div className="absolute inset-0 grid place-items-center text-center">
                <div>
                  <div className="title text-[2.5rem] tabular-nums">
                    {cfg.preset==="normal"?"—":<AnimatedValue value={idx} format={(n) => String(Math.round(n))} />}
                  </div>
                  <div className="muted text-[0.76rem]">{cfg.preset==="normal"?"Natif":tone}</div>
                </div>
              </div>
            </div>
            <p className="faint mt-5 text-center text-[0.74rem] leading-relaxed">
              Estimation relative, pas un FPS mesuré. En mode Normal, la configuration originale du jeu est utilisée.
            </p>
          </Glass>

          <Glass className="rise p-7" radius="1.6rem" style={{ "--i": 7 } as CSSProperties}>
            <div className="eyebrow mb-4">Votre machine</div>
            {rec ? (
              <>
                <div className="muted mb-4 text-[0.8rem] leading-relaxed">{rec.why}</div>
                <Btn variant="accent" className="w-full" onClick={() => apply(rec.id)} disabled={cfg.preset === rec.id}>
                  <Icon name="check" size={16} /> {cfg.preset === rec.id ? "Profil recommandé actif" : `Appliquer « ${PRESETS.find((p) => p.id === rec.id)!.name} »`}
                </Btn>
              </>
            ) : (
              <div className="faint text-[0.8rem]">Matériel non détecté : choisissez le profil qui vous convient.</div>
            )}
          </Glass>

          <p className="faint px-2 text-[0.72rem] leading-relaxed">
            Les profils sont écrits dans les fichiers natifs des deux jeux au prochain lancement. Normal restaure les réglages enregistrés avant optimisation. Les FPS réels dépendent de votre matériel.
          </p>
        </div>
      </div>
    </div>
  );
}
