import fanalArt from "../assets/fanal.jpg";
import velorenArt from "../assets/veloren.jpg";
import type { GameId, PerfValues, PresetId } from "../types";

export type PerfKey = "viewDistance" | "renderScale" | "shadows" | "effects" | "fps" | "lighting" | "textures" | "vsync";

export interface GameDef {
  id: GameId;
  name: string;
  kind: string;
  tagline: string;
  blurb: string;
  art: string;
  website: string;
  downloadPage: string;
  channels: { id: string; label: string; hint: string }[];
  vd: { min: number; max: number; unit: string };
  supports: Record<PerfKey, boolean>;
}

export const GAMES: Record<GameId, GameDef> = {
  fanal: {
    id:"fanal",name:"Fanal Ultimate",kind:"Survie & créatif",
    tagline:"L’Âge des explorateurs.",
    blurb:"Exploration en Rust : sanctuaires flottants, machines de luminite, plans de construction et salons privés.",
    art:fanalArt,website:"https://github.com/nait-mp4/fanal",downloadPage:"https://github.com/nait-mp4/fanal",
    channels:[{id:"stable",label:"Exploration locale",hint:"Compilation Rust Windows 64 bits"}],
    vd:{min:4,max:32,unit:"chunks"},
    supports:{viewDistance:false,renderScale:false,shadows:false,effects:false,fps:false,lighting:false,textures:false,vsync:false},
  },
  veloren: {
    id: "veloren",
    name: "Veloren",
    kind: "Monde ouvert",
    tagline: "Un monde vaste, vivant, à explorer.",
    blurb:
      "RPG d'action multijoueur en monde ouvert voxel, avec des aventures, des quêtes et de vastes paysages. Gratuit et open source.",
    art: velorenArt,
    website: "https://veloren.net",
    downloadPage: "https://download.veloren.net/latest/windows/x86_64/weekly",
    channels: [
      { id: "weekly", label: "Hebdomadaire", hint: "Version stable publiée chaque semaine" },
      { id: "nightly", label: "Nightly", hint: "Dernier développement, peut être instable" },
    ],
    vd: { min: 4, max: 64, unit: "chunks" },
    supports: {
      viewDistance: true,
      renderScale: true,
      shadows: true,
      effects: true,
      fps: true,
      lighting: true,
      textures: false,
      vsync: true,
    },
  },
};

export const GAME_IDS: GameId[] = ["fanal", "veloren"];

export const PRESETS: { id: PresetId; name: string; desc: string }[] = [
  { id: "ultralight", name: "Ultra léger", desc: "Anciens PC, fluidité maximale" },
  { id: "balanced", name: "Équilibré", desc: "Bon compromis image / vitesse" },
  { id: "ultra", name: "Ultra", desc: "Qualité maximale proposée" },
  { id: "stable30", name: "Stable 30", desc: "Cible de 30 images/s" },
  { id: "normal", name: "Normal", desc: "Restaurer les réglages natifs" },
];

export const FPS_OPTIONS = [0, 30, 45, 60, 90, 120];
export const fpsLabel = (n: number) => n === 0 ? "Sans cible" : `${n} FPS`;
export function presetValues(_game: GameId, preset: PresetId): PerfValues {
  const rust = false;
  switch (preset) {
    case "ultralight":
      return { viewDistance: 4, renderScale: 50, shadows: 0, effects: 0, vsync: !rust, fps: 0, adaptive: false, lighting: 0, textures: 0 };
    case "balanced":
      return { viewDistance: rust ? 8 : 7, renderScale: 80, shadows: rust ? 0 : 1, effects: 1, vsync: !rust, fps: 60, adaptive: rust, lighting: 1, textures: 1 };
    case "ultra":
      return { viewDistance: rust ? 24 : 32, renderScale: 100, shadows: rust ? 1 : 3, effects: rust ? 1 : 3, vsync: true, fps: 60, adaptive: rust, lighting: 3, textures: 2 };
    case "stable30":
      return { viewDistance: 6, renderScale: 75, shadows: rust ? 0 : 1, effects: 1, vsync: true, fps: 30, adaptive: rust, lighting: 1, textures: 1 };
    default:
      return { viewDistance: 10, renderScale: 100, shadows: 2, effects: 2, vsync: true, fps: 60, adaptive: false, lighting: 2, textures: 2 };
  }
}
export const LEVELS = {
  shadows: ["Désactivées", "Basses", "Moyennes", "Hautes"],
  effects: ["Minimaux", "Réduits", "Standard", "Complets"],
  lighting: ["Plat", "Simple", "Standard", "Avancé"],
  textures: ["Basses", "Moyennes", "Hautes", "Maximales"],
};

/** Indice relatif de charge (0-100), calculé à partir des réglages. Ce n'est pas une mesure de FPS. */
export function loadIndex(game: GameId, v: PerfValues): number {
  const g = GAMES[game];
  const parts: [boolean, number, number][] = [
    [g.supports.viewDistance, (v.viewDistance - g.vd.min) / (g.vd.max - g.vd.min), 0.32],
    [g.supports.renderScale, ((v.renderScale - 50) / 50) ** 1.5, 0.2],
    [g.supports.shadows, v.shadows / 3, 0.16],
    [g.supports.effects, v.effects / 3, 0.09],
    [g.supports.lighting, v.lighting / 3, 0.11],
    [g.supports.textures, v.textures / 3, 0.05],
    [g.supports.fps, v.fps === 0 ? 1 : (v.fps - 30) / 90, 0.07],
  ];
  let sum = 0;
  let w = 0;
  for (const [ok, val, weight] of parts) {
    if (!ok) continue;
    sum += Math.max(0, Math.min(1, val)) * weight;
    w += weight;
  }
  return w ? Math.round((sum / w) * 100) : 0;
}
