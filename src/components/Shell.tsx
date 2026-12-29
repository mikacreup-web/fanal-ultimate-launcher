import { useEffect, useRef, useState, type CSSProperties } from "react";
import { FANAL_MODES } from "./FanalPerformance";
import { GAMES, GAME_IDS, PRESETS, presetValues } from "../data/games";
import { bridge, isDesktop } from "../lib/bridge";
import { fmtBytes, usePresence } from "../lib/hooks";
import { useGameStatus } from "../lib/status";
import { useApp } from "../lib/store";
import type { GameId, PageId, PresetId } from "../types";
import { cn } from "../utils/cn";
import { PlayButton } from "./PlayButton";
import { Icon, Logo, type IconName } from "./Icon";
import { Btn, Glass, Modal, Progress, Dot, Select } from "./ui";

export const NAV: { id: PageId; label: string; icon: IconName }[] = [
  { id: "home", label: "Accueil", icon: "home" },
  { id: "games", label: "Bibliothèque", icon: "games" },
  { id: "activity", label: "Activité", icon: "clock" },
  { id: "profiles", label: "Profils", icon: "user" },
  { id: "worlds", label: "Mondes", icon: "globe" },
  { id: "servers", label: "Serveurs", icon: "server" },
  { id: "mods", label: "Mods", icon: "puzzle" },
  { id: "resources", label: "Ressources", icon: "layers" },
  { id: "perf", label: "Performances", icon: "gauge" },
  { id: "diagnostics", label: "Diagnostic", icon: "info" },
  { id: "settings", label: "Paramètres", icon: "sliders" },
];

function LibraryShortcut({id,collapsed}:{id:GameId;collapsed:boolean}){
  const {selected,selectGame,go}=useApp();
  const status=useGameStatus(id);
  const g=GAMES[id];
  return <button className="library-shortcut" aria-pressed={selected===id} title={collapsed?g.name:undefined} onClick={()=>{selectGame(id);go("home");}}>
    <img alt="" src={g.art} />
    {!collapsed&&<span className="min-w-0 flex-1 text-left"><strong>{g.name}</strong><small><Dot tone={status.tone}/> {status.label}</small></span>}
    {!collapsed&&<Icon name="chevR" size={14}/>}
  </button>;
}

export function Sidebar() {
  const { page, go, settings, updateSettings, activeProfile,selected } = useApp();
  const collapsed = settings.collapsed;
  return (
    <aside className="sidebar studio-rail glass relative z-20 m-3 mr-0 flex flex-none flex-col p-3" data-collapsed={collapsed} style={{ "--r": "1.3rem" } as CSSProperties}>
      <div className="brand-row flex h-14 items-center gap-3 px-2">
        <Logo size={33}/>
        {!collapsed&&<div><div className="brand-name">studio<span>.</span></div><div className="faint text-[0.63rem] tracking-[.15em]">ULTIMATE</div></div>}
      </div>
      <div className="rail-scroll flex-1 min-h-0 overflow-y-auto">
        {!collapsed&&<div className="rail-heading">Bibliothèque</div>}
        <div className="flex flex-col gap-1">{GAME_IDS.map(id=><LibraryShortcut key={id} id={id} collapsed={collapsed}/>)}</div>
        {!collapsed&&<div className="rail-heading mt-4">Espace de jeu</div>}
        <nav className="relative flex flex-col gap-[2px]" aria-label="Navigation principale">
          {NAV.map(n=><button key={n.id} className="nav-item" aria-current={page===n.id?"page":undefined} onClick={()=>go(n.id)} title={collapsed?n.label:undefined}><Icon name={n.icon} size={17}/>{!collapsed&&<span className="nav-label">{n.label}</span>}</button>)}
        </nav>
      </div>
      <div className="rail-bottom">
        {!collapsed&&<div className="flex px-2 gap-2 mb-2">
          <button className="rail-tool" title="Dossier du jeu" disabled={!isDesktop} onClick={()=>bridge.openFolder(selected,"game")}><Icon name="folder" size={15}/> Dossier</button>
          <button className="rail-tool" title="Journaux" disabled={!isDesktop} onClick={()=>bridge.openFolder(selected,"logs")}><Icon name="info" size={15}/> Logs</button>
        </div>}
        <button className="nav-item !h-12" aria-label="Profil joueur" onClick={()=>go("profiles")}>
          <span className="rail-avatar">{activeProfile.name.slice(0,1).toUpperCase()}</span>
          {!collapsed&&<span className="min-w-0 flex-1 text-left"><span className="block truncate text-[.8rem] text-white">{activeProfile.name}</span><span className="faint block text-[.65rem]">Profil local</span></span>}
        </button>
        <button className="nav-item !h-8" onClick={()=>updateSettings({collapsed:!collapsed})} aria-label={collapsed?"Développer":"Réduire"}><Icon name={collapsed?"chevR":"chevL"} size={16}/>{!collapsed&&<span>Réduire</span>}</button>
      </div>
    </aside>
  );
}

export function LaunchDock(){
  const {selected,s,patch,go,setGameFilter,install}=useApp();
  const status=useGameStatus(selected);
  const cfg=s.perf[selected];
  const apply=(v:string)=>{
    const preset=v as PresetId;
    if(!PRESETS.some(p=>p.id===preset))return;
    patch(p=>({...p,perf:{...p.perf,[selected]:{preset,values:presetValues(selected,preset)}}}));
  };
  return <div className="launch-dock glass flex items-center justify-between gap-4 mx-7 mb-3 px-4 py-3" style={{"--r":"1rem"} as CSSProperties}>
    <div className="flex items-center gap-3 min-w-0">
      <img className="dock-art" src={GAMES[selected].art} alt=""/>
      <div className="min-w-0"><div className="font-semibold text-sm">{GAMES[selected].name}</div><div className="faint text-xs truncate"><Dot tone={status.tone}/> {status.label}{install[selected].version?" · "+install[selected].version:""}</div></div>
    </div>
    <div className="flex items-center gap-2">
      {selected==="fanal"&&<Select label="Profil graphique de Fanal" className="dock-select" value={s.fanalMode} options={FANAL_MODES.map(m=>({value:m.value,label:m.label}))} onChange={v=>patch(p=>({...p,fanalMode:v as typeof p.fanalMode}))}/>}
      {selected==="veloren"&&<Select label="Profil de performance" className="dock-select" value={cfg.preset} onChange={apply} options={[...PRESETS.map(p=>({value:p.id,label:p.name})),...(cfg.preset==="custom"?[{value:"custom",label:"Personnalisé"}]:[])]}/>}
      <Btn icon tip="Performances" aria-label="Performances" onClick={()=>{setGameFilter(selected);go("perf");}}><Icon name="gauge" size={17}/></Btn>
      <PlayButton game={selected} className="dock-play"/>
    </div>
  </div>;
}

export function TopBar() {
  const { selected, page, downloads, cancelInstall, running, go } = useApp();
  const [open, setOpen] = useState(false);
  const { mounted, leaving } = usePresence(open, 140);
  const ref = useRef<HTMLDivElement>(null);
  const active = GAME_IDS.filter((g) => downloads[g]);

  useEffect(() => {
    if (!open) return;
    const d = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", d);
    return () => document.removeEventListener("pointerdown", d);
  }, [open]);
  useEffect(() => {
    if (!active.length) setOpen(false);
  }, [active.length]);

  const total = active.reduce((a, g) => a + (downloads[g]?.total ?? 0), 0);
  const got = active.reduce((a, g) => a + (downloads[g]?.received ?? 0), 0);
  const frac = total ? got / total : 0;

  return (
    <div className={cn("flex h-[4.25rem] flex-none items-center gap-3 px-8", isDesktop && "desktop-drag")}>
      <div className="breadcrumb no-drag"><span>{GAMES[selected].name}</span><Icon name="chevR" size={13}/><strong>{NAV.find(n=>n.id===page)?.label}</strong></div>
      <div className="flex-1" />
      <button className="ultimate-search no-drag" onClick={()=>window.dispatchEvent(new Event("studio:command"))} aria-label="Recherche rapide"><span className="search-lens"/> <span>Rechercher</span><kbd>Ctrl K</kbd></button>
      <Btn className="no-drag" icon size="sm" tip="Centre d’activité" aria-label="Centre d’activité" onClick={()=>go("activity")}><Icon name="bell" size={18}/></Btn>
      {running && (
        <span className="muted rise inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[0.72rem]">
          <Dot tone="busy" /> {GAMES[running.game].name} en cours — effets visuels suspendus
        </span>
      )}
      {active.length > 0 && (
        <div ref={ref} className={cn("relative no-drag", isDesktop && "mr-0")}>
          <Btn variant="glass" size="sm" className="rise gap-2.5" onClick={() => setOpen((o) => !o)} aria-label="Téléchargements">
            <svg width="20" height="20" viewBox="0 0 20 20" className="-rotate-90">
              <circle cx="10" cy="10" r="8" fill="none" stroke="rgb(255 255 255 / .12)" strokeWidth="2" />
              <circle
                className="ring-fg"
                cx="10"
                cy="10"
                r="8"
                fill="none"
                stroke="rgb(var(--accent))"
                strokeWidth="2"
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 8}
                strokeDashoffset={2 * Math.PI * 8 * (1 - (total ? frac : 0.25))}
              />
            </svg>
            {active.length} en cours
          </Btn>
          {mounted && (
            <Glass className="menu !w-[21rem] !p-4 right-0 top-[calc(100%+8px)]" data-leaving={leaving} radius="1.2rem">
              <div className="eyebrow mb-3">Téléchargements</div>
              <div className="flex flex-col gap-4">
                {active.map((g) => {
                  const d = downloads[g]!;
                  const p = d.total ? d.received / d.total : d.phase === "download" ? 0 : 1;
                  return (
                    <div key={g}>
                      <div className="mb-2 flex items-center justify-between text-[0.82rem]">
                        <span>{GAMES[g].name}</span>
                        {g!=="fanal"&&<button className="faint text-[0.72rem] hover:text-white" onClick={() => cancelInstall(g)}>
                          Annuler
                        </button>}
                      </div>
                      <Progress value={p} />
                      <div className="faint mt-1.5 flex justify-between text-[0.7rem] tabular-nums">
                        <span>{d.phase === "download" ? "Téléchargement" : d.phase === "extract" ? "Extraction" : "Finalisation"}</span>
                        <span>{d.phase === "download" ? `${fmtBytes(d.received)} / ${d.total ? fmtBytes(d.total) : "?"}${d.speed ? ` · ${fmtBytes(d.speed)}/s` : ""}` : ""}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Glass>
          )}
        </div>
      )}
      {isDesktop && <div className="w-[9rem] flex-none" />}
    </div>
  );
}

export function Toasts() {
  const { toasts, dismissToast } = useApp();
  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-[90] flex w-[22rem] flex-col gap-2.5" aria-live="polite">
      {toasts.map((t) => (
        <Glass key={t.id} className="toast pointer-events-auto flex items-start gap-3 p-4" radius="1.2rem" data-leaving={t.leaving}>
          <div
            className={cn(
              "mt-0.5 grid h-7 w-7 flex-none place-items-center rounded-full border",
              t.kind === "success" && "border-emerald-300/30 bg-emerald-300/10 text-emerald-200",
              t.kind === "error" && "border-red-300/30 bg-red-300/10 text-red-200",
              t.kind === "info" && "border-white/15 bg-white/5 text-[var(--fg-2)]",
            )}
          >
            <Icon name={t.kind === "success" ? "check" : t.kind === "error" ? "x" : "info"} size={15} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[0.85rem]">{t.title}</div>
            {t.body && <div className="muted mt-0.5 text-[0.76rem] leading-snug">{t.body}</div>}
            {t.action && (
              <button
                className="accent-text mt-2 text-[0.76rem] hover:underline"
                onClick={() => {
                  t.action!.run();
                  dismissToast(t.id);
                }}
              >
                {t.action.label}
              </button>
            )}
          </div>
          <button className="faint hover:text-white" onClick={() => dismissToast(t.id)} aria-label="Fermer la notification">
            <Icon name="x" size={15} />
          </button>
        </Glass>
      ))}
    </div>
  );
}

export function DesktopModal() {
  const { desktopNeeded, setDesktopNeeded } = useApp();
  const g = desktopNeeded ? GAMES[desktopNeeded] : null;
  const close = () => setDesktopNeeded(false);
  return (
    <Modal
      open={desktopNeeded !== false}
      onClose={close}
      eyebrow="Mode navigateur"
      title="Application Windows requise"
      footer={
        <>
          {g && (
            <Btn variant="glass" onClick={() => bridge.openExternal(g.downloadPage)}>
              <Icon name="external" size={16} /> Page officielle {g.name}
            </Btn>
          )}
          <Btn variant="primary" onClick={close}>Compris</Btn>
        </>
      }
    >
      <p className="muted">
        Installer, lancer, mesurer le temps de jeu et gérer les fichiers du jeu exige un accès réel au système, que le navigateur n'accorde pas.
        Rien n'est simulé ici : ces actions sont disponibles dans l'application Windows de Studio Launcher.
      </p>
      <p className="faint mt-3 text-[0.8rem]">
        Extrayez le ZIP puis lancez <span className="font-mono text-[var(--fg-2)]">start.bat</span>. Les dépendances sont installées automatiquement.
      </p>
    </Modal>
  );
}
