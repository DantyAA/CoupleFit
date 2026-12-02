/**
 * Subtle, screen-space seasonal ambience; this is not a replacement for seasonal
 * map artwork. Pure and deterministic so the renderer can discard/recreate it
 * when the calendar or viewport changes. Coordinates are CSS/game pixels.
 */
const STYLES = Object.freeze({
  spring: Object.freeze({kind:'petal', count:11, colors:Object.freeze([0xfbe3e8,0xf3c4d1,0xfff5ef]), speed:19, sway:16, size:2.8, opacity:.56}),
  summer: Object.freeze({kind:'leaf', count:5, colors:Object.freeze([0xc4d6a0,0xe3e6b8,0xb7c992]), speed:13, sway:22, size:2.5, opacity:.38}),
  autumn: Object.freeze({kind:'leaf', count:10, colors:Object.freeze([0xdba66d,0xc98164,0xe8c085]), speed:23, sway:20, size:2.9, opacity:.52}),
  winter: Object.freeze({kind:'snow', count:22, colors:Object.freeze([0xfffcf2,0xe9f3f3,0xffffff]), speed:15, sway:10, size:2, opacity:.62}),
});
const random = n => { const x=Math.sin(n*127.1+311.7)*43758.5453123; return x-Math.floor(x); };
const wrap = (v, max) => ((v%max)+max)%max;

/** A renderer may use its own refined particle texture for each kind. */
export function seasonalAtmosphere({season,width,height,timeMs=0,reducedMotion=false,weather='clear'}={}) {
  if (!Object.hasOwn(STYLES,season)||!['clear','rain'].includes(weather)) throw new RangeError('Unknown season or weather');
  if (![width,height].every(n=>Number.isFinite(n)&&n>0&&n<=16384) || !Number.isFinite(timeMs) || timeMs<0)
    throw new RangeError('Invalid viewport or time');
  if (reducedMotion) return [];
  const style=weather==='rain'?{kind:'rain',count:24,colors:[0xddebf0,0xc9dfe7],speed:120,sway:3,size:3,opacity:.40}:STYLES[season];
  // A hard limit avoids covering the game or overloading large desktop screens.
  const count=Math.min(28,Math.max(1,Math.round(style.count*Math.min(1.5,width*height/(390*844)))));
  const seconds=(timeMs%3_600_000)/1000;
  return Array.from({length:count},(_,i)=>{
    const seed=i+1, phase=random(seed*5)*Math.PI*2;
    const travel=style.speed*(.7+random(seed*7)*.6)*seconds;
    const y=wrap(random(seed*2)*height+travel,height);
    const x=wrap(random(seed*3)*width+Math.sin(seconds*.5+phase)*style.sway,width);
    return {kind:style.kind,x,y,size:style.size*(.75+random(seed*11)*.5),
      angle:Math.sin(seconds*.8+phase)*.55,alpha:style.opacity*(.7+random(seed*13)*.3),
      color:style.colors[Math.floor(random(seed*17)*style.colors.length)]};
  });
}
