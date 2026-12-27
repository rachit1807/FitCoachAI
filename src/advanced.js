import {angle, visible, EXERCISES} from './engine';
const mean=xs=>xs.length?xs.reduce((s,v)=>s+v,0)/xs.length:null;
const round=n=>Math.round(n*10)/10;
export function motionFeatures(points,aspect=1){
 if(!points?.length)return null;
 const p=i=>visible(points[i])?{x:points[i].x*aspect,y:points[i].y}:null;
 const sides=[0,1].map(s=>{
   const [sh,e,w,h,k,a,toe]=[11+s,13+s,15+s,23+s,25+s,27+s,31+s].map(p);
   if(!sh||!e||!w||!h||!k||!a)return null;
   const torso=Math.hypot(sh.x-h.x,sh.y-h.y);
   if(torso<.035)return null;
   return {elbow:angle(sh,e,w),knee:angle(h,k,a),hip:angle(sh,h,k),shoulder:angle(h,sh,e),
     body:angle(sh,h,a),ankle:angle(k,a,toe),elevation:Math.atan2(Math.abs(sh.y-h.y),Math.abs(sh.x-h.x))*180/Math.PI,
     wristAbove:(sh.y-w.y)/torso,elbowAbove:(sh.y-e.y)/torso,hipY:h.y,torso,sh,e,w,h,k,a};
 });
 const valid=sides.filter(Boolean);if(!valid.length)return null;
 const get=k=>mean(valid.map(s=>s[k]).filter(Number.isFinite));
 const l=sides[0],r=sides[1],span=l&&r?Math.abs(l.sh.x-r.sh.x)/get('torso'):null;
 const footSpan=l&&r?Math.abs(l.a.x-r.a.x)/Math.max(.035,Math.abs(l.h.x-r.h.x)):null;
 return {sides,front:span!==null&&span>.48,elbow:get('elbow'),knee:get('knee'),hip:get('hip'),shoulder:get('shoulder'),body:get('body'),
   ankle:get('ankle'),elevation:get('elevation'),wristAbove:get('wristAbove'),elbowAbove:get('elbowAbove'),hipY:get('hipY'),
   footSpan,kneeDiff:l&&r?Math.abs(l.knee-r.knee):null,
   hipDiff:l&&r?Math.abs(l.hip-r.hip):null};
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
 if(!e||!k||!h||!u||!t||!w)return null;
 const front=samples.filter(x=>x.front).length>=samples.length*.65;
 const standing=t.mean>=55, horizontal=t.mean<38, bent=e.min<110&&e.max>145, kneeCycle=k.min<115&&k.max>145, hipCycle=h.min<125&&h.max>150;
 const options=[];
 const add=(id,condition,score)=>{if(condition)options.push({id,score});};
 add('jumping_jack',front&&standing&&u.min<40&&u.max>135&&feet?.min<1.4&&feet?.max>1.8,.94);
 add('pushup',horizontal&&b?.mean>135&&b?.range<45&&bent&&k.min>130,.90);
 add('squat',standing&&kneeCycle&&h.range>25&&(!kd||kd.max<32)&&w.max<.3,.86);
 add('lunge',standing&&k.min<135&&k.max>150&&kd?.max>35&&w.max<.3,.89);
 add('curl',standing&&bent&&u.max<45&&k.range<24,.91);
 add('shoulder_press',front&&standing&&bent&&u.min>55&&u.min<135&&u.max>140&&w.max>.45&&(!y||y.range<.075),.88);
 add('pullup',front&&standing&&bent&&w.min>.05&&u.max>135&&y?.range>.085&&k.range<35,.90);
 add('tricep_extension',standing&&bent&&u.min>135&&u.range<40,.92);
 add('lateral_raise',front&&standing&&u.min<40&&u.max>72&&e.min>130&&(!feet||feet.max<1.65),.90);
 add('front_raise',!front&&standing&&u.min<40&&u.max>72&&e.min>130,.86);
 add('situp',t.min<24&&t.max>54&&k.mean<140,.92);
 add('glute_bridge',t.max<48&&hipCycle&&k.mean<145&&k.range<48,.87);
 add('calf_raise',standing&&a?.range>19&&a.min<108&&a.max>115&&k.min>145&&u.max<45,.85);
 add('deadlift',t.min<42&&t.max>65&&hipCycle&&k.min>115&&u.max<45,.90);
 add('knee_raise',standing&&h.range>24&&hd?.max>45&&u.max<55&&k.max>140,.88);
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
   if(this.last&&now-this.last<180)return undefined;
   this.last=now;this.samples.push({feature:features,at:now});this.samples=this.samples.filter(s=>now-s.at<=4500);
   if(this.samples.length<8||now-this.samples[0].at<1500)return null;
   const r=recognizeExercise(this.samples.map(s=>s.feature));
   this.streak=r?.id&&r.id===this.candidate?this.streak+1:r?1:0;this.candidate=r?.id??null;
   return this.streak>=3?r:null;
 }
}
// Distinct deliberate gesture: crossed wrists near opposite shoulders.
export function crossedArms(features){
 const [l,r]=features?.sides??[];
 if(!l||!r||!features.front||l.elbow>120||r.elbow>120)return false;
 const scale=(l.torso+r.torso)/2,dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)/scale;
 return dist(l.w,r.sh)<.42&&dist(r.w,l.sh)<.42;
}
export class GestureLatch{
 constructor(){this.since=null;this.last=null;this.fired=false;this.releasedSince=null;this.lastFire=-Infinity;}
 update(active,now){
   if(this.last!==null&&now-this.last>500){this.since=null;this.releasedSince=null;}
   this.last=now;
   if(!active){this.since=null;this.releasedSince??=now;if(now-this.releasedSince>=500)this.fired=false;return false;}
   this.releasedSince=null;this.since??=now;
   if(!this.fired&&now-this.since>=1300&&now-this.lastFire>=2500){this.fired=true;this.lastFire=now;return true;}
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
