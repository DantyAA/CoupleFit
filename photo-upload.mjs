// Photos are converted locally. Live Photos contribute their still frame, never audio/video.
const types=new Set(['image/jpeg','image/png','image/webp']);
export const PHOTO_ACCEPT='image/*,.heic,.heif';
export function canPreparePhoto(file){return types.has(file.type)||/^image\//.test(file.type)||/\.(heic|heif|jpe?g|png|webp)$/i.test(file.name);}
function readImage(blob){return new Promise((resolve,reject)=>{const image=new Image(),url=URL.createObjectURL(blob);image.onload=()=>{URL.revokeObjectURL(url);resolve(image)};image.onerror=()=>{URL.revokeObjectURL(url);reject(Error('无法解码这张照片'))};image.src=url;});}
export async function preparePhoto(file){
 if(!canPreparePhoto(file))throw Error('请选择照片；实况照片请从相册选择静态照片，不要选择 MOV 视频。');
 if(file.size>40*1024*1024)throw Error('原图超过 40 MB，请选择较小的照片。');
 if(types.has(file.type)&&file.size<=262144)return file;
 let image;
 try{image=await readImage(file)}catch(error){
  if(!/hei[cf]/i.test(file.type+' '+file.name))throw error;
  const {heicTo}=await import('./assets/third-party/heic-to/heic-to.min.js');
  image=await readImage(await heicTo({blob:file,type:'image/jpeg',quality:.9}));
 }
 const scale=Math.min(1,2560/Math.max(image.naturalWidth,image.naturalHeight));
 const canvas=document.createElement('canvas');canvas.width=Math.round(image.naturalWidth*scale);canvas.height=Math.round(image.naturalHeight*scale);
 const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.84));
 canvas.width=canvas.height=1;
 if(types.has(file.type)&&scale===1&&blob&&blob.size>=file.size&&file.size<=8388608)return file;
 if(!blob||blob.size>8388608)throw Error('照片转换后仍超过 8 MB，请选择较小的照片。');
 return new File([blob],file.name.replace(/\.[^.]+$/,'')+'.jpg',{type:'image/jpeg',lastModified:file.lastModified});
}
