"use strict";
const fs = require("node:fs");
const path = require("node:path");
const {isFanalExe} = require("./fanal.cjs");
const VERSION = "9.0.0";
const home = root => path.join(root, "Fanal-Optimise");
const record = root=>path.join(root,"fanal-local.json");
function cargoHome(exe) {
 // Cargo release artefacts are launched with the normal game's world directory.
 let dir=path.dirname(exe);
 if(path.basename(dir).toLowerCase()!=="release")return null;
 let parent=path.dirname(dir);
 if(path.basename(parent).toLowerCase()!=="target")parent=path.dirname(parent);
 if(path.basename(parent).toLowerCase()!=="target")return null;
 const source=path.dirname(parent);
 if(path.basename(source).toLowerCase()!=="fanal-source")return null;
 return home(path.dirname(source));
}
function selected(root) {
 try{const r=JSON.parse(fs.readFileSync(record(root),"utf8"));return isFanalExe(r.exe)?r.exe:null;}catch{return null;}
}
function remember(root,exe) {
 if(!isFanalExe(exe))throw Error("Sélectionnez le Fanal.exe compilé pour Windows 64 bits, pas un installateur.");
 fs.writeFileSync(record(root),JSON.stringify({exe},null,2)+"\n","utf8");
 return discover(root);
}
function clearSelection(root) {
 try{fs.unlinkSync(record(root));}catch(e){if(e.code!=="ENOENT")throw e;}
}
function discover(root) {
 const chosen=selected(root);
 if(chosen)return {home:cargoHome(chosen)||path.dirname(chosen),exe:chosen,source:"manual"};
 const dir=home(root), exe=path.join(dir,"Fanal.exe");
 if(isFanalExe(exe))return {home:dir,exe,source:"local"};
 for(const file of [
  path.join(root,"fanal-source","target","x86_64-pc-windows-msvc","release","fanal.exe"),
  path.join(root,"fanal-source","target","release","fanal.exe")
 ])if(isFanalExe(file))return {home:dir,exe:file,source:"cargo"};
 return null;
}
function info(root) {
 const found = discover(root);
 if (!found) return {installed:false};
 let version = "";
 try { version = fs.readFileSync(path.join(found.home,"studio-build.txt"),"utf8").trim(); } catch {}
 return {installed:true,path:found.home,executable:found.exe,channel:found.source==="cargo"?"Compilation Cargo":found.source==="manual"?"Exécutable choisi":"Exploration locale",version:version || "Version locale",needsUpdate:version!==VERSION};
}
function command(root, operation, env=process.env) {
 if(operation==="play") {
  const found=discover(root);
  if(!found)throw Error("Fanal.exe compilé introuvable.");
  return playSpec(found,env);
 }
 if(operation!=="compile")throw Error("Opération Fanal inconnue");
 return {executable:env.ComSpec || "cmd.exe",args:["/d","/c","compiler-fanal.bat"],cwd:root,env:{...env,FANAL_LAUNCHER:"1"}};
}
function playSpec(found,env=process.env) {
 const worlds=path.resolve(found.home,env.FANAL_MONDES||"mondes");
 return {executable:found.exe,args:[],cwd:found.home,env:{...env,FANAL_MONDES:worlds}};
}
function crashError(spec,started=0) {
 try{
  const file=path.join(spec.env.FANAL_MONDES,"plantage.log");
  const st=fs.statSync(file);
  if(st.mtimeMs<started-2000||st.size>8*1024*1024)return "";
  return fs.readFileSync(file,"utf8").trim().split(/\r?\n/).filter(Boolean).slice(0,5).join(" ").slice(0,500);
 }catch{return "";}
}
function compileError(root,started=0) {
 const file=path.join(root,"compilation-fanal.log");
 try {
  const stat=fs.statSync(file);
  if(stat.mtimeMs<started-2000 || stat.size>8*1024*1024)return "";
  const lines=fs.readFileSync(file,"utf8").split(/\r?\n/);
  const i=lines.findIndex(line=>/^error(?:\[E\d+\])?:/.test(line.trim()));
  if(i>=0) {
   const location=lines.slice(i+1,i+5).find(line=>line.trim().startsWith("-->"));
   return [lines[i].trim(),location?.trim()].filter(Boolean).join(" — ").slice(0,350);
  }
 }catch{}
 return "";
}
module.exports={VERSION,home,discover,info,command,playSpec,compileError,crashError,remember,clearSelection};
