import type { ContentEntry, ContentKind, DownloadState, GameId, InstallInfo, PerfValues, SystemInfo, Profile } from "../types";

/**
 * Pont entre l'interface et le système.
 * - Dans l'application Windows (Electron) : toutes les opérations sont réelles (disque, réseau, processus).
 * - Dans un simple navigateur : aucune opération système n'est possible ; on ne simule rien,
 *   on renvoie des états vides / non disponibles.
 */

export interface LaunchOptions {
  game: GameId;
  invitation?: string;
  player: string;
  perf: PerfValues;
  preset?: string;
  fanalMode?: "light"|"balanced"|"native";
  whilePlaying?: "stay" | "minimize" | "hide";
  args: string;
  world?: { name: string; seed: string } | null;
  server?: { host: string; port: number } | null;
}

export interface LaunchResult {
  ok: boolean;
  error?: string;
  warning?: string;
}

export interface ProgressEvent extends DownloadState {
  id: GameId;
}

export interface ExitEvent {
  id: GameId;
  seconds: number;
  code: number | null;
  error?: string;
}

const native = typeof window !== "undefined" ? window.studio : undefined;

export const isDesktop = !!native;

function readWebGLRenderer(): string | undefined {
  try {
    const c = document.createElement("canvas");
    const gl = (c.getContext("webgl") || c.getContext("experimental-webgl")) as WebGLRenderingContext | null;
    if (!gl) return undefined;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const r = ext ? (gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) as string) : undefined;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return r?.replace(/^ANGLE \(/, "").replace(/\)$/, "");
  } catch {
    return undefined;
  }
}

async function browserSystem(): Promise<SystemInfo> {
  const nav = navigator as Navigator & { deviceMemory?: number; userAgentData?: { platform?: string } };
  return {
    source: "browser",
    os: nav.userAgentData?.platform || nav.platform || undefined,
    cores: nav.hardwareConcurrency || undefined,
    totalMem: nav.deviceMemory ? nav.deviceMemory * 1024 ** 3 : undefined,
    gpu: readWebGLRenderer(),
    screen: `${screen.width} × ${screen.height}`,
    dpr: window.devicePixelRatio || 1,
  };
}

export interface DiagnosticInfo {
 installed:boolean; disk:number|null; totalMem:number; freeMem:number; dataPresent:boolean; lastLog:string;
 backups:{name:string;createdAt:number;entries:string[]}[];
}
export type LobbyStatus={code:string;ticket:string|null;closed:boolean;error:string|null;ping:number|null;reconnecting:boolean;state:null|{world:string;seed:number;creative:boolean;players:{id:number;name:string;ready:boolean;loaded:boolean}[];me:number;launched:boolean;started:boolean}};
export const bridge = {
 async multiDiscover():Promise<{code:string;world:string;creative:boolean;players:number}[]>{return native?native.invoke("multi:discover"):[];},
 async multiAddresses():Promise<string[]>{return native?native.invoke("multi:addresses"):[];},
 async multiStatus():Promise<LobbyStatus|null>{return native?native.invoke("multi:status"):null;},
 async multiHost(o:{host:string;seed:number;creative:boolean;world:string;name:string;visible?:boolean}):Promise<{code:string}>{if(!native)throw Error("Windows requis");return native.invoke("multi:host",o);},
 async multiJoin(code:string,name:string){if(native)await native.invoke("multi:join",{code,name});},
 async multiReady(ready:boolean){if(native)await native.invoke("multi:ready",ready);},
 async multiLeave(){if(native)await native.invoke("multi:leave");},
 async multiStop():Promise<void>{if(native)await native.invoke("multi:stop");},
 async diagnostics(id:GameId):Promise<DiagnosticInfo>{if(!native)throw Error("Windows requis");return native.invoke("maintenance:check",id);},
 async backup(id:GameId):Promise<string>{if(!native)throw Error("Windows requis");return native.invoke("maintenance:backup",id);},
 async openBackups(id:GameId):Promise<boolean>{return native?native.invoke("maintenance:open",id):false;},
 async copy(text:string):Promise<void>{if(native)await native.invoke("clipboard:copy",text);else await navigator.clipboard.writeText(text);},
  isDesktop,
  async appInfo():Promise<{version:string;packaged:boolean;dataPath:string;fanalVersion:string;fanalKitAvailable:boolean}|null>{return native?native.invoke("app:info"):null;},
  async openAppData():Promise<boolean>{return native?native.invoke("app:open-data"):false;},
  async exportProfiles(profiles:Profile[]):Promise<boolean>{return native?native.invoke("profiles:export",profiles):false;},
  async importProfiles():Promise<Pick<Profile,"name"|"game"|"note">[]|null>{return native?native.invoke("profiles:import"):null;},

  async system(): Promise<SystemInfo> {
    if (native) {
      const s = (await native.invoke("system:info")) as Omit<SystemInfo, "source">;
      return { ...s, source: "desktop" };
    }
    return browserSystem();
  },

  async getInstall(id: GameId): Promise<InstallInfo> {
    if (!native) return { installed: false };
    return native.invoke("game:install-info", id);
  },

  async install(id: GameId, channel: string): Promise<InstallInfo> {
    if (!native) throw new Error("Installation disponible uniquement dans l'application Windows.");
    return native.invoke("game:install", id, channel);
  },

  async importGame(id: GameId, channel: string): Promise<InstallInfo | null> {
    if (!native) return null;
    return native.invoke("game:import", id, channel);
  },
  async cancelInstall(id: GameId): Promise<void> {
    if (native) await native.invoke("game:cancel", id);
  },

  async uninstall(id: GameId): Promise<void> {
    if (!native) return;
    await native.invoke("game:uninstall", id);
  },

  async launch(opts: LaunchOptions): Promise<LaunchResult> {
    if (!native) return { ok: false, error: "Le lancement nécessite l'application Windows." };
    return native.invoke("game:launch", opts);
  },

  async list(id: GameId, kind: ContentKind): Promise<ContentEntry[]> {
    if (!native) return [];
    return native.invoke("content:list", id, kind);
  },
  async addContent(id: GameId, kind: ContentKind): Promise<number> {
    if (!native) return 0;
    return native.invoke("content:add", id, kind);
  },
  async toggleContent(id: GameId, kind: ContentKind, name: string): Promise<void> {
    if (native) await native.invoke("content:toggle", id, kind, name);
  },
  async removeContent(id: GameId, kind: ContentKind, name: string): Promise<void> {
    if (native) await native.invoke("content:remove", id, kind, name);
  },
  async openFolder(id: GameId, kind: ContentKind | "game" | "data" | "logs"): Promise<boolean> {
    if (!native) return false;
    return native.invoke("folder:open", id, kind);
  },
  async scanWorlds(id: GameId): Promise<{ name: string; modified: number }[]> {
    if (!native) return [];
    return native.invoke("worlds:scan", id);
  },
  /** Latence TCP en ms, null si injoignable, -1 si non mesurable (protocole UDP). */
  async ping(host: string, port: number, game?: GameId): Promise<number | null> {
    if (!native) return null;
    return native.invoke("net:ping", host, port, game);
  },
  async openExternal(url: string): Promise<void> {
    if (native) await native.invoke("shell:open-url", url);
    else window.open(url, "_blank", "noopener,noreferrer");
  },
  async setGameRunning(running: boolean): Promise<void> {
    if (native) await native.invoke("app:running", running);
  },

  onProgress(cb: (e: ProgressEvent) => void): () => void {
    return native ? native.on("game:progress", cb) : () => {};
  },
  onExit(cb: (e: ExitEvent) => void): () => void {
    return native ? native.on("game:exit", cb) : () => {};
  },
};
