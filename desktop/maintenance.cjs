"use strict";
const fs=require("node:fs"),path=require("node:path"),os=require("node:os"),crypto=require("node:crypto");
const fsp=fs.promises;
const paths={fanal:["mondes"],veloren:["singleplayer/saves","voxygen/settings.ron"]};
async function exists(p){try{await fsp.access(p);return true;}catch{return false;}}
async function backup(data,root,id){
  if(!Object.hasOwn(paths,id))throw Error("Jeu inconnu");
  const name=new Date().toISOString().replace(/[:.]/g,"-")+"-"+crypto.randomBytes(3).toString("hex");
  const dest=path.join(root,id,name), stage=dest+".tmp";
  await fsp.mkdir(stage,{recursive:true});
  const entries=[];
  try{
    for(const rel of paths[id]){const src=path.join(data,rel);if(!await exists(src))continue;
      const to=path.join(stage,rel);await fsp.mkdir(path.dirname(to),{recursive:true});
      await fsp.cp(src,to,{recursive:true,force:false,errorOnExist:true,filter:async p=>!(await fsp.lstat(p)).isSymbolicLink()});entries.push(rel);
    }
    if(!entries.length)throw Error("Aucun monde ou réglage à sauvegarder.");
    await fsp.writeFile(path.join(stage,"studio-backup.json"),JSON.stringify({game:id,createdAt:Date.now(),entries}));
    await fsp.rename(stage,dest);return dest;
  }catch(e){await fsp.rm(stage,{recursive:true,force:true});throw e;}
}
async function listBackups(root,id){
  if(!Object.hasOwn(paths,id))throw Error("Jeu inconnu");
  const dir=path.join(root,id);
  if(!await exists(dir))return [];
  const out=[];
  for(const name of await fsp.readdir(dir)){try{const m=JSON.parse(await fsp.readFile(path.join(dir,name,"studio-backup.json"),"utf8"));if(m.game===id)out.push({name,createdAt:m.createdAt,entries:m.entries});}catch{}}
  return out.sort((a,b)=>b.createdAt-a.createdAt);
}
async function diagnostics({root,data,install,id,log,core}){
  let disk=null;try{const d=await fsp.statfs(root);disk=d.bavail*d.bsize;}catch{}
  let lastLog="";try{const st=await fsp.stat(log),fd=await fsp.open(log,"r");try{const b=Buffer.alloc(Math.min(st.size,8192));await fd.read(b,0,b.length,st.size-b.length);lastLog=b.toString("utf8");}finally{await fd.close();}}catch{}
  return {installed:!!core.findGame(install,id),disk,totalMem:os.totalmem(),freeMem:os.freemem(),dataPresent:await exists(data),lastLog,backups:await listBackups(path.join(root,"sauvegardes"),id)};
}
module.exports={backup,listBackups,diagnostics};
