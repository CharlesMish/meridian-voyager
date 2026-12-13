// The outbound orbit is parked while the pilot handles pickup and docking.
// Width is the permitted distance from the pad center at touchdown.
export const routes = [
  { name:'Counter service', swing:0,   rate:0,    wind:0,   width:1.85, safe:2.35, drift:2.35, travel:0,   frequency:0 },
  { name:'Slow carousel',   swing:1.3, rate:.78,  wind:0,   width:1.75, safe:2.25, drift:2.1,  travel:0,   frequency:0 },
  { name:'Crosswind',       swing:2.2, rate:.9,   wind:1.3, width:1.65, safe:2.15, drift:1.9,  travel:0,   frequency:0 },
  { name:'Changing winds',  swing:2.8, rate:1.12, wind:2.3, width:1.55, safe:2.05, drift:1.75, travel:0,   frequency:0 },
  { name:'Midnight shift',  swing:3.6, rate:1.2,  wind:3.1, width:1.45, safe:1.95, drift:1.6,  travel:0,   frequency:0 },
  { name:'Drifting diner',  swing:2.7, rate:1.08, wind:0,   width:1.55, safe:2.1,  drift:1.7,  travel:1.5, frequency:.84 },
  { name:'Westbound',       swing:3.5, rate:1.14, wind:1.8, width:1.5,  safe:2,    drift:1.6,  travel:1.8, frequency:.97 },
  { name:'Last call',       swing:3.7, rate:1.23, wind:2.5, width:1.45, safe:1.95, drift:1.5,  travel:1.9, frequency:1.22 },
];
export const tunnelSeconds=2.85;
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
    this.pickupX=this.railTime=this.dockTime=0;
    this.lift=false;
    this.reason='';
  }
  // Cargo is aboard before leaving the market. Only change the sky
  // under cover of the return tunnel, including on landing retries.
  get homeSky() {
    return this.loaded && this.phase !== 'loaded';
  }
  get wind() {
    return this.route.wind*(this.night < 3 ? 1 : Math.cos(this.dockTime*1.28));
  }
  get target() {
    if (this.loaded) return this.pickupX;
    return -.25+this.route.swing*Math.sin(this.railTime*this.route.rate);
  }
  get padPhase(){ return this.night===7 ? 2.06 : this.night===6 ? -.67 : 0; }
  get pad() {
    return this.route.travel*Math.sin(this.dockTime*this.route.frequency+this.padPhase);
  }
  get padV() {
    return this.route.travel*this.route.frequency*Math.cos(this.dockTime*this.route.frequency+this.padPhase);
  }
  get dx() {return this.x-this.pad;}
  get slip() {return this.vx-this.padV;}
  get centered(){return Math.abs(this.dx)<=this.route.width;}
  get slow(){return this.vy>=-this.route.safe && Math.abs(this.slip)<=this.route.drift;}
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
      this.vx=this.vy=this.dockTime=0;
    }
  }
  retry() {
    if(this.phase==='miss') {
      this.retries++;
      this.switchTo('approach');
    }
  }
  step(dt, steer=0, lift=false) {
    // Substep contacts even on slow GPUs.
    for(let left=Math.min(.1,dt);left>1e-8;left-=1/120) {
      this.advance(Math.min(left,1/120),steer,lift);
    }
  }
  advance(dt, steer, lift) {
    this.time+=dt;
    this.t+=dt;
    if (this.phase==='outbound' && this.t>=tunnelSeconds) this.switchTo('shop');
    else if(this.phase==='loaded' && this.t>=1.1) this.switchTo('inbound');
    else if(this.phase==='inbound' && this.t>=tunnelSeconds) this.switchTo('approach');
    else if(this.phase==='parked' && this.t>=1.15) this.switchTo('done');
    if (this.phase==='approach') {
      if (this.auto || steer || lift) this.switchTo('landing');
      else return;
    }
    const shop=this.phase==='shop';
    if (!shop && this.phase!=='landing') return;
    // The trolley slows as the winch takes the weight. A slip pauses the
    // hoist without resetting the pickup. A released line pays out gently.
    const railSpeed=1-.93*Math.min(1,this.lock*3.4);
    if(shop) this.railTime+=dt*railSpeed;
    else this.dockTime+=dt;
    const wind=shop ? 0 : this.wind;
    const drag=shop ? 3.4 : 3.4-.165*this.night;
    if (this.auto) {
      const goal=shop ? this.target : this.pad;
      const feed=shop ? railSpeed*this.route.swing*this.route.rate*Math.cos(this.railTime*this.route.rate) : this.padV;
      const accel=shop ? 0 : -this.pad*this.route.frequency**2;
      steer=clamp(((goal-this.x)*13.2+feed*drag+(feed-this.vx)*2.5+accel-wind)/(5.9*drag),-1,1);
      lift=shop || this.vy < -clamp(this.h*1.4+.6,.82,2.65);
    }
    this.vx+=(drag*(5.9*clamp(steer,-1,1)-this.vx)+wind)*dt;
    this.x+=this.vx*dt;
    const bound=clamp(this.x,shop ? -5.8 : -4.45,7.5);
    if (bound!==this.x) this.vx=0;
    this.x=bound;
    this.lift=!!lift;
    if(shop) {
      this.lock=clamp(this.lock+dt*(lift ? (this.beam ? 1/(1.13+this.night*.05) : 0) : -.18),0,1);
      if(this.lock>=1) {
        this.pickupX=this.target;
        this.loaded=true;
        this.vx=0;
        this.switchTo('loaded');
      }
      return;
    }
    this.vy+=((lift ? 4.6 : 0)-1.76-.25*this.vy)*dt;
    this.h+=this.vy*dt;
    if(this.h>7.4) {this.h=7.4; this.vy=Math.min(this.vy,0);}
    if(this.h<=0) {
      this.h=0;
      if(this.centered && this.slow) this.switchTo('parked');
      else {
        this.reason=!this.centered ? (this.dx>0 ? 'Right of the pad' : 'Left of the pad') :
          Math.abs(this.slip)>this.route.drift ? 'Too much sideways drift' : 'Coming in too fast';
        this.switchTo('miss');
      }
    }
  }
  snapshot() {
    return {phase:this.phase, auto:this.auto, loaded:this.loaded, lift:this.lift, lock:this.lock,
      beam:this.beam, tinSide:this.x>this.target ? 'left':'right', offset:this.dx,
      centered:this.centered, slow:this.slow, reason:this.reason, side:this.dx>0 ? 'left':'right',
      wind:this.wind, speed:-this.vy, height:this.h, horizontal:this.slip, limit:this.route.safe,
      driftLimit:this.route.drift, mobile:!!this.route.travel};
  }
}
