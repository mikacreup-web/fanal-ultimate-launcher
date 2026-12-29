"use strict";
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { pipeline } = require("node:stream/promises");
const yauzl = require("yauzl");
const games = require("./games.json");
function source(id, channel) {
  if (!Object.hasOwn(games,id)) throw Error("Jeu inconnu");
  if (id!=="veloren" || !["weekly","nightly"].includes(channel)) throw Error("Canal invalide");
  const s = games[id].source;
  return {...s, url:s.url.replace("{channel}",channel)};
}
function findGame(root,id) {
  if(id!=="veloren")return null;
  const layouts = [["veloren-voxygen.exe","assets"],["voxygen.exe","assets"]];
  function scan(dir, depth) {
    for (const [exe, assets] of layouts) {
      try {
        if (fs.statSync(path.join(dir,exe)).isFile() && fs.statSync(path.join(dir,assets)).isDirectory()) return {exe:path.join(dir,exe), home:dir};
      } catch {}
    }
    if (depth < 3) {
      try {
        for(const entry of fs.readdirSync(dir,{withFileTypes:true})) {
          if(entry.isDirectory() && !["assets","data","userdata","mods","resourcepacks"].includes(entry.name)) {
            const found = scan(path.join(dir,entry.name),depth+1);
            if(found) return found;
          }
        }
      } catch {}
    }
    return null;
  }
  return scan(root,0);
}
function extractZip(zip, dest, ctl = {}) {
  fs.mkdirSync(dest,{recursive:true});
  return new Promise((resolve,reject) => {
    yauzl.open(zip,{lazyEntries:true,validateEntrySizes:true,strictFileNames:true},(error,archive)=>{
      if(error) {reject(error); return;}
      let stopped = false;
      const fail = err => {if(stopped)return; stopped=true; archive.close(); reject(err);};
      archive.on("error",fail);
      archive.on("end",()=>{if(!stopped){stopped=true;resolve();}});
      archive.on("entry", async entry=>{
        try{
          if(ctl.cancelled) throw Error("Installation annulée");
          const name=entry.fileName;
          const directory=name.endsWith("/");
          const parts=name.split("/").filter((p,i,a)=>p!==""||i!==a.length-1);
          if(!parts.length || parts.some(p=>!p||p==="."||p===".."||/[<>:"\\|?*\x00-\x1f]/.test(p)||/[. ]$/.test(p)||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(p))) throw Error("Chemin invalide dans l'archive");
          if(((entry.externalFileAttributes>>>16)&0xf000)===0xa000) throw Error("Lien symbolique refusé dans l'archive");
          const target=path.resolve(dest,...parts);
          if(!target.startsWith(path.resolve(dest)+path.sep)) throw Error("Chemin hors installation");
          if(directory) fs.mkdirSync(target,{recursive:true});
          else{
            fs.mkdirSync(path.dirname(target),{recursive:true});
            const stream=await new Promise((yes,no)=>archive.openReadStream(entry,(err,s)=>err?no(err):yes(s)));
            await pipeline(stream,fs.createWriteStream(target,{flags:"wx"}));
          }
          if(!stopped) archive.readEntry();
        }catch(e){fail(e);}
      });
      archive.readEntry();
    });
  });
}
async function sha256(file) {
  const h=crypto.createHash("sha256");
  for await (const chunk of fs.createReadStream(file)) h.update(chunk);
  return h.digest("hex");
}
function launchSpec(id,found,data,extra=[]) {
  if(id!=="veloren")throw Error("Jeu non pris en charge par le lanceur ZIP.");
  return {args:extra,env:{...process.env,VELOREN_USERDATA:data},cwd:found.home};
}
module.exports={source,findGame,extractZip,sha256,launchSpec};
