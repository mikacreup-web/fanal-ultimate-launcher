import {useEffect,useState} from "react";
import {useApp} from "../lib/store";
import {bridge,isDesktop,type DiagnosticInfo} from "../lib/bridge";
import {GAMES,presetValues} from "../data/games";
import {fmtBytes,fmtDate} from "../lib/hooks";
import {Btn,Glass,PageHeader} from "../components/ui";
import {GameTabs} from "../components/GameTabs";
export default function Diagnostics(){
 const {gameFilter:id,installGame,downloads,running,patch,toast}=useApp();
 const [data,setData]=useState<DiagnosticInfo|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const refresh=async()=>{setBusy(true);setError("");try{setData(await bridge.diagnostics(id));}catch(e){setError(String(e));}finally{setBusy(false);}};
 useEffect(()=>{let active=true;setData(null);setError("");if(isDesktop){setBusy(true);bridge.diagnostics(id).then(d=>{if(active)setData(d)}).catch(e=>{if(active)setError(String(e))}).finally(()=>{if(active)setBusy(false)});}return()=>{active=false};},[id]);
 const backup=async()=>{setBusy(true);try{const p=await bridge.backup(id);toast({kind:"success",title:"Sauvegarde créée",body:p});await refresh();}catch(e){setError(String(e));}finally{setBusy(false);}};
 const ram=data?Math.round(100*(1-data.freeMem/data.totalMem)):0;
 return <div><PageHeader eyebrow="Maintenance" title="Centre de diagnostic"><GameTabs/><Btn disabled={!isDesktop||busy} onClick={refresh}>Analyser</Btn></PageHeader>
 {!isDesktop&&<Glass className="p-5 mb-4">Ouvrez start.bat sous Windows pour analyser le matériel, les fichiers et les sauvegardes réels.</Glass>}
 {error&&<Glass className="p-4 mb-4 text-amber-200">{error}</Glass>}
 <div className="grid gap-4 grid-cols-1 xl:grid-cols-3">
 <Glass className="p-6"><div className="faint text-xs mb-3">Mémoire utilisée</div><div className="title text-3xl">{data?ram+" %":"—"}</div><div className="meter-v3 my-4"><span style={{width:ram+"%"}}/></div><p className="muted text-xs">{data?fmtBytes(data.freeMem)+" libres / "+fmtBytes(data.totalMem):"Non mesuré"}</p></Glass>
 <Glass className="p-6"><div className="faint text-xs mb-3">Disque disponible</div><div className="title text-3xl">{data&&data.disk!==null?fmtBytes(data.disk):"—"}</div><p className="muted text-xs mt-4">Espace réellement disponible sur le disque du launcher.</p></Glass>
 <Glass className="p-6"><div className="faint text-xs mb-3">{GAMES[id].name}</div><div className="title text-2xl">{data?(data.installed?"Structure détectée":"Non installé"):"—"}</div><p className="muted text-xs mt-4">{id==="fanal"?"Vérification de Fanal.exe, pas un test de démarrage.":"Vérification de l’exécutable et des ressources, pas un test de démarrage."}</p></Glass></div>
 <Glass className="p-6 mt-4"><h2 className="title text-xl mb-3">Réparation et sauvegardes</h2><p className="muted text-sm mb-4">Les copies de mondes et réglages restent locales, et ne remplacent jamais les originaux.</p><div className="flex flex-wrap gap-2"><Btn variant="primary" disabled={!isDesktop||busy||!!running||!!downloads[id]} onClick={()=>installGame(id)}>{id==="fanal"?"Installer / mettre à jour":"Réinstaller ou reprendre"}</Btn><Btn disabled={!isDesktop||busy||!!running||!!downloads[id]} onClick={backup}>Sauvegarder les mondes</Btn><Btn disabled={!isDesktop} onClick={()=>bridge.openBackups(id)}>Ouvrir les sauvegardes</Btn>{id==="veloren"&&<Btn onClick={()=>{patch(p=>({...p,perf:{...p.perf,[id]:{preset:"normal",values:presetValues(id,"normal")}}}));toast({kind:"info",title:"Restauration graphique au prochain lancement"});}}>Restaurer les graphismes</Btn>}</div>
 <div className="mt-5 space-y-2">{data?.backups.map(b=><div key={b.name} className="inset p-3 text-xs"><strong>{fmtDate(b.createdAt)}</strong><span className="faint ml-3">{b.entries.join(" · ")}</span></div>)}{data&&!data.backups.length&&<p className="faint text-xs">Aucune copie locale créée.</p>}</div></Glass>
 <Glass className="p-6 mt-4"><div className="flex items-center justify-between mb-4"><h2 className="title text-xl">Dernier journal</h2><Btn onClick={()=>bridge.openFolder(id,"logs")} disabled={!isDesktop}>Dossier des journaux</Btn></div><pre className="whitespace-pre-wrap break-all text-xs max-h-64 overflow-auto muted">{data?.lastLog||"Aucun journal disponible."}</pre></Glass>
 </div>;
}
