import { useEffect,useState,type CSSProperties,type ReactNode } from "react";
import { bridge,isDesktop } from "../lib/bridge";
import { prefersReducedMotion } from "../lib/hooks";
import { DEFAULT_SETTINGS, useApp } from "../lib/store";
import type { BackgroundId, IntroMode } from "../types";
import { Icon } from "../components/Icon";
import { Badge, Btn, Glass, PageHeader, Row, Segmented, Select, Slider, Switch } from "../components/ui";
import { cn } from "../utils/cn";

const ACCENTS = [
  { name: "Glace", hex: "#8fdcea" },
  { name: "Argent", hex: "#d5dde4" },
  { name: "Pétrole", hex: "#4fb0c2" },
  { name: "Azur", hex: "#86a9ff" },
  { name: "Menthe", hex: "#8fe3c6" },
];

function Group({ title, i, children }: { title: string; i: number; children: ReactNode }) {
  return (
    <Glass className="rise p-7" radius="1.6rem" style={{ "--i": i } as CSSProperties}>
      <div className="eyebrow mb-1">{title}</div>
      <div className="divide-y divide-white/[0.05]">{children}</div>
    </Glass>
  );
}

function SliderRow({ title, desc, value, min, max, onChange, unit = "%" }: { title: string; desc?: string; value: number; min: number; max: number; onChange: (n: number) => void; unit?: string }) {
  return (
    <div className="py-4">
      <div className="mb-2 flex items-baseline justify-between">
        <div>
          <span className="text-[0.88rem]">{title}</span>
          {desc && <span className="faint ml-3 text-[0.74rem]">{desc}</span>}
        </div>
        <span className="accent-text text-[0.85rem] tabular-nums">
          {value}
          {unit}
        </span>
      </div>
      <Slider label={title} min={min} max={max} value={value} onChange={onChange} format={(n) => `${n}${unit}`} />
    </div>
  );
}

export default function Settings() {
  const { settings: st, updateSettings, toast } = useApp();
  const lite = st.lite;
  const [about,setAbout]=useState<Awaited<ReturnType<typeof bridge.appInfo>>>(null);
  useEffect(()=>{bridge.appInfo().then(setAbout).catch(()=>{});},[]);
  return (
    <div>
      <PageHeader eyebrow="Personnalisation" title="Paramètres">
        <Btn
          onClick={() => {
            const keep = { collapsed: st.collapsed };
            updateSettings({ ...DEFAULT_SETTINGS, ...keep });
            toast({ kind: "success", title: "Apparence réinitialisée" });
          }}
        >
          <Icon name="restore" size={16} /> Réinitialiser
        </Btn>
      </PageHeader>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <Group title="Verre et lumière" i={1}>
          <SliderRow title="Intensité du verre dépoli" desc="Flou d'arrière-plan" min={0} max={40} unit=" px" value={st.blur} onChange={(n) => updateSettings({ blur: n })} />
          <SliderRow title="Transparence" desc="Opacité des surfaces" min={0} max={100} value={st.glass} onChange={(n) => updateSettings({ glass: n })} />
          <SliderRow title="Luminosité" desc="Arrière-plan" min={60} max={130} value={st.brightness} onChange={(n) => updateSettings({ brightness: n })} />
          <div className="py-4">
            <div className="mb-3 text-[0.88rem]">Couleur d'accentuation</div>
            <div className="flex items-center gap-3">
              {ACCENTS.map((a) => {
                const on = st.accent.toLowerCase() === a.hex;
                return (
                  <button
                    key={a.hex}
                    aria-label={a.name}
                    aria-pressed={on}
                    data-tip={a.name}
                    onClick={() => updateSettings({ accent: a.hex })}
                    className={cn("grid h-8 w-8 place-items-center rounded-full border transition-transform duration-500 [transition-timing-function:var(--spring)] hover:scale-110", on ? "scale-110 border-white/80" : "border-white/20")}
                    style={{ background: a.hex }}
                  >
                    {on && <Icon name="check" size={15} className="text-black/70" stroke={2.4} />}
                  </button>
                );
              })}
              <span className="mx-1 h-5 w-px bg-white/10" />
              <label data-tip="Couleur personnalisée" className="flex items-center">
                <input type="color" value={st.accent} onChange={(e) => updateSettings({ accent: e.target.value })} aria-label="Couleur personnalisée" />
              </label>
            </div>
          </div>
          <Row title="Arrière-plan" desc="Ambiance derrière le verre">
            <Select
              className="w-48"
              label="Arrière-plan"
              value={st.background}
              onChange={(v) => updateSettings({ background: v as BackgroundId })}
              options={[
                { value: "obsidian", label: "Obsidienne" },
                { value: "glacier", label: "Glacier" },
                { value: "abyss", label: "Abysse" },
                { value: "void", label: "Noir absolu" },
                { value: "game", label: "Illustration du jeu" },
              ]}
            />
          </Row>
        </Group>

        <div className="flex flex-col gap-5">
          <Group title="Animations" i={2}>
            <SliderRow title="Intensité des animations" desc={lite || prefersReducedMotion() ? "Désactivées" : undefined} min={0} max={150} value={st.motion} onChange={(n) => updateSettings({ motion: n })} />
            <SliderRow title="Effets de parallaxe" desc="Réaction à la souris" min={0} max={100} value={st.parallax} onChange={(n) => updateSettings({ parallax: n })} />
            <Row title="Animation d'ouverture" desc="Introduction optique au démarrage">
              <Segmented<IntroMode>
                className="w-64"
                value={st.intro}
                onChange={(v) => updateSettings({ intro: v })}
                options={[
                  { value: "full", label: "Complète" },
                  { value: "short", label: "Courte" },
                  { value: "off", label: "Aucune" },
                ]}
              />
            </Row>
            <Row title="Revoir l'introduction">
              <Btn size="sm" disabled={lite || prefersReducedMotion()} onClick={() => window.dispatchEvent(new Event("studio:replay-intro"))}>
                <Icon name="play" size={13} /> Lire
              </Btn>
            </Row>
          </Group>

          <Group title="Interface" i={3}>
            <SliderRow title="Taille de l'interface" min={85} max={125} value={st.uiScale} onChange={(n) => updateSettings({ uiScale: n })} />
            <Row title="Mode interface ultra légère" desc="Aucun flou, aucune animation, aucun effet : pour les ordinateurs les moins puissants.">
              <Switch label="Mode ultra léger" checked={lite} onChange={(b) => updateSettings({ lite: b })} />
            </Row>
            <Row title="Pendant une partie" desc="Les effets visuels et les mesures du launcher sont automatiquement suspendus.">
              <Select label="Pendant une partie" className="w-44" value={st.whilePlaying} onChange={v=>updateSettings({whilePlaying:v as typeof st.whilePlaying})} options={[{value:"minimize",label:"Réduire"},{value:"hide",label:"Masquer"},{value:"stay",label:"Laisser ouvert"}]}/>
            </Row>
          </Group>

          <Glass className="rise flex items-center justify-between p-6" radius="1.6rem" style={{ "--i": 4 } as CSSProperties}>
            <div>
              <div className="text-[0.88rem]">Studio Ultimate {about?.version||"10.0.0"}</div>
              {about&&<div className="faint text-xs mt-1">Fanal {about.fanalVersion} · {about.packaged?"Distribution Windows":"Version projet"}</div>}
              <div className="faint text-[0.76rem]">{isDesktop ? "Application Windows — données locales" : "Mode navigateur — accès système indisponible"}</div>
            </div>
            {isDesktop?<Btn size="sm" onClick={()=>bridge.openAppData()}><Icon name="folder" size={16}/> Données</Btn>:<Badge>Web</Badge>}
          </Glass>
        </div>
      </div>
      <p className="faint mt-5 text-[0.76rem]">Toutes les préférences sont enregistrées automatiquement.</p>
    </div>
  );
}
