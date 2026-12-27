const ex=(name,category,description,joints,low,high,start,cue,view,position)=>({name,category,description,joints,low,high,start,cue,view,position});
export const EXERCISES = {
  squat: ex('Squat','Lower body','Quads · glutes','Knee angle',100,160,'high','Lower into the squat','Side view','Start standing with your legs extended.'),
  pushup: ex('Push-up','Upper body','Chest · triceps','Elbow angle',95,155,'high','Lower your chest','Side view','Start at the top of a push-up.'),
  curl: ex('Bicep curl','Upper body','Biceps','Elbow angle',65,150,'high','Curl higher','Side view','Start with your arm lowered and extended.'),
  pullup: ex('Pull-up','Upper body','Back · biceps','Elbow angle',100,155,'high','Pull upward','Front view','Start hanging from a secure bar with extended arms.'),
  shoulder_press: ex('Shoulder press','Upper body','Shoulders · triceps','Elbow angle',105,155,'low','Press overhead','Front view','Start with hands near shoulder height and elbows bent.'),
  lunge: ex('Lunge','Lower body','Quads · glutes','Knee angle',105,155,'high','Lower into the lunge','Side view','Start standing; use the leg closest to the camera as your lead leg.'),
  lateral_raise: ex('Lateral raise','Upper body','Side deltoids','Shoulder angle',25,80,'low','Raise your arms sideways','Front view','Start with your arms resting at your sides.'),
  front_raise: ex('Front raise','Upper body','Front deltoids','Shoulder angle',25,80,'low','Raise your arm forward','Side view','Start with your arm resting at your side.'),
  jumping_jack: ex('Jumping jack','Cardio','Full body','Arm opening',30,145,'low','Open arms and legs together','Front view','Start with feet together and arms at your sides.'),
  situp: ex('Sit-up','Core','Abdominals','Torso elevation',20,55,'low','Lift your torso','Side view','Start lying back with knees comfortably bent.'),
  glute_bridge: ex('Glute bridge','Lower body','Glutes · hamstrings','Hip angle',120,160,'low','Lift your hips','Side view','Start on your back, knees bent and hips lowered.'),
  calf_raise: ex('Calf raise','Lower body','Calves','Ankle angle',100,120,'low','Raise your heels','Side view','Start standing with heels on the floor; keep your feet visible.'),
  deadlift: ex('Deadlift','Lower body','Posterior chain','Hip angle',115,160,'high','Hinge at your hips','Side view','Start standing; practice the movement without added weight first.'),
  tricep_extension: ex('Overhead triceps extension','Upper body','Triceps','Elbow angle',90,155,'high','Bend your elbows','Side view','Start with your arm extended overhead.'),
  knee_raise: ex('Standing knee raise','Core','Hip flexors · core','Hip angle',110,155,'high','Lift your knee','Side view','Start upright; lift the leg closest to the camera.')
};
export function angle(a,b,c) {
  if(!a||!b||!c)return null;
  const u=[a.x-b.x,a.y-b.y],v=[c.x-b.x,c.y-b.y];
  const n=Math.hypot(...u)*Math.hypot(...v);
  if(n<1e-8)return null;
  return Math.acos(Math.max(-1,Math.min(1,(u[0]*v[0]+u[1]*v[1])/n)))*180/Math.PI;
}
export function visible(p){return !!p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&(p.visibility??1)>=.60&&p.x>.015&&p.x<.985&&p.y>.015&&p.y<.985;}
const avg=(...values)=>values.every(Number.isFinite)?values.reduce((a,b)=>a+b,0)/values.length:null;
const tilt=(a,b)=>Math.atan2(Math.abs(a.x-b.x),Math.abs(a.y-b.y))*180/Math.PI;
export function assessPose(points, exercise, aspect=1, preferredSide=null) {
  if(!EXERCISES[exercise])return {ready:false,feedback:'Select an exercise'};
  if(!points?.length)return {ready:false,feedback:'Step inside the frame'};
  const side=(s)=>[11+s,13+s,15+s,23+s,25+s,27+s,...(exercise==='calf_raise'?[29+s,31+s]:[])];
  const quality=(s)=>side(s).reduce((sum,id)=>sum+(visible(points[id])?(points[id].visibility??1):0),0);
  const bilateral=['pullup','shoulder_press','lateral_raise','jumping_jack'].includes(exercise);
  const preferred=preferredSide==='left'?0:preferredSide==='right'?1:null;
  const chosen=preferred!==null&&side(preferred).every(id=>visible(points[id]))?preferred:quality(0)>=quality(1)?0:1;
  const ids=bilateral?[...side(0),...side(1)]:side(chosen);
  if(!ids.every(id=>visible(points[id]))||!visible(points[0]))return {ready:false,feedback:'Move back until your full body is visible'};
  const p=(i)=>({...points[i],x:points[i].x*aspect});
  const joints=(s)=>[11+s,13+s,15+s,23+s,25+s,27+s].map(p);
  const [shoulder,elbow,wrist,hip,knee,ankle]=joints(chosen);
  const elbowAngle=angle(shoulder,elbow,wrist),kneeAngle=angle(hip,knee,ankle),hipAngle=angle(shoulder,hip,knee),upper=angle(hip,shoulder,elbow),body=angle(shoulder,hip,ankle);
  if([elbowAngle,kneeAngle,hipAngle,upper,body].some(a=>a===null))return {ready:false,feedback:'Adjust your position'};
  let joint=null,feedback='Good position',score=100;
  const penalize=(msg,amount)=>{if(amount>0){feedback=msg;score-=Math.min(50,amount);}};
  const torsoTilt=tilt(shoulder,hip);
  const arms=bilateral?[0,1].map(s=>{const [sh,e,w,h]=joints(s);return {sh,e,w,h,upper:angle(h,sh,e),elbow:angle(sh,e,w)};}):[];
  const armAvg=bilateral?avg(...arms.map(a=>a.upper)):null,elbowAvg=bilateral?avg(...arms.map(a=>a.elbow)):null;
  if(bilateral&&(armAvg===null||elbowAvg===null))return {ready:false,feedback:'Keep both arms in view'};
  switch(exercise){
    case 'squat':
      joint=kneeAngle;if(torsoTilt>55)penalize('Keep your chest lifted',(torsoTilt-45)*1.4);break;
    case 'pushup':
      joint=elbowAngle;if(body<155)penalize('Keep your body in a straight line',(155-body)*1.6);break;
    case 'curl':
      joint=elbowAngle;if(upper>28)penalize('Keep your elbow near your side',(upper-20)*1.4);break;
    case 'pullup':
      joint=elbowAvg;
      if(arms.some(a=>a.w.y>a.sh.y+.03))return {ready:false,feedback:'Keep both hands above your shoulders on the bar'};
      if(Math.abs(arms[0].elbow-arms[1].elbow)>25)penalize('Keep both arms moving together',Math.abs(arms[0].elbow-arms[1].elbow)-15);
      break;
    case 'shoulder_press':
      joint=elbowAvg;
      if(armAvg<65)return {ready:false,feedback:'Bring both elbows up to the pressing position'};
      if(joint>=155&&armAvg<140)joint=130; // straight arms in front do not complete an overhead press
      if(Math.abs(arms[0].elbow-arms[1].elbow)>25)penalize('Press both arms evenly',Math.abs(arms[0].elbow-arms[1].elbow)-15);
      break;
    case 'lunge':
      joint=kneeAngle;if(torsoTilt>38)penalize('Keep your torso upright',(torsoTilt-30)*1.2);break;
    case 'lateral_raise':
      joint=armAvg;
      if(Math.min(...arms.map(a=>a.elbow))<135)penalize('Keep a slight elbow bend',135-Math.min(...arms.map(a=>a.elbow)));
      if(Math.abs(arms[0].upper-arms[1].upper)>25)penalize('Raise both arms evenly',Math.abs(arms[0].upper-arms[1].upper)-15);
      break;
    case 'front_raise':
      joint=upper;if(elbowAngle<135)penalize('Keep a slight elbow bend',135-elbowAngle);break;
    case 'jumping_jack': {
      const l=p(27),r=p(28),lh=p(23),rh=p(24);
      const hipWidth=Math.hypot(lh.x-rh.x,lh.y-rh.y);
      if(hipWidth<.035)return {ready:false,feedback:'Face the camera directly'};
      const spread=Math.abs(l.x-r.x)/hipWidth;
      joint=armAvg;
      if(armAvg>=145&&spread<1.75){joint=100;penalize('Open your feet with your arms',30);}
      if(armAvg<=30&&spread>1.35){joint=80;penalize('Bring your feet together',25);}
      break;
    }
    case 'situp':
      joint=Math.max(0,90-torsoTilt);if(kneeAngle>155)penalize('Keep your knees comfortably bent',25);break;
    case 'glute_bridge':
      joint=hipAngle;if(kneeAngle>155)penalize('Keep your knees bent',30);break;
    case 'calf_raise':
      joint=angle(knee,ankle,p(31+chosen));if(torsoTilt>25||kneeAngle<145)penalize('Keep your torso upright and legs extended',30);break;
    case 'deadlift':
      joint=hipAngle;if(kneeAngle<105)penalize('Focus on a controlled hip hinge',25);break;
    case 'tricep_extension':
      joint=elbowAngle;if(upper<130)return {ready:false,feedback:'Position your upper arm overhead'};
      if(upper<155)penalize('Keep your upper arm steady',155-upper);break;
    case 'knee_raise':
      joint=hipAngle;if(torsoTilt>30)penalize('Keep your torso upright',torsoTilt-20);break;
  }
  if(!Number.isFinite(joint))return {ready:false,feedback:'Adjust your position'};
  return {ready:true,angle:joint,score:Math.round(Math.max(0,score)),feedback,side:bilateral?'both':chosen===0?'left':'right'};
}
export class RepCounter {
  constructor(exercise){this.config=EXERCISES[exercise];if(!this.config)throw Error('Unknown exercise');this.reset();}
  reset(){this.reps=0;this.phase='waiting';this.filtered=null;this.candidate=null;this.frames=0;this.lastRep=-Infinity;this.startedAt=0;this.scores=[];this.timings=[];this.motionAt=null;this.activeScores=[];this.side=null;}
  invalidate(){this.phase='waiting';this.filtered=null;this.frames=0;this.candidate=null;this.activeScores=[];this.motionAt=null;this.side=null;}
  update(a,form=100,time=performance.now(),side=null){
    if(!Number.isFinite(a)){this.invalidate();return this.snapshot();}
    if(side&&this.side&&side!==this.side)this.invalidate();
    this.side=side;
    this.filtered=this.filtered===null?a:.45*a+.55*this.filtered;
    const value=this.filtered,{low,high,start}=this.config;
    const zone=value<=low?'low':value>=high?'high':'middle', target=start==='high'?'low':'high';
    if(zone===this.candidate)this.frames++;else{this.candidate=zone;this.frames=1;}
    if(this.phase==='active')this.activeScores.push(form);
    if(this.phase==='waiting'&&zone===start&&this.frames>=3){this.phase='ready';this.activeScores=[];this.motionAt=null;}
    else if(this.phase==='ready'){
      if(zone==='middle'||zone===target){this.motionAt??=time;this.activeScores.push(form);}
      if(zone===target&&this.frames>=3){this.phase='active';this.startedAt=time;}
      else if(zone===start&&this.frames>=3){this.activeScores=[];this.motionAt=null;}
    }else if(this.phase==='active'&&zone===start&&this.frames>=3&&time-this.startedAt>=180&&time-this.lastRep>=600){
      this.reps++;this.lastRep=time;this.phase='ready';
      const average=this.activeScores.reduce((s,x)=>s+x,0)/Math.max(1,this.activeScores.length);
      this.scores.push(Math.round(Math.max(0,Math.min(100,average))));
      const began=this.motionAt??this.startedAt;this.timings.push({total:Math.round((time-began))/1000,outward:Math.round((this.startedAt-began))/1000,return:Math.round(time-this.startedAt)/1000});this.motionAt=null;this.activeScores=[];
    }
    return this.snapshot();
  }
  snapshot(){return {reps:this.reps,phase:this.phase,angle:this.filtered===null?null:Math.round(this.filtered),scores:[...this.scores],timings:[...this.timings]};}
}
export function accuracy(actual,detected){
  if(!Number.isInteger(actual)||actual<0||!Number.isInteger(detected)||detected<0)return null;
  const error=Math.abs(actual-detected);
  return {error,percent:actual===0?(detected===0?100:0):Math.max(0,100-error/actual*100)};
}
