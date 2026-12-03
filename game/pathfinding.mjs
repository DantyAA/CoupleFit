/**
 * Conservative 2D navigation for a circular actor. Obstacles are rectangles
 * {x, y, width, height} with x/y at the top left. A rectangular expansion by
 * radius leaves a little extra clearance at corners, but never clips them.
 */
function validPoint(p) { return p && Number.isFinite(p.x) && Number.isFinite(p.y); }

export function createNavigator({width, height, obstacles = [], radius = 0, cellSize = 32}) {
  if (![width, height, radius, cellSize].every(Number.isFinite) || width <= 0 || height <= 0 || radius < 0 || cellSize <= 0 || radius * 2 >= Math.min(width, height) || !Array.isArray(obstacles)) throw new TypeError('Invalid navigation dimensions');
  const solidRects = [];
  const rects = obstacles.map(r => {
    if (!r || ![r.x, r.y, r.width, r.height].every(Number.isFinite) || r.width < 0 || r.height < 0) throw new TypeError('Invalid navigation obstacle');
    solidRects.push({left:r.x,top:r.y,right:r.x+r.width,bottom:r.y+r.height});
    return {left:r.x-radius, top:r.y-radius, right:r.x+r.width+radius, bottom:r.y+r.height+radius};
  });
  function isWalkable(p) {
    return !!validPoint(p) && p.x >= radius && p.x <= width-radius && p.y >= radius && p.y <= height-radius && !rects.some(r => p.x >= r.left && p.x <= r.right && p.y >= r.top && p.y <= r.bottom);
  }
  // Liang–Barsky: contact with a blocker is treated as collision.
  function intersects(r,a,b) {
    const dx=b.x-a.x, dy=b.y-a.y;
      let lo=0, hi=1;
      for (const [p,q] of [[-dx,a.x-r.left],[dx,r.right-a.x],[-dy,a.y-r.top],[dy,r.bottom-a.y]]) {
        if (p === 0) { if (q < 0) return false; continue; }
        const t=q/p;
        if (p < 0) lo=Math.max(lo,t); else hi=Math.min(hi,t);
        if (lo>hi) return false;
      }
      return true;
  }
  function segmentClear(a,b) {
    if (!isWalkable(a) || !isWalkable(b)) return false;
    return !rects.some(r => intersects(r,a,b));
  }
  // Recover only from a clearance margin, never from inside a solid object.
  // A straight exit must not enter any other expanded obstacle or cross solid
  // geometry. Returns null when safe recovery cannot be established.
  function findClearanceExit(start) {
    if (!validPoint(start) || isWalkable(start) || start.x<radius || start.x>width-radius || start.y<radius || start.y>height-radius) return null;
    const contains=(r,p)=>p.x>=r.left&&p.x<=r.right&&p.y>=r.top&&p.y<=r.bottom;
    if (solidRects.some(r=>contains(r,start))) return null;
    const containing=rects.filter(r=>contains(r,start)), candidates=[];
    for (const r of containing) {
      candidates.push({x:r.left-.01,y:start.y},{x:r.right+.01,y:start.y},{x:start.x,y:r.top-.01},{x:start.x,y:r.bottom+.01});
    }
    return candidates.filter(p=>isWalkable(p)&&
      !solidRects.some(r=>intersects(r,start,p))&&
      !rects.some(r=>!contains(r,start)&&intersects(r,start,p)))
      .sort((a,b)=>Math.hypot(a.x-start.x,a.y-start.y)-Math.hypot(b.x-start.x,b.y-start.y))[0] ?? null;
  }
  const cols=Math.floor((width-2*radius)/cellSize)+1, rows=Math.floor((height-2*radius)/cellSize)+1;
  const point = id => ({x:radius+(id%cols)*cellSize,y:radius+Math.floor(id/cols)*cellSize});
  function nearby(p) {
    const cx=Math.round((p.x-radius)/cellSize), cy=Math.round((p.y-radius)/cellSize), found=[];
    for(let y=Math.max(0,cy-2); y<=Math.min(rows-1,cy+2); y++) for(let x=Math.max(0,cx-2); x<=Math.min(cols-1,cx+2); x++) {
      const id=y*cols+x, q=point(id);
      if(segmentClear(p,q)) found.push(id);
    }
    return found;
  }
  function findPath(start, goal) {
    if (!isWalkable(start) || !isWalkable(goal)) return null;
    if (segmentClear(start,goal)) return [{x:goal.x,y:goal.y}];
    const starts=nearby(start), goals=nearby(goal), goalSet=new Set(goals);
    if(!starts.length || !goals.length) return null;
    const total=cols*rows, scores=new Float64Array(total).fill(Infinity), parents=new Int32Array(total).fill(-1), closed=new Uint8Array(total), heap=[];
    const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
    function push(entry) { heap.push(entry);let i=heap.length-1;while(i>0){let p=(i-1)>>1;if(heap[p].f<=entry.f)break;heap[i]=heap[p];i=p;}heap[i]=entry; }
    function pop() { const first=heap[0], last=heap.pop(); if(heap.length){let i=0;while(true){let l=i*2+1;if(l>=heap.length)break;let r=l+1, c=r<heap.length&&heap[r].f<heap[l].f?r:l;if(heap[c].f>=last.f)break;heap[i]=heap[c];i=c;}heap[i]=last;}return first; }
    for(const id of starts){const q=point(id), g=distance(start,q);scores[id]=g;push({id,f:g+distance(q,goal)});}
    let end=-1;
    while(heap.length) {
      const {id}=pop(); if(closed[id])continue; closed[id]=1;
      if(goalSet.has(id)){end=id;break;}
      const x=id%cols,y=Math.floor(id/cols), from=point(id);
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
        if(!dx&&!dy)continue; const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=cols||ny>=rows)continue;
        const next=ny*cols+nx;if(closed[next])continue;const to=point(next);if(!segmentClear(from,to))continue;
        const cost=scores[id]+distance(from,to);if(cost>=scores[next])continue;
        scores[next]=cost;parents[next]=id;push({id:next,f:cost+distance(to,goal)});
      }
    }
    if(end<0)return null;
    const raw=[{x:goal.x,y:goal.y}];for(let i=end;i!==-1;i=parents[i])raw.push(point(i));raw.reverse();
    // Remove unnecessary intermediate grid points only when the full segment is safe.
    const result=[];let current=start, i=0;
    while(i<raw.length){let j=raw.length-1;while(j>i&&!segmentClear(current,raw[j]))j--;result.push(raw[j]);current=raw[j];i=j+1;}
    return result;
  }
  return {isWalkable, segmentClear, findPath, findClearanceExit};
}
