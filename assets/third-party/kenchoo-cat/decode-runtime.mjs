/** Reproduce: node assets/third-party/kenchoo-cat/decode-runtime.mjs
 * Decode official EXT_meshopt_compression payloads without changing mesh,
 * animation, skin or image semantics. Original CC BY 4.0 asset is retained.
 */
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {MeshoptDecoder} from 'meshoptimizer/decoder';
const sourceURL=new URL('./cat.glb',import.meta.url), outputURL=new URL('./cat-runtime.glb',import.meta.url);
const source=await readFile(sourceURL);
if(source.readUInt32LE(0)!==0x46546c67||source.readUInt32LE(4)!==2)throw new Error('Expected GLB2');
let json,bin;for(let offset=12;offset<source.length;){const size=source.readUInt32LE(offset),type=source.readUInt32LE(offset+4);const data=source.subarray(offset+8,offset+8+size);if(type===0x4e4f534a)json=JSON.parse(data.toString());if(type===0x004e4942)bin=data;offset+=8+size;}
if(!json||!bin)throw new Error('Missing GLB chunks');
await MeshoptDecoder.ready;
const preservedFields=['asset','accessors','images','textures','samplers','materials','meshes','nodes','skins','animations','scenes','scene'];
const before=JSON.stringify(Object.fromEntries(preservedFields.map(k=>[k,json[k]])));
const chunks=[];let length=0,decoded=0;const preservedViewHashes=[];
for(const view of json.bufferViews){
 const ext=view.extensions?.EXT_meshopt_compression;
 let data;
 if(ext){
  if(ext.buffer!==0)throw new Error('Unsupported external compressed buffer');
  data=new Uint8Array(ext.count*ext.byteStride);
  if(data.length!==view.byteLength)throw new Error('Decoded view length mismatch');
  MeshoptDecoder.decodeGltfBuffer(data,ext.count,ext.byteStride,bin.subarray(ext.byteOffset||0,(ext.byteOffset||0)+ext.byteLength),ext.mode,ext.filter||'NONE');
  delete view.extensions.EXT_meshopt_compression;if(!Object.keys(view.extensions).length)delete view.extensions;decoded++;
 }else{
  if(view.buffer!==0)throw new Error('Uncompressed view points to absent external buffer');
  data=bin.subarray(view.byteOffset||0,(view.byteOffset||0)+view.byteLength);
 }
 if(!ext)preservedViewHashes.push({view:json.bufferViews.indexOf(view),bytes:data.length,sha256:createHash('sha256').update(data).digest('hex')});
 const padding=(4-length%4)%4;if(padding){chunks.push(Buffer.alloc(padding));length+=padding;}
 view.buffer=0;view.byteOffset=length;chunks.push(Buffer.from(data));length+=data.length;
}
json.buffers=[{byteLength:length}];
for(const key of ['extensionsUsed','extensionsRequired']){json[key]=(json[key]||[]).filter(n=>n!=='EXT_meshopt_compression');if(!json[key].length)delete json[key];}
if(before!==JSON.stringify(Object.fromEntries(preservedFields.map(k=>[k,json[k]]))))throw new Error('Unexpected semantic change');
const jsonRaw=Buffer.from(JSON.stringify(json));const jsonChunk=Buffer.concat([jsonRaw,Buffer.alloc((4-jsonRaw.length%4)%4,0x20)]);
const binRaw=Buffer.concat(chunks);const binChunk=Buffer.concat([binRaw,Buffer.alloc((4-binRaw.length%4)%4)]);
const header=Buffer.alloc(12);header.writeUInt32LE(0x46546c67);header.writeUInt32LE(2,4);header.writeUInt32LE(12+16+jsonChunk.length+binChunk.length,8);
const chunkHeader=(size,type)=>{const h=Buffer.alloc(8);h.writeUInt32LE(size);h.writeUInt32LE(type,4);return h;};
const output=Buffer.concat([header,chunkHeader(jsonChunk.length,0x4e4f534a),jsonChunk,chunkHeader(binChunk.length,0x004e4942),binChunk]);
await writeFile(outputURL,output);
const sha=b=>createHash('sha256').update(b).digest('hex');
let validation=null;try{const validator=await import(process.env.GLTF_VALIDATOR_MODULE || 'gltf-validator');const result=await validator.validateBytes(new Uint8Array(output),{uri:'cat-runtime.glb',maxIssues:100});validation=result.issues;await writeFile(new URL('./RUNTIME-GLTF-VALIDATION.json',import.meta.url),JSON.stringify(result,null,2));if(result.issues.numErrors)throw new Error('Khronos validation failed');}catch(error){if(error.code==='ERR_MODULE_NOT_FOUND')validation={available:false};else throw error;}
const report={source:'cat.glb',output:'cat-runtime.glb',decoder:'meshoptimizer official MeshoptDecoder.decodeGltfBuffer',sourceBytes:source.length,outputBytes:output.length,sourceSha256:sha(source),outputSha256:sha(output),decodedBufferViews:decoded,preservedUncompressedViewHashes:preservedViewHashes,remainingMeshoptExtensions:JSON.stringify(json).includes('EXT_meshopt_compression')?1:0,preservedSemanticFields:preservedFields,animations:json.animations.map(a=>a.name),embeddedImages:json.images.length,extensionsUsed:json.extensionsUsed,extensionsRequired:json.extensionsRequired,validation};
await writeFile(new URL('./RUNTIME-DECODE-REPORT.json',import.meta.url),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
