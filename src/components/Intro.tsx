import { useEffect } from "react";
import { Logo } from "./Icon";

/** Introduction optique ~1,8 s : lentille de verre, mise au point progressive. Passable à tout moment. */
export function Intro({ speed, onDone }: { speed: number; onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, 2200 * speed + 60);
    const skip = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key.length > 1 && e.key !== "Escape" && e.key !== "Enter" && e.key !== " ") return;
      onDone();
    };
    window.addEventListener("keydown", skip);
    window.addEventListener("pointerdown", skip);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", skip);
      window.removeEventListener("pointerdown", skip);
    };
  }, [speed, onDone]);

  return (
    <div className="intro" role="presentation" aria-hidden="true">
      <div className="intro-dark" />
      <div className="intro-ring" />
      <div className="intro-orbit" />
      <div className="intro-stars">{Array.from({length: 24}, (_,i)=><i key={i} style={{left: `${(i*37+11)%100}%`, top: `${(i*61+13)%100}%`, animationDelay: `${i*25}ms`}} />)}</div>
      <div className="intro-logo">
        <div className="mark-wrap">
          <Logo size={54} />
          <div className="mark-sweep" />
        </div>
        <div className="word">STUDIO</div>
        <div className="intro-edition">STUDIO ULTIMATE</div>
      </div>
      <div className="intro-skip">Passer · Échap</div>
    </div>
  );
}
