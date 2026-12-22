import sharp from 'sharp';
import { rgbaToThumbHash, thumbHashToRGBA } from 'thumbhash';
import { readdir, readFile, mkdir, writeFile, unlink } from 'node:fs/promises';
import { resolve, relative } from 'node:path';
import { createHash } from 'node:crypto';
const root=resolve(import.meta.dirname,'..');
const publicRoot=resolve(root,'public');
const directory=resolve(publicRoot,'media');
const siteConfig=JSON.parse(await readFile(resolve(root,'src/data/site.json'),'utf8'));
const heroPath=siteConfig.heroImage;
await mkdir(resolve(publicRoot,'generated'),{recursive:true});
const manifest={};
// Keep the whole imported library in CMS, but encode only pictures actually used
// in content or components. This bounds work on the free hosting build service.
const needed=new Set();
for(const file of await readdir(resolve(root,'src'),{recursive:true})){
 if(!/\.(?:md|astro|ts|json)$/.test(file)||file==='data/media.generated.json')continue;
 const text=await readFile(resolve(root,'src',file),'utf8');
 for(const [path] of text.matchAll(/\/media\/[a-zA-Z0-9_./-]+\.(?:jpe?g|png|webp|avif)/gi))needed.add(path);
}
const files=(await readdir(directory,{recursive:true})).filter(file=>needed.has('/media/'+file.replaceAll('\\','/')));
let next=0;
await Promise.all(Array.from({length:4},async()=>{
while(next<files.length){
 const file=files[next++];
 if(!/\.(jpe?g|png|webp|avif)$/i.test(file)||file.includes('-original.'))continue;
 const source=resolve(directory,file);
 const buffer=await readFile(source);
 const hash=createHash('sha256').update(buffer).digest('hex').slice(0,16);
 const metadata=await sharp(buffer).rotate().metadata();
 const rotated=metadata.orientation && metadata.orientation>=5;
 const width=rotated?metadata.height:metadata.width;
 const height=rotated?metadata.width:metadata.height;
 if(!width||!height)throw new Error(`Bildmasse fehlen: ${file}`);
 const thumb=await sharp(buffer).rotate().resize({width:32,height:32,fit:'inside'}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 const thumbHash=rgbaToThumbHash(thumb.info.width,thumb.info.height,thumb.data);
 const decoded=thumbHashToRGBA(thumbHash);
 const placeholder=await sharp(decoded.rgba,{raw:{width:decoded.w,height:decoded.h,channels:4}}).webp({quality:55}).toBuffer();
 const lqip=`data:image/webp;base64,${placeholder.toString('base64')}`;
 const mediaPath='/media/'+relative(directory,source).replaceAll('\\','/');
 const effort=mediaPath===heroPath?4:2;
 const maxWidth=Math.min(width,2400);
 const widths=[...new Set([480,800,1200,1800].filter(w=>w<maxWidth).concat(maxWidth))];
 const variants={webp:[],avif:[]};
 for(const w of widths){
  for(const format of ['webp','avif']){
   const name=`${hash}-${w}-hq.${format}`;const destination=resolve(publicRoot,'generated',name);
   const options=format==='webp'?{quality:92,effort}:{quality:78,effort};
   try{const existing=await readFile(destination);if(!existing.length)throw new Error('Unvollständige Bilddatei');}catch{await sharp(buffer).rotate().resize({width:w,withoutEnlargement:true})[format](options).toFile(destination);}
   variants[format].push({src:'/generated/'+name,width:w});
  }
 }
 manifest[mediaPath]={width,height,variants,src:variants.webp.at(-1).src,lqip};
}
}));
const generated=resolve(publicRoot,'generated');
const keep=new Set(Object.values(manifest).flatMap(entry=>[...entry.variants.webp,...entry.variants.avif].map(v=>v.src.replace('/generated/',''))));
for(const file of await readdir(generated))if(!keep.has(file))await unlink(resolve(generated,file));
await writeFile(resolve(root,'src/data/media.generated.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(`Responsive WebP-/AVIF-Varianten in voller Qualität für ${Object.keys(manifest).length} Bilder vorbereitet.`);
