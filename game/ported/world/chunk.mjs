/** Chunk.cs value state. Physics/rendering belong to Debris/Game1, not this type. */
export const CHUNK_NET_FIELDS=Object.freeze(['position.NetFields','xVelocity','yVelocity','netDebrisType','xSpriteSheet','ySpriteSheet','netScale','netAlpha','hasPassedRestingLineOnce']);
const finite=(n,label)=>{if(typeof n!=='number'||!Number.isFinite(n))throw new Error('INVALID_CHUNK_'+label);return n;};
const int32=(n,label)=>{if(!Number.isInteger(n)||n< -2147483648||n>2147483647)throw new Error('INVALID_CHUNK_'+label);return n;};
/** Default constructor if position is omitted; value constructor sets alpha1. */
export function createSourceChunk(options={},providers={}){
 if(typeof providers.isLocalOnlyMultiplayer!=='boolean')throw new Error('CHUNK_LOCAL_MULTIPLAYER_PROVIDER_REQUIRED');
 const supplied=options.position!==undefined;
 const state={position:supplied?{x:finite(options.position.x,'POSITION_X'),y:finite(options.position.y,'POSITION_Y')}:{x:0,y:0},xVelocity:supplied?finite(options.xVelocity,'X_VELOCITY'):0,yVelocity:supplied?finite(options.yVelocity,'Y_VELOCITY'):0,hasPassedRestingLineOnce:false,bounces:0,randomOffset:supplied?int32(options.randomOffset,'RANDOM_OFFSET'):0,hitWall:false,xSpriteSheet:0,ySpriteSheet:0,rotation:0,rotationVelocity:0,scale:0,alpha:supplied?1:0};
 return{state,intents:[{type:'net-owner',name:'Chunk'},{type:'net-register-fields',fields:[...CHUNK_NET_FIELDS]},{type:'net-interpolation',fields:['xVelocity','yVelocity','netScale'],interpolate:true,wait:true},{type:'net-delta-aggregate-ticks',value:providers.isLocalOnlyMultiplayer?10:30}]};
}
/** Source float sqrt(vx*vx+vy*vy), without inventing per-frame motion. */
export function sourceChunkSpeed(state){const x=finite(state.xVelocity,'X_VELOCITY'),y=finite(state.yVelocity,'Y_VELOCITY');return Math.sqrt(x*x+y*y);}
/** Source properties expose Net values, represented by their exact plain fields. */
export const chunkRandomOffset=state=>state.randomOffset;
export const chunkScale=state=>state.scale;
export const chunkAlpha=state=>state.alpha;
export function setChunkRandomOffset(state,value){return{...structuredClone(state),randomOffset:int32(value,'RANDOM_OFFSET')};}
export function setChunkScale(state,value){return{...structuredClone(state),scale:finite(value,'SCALE')};}
export function setChunkAlpha(state,value){return{...structuredClone(state),alpha:finite(value,'ALPHA')};}
