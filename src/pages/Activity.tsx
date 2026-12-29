import { useState } from "react";
import { GAMES, GAME_IDS } from "../data/games";
import { useApp } from "../lib/store";
import { bridge,isDesktop } from "../lib/bridge";
import { fmtBytes,fmtDate } from "../lib/hooks";
import { useGameStatus } from "../lib/status";
import type { GameId } from "../types";
import { Badge,Btn,Dot,Glass,PageHeader,Progress } from "../components/ui";
import { Icon } from "../components/Icon";
function Task({id}:{id:GameId}){
 const {downloads,install,cancelInstall,installGame,refreshInstall,running}=useApp();const st=useGameStatus(id),d=downloads[id];
 return <div className="activity-task"><img src={GAMES[id].art} alt=""/><div className="min-w-0 flex-1"><strong>{GAMES[id].name}</strong><p className="muted text-xs mt-1"><Dot tone={st.tone}/> {st.label}{install[id].version?" · "+install[id].version:""}</p>{d&&<><Progress value={st.progress<0?0.03:st.progress}/><p className="faint text-xs mt-1">{id==="fanal"?"Compilation locale · durée variable":d.total?fmtBytes(d.received)+" / "+fmtBytes(d.total):d.phase}</p></>}</div><div className="flex flex-wrap gap-2 justify-end">{d?id==="veloren"&&<Btn size="sm" onClick={()=>cancelInstall(id)}>Pause</Btn>:<><Btn size="sm" onClick={()=>refreshInstall(id)} tip="Actualiser"><Icon name="refresh" size={16}/></Btn>{isDesktop&&<Btn size="sm" disabled={!!running} onClick={()=>installGame(id)}>{install[id].installed?(id==="fanal"?"Recompiler":"Mettre à jour"):"Installer"}</Btn>}</>}{isDesktop&&<Btn size="sm" onClick={()=>bridge.openFolder(id,"logs")}><Icon name="folder" size={15}/> Journaux</Btn>}</div></div>
}
export default function Activity(){
 const {activity,clearActivity,downloads}=useApp();const [filter,setFilter]=useState<"all"|"error"|"success"|"info">("all");
 const rows=activity.filter(r=>filter==="all"||r.kind===filter);
 return <><PageHeader eyebrow="Gestion des jeux" title="Centre d’activité"/><Glass className="ultimate-panel p-5 mb-5"><div className="section-title"><h2>Installations et mises à jour</h2><Badge>{GAME_IDS.filter(g=>downloads[g]).length} en cours</Badge></div>{GAME_IDS.map(id=><Task key={id} id={id}/>)}</Glass><Glass className="ultimate-panel p-5"><div className="section-title flex-wrap"><h2>Historique</h2><Btn size="sm" disabled={!activity.length} onClick={clearActivity}><Icon name="trash" size={15}/> Effacer l’historique</Btn></div><div className="activity-filters">{(["all","success","error","info"] as const).map(f=><button key={f} aria-pressed={filter===f} onClick={()=>setFilter(f)}>{({all:"Tout",success:"Réussites",error:"Erreurs",info:"Informations"})[f]}</button>)}</div>{rows.length===0?<div className="activity-empty"><Icon name="clock" size={28}/><strong>Aucune activité à afficher</strong><span>Les résultats des installations et des sessions apparaîtront ici.</span></div>:rows.map(r=><div key={r.id} className="activity-event"><span className={"event-icon "+r.kind}><Icon name={r.kind==="success"?"check":r.kind==="error"?"x":"info"} size={17}/></span><div className="min-w-0 flex-1"><strong>{r.title}</strong>{r.body&&<p className="muted text-xs mt-1 break-words">{r.body}</p>}</div><time>{fmtDate(r.at)}</time></div>)}</Glass></>
}
