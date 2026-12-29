import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { GAMES } from "./data/games";
import { hexToRgb, prefersReducedMotion } from "./lib/hooks";
import { AppProvider, useApp } from "./lib/store";
import { isDesktop } from "./lib/bridge";
import { DesktopModal, Sidebar, TopBar, Toasts, LaunchDock } from "./components/Shell";
import { Intro } from "./components/Intro";
import Home from "./pages/Home";
import Activity from "./pages/Activity";
import { CommandPalette } from "./components/CommandPalette";
import Games from "./pages/Games";
import Profiles from "./pages/Profiles";
import Worlds from "./pages/Worlds";
import Servers from "./pages/Servers";
import Content from "./pages/Content";
import Performance from "./pages/Performance";
import Diagnostics from "./pages/Diagnostics";
import Settings from "./pages/Settings";
import type { PageId } from "./types";

const PAGES: Record<PageId, () => ReactNode> = {
  home: () => <Home />,
  activity: () => <Activity />,
  games: () => <Games />,
  profiles: () => <Profiles />,
  worlds: () => <Worlds />,
  servers: () => <Servers />,
  mods: () => <Content kind="mods" />,
  resources: () => <Content kind="resources" />,
  perf: () => <Performance />,
  diagnostics: () => <Diagnostics />,
  settings: () => <Settings />,
};

function Root() {
  const { page, settings: st, running, selected } = useApp();
  const scroller = useRef<HTMLDivElement>(null);
  const [intro, setIntro] = useState(() => !st.lite && !prefersReducedMotion() && st.intro !== "off");
  const speed = st.intro === "short" ? 0.5 : 1;
  const done = useCallback(() => setIntro(false), []);

  // Variables de thème appliquées à la racine (mises à jour instantanées, sans re-rendu des pages)
  useLayoutEffect(() => {
    const r = document.documentElement;
    const motion = st.lite || prefersReducedMotion() ? 0 : st.motion / 100;
    r.style.setProperty("--accent", hexToRgb(st.accent));
    r.style.setProperty("--blur", `${st.lite ? 0 : st.blur}px`);
    r.style.setProperty("--glass", String(st.glass / 100));
    r.style.setProperty("--bright", String(st.brightness / 100));
    r.style.setProperty("--m", String(motion));
    r.style.setProperty("--par", String(st.lite || running ? 0 : st.parallax / 100));
    r.style.setProperty("--is", String(speed));
    r.style.setProperty("--ui", String(st.uiScale / 100));
    r.dataset.bg = st.background;
    r.toggleAttribute("data-lite", st.lite);
    r.toggleAttribute("data-paused", !!running);
    if (isDesktop) r.dataset.desktop = "";
  }, [st, running, speed]);

  useLayoutEffect(() => {
    const r = document.documentElement;
    if (intro) r.dataset.intro = "run";
    else delete r.dataset.intro;
  }, [intro]);

  useEffect(() => {
    const replay = () => setIntro(true);
    window.addEventListener("studio:replay-intro", replay);
    return () => window.removeEventListener("studio:replay-intro", replay);
  }, []);

  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
  }, [page]);

  // Reflets et parallaxe : pilotés par évènements, jamais par une boucle permanente
  useEffect(() => {
    if (st.lite || running) return;
    let raf = 0;
    let last: PointerEvent | null = null;
    const r = document.documentElement;
    const frame = () => {
      raf = 0;
      const e = last;
      if (!e) return;
      const t = (e.target as Element | null)?.closest?.("[data-glow]") as HTMLElement | null;
      if (t) {
        const b = t.getBoundingClientRect();
        t.style.setProperty("--mx", `${e.clientX - b.left}px`);
        t.style.setProperty("--my", `${e.clientY - b.top}px`);
      }
      if (st.parallax > 0) {
        r.style.setProperty("--px", ((e.clientX / window.innerWidth - 0.5) * 2).toFixed(3));
        r.style.setProperty("--py", ((e.clientY / window.innerHeight - 0.5) * 2).toFixed(3));
      }
    };
    const move = (e: PointerEvent) => {
      last = e;
      if (!raf) raf = requestAnimationFrame(frame);
    };
    document.addEventListener("pointermove", move, { passive: true });
    return () => {
      document.removeEventListener("pointermove", move);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [st.lite, st.parallax, running]);

  return (
    <>
      <div className="bg" aria-hidden="true">
        <img className="bg-art plx" style={{ "--d": -14 } as React.CSSProperties} src={GAMES[selected].art} alt="" decoding="async" />
        <div className="bg-shade" />
      </div>
      <div className="shell relative z-10 flex h-full">
        <Sidebar />
        <main className="flex min-w-0 flex-1 flex-col">
          <TopBar />
          <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto px-7 pb-5 pt-1">
            <div key={page} className="page mx-auto max-w-[80rem]">
              {PAGES[page]()}
            </div>
          </div>
          <LaunchDock />
        </main>
      </div>
      <CommandPalette />
      <Toasts />
      <DesktopModal />
      {intro && <Intro speed={speed} onDone={done} />}
    </>
  );
}

export default function App() {
  return (
    <AppProvider>
      <Root />
    </AppProvider>
  );
}
