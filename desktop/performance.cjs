"use strict";
const fs=require("node:fs");
const path=require("node:path");
// RON fields at current nesting level; preserves unrelated settings.
function field(s,key,value,add=true) {
  function skip(i){while(i<s.length){if(/\s/.test(s[i])){i++;continue;}if(s.slice(i,i+2)==="//"){const n=s.indexOf("\n",i+2);i=n<0?s.length:n+1;continue;}if(s.slice(i,i+2)==="/*"){const n=s.indexOf("*/",i+2);if(n<0)throw Error("RON comment");i=n+2;continue;}break;}return i;}
  let i=skip(0);
  if(s[i++]!=="(")throw Error("RON format");
  let trailing=true;
  while(true){
    i=skip(i);
    if(s[i]===")"){
      if(value===undefined)return undefined;
      if(value===null)return s;
      if(!add)return s;
      return s.slice(0,i)+(trailing?"":",")+"\n    "+key+": "+value+",\n"+s.slice(i);
    }
    const fieldStart=i;
    const match=/^[A-Za-z0-9_]+/.exec(s.slice(i));if(!match)throw Error("RON field");
    i=skip(i+match[0].length);if(s[i++]!==":")throw Error("RON separator");
    i=skip(i);const start=i;let depth=0,quote=null;
    for(;i<s.length;i++){
      const c=s[i];
      if(quote){if(c==="\\")i++;else if(c===quote)quote=null;continue;}
      if(c==='"'||c==="'"){quote=c;continue;}
      if(s.slice(i,i+2)==="//"||s.slice(i,i+2)==="/*"){i=skip(i)-1;continue;}
      if("([{".includes(c))depth++;
      else if(")]}".includes(c)){if(depth===0)break;depth--;}
      else if(c===","&&depth===0)break;
    }
    if(i===s.length)throw Error("RON incomplete");
    const end=start+s.slice(start,i).trimEnd().length;
    if(match[0]===key){if(value===null)return s.slice(0,fieldStart)+s.slice(i+(s[i]===","?1:0));return value===undefined?s.slice(start,end):s.slice(0,start)+value+s.slice(end);}
    trailing=s[i]===",";if(trailing)i++;
  }
}
function atomic(file,text){fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file+".studio-tmp",text);fs.renameSync(file+".studio-tmp",file);}
const clamp=(n,min,max,def)=>Number.isFinite(n)?Math.max(min,Math.min(max,Math.round(n))):def;
const presets=["ultralight","balanced","stable30","ultra","custom"];
function level(value){return clamp(value,0,3,1);}
function put(s,k,v){return field(s,k,String(v));}
function fpsCap(value){if(value===0)return 0;const fps=clamp(value,30,120,60);return [30,45,60,90,120].reduce((a,b)=>Math.abs(a-fps)<=Math.abs(b-fps)?a:b);}
function updateGraphics(file,keys,transform,preset,section) {
  const snapshot=file+".studio-profile-backup.json";
  const existing=fs.existsSync(file);
  const input=existing?fs.readFileSync(file,"utf8"):"()";
  let settings=section?(field(input,section)||"()"):input;
  if(preset==="normal"){
    if(!fs.existsSync(snapshot))return false;
    const saved=JSON.parse(fs.readFileSync(snapshot,"utf8"));
    for(const k of keys){
      const value=Object.hasOwn(saved,k)?saved[k]:undefined;
      if(value!==undefined)settings=field(settings,k,value);
    }
    const restored=section?field(input,section,settings):settings;
    atomic(file,restored);fs.unlinkSync(snapshot);return true;
  }
  if(!presets.includes(preset))return false;
  const previous={};
  for(const k of keys)previous[k]=field(settings,k)??null;
  const output=transform(settings);
  const updated=section?field(input,section,output):output;
  if(!fs.existsSync(snapshot))atomic(snapshot,JSON.stringify(previous,null,2));
  atomic(file,updated);
  return true;
}
function applyVeloren(data,preset,p={}){
  const file=path.join(data,"voxygen","settings.ron");
  const distance=clamp(p.viewDistance,4,64,7),scale=clamp(p.renderScale,50,100,80);
  const effects=level(p.effects),shadows=level(p.shadows),lighting=level(p.lighting),fps=fpsCap(p.fps);
  const light=preset==="ultralight";
  const values={
    terrain_view_distance:distance,entity_view_distance:distance,
    lod_distance:light?0:75,sprite_render_distance:light?80:125,figure_lod_render_distance:light?100:200,
    lod_detail:light?80:180,particles_enabled:effects>0,particles_chance:["0.1","0.25","0.5","1.0"][effects],
    weapon_trails_enabled:effects>=2,max_fps:fps===0?"Unlimited":`Max(${fps})`,max_background_fps:"Max(15)"
  };
  return updateGraphics(file,[...Object.keys(values),"render_mode"],graphics=>{
    for(const [k,v] of Object.entries(values))graphics=put(graphics,k,v);
    let render=field(graphics,"render_mode")||"()";
    const renderValues={
      aa:scale<100?"FxUpscale":"Fxaa",cloud:["Flat","Low","Medium","High"][effects],
      reflection:effects<2?"Low":"Medium",fluid:effects<2?"Low":"Medium",
      lighting:["Lambertian","Lambertian","BlinnPhong","Ashikhmin"][lighting],
      shadow:["None","Cheap","Map((resolution: 0.75,))","Map((resolution: 1.0,))"][shadows],
      rain_enabled:effects>=2,rain_occlusion:"(resolution: 0.25,)",bloom:effects<2?"Off":"On((factor: Medium, uniform_blur: false,))",
      point_glow:effects===0?"0.0":"0.2",upscale_mode:`(factor: ${(scale/100).toFixed(2)},)`,
      present_mode:p.vsync?"Fifo":"Immediate"
    };
    for(const [k,v] of Object.entries(renderValues))render=put(render,k,v);
    return field(graphics,"render_mode",render);
  },preset,"graphics");
}
module.exports={field,applyVeloren,fpsCap};
