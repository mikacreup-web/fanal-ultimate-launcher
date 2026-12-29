import { useApp } from "./store";
import type { GameId } from "../types";

export interface GameStatus {
  label: string;
  tone: "ok" | "warn" | "off" | "busy";
  installed: boolean;
  downloading: boolean;
  running: boolean;
  progress: number; // 0..1, -1 si indéterminé
  phase?: string;
}

export function useGameStatus(g: GameId): GameStatus {
  const { install, downloads, running, launching } = useApp();
  const d = downloads[g];
  const inst = install[g];
  if (d) {
    const progress = g==="fanal"?-1:d.phase === "download" && d.total > 0 ? d.received / d.total : d.phase === "download" ? -1 : 1;
    const label = d.phase === "download" ? (d.total > 0 ? `Téléchargement ${Math.round(progress * 100)} %` : "Téléchargement…") : d.phase === "extract" ? "Extraction…" : g==="fanal"?"Compilation Rust…":"Finalisation…";
    return { label, tone: "busy", installed: inst.installed, downloading: true, running: false, progress, phase: d.phase };
  }
  if(launching===g)return {label:"Préparation du jeu…",tone:"busy",installed:true,downloading:false,running:true,progress:0};
  if (running?.game === g) return { label: "En cours d'exécution", tone: "busy", installed: true, downloading: false, running: true, progress: 0 };
  if (inst.installed) return { label: inst.needsUpdate?"Mise à jour disponible":g==="fanal"?"Prêt à jouer":"Installé", tone: inst.needsUpdate?"warn":"ok", installed: true, downloading: false, running: false, progress: 0 };
  return { label: "Non installé", tone: "off", installed: false, downloading: false, running: false, progress: 0 };
}
