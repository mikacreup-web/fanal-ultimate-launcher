"use strict";
const fs=require("node:fs"),path=require("node:path");
const SCRIPTS=["compiler-fanal.bat","preparer-msvc.bat","installer-outils-rust.bat","jouer-fanal-exploration.bat","jouer-fanal.bat","tester-fanal.bat"];
function prepareKit(kit,root,version,legacyHome){
 const stamp=path.join(root,"studio-kit-version.txt");
 if(!fs.existsSync(path.join(kit,"fanal-source","Cargo.toml")))throw Error("Sources Fanal absentes du logiciel. Réinstallez Studio Ultimate.");
 fs.mkdirSync(root,{recursive:true});
 // Import sans écraser et sans supprimer une ancienne sauvegarde.
 if(legacyHome){
  const old=path.join(legacyHome,"mondes"), dest=path.join(root,"Fanal-Optimise","mondes");
  if(path.resolve(old)!==path.resolve(dest)&&fs.existsSync(old)&&!fs.existsSync(dest)){
   fs.mkdirSync(path.dirname(dest),{recursive:true});
   const pending=dest+".import-"+Date.now();
   fs.cpSync(old,pending,{recursive:true,errorOnExist:true,force:false});
   fs.renameSync(pending,dest);
  }
 }
 if(fs.existsSync(stamp)&&fs.readFileSync(stamp,"utf8").trim()===version&&fs.existsSync(path.join(root,"fanal-source","Cargo.toml"))&&fs.existsSync(path.join(root,"compiler-fanal.bat")))return;
 fs.cpSync(path.join(kit,"fanal-source"),path.join(root,"fanal-source"),{recursive:true,filter:f=>path.basename(f)!=="target"&&path.basename(f)!==".git"});
 for(const name of SCRIPTS){const from=path.join(kit,name);if(fs.existsSync(from))fs.copyFileSync(from,path.join(root,name));}
 fs.writeFileSync(stamp,version+"\n");
}
function normalBounds(saved,displays){
 if(!saved||![saved.x,saved.y,saved.width,saved.height].every(Number.isFinite))return {};
 const w=Math.min(2500,Math.max(920,saved.width)),h=Math.min(1600,Math.max(620,saved.height));
 if(!displays.some(d=>{const a=d.workArea;return saved.x+w>a.x+80&&saved.y+h>a.y+80&&saved.x<a.x+a.width-80&&saved.y<a.y+a.height-80}))return {};
 return {x:Math.round(saved.x),y:Math.round(saved.y),width:Math.round(w),height:Math.round(h)};
}
module.exports={prepareKit,normalBounds,SCRIPTS};
