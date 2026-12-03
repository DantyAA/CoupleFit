/** PondFishSilhouette.cs / JumpingFish.cs movement, independent of rendering,
 * currency, saves and wall clock. Positions use original 64px tile coordinates.
 * A web scene maps this canonical geometry into its actual water rectangle. */
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const towards=(n,target,delta)=>n<target?Math.min(target,n+delta):Math.max(target,n-delta);
const lerp=(a,b,t)=>a+(b-a)*t;
function random(rng){const n=rng();if(!Number.isFinite(n)||n<0||n>=1)throw new RangeError('Pond motion random must be [0,1)');return n;}
const range=(rng,a,b)=>lerp(a,b,random(rng));
export function resetPondDart(state,rng=Math.random){state.nextDart=range(rng,20,40);}
export function createPondSilhouette({position={x:160,y:160},upright=false,rng=Math.random}={}){const s={position:{...position},velocity:{x:0,y:0},nextDart:0,upright,age:0,wiggleTimer:0,sinkAmount:1,randomOffset:range(rng,0,500),flipped:false};resetPondDart(s,rng);return s;}
export function pondSilhouetteMoving(s){return s.velocity.x*s.velocity.x+s.velocity.y*s.velocity.y>0;}
/** The source mutates neighbouring silhouettes during avoidance, so the host
 * supplies the same live array and calls these updates in array order. */
export function updatePondSilhouette(s,time,{fish=[],bounds={left:83.2,right:236.8,top:83.2,bottom:236.8},rng=Math.random}={}){if(!Number.isFinite(time)||time<0)throw new RangeError('Invalid pond motion delta');s.nextDart-=time;s.age+=time;s.wiggleTimer+=time;
 if(s.nextDart<=0||(s.nextDart<=.5&&random(rng)<.10000000149011612)){resetPondDart(s,rng);const direction=Math.floor(random(rng)*2)*2-1;s.flipped=direction<0;s.velocity={x:direction*range(rng,50,100),y:range(rng,-50,50)};}
 const moving=pondSilhouetteMoving(s);if(moving){s.wiggleTimer+=time*30;s.sinkAmount=towards(s.sinkAmount,0,2*time);}else s.sinkAmount=towards(s.sinkAmount,1,time);
 s.position.x+=s.velocity.x*time;s.position.y+=s.velocity.y*time;
 for(const other of fish){if(other===s)continue;const push=moving?0:30,pushOther=pondSilhouetteMoving(other)?0:30;
  if(Math.abs(other.position.x-s.position.x)<32){if(other.position.x>s.position.x){other.position.x+=pushOther*time;s.position.x-=push*time;}else{other.position.x-=pushOther*time;s.position.x+=push*time;}}
  // Preserve the source's asymmetric own vertical displacement of +/-1.
  if(Math.abs(other.position.y-s.position.y)<32){if(other.position.y>s.position.y){other.position.y+=pushOther*time;s.position.y-=time;}else{other.position.y-=pushOther*time;s.position.y+=time;}}
 }
 s.velocity.x=towards(s.velocity.x,0,50*time);s.velocity.y=towards(s.velocity.y,0,20*time);
 if(s.position.x>bounds.right){s.position.x=bounds.right;s.velocity.x*=-1;if(moving&&(random(rng)<.25||Math.abs(s.velocity.x)>30))s.flipped=!s.flipped;}
 if(s.position.x<bounds.left){s.position.x=bounds.left;s.velocity.x*=-1;if(moving&&(random(rng)<.25||Math.abs(s.velocity.x)>30))s.flipped=!s.flipped;}
 if(s.position.y>bounds.bottom){s.position.y=bounds.bottom;s.velocity.y*=-1;}if(s.position.y<bounds.top){s.position.y=bounds.top;s.velocity.y*=-1;}return s;
}
export function pondSilhouettePose(s,population){let angle=(s.upright?0:Math.PI/4)+Math.sin(s.wiggleTimer+s.randomOffset)*2*Math.PI/180;if(s.velocity.y<0)angle-=Math.PI/18;if(s.velocity.y>0)angle+=Math.PI/18;if(s.flipped)angle*=-1;return{x:s.position.x,y:s.position.y+Math.sin(s.age*2+s.randomOffset)*5+Math.trunc(s.sinkAmount*4),angle,flipped:s.flipped,scale:lerp(.75,.65,clamp(s.sinkAmount,0,1))*lerp(1,.75,population/10),alpha:lerp(.25,.15,clamp(s.sinkAmount,0,1))};}
export function createJumpingPondFish(startPosition,endPosition,{rng=Math.random}={}){const angularVelocity=range(rng,20,40)*Math.PI/180;return{startPosition:{...startPosition},endPosition:{...endPosition},position:{...startPosition},age:0,jumpTime:1,jumpHeight:range(rng,75,100),angularVelocity,angle:0,flipped:startPosition.x>endPosition.x};}
export function updateJumpingPondFish(s,time){if(!Number.isFinite(time)||time<0)throw new RangeError('Invalid fish jump delta');s.age+=time;s.angle+=s.angularVelocity*time;if(s.age>=s.jumpTime){s.age=time;return true;}s.position.x=lerp(s.startPosition.x,s.endPosition.x,s.age/s.jumpTime);s.position.y=lerp(s.startPosition.y,s.endPosition.y,s.age/s.jumpTime);return false;}
export function jumpingPondFishPose(s){return{x:s.position.x,y:s.position.y-Math.sin(s.age/s.jumpTime*Math.PI)*s.jumpHeight,waterY:s.position.y,angle:s.flipped?-s.angle:s.angle,flipped:s.flipped};}
