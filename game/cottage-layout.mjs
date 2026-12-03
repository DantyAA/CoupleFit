/** Current local cottage anchor. Derived points share one source so future
 * placement can relocate rendering, collisions and interactions together.
 * This constant alone does not enable moving or persisting the house. */
export const COTTAGE_LAYOUT = Object.freeze({
  sprite: Object.freeze({x:525,y:505,width:550,height:367}),
  blocker: Object.freeze({x:525,y:492,width:300,height:38}),
  protectedArea: Object.freeze({left:250,right:800,top:100,bottom:520}),
  kitchen: Object.freeze({x:525,y:555}),
  approach: Object.freeze({x:525,y:620}),
});

/** Return all linked world positions for a proposed sprite anchor. Does not
 * change the current scene or save, and does not authorize placement. */
export function cottageLayoutAt(x,y) {
  if(!Number.isSafeInteger(x)||!Number.isSafeInteger(y)) throw new TypeError('房屋位置无效。');
  const dx=x-COTTAGE_LAYOUT.sprite.x,dy=y-COTTAGE_LAYOUT.sprite.y;
  const shift=point=>Object.freeze({...point,x:point.x+dx,y:point.y+dy});
  const r=COTTAGE_LAYOUT.protectedArea;
  return Object.freeze({sprite:shift(COTTAGE_LAYOUT.sprite),blocker:shift(COTTAGE_LAYOUT.blocker),
    kitchen:shift(COTTAGE_LAYOUT.kitchen),approach:shift(COTTAGE_LAYOUT.approach),
    protectedArea:Object.freeze({left:r.left+dx,right:r.right+dx,top:r.top+dy,bottom:r.bottom+dy})});
}

/** Advisory only: the caller must supply complete, fresh obstacle rectangles
 * and revalidate in a coordinated transaction before saving any move. */
export function checkCottagePlacement(layout,{bounds,obstacles}={}) {
  const r=layout?.protectedArea;
  const validNumber=Number.isFinite;
  if(!r||![r.left,r.right,r.top,r.bottom].every(validNumber)||r.left>=r.right||r.top>=r.bottom||
     !bounds||![bounds.x,bounds.y,bounds.width,bounds.height].every(validNumber)||bounds.width<=0||bounds.height<=0||
     !Array.isArray(obstacles)||obstacles.some(o=>!o||![o.x,o.y,o.width,o.height].every(validNumber)||o.width<=0||o.height<=0))
    return {ok:false,code:'INVALID_OCCUPANCY',message:'无法确认房屋位置或周边占用。'};
  if(r.left<bounds.x||r.top<bounds.y||r.right>bounds.x+bounds.width||r.bottom>bounds.y+bounds.height)
    return {ok:false,code:'OUT_OF_BOUNDS',message:'房屋不能超出农场边界。'};
  if(obstacles.some(o=>r.left<o.x+o.width&&r.right>o.x&&r.top<o.y+o.height&&r.bottom>o.y))
    return {ok:false,code:'OCCUPIED',message:'房屋位置与现有地块、道路、物品或角色重叠。'};
  return {ok:true,code:'OK',message:'该位置可继续检查入口和通行。'};
}
