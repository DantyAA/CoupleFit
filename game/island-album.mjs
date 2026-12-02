/** Local, opt-in photo album. No network, no automatic deletion, no health data. */
export const ISLAND_ALBUM_DB='couplefit-island-album-v1';
export const ISLAND_ALBUM_LIMIT=20;
const MAX_DATA_LENGTH=8_000_000;
const validImage=value=>typeof value==='string'&&value.length<=MAX_DATA_LENGTH&&value.startsWith('data:image/png;base64,iVBORw0KGgo')&&/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(value);
const validId=id=>Number.isSafeInteger(id)&&id>0;
const validTime=n=>Number.isSafeInteger(n)&&n>=0&&Number.isFinite(new Date(n).getTime());
const validPhoto=p=>p&&validTime(p.createdAt)&&validImage(p.dataUrl);
export const ISLAND_ALBUM_BACKUP_MAX_BYTES=ISLAND_ALBUM_LIMIT*MAX_DATA_LENGTH+10000;
const fail=(message)=>{throw Error(message)};
export function createIslandAlbum({indexedDB=globalThis.indexedDB,now=()=>Date.now()}={}){
 if(!indexedDB||typeof indexedDB.open!=='function')fail('本机相册不可用。');
 async function open(){return new Promise((resolve,reject)=>{
  let settled=false;let request;try{request=indexedDB.open(ISLAND_ALBUM_DB,1)}catch{reject(Error('本机相册无法打开。'));return}
  request.onupgradeneeded=()=>{request.result.createObjectStore('photos',{keyPath:'id',autoIncrement:true})};
  request.onerror=()=>{if(!settled){settled=true;reject(Error('本机相册无法打开。'))}};
  request.onblocked=()=>{if(!settled){settled=true;reject(Error('相册正在其他页面使用，请关闭后重试。'))}};
  request.onsuccess=()=>{const db=request.result;if(settled){db.close();return}settled=true;db.onversionchange=()=>db.close();resolve(db)};
 })}
 async function run(mode,work){const db=await open();try{return await new Promise((resolve,reject)=>{
  let result,reason='相册操作未完成，请重试。';let tx;try{tx=db.transaction('photos',mode)}catch{reject(Error(reason));return}
  const store=tx.objectStore('photos');const abort=message=>{reason=message;try{tx.abort()}catch{}};
  tx.oncomplete=()=>resolve(result);tx.onabort=()=>reject(Error(reason));tx.onerror=()=>{};
  try{work(store,value=>{result=value},abort)}catch{abort(reason)}
 })}finally{db.close()}}
 return Object.freeze({
  async list(){return run('readonly',(store,done,abort)=>{const req=store.getAll();req.onsuccess=()=>{
   const photos=req.result;if(!Array.isArray(photos)||photos.length>ISLAND_ALBUM_LIMIT||photos.some(p=>!p||!validId(p.id)||!Number.isSafeInteger(p.createdAt)||p.createdAt<0||!Number.isFinite(new Date(p.createdAt).getTime())||!validImage(p.dataUrl)))return abort('相册资料异常，原内容已保留。');
   done(photos.sort((a,b)=>b.id-a.id));};req.onerror=()=>abort('读取相册失败。')})},
  async add(dataUrl){if(!validImage(dataUrl))fail('相片格式无效或文件过大。');const createdAt=now();if(!Number.isSafeInteger(createdAt)||createdAt<0||!Number.isFinite(new Date(createdAt).getTime()))fail('保存时间无效。');
   return run('readwrite',(store,done,abort)=>{const count=store.count();count.onsuccess=()=>{if(count.result>=ISLAND_ALBUM_LIMIT)return abort('相册已满，请先删除不需要的照片。');const req=store.add({createdAt,dataUrl});req.onsuccess=()=>done(req.result);req.onerror=()=>abort('相片未保存，设备空间可能不足。')};count.onerror=()=>abort('读取相册失败。')})},
  async remove(id,{expectedCreatedAt,expectedDataUrl}={}){if(!validId(id)||!Number.isSafeInteger(expectedCreatedAt)||!validImage(expectedDataUrl))fail('相片信息无效。');return run('readwrite',(store,done,abort)=>{const req=store.get(id);req.onsuccess=()=>{if(!req.result)return abort('相片已不存在。');if(req.result.createdAt!==expectedCreatedAt||req.result.dataUrl!==expectedDataUrl)return abort('相片已变化，请重新查看后再删除。');const del=store.delete(id);del.onsuccess=()=>done(true);del.onerror=()=>abort('相片未删除。')};req.onerror=()=>abort('读取相册失败。')})},
  async exportBackup(){const photos=await this.list();return {format:'couplefit-island-album',version:1,photos:photos.map(({createdAt,dataUrl})=>({createdAt,dataUrl}))}},
  async importBackup(backup){
   if(!backup||backup.format!=='couplefit-island-album'||backup.version!==1||!Array.isArray(backup.photos)||backup.photos.length>ISLAND_ALBUM_LIMIT||backup.photos.some(p=>!validPhoto(p)))fail('相册备份格式无效，未导入任何照片。');
   return run('readwrite',(store,done,abort)=>{const req=store.getAll();req.onerror=()=>abort('读取相册失败。');req.onsuccess=()=>{
    const existing=req.result;if(!Array.isArray(existing)||existing.length>ISLAND_ALBUM_LIMIT||existing.some(p=>!validId(p.id)||!validPhoto(p)))return abort('相册资料异常，原内容已保留。');
    const seen=new Set(existing.map(p=>JSON.stringify([p.createdAt,p.dataUrl]))),add=[];
    for(const p of backup.photos){const key=JSON.stringify([p.createdAt,p.dataUrl]);if(!seen.has(key)){seen.add(key);add.push({createdAt:p.createdAt,dataUrl:p.dataUrl})}}
    if(existing.length+add.length>ISLAND_ALBUM_LIMIT)return abort('相册空间不足，未导入任何照片。');
    for(const photo of add){const insert=store.add(photo);insert.onerror=()=>abort('照片未导入，设备空间可能不足。')}
    done({added:add.length,skipped:backup.photos.length-add.length});
   }})
  }
 });
}
