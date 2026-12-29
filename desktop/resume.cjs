"use strict";
const fs=require("node:fs"), https=require("node:https"), {pipeline}=require("node:stream/promises");
// Partial archives are bound to an immutable hash or a strong ETag and their original URL.
function resumeState(file, url, hash) {
  try {
    const m=JSON.parse(fs.readFileSync(file+".json","utf8")), bytes=fs.statSync(file).size;
    return m.url===url && m.hash===hash && bytes>0 && (hash || (m.etag && !m.etag.startsWith("W/"))) ? {...m,bytes} : null;
  } catch {return null;}
}
function fetchResponse(url, headers, ctl, depth=0) {
  return new Promise((resolve,reject)=>{
    if(!url.startsWith("https:")||depth>8||ctl.cancelled) return reject(Error("Téléchargement annulé ou redirection invalide."));
    const req=https.get(url,{headers},res=>{
      if([301,302,303,307,308].includes(res.statusCode)&&res.headers.location){res.resume();return resolve(fetchResponse(new URL(res.headers.location,url).href,headers,ctl,depth+1));}
      resolve({res,url});
    });
    req.setTimeout(30000,()=>req.destroy(Error("Délai réseau dépassé")));
    req.on("error",reject);
    ctl.abort=()=>req.destroy(Error("Installation annulée"));
  });
}
async function download(url,file,hash,ctl,onProgress,fetch=fetchResponse){
  let old=resumeState(file,url,hash);
  if(old?.total && old.bytes===old.total && hash) return {headers:{},url,received:old.bytes};
  const headers={"User-Agent":"StudioLauncher/3.0","Accept-Encoding":"identity"};
  if(old){headers.Range="bytes="+old.bytes+"-"; if(old.etag)headers["If-Range"]=old.etag;}
  let r=await fetch(url,headers,ctl), res=r.res;
  let match=/^bytes (\d+)-(\d+)\/(\d+)$/.exec(res.headers["content-range"]||"");
  let append=!!(old&&res.statusCode===206&&match&&Number(match[1])===old.bytes&&Number(match[2])===Number(match[3])-1&&(!old.etag||res.headers.etag===old.etag));
  if(!append && res.statusCode!==200){
    res.destroy();
    if(old){old=null;r=await fetch(url,{"User-Agent":"StudioLauncher/3.0","Accept-Encoding":"identity"},ctl);res=r.res;}
    if(res.statusCode!==200){res.destroy();throw Error("HTTP "+res.statusCode);}
  }
  if(ctl.cancelled){res.destroy();throw Error("Installation annulée");}
  const offset=append?old.bytes:0, total=append?Number(match[3]):Number(res.headers["content-length"])||0;
  if(!append)fs.writeFileSync(file,"");
  fs.writeFileSync(file+".json",JSON.stringify({url,hash,etag:res.headers.etag||null,total}));
  let received=offset; onProgress(received,total);
  res.on("data",chunk=>{received+=chunk.length;onProgress(received,total);});
  ctl.abort=()=>res.destroy(Error("Installation annulée"));
  await pipeline(res,fs.createWriteStream(file,{flags:append?"a":"w"}));
  if(ctl.cancelled)throw Error("Installation annulée");
  if(total&&received!==total)throw Error("Archive incomplète. Relancer pour reprendre.");
  return {headers:res.headers,url:r.url,received};
}
module.exports={download,resumeState};
