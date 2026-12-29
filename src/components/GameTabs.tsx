import { GAMES, GAME_IDS } from "../data/games";
import { useApp } from "../lib/store";
import { Segmented } from "./ui";

export function GameTabs({ className = "w-64" }: { className?: string }) {
  const { gameFilter, selectGame } = useApp();
  return (
    <Segmented
      className={className}
      value={gameFilter}
      onChange={selectGame}
      options={GAME_IDS.map((g) => ({ value: g, label: GAMES[g].name }))}
    />
  );
}
