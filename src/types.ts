export type GameId = "fanal" | "veloren";

export type PageId =
  | "home"
  | "games"
  | "profiles"
  | "worlds"
  | "servers"
  | "mods"
  | "resources"
  | "perf"
  | "settings"
  | "diagnostics"
  | "activity";

export type PresetId = "ultralight" | "balanced" | "stable30" | "ultra" | "normal";

export interface PerfValues {
  viewDistance: number;
  renderScale: number;
  shadows: number;
  effects: number;
  vsync: boolean;
  fps: number;
  adaptive: boolean;
  lighting: number;
  textures: number;
}

export interface InstallInfo {
  installed: boolean;
  version?: string;
  needsUpdate?: boolean;
  executable?: string;
  channel?: string;
  installedAt?: number;
  path?: string;
  sizeBytes?: number;
}

export interface DownloadState {
  phase: "download" | "extract" | "finalize";
  received: number;
  total: number;
  speed: number;
}

export interface SystemInfo {
  source: "desktop" | "browser";
  os?: string;
  cpu?: string;
  cores?: number;
  totalMem?: number; // bytes
  freeMem?: number; // bytes
  gpu?: string;
  screen: string;
  dpr: number;
}

export interface Profile {
  id: string;
  name: string;
  game: GameId;
  note: string;
  createdAt: number;
}

export interface World {
  id: string;
  game: GameId;
  name: string;
  seed: string;
  note: string;
  createdAt: number;
  lastPlayed: number | null;
  playtimeSec: number;
  source: "launcher" | "detected";
}

export interface Server {
  id: string;
  game: GameId;
  name: string;
  host: string;
  port: number;
  note: string;
  ping?: number | null;
  pingAt?: number;
}

export type BackgroundId = "obsidian" | "glacier" | "abyss" | "void" | "game";
export type IntroMode = "full" | "short" | "off";

export interface Settings {
  blur: number; // 0..40 px
  glass: number; // 0..100
  accent: string; // hex
  brightness: number; // 60..130
  background: BackgroundId;
  motion: number; // 0..150
  parallax: number; // 0..100
  uiScale: number; // 85..125
  intro: IntroMode;
  lite: boolean;
  collapsed: boolean;
  whilePlaying: "stay" | "minimize" | "hide";
}

export type FanalMode = "light"|"balanced"|"native";

export interface Persisted {
  v: 1 | 2;
  fanalMode: FanalMode;
  selected: GameId | null;
  settings: Settings;
  perf: Record<GameId, { preset: PresetId | "custom"; values: PerfValues }>;
  playtime: Record<GameId, number>;
  launches: Record<GameId, number>;
  lastPlayed: Record<GameId, number | null>;
  channel: Record<GameId, string>;
  args: Record<GameId, string>;
  profiles: Profile[];
  activeProfile: string;
  worlds: World[];
  servers: Server[];
}

export interface ContentEntry {
  name: string;
  enabled: boolean;
  size: number;
}

export type ContentKind = "mods" | "resources";
