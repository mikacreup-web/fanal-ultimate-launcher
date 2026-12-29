"use strict";
const fs=require("node:fs"),path=require("node:path");
const root=path.join(__dirname,".."),stage=path.join(root,"release-stage");
const app=JSON.parse(fs.readFileSync(path.join(root,"desktop","package.json"),"utf8"));
const lock=JSON.parse(fs.readFileSync(path.join(root,"desktop","package-lock.json"),"utf8"));
const electronVersion=lock.packages["node_modules/electron"].version;
fs.mkdirSync(stage,{recursive:true});
for(const p of ["desktop","dist","kit"])fs.mkdirSync(path.join(stage,p),{recursive:true});
for(const n of fs.readdirSync(path.join(root,"desktop")))if(/\.(cjs|json|png|ico)$/.test(n)&&!n.startsWith("package"))fs.copyFileSync(path.join(root,"desktop",n),path.join(stage,"desktop",n));
fs.copyFileSync(path.join(root,"dist","index.html"),path.join(stage,"dist","index.html"));
const hasKit=fs.existsSync(path.join(root,"fanal-source","Cargo.toml"));
if(hasKit)fs.cpSync(path.join(root,"fanal-source"),path.join(stage,"kit","fanal-source"),{recursive:true,filter:p=>!["target",".git"].includes(path.basename(p))});
if(hasKit)for(const n of require("../desktop/ultimate-workspace.cjs").SCRIPTS)if(fs.existsSync(path.join(root,n)))fs.copyFileSync(path.join(root,n),path.join(stage,"kit",n));
const pkg={name:"studio-ultimate",version:app.version,productName:"Studio Ultimate",description:"Bibliothèque de jeux Fanal et Veloren",author:"Studio",private:true,main:"desktop/main.cjs",dependencies:app.dependencies,build:{
 appId:"com.studio.ultimate",electronVersion,asar:true,npmRebuild:false,
 directories:{output:"../release"},files:["desktop/*.cjs","desktop/games.json","desktop/studio-icon.png","dist/index.html","package.json"],
 extraResources:hasKit?[{from:"kit",to:"fanal-kit"}]:[],
 win:{icon:"desktop/studio-icon.ico",target:[{target:"nsis",arch:["x64"]},{target:"portable",arch:["x64"]}]},
 nsis:{oneClick:false,perMachine:false,allowToChangeInstallationDirectory:true,createDesktopShortcut:true,createStartMenuShortcut:true,deleteAppDataOnUninstall:false,artifactName:"Studio-Ultimate-Setup-${version}.${ext}"},
 portable:{artifactName:"Studio-Ultimate-Portable-${version}.${ext}"}
}};
fs.writeFileSync(path.join(stage,"package.json"),JSON.stringify(pkg,null,2));
console.log("Distribution préparée : "+stage+" (Electron "+electronVersion+")");
