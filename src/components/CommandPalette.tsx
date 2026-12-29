import { useEffect, useRef, useState } from "react";
import { NAV } from "./Shell";
import { GAMES, GAME_IDS } from "../data/games";
import { useApp } from "../lib/store";
import { bridge, isDesktop } from "../lib/bridge";
import { Icon, type IconName } from "./Icon";
import { Modal } from "./ui";

export function CommandPalette(){
 const app=useApp(),[open,setOpen]=useState(false),[query,setQuery]=useState(""),[index,setIndex]=useState(0);
 const input=useRef<HTMLInputElement>(null);
 const show=()=>{setQuery("");setIndex(0);setOpen(true)};
 useEffect(()=>{const key=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault();show();}};
 window.addEventListener("keydown",key);window.addEventListener("studio:command",show);return()=>{window.removeEventListener("keydown",key);window.removeEventListener("studio:command",show)}},[]);
 useEffect(()=>{if(open){const t=setTimeout(()=>input.current?.focus(),70);return()=>clearTimeout(t)}},[open]);
 const commands:{label:string;desc:string;icon:IconName;run:()=>void}[]=[
 ...GAME_IDS.map(g=>({label:GAMES[g].name,desc:"Ouvrir la fiche du jeu",icon:"games" as const,run:()=>{app.selectGame(g);app.go("home")}})),
 ...NAV.map(n=>({label:n.label,desc:"Navigation",icon:n.icon,run:()=>app.go(n.id)})),
 {label:"Actualiser les installations",desc:"Détecter les jeux présents",icon:"refresh",run:()=>{GAME_IDS.forEach(app.refreshInstall);app.refreshSystem();}},
 {label:"Jouer avec des amis",desc:"Salon privé Fanal",icon:"server",run:()=>{app.selectGame("fanal");app.go("servers")}},
 ...(isDesktop?[{label:"Ouvrir les journaux",desc:GAMES[app.selected].name,icon:"folder" as const,run:()=>{void bridge.openFolder(app.selected,"logs")}}]:[]),
 ];
 const fold=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
 const found=commands.filter(c=>fold(c.label+" "+c.desc).includes(fold(query.trim())));
 const run=(i:number)=>{const cmd=found[i];if(cmd){setOpen(false);cmd.run()}};
 return <Modal open={open} onClose={()=>setOpen(false)} title="Recherche rapide">
 <div className="command-input"><span className="search-lens"/><input ref={input} value={query} placeholder="Jeu, page ou action…" aria-label="Rechercher une action" onChange={e=>{setQuery(e.target.value);setIndex(0)}} onKeyDown={e=>{if(e.key==="ArrowDown"){e.preventDefault();setIndex(i=>Math.min(i+1,found.length-1))}if(e.key==="ArrowUp"){e.preventDefault();setIndex(i=>Math.max(0,i-1))}if(e.key==="Enter"){e.preventDefault();run(index)}}}/></div>
 <div className="command-results">{found.map((c,i)=><button key={c.label} className="command-row" aria-selected={i===index} onMouseEnter={()=>setIndex(i)} onClick={()=>run(i)}><Icon name={c.icon} size={19}/><span><strong>{c.label}</strong><small>{c.desc}</small></span><Icon name="chevR" size={15}/></button>)}{found.length===0&&<div className="muted p-5">Aucune action trouvée.</div>}</div><div className="command-help">↑ ↓ Naviguer · Entrée Ouvrir · Échap Fermer</div>
 </Modal>
}
