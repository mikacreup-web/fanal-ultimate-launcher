"use strict";
const fs=require("node:fs"),path=require("node:path");
const OFFICIAL="https://github.com/nait-mp4/fanal";
function isFanalExe(file){
 try{if(typeof file!=="string"||!path.isAbsolute(file)||path.basename(file).toLowerCase()!=="fanal.exe")return false;const st=fs.statSync(file);if(!st.isFile()||st.size<64)return false;const fd=fs.openSync(file,"r");try{const b=Buffer.alloc(64);fs.readSync(fd,b,0,64,0);if(b.toString("ascii",0,2)!=="MZ")return false;const offset=b.readUInt32LE(60);if(offset+6>st.size)return false;const hdr=Buffer.alloc(6);fs.readSync(fd,hdr,0,6,offset);return hdr.toString("ascii",0,4)==="PE\0\0"&&hdr.readUInt16LE(4)===0x8664;}finally{fs.closeSync(fd);}}catch{return false;}
}
function defaultHome(localAppData){return path.join(localAppData,"Programs","Fanal");}
function discover(localAppData,record){
 let selected;try{selected=JSON.parse(fs.readFileSync(record,"utf8")).exe;}catch{}
 for(const exe of [selected,path.join(defaultHome(localAppData),"Fanal.exe")]){
  if(isFanalExe(exe))return {exe,home:path.dirname(exe)};
 }
 return null;
}
function remember(record,exe){if(!isFanalExe(exe))throw Error("Sélectionnez le Fanal.exe Windows 64 bits du jeu, pas son installateur.");fs.mkdirSync(path.dirname(record),{recursive:true});fs.writeFileSync(record,JSON.stringify({exe}),{encoding:"utf8"});}
function info(found){if(!found)return {installed:false};return {installed:true,path:found.home,channel:"Installateur officiel ou sélection locale"};}
module.exports={OFFICIAL,isFanalExe,defaultHome,discover,remember,info};
const https=require("node:https");
function releaseAsset(releases){
 for(const release of releases){
  if(release.draft)continue;
  const asset=(release.assets||[]).find(a=>a.name==="Fanal-Windows.exe");
  if(!asset||!Number.isSafeInteger(asset.size)||asset.size<64||asset.size>2*1024**3)continue;
  let u;try{u=new URL(asset.browser_download_url);}catch{continue;}
  if(u.origin!=="https://github.com"||!/^\/nait-mp4\/fanal\/releases\/download\/[^/]+\/Fanal-Windows\.exe$/.test(u.pathname)||u.search||u.hash)continue;
  const hash=typeof asset.digest==="string"&&/^sha256:[a-f0-9]{64}$/i.test(asset.digest)?asset.digest.slice(7).toLowerCase():undefined;
  return {url:u.href,size:asset.size,hash,version:String(release.tag_name||"")};
 }
 return null;
}
function jsonApi(url,ctl){
 return new Promise((resolve,reject)=>{
  const req=https.get(url,{headers:{"User-Agent":"StudioObsidian/4.0","Accept":"application/vnd.github+json"}},res=>{
   if(res.statusCode!==200){res.resume();return reject(Error("GitHub HTTP "+res.statusCode));}
   let bytes=0,body="";res.setEncoding("utf8");res.on("data",s=>{bytes+=Buffer.byteLength(s);if(bytes>2*1024*1024){res.destroy(Error("Réponse GitHub trop volumineuse"));return;}body+=s;});res.on("error",reject);res.on("end",()=>{try{resolve(JSON.parse(body));}catch(e){reject(e);}});
  });req.on("error",reject);req.setTimeout(30000,()=>req.destroy(Error("Délai GitHub dépassé")));ctl.abort=()=>req.destroy(Error("Installation annulée"));if(ctl.cancelled)ctl.abort();
 });
}
async function resolveRelease(ctl,fetch=jsonApi){
 const root="https://api.github.com/repos/nait-mp4/fanal/releases";
 let asset;try{asset=releaseAsset([await fetch(root+"/latest",ctl)]);}catch(e){if(ctl.cancelled)throw e;}
 if(!asset){const list=await fetch(root+"?per_page=20",ctl);asset=releaseAsset(Array.isArray(list)?list:[]);}
 if(!asset)throw Error("Fanal-Windows.exe introuvable dans les publications officielles. Utilisez le lien du projet.");
 return asset;
}
module.exports.releaseAsset=releaseAsset;module.exports.resolveRelease=resolveRelease;
