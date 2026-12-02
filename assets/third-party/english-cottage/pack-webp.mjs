import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createHash} from 'node:crypto';
const exec=promisify(execFile),dir=new URL('.',import.meta.url),source=await readFile(new URL('cottage-original.glb',dir));
if(source.toString('ascii',0,4)!=='glTF'||source.readUInt32LE(4)!==2)throw Error('Invalid GLB');
const jsonLength=source.readUInt32LE(12),json=JSON.parse(source.subarray(20,20+jsonLength).toString('utf8'));const binStart=20+jsonLength+8,bin=source.subarray(binStart);
if(json.buffers.length!==1||json.images.some(image=>image.mimeType!=='image/png'||!Number.isInteger(image.bufferView)))throw Error('Unexpected source layout');
const qualityMode=process.argv[2]==='quality95';
const tmp=await mkdtemp(join(tmpdir(),'couplefit-cottage-'));
try{
 const imageByView=new Map(json.images.map((im,i)=>[im.bufferView,i]));const encoded=new Map(),jobs=[...imageByView.entries()];let cursor=0;
 async function worker(){while(cursor<jobs.length){const [view,index]=jobs[cursor++],v=json.bufferViews[view],input=join(tmp,`${index}.png`),output=join(tmp,`${index}.webp`);await writeFile(input,bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength));await exec('cwebp',qualityMode?['-quiet','-q','95','-alpha_q','100','-m','5',input,'-o',output]:['-quiet','-lossless','-z','6',input,'-o',output],{maxBuffer:1024*1024});const data=await readFile(output);if(data.length<v.byteLength)encoded.set(view,data);}}
 await Promise.all(Array.from({length:3},worker));
 const chunks=[];let offset=0;for(let i=0;i<json.bufferViews.length;i++){const v=json.bufferViews[i];const bytes=encoded.get(i)||bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength);v.byteOffset=offset;v.byteLength=bytes.length;chunks.push(bytes);offset+=bytes.length;const pad=(4-offset%4)%4;if(pad){chunks.push(Buffer.alloc(pad));offset+=pad;}}
 for(const [view,index] of imageByView)if(encoded.has(view))json.images[index].mimeType='image/webp';
 for(const texture of json.textures){if(texture.source!==undefined&&json.images[texture.source].mimeType==='image/webp'){texture.extensions={...texture.extensions,EXT_texture_webp:{source:texture.source}};delete texture.source;}}
 if(encoded.size){json.extensionsUsed=[...new Set([...(json.extensionsUsed||[]),'EXT_texture_webp'])];json.extensionsRequired=[...new Set([...(json.extensionsRequired||[]),'EXT_texture_webp'])];}
 json.buffers[0].byteLength=offset;let j=Buffer.from(JSON.stringify(json));j=Buffer.concat([j,Buffer.alloc((4-j.length%4)%4,0x20)]);const body=Buffer.concat(chunks);const header=Buffer.alloc(12),jh=Buffer.alloc(8),bh=Buffer.alloc(8);header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(12+8+j.length+8+body.length,8);jh.writeUInt32LE(j.length);jh.write('JSON',4);bh.writeUInt32LE(body.length);bh.write('BIN\0',4);const out=Buffer.concat([header,jh,j,bh,body]);await writeFile(new URL(qualityMode?'cottage.glb':'cottage-lossless-webp.glb',dir),out);await writeFile(new URL(qualityMode?'Q95-WEBP-REPORT.json':'LOSSLESS-WEBP-REPORT.json',dir),JSON.stringify({sourceBytes:source.length,outputBytes:out.length,convertedImages:encoded.size,sourceHash:createHash('sha256').update(source).digest('hex'),outputHash:createHash('sha256').update(out).digest('hex'),method:qualityMode?'cwebp -q 95 -alpha_q 100 -m 5; diffuse textures only; original unchanged':'cwebp -lossless -z 6; only use WebP when smaller; repacked bufferViews; original unchanged',note:'Experimental only; visual, browser and license checks required before distribution.'},null,2)+'\n');console.log(`Converted ${encoded.size} images: ${source.length} -> ${out.length} bytes`);
}finally{await rm(tmp,{recursive:true,force:true});}
