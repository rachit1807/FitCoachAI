import {angle, visible, EXERCISES} from './engine';
const mean=xs=>xs.length?xs.reduce((s,v)=>s+v,0)/xs.length:null;
const round=n=>Math.round(n*10)/10;
export function motionFeatures(points,aspect=1){
 if(!points?.length)return null;
 const p=i=>visible(points[i])?{x:points[i].x*aspect,y:points[i].y}:null;
 const sides=[0,1].map(s=>{
   const [sh,e,w,h,k,a,toe]=[11+s,13+s,15+s,23+s,25+s,27+s,31+s].map(p);
   if(!sh||!e||!w||!h)return null;
   const torso=Math.hypot(sh.x-h.x,sh.y-h.y);
   if(torso<.035)return null;
   return {elbow:angle(sh,e,w),knee:angle(h,k,a),hip:angle(sh,h,k),shoulder:angle(h,sh,e),
     body:angle(sh,h,a),ankle:angle(k,a,toe),elevation:Math.atan2(Math.abs(sh.y-h.y),Math.abs(sh.x-h.x))*180/Math.PI,
     wristAbove:(sh.y-w.y)/torso,elbowAbove:(sh.y-e.y)/torso,hipY:h.y,torso,sh,e,w,h,k,a};
 });
 const valid=sides.filter(Boolean);if(!valid.length)return null;
 const get=k=>mean(valid.map(s=>s[k]).filter(Number.isFinite));
 const l=sides[0],r=sides[1],span=l&&r?Math.abs(l.sh.x-r.sh.x)/get('torso'):null;
 const footSpan=l?.a&&r?.a?Math.abs(l.a.x-r.a.x)/Math.max(.035,Math.abs(l.h.x-r.h.x)):null;
 return {sides,front:span!==null&&span>.48,elbow:get('elbow'),knee:get('knee'),hip:get('hip'),shoulder:get('shoulder'),body:get('body'),
   ankle:get('ankle'),torso:get('torso'),elevation:get('elevation'),wristAbove:get('wristAbove'),elbowAbove:get('elbowAbove'),hipY:get('hipY'),
   footSpan,kneeDiff:Number.isFinite(l?.knee)&&Number.isFinite(r?.knee)?Math.abs(l.knee-r.knee):null,
   hipDiff:Number.isFinite(l?.hip)&&Number.isFinite(r?.hip)?Math.abs(l.hip-r.hip):null};
}
const METRIC={squat:'knee',pushup:'elbow',curl:'elbow',pullup:'elbow',shoulder_press:'elbow',lunge:'knee',lateral_raise:'shoulder',front_raise:'shoulder',jumping_jack:'shoulder',situp:'elevation',glute_bridge:'hip',calf_raise:'ankle',deadlift:'hip',tricep_extension:'elbow',knee_raise:'hip'};
export function symmetry(features,exercise){
 const k=METRIC[exercise],l=features?.sides?.[0]?.[k],r=features?.sides?.[1]?.[k];
 if(!Number.isFinite(l)||!Number.isFinite(r))return null;
 return {left:round(l),right:round(r),difference:round(Math.abs(l-r)),alternating:['lunge','knee_raise','curl','front_raise','tricep_extension'].includes(exercise)};
}
const values=(samples,k)=>samples.map(x=>x[k]).filter(Number.isFinite);
function stats(samples,k){const v=values(samples,k);return v.length>=6?{min:Math.min(...v),max:Math.max(...v),mean:mean(v),range:Math.max(...v)-Math.min(...v)}:null;}
export function recognizeExercise(samples){
 if(samples.length<8)return null;
 const e=stats(samples,'elbow'),k=stats(samples,'knee'),h=stats(samples,'hip'),u=stats(samples,'shoulder'),t=stats(samples,'elevation'),w=stats(samples,'wristAbove'),b=stats(samples,'body'),a=stats(samples,'ankle'),feet=stats(samples,'footSpan'),kd=stats(samples,'kneeDiff'),hd=stats(samples,'hipDiff'),y=stats(samples,'hipY');
 if(!e||!u||!t||!w)return null;
 const front=samples.filter(x=>x.front).length>=samples.length*.65;
 const standing=t.mean>=52, horizontal=t.mean<43, bent=e.min<115&&e.max>140, kneeCycle=!!k&&k.min<115&&k.max>145, hipCycle=!!h&&h.min<125&&h.max>150;
 const torso=stats(samples,'torso'),bodyShift=y?y.range/(torso?.mean||.22):null;
 const pressCycle=e.range>=24&&e.min<126&&e.max>130;
 const options=[];
 const add=(id,condition,score)=>{if(condition)options.push({id,score});};
 add('jumping_jack',front&&standing&&u.min<40&&u.max>135&&feet?.min<1.4&&feet?.max>1.8,.94);
 add('pushup',horizontal&&b?.mean>125&&b?.range<50&&e.range>=25&&e.min<125&&e.max>135&&(!k||k.min>115),.94);
 add('squat',standing&&kneeCycle&&h&&h.range>25&&(!kd||kd.max<32)&&w.max<.3,.86);
 add('lunge',standing&&k&&k.min<135&&k.max>150&&kd?.max>35&&w.max<.3,.89);
 add('curl',standing&&bent&&u.max<50&&(!k||k.range<24),.91);
 add('shoulder_press',standing&&pressCycle&&u.min>45&&u.min<145&&u.max>125&&u.range>=22&&w.max>.35&&(bodyShift===null||bodyShift<.36),.94);
 add('pullup',front&&standing&&bent&&w.min>.05&&u.max>135&&bodyShift!==null&&bodyShift>.38&&(!k||k.range<35),.90);
 add('tricep_extension',standing&&bent&&u.min>135&&u.range<40,.92);
 add('lateral_raise',front&&standing&&u.min<40&&u.max>72&&e.min>130&&(!feet||feet.max<1.65),.90);
 add('front_raise',!front&&standing&&u.min<40&&u.max>72&&e.min>130,.86);
 add('situp',t.min<24&&t.max>54&&k&&k.mean<140,.92);
 add('glute_bridge',t.max<48&&hipCycle&&k&&k.mean<145&&k.range<48,.87);
 add('calf_raise',standing&&a?.range>19&&a.min<108&&a.max>115&&k&&k.min>145&&u.max<45,.85);
 add('deadlift',t.min<42&&t.max>65&&hipCycle&&k&&k.min>115&&u.max<45,.90);
 add('knee_raise',standing&&h&&h.range>24&&hd?.max>45&&u.max<55&&k&&k.max>140,.88);
 options.sort((x,y)=>y.score-x.score);
 // Ambiguous motions are not guessed; the user can still choose manually.
 if(!options.length||options[0].score-(options[1]?.score??0)<.045)return null;
 return {...options[0],name:EXERCISES[options[0].id].name};
}
export class MotionRecognizer{
 constructor(){this.samples=[];this.last=0;this.candidate=null;this.streak=0;}
 reset(){this.samples=[];this.last=0;this.candidate=null;this.streak=0;}
 update(features,now){
   if(!features){if(now-this.last>800)this.reset();return null;}
   if(this.last&&now-this.last>800)this.reset();
   if(this.last&&now-this.last<120)return undefined;
   this.last=now;this.samples.push({feature:features,at:now});this.samples=this.samples.filter(s=>now-s.at<=3600);
   if(this.samples.length<8||now-this.samples[0].at<900)return null;
   const recent=this.samples.filter(s=>now-s.at<=1900).map(s=>s.feature);
   let r=recognizeExercise(recent)||recognizeExercise(this.samples.map(s=>s.feature));
   const posture=mean(recent.slice(-3).map(x=>x.elevation).filter(Number.isFinite));
   if(r&&posture!==null&&((r.id==='pushup'&&posture>48)||(r.id==='shoulder_press'&&posture<48)))r=null;
   this.streak=r?.id&&r.id===this.candidate?this.streak+1:r?1:0;this.candidate=r?.id??null;
   return this.streak>=2?r:null;
 }
}
// The gesture is measured independently of exercise landmarks. Legs and hips may be out of frame.
export function gestureFeatures(points,aspect=1){
 if(!points?.length)return null;
 const p=(i,min=.45)=>{const v=points[i];return v&&Number.isFinite(v.x)&&Number.isFinite(v.y)&&(v.visibility??1)>=min&&v.x>=0&&v.x<=1&&v.y>=0&&v.y<=1?{x:v.x*aspect,y:v.y}:null;};
 const l=p(11),r=p(12);if(!l||!r)return null;
 const span=Math.hypot(l.x-r.x,l.y-r.y);
 if(span<.045||Math.abs(l.y-r.y)>span*.65)return null;
 const mid=(l.x+r.x)/2;
 const sides=[0,1].map(i=>{
   const sh=i===0?l:r,op=i===0?r:l,el=p(13+i,.35),hands=[p(15+i,.30),p(17+i,.30),p(19+i,.30),p(21+i,.30)].filter(Boolean);
   if(!hands.length)return null;
   const proximity=Math.min(...hands.map(w=>Math.hypot(w.x-op.x,w.y-op.y)/span));
   // Hands must travel across the chest toward the opposite shoulder, not merely approach their own side.
   const crossed=hands.some(w=>(w.x-mid)*(op.x-mid)>=-span*.08);
   const elbow=el&&p(15+i,.30)?angle(sh,el,p(15+i,.30)):null;
   return {proximity,crossed,elbow};
 });
 return {sides};
}
export function crossedArms(features){
 const [l,r]=features?.sides??[];
 if(!l||!r)return false;
 return l.crossed===true&&r.crossed===true&&l.proximity<.68&&r.proximity<.68&&(l.elbow===null||l.elbow<150)&&(r.elbow===null||r.elbow<150);
}
export const GESTURE_HOLD_MS=450;
export class GestureLatch{
 constructor(){this.since=null;this.last=null;this.fired=false;this.releasedSince=null;this.lastFire=-Infinity;this.progress=0;this.state='ready';}
 update(active,now){
   if(this.last!==null&&now-this.last>550){this.since=null;this.releasedSince=null;}
   this.last=now;
   if(!active){
     this.since=null;this.progress=0;this.releasedSince??=now;
     if(now-this.releasedSince>=250)this.fired=false;
     this.state=this.fired?'release':'ready';return false;
   }
   this.releasedSince=null;
   if(this.fired){this.progress=1;this.state='release';return false;}
   this.since??=now;this.progress=Math.min(1,(now-this.since)/GESTURE_HOLD_MS);this.state='holding';
   if(this.progress>=1&&now-this.lastFire>=900){this.fired=true;this.lastFire=now;this.state='release';return true;}
   return false;
 }
}
export const average=xs=>round(mean(xs.filter(Number.isFinite))??0);
export const measuredAverage=xs=>xs.some(Number.isFinite)?average(xs):null;
export function summarizeTempo(timings){
 return {total:measuredAverage(timings.map(t=>t.total)),outward:measuredAverage(timings.map(t=>t.outward)),return:measuredAverage(timings.map(t=>t.return))};
}
export function validRoutine(name,steps){
 return typeof name==='string'&&name.trim().length>0&&name.trim().length<=60&&Array.isArray(steps)&&steps.length>=1&&steps.length<=12&&steps.every(s=>EXERCISES[s.exercise]&&Number.isInteger(s.sets)&&s.sets>=1&&s.sets<=10&&Number.isInteger(s.target)&&s.target>=1&&s.target<=50&&Number.isInteger(s.rest)&&s.rest>=5&&s.rest<=300);
}
