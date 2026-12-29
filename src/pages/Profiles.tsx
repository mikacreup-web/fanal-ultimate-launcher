import { bridge,isDesktop } from "../lib/bridge";
import { useState, type CSSProperties } from "react";
import { GAMES, GAME_IDS } from "../data/games";
import { fmtDate } from "../lib/hooks";
import { uid, useApp } from "../lib/store";
import type { GameId, Profile } from "../types";
import { Icon } from "../components/Icon";
import { Badge, Btn, Glass, Modal, PageHeader, Select } from "../components/ui";

export default function Profiles() {
  const { s, patch, toast, activeProfile } = useApp();
  const [edit, setEdit] = useState<Profile | null>(null);
  const [busy,setBusy]=useState(false);
  async function transfer(action:"export"|"import"){
    setBusy(true);
    try{
      if(action==="export"){if(await bridge.exportProfiles(s.profiles))toast({kind:"success",title:"Profils exportés"});}
      else{const loaded=await bridge.importProfiles();if(loaded){patch(p=>{const profiles=[...p.profiles];for(const q of loaded){if(!profiles.some(x=>x.name===q.name&&x.game===q.game))profiles.push({...q,id:uid(),createdAt:Date.now()});}return {...p,profiles};});toast({kind:"success",title:"Import terminé",body:"Les profils existants sont conservés."});}}
    }catch(e){toast({kind:"error",title:"Transfert impossible",body:String(e)});}
    finally{setBusy(false);}
  }

  const save = () => {
    if (!edit || !edit.name.trim()) return;
    const p0 = { ...edit, name: edit.name.trim() };
    patch((p) => ({
      ...p,
      profiles: p0.id ? p.profiles.map((x) => (x.id === p0.id ? p0 : x)) : [...p.profiles, { ...p0, id: uid(), createdAt: Date.now() }],
    }));
    toast({ kind: "success", title: p0.id ? "Profil mis à jour" : "Profil créé", body: p0.name });
    setEdit(null);
  };

  return (
    <div>
      <PageHeader eyebrow="Joueurs" title="Profils">
        {isDesktop&&<><Btn disabled={busy} onClick={()=>transfer("import")}>Importer</Btn><Btn disabled={busy} onClick={()=>transfer("export")}>Exporter</Btn></>}
        <Btn variant="primary" onClick={() => setEdit({ id: "", name: "", game: "veloren", note: "", createdAt: 0 })}>
          <Icon name="plus" size={17} /> Nouveau profil
        </Btn>
      </PageHeader>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 2xl:grid-cols-3">
        {s.profiles.map((p, i) => {
          const active = p.id === activeProfile.id;
          return (
            <Glass key={p.id} lift radius="1.5rem" className="rise p-6" style={{ "--i": i + 1 } as CSSProperties}>
              <div className="mb-5 flex items-center gap-4">
                <div className="grid h-14 w-14 flex-none place-items-center rounded-full border border-white/15 bg-gradient-to-b from-white/15 to-white/[0.03] text-[1.3rem] font-light">
                  {p.name.slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[1.1rem] font-light">{p.name}</div>
                  <div className="faint text-[0.74rem]">Créé le {fmtDate(p.createdAt)}</div>
                </div>
                {active && <Badge tone="accent">Actif</Badge>}
              </div>
              <div className="muted mb-1 text-[0.8rem]">
                <span className="faint">Jeu par défaut · </span>
                {GAMES[p.game].name}
              </div>
              <div className="faint mb-5 min-h-[1.2rem] text-[0.76rem]">{p.note || "Aucune note"}</div>
              <div className="flex items-center gap-2">
                <Btn
                  size="sm"
                  variant={active ? "glass" : "accent"}
                  className="flex-1"
                  disabled={active}
                  onClick={() => {
                    patch((x) => ({ ...x, activeProfile: p.id, selected: p.game }));
                    toast({ kind: "success", title: `Profil « ${p.name} » activé` });
                  }}
                >
                  {active ? "Profil actif" : "Activer"}
                </Btn>
                <Btn size="sm" icon tip="Modifier" aria-label="Modifier" onClick={() => setEdit(p)}>
                  <Icon name="edit" size={16} />
                </Btn>
                <Btn
                  size="sm"
                  icon
                  variant="danger"
                  tip={s.profiles.length > 1 ? "Supprimer" : "Au moins un profil est requis"}
                  aria-label="Supprimer"
                  disabled={s.profiles.length < 2}
                  onClick={() => {
                    patch((x) => {
                      const profiles = x.profiles.filter((q) => q.id !== p.id);
                      return { ...x, profiles, activeProfile: x.activeProfile === p.id ? profiles[0].id : x.activeProfile };
                    });
                    toast({ kind: "info", title: "Profil supprimé", body: p.name });
                  }}
                >
                  <Icon name="trash" size={16} />
                </Btn>
              </div>
            </Glass>
          );
        })}
      </div>
      <p className="faint mt-5 text-[0.76rem]">
        Le nom du profil actif est transmis au jeu au lancement (variable d'environnement STUDIO_PLAYER). Vos installations, mondes et sauvegardes ne dépendent pas des profils.
      </p>

      <Modal
        open={!!edit}
        onClose={() => setEdit(null)}
        eyebrow="Profil joueur"
        title={edit?.id ? "Modifier le profil" : "Nouveau profil"}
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
              <span className="faint mb-1.5 block text-[0.72rem]">Pseudo</span>
              <input type="text" autoFocus value={edit.name} maxLength={24} onChange={(e) => setEdit({ ...edit, name: e.target.value })} onKeyDown={(e) => e.key === "Enter" && save()} />
            </label>
            <label className="block">
              <span className="faint mb-1.5 block text-[0.72rem]">Jeu par défaut</span>
              <Select label="Jeu par défaut" value={edit.game} onChange={(v) => setEdit({ ...edit, game: v as GameId })} options={GAME_IDS.map((g) => ({ value: g, label: GAMES[g].name }))} />
            </label>
            <label className="block">
              <span className="faint mb-1.5 block text-[0.72rem]">Note</span>
              <input type="text" value={edit.note} maxLength={200} onChange={(e) => setEdit({ ...edit, note: e.target.value })} />
            </label>
          </div>
        )}
      </Modal>
    </div>
  );
}
