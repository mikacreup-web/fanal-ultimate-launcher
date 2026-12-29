"use strict";
// Découverte volontaire sur le LAN. Pas de scans, pas de redirection de ports.
const dgram=require("node:dgram"),os=require("node:os"),crypto=require("node:crypto");
const PORT=16454, MAGIC="FANAL-LAN-7";
const ipnum=ip=>ip.split(".").reduce((n,v)=>(n*256+Number(v))>>>0,0);
const dot=n=>[24,16,8,0].map(s=>(n>>>s)&255).join(".");
function interfaces(){try{return Object.values(os.networkInterfaces()).flat().filter(i=>i&&i.family==="IPv4"&&!i.internal&&i.netmask&&/^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(i.address));}catch{return [];}}
function same(a,b,mask){return (ipnum(a)&ipnum(mask))===(ipnum(b)&ipnum(mask));}
function advertise(host,info){
 const iface=interfaces().find(i=>i.address===host);if(!iface)return ()=>{};
 const s=dgram.createSocket({type:"udp4",reuseAddr:true});let closed=false;
 const close=()=>{if(!closed){closed=true;try{s.close();}catch{}}};
 s.on("error",close);s.on("message",(b,r)=>{
  if(b.length>400||!same(r.address,host,iface.netmask))return;
  try{const m=JSON.parse(b.toString());if(m.magic!==MAGIC||m.t!=="find"||!/^[a-f0-9]{16}$/.test(m.nonce))return;const payload=JSON.stringify({magic:MAGIC,t:"party",nonce:m.nonce,...info()});if(payload.length<=1024)s.send(payload,r.port,r.address,()=>{});}catch{}
 });
 s.bind(PORT,"0.0.0.0");return close;
}
async function discover(decode,timeout=900){
 const ifaces=interfaces();if(!ifaces.length)return [];
 const s=dgram.createSocket("udp4"),nonce=crypto.randomBytes(8).toString("hex"),found=new Map();
 return new Promise(resolve=>{
  let done=false;const finish=()=>{if(done)return;done=true;clearTimeout(timer);try{s.close();}catch{}resolve([...found.values()]);};
  const timer=setTimeout(finish,timeout);s.on("error",finish);
  s.on("message",(b,r)=>{if(b.length>1024||!ifaces.some(i=>same(i.address,r.address,i.netmask)))return;try{
   const m=JSON.parse(b.toString());if(m.magic!==MAGIC||m.t!=="party"||m.nonce!==nonce||typeof m.world!=="string"||!Number.isInteger(m.players)||m.players<0||m.players>2)return;
   const a=decode(m.code);if(a.host!==r.address)return;found.set(m.code,{code:m.code,world:m.world.slice(0,40),creative:m.creative===true,players:m.players});
  }catch{}});
  s.bind(0,()=>{try{s.setBroadcast(true);const msg=Buffer.from(JSON.stringify({magic:MAGIC,t:"find",nonce}));for(const i of ifaces){const target=dot((ipnum(i.address)|~ipnum(i.netmask))>>>0);s.send(msg,PORT,target,()=>{});}}catch{finish();}});
 });
}
module.exports={advertise,discover,same,dot,ipnum};
