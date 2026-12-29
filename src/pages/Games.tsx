import { useState, type CSSProperties } from "react";
import { GAMES, GAME_IDS } from "../data/games";
import { useGameStatus } from "../lib/status";
import { bridge, isDesktop } from "../lib/bridge";
import { useApp } from "../lib/store";
import type { GameId } from "../types";
import { Icon } from "../components/Icon";
import { PlayButton } from "../components/PlayButton";
import { Badge, Btn, Dot, Glass, PageHeader, Progress, Select } from "../components/ui";

function GameCard({ id, i }: { id: GameId; i: number }) {
  const g = GAMES[id];
  const { install, s, selectGame, go, setGameFilter, installGame, refreshInstall, patch, uninstallGame } = useApp();
  const st = useGameStatus(id);
  const info = install[id];
  return (
    <Glass
      className="group-art flat card-edge rise relative flex h-[min(34rem,calc(100vh-15rem))] min-h-[22rem] flex-col justify-end overflow-hidden"
      radius="1.35rem"
      style={{ "--i": i } as CSSProperties}
      lift
    >
      <div className="plx absolute -inset-[4%]" style={{ "--d": i === 0 ? -8 : -8 } as CSSProperties}>
        <img src={g.art} alt="" className="art-img h-full w-full object-cover" draggable={false} />
      </div>
      <div className="absolute inset-0 bg-gradient-to-t from-[#04070a] via-[#04070a]/55 to-transparent to-65%" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#04070a]/55 to-transparent to-60%" />

      <div className="absolute left-7 top-7 flex items-center gap-2">
        <Badge tone={st.tone === "ok" ? "ok" : st.tone === "busy" ? "accent" : "neutral"}>
          <Dot tone={st.tone} /> {st.label}
        </Badge>
        {s.selected === id && <Badge>Jeu principal</Badge>}
      </div>

      <div className="relative z-[2] p-8">
        <div className="eyebrow mb-3 !text-[var(--fg-2)]">{g.kind}</div>
        <h2 className="title text-[2.9rem]">{g.name}</h2>
        <p className="muted mt-3 max-w-md text-[0.9rem] leading-relaxed">{g.blurb}</p>

        <div className="mt-5 flex items-center gap-5 text-[0.78rem]">
          <span className="muted">
            <span className="faint">Version installée </span>
            {info.installed ? info.version ?? "inconnue" : "—"}
          </span>
          {info.installed && info.channel && (
            <span className="muted">
              <span className="faint">Canal </span>
              {info.channel}
            </span>
          )}
        </div>

        {st.downloading && (
          <div className="mt-4 max-w-sm">
            <Progress value={st.progress < 0 ? 0.04 : st.progress} />
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <PlayButton game={id} big sweep={i === 0} />
          {isDesktop && id==="veloren" && !info.installed && !st.downloading && <Btn onClick={() => installGame(id, true)}><Icon name="download" size={16} /> Importer un ZIP</Btn>}
          <div className="flex flex-wrap items-center gap-2.5">
            <Btn
              style={{ "--i": 0 } as CSSProperties}
              onClick={() => {
                selectGame(id);
                setGameFilter(id);
                go("perf");
              }}
            >
              <Icon name="gauge" size={17} /> Graphismes
            </Btn>
            <Btn
              style={{ "--i": 1 } as CSSProperties}
              onClick={() => {
                selectGame(id);
                setGameFilter(id);
                go("worlds");
              }}
            >
              <Icon name="globe" size={17} /> Mondes
            </Btn>
            <Btn
              variant="ghost"
              style={{ "--i": 2 } as CSSProperties}
              onClick={() => {
                selectGame(id);
                go("home");
              }}
            >
              Tableau de bord <Icon name="chevR" size={16} />
            </Btn>
          </div>
        </div>
        {isDesktop&&!st.downloading&&id==="fanal"&&<div className="mt-3 flex flex-wrap gap-2"><Btn size="sm" onClick={()=>refreshInstall(id)}>Détecter la version locale</Btn><Btn size="sm" disabled={st.running} onClick={()=>installGame(id,true)}>Sélectionner Fanal.exe</Btn>{info.installed&&<Btn size="sm" disabled={st.running} onClick={()=>installGame(id)}>{info.needsUpdate?"Mettre à jour (facultatif)":"Recompiler"}</Btn>}</div>}
        {isDesktop&&!st.downloading&&id==="veloren"&&<div className="mt-3 flex flex-wrap gap-2"><Select label="Canal Veloren" value={s.channel.veloren} onChange={v=>patch(p=>({...p,channel:{...p.channel,veloren:v}}))} options={g.channels.map(c=>({value:c.id,label:c.label}))}/>{info.installed&&<Btn size="sm" onClick={()=>installGame(id)}>Mettre à jour</Btn>}{info.installed&&<Btn size="sm" onClick={()=>{if(window.confirm("Conserver une copie de Veloren et retirer l’installation active ?"))void uninstallGame(id);}}>Désinstaller</Btn>}</div>}
        {id==="fanal"&&<p className="faint text-xs mt-3 break-all" title={info.executable}>{info.executable||"Lancement direct de la version compilée. Aucun fichier BAT requis pour jouer."}</p>}
        {isDesktop && <div className="mt-4 flex gap-4 text-xs muted">
          <button className="hover:underline" onClick={() => bridge.openExternal(g.downloadPage)}>{id==="fanal"?"Dépôt original":"Téléchargement officiel"}</button>
          <button className="hover:underline" onClick={() => bridge.openFolder(id,"logs")}>Journaux</button>
        </div>}
      </div>
    </Glass>
  );
}

export default function Games() {
 const {install,refreshInstall}=useApp();const [filter,setFilter]=useState("all");
 const games=GAME_IDS.filter(id=>filter==="all"|| (filter==="installed"?install[id].installed:!install[id].installed));
 return <div><PageHeader eyebrow="Votre collection" title="Bibliothèque"><Btn onClick={()=>GAME_IDS.forEach(refreshInstall)}><Icon name="refresh" size={16}/> Actualiser</Btn></PageHeader>
 <div className="activity-filters library-filters">{[["all","Tous"],["installed","Installés"],["missing","À installer"]].map(([id,label])=><button key={id} aria-pressed={filter===id} onClick={()=>setFilter(id)}>{label} <small>{id==="all"?GAME_IDS.length:id==="installed"?GAME_IDS.filter(g=>install[g].installed).length:GAME_IDS.filter(g=>!install[g].installed).length}</small></button>)}</div>
 <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">{games.map((id,i)=><GameCard key={id} id={id} i={i+1}/>)}</div>
 {!games.length&&<Glass className="activity-empty"><Icon name="games" size={28}/><strong>Aucun jeu dans cette catégorie</strong><Btn size="sm" onClick={()=>setFilter("all")}>Afficher tous les jeux</Btn></Glass>}</div>
}
