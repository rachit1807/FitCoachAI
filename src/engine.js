export const EXERCISES = {
  squat: { name:'Squat', description:'Lower body · legs & core', low:100, high:160, direction:'low', cue:'Go lower', joints:'Knee angle' },
  pushup: { name:'Push-up', description:'Upper body · chest & core', low:95, high:155, direction:'low', cue:'Go lower', joints:'Elbow angle' },
  curl: { name:'Bicep curl', description:'Upper body · biceps', low:65, high:150, direction:'high', cue:'Curl a little higher', joints:'Elbow angle' }
};
export function angle(a,b,c) {
  const u=[a.x-b.x,a.y-b.y], v=[c.x-b.x,c.y-b.y];
  const n=Math.hypot(...u)*Math.hypot(...v);
  if(n<1e-8) return null;
  return Math.acos(Math.max(-1,Math.min(1,(u[0]*v[0]+u[1]*v[1])/n)))*180/Math.PI;
}
export function visible(p) { return !!p && (p.visibility??1)>=.60 && p.x>.015 && p.x<.985 && p.y>.015 && p.y<.985; }
export function assessPose(points, exercise, aspect=1) {
  const indices=[11,13,15,23,25,27,12,14,16,24,26,28];
  if(!points || !points.length) return {ready:false,feedback:'Step inside the frame'};
  const side=(s)=>[11+s,13+s,15+s,23+s,25+s,27+s];
  const quality=(s)=>side(s).reduce((sum,id)=>sum+(visible(points[id])?(points[id].visibility??1):0),0);
  const ids=side(quality(0)>=quality(1)?0:1);
  if(!ids.every(id=>visible(points[id])) || !visible(points[0])) return {ready:false,feedback:'Move back until your full body is visible'};
  const [shoulder,elbow,wrist,hip,knee,ankle]=ids.map(id=>({...points[id],x:points[id].x*aspect}));
  const isSquat=exercise==='squat', isCurl=exercise==='curl';
  const joint=isSquat?angle(hip,knee,ankle):angle(shoulder,elbow,wrist);
  const trunk=angle(shoulder,hip,knee);
  const body=angle(shoulder,hip,ankle);
  const upper=angle(hip,shoulder,elbow);
  const tilt=Math.atan2(Math.abs(shoulder.x-hip.x),Math.abs(shoulder.y-hip.y))*180/Math.PI;
  if([joint,trunk,body,upper].some(v=>v===null)) return {ready:false,feedback:'Adjust your position'};
  // Camera-facing ambiguity is reduced when the user follows the side-view guidance.
  let feedback='Good position', score=100;
  if(isSquat && tilt>55){feedback='Keep your chest lifted';score-=Math.min(40,(tilt-45)*1.4);}
  if(exercise==='pushup' && body<155){feedback='Keep your body in a straight line';score-=Math.min(50,(155-body)*1.6);}
  if(isCurl && upper>28){feedback='Keep your elbows close to your sides';score-=Math.min(45,(upper-20)*1.4);}
  return {ready:true,angle:joint,score:Math.round(Math.max(0,score)),feedback,side:ids[0]===11?'left':'right'};
}
export class RepCounter {
  constructor(exercise) { this.config=EXERCISES[exercise]; if(!this.config)throw Error('Unknown exercise');this.reset(); }
  reset(){this.reps=0;this.phase='waiting';this.filtered=null;this.candidate=null;this.frames=0;this.lastRep=-Infinity;this.startedAt=0;this.scores=[];this.activeScores=[];this.min=180;this.max=0;}
  invalidate(){this.phase='waiting';this.filtered=null;this.frames=0;this.candidate=null;this.activeScores=[];this.min=180;this.max=0;}
  update(a, form=100, time=performance.now()){
    if(!Number.isFinite(a)){this.invalidate();return this.snapshot();}
    this.filtered=this.filtered===null?a:0.45*a+0.55*this.filtered;
    const value=this.filtered, {low,high}=this.config;
    const zone=value<=low?'contracted':value>=high?'extended':'middle';
    if(zone===this.candidate)this.frames++;else{this.candidate=zone;this.frames=1;}
    if(this.phase==='ready'||this.phase==='active'){this.min=Math.min(this.min,value);this.max=Math.max(this.max,value);}
    if(this.phase==='active')this.activeScores.push(form);
    if(this.phase==='waiting'&&zone==='extended'&&this.frames>=3){this.phase='ready';this.min=value;this.max=value;}
    else if(this.phase==='ready'&&zone==='contracted'&&this.frames>=3){this.phase='active';this.startedAt=time;this.activeScores=[form];}
    else if(this.phase==='active'&&zone==='extended'&&this.frames>=3&&time-this.startedAt>=180&&time-this.lastRep>=600){
      this.reps++;this.lastRep=time;this.phase='ready';
      const average=this.activeScores.reduce((s,x)=>s+x,0)/Math.max(1,this.activeScores.length);
      this.scores.push(Math.round(Math.max(0,Math.min(100,average))));this.activeScores=[];this.min=value;this.max=value;
    }
    return this.snapshot();
  }
  snapshot(){return {reps:this.reps,phase:this.phase,angle:this.filtered===null?null:Math.round(this.filtered),scores:[...this.scores]};}
}
export function accuracy(actual, detected){
  if(!Number.isInteger(actual)||actual<0||!Number.isInteger(detected)||detected<0)return null;
  const error=Math.abs(actual-detected);
  return {error,percent:actual===0?(detected===0?100:0):Math.max(0,100-error/actual*100)};
}
