// Coordinates are relative to the diner pad. The same flight model drives
// touch, keyboard and the optional pilot. The outward OrbitSystem stays parked.
export const routes = [
  { name:'Counter service', swing:0,   rate:0,    wind:0,   width:1.85, safe:2.35 },
  { name:'Slow carousel',   swing:1.3, rate:.78,  wind:0,   width:1.75, safe:2.25 },
  { name:'Crosswind',       swing:2.2, rate:.9,   wind:1.3, width:1.65, safe:2.15 },
  { name:'Changing winds',  swing:2.8, rate:1.12, wind:2.3, width:1.55, safe:2.05 },
  { name:'Midnight shift',  swing:3.6, rate:1.2,  wind:3.1, width:1.45, safe:1.95 },
];
const clamp = (v,a,b) => Math.max(a, Math.min(v,b));
export class Errand {
  constructor(night) {
    this.night=night;
    this.route=routes[night];
    this.auto=false;
    this.time=this.t=this.x=this.vx=this.h=this.vy=this.lock=0;
    this.retries=0;
    this.phase='outbound';
    this.loaded=false;
    this.pickupX=0;
    this.lift=false;
    this.reason='';
  }
  get wind() {
    if (this.phase==="approach") return this.route.wind;
    return this.route.wind*(this.night < 3 ? 1 : Math.cos(this.t*1.28));
  }
  get target() {
    if (this.loaded) return this.pickupX;
    return -.25+this.route.swing*Math.sin(this.t*this.route.rate);
  }
  get centered(){return Math.abs(this.x)<=this.route.width;}
  get slow(){return this.vy>=-this.route.safe && Math.abs(this.vx)<=2.35;}
  get beam(){return Math.abs(this.x-this.target)<=1.25;}
  switchTo(phase) {
    this.phase=phase;
    this.t=0;
    this.lift=false;
    if (phase==='shop') {
      this.x=7.25;
      this.h=5.1;
    }
    if (phase==='approach') {
      this.h=6.8;
      this.x=6.45;
      this.vx=this.vy=0;
    }
  }
  retry() {
    if(this.phase==='miss') {
      this.retries++;
      this.switchTo('approach');
    }
  }
  step(dt, steer=0, lift=false) {
    // Never charge the player for a sleeping tab. Substep contacts even on slow GPUs.
    for(let left=Math.min(.1,dt);left>1e-8;left-=1/120) {
      this.advance(Math.min(left,1/120),steer,lift);
    }
  }
  advance(dt, steer, lift) {
    this.time+=dt;
    this.t+=dt;
    if (this.phase==='outbound' && this.t>=1.5) this.switchTo('shop');
    else if(this.phase==='loaded' && this.t>=1.38) this.switchTo('inbound');
    else if(this.phase==='inbound' && this.t>=1.6) this.switchTo('approach');
    else if(this.phase==='parked' && this.t>=1.15) this.switchTo('done');
    if (this.phase==='approach') {
      if (this.auto || steer || lift) this.switchTo('landing');
      else return; // Give the pilot time to read the instruments.
    }
    const shop=this.phase==='shop';
    if (!shop && this.phase!=='landing') return;
    const wind=shop ? 0 : this.wind;
    if (this.auto) {
      const target=shop ? this.target : 0;
      const feed=shop ? this.route.swing*this.route.rate*Math.cos(this.t*this.route.rate) : 0;
      steer=clamp((3.3*(target-this.x)+feed-.3*this.vx-wind/3.4)/5.9,-1,1);
      lift=this.vy < -clamp(this.h*1.4+.6,.82,2.65);
    }
    this.vx+=(20*clamp(steer,-1,1)-3.4*this.vx+wind)*dt;
    this.x+=this.vx*dt;
    const bound=clamp(this.x,shop ? -5.8 : -3.25,7.5);
    if (bound!==this.x) this.vx=0;
    this.x=bound;
    if(shop) {
      this.lock=clamp(this.lock+dt*(this.beam ? 1 : -2),0,.46);
      if(this.lock>=.46) {
        this.pickupX=this.target;
        this.loaded=true;
        this.vx=0;
        this.switchTo('loaded');
      }
      return;
    }
    this.lift=!!lift;
    this.vy+=((lift ? 4.6 : 0)-1.76-.25*this.vy)*dt;
    this.h+=this.vy*dt;
    if(this.h>7.4) {this.h=7.4; this.vy=Math.min(this.vy,0);}
    if(this.h<=0) {
      this.h=0;
      if(this.centered && this.slow) this.switchTo('parked');
      else {
        this.reason=!this.centered ? (this.x>0 ? 'Right of the pad' : 'Left of the pad') :
          Math.abs(this.vx)>2.35 ? 'Too much sideways drift' : 'Coming in too fast';
        this.switchTo('miss');
      }
    }
  }
  snapshot() {
    return {phase:this.phase, auto:this.auto, loaded:this.loaded, lift:this.lift, lock:this.lock/.46,
      centered:this.centered, slow:this.slow, reason:this.reason, side:this.x>0 ? 'left':'right',
      wind:this.wind, speed:-this.vy, height:this.h, horizontal:this.vx, limit:this.route.safe};
  }
}
