"use strict";
const fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto");
const profiles={
 light:{radius:5,scale:0.5,shadows:false,vsync:false,low_effects:true},
 balanced:{radius:8,scale:0.75,shadows:false,vsync:true,low_effects:false}
};
const fields=Object.keys(profiles.light);
function read(file){
 try{const parsed=JSON.parse(fs.readFileSync(file,"utf8").replace(/^\uFEFF/,""));if(!parsed||typeof parsed!=="object"||Array.isArray(parsed))throw Error("JSON incorrect");return parsed;}
 catch(e){if(e.code==="ENOENT")return null;throw e;}
}
function write(file,obj){
 fs.mkdirSync(path.dirname(file),{recursive:true});
 const tmp=file+"."+crypto.randomUUID()+".tmp";
 try{fs.writeFileSync(tmp,JSON.stringify(obj,null,2)+"\n",{flag:"wx"});fs.renameSync(tmp,file);}finally{try{fs.unlinkSync(tmp);}catch(e){if(e.code!=="ENOENT")throw e;}}
}
function settingsPath(home,env=process.env){
 return path.resolve(home,env.FANAL_MONDES??"mondes","reglages.json");
}
function applyFanal(home,mode,recordDir,env=process.env){
 if(!Object.hasOwn(profiles,mode)&&mode!=="native")throw Error("Profil Fanal inconnu");
 const file=settingsPath(home,env);
 const snapshot=path.join(recordDir,crypto.createHash("sha256").update(process.platform==="win32"?file.toLowerCase():file).digest("hex")+".json");
 const saved=read(snapshot);
 if(mode==="native"&&!saved)return false;
 const current=read(file)||{};
 if(mode==="native"){
  if(saved.version!==1||!saved.fields||typeof saved.fields!=="object")throw Error("Sauvegarde des réglages invalide");
  for(const key of fields){const entry=saved.fields[key];if(!entry||typeof entry.present!=="boolean")throw Error("Sauvegarde des réglages incomplète");if(entry.present)current[key]=entry.value;else delete current[key];}
  write(file,current);
  fs.unlinkSync(snapshot);
  return true;
 }
 if(!saved){
  const original=Object.fromEntries(fields.map(k=>[k,Object.hasOwn(current,k)?{present:true,value:current[k]}:{present:false}]));
  // Même sans fichier, conserver les valeurs par défaut de Fanal 1.0.3 pour le retour en Normal.
  write(snapshot,{version:1,fields:original});
 }
 write(file,{...current,...profiles[mode]});
 return true;
}
module.exports={applyFanal,settingsPath};
