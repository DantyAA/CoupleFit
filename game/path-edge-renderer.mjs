/** Cached, rendering-only inner verge for an existing road silhouette.
 * The road mask and its saved footprint remain the authority. All pixels are
 * clipped INSIDE that same silhouette; no terrain or collision is changed.
 * Small textures avoid requiring a world-sized framebuffer on mobile GPUs.
 */
const CHUNK=256, GUTTER=12;
let nextId=0;
const clamp=n=>Math.max(0,Math.min(1,n));
const smooth=n=>{const t=clamp(n);return t*t*(3-2*t)};
// Continuous world-space variation; chunk boundaries use identical samples.
const variation=(x,y)=>.5+.22*Math.sin(x*.123+y*.067)+.16*Math.sin(x*.41-y*.29)+.10*Math.sin(x*.89+y*.73);

export function createPathEdgeRenderer(scene,{depth,groundTexture='grass',groundScale=.35}={}) {
  if(!scene||!Number.isFinite(depth)||!Number.isFinite(groundScale)||groundScale<=0)throw new TypeError('Invalid path edge renderer options');
  const prefix=`path-inner-verge-${++nextId}-`,entries=[];
  let last=null,destroyed=false;
  const clear=()=>{for(const {sprite,key} of entries){sprite.destroy();scene.textures.remove(key)}entries.length=0};
  return Object.freeze({
    update({key,bounds,draw,ground=groundTexture}) {
      if(destroyed)throw new Error('Path edge renderer has been destroyed');
      if(typeof key!=='string'||!Array.isArray(bounds)||typeof draw!=='function')throw new TypeError('Invalid path edge silhouette');
      const cacheKey=`${ground}:${key}`;if(cacheKey===last)return;
      clear();
      const chunks=new Set();
      for(const r of bounds){
        if(!r||![r.x,r.y,r.width,r.height].every(Number.isFinite)||r.width<=0||r.height<=0)throw new TypeError('Invalid path edge bounds');
        for(let cy=Math.floor(r.y/CHUNK);cy<=Math.floor((r.y+r.height)/CHUNK);cy++)for(let cx=Math.floor(r.x/CHUNK);cx<=Math.floor((r.x+r.width)/CHUNK);cx++)chunks.add(`${cx},${cy}`);
      }
      const grass=scene.textures.get(ground).getSourceImage();
      // Sample the same world-aligned grass as the ground, rather than inventing
      // a fixed green fringe which would remain green through winter.
      const sample=document.createElement('canvas');sample.width=grass.width;sample.height=grass.height;
      const sc=sample.getContext('2d',{willReadFrequently:true});sc.drawImage(grass,0,0);
      const pixels=sc.getImageData(0,0,sample.width,sample.height).data;
      const size=CHUNK+GUTTER*2;
      const mask=document.createElement('canvas');mask.width=mask.height=size;
      const ctx=mask.getContext('2d',{willReadFrequently:true});
      for(const chunk of chunks){
        const [cx,cy]=chunk.split(',').map(Number),wx=cx*CHUNK,wy=cy*CHUNK;
        ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,size,size);ctx.setTransform(1,0,0,1,GUTTER-wx,GUTTER-wy);ctx.fillStyle='#fff';draw(ctx,{x:wx-GUTTER,y:wy-GUTTER,width:size,height:size});
        const alpha=ctx.getImageData(0,0,size,size).data,dist=new Float32Array(size*size);let edge=false;
        for(let i=0;i<dist.length;i++)dist[i]=alpha[i*4+3]>127?99:0;
        // Union distance transform means neighboring cells and capsule joins
        // never get their own interior outlines. The gutter exceeds verge width.
        for(let y=1;y<size-1;y++)for(let x=1;x<size-1;x++){const i=y*size+x;if(dist[i])dist[i]=Math.min(dist[i],dist[i-1]+1,dist[i-size]+1,dist[i-size-1]+1.414214,dist[i-size+1]+1.414214)}
        for(let y=size-2;y>0;y--)for(let x=size-2;x>0;x--){const i=y*size+x;if(dist[i])dist[i]=Math.min(dist[i],dist[i+1]+1,dist[i+size]+1,dist[i+size+1]+1.414214,dist[i+size-1]+1.414214)}
        const output=new ImageData(CHUNK,CHUNK);
        for(let y=0;y<CHUNK;y++)for(let x=0;x<CHUNK;x++){
          const d=dist[(y+GUTTER)*size+x+GUTTER];if(!d||d>9)continue;
          const ax=wx+x,ay=wy+y,n=clamp(variation(ax,ay)),fringe=1.3+n*2.3;
          const moss=(1-smooth((d-.5)/fringe))*.90;
          const earth=(1-smooth((d-1)/7))*(.38+n*.18);
          const opacity=moss+earth*(1-moss);if(opacity<.005)continue;edge=true;
          const gx=((Math.floor(ax/groundScale)%sample.width)+sample.width)%sample.width,gy=((Math.floor(ay/groundScale)%sample.height)+sample.height)%sample.height,gi=(gy*sample.width+gx)*4;
          const i=(y*CHUNK+x)*4,mix=moss/opacity;
          // A narrow grass lip meets a continuous worn-earth inner edge.
          output.data[i]=pixels[gi]*mix+(102+n*12)*(1-mix);
          output.data[i+1]=pixels[gi+1]*mix+(86+n*10)*(1-mix);
          output.data[i+2]=pixels[gi+2]*mix+(53+n*8)*(1-mix);
          output.data[i+3]=Math.round(opacity*255);
        }
        if(!edge)continue;
        const textureKey=prefix+chunk,texture=scene.textures.createCanvas(textureKey,CHUNK,CHUNK);
        texture.getContext().putImageData(output,0,0);texture.refresh();
        entries.push({key:textureKey,sprite:scene.add.image(wx,wy,textureKey).setOrigin(0).setDepth(depth)});
      }
      last=cacheKey;
    },
    destroy(){if(destroyed)return;destroyed=true;clear();last=null}
  });
}
