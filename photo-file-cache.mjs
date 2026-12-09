import {photoFileStorage} from './photo-file-storage.mjs';
/** Browser-native, account-scoped photo bytes. Signed URLs are never persisted. */
export const PHOTO_CACHE_DAYS=7;
const PREFIX='couplefit-photo-files-v1:';
const validBlob=blob=>blob.size>0&&blob.size<=16777216&&/^image\/(jpeg|png|webp|gif)/i.test(blob.type);
export async function purgeExpiredPhotoFiles(storage=photoFileStorage,now=Date.now()){
 if(!storage)return;
 try{for(const name of await storage.keys()){if(!name.startsWith(PREFIX))continue;const cache=await storage.open(name);for(const key of await cache.keys()){const row=await cache.match(key),stamp=Number(row?.headers.get('x-photo-cached-at'));if(!stamp||now-stamp>=PHOTO_CACHE_DAYS*86400000)await cache.delete(key);}}}catch{/* Storage denial must not block photos. */}
}
export function createPhotoFileCache({owner,urlCache,active=()=>true,storage=photoFileStorage,fetcher=globalThis.fetch.bind(globalThis),now=()=>Date.now(),baseUrl=globalThis.location?.href||'https://local.invalid/',maxMemoryBytes=33554432}){
 const entries=new Map();let closed=false,memoryBytes=0;
 const current=()=>!closed&&active(),key=path=>new URL('./__private_photo_cache__/'+encodeURIComponent(path),baseUrl).href;
 const cache=async()=>{try{return storage?await storage.open(PREFIX+owner):null;}catch{return null;}};
 const release=entry=>{if(entry.url){URL.revokeObjectURL(entry.url);memoryBytes-=entry.bytes;}};
 const forget=path=>{const entry=entries.get(path);if(entry)release(entry);entries.delete(path);};
 const remember=(path,entry,blob,stamp)=>{
  if(!current()||entries.get(path)!==entry)throw Error('照片请求已失效');
  entry.url=URL.createObjectURL(blob);entry.bytes=blob.size;entry.stamp=stamp;memoryBytes+=blob.size;
  for(const [other,value]of entries){if(memoryBytes<=maxMemoryBytes)break;if(other!==path&&value.url)forget(other);}
  return entry.url;
 };
 async function save(path,blob,stamp){const disk=await cache();if(disk)try{await disk.put(key(path),new Response(blob,{headers:{'content-type':blob.type,'x-photo-cached-at':String(stamp)}}));}catch{/* A full/private browser falls back to memory. */}}
 async function load(path,entry,refresh){
  let disk=await cache();
  if(!refresh&&disk)try{const row=await disk.match(key(path));const stamp=Number(row?.headers.get('x-photo-cached-at'));if(row&&stamp>0&&now()-stamp<PHOTO_CACHE_DAYS*86400000){const blob=await row.blob();if(validBlob(blob))return remember(path,entry,blob,stamp);}if(row)await disk.delete(key(path));}catch{disk=null;}
  const signedUrl=await urlCache.get(path,{refresh});
  const response=await fetcher(signedUrl,{credentials:'omit',signal:AbortSignal.timeout(30000)});if(!response.ok)throw Error('照片下载失败');
  const blob=await response.blob();if(!validBlob(blob))throw Error('照片格式无效');
  if(!current()||entries.get(path)!==entry)throw Error('账号已变化');
  const stamp=now();await save(path,blob,stamp);
  if(!current()||entries.get(path)!==entry){await disk?.delete(key(path));throw Error('照片请求已失效');}
  return remember(path,entry,blob,stamp);
 }
 return {
  get(path,{refresh=false}={}){
   if(!current())return Promise.reject(Error('账号已变化'));
   const existing=entries.get(path);
   if(!refresh&&existing?.url&&now()-existing.stamp<PHOTO_CACHE_DAYS*86400000)return Promise.resolve(existing.url);
   if(!refresh&&existing?.promise&&!existing.url)return existing.promise;
   forget(path);const entry={};entries.set(path,entry);entry.promise=load(path,entry,refresh).catch(error=>{if(entries.get(path)===entry)forget(path);throw error;});return entry.promise;
  },
  async seed(path,blob){if(!current()||!validBlob(blob))return;await save(path,blob,now());},
  async invalidate(path){forget(path);urlCache.invalidate(path);const disk=await cache();try{await disk?.delete(key(path));}catch{}},
  clear(){closed=true;for(const entry of entries.values())release(entry);entries.clear();urlCache.clear();},
 };
}
