/** Runtime material variants for the existing illustrated house. These are
 * rendering-only palette changes, not new house models or construction state.
 * Geometry masks are measured against the shared 1536x1024 seasonal artwork;
 * colour gates keep flowers, timber, window light and winter snow unchanged.
 */
import {validateHouseDesign} from './house-design.mjs';

const roofs={sage:[112,137,96],slate:[101,118,135]};
const walls={sage:[167,183,151],blush:[218,174,170]};
const roofRegions=[
 [[425,485],[804,9],[861,9],[1235,485],[1205,511],[833,198],[500,490]],
 [[180,540],[266,252],[562,249],[449,503],[334,586],[177,589]],
 [[567,562],[593,523],[702,500],[798,524],[855,578],[851,608],[718,548],[579,612]],
 [[1178,320],[1288,352],[1415,587],[1377,608],[1194,508]]
];
const wallRegions=[
 [[835,204],[620,459],[663,489],[1015,487],[1080,426]],
 [[285,544],[601,502],[864,511],[1121,557],[1145,854],[855,905],[612,878],[266,814]]
];
const inside=(x,y,polygon)=>{let hit=false;for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){const a=polygon[i],b=polygon[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;};
const smooth=(a,b,value)=>{const t=Math.max(0,Math.min(1,(value-a)/(b-a)));return t*t*(3-2*t);};
const luminance=(r,g,b)=>r*.2126+g*.7152+b*.0722;
// Rose centres can share the tiles' orange-red hue. Protect the nearby pink
// petals too, rather than recolouring their warm centres as roofing material.
function flowerProtection(data,width,height){
 const stride=width+1,sums=new Uint32Array(stride*(height+1)),radius=Math.max(1,Math.round(width*16/1536));
 for(let y=0;y<height;y++){let row=0;for(let x=0;x<width;x++){const i=(y*width+x)*4,r=data[i],g=data[i+1],b=data[i+2];if(data[i+3]>0&&r>130&&r>g*1.15&&b>g*1.02)row++;sums[(y+1)*stride+x+1]=sums[y*stride+x+1]+row;}}
 return (x,y)=>{const l=Math.max(0,x-radius),r=Math.min(width,x+radius+1),t=Math.max(0,y-radius),b=Math.min(height,y+radius+1);return sums[b*stride+r]-sums[t*stride+r]-sums[b*stride+l]+sums[t*stride+l]>0;};
}
function materialShade(data,index,tone,amount){
 const brightness=luminance(data[index],data[index+1],data[index+2]),targetBrightness=luminance(...tone);
 for(let channel=0;channel<3;channel++){const target=Math.min(255,tone[channel]*brightness/targetBrightness);data[index+channel]=Math.round(data[index+channel]+(target-data[index+channel])*amount);}
}

/** Returns baseKey for original materials or an unavailable/tainted source.
 * Only the texture manager is changed. At most 16 variants exist (two original
 * seasonal sources x eight non-default palettes); no sprites or saves mutate.
 */
export function houseExteriorTexture(scene,baseKey,design){
 if(!validateHouseDesign(design))throw new TypeError('Invalid house design');
 if(!['cottage','cottage-winter'].includes(baseKey)||design.roof==='terracotta'&&design.wall==='cream')return baseKey;
 const textures=scene?.textures;if(!textures?.exists(baseKey))return baseKey;
 const key=`house-material-v1:${baseKey}:${design.roof}:${design.wall}`;if(textures.exists(key))return key;
 const source=textures.get(baseKey).getSourceImage(),width=source?.naturalWidth||source?.width,height=source?.naturalHeight||source?.height;
 if(!width||!height)return baseKey;
 let texture;
 try{
  texture=textures.createCanvas(key,width,height);if(!texture)return baseKey;
  const context=texture.getContext();context.drawImage(source,0,0,width,height);
  const image=context.getImageData(0,0,width,height),data=image.data,roof=roofs[design.roof],wall=walls[design.wall],flower=flowerProtection(data,width,height);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   const index=(y*width+x)*4;if(data[index+3]===0||flower(x,y))continue;
   const r=data[index],g=data[index+1],b=data[index+2],px=x*1536/width,py=y*1024/height;
   // Terracotta is orange-red (green > blue). Rose petals are pink/magenta;
   // snowy highlights and pale walls are deliberately outside this colour gate.
   if(roof&&r-g>18&&g-b>10&&r>g*1.2&&r>75&&roofRegions.some(p=>inside(px,py,p))){
    const confidence=smooth(18,38,r-g)*smooth(10,24,g-b);materialShade(data,index,roof,confidence);
   }else if(wall&&r>g&&r-g<37&&g-b>9&&b>g*.68&&luminance(r,g,b)>155&&wallRegions.some(p=>inside(px,py,p))){
    const confidence=smooth(155,185,luminance(r,g,b))*(1-smooth(29,37,r-g))*smooth(9,23,g-b);materialShade(data,index,wall,confidence);
   }
  }
  context.putImageData(image,0,0);texture.refresh();return key;
 }catch{
  if(texture)textures.remove(key);return baseKey;
 }
}
