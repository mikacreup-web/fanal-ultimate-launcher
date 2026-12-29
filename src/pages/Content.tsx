import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { GAMES } from "../data/games";
import { bridge, isDesktop } from "../lib/bridge";
import { fmtBytes } from "../lib/hooks";
import { useApp } from "../lib/store";
import type { ContentEntry, ContentKind } from "../types";
import { GameTabs } from "../components/GameTabs";
import { Icon } from "../components/Icon";
import { Btn, Empty, Glass, PageHeader, Switch } from "../components/ui";

const T = {
  mods: { eyebrow: "Extensions", title: "Mods", noun: "mod", folder: "mods", icon: "puzzle" as const },
  resources: { eyebrow: "Contenu", title: "Ressources", noun: "pack de ressources", folder: "resourcepacks", icon: "layers" as const },
};

export default function Content({ kind }: { kind: ContentKind }) {
  const { gameFilter: id, install, toast, setDesktopNeeded } = useApp();
  const t = T[kind];
  const [list, setList] = useState<ContentEntry[] | null>(null);
  const installed = install[id].installed;

  const load = useCallback(async () => {
    setList(null);
    try{setList(await bridge.list(id, kind));}catch(e){setList([]);toast({kind:"error",title:"Lecture impossible",body:String(e)});}
  }, [id, kind, toast]);

  useEffect(() => {
    load();
  }, [load, installed]);

  const add = async () => {
    if (!isDesktop) return setDesktopNeeded(id);
    if (!installed) return toast({ kind: "info", title: `Installez d'abord ${GAMES[id].name}` });
    const n = await bridge.addContent(id, kind).catch(e=>{toast({kind:"error",title:"Import impossible",body:String(e)});return 0;});
    if (n > 0) {
      toast({ kind: "success", title: `${n} fichier${n > 1 ? "s" : ""} ajouté${n > 1 ? "s" : ""}` });
      load();
    }
  };

  return (
    <div>
      <PageHeader eyebrow={t.eyebrow} title={t.title}>
        <GameTabs />
        <Btn
          tip="Ouvrir le dossier"
          icon
          aria-label="Ouvrir le dossier"
          disabled={!isDesktop || !installed}
          onClick={() => bridge.openFolder(id, kind)}
        >
          <Icon name="folder" size={17} />
        </Btn>
        <Btn variant="primary" onClick={add}>
          <Icon name="plus" size={17} /> Ajouter
        </Btn>
      </PageHeader>

      <p className="muted text-sm mb-4">Bibliothèque de fichiers : activation locale uniquement. Vérifiez la compatibilité dans le jeu avant toute installation native. Les doublons sont refusés.</p>
      {!isDesktop ? (
        <Empty icon={t.icon} title="Gestion des fichiers disponible dans l'application Windows">
          Le navigateur ne peut pas accéder aux dossiers du jeu. L'application Windows liste, active, désactive et supprime les {kind === "mods" ? "mods" : "packs"} de {GAMES[id].name} dans la bibliothèque locale « {t.folder} ».
        </Empty>
      ) : !installed ? (
        <Empty icon={t.icon} title={`${GAMES[id].name} n'est pas installé`}>
          Installez le jeu pour gérer ses {kind === "mods" ? "mods" : "ressources"}.
        </Empty>
      ) : list && list.length === 0 ? (
        <Empty icon={t.icon} title={`Aucun ${t.noun} installé`} action={<Btn variant="accent" onClick={add}><Icon name="plus" size={16} /> Ajouter des fichiers</Btn>}>
          Les fichiers ajoutés sont copiés dans la bibliothèque « {t.folder} » du launcher. Désactiver un élément le renomme en .disabled, sans le supprimer.
        </Empty>
      ) : (
        <div className="flex flex-col gap-3">
          {(list ?? []).map((e, i) => (
            <Glass key={e.name} radius="1.2rem" lift className="rise flex items-center gap-4 px-5 py-3.5" style={{ "--i": i } as CSSProperties}>
              <div className="grid h-10 w-10 flex-none place-items-center rounded-xl border border-white/10 bg-white/5">
                <Icon name={t.icon} size={18} className={e.enabled ? "accent-text" : "faint"} />
              </div>
              <div className="min-w-0 flex-1">
                <div className={e.enabled ? "truncate text-[0.88rem]" : "faint truncate text-[0.88rem]"}>{e.name}</div>
                <div className="faint text-[0.72rem]">{fmtBytes(e.size)}</div>
              </div>
              <Switch
                label={`Activer ${e.name}`}
                checked={e.enabled}
                onChange={async () => {
                  try{await bridge.toggleContent(id, kind, e.name);}catch(err){toast({kind:"error",title:"Conflit de fichiers",body:String(err)});}
                  load();
                }}
              />
              <Btn
                size="sm"
                icon
                variant="danger"
                tip="Supprimer"
                aria-label="Supprimer"
                onClick={async () => {
                  try{await bridge.removeContent(id, kind, e.name);}catch(err){toast({kind:"error",title:"Suppression impossible",body:String(err)});return;}
                  toast({ kind: "info", title: "Fichier supprimé", body: e.name });
                  load();
                }}
              >
                <Icon name="trash" size={16} />
              </Btn>
            </Glass>
          ))}
        </div>
      )}
    </div>
  );
}
