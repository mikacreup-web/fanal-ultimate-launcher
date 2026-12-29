import { useState, type CSSProperties } from "react";
import { GAMES, GAME_IDS } from "../data/games";
import { bridge, isDesktop } from "../lib/bridge";
import { fmtDate, fmtDuration } from "../lib/hooks";
import { uid, useApp } from "../lib/store";
import type { GameId, World } from "../types";
import { GameTabs } from "../components/GameTabs";
import { Icon } from "../components/Icon";
import { Badge, Btn, Empty, Glass, Modal, PageHeader, Select } from "../components/ui";

const blank = (game: GameId): World => ({ id: "", game, name: "", seed: "", note: "", createdAt: 0, lastPlayed: null, playtimeSec: 0, source: "launcher" });

export default function Worlds() {
  const { s, patch, gameFilter, play, toast } = useApp();
  const [edit, setEdit] = useState<World | null>(null);
  const [del, setDel] = useState<World | null>(null);
  const [busy, setBusy] = useState(false);
  const list = s.worlds.filter((w) => w.game === gameFilter).sort((a, b) => (b.lastPlayed ?? b.createdAt) - (a.lastPlayed ?? a.createdAt));

  const save = () => {
    if (!edit || !edit.name.trim()) return;
    const w = { ...edit, name: edit.name.trim() };
    patch((p) => ({
      ...p,
      worlds: w.id ? p.worlds.map((x) => (x.id === w.id ? w : x)) : [...p.worlds, { ...w, id: uid(), createdAt: Date.now() }],
    }));
    toast({ kind: "success", title: w.id ? "Monde mis à jour" : "Monde ajouté", body: w.name });
    setEdit(null);
  };

  const detect = async () => {
    setBusy(true);
    const found = await bridge.scanWorlds(gameFilter).catch(e=>{toast({kind:"error",title:"Analyse impossible",body:String(e)});return [];});
    const known = new Set(s.worlds.filter((w) => w.game === gameFilter).map((w) => w.name.toLowerCase()));
    const fresh = found.filter((f) => !known.has(f.name.toLowerCase()));
    if (fresh.length)
      patch((p) => ({
        ...p,
        worlds: [...p.worlds, ...fresh.map((f): World => ({ id: uid(), game: gameFilter, name: f.name, seed: "", note: "Détecté sur le disque", createdAt: f.modified, lastPlayed: null, playtimeSec: 0, source: "detected" }))],
      }));
    toast({ kind: fresh.length ? "success" : "info", title: fresh.length ? `${fresh.length} monde${fresh.length > 1 ? "s" : ""} détecté${fresh.length > 1 ? "s" : ""}` : "Aucun nouveau monde détecté", body: `Dossiers de sauvegarde de ${GAMES[gameFilter].name} analysés.` });
    setBusy(false);
  };

  return (
    <div>
      <PageHeader eyebrow="Sauvegardes" title="Mondes">
        <GameTabs />
        <Btn tip={isDesktop ? "Analyser les dossiers de sauvegarde" : "Disponible dans l'application Windows"} disabled={!isDesktop || busy} onClick={detect}>
          <Icon name="refresh" size={16} /> Détecter
        </Btn>
        <Btn onClick={()=>{const w=blank(gameFilter);w.seed=String(crypto.getRandomValues(new Uint32Array(1))[0]);w.note="Idée de monde : explorer montagnes, forêts et vallées selon la génération native. Graine à saisir dans le jeu si compatible.";setEdit(w);}}>Idée de monde</Btn>
        <Btn variant="primary" onClick={() => setEdit(blank(gameFilter))}>
          <Icon name="plus" size={17} /> Ajouter une fiche monde
        </Btn>
      </PageHeader>

      {list.length === 0 ? (
        <div className="rise" style={{ "--i": 1 } as CSSProperties}>
          <Empty
            icon="globe"
            title={`Aucun monde enregistré pour ${GAMES[gameFilter].name}`}
            action={
              <Btn variant="accent" onClick={() => setEdit(blank(gameFilter))}>
                <Icon name="plus" size={16} /> Ajouter un monde
              </Btn>
            }
          >
            Enregistrez vos mondes pour suivre leur dernier lancement et leur temps de jeu. Vos sauvegardes existantes ne sont jamais modifiées ni supprimées par le launcher.
          </Empty>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 2xl:grid-cols-3">
          {list.map((w, i) => (
            <Glass key={w.id} lift radius="1.4rem" className="rise p-6" style={{ "--i": i + 1 } as CSSProperties}>
              <div className="mb-4 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="truncate text-[1.1rem] font-light">{w.name}</div>
                  <div className="faint mt-1 text-[0.74rem]">{w.seed ? `Graine · ${w.seed}` : "Sans graine définie"}</div>
                </div>
                <Badge>{w.source === "detected" ? "Détecté" : "Launcher"}</Badge>
              </div>
              {w.note && <p className="muted mb-4 text-[0.78rem] leading-snug">{w.note}</p>}
              <div className="mb-5 grid grid-cols-2 gap-3 text-[0.76rem]">
                <div className="inset px-3 py-2">
                  <div className="faint">Dernier lancement</div>
                  <div className="mt-0.5">{fmtDate(w.lastPlayed)}</div>
                </div>
                <div className="inset px-3 py-2">
                  <div className="faint">Temps de jeu</div>
                  <div className="mt-0.5">{fmtDuration(w.playtimeSec)}</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Btn variant="primary" size="sm" className="flex-1" onClick={() => play(w.game, { worldId: w.id })}>
                  <Icon name="play" size={13} /> Jouer
                </Btn>
                <Btn size="sm" icon tip="Modifier" aria-label="Modifier" onClick={() => setEdit(w)}>
                  <Icon name="edit" size={16} />
                </Btn>
                <Btn size="sm" icon variant="danger" tip="Retirer de la liste" aria-label="Retirer" onClick={() => setDel(w)}>
                  <Icon name="trash" size={16} />
                </Btn>
              </div>
            </Glass>
          ))}
        </div>
      )}

      <Modal
        open={!!edit}
        onClose={() => setEdit(null)}
        eyebrow="Monde"
        title={edit?.id ? "Modifier le monde" : "Nouveau monde"}
        footer={
          <>
            <Btn variant="ghost" onClick={() => setEdit(null)}>Annuler</Btn>
            <Btn variant="primary" onClick={save} disabled={!edit?.name.trim()}>Enregistrer</Btn>
          </>
        }
      >
        {edit && (
          <div className="flex flex-col gap-4">
            <label className="block">
              <span className="faint mb-1.5 block text-[0.72rem]">Nom</span>
              <input type="text" autoFocus value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder="Mon monde" onKeyDown={(e) => e.key === "Enter" && save()} />
            </label>
            <div className="grid grid-cols-2 gap-4">
              <label className="block">
                <span className="faint mb-1.5 block text-[0.72rem]">Jeu</span>
                <Select label="Jeu" value={edit.game} onChange={(v) => setEdit({ ...edit, game: v as GameId })} options={GAME_IDS.map((g) => ({ value: g, label: GAMES[g].name }))} />
              </label>
              <label className="block">
                <span className="faint mb-1.5 block text-[0.72rem]">Graine (optionnel)</span>
                <input type="text" value={edit.seed} onChange={(e) => setEdit({ ...edit, seed: e.target.value })} placeholder="12345" />
              </label>
            </div>
            <label className="block">
              <span className="faint mb-1.5 block text-[0.72rem]">Note</span>
              <input type="text" value={edit.note} onChange={(e) => setEdit({ ...edit, note: e.target.value })} placeholder="Ex. base près du lac" />
            </label>
          </div>
        )}
      </Modal>

      <Modal
        open={!!del}
        onClose={() => setDel(null)}
        eyebrow="Confirmation"
        title="Retirer ce monde ?"
        footer={
          <>
            <Btn variant="ghost" onClick={() => setDel(null)}>Annuler</Btn>
            <Btn
              variant="danger"
              onClick={() => {
                if (!del) return;
                patch((p) => ({ ...p, worlds: p.worlds.filter((x) => x.id !== del.id) }));
                toast({ kind: "info", title: "Monde retiré de la liste", body: "Les fichiers de sauvegarde ne sont pas supprimés." });
                setDel(null);
              }}
            >
              Retirer
            </Btn>
          </>
        }
      >
        <p className="muted">« {del?.name} » sera retiré du launcher. Les fichiers de sauvegarde du jeu restent intacts sur votre disque.</p>
      </Modal>
    </div>
  );
}
