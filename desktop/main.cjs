"use strict";
/**
 * Studio Launcher — processus principal (Electron).
 * Toutes les opérations ici sont réelles : réseau, disque, processus.
 * Les sauvegardes et mondes des jeux ne sont JAMAIS supprimés par le launcher.
 */
const { app, BrowserWindow, ipcMain, shell, dialog, screen, Menu, clipboard } = require("electron");
const path = require("path");
const fs = require("fs");
const os = require("os");
const net = require("net");
const { spawn, execFile } = require("child_process");

app.setName("StudioLauncher");

const core = require("./game-core.cjs");
const {download} = require("./resume.cjs");
const maintenance = require("./maintenance.cjs");
const fanal = require("./fanal-ultimate.cjs");
const multi = require("./fanal-multi.cjs");
let party=null,lobby=null;
const {applyFanal}=require("./fanal-performance.cjs");
const backingUp = new Set();
const {applyVeloren} = require("./performance.cjs");
const APP_ROOT = path.join(__dirname, "..");
const {prepareKit,normalBounds}=require("./ultimate-workspace.cjs");
const GAMES = JSON.parse(fs.readFileSync(path.join(__dirname, "games.json"), "utf8"));
delete GAMES._comment;
const DATA = path.join(process.env.LOCALAPPDATA || app.getPath("userData"), "StudioLauncher");
const ROOT=app.isPackaged?path.join(DATA,"fanal-workspace"):APP_ROOT;
fs.mkdirSync(ROOT,{recursive:true});
const findFanal=()=>fanal.discover(ROOT);
const fanalKitAvailable=()=>fs.existsSync(app.isPackaged?path.join(process.resourcesPath,"fanal-kit","fanal-source","Cargo.toml"):path.join(ROOT,"fanal-source","Cargo.toml"));
const GAMES_DIR = path.join(DATA, "games");
const LOG_DIR = path.join(DATA, "logs");
const TMP_DIR = path.join(DATA, "tmp");
fs.mkdirSync(GAMES_DIR, { recursive: true });
fs.mkdirSync(TMP_DIR, { recursive: true });
fs.mkdirSync(LOG_DIR, { recursive: true });

let win = null;
const running = new Map(); // id -> { child, start }
const installing = new Map(); // id -> { cancelled, abort }

const send = (ch, payload) => {
  if (win && !win.isDestroyed()) win.webContents.send(ch, payload);
};

/* ---------------- utilitaires ---------------- */
function game(id) {
  const g = Object.hasOwn(GAMES,id) && GAMES[id];
  if (!g) throw new Error("Jeu inconnu : " + id);
  return g;
}
const installDir = (id) => path.join(GAMES_DIR, id);
const expand = (p, id) =>
  p
    .replace(/%APPDATA%/gi, process.env.APPDATA || path.join(os.homedir(), "AppData", "Roaming"))
    .replace(/%LOCALAPPDATA%/gi, process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"))
    .replace(/\{install\}/g, installDir(id));

function findExe(id) {
  game(id);
  return (id==="fanal"?findFanal():core.findGame(installDir(id),id))?.exe || null;
}
function dataDir(id) {
  game(id);
  if(id==="fanal") return findFanal()?.home || fanal.home(ROOT);
  const target=path.join(DATA,"userdata",id);
  const legacy=path.join(installDir(id),"userdata");
  if(!fs.existsSync(target) && fs.existsSync(legacy)) fs.cpSync(legacy,target,{recursive:true});
  fs.mkdirSync(target,{recursive:true});
  return target;
}
function log(id, line) {
  fs.appendFileSync(path.join(LOG_DIR,id+".log"),new Date().toISOString()+" "+line+"\n");
}
function dirSize(dir) {
  let total = 0;
  try {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) total += dirSize(p);
      else if (e.isFile()) total += fs.statSync(p).size;
    }
  } catch {
    /* ignore */
  }
  return total;
}

function readInstall(id) {
  game(id);
  if(id==="fanal")return fanal.info(ROOT);
  const exe = findExe(id);
  if (!exe) return { installed: false };
  let meta = {};
  try {
    meta = JSON.parse(fs.readFileSync(path.join(installDir(id), "studio-install.json"), "utf8"));
  } catch {
    /* installation manuelle */
  }
  return {
    installed: true,
    version: meta.version || "inconnue",
    channel: meta.channel,
    installedAt: meta.installedAt,
    sizeBytes: meta.sizeBytes,
    path: installDir(id),
  };
}

const rmrf = (p) => fs.rmSync(p, { recursive: true, force: true, maxRetries: 3 });

/* ---------------- réseau ---------------- */
function guessVersion(channel, res) {
  const disp = String(res.headers["content-disposition"] || "");
  const m = /filename\*?=(?:UTF-8'')?"?([^";]+)/i.exec(disp);
  let name = m ? m[1] : path.basename(new URL(res.url).pathname);
  try { name = decodeURIComponent(name); } catch {}
  const d = /(\d{4}-\d{2}-\d{2})(?:T(\d{2})[_:](\d{2}))?/.exec(name);
  const date = d ? d[1] + (d[2] ? ` ${d[2]}:${d[3]}` : "") : null;
  return date ? `${channel} · ${date}` : channel;
}

async function installFanal(){
 const id="fanal";
 if(installing.has(id)||running.size||backingUp.has(id))throw Error("Fermez le jeu et attendez la fin des opérations.");
 if(process.platform!=="win32")throw Error("Fanal est prévu pour Windows.");
 if(!fanalKitAvailable())throw Error("Le jeu Fanal n’est pas inclus dans cette distribution. Dans Bibliothèque, choisissez votre Fanal.exe compatible.");
 installing.set(id,{cancelled:false,abort:()=>{}});
 try{
  send("game:progress",{id,phase:"finalize",received:0,total:0,speed:0});
  log(id,"Compilation locale Fanal Ultimate "+fanal.VERSION);
  if(app.isPackaged)prepareKit(path.join(process.resourcesPath,"fanal-kit"),ROOT,fanal.VERSION,findFanal()?.home);
  const spec=fanal.command(ROOT,"compile");
  const started=Date.now();
  const code=await new Promise((resolve,reject)=>{
   const fd=fs.openSync(path.join(LOG_DIR,id+".log"),"a");
   let child;
   try{child=spawn(spec.executable,spec.args,{cwd:spec.cwd,env:spec.env,windowsHide:true,stdio:["ignore",fd,fd]});}
   finally{fs.closeSync(fd);}
   child.once("error",reject);
   child.once("close",resolve);
  });
  if(code===0)fanal.clearSelection(ROOT);
  const result=readInstall(id);
  if(code!==0||!result.installed){
    const detail=fanal.compileError(ROOT,started);
    throw Error((detail?detail+". ":"Compilation impossible. Vérifiez Rust et les Build Tools C++. ")+"Consultez compilation-fanal.log dans le dossier du launcher ou les journaux Fanal.");
  }
  log(id,"Compilation terminée. Fanal Ultimate prêt.");
  return result;
 }catch(e){log(id,"Compilation Fanal : "+e.message);throw e;}finally{installing.delete(id);}
}

async function installGame(id, channel, localZip) {
  game(id);
  if(id==="fanal")return installFanal();
  if (installing.has(id)) throw new Error("Une installation est déjà en cours");
  if (running.has(id) || backingUp.has(id)) throw new Error("Fermez le jeu ou attendez la sauvegarde avant de le mettre à jour");
  const ctl = { cancelled: false, abort: () => {} };
  installing.set(id, ctl);
  const zip = path.join(TMP_DIR, `${id}.zip`);
  const stage = path.join(GAMES_DIR, `${id}.new`);
  try {
    rmrf(stage);
    if(localZip){rmrf(zip);rmrf(zip+".json");}
    const src = core.source(id, channel);
    log(id,"Installation : "+(localZip?"archive locale":src.url));
    let last = Date.now();
    let lastBytes = 0;
    let speed = 0;
    const res = localZip ? (fs.copyFileSync(localZip,zip),null) : await download(src.url, zip, src.sha256, ctl, (received, total) => {
        const now = Date.now();
        if (now - last >= 250 || (total && received === total)) {
          speed = lastBytes ? Math.max(0, ((received - lastBytes) / Math.max(1,now - last)) * 1000) : 0;
          last = now;
          lastBytes = received;
          send("game:progress", { id, phase: "download", received, total, speed });
        }
      });
    if (ctl.cancelled) throw new Error("Installation annulée");
    send("game:progress", { id, phase: "extract", received: 0, total: 0, speed: 0 });
    if (src.sha256 && (await core.sha256(zip)) !== src.sha256) {rmrf(zip);rmrf(zip+".json");throw Error("Archive incorrecte (SHA-256). Téléchargez la version officielle attendue.");}
    try { await core.extractZip(zip, stage, ctl); } catch(e) {if(!ctl.cancelled){rmrf(zip);rmrf(zip+".json");}throw e;}
    if(ctl.cancelled) throw Error("Installation annulée");
    if (!core.findGame(stage,id)) {rmrf(zip);rmrf(zip+".json");throw new Error("Cette archive ne contient pas l’exécutable Windows et les ressources attendues.");}

    send("game:progress", { id, phase: "finalize", received: 0, total: 0, speed: 0 });
    const old = installDir(id);
    const backup = path.join(DATA,"installations-conservees",id+"-"+Date.now());
    if(fs.existsSync(old)) {
      const userData=dataDir(id);
      try{await maintenance.backup(userData,path.join(DATA,"sauvegardes"),id);}catch(e){if(!/Aucun monde/.test(e.message))throw e;}
      for(const keep of ["mods","resourcepacks"]) {
        const from=path.join(old,keep), to=path.join(stage,keep);
        if(fs.existsSync(from)&&!fs.existsSync(to)) fs.cpSync(from,to,{recursive:true});
      }
    }
    const version = localZip ? "Archive locale" : src.version || guessVersion(channel,res);
    const sizeBytes = dirSize(stage);
    fs.writeFileSync(path.join(stage,"studio-install.json"),JSON.stringify({version,channel,installedAt:Date.now(),sizeBytes},null,2));
    if(fs.existsSync(old)){fs.mkdirSync(path.dirname(backup),{recursive:true});fs.renameSync(old,backup);}
    try {fs.renameSync(stage,old);} catch(e){if(fs.existsSync(backup)&&!fs.existsSync(old)) fs.renameSync(backup,old);throw e;}
    rmrf(zip);rmrf(zip+".json");
    log(id,"Installation terminée : "+version);
    return readInstall(id);
  } catch(e) {
    log(id,"Échec installation : "+e.message);
    throw new Error(e.message+" — journal : "+path.join(LOG_DIR,id+".log"));
  } finally {
    installing.delete(id);
    try { if(localZip){rmrf(zip);rmrf(zip+".json");} } catch(e) { log(id,"Nettoyage : "+e.message); }
    try { rmrf(stage); } catch(e) { log(id,"Nettoyage : "+e.message); }
  }
}

/* ---------------- lancement ---------------- */
function splitArgs(s) {
  const out = [];
  const re = /"([^"]*)"|(\S+)/g;
  let m;
  while ((m = re.exec(s || ""))) out.push(m[1] !== undefined ? m[1] : m[2]);
  return out;
}

async function launchGame(id, o) {
  game(id);
  if (running.size) return { ok:false,error:"Un jeu est déjà en cours." };
  if (installing.has(id) || backingUp.has(id)) return {ok:false,error:"Installation ou sauvegarde en cours."};
  const found=id==="fanal"?findFanal():core.findGame(installDir(id),id);
  if(!found) return {ok:false,error:"Installation incomplète. Réinstallez le jeu."};
  const data=dataDir(id);
  fs.mkdirSync(data,{recursive:true});
  let perfWarning;
  try {
    const changed=id==="fanal"?applyFanal(found.home,o.fanalMode||"native",path.join(DATA,"fanal-profiles")):applyVeloren(data,o.preset,o.perf);
    log(id,changed?"Profil natif appliqué : "+(id==="fanal"?o.fanalMode:o.preset):"Réglages natifs conservés");
  } catch(e) {
    perfWarning="Réglages graphiques inchangés : "+e.message;
    log(id,perfWarning);
  }
  const spec=id==="fanal"?fanal.playSpec(found):core.launchSpec(id,found,data,splitArgs(o.args),o.player);
  if(id==="fanal"){
    delete spec.env.FANAL_MULTI_ADDR;delete spec.env.FANAL_MULTI_TOKEN;delete spec.env.FANAL_MULTI_TICKET;
    if(o.invitation){
      if(fanal.info(ROOT).needsUpdate)return {ok:false,error:"Recompilez Fanal "+fanal.VERSION+" avant de rejoindre."};
      try{const a=multi.decode(o.invitation);spec.env.FANAL_MULTI_ADDR=a.host+":"+a.port;spec.env.FANAL_MULTI_TOKEN=a.token;const l=lobby?.status();if(!l||l.code!==o.invitation||!l.ticket||l.closed)throw Error("Le salon doit être prêt.");spec.env.FANAL_MULTI_TICKET=l.ticket;}
      catch(e){return {ok:false,error:e.message};}
    }
  }
  if(o.server&&id==="veloren") clipboard.writeText(o.server.host+":"+o.server.port);
  log(id,"Lancement natif : "+found.exe+" | dossier : "+spec.cwd);
  const fd=fs.openSync(path.join(LOG_DIR,id+".log"),"a");
  return new Promise(resolve=>{
    let settled=false;
    const start=Date.now();
    let child;
    try{child=spawn(spec.executable||found.exe,spec.args,{cwd:spec.cwd,env:spec.env,stdio:["ignore",fd,fd],windowsHide:false});}
    catch(e){fs.closeSync(fd);resolve({ok:false,error:e.message});return;}
    fs.closeSync(fd);
    running.set(id,{child,start});
    const fanalLight=id==="fanal"&&["light","balanced"].includes(o.fanalMode);
    const timer=setTimeout(()=>{
      settled=true;
      if(win&&!win.isDestroyed()){
        if(fanalLight || o.whilePlaying==="hide")win.hide();
        else if(o.whilePlaying!=="stay")win.minimize();
      }
      resolve({ok:true,warning:perfWarning});
    },600);
    let finished=false;
    function finish(code,error){
      if(finished)return;
      finished=true;
      clearTimeout(timer);
      running.delete(id);
      const crash=id==="fanal"&&(error||code!==0)?fanal.crashError(spec,start):"";
      const msg=error||crash||"Code de sortie : "+code;
      log(id,msg);
      if(!settled){settled=true;resolve({ok:false,error:msg+" — journal : "+path.join(LOG_DIR,id+".log")});return;}
      if(win&&!win.isDestroyed()){win.show();win.restore();win.focus();}
      send("game:exit",{id,seconds:Math.round((Date.now()-start)/1000),code,error:error||crash||(code?"Consultez "+path.join(LOG_DIR,id+".log"):undefined)});
    }
    child.once("error",e=>finish(null,e.message));
    child.once("exit",code=>finish(code));
  });
}

/* ---------------- contenu (mods / ressources) ---------------- */
const CONTENT_DIR = { mods: "mods", resources: "resourcepacks" };
function contentDir(id, kind) {
  if (!CONTENT_DIR[kind]) throw new Error("Type inconnu");
  game(id);
  const d = path.join(DATA,"bibliotheque",id,CONTENT_DIR[kind]);
  const previous = path.join(installDir(id), CONTENT_DIR[kind]);
  if(!fs.existsSync(d)&&fs.existsSync(previous)) fs.cpSync(previous,d,{recursive:true});
  fs.mkdirSync(d, { recursive: true });
  return d;
}
function safeChild(dir, name) {
  const full = path.join(dir, path.basename(String(name)));
  if (path.dirname(full) !== dir) throw new Error("Nom invalide");
  return full;
}

/* ---------------- matériel ---------------- */
let gpuName;
function detectGpu() {
  if (gpuName !== undefined) return Promise.resolve(gpuName);
  return new Promise((resolve) => {
    if (process.platform !== "win32") {
      gpuName = null;
      return resolve(null);
    }
    execFile(
      "powershell",
      ["-NoProfile", "-Command", "(Get-CimInstance Win32_VideoController | Select-Object -ExpandProperty Name) -join ' / '"],
      { windowsHide: true, timeout: 8000 },
      (err, out) => {
        gpuName = !err && out.trim() ? out.trim() : null;
        resolve(gpuName);
      },
    );
  });
}

/* ---------------- IPC ---------------- */
function registerIpc() {
  const h = (ch, fn) => ipcMain.handle(ch, (_e, ...a) => fn(...a));

  h("system:info", async () => {
    const cpus = os.cpus();
    const d = screen.getPrimaryDisplay();
    const gpu = await detectGpu();
    return {
      os: `${os.type() === "Windows_NT" ? "Windows" : os.type()} ${os.release()}`,
      cpu: cpus[0] ? cpus[0].model.replace(/\s+/g, " ").trim() : undefined,
      cores: cpus.length,
      totalMem: os.totalmem(),
      freeMem: os.freemem(),
      gpu: gpu || undefined,
      screen: `${Math.round(d.size.width * d.scaleFactor)} × ${Math.round(d.size.height * d.scaleFactor)}`,
      dpr: d.scaleFactor,
    };
  });

  h("maintenance:check", id=>{game(id);return maintenance.diagnostics({root:DATA,data:dataDir(id),install:id==="fanal"?dataDir(id):installDir(id),id,log:path.join(LOG_DIR,id+".log"),core:id==="fanal"?{findGame:()=>findFanal()}:core});});
  h("maintenance:backup", async id=>{
    game(id);if(running.size||installing.has(id)||backingUp.has(id))throw Error("Fermez le jeu et attendez la fin des opérations.");
    backingUp.add(id);try{return await maintenance.backup(dataDir(id),path.join(DATA,"sauvegardes"),id);}finally{backingUp.delete(id);}
  });
  h("maintenance:open",async id=>{game(id);const dir=path.join(DATA,"sauvegardes",id);await fs.promises.mkdir(dir,{recursive:true});return (await shell.openPath(dir))==="";});
  h("clipboard:copy",text=>{if(typeof text!=="string"||text.length>10000)throw Error("Texte invalide");clipboard.writeText(text);});
  h("game:install-info", (id) => readInstall(id));
  h("game:install", (id, channel) => installGame(id, String(channel || "stable")));
  h("game:import", async (id,channel)=>{
    game(id);
    if(id==="fanal"){
      if(running.size||installing.has(id)||backingUp.has(id))throw Error("Fermez le jeu et attendez la fin des opérations.");
      const r=await dialog.showOpenDialog(win,{title:"Sélectionner Fanal.exe de votre version Ultimate compilée",defaultPath:fanal.home(ROOT),properties:["openFile"],filters:[{name:"Exécutable Windows",extensions:["exe"]}]});
      if(r.canceled)return null;
      fanal.remember(ROOT,r.filePaths[0]);return readInstall(id);
    }
    const r=await dialog.showOpenDialog(win,{title:"Sélectionner l’archive Windows officielle du jeu",properties:["openFile"],filters:[{name:"Archive ZIP",extensions:["zip"]}]});
    if(r.canceled)return null;
    return installGame(id,String(channel),r.filePaths[0]);
  });
  h("game:cancel", (id) => {
    if(id==="fanal")return;
    const c = installing.get(id);
    if (c) {
      c.cancelled = true;
      c.abort();
    }
  });
  h("game:uninstall", (id) => {
    game(id);if(id==="fanal")throw Error("La version locale Fanal Ultimate est conservée avec ses mondes.");
    if (running.has(id)||backingUp.has(id)) throw new Error("Fermez le jeu et attendez la sauvegarde avant de le désinstaller");
    if(installing.has(id)) throw Error("Annulez d’abord l’installation.");
    dataDir(id);
    const dir=installDir(id);
    if(fs.existsSync(dir)){const backup=path.join(DATA,"installations-conservees",id+"-"+Date.now());fs.mkdirSync(path.dirname(backup),{recursive:true});fs.renameSync(dir,backup);}
  });
  h("multi:addresses",()=>multi.addresses());
  h("multi:discover",()=>multi.discover());
  h("multi:status",()=>lobby?.status()||null);
  h("multi:join",(o)=>{if(lobby)lobby.close();lobby=multi.joinLobby(o.code,String(o.name||"Joueur").trim().slice(0,24));return true;});
  h("multi:ready",(ready)=>{if(!lobby)throw Error("Salon absent.");const info=fanal.info(ROOT);if(!info.installed||info.needsUpdate)throw Error("Installe ou recompile Fanal "+fanal.VERSION+" avant de te déclarer prêt.");if(running.size)throw Error("Ferme le jeu avant de démarrer.");lobby.ready(ready===true);return true;});
  h("multi:leave",()=>{lobby?.close();lobby=null;if(party){party.close();party=null;}return true;});
  h("multi:host",async(o)=>{
    if(party)throw Error("Arrêtez la partie précédente.");
    const seed=Number(o.seed);
    if(!Number.isInteger(seed)||seed<0||seed>2147483647)throw Error("Graine invalide.");
    const creative=o.creative===true;
    const world=String(o.world||"Mon monde").trim().slice(0,40)||"Mon monde";
    party=await multi.start({host:o.host,seed,creative,world,expansion:true,visible:o.visible===true,file:path.join(DATA,"parties-fanal-7",seed+"-"+(creative?"creatif":"survie")+".json")});
    lobby?.close();lobby=multi.joinLobby(party.code,String(o.name||"Hôte").trim().slice(0,24));return {code:party.code};
  });
  h("multi:stop",()=>{lobby?.close();lobby=null;if(party){party.close();party=null;}return true;});
  h("game:launch", (o) => launchGame(o.game, o));

  h("content:list", (id, kind) => {
    if (!findExe(id)) return [];
    const dir = contentDir(id, kind);
    return fs
      .readdirSync(dir, { withFileTypes: true })
      .map((e) => ({ name: e.name, enabled: !e.name.endsWith(".disabled"), size: e.isFile() ? fs.statSync(path.join(dir, e.name)).size : dirSize(path.join(dir, e.name)) }))
      .sort((a, b) => a.name.localeCompare(b.name));
  });
  h("content:add", async (id, kind) => {
    const dir = contentDir(id, kind);
    const r = await dialog.showOpenDialog(win, { title: "Ajouter des fichiers", properties: ["openFile", "openDirectory", "multiSelections"] });
    if (r.canceled) return 0;
    const names=r.filePaths.map(f=>path.basename(f));
    if(new Set(names.map(n=>n.toLowerCase())).size!==names.length||names.some(n=>fs.existsSync(path.join(dir,n))||fs.existsSync(path.join(dir,n+".disabled"))))throw Error("Un fichier porte déjà ce nom.");
    for (const f of r.filePaths) fs.cpSync(f, path.join(dir, path.basename(f)), { recursive: true,force:false,errorOnExist:true });
    return r.filePaths.length;
  });
  h("content:toggle", (id, kind, name) => {
    const dir = contentDir(id, kind);
    const f = safeChild(dir, name);
    const to=f.endsWith(".disabled") ? f.slice(0,-9) : f+".disabled";
    if(fs.existsSync(to))throw Error("Conflit de nom : aucun fichier écrasé.");
    fs.renameSync(f,to);
  });
  h("content:remove", async (id, kind, name) => {const result=await shell.trashItem(safeChild(contentDir(id,kind),name));return result;});

  h("folder:open", async (id, kind) => {
    game(id);
    if(kind==="logs")return (await shell.openPath(LOG_DIR))==="";
    if(kind==="data"){const dir=dataDir(id);fs.mkdirSync(dir,{recursive:true});return (await shell.openPath(dir))==="";}
    if (!findExe(id)) return false;
    const dir = kind === "game" ? (id==="fanal"?dataDir(id):installDir(id)) : contentDir(id, kind);
    return (await shell.openPath(dir)) === "";
  });

  h("worlds:scan", (id) => {
    const out = [];
    for (const dir of (id==="fanal"?["mondes"]:["singleplayer/saves"]).map(p=>path.join(dataDir(id),p))) {
      try {
        for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
          if (e.isDirectory() || (id==="fanal"&&e.isFile()&&!e.name.startsWith("."))) out.push({ name: e.name, modified: fs.statSync(path.join(dir, e.name)).mtimeMs });
        }
      } catch {
        /* dossier absent */
      }
    }
    return out;
  });

  h("net:ping", (host, port, id) => {
    // Serveurs UDP : une connexion TCP n'a aucun sens, on renvoie -1 (« non mesurable »)
    if (id==="fanal" || (id && GAMES[id] && GAMES[id].serverProtocol === "udp")) return -1;
    return new Promise((resolve) => {
      const t0 = process.hrtime.bigint();
      const s = net.connect({ host: String(host), port: Number(port) });
      s.setTimeout(4000);
      s.once("connect", () => {
        resolve(Math.max(1, Math.round(Number(process.hrtime.bigint() - t0) / 1e6)));
        s.destroy();
      });
      s.once("timeout", () => (s.destroy(), resolve(null)));
      s.once("error", () => resolve(null));
    });
  });

  h("shell:open-url", (url) => {
    if (/^https:\/\//i.test(String(url))) return shell.openExternal(String(url));
  });
  h("app:info",()=>({version:app.getVersion(),packaged:app.isPackaged,dataPath:DATA,fanalVersion:fanal.VERSION,fanalKitAvailable:fanalKitAvailable()}));
  h("app:open-data",async()=> (await shell.openPath(DATA))==="");
  const validProfiles=(value)=>{
    if(!Array.isArray(value)||value.length>100)throw Error("Fichier de profils invalide (100 maximum).");
    return value.map(p=>{
      if(!p||typeof p.name!=="string"||!p.name.trim()||p.name.length>24||!Object.hasOwn(GAMES,p.game))throw Error("Profil invalide.");
      return {name:p.name.trim(),game:p.game,note:typeof p.note==="string"?p.note.slice(0,200):""};
    });
  };
  h("profiles:export",async profiles=>{
    const clean=validProfiles(profiles);
    const r=await dialog.showSaveDialog(win,{title:"Exporter les profils locaux",defaultPath:"Studio-profils.json",filters:[{name:"Profils JSON",extensions:["json"]}]});
    if(r.canceled||!r.filePath)return false;
    await fs.promises.writeFile(r.filePath,JSON.stringify({format:"studio-profiles",version:1,profiles:clean},null,2),"utf8");
    return true;
  });
  h("profiles:import",async()=>{
    const r=await dialog.showOpenDialog(win,{title:"Importer des profils locaux",properties:["openFile"],filters:[{name:"Profils JSON",extensions:["json"]}]});
    if(r.canceled)return null;
    const file=r.filePaths[0];
    if((await fs.promises.stat(file)).size>500000)throw Error("Fichier de profils trop volumineux.");
    const parsed=JSON.parse(await fs.promises.readFile(file,"utf8"));
    if(parsed.format!=="studio-profiles"||parsed.version!==1)throw Error("Format de profils inconnu.");
    return validProfiles(parsed.profiles);
  });
  h("app:running", () => undefined);
}

/* ---------------- fenêtre ---------------- */
function createWindow() {
  Menu.setApplicationMenu(null);
  const winStateFile=path.join(DATA,"window-state.json");
  let saved={};try{saved=JSON.parse(fs.readFileSync(winStateFile,"utf8"));}catch{}
  win = new BrowserWindow({
    width: 1400,
    height: 880,
    ...normalBounds(saved,screen.getAllDisplays()),
    icon:path.join(__dirname,"studio-icon.png"),
    minWidth: 920,
    minHeight: 620,
    backgroundColor: "#05070a",
    title: "Studio Ultimate",
    autoHideMenuBar: true,
    titleBarStyle: "hidden",
    titleBarOverlay: { color: "#05070a", symbolColor: "#cfd8de", height: 44 },
    show: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });
  const index = [path.join(APP_ROOT, "dist", "index.html"), path.join(__dirname, "app", "index.html")].find((p) => fs.existsSync(p));
  if (!index) {
    dialog.showErrorBox("Studio Launcher", "Interface introuvable (dist/index.html). Lancez « npm run build » à la racine du projet.");
    return app.quit();
  }
  win.loadFile(index);
  win.once("ready-to-show", () => {if(saved.maximized)win.maximize();win.show();});
  const saveWindow=()=>{if(win&&!win.isDestroyed()&&!win.isMinimized()){try{fs.writeFileSync(winStateFile,JSON.stringify({...win.getNormalBounds(),maximized:win.isMaximized()}));}catch{}}};
  let saveTimer;const schedule=()=>{clearTimeout(saveTimer);saveTimer=setTimeout(saveWindow,300);};
  win.on("resize",schedule);win.on("move",schedule);win.on("maximize",schedule);win.on("unmaximize",schedule);
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (e) => e.preventDefault());
  win.on("close", (e) => {
    saveWindow();
    if (installing.size || backingUp.size) { e.preventDefault(); dialog.showMessageBoxSync(win,{type:"info",message:"Attendez la fin de l’opération ou annulez le téléchargement."}); return; }
    if (!running.size) return;
    const choice = dialog.showMessageBoxSync(win, {
      type: "question",
      buttons: ["Rester", "Quitter"],
      defaultId: 0,
      cancelId: 0,
      title: "Studio Ultimate",
      message: "Un jeu est en cours d'exécution.",
      detail: "Quitter le launcher maintenant arrêtera l'enregistrement du temps de jeu.",
    });
    if (choice === 0) e.preventDefault();
  });
  win.on("closed", () => (win = null));
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (win) {
      if (!win.isVisible()) win.show();
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });
  app.setAppUserModelId("com.studio.ultimate");
  app.whenReady().then(() => {
    registerIpc();
    createWindow();
  });
  app.on("before-quit",()=>{lobby?.close();lobby=null;if(party){party.close();party=null;}});
  app.on("window-all-closed", () => app.quit());
}
