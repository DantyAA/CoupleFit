import {createStore,get,set,del,keys} from './assets/third-party/idb-keyval/idb-keyval.mjs';
/** Blob persistence adapter; no signed URL, auth token or server data table. */
function createPhotoFileStorage(){
 if(!globalThis.indexedDB)return null;
 const store=createStore('couplefit-photo-files-v1','files'),separator='\n';
 return {
  async keys(){return [...new Set((await keys(store)).filter(k=>typeof k==='string').map(k=>k.split(separator)[0]))];},
  async open(name){const prefix=name+separator,key=value=>prefix+String(value?.url||value);return {
   async keys(){return (await keys(store)).filter(k=>typeof k==='string'&&k.startsWith(prefix)).map(k=>k.slice(prefix.length));},
   async match(value){const row=await get(key(value),store);return row?new Response(row.bytes??row.blob,{headers:row.headers}):undefined;},
   async put(value,response){await set(key(value),{bytes:await response.arrayBuffer(),headers:[...response.headers]},store);},
   async delete(value){await del(key(value),store);return true;},
  };},
 };
}
export const photoFileStorage=createPhotoFileStorage();
