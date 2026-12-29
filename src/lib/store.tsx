import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { GAME_IDS, GAMES, presetValues } from "../data/games";
import type {
  DownloadState,
  GameId,
  InstallInfo,
  PageId,
  Persisted,
  Profile,
  Server,
  Settings,
  SystemInfo,
  World,
} from "../types";
import { bridge, isDesktop } from "./bridge";

const KEY = "studio-launcher:v1";

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export const DEFAULT_SETTINGS: Settings = {
  blur: 12,
  glass: 24,
  accent: "#8fdcea",
  brightness: 100,
  background: "obsidian",
  motion: 100,
  parallax: 20,
  uiScale: 100,
  intro: "short",
  lite: false,
  collapsed: false,
  whilePlaying: "minimize",
};

function defaults(): Persisted {
  const first: Profile = { id: uid(), name: "Joueur", game: "fanal", note: "", createdAt: Date.now() };
  const perf = (g: GameId): Persisted["perf"][GameId] => ({ preset: "ultralight" as const, values: presetValues(g, "ultralight") });
  return {
    v: 2,
    fanalMode:"native",
    selected: "fanal",
    settings: DEFAULT_SETTINGS,
    perf: { fanal: perf("fanal"), veloren: perf("veloren") },
    playtime: { fanal: 0, veloren: 0 },
    launches: { fanal: 0, veloren: 0 },
    lastPlayed: { fanal: null, veloren: null },
    channel: { fanal: "stable", veloren: "weekly" },
    args: { fanal: "", veloren: "" },
    profiles: [first],
    activeProfile: first.id,
    worlds: [],
    servers: [
      {
        id: uid(),
        game: "veloren",
        name: "Serveur officiel Veloren",
        host: "server.veloren.net",
        port: 14004,
        note: "Suggestion — modifiable ou supprimable",
      },
    ],
  };
}

function load(): Persisted {
  const d = defaults();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return d;
    const p = JSON.parse(raw) as Partial<Persisted>;
    const perf = { ...d.perf };
    for (const g of GAME_IDS) {
      const previous=p.perf?.[g];
      if(previous) perf[g]={preset:previous.preset,values:previous.preset==="custom"?{...d.perf[g].values,...previous.values}:presetValues(g,previous.preset)};
    }
    const merged: Persisted = {
      ...d,
      ...p,
      settings: { ...d.settings, ...(p.settings ?? {}) },
      perf,
      playtime: { ...d.playtime, ...(p.playtime ?? {}) },
      launches: { ...d.launches, ...(p.launches ?? {}) },
      lastPlayed: { ...d.lastPlayed, ...(p.lastPlayed ?? {}) },
      channel: { ...d.channel, ...(p.channel ?? {}) },
      args: { ...d.args, ...(p.args ?? {}) },
      profiles: p.profiles?.length ? p.profiles : d.profiles,
      worlds: p.worlds ?? [],
      servers: p.servers ?? d.servers,
    };
    // Previous Rustcraft launcher data is archived locally, never reassigned to Fanal.
    if((p as any).selected==="rustcraft" || (p as any).perf?.rustcraft){
      try{if(!localStorage.getItem(KEY+":avant-fanal"))localStorage.setItem(KEY+":avant-fanal",raw);}catch{}
    }
    if(!GAME_IDS.includes(merged.selected as GameId))merged.selected="fanal";
    merged.profiles=merged.profiles.filter(x=>GAME_IDS.includes(x.game));
    if(!merged.profiles.length)merged.profiles=d.profiles;
    merged.worlds=merged.worlds.filter(x=>GAME_IDS.includes(x.game));
    merged.servers=merged.servers.filter(x=>GAME_IDS.includes(x.game));
    if(p.v!==2||!["light","balanced","native"].includes(merged.fanalMode))merged.fanalMode="native";
    merged.v=2;
    merged.perf.fanal={preset:"normal",values:presetValues("fanal","normal")};
    if (!merged.profiles.some((x) => x.id === merged.activeProfile)) merged.activeProfile = merged.profiles[0].id;
    return merged;
  } catch {
    return d;
  }
}

export interface Toast {
  id: string;
  kind: "info" | "success" | "error";
  title: string;
  body?: string;
  action?: { label: string; run: () => void };
  leaving?: boolean;
}

export type ActivityEntry = { id:string; kind:Toast["kind"]; title:string; body?:string; at:number };
const ACTIVITY_KEY="studio-ultimate:activity";
function loadActivity():ActivityEntry[]{try{const a=JSON.parse(localStorage.getItem(ACTIVITY_KEY)||"[]");return Array.isArray(a)?a.filter(x=>x&&typeof x.title==="string"&&typeof x.at==="number"&&["info","success","error"].includes(x.kind)).slice(0,100):[];}catch{return [];}}

interface Running {
  game: GameId;
  worldId?: string;
}

interface Ctx {
  s: Persisted;
  patch: (fn: (p: Persisted) => Persisted) => void;
  settings: Settings;
  updateSettings: (p: Partial<Settings>) => void;
  page: PageId;
  go: (p: PageId) => void;
  gameFilter: GameId;
  setGameFilter: (g: GameId) => void;
  install: Record<GameId, InstallInfo>;
  downloads: Record<GameId, DownloadState | null>;
  running: Running | null;
  launching: GameId | null;
  system: SystemInfo | null;
  refreshSystem: () => void;
  refreshInstall: (g:GameId)=>Promise<void>;
  toasts: Toast[];
  activity: ActivityEntry[];
  clearActivity:()=>void;
  toast: (t: Omit<Toast, "id">) => void;
  dismissToast: (id: string) => void;
  selectGame: (g: GameId) => void;
  installGame: (g: GameId, localZip?: boolean) => Promise<void>;
  cancelInstall: (g: GameId) => void;
  uninstallGame: (g: GameId, localZip?: boolean) => Promise<void>;
  play: (g: GameId, opts?: { worldId?: string; serverId?: string; invitation?: string }) => Promise<void>;
  desktopNeeded: GameId | null | false;
  setDesktopNeeded: (v: GameId | null | false) => void;
  activeProfile: Profile;
  selected: GameId;
  introDone: boolean;
  finishIntro: () => void;
}

const C = createContext<Ctx | null>(null);

export function useApp(): Ctx {
  const c = useContext(C);
  if (!c) throw new Error("AppProvider manquant");
  return c;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<Persisted>(load);
  const [page, setPage] = useState<PageId>(() => (load().selected ? "home" : "games"));
  const [gameFilter, setGameFilter] = useState<GameId>(() => load().selected ?? "fanal");
  const [install, setInstall] = useState<Record<GameId, InstallInfo>>({
    fanal: { installed: false },
    veloren: { installed: false },
  });
  const [downloads, setDownloads] = useState<Record<GameId, DownloadState | null>>({ fanal: null, veloren: null });
  const [launching,setLaunching]=useState<GameId|null>(null);
  const [running, setRunning] = useState<Running | null>(null);
  const [system, setSystem] = useState<SystemInfo | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [activity,setActivity]=useState<ActivityEntry[]>(loadActivity);
  const clearActivity=useCallback(()=>setActivity([]),[]);
  useEffect(()=>{try{localStorage.setItem(ACTIVITY_KEY,JSON.stringify(activity));}catch{}},[activity]);
  const [desktopNeeded, setDesktopNeeded] = useState<GameId | null | false>(false);
  const [introDone, setIntroDone] = useState(false);
  const runningRef = useRef<Running | null>(null);
  const launchPending = useRef(false);
  const earlyExit = useRef(false);
  const sRef = useRef(s);
  sRef.current = s;

  const patch = useCallback((fn: (p: Persisted) => Persisted) => setS((p) => fn(p)), []);

  // Sauvegarde automatique (différée)
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        localStorage.setItem(KEY, JSON.stringify(s));
      } catch {
        /* quota */
      }
    }, 250);
    return () => clearTimeout(t);
  }, [s]);

  const updateSettings = useCallback((p: Partial<Settings>) => patch((x) => ({ ...x, settings: { ...x.settings, ...p } })), [patch]);

  const dismissToast = useCallback((id: string) => {
    setToasts((t) => t.map((x) => (x.id === id ? { ...x, leaving: true } : x)));
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 260);
  }, []);

  const toast = useCallback(
    (t: Omit<Toast, "id">) => {
      const id = uid();
      setToasts((x) => [...x.slice(-3), { ...t, id }]);
      setActivity(x=>[{id,kind:t.kind,title:t.title,body:t.body,at:Date.now()},...x].slice(0,100));
      setTimeout(() => dismissToast(id), t.action ? 7000 : 4200);
    },
    [dismissToast],
  );

  const refreshSystem = useCallback(() => {
    bridge.system().then(setSystem).catch(() => {});
  }, []);

  const refreshInstall = useCallback(async (g: GameId) => {
    try {const info = await bridge.getInstall(g);setInstall((p) => ({ ...p, [g]: info }));} catch { /* conserver le dernier état vérifié */ }
  }, []);

  // Initialisation : état réel des installations et du matériel
  useEffect(() => {
    GAME_IDS.forEach(refreshInstall);
    refreshSystem();
    const onFocus=()=>GAME_IDS.forEach(refreshInstall);
    window.addEventListener("focus",onFocus);
    const timer=window.setInterval(()=>{if(!document.hidden&&!runningRef.current&&!launchPending.current)void refreshInstall("fanal");},12000);
    return ()=>{window.removeEventListener("focus",onFocus);window.clearInterval(timer);};
  }, [refreshInstall, refreshSystem]);

  // Évènements réels : progression et fin de partie
  useEffect(() => {
    const off1 = bridge.onProgress((e) => {
      setDownloads((d) => ({ ...d, [e.id]: { phase: e.phase, received: e.received, total: e.total, speed: e.speed } }));
    });
    const off2 = bridge.onExit((e) => {
      if(launchPending.current) earlyExit.current=true;
      runningRef.current = null;
      setRunning(null);
      bridge.setGameRunning(false);
      patch((p) => ({
        ...p,
        playtime: { ...p.playtime, [e.id]: p.playtime[e.id] + e.seconds },

      }));
      if (e.error || (e.code && e.seconds < 6)) {
        toast({ kind: "error", title: `${GAMES[e.id].name} s'est arrêté`, body: e.error || `Code de sortie ${e.code}` });
      } else {
        toast({ kind: "info", title: "Session terminée", body: `${GAMES[e.id].name} — ${e.seconds < 60 ? e.seconds + " s" : Math.floor(e.seconds / 60) + " min"} enregistrées` });
      }
    });
    return () => {
      off1();
      off2();
    };
  }, [patch, toast]);

  const selected: GameId = s.selected ?? gameFilter;

  const selectGame = useCallback(
    (g: GameId) => {
      patch((p) => ({ ...p, selected: g }));
      setGameFilter(g);
    },
    [patch],
  );

  const go = useCallback((p: PageId) => setPage(p), []);

  const installGame = useCallback(
    async (g: GameId, localZip = false) => {
      if (!isDesktop) {
        setDesktopNeeded(g);
        return;
      }
      if (downloads[g]) return;
      setDownloads((d) => ({ ...d, [g]: { phase: g==="fanal"?"finalize":"download", received: 0, total: 0, speed: 0 } }));
      try {
        const importOnly=localZip||(g==="fanal"&&(await bridge.appInfo())?.fanalKitAvailable===false);
        const info = await (importOnly ? bridge.importGame(g, sRef.current.channel[g]) : bridge.install(g, sRef.current.channel[g]));
        if (!info) return;
        if(!info.installed){toast({kind:"info",title:"Jeu non détecté",body:g==="fanal"?"Vérifiez la compilation locale.":"Terminez l’installation."});return;}
        setInstall((p) => ({ ...p, [g]: info }));
        toast({ kind: "success", title: g==="fanal"?"Fanal Ultimate prêt à jouer":`${GAMES[g].name} installé`, body: info.version ? `Version ${info.version}` : undefined });
      } catch (e) {
        const msg = e instanceof Error ? e.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, "") : String(e);
        if (!/annul/i.test(msg)) toast({ kind: "error", title: "Installation impossible", body: msg, action: { label: "Journaux", run: () => { void bridge.openFolder(g, "logs"); } } });
        else toast({ kind: "info", title: "Installation annulée" });
      } finally {
        setDownloads((d) => ({ ...d, [g]: null }));
        refreshInstall(g);
      }
    },
    [downloads, refreshInstall, toast],
  );

  const cancelInstall = useCallback((g: GameId) => {
    bridge.cancelInstall(g);
  }, []);

  const uninstallGame = useCallback(
    async (g: GameId) => {
      try {
        await bridge.uninstall(g);
        await refreshInstall(g);
        toast({ kind: "info", title: `${GAMES[g].name} désinstallé`, body: "Vos mondes et sauvegardes sont conservés." });
      } catch(e) { toast({kind:"error",title:"Désinstallation impossible",body:String(e)}); }
    },
    [refreshInstall, toast],
  );

  const activeProfile = s.profiles.find((p) => p.id === s.activeProfile) ?? s.profiles[0];

  const play = useCallback(
    async (g: GameId, opts?: { worldId?: string; serverId?: string; invitation?: string }) => {
      if (!isDesktop) {
        setDesktopNeeded(g);
        return;
      }
      if (runningRef.current || launchPending.current) {
        toast({ kind: "info", title: "Un jeu est déjà en cours d'exécution" });
        return;
      }
      // Relecture du disque au clic : une compilation externe peut avoir terminé depuis le rendu.
      if(g==="fanal"){
        try{
          const info=await bridge.getInstall(g);
          setInstall(p=>({...p,[g]:info}));
          if(!info.installed){await installGame(g);return;}
        }catch(e){toast({kind:"error",title:"Détection impossible",body:String(e)});return;}
      }else if(!install[g].installed){await installGame(g);return;}
      if(runningRef.current||launchPending.current)return;
      const cur = sRef.current;
      const world = opts?.worldId ? cur.worlds.find((w) => w.id === opts.worldId) : null;
      const server = opts?.serverId ? cur.servers.find((w) => w.id === opts.serverId) : null;
      const prof = cur.profiles.find((p) => p.id === cur.activeProfile) ?? cur.profiles[0];
      earlyExit.current = false;
      launchPending.current = true;
      setLaunching(g);
      const r = await bridge.launch({
        game: g,
        invitation:opts?.invitation,
        player: prof.name,
        perf: cur.perf[g].values,
        preset: cur.perf[g].preset,
        fanalMode: g==="fanal"?cur.fanalMode:undefined,
        whilePlaying: cur.settings.whilePlaying,
        args: cur.args[g],
        world: world ? { name: world.name, seed: world.seed } : null,
        server: server ? { host: server.host, port: server.port } : null,
      }).catch((e: unknown) => ({ ok: false, error: String(e), warning: undefined }));
      launchPending.current = false;
      setLaunching(null);
      if (!r.ok) {
        toast({ kind: "error", title: "Lancement impossible", body: r.error, action: { label: "Journaux", run: () => { void bridge.openFolder(g, "logs"); } } });
        return;
      }
      if(earlyExit.current)return;
      if (r.warning) toast({kind:"info",title:"Profil graphique",body:r.warning});
      const run = { game: g, worldId: world?.id };
      runningRef.current = run;
      setRunning(run);
      patch((p) => ({
        ...p,
        launches: { ...p.launches, [g]: p.launches[g] + 1 },
        lastPlayed: { ...p.lastPlayed, [g]: Date.now() },

      }));
      toast({ kind: "success", title: `${GAMES[g].name} se lance`, body: g==="fanal"&&cur.fanalMode!=="native"?"Profil graphique léger demandé. Retour au launcher à la fermeture du jeu.":server ? "Adresse copiée : collez-la dans le menu multijoueur du jeu." : world ? "Sélectionnez votre monde dans le menu du jeu." : "Effets visuels du launcher suspendus pendant la partie." });
    },
    [install, installGame, patch, toast],
  );

  // Keep the lobby alive across navigation; consume each launch ticket once.
  const partyTicket=useRef<string|null>(null);
  useEffect(()=>{
    if(!isDesktop)return;
    let alive=true;
    const poll=()=>{void bridge.multiStatus().then(p=>{
      if(!alive||!p?.ticket||p.closed||runningRef.current||launchPending.current||partyTicket.current===p.ticket)return;
      partyTicket.current=p.ticket;
      void play("fanal",{invitation:p.code});
    }).catch(()=>{});};
    poll();const t=setInterval(poll,750);
    return()=>{alive=false;clearInterval(t);};
  },[play]);

  const finishIntro = useCallback(() => setIntroDone(true), []);

  const value = useMemo<Ctx>(
    () => ({
      s,
      patch,
      settings: s.settings,
      updateSettings,
      page,
      go,
      gameFilter,
      setGameFilter,
      install,
      downloads,
      running,
      launching,
      system,
      refreshSystem,
      refreshInstall,
      toasts,
      activity,clearActivity,
      toast,
      dismissToast,
      selectGame,
      installGame,
      cancelInstall,
      uninstallGame,
      play,
      desktopNeeded,
      setDesktopNeeded,
      activeProfile,
      selected,
      introDone,
      finishIntro,
    }),
    [s, patch, updateSettings, page, go, gameFilter, install, downloads, running, launching, system, refreshSystem, refreshInstall, toasts, activity, clearActivity, toast, dismissToast, selectGame, installGame, cancelInstall, uninstallGame, play, desktopNeeded, activeProfile, selected, introDone, finishIntro],
  );

  return <C.Provider value={value}>{children}</C.Provider>;
}

export type { World, Server };
