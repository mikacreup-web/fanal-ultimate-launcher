import { useState, useEffect, type CSSProperties } from "react";
import { GAMES, GAME_IDS } from "../data/games";
import { bridge, isDesktop, type LobbyStatus } from "../lib/bridge";
import { uid, useApp } from "../lib/store";
import type { GameId, Server } from "../types";
import { GameTabs } from "../components/GameTabs";
import { Icon } from "../components/Icon";
import { AnimatedValue, Btn, Dot, Empty, Glass, Modal, PageHeader, Select } from "../components/ui";

const blank = (game: GameId): Server => ({ id: "", game, name: "", host: "", port: game === "veloren" ? 14004 : 8000, note: "" });

export default function Servers() {
  const { s, patch, gameFilter, play, toast } = useApp();
  const [edit, setEdit] = useState<Server | null>(null);
  const [pinging, setPinging] = useState(false);
  const list = s.servers.filter((x) => x.game === gameFilter);

  const save = () => {
    if (!edit || !edit.name.trim() || !edit.host.trim()) return;
    const sv = { ...edit, name: edit.name.trim(), host: edit.host.trim(), port: Math.max(1, Math.min(65535, edit.port || 1)) };
    patch((p) => ({ ...p, servers: sv.id ? p.servers.map((x) => (x.id === sv.id ? sv : x)) : [...p.servers, { ...sv, id: uid() }] }));
    toast({ kind: "success", title: sv.id ? "Serveur mis à jour" : "Serveur ajouté", body: `${sv.host}:${sv.port}` });
    setEdit(null);
  };

  const pingAll = async () => {
    setPinging(true);
    await Promise.all(
      list.map(async (sv) => {
        const ms = await bridge.ping(sv.host, sv.port, sv.game).catch(()=>null);
        patch((p) => ({ ...p, servers: p.servers.map((x) => (x.id === sv.id ? { ...x, ping: ms, pingAt: Date.now() } : x)) }));
      }),
    );
    setPinging(false);
  };

  if(gameFilter==="fanal")return <FanalParty/>;
  return (
    <div>
      <PageHeader eyebrow="Multijoueur" title="Serveurs">
        <GameTabs />
        <Btn tip={isDesktop ? "Mesurer la latence TCP" : "Disponible dans l'application Windows"} disabled={!isDesktop || pinging || !list.length} onClick={pingAll}>
          <Icon name="wifi" size={16} /> Tester
        </Btn>
        <Btn variant="primary" onClick={() => setEdit(blank(gameFilter))}>
          <Icon name="plus" size={17} /> Ajouter
        </Btn>
      </PageHeader>

      {list.length === 0 ? (
        <Empty icon="server" title="Aucun serveur" action={<Btn variant="accent" onClick={() => setEdit(blank(gameFilter))}><Icon name="plus" size={16} /> Ajouter un serveur</Btn>}>
          Ajoutez l'adresse d'un serveur de {GAMES[gameFilter].name} pour copier son adresse et ouvrir le jeu.
        </Empty>
      ) : (
        <div className="flex flex-col gap-3">
          {list.map((sv, i) => (
            <Glass key={sv.id} lift radius="1.3rem" className="rise flex flex-wrap items-center gap-5 px-6 py-4" style={{ "--i": i + 1 } as CSSProperties}>
              <div className="grid h-11 w-11 flex-none place-items-center rounded-2xl border border-white/10 bg-white/5">
                <Icon name="server" size={19} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[0.95rem]">{sv.name}</div>
                <div className="faint font-mono text-[0.74rem]">
                  {sv.host}:{sv.port}
                  {sv.note ? ` · ${sv.note}` : ""}
                </div>
              </div>
              <div className="w-28 text-right text-[0.82rem] tabular-nums">
                {sv.ping === undefined ? (
                  <span className="faint">Non testé</span>
                ) : sv.ping === -1 ? (
                  <span className="faint">Non mesurable (UDP)</span>
                ) : sv.ping === null ? (
                  <span className="inline-flex items-center gap-2 text-amber-200/80">
                    <Dot tone="warn" /> Injoignable
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-2">
                    <Dot tone="ok" />
                    <AnimatedValue value={sv.ping} format={(n) => `${Math.round(n)} ms`} />
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Btn variant="primary" size="sm" onClick={() => play(sv.game, { serverId: sv.id })}>
                  <Icon name="play" size={13} /> Ouvrir le jeu
                </Btn>
                <Btn size="sm" onClick={async()=>{try{await bridge.copy(`${GAMES[sv.game].name} — ${sv.host}:${sv.port}`);toast({kind:"success",title:"Invitation copiée"});}catch(e){toast({kind:"error",title:"Copie impossible",body:String(e)});}}}>Inviter</Btn>
                <Btn size="sm" icon tip="Modifier" aria-label="Modifier" onClick={() => setEdit(sv)}>
                  <Icon name="edit" size={16} />
                </Btn>
                <Btn
                  size="sm"
                  icon
                  variant="danger"
                  tip="Supprimer"
                  aria-label="Supprimer"
                  onClick={() => {
                    patch((p) => ({ ...p, servers: p.servers.filter((x) => x.id !== sv.id) }));
                    toast({ kind: "info", title: "Serveur supprimé", body: sv.name, action: { label: "Annuler", run: () => patch((p) => ({ ...p, servers: [...p.servers, sv] })) } });
                  }}
                >
                  <Icon name="trash" size={16} />
                </Btn>
              </div>
            </Glass>
          ))}
        </div>
      )}
      <p className="faint mt-5 text-[0.76rem]">Pour jouer à plusieurs, utilisez un serveur existant ou configuré dans le jeu. Le launcher ne fournit pas d’hébergement. La latence est une mesure réelle de connexion TCP, effectuée uniquement à la demande.</p>

      <Modal
        open={!!edit}
        onClose={() => setEdit(null)}
        eyebrow="Serveur"
        title={edit?.id ? "Modifier le serveur" : "Nouveau serveur"}
        footer={
          <>
            <Btn variant="ghost" onClick={() => setEdit(null)}>Annuler</Btn>
            <Btn variant="primary" onClick={save} disabled={!edit?.name.trim() || !edit?.host.trim()}>Enregistrer</Btn>
          </>
        }
      >
        {edit && (
          <div className="flex flex-col gap-4">
            <label className="block">
              <span className="faint mb-1.5 block text-[0.72rem]">Nom</span>
              <input type="text" autoFocus value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder="Mon serveur" />
            </label>
            <div className="grid grid-cols-[1fr_7rem] gap-4">
              <label className="block">
                <span className="faint mb-1.5 block text-[0.72rem]">Adresse</span>
                <input type="text" value={edit.host} onChange={(e) => setEdit({ ...edit, host: e.target.value })} placeholder="exemple.com" />
              </label>
              <label className="block">
                <span className="faint mb-1.5 block text-[0.72rem]">Port</span>
                <input type="number" value={edit.port} onChange={(e) => setEdit({ ...edit, port: Number(e.target.value) })} />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <label className="block">
                <span className="faint mb-1.5 block text-[0.72rem]">Jeu</span>
                <Select label="Jeu" value={edit.game} onChange={(v) => setEdit({ ...edit, game: v as GameId })} options={GAME_IDS.filter(g=>g==="veloren").map((g) => ({ value: g, label: GAMES[g].name }))} />
              </label>
              <label className="block">
                <span className="faint mb-1.5 block text-[0.72rem]">Note</span>
                <input type="text" value={edit.note} onChange={(e) => setEdit({ ...edit, note: e.target.value })} />
              </label>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}


function FanalParty(){
 const {toast,installGame}=useApp();
 const [addresses,setAddresses]=useState<string[]>([]),[host,setHost]=useState("127.0.0.1");
 const [visible,setVisible]=useState(false),[searched,setSearched]=useState(false),[nearby,setNearby]=useState<{code:string;world:string;creative:boolean;players:number}[]>([]);
 const [seed,setSeed]=useState("12345"),[creative,setCreative]=useState(true),[world,setWorld]=useState("Notre monde");
 const [name,setName]=useState(()=>localStorage.getItem("fanal-party-name")||"");
 const [party,setParty]=useState<LobbyStatus|null>(null),[code,setCode]=useState(""),[busy,setBusy]=useState(false),[err,setErr]=useState("");
 useEffect(()=>{bridge.multiAddresses().then(a=>{setAddresses(a);setHost(a.find(x=>x!=="127.0.0.1")||"127.0.0.1");}).catch(e=>setErr(String(e)));},[]);
 useEffect(()=>{let alive=true;const refresh=()=>bridge.multiStatus().then(p=>{if(alive)setParty(p);}).catch(()=>{});void refresh();const t=setInterval(refresh,500);return()=>{alive=false;clearInterval(t);};},[]);
 const run=async(fn:()=>Promise<void>)=>{setBusy(true);setErr("");try{await fn();setParty(await bridge.multiStatus());}catch(e){setErr(String(e));}finally{setBusy(false);}};
 const st=party?.state,me=st?.players.find(p=>p.id===st.me);
 return <div><PageHeader eyebrow="Fanal Ultimate" title="Jouer avec des amis"><GameTabs/></PageHeader>
 <Glass className="p-6 mb-4"><div className="flex flex-wrap gap-4 items-end"><label className="flex-1">Ton pseudo<input maxLength={24} className="w-full mt-2 p-2 rounded bg-white/5" value={name} disabled={!!party&&!party.closed} onChange={e=>{setName(e.target.value);localStorage.setItem("fanal-party-name",e.target.value);}} placeholder="Choisis ton pseudo"/></label><Btn disabled={busy} onClick={()=>void run(()=>installGame("fanal"))}>Installer / mettre à jour Fanal</Btn></div></Glass>
 {party&&!party.closed?<Glass className="p-6"><div className="flex justify-between gap-3 items-center"><div><p className="faint text-xs">SALON PRIVÉ · {st?.players.length||0}/2</p><h2 className="text-2xl mt-2">{st?.world||(party.reconnecting?"Reconnexion au salon…":"Connexion…")}</h2><p className="faint">{st?(st.creative?"Créatif":"Survie")+" · Graine "+st.seed+(party.ping==null?"":" · "+party.ping+" ms"):"En attente du serveur"}</p></div><Btn onClick={()=>void run(async()=>{await bridge.copy(party.code);toast({kind:"success",title:"Invitation copiée"});})}>Copier l’invitation</Btn></div>
 <div className="grid gap-3 sm:grid-cols-2 my-6">{[0,1].map(i=>{const p=st?.players[i];return <div key={i} className="rounded-xl border border-white/10 bg-white/5 p-4"><div className="text-lg">{p?.name||"Place libre"} {p?.id===st?.me&&p?" (toi)":""}</div><p className="faint mt-2">{p?.loaded?"Monde chargé":p?.ready?"Prêt":p?"Pas encore prêt":"En attente d’un ami"}</p></div>})}</div>
 <p className="mb-4">{st?.started?"Vous jouez ensemble !":st?.launched?"Chargement des deux jeux…":me?.ready?"En attente de ton ami.":"Les deux joueurs doivent être prêts pour lancer le monde."}</p>
 <div className="flex flex-wrap gap-2"><Btn variant="primary" disabled={busy||!me||!!st?.launched} onClick={()=>void run(()=>bridge.multiReady(!me?.ready))}>{me?.ready?"Annuler prêt":"Je suis prêt"}</Btn><Btn variant="danger" onClick={()=>void run(()=>bridge.multiLeave())}>Quitter le salon</Btn></div></Glass>:
 <div className="grid gap-4 lg:grid-cols-2"><Glass className="p-6"><h2 className="text-xl mb-2">Créer un monde</h2><div className="space-y-4">
 <label className="block">Nom du monde<input maxLength={40} className="w-full p-2 mt-2 rounded bg-white/5" value={world} onChange={e=>setWorld(e.target.value)}/></label>
 <label className="block">Réseau privé<select className="w-full mt-2 bg-neutral-900 rounded p-2" value={host} onChange={e=>setHost(e.target.value)}>{addresses.map(a=><option key={a} value={a}>{a==="127.0.0.1"?"Test sur ce PC":a}</option>)}</select></label>
 <label className="block">Graine<input className="w-full p-2 mt-2 rounded bg-white/5" value={seed} onChange={e=>setSeed(e.target.value)} inputMode="numeric"/></label>
 <label className="block">Mode<select className="w-full mt-2 bg-neutral-900 rounded p-2" value={creative?"creative":"survival"} onChange={e=>setCreative(e.target.value==="creative")}><option value="creative">Créatif</option><option value="survival">Survie expérimentale</option></select></label>
 <label className="flex items-start gap-2"><input type="checkbox" checked={visible} onChange={e=>setVisible(e.target.checked)}/><span>Visible sur mon Wi-Fi privé <small className="faint block">Les appareils du réseau pourront rejoindre sans code. À utiliser uniquement sur un réseau de confiance.</small></span></label>
 <Btn variant="primary" disabled={busy||!isDesktop||!name.trim()} onClick={()=>void run(async()=>{await bridge.multiHost({host,seed:Number(seed),creative,world,name,visible});})}>Créer le salon</Btn></div></Glass>
 <Glass className="p-6"><h2 className="text-xl mb-2">Rejoindre un ami</h2><p className="faint mb-4">Colle son invitation privée.</p><textarea className="w-full p-3 rounded bg-white/5 border border-white/10 font-mono text-sm" rows={4} value={code} onChange={e=>setCode(e.target.value)} placeholder="FNL3-…"/><Btn variant="primary" disabled={busy||!isDesktop||!name.trim()||!code.trim()} onClick={()=>void run(()=>bridge.multiJoin(code.trim(),name))}>Rejoindre le salon</Btn><div className="mt-5 border-t border-white/10 pt-4"><Btn disabled={busy||!isDesktop} onClick={()=>void run(async()=>{setNearby(await bridge.multiDiscover());setSearched(true);})}>Rechercher sur le Wi-Fi</Btn>{searched&&nearby.length===0&&<p className="faint text-sm mt-3">Aucun salon visible. Vérifie que ton ami a activé la découverte sur le même Wi-Fi, ou colle son invitation.</p>}{nearby.map(p=><div key={p.code} className="flex justify-between items-center py-3"><div>{p.world}<p className="faint text-xs">{p.creative?"Créatif":"Survie"} · {p.players}/2</p></div><Btn disabled={busy||!name.trim()||p.players>=2} onClick={()=>void run(()=>bridge.multiJoin(p.code,name))}>Rejoindre</Btn></div>)}</div></Glass></div>}
 {party?.closed&&<Btn onClick={()=>void run(()=>bridge.multiLeave())}>Fermer le salon précédent</Btn>}
 {(err||party?.error||party?.closed)&&<p className="text-red-300 mt-4">{err||party?.error||"Connexion fermée."}</p>}
 <p className="faint mt-5">Terrain, heure du monde, déplacements et wagons occupés partagés ; inventaires, créatures, aéronefs et mécanismes pas encore entièrement synchronisés. Connexion sur un réseau privé commun requise. Aucun hébergement Internet inclus.</p></div>;
}
