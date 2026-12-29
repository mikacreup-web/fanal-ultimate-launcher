import { useEffect, type CSSProperties } from "react";
import { GAMES, GAME_IDS, PRESETS } from "../data/games";
import { bridge, isDesktop } from "../lib/bridge";
import { fmtBytes, fmtDate, fmtDuration } from "../lib/hooks";
import { useGameStatus } from "../lib/status";
import { useApp } from "../lib/store";
import { PlayButton } from "../components/PlayButton";
import { Icon, type IconName } from "../components/Icon";
import { AnimatedValue, Badge, Btn, Duration, Dot, Empty, Glass, Progress, Stat } from "../components/ui";

const go = (n: number) => `${(n / 1024 ** 3).toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} Go`;

function Hw({ icon, label, value }: { icon: IconName; label: string; value?: string | number }) {
  return (
    <div className="flex items-center gap-3.5 py-2.5">
      <div className="grid h-9 w-9 flex-none place-items-center rounded-xl border border-white/[0.08] bg-white/[0.04]">
        <Icon name={icon} size={17} className="muted" />
      </div>
      <div className="min-w-0">
        <div className="faint text-[0.68rem] uppercase tracking-[0.14em]">{label}</div>
        <div className="truncate text-[0.84rem]">{value ?? <span className="faint">Non détecté</span>}</div>
      </div>
    </div>
  );
}

export default function Home() {
  const { selected, selectGame, install, s, go: nav, system, refreshSystem, running, setGameFilter, play, installGame, refreshInstall, activeProfile } = useApp();
  const g = GAMES[selected];
  const st = useGameStatus(selected);
  const info = install[selected];

  // Mesure réelle de la mémoire : rafraîchie seulement ici, et jamais pendant une partie.
  useEffect(() => {
    if (!isDesktop || running) return;
    const t = setInterval(refreshSystem, 8000);
    return () => clearInterval(t);
  }, [running, refreshSystem]);

  const recent = s.worlds
    .filter((w) => w.game === selected && w.lastPlayed)
    .sort((a, b) => (b.lastPlayed ?? 0) - (a.lastPlayed ?? 0))
    .slice(0, 4);

  const used = system?.totalMem && system.freeMem != null ? 1 - system.freeMem / system.totalMem : 0;

  return (
    <div className="flex flex-col gap-5 ultimate-home">
      <div className="home-heading"><div><h1>Bonjour, {activeProfile.name}</h1><p>Votre espace de jeu.</p></div><Btn size="sm" onClick={()=>GAME_IDS.forEach(refreshInstall)}><Icon name="refresh" size={16}/> Actualiser</Btn></div>
      {/* Bandeau */}
      <Glass className="studio-hero group-art flat card-edge rise relative flex min-h-[21rem] flex-col justify-end overflow-hidden" radius="1.35rem" style={{ "--i": 0 } as CSSProperties}>
        <div className="plx absolute -inset-[4%]" style={{ "--d": -8 } as CSSProperties}>
          <img key={selected} src={g.art} alt="" className="art-img h-full w-full object-cover" draggable={false} />
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-[#04070a] via-[#04070a]/50 to-transparent to-70%" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#04070a]/70 to-transparent to-55%" />
        <div className="relative z-[2] flex flex-wrap items-end justify-between gap-6 p-9">
          <div>
            <div className="eyebrow mb-3 !text-[var(--fg-2)]">{g.kind}</div>
            <h2 className="title hero-title text-[4rem]">{g.name}</h2>
            <p className="muted mt-3 text-[0.95rem]">{g.tagline}</p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              {isDesktop&&selected==="veloren"&&!info.installed&&!st.downloading&&<Btn onClick={()=>installGame(selected,true)}><Icon name="download" size={17}/> Importer un ZIP</Btn>}
              <PlayButton game={selected} big sweep/>
              <Btn
                onClick={() => {
                  setGameFilter(selected);
                  nav("perf");
                }}
              >
                <Icon name="gauge" size={17} /> Performances
              </Btn>
              {selected==="fanal"&&<Btn variant="glass" onClick={()=>{setGameFilter("fanal");nav("servers");}}><Icon name="server" size={17}/> Jouer avec des amis</Btn>}
              <Btn variant="ghost" onClick={() => nav("games")}>
                Bibliothèque
              </Btn>
            </div>
            {st.downloading && (
              <div className="mt-5 w-80">
                <Progress value={st.progress < 0 ? 0.04 : st.progress} />
                <div className="faint mt-1.5 text-[0.72rem]">{st.label}</div>
              </div>
            )}
          </div>
          <div className="flex flex-col items-end gap-2">
            <Badge tone={st.tone === "ok" ? "ok" : st.tone === "busy" ? "accent" : "neutral"}>
              <Dot tone={st.tone} /> {st.label}
            </Badge>
            {info.installed && <span className="muted text-[0.78rem]">Version {info.version ?? "inconnue"}</span>}
          </div>
        </div>
      </Glass>

      <section className="ultimate-library">
        <div className="section-title"><h2>Votre bibliothèque</h2><Btn variant="ghost" size="sm" onClick={()=>nav("games")}>Gérer <Icon name="chevR" size={15}/></Btn></div>
        <div className="library-grid">{GAME_IDS.map(id=><button className="ultimate-game-card" key={id} aria-pressed={selected===id} onClick={()=>selectGame(id)}><img src={GAMES[id].art} alt=""/><span><strong>{GAMES[id].name}</strong><small>{install[id].installed?(install[id].needsUpdate?"Mise à jour disponible":"Installé"):"Non installé"}</small></span><Icon name={selected===id?"check":"chevR"} size={18}/></button>)}</div>
      </section>
      {selected==="fanal"&&info.needsUpdate&&<div className="update-banner"><Icon name="download" size={22}/><div><strong>Version de Fanal à vérifier</strong><p>Vos mondes existants ne sont pas supprimés.</p></div><Btn size="sm" disabled={!!running||st.downloading} onClick={()=>installGame(selected)}>Sélectionner / mettre à jour</Btn></div>}
      <div className="performance-strip glass flex flex-wrap items-center justify-between gap-4 p-4" style={{"--r":"1rem"} as CSSProperties}>
        <div className="flex items-center gap-3"><span className="perf-orb"><Icon name="bolt" size={20}/></span><div><div className="text-sm font-semibold">{selected==="fanal"?(s.fanalMode==="light"?"Ultra léger · 50 %":s.fanalMode==="balanced"?"Équilibré · 75 %":"Graphismes natifs"):"Profil "+(PRESETS.find(p=>p.id===s.perf[selected].preset)?.name??"personnalisé")}</div><div className="muted text-xs mt-1">{selected==="fanal"?(s.fanalMode==="native"?"Réglages dans Fanal":"Réglages graphiques natifs au lancement"):s.perf[selected].preset==="normal"?"Rendu natif":`${s.perf[selected].values.viewDistance} chunks · ${s.perf[selected].values.renderScale}% résolution`}{selected!=="fanal"?" · appliqué au lancement":""}</div></div></div>
        <div className="flex gap-2"><Btn size="sm" onClick={()=>{setGameFilter(selected);nav("perf")}}>Configurer <Icon name="chevR" size={14}/></Btn>{isDesktop&&<Btn size="sm" tip="Ouvrir les journaux" onClick={()=>bridge.openFolder(selected,"logs")}><Icon name="info" size={15}/> Journaux</Btn>}</div>
      </div>
      {/* Statistiques réelles */}
      <div className="grid grid-cols-2 gap-5 xl:grid-cols-4">
        <Stat icon="clock" label="Temps de jeu" i={1} sub={s.launches[selected] ? `${s.launches[selected]} lancement${s.launches[selected] > 1 ? "s" : ""} · dernier ${fmtDate(s.lastPlayed[selected])}` : "Mesuré à chaque session lancée ici"}>
          <Duration seconds={s.playtime[selected]} />
        </Stat>
        <Stat icon="cube" label="Version" i={2} sub={info.installed ? (info.channel ? `Canal ${info.channel}` : undefined) : "Aucune version installée"}>
          <span className="text-[1.45rem] leading-[2.6rem]">{info.installed ? info.version ?? "inconnue" : "—"}</span>
        </Stat>
        <Stat
          icon="download"
          label="Installation"
          i={3}
          sub={info.installed ? `${info.sizeBytes ? fmtBytes(info.sizeBytes) + " · " : ""}installé le ${fmtDate(info.installedAt)}` : "Installez le jeu pour jouer"}
        >
          <span className="text-[1.45rem] leading-[2.6rem]">{st.label}</span>
        </Stat>
        <Stat
          icon="ram"
          label="Mémoire disponible"
          i={4}
          sub={
            system?.freeMem != null && system.totalMem
              ? `sur ${go(system.totalMem)} · ${Math.round(used * 100)} % utilisée`
              : system?.totalMem
                ? `≈ ${go(system.totalMem)} installés (estimation du navigateur)`
                : "Non détectée"
          }
        >
          {system?.freeMem != null ? <AnimatedValue value={system.freeMem} format={go} /> : <span className="text-[1.45rem] leading-[2.6rem]">{system?.totalMem ? "Mode navigateur" : "—"}</span>}
        </Stat>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-5">
        {/* Derniers mondes */}
        <Glass className="rise p-6 xl:col-span-3" radius="1.5rem" style={{ "--i": 5 } as CSSProperties}>
          <div className="mb-4 flex items-center justify-between">
            <div className="eyebrow">Derniers mondes · {g.name}</div>
            <Btn variant="ghost" size="sm" onClick={() => { setGameFilter(selected); nav("worlds"); }}>
              Tous les mondes <Icon name="chevR" size={15} />
            </Btn>
          </div>
          {recent.length === 0 ? (
            <Empty
              icon="globe"
              title="Aucun monde récent"
              action={
                <Btn size="sm" onClick={() => { setGameFilter(selected); nav("worlds"); }}>
                  <Icon name="plus" size={16} /> Gérer les mondes
                </Btn>
              }
            >
              Ouvrez Mondes pour consulter les sauvegardes détectées.
            </Empty>
          ) : (
            <div className="flex flex-col gap-2">
              {recent.map((w) => (
                <div key={w.id} className="inset flex items-center justify-between gap-4 px-4 py-3">
                  <div className="min-w-0">
                    <div className="truncate text-[0.88rem]">{w.name}</div>
                    <div className="faint text-[0.72rem]">
                      {fmtDate(w.lastPlayed)} · {fmtDuration(w.playtimeSec)}
                    </div>
                  </div>
                  <Btn size="sm" variant="accent" onClick={() => play(selected, { worldId: w.id })}>
                    <Icon name="play" size={13} /> Jouer
                  </Btn>
                </div>
              ))}
            </div>
          )}
        </Glass>

        {/* Matériel */}
        <Glass className="rise p-6 xl:col-span-2" radius="1.5rem" style={{ "--i": 6 } as CSSProperties}>
          <div className="mb-2 flex items-center justify-between">
            <div className="eyebrow">Matériel détecté</div>
            <Badge tone={system?.source === "desktop" ? "ok" : "neutral"}>{system?.source === "desktop" ? "Système" : "Navigateur"}</Badge>
          </div>
          <div className="divide-y divide-white/[0.05]">
            <Hw icon="cpu" label="Processeur" value={system?.cpu ? `${system.cpu}${system.cores ? ` · ${system.cores} threads` : ""}` : system?.cores ? `${system.cores} threads logiques` : undefined} />
            <Hw icon="layers" label="Carte graphique" value={system?.gpu} />
            <Hw icon="ram" label="Mémoire" value={system?.totalMem ? (system.source === "browser" ? `≈ ${go(system.totalMem)}` : go(system.totalMem)) : undefined} />
            <Hw icon="monitor" label="Écran" value={system ? `${system.screen}${system.dpr !== 1 ? ` · ×${system.dpr}` : ""}` : undefined} />
          </div>
        </Glass>
      </div>

      {/* Accès rapide */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {(
          [
            { icon: "server", title: "Serveurs", desc: "Rejoindre ou ajouter un serveur", page: "servers" },
            { icon: "info", title: "Diagnostic", desc: "Vérifier et sauvegarder le jeu", page: "diagnostics" },
            { icon: "gauge", title: "Performances", desc: "Optimiser pour votre PC", page: "perf" },
          ] as const
        ).map((q, i) => (
          <Glass
            key={q.page}
            lift
            radius="1.3rem"
            className="rise group flex cursor-pointer items-center gap-4 p-5 text-left"
            style={{ "--i": 7 + i } as CSSProperties}
            role="button"
            tabIndex={0}
            onClick={() => {
              setGameFilter(selected);
              nav(q.page);
            }}
            onKeyDown={(e) => e.key === "Enter" && (setGameFilter(selected), nav(q.page))}
          >
            <div className="grid h-11 w-11 flex-none place-items-center rounded-2xl border border-white/10 bg-white/5">
              <Icon name={q.icon} size={20} />
            </div>
            <div className="flex-1">
              <div className="text-[0.92rem]">{q.title}</div>
              <div className="faint text-[0.76rem]">{q.desc}</div>
            </div>
            <Icon name="chevR" size={18} className="faint transition-transform duration-500 group-hover:translate-x-1" />
          </Glass>
        ))}
      </div>
    </div>
  );
}
