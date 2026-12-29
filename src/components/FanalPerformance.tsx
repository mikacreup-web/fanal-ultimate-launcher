import {useApp} from "../lib/store";
import {bridge} from "../lib/bridge";
import {Btn,Glass} from "./ui";
import {Icon} from "./Icon";
import type {FanalMode} from "../types";
export const FANAL_MODES:{value:FanalMode,label:string,detail:string}[]=[
 {value:"light",label:"Ultra léger · 50 %",detail:"160 blocs · ombres désactivées · FPS réglables en jeu"},
 {value:"balanced",label:"Équilibré · 75 %",detail:"256 blocs · ombres désactivées · VSync"},
 {value:"native",label:"Normal",detail:"Restaure les réglages graphiques précédents"},
];
export default function FanalPerformance(){
 const {s,patch,toast,play,system,running}=useApp();
 return <><Glass className="p-6 mb-4"><div className="flex items-start gap-4 mb-5"><Icon name="bolt" size={25}/><div><h2 className="title text-2xl">Fanal Ultimate — graphismes</h2><p className="muted text-sm mt-2">Règle la résolution interne et la distance de vue directement dans Fanal, même en plein écran. Le launcher se masque pendant la partie en modes légers.</p></div></div>
 <div className="grid gap-3 md:grid-cols-3">{FANAL_MODES.map(m=><button key={m.value} aria-pressed={s.fanalMode===m.value} className={`glass text-left p-4 rounded-xl border transition-colors ${s.fanalMode===m.value?"!border-[rgb(var(--accent)/.55)]":"!border-white/10"}`} onClick={()=>{patch(p=>({...p,fanalMode:m.value}));toast({kind:"info",title:m.label,body:"Appliqué au prochain lancement."});}}><div className="font-semibold text-sm">{m.label}</div><div className="muted text-xs mt-2">{m.detail}</div></button>)}</div>
 <div className="p-4 mt-4 inset"><p className="text-sm">Le mode Ultra léger rend la scène à 50 % de sa largeur et de sa hauteur, soit environ 25 % des pixels natifs. Le mode Normal conserve les réglages natifs. Les optimisations du moteur fonctionnent dans tous les profils.</p><p className="muted text-xs mt-2">Les paramètres graphiques sont sauvegardés avant modification. Les mondes, commandes, volume et préférences de plein écran restent intacts. Aucun FPS garanti.</p></div>
 <div className="flex flex-wrap gap-2 mt-4"><Btn variant="primary" disabled={!!running} onClick={()=>play("fanal")}><Icon name="play" size={16}/> Jouer avec ce mode</Btn><Btn onClick={()=>bridge.openFolder("fanal","logs")}>Journaux</Btn><Btn onClick={()=>bridge.openFolder("fanal","game")}>Dossier du jeu</Btn></div>
 </Glass><Glass className="p-6"><h2 className="title text-xl">Matériel détecté</h2><p className="muted text-sm mt-3">{system?.cpu||"Processeur non détecté"}</p><p className="muted text-sm mt-2">{system?.gpu||"GPU non détecté"}</p><p className="muted text-sm mt-2">{system?.totalMem?Math.round(system.totalMem/1024**3)+" Go RAM":"RAM non détectée"}</p><p className="faint text-xs mt-4">Le moteur local inclut les réglages FPS, le vol et les nouveaux blocs. Compile-le ou mets-le à jour depuis Jeux. Aucun réglage graphique n’est réduit par les optimisations du moteur.</p></Glass></>;
}
