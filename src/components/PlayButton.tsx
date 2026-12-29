import { useApp } from "../lib/store";
import { useGameStatus } from "../lib/status";
import type { GameId } from "../types";
import { Btn } from "./ui";
import { Icon } from "./Icon";
import { cn } from "../utils/cn";

export function PlayButton({ game, big, className, sweep }: { game: GameId; big?: boolean; className?: string; sweep?: boolean }) {
  const { play, installGame, cancelInstall } = useApp();
  const st = useGameStatus(game);
  if(st.downloading&&game==="fanal")return <Btn className={cn(big && "btn-play", className)} disabled><Icon name="download" size={17}/> Compilation en cours…</Btn>;
  if (st.downloading)
    return (
      <Btn variant="glass" className={cn(big && "btn-play", className)} onClick={() => cancelInstall(game)}>
        <Icon name="x" size={17} /> Pause / annuler
      </Btn>
    );
  if (st.running)
    return (
      <Btn variant="glass" className={cn(big && "btn-play", className)} disabled>
        <Icon name="bolt" size={17} /> {st.label}
      </Btn>
    );
  if (!st.installed)
    return (
      <Btn variant="primary" className={cn(big && "btn-play", sweep && "sweep", className)} onClick={() => game==="fanal"?play(game):installGame(game)}>
        <Icon name="download" size={18} /> {game==="fanal"?"Détecter ou compiler":"Installer"}
      </Btn>
    );
  return (
    <Btn variant="primary" className={cn(big && "btn-play", sweep && "sweep", className)} onClick={() => play(game)}>
      <Icon name="play" size={big ? 17 : 15} /> Jouer
    </Btn>
  );
}
