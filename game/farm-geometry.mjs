// Ground classification is independent of rendering and save files. A tile is
// tillable only when its entire footprint stays clear of paths and landmarks.
export const FARM_CELL=48;
const paths=[[[100,590],[900,590],72.5],[[900,590],[1420,820],72.5],[[1420,820],[2250,820],72.5],[[640,100],[640,1400],50]];
const trees=[[360,510],[870,540],[250,720],[920,750],[185,1010],[1000,1110],[1810,570],[2000,1090],[1700,1100],[1350,1300],[2200,1450],[360,1450]];
const margin=FARM_CELL*Math.SQRT2/2;
function distanceToSegment(x,y,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)));return Math.hypot(x-(a[0]+t*dx),y-(a[1]+t*dy))}
export function tileAt(x,y){if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<0||x>=2400||y>=1800)return null;const col=Math.floor(x/FARM_CELL),row=Math.floor(y/FARM_CELL);return {id:`tile-${col}-${row}`,x:(col+.5)*FARM_CELL,y:(row+.5)*FARM_CELL}}
export function tileFromId(id){const m=/^tile-(0|[1-9]\d{0,3})-(0|[1-9]\d{0,3})$/.exec(id);return m?tileAt((Number(m[1])+.5)*FARM_CELL,(Number(m[2])+.5)*FARM_CELL):null}
export function canTill(tile){if(!tile||!Number.isFinite(tile.x)||!Number.isFinite(tile.y))return false;const {x,y}=tile;if(x<80+margin||x>2400-80-margin||y<680+margin||y>1800-80-margin)return false;
 if(paths.some(([a,b,r])=>distanceToSegment(x,y,a,b)<=r+margin))return false;
 if(((x-1480)/(225+margin))**2+((y-475)/(125+margin))**2<=1)return false;
 if(x>=250-margin&&x<=800+margin&&y>=100-margin&&y<=520+margin)return false;
 if(trees.some(([tx,ty])=>Math.hypot(x-tx,y-ty)<=55+margin))return false;
 return true}
