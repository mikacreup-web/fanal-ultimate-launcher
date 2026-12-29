"use strict";
// Private cooperative sessions. Bind only loopback or a private LAN/overlay address.
const net=require("node:net"),crypto=require("node:crypto"),fs=require("node:fs"),path=require("node:path"),os=require("node:os");
const lan=require("./fanal-lan.cjs");
const LIMIT=8000,MAX_LINE=16384;
const privateIP=x=>net.isIPv4(x)&&(/^(127\.|10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.|100\.(6[4-9]|[7-9][0-9]|1[01][0-9]|12[0-7])\.)/.test(x));
const addresses=()=>{try{return ["127.0.0.1",...new Set(Object.values(os.networkInterfaces()).flat().filter(x=>x&&x.family==="IPv4"&&!x.internal&&privateIP(x.address)).map(x=>x.address))];}catch{return ["127.0.0.1"];}};
function encode(o){return "FNL3-"+Buffer.from(JSON.stringify(o)).toString("base64url")}
function decode(s){
 if(typeof s!=="string"||s.length>350||!s.startsWith("FNL3-"))throw Error("Invitation Fanal invalide.");
 let o;try{o=JSON.parse(Buffer.from(s.slice(5),"base64url").toString("utf8"))}catch{throw Error("Invitation Fanal invalide.")}
 if(!privateIP(o.host)||!Number.isInteger(o.port)||o.port<1||o.port>65535||!(/^[a-f0-9]{32}$/).test(o.token))throw Error("Invitation privée invalide.");
 return {host:o.host,port:o.port,token:o.token};
}
const posOk=p=>Array.isArray(p)&&p.length===3&&p.every((v,i)=>Number.isInteger(v)&&Math.abs(v)<=1000000&&(i!==1||v>0&&v<255));
const stateOk=s=>Number.isInteger(s)&&s>=0&&s<=65535;
function start({host="127.0.0.1",port=0,seed=123,creative=true,world="Mon monde",visible=false,file,expansion=false,token=crypto.randomBytes(16).toString("hex")}={}){
 if(!privateIP(host)||!addresses().includes(host))throw Error("Choisis une adresse privée disponible sur ce PC.");
 const previous=(()=>{try{const d=JSON.parse(fs.readFileSync(file,"utf8"));if(d.seed===seed&&d.creative===creative&&Array.isArray(d.edits))return d;}catch{}return null})();
 if(previous)expansion=previous.expansion===true;
 const saved=previous?previous.edits.slice(0,LIMIT).filter(e=>posOk(e.p)&&stateOk(e.s)):[];
 const edits=new Map(saved.map(e=>[e.p.join(","),e])),peers=new Map(),lobby=new Map(),sockets=new Set();let serial=0,dirty=!previous,launched=false,started=false,launchAt=0,startedAt=0;
 function send(s,o){if(s.destroyed)return;if(s.writableLength>1024*1024){s.destroy();return;}s.write(JSON.stringify(o)+"\n");}
 function broadcast(o){for(const s of peers.keys())send(s,o)}
 function roster(){return [...lobby.values()].map(p=>({id:p.id,name:p.name,ready:p.ready,loaded:p.loaded||false}));}
 function lobbyState(){for(const [s,p] of lobby)send(s,{t:"lobby-state",world,creative,seed,expansion,players:roster(),launched,started,me:p.id});}
 function reset(){launched=false;started=false;for(const p of lobby.values()){p.ready=false;p.loaded=false;p.ticket=null;}for(const s of peers.keys())s.destroy();lobbyState();}
 function persist(){if(!dirty||!file)return;try{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file+".tmp",JSON.stringify({seed,creative,expansion,edits:[...edits.values()]}));fs.renameSync(file+".tmp",file);dirty=false;}catch(e){console.error("Sauvegarde Fanal:",e.message)}}
 const srv=net.createServer(s=>{
  if(sockets.size>=12){s.destroy();return;}sockets.add(s);s.setEncoding("utf8");s.setNoDelay(true);s.setTimeout(15000,()=>s.destroy());let buf="",rate=0,window=Date.now();
  s.on("error",()=>{});s.on("close",()=>{sockets.delete(s);const p=peers.get(s);if(p){peers.delete(s);broadcast({t:"leave",id:p.id});reset();}if(lobby.has(s)){lobby.delete(s);reset();}});
  s.on("data",chunk=>{
   buf+=chunk.toString("utf8");if(buf.length>MAX_LINE*4){s.destroy();return;}
   let i;while((i=buf.indexOf("\n"))>=0){const line=buf.slice(0,i);buf=buf.slice(i+1);if(line.length>MAX_LINE){s.destroy();return;}
    if(Date.now()-window>1000){window=Date.now();rate=0}if(++rate>100){s.destroy();return;}
    let m;try{m=JSON.parse(line)}catch{s.destroy();return;}if(!m||typeof m!=="object"){s.destroy();return;}
    if(lobby.has(s)){
     const l=lobby.get(s);
     if(m.t==="ready"&&!launched){l.ready=m.ready===true;lobbyState();if(lobby.size===2&&[...lobby.values()].every(p=>p.ready)){launched=true;launchAt=Date.now();for(const [ls,lp] of lobby){lp.ticket=crypto.randomBytes(16).toString("hex");send(ls,{t:"launch",ticket:lp.ticket});}lobbyState();}}
     else if(m.t==="ping")send(s,{t:"pong"});
     continue;
    }
    let p=peers.get(s);
    if(!p){
     const valid=m.version===3&&m.token===token;
     if(valid&&m.t==="lobby"&&lobby.size<2&&!launched&&typeof m.name==="string"&&m.name.trim().length>0&&m.name.length<=24){
      lobby.set(s,{id:++serial,name:m.name.trim(),ready:false});lobbyState();continue;
     }
     if(valid&&m.t==="join"&&expansion&&m.expansion!==true){send(s,{t:"error",message:"Ce monde utilise la génération Expansion : installez Fanal 8."});s.end();return;}
     const seat=valid&&m.t==="join"&&launched&&[...lobby.values()].find(l=>l.ticket===m.ticket&&l.ticket&&!([...peers.values()].some(p=>p.id===l.id)));
     if(!seat){send(s,{t:"error",message:"Invitation invalide, salon complet ou joueur non prêt."});s.end();return;}
     p=seat;peers.set(s,p);send(s,{t:"welcome",id:p.id,seed,creative,expansion,world,friend:roster().find(l=>l.id!==p.id)?.name||"Ami"});
     for(const e of edits.values())send(s,{t:"edit",...e});
     send(s,{t:"ready"});continue;
    }
    if(m.t==="loaded"){p.loaded=true;if(!started&&peers.size===2&&[...peers.values()].every(p=>p.loaded)){started=true;startedAt=Date.now();broadcast({t:"start",time:342});}lobbyState();continue;}
    if(m.t==="ping"){send(s,{t:"pong"});continue;}
    if(!started)continue;
    if(m.t==="pose"&&Array.isArray(m.p)&&m.p.length===3&&m.p.every(v=>Number.isFinite(v)&&Math.abs(v)<=1000000)&&Number.isFinite(m.yaw)){
     p.pose={t:"pose",id:p.id,name:p.name,p:m.p,yaw:m.yaw,vehicle:m.vehicle==="wagon"?"wagon":"foot",heading:Number.isFinite(m.heading)?m.heading:0};broadcast(p.pose);
    }else if(m.t==="batch"&&creative&&p.pose&&Array.isArray(m.edits)&&m.edits.length>0&&m.edits.length<=128){
     const seen=new Set();let extra=0;
     const ok=m.edits.every(e=>{if(!e||!posOk(e.p)||!stateOk(e.s)||!stateOk(e.old)||!e.p.every((v,i)=>Math.abs(v-p.pose.p[i])<=16))return false;
       const k=e.p.join(","),prev=edits.get(k);if(seen.has(k)||(prev&&prev.s!==e.old))return false;seen.add(k);if(!prev)extra++;return true;});
     if(!ok||edits.size+extra>LIMIT){send(s,{t:"batch-error",message:"Construction refusée : conflit, limite ou distance."});continue;}
     for(const e of m.edits){const v={p:e.p,s:e.s};edits.set(e.p.join(","),v);broadcast({t:"edit",...v});}dirty=true;
    }else if(m.t==="edit"&&posOk(m.p)&&stateOk(m.s)&&stateOk(m.old)&&p.pose&&m.p.every((v,i)=>Math.abs(v-p.pose.p[i])<=16)){
     const k=m.p.join(","),prev=edits.get(k);
     if((prev&&prev.s!==m.old)||(!prev&&edits.size>=LIMIT)){send(s,{t:"edit",p:m.p,s:prev?prev.s:m.old});continue;}
     const e={p:m.p,s:m.s};edits.set(k,e);dirty=true;broadcast({t:"edit",...e});
    }else if(m.t==="quick"&&Number.isInteger(m.k)&&m.k>=0&&m.k<3){broadcast({t:"quick",id:p.id,name:p.name,k:m.k});}
    else if(m.t==="ping")send(s,{t:"pong"});
   }
  });
 });
 const timer=setInterval(()=>{persist();if(started)broadcast({t:"clock",time:342+(Date.now()-startedAt)/1000});if(launched&&!started&&Date.now()-launchAt>180000)reset();},3000);timer.unref();
 return new Promise((resolve,reject)=>{
  srv.once("error",e=>{clearInterval(timer);reject(e)});
  srv.listen(port,host,()=>{const code=encode({host,port:srv.address().port,token});const stopLan=visible?lan.advertise(host,()=>({code,world,creative,players:lobby.size})):()=>{};resolve({code,players:()=>lobby.size,close:()=>{stopLan();clearInterval(timer);persist();for(const s of sockets)s.destroy();srv.close();}})});
 });
}
function joinLobby(code,name){
 const a=decode(code);let s=null,state=null,ticket=null,error=null,closed=false,ping=null,pingAt=0,reconnecting=false,stopped=false,terminal=false,retry=0,retryTimer=null;
 const send=o=>{if(s&&!s.destroyed&&!s.connecting)s.write(JSON.stringify(o)+"\n");};
 const timer=setInterval(()=>{pingAt=Date.now();send({t:"ping"});},1500);timer.unref();
 function connect(){
  if(stopped)return;
  const socket=net.connect(a.port,a.host);s=socket;let buf="";
  socket.setEncoding("utf8");socket.setTimeout(15000,()=>socket.destroy());
  socket.on("connect",()=>{socket.write(JSON.stringify({t:"lobby",version:3,token:a.token,name})+"\n");});
  socket.on("error",e=>{error=e.message;});
  socket.on("close",()=>{if(s!==socket)return;ticket=null;state=null;ping=null;
    if(stopped||terminal||retry>=3){closed=true;reconnecting=false;clearInterval(timer);return;}
    retry++;reconnecting=true;error=null;retryTimer=setTimeout(connect,1000*retry);
  });
  socket.on("data",b=>{buf+=b.toString("utf8");if(buf.length>65536){socket.destroy();return;}let i;while((i=buf.indexOf("\n"))>=0){
    let m;try{m=JSON.parse(buf.slice(0,i));}catch{socket.destroy();return;}buf=buf.slice(i+1);
    if(m.t==="lobby-state"){state=m;reconnecting=false;retry=0;error=null;if(!m.launched)ticket=null;}
    else if(m.t==="launch")ticket=m.ticket;
    else if(m.t==="error"){error=m.message;terminal=true;}
    else if(m.t==="pong"&&pingAt)ping=Date.now()-pingAt;
  }});
 }
 connect();
 return {status:()=>({code,state,ticket,closed,error,ping,reconnecting}),ready:ready=>send({t:"ready",ready}),close:()=>{stopped=true;closed=true;clearTimeout(retryTimer);clearInterval(timer);s?.destroy();}};
}
module.exports={start,decode,encode,addresses,joinLobby,discover:()=>lan.discover(decode)};
if(require.main===module){
 const host=process.env.FANAL_BIND||"127.0.0.1",port=Number(process.env.FANAL_PORT||16453),seed=Number(process.env.FANAL_SEED||123);
 start({host,port,seed,world:(process.env.FANAL_WORLD||"Mon monde").slice(0,40),creative:process.env.FANAL_SURVIE!=="1",file:path.resolve("fanal-party.json")}).then(s=>console.log("Invitation privée :",s.code)).catch(e=>{console.error(e.message);process.exitCode=1;});
}
