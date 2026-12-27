import {describe,it,expect} from 'vitest';
import {angle,RepCounter,assessPose,accuracy,EXERCISES} from './engine';
describe('geometry',()=>{
 it('calculates right and straight angles',()=>{expect(angle({x:1,y:0},{x:0,y:0},{x:0,y:1})).toBeCloseTo(90);expect(angle({x:1,y:0},{x:0,y:0},{x:-1,y:0})).toBeCloseTo(180);});
 it('rejects degenerate geometry',()=>expect(angle({x:0,y:0},{x:0,y:0},{x:0,y:1})).toBeNull());
 it('pauses for missing landmarks',()=>expect(assessPose([], 'squat').ready).toBe(false));
 it('checks complete visible body',()=>{const p=Array.from({length:33},()=>({x:.5,y:.5,visibility:0}));expect(assessPose(p,'curl').ready).toBe(false);});
});
function standing(){
 const p=Array.from({length:33},()=>({x:.5,y:.5,visibility:1}));p[0]={x:.5,y:.1,visibility:1};
 for(const s of [0,1]){
  const x=s===0?.4:.6;
  [[11,x,.2],[13,x,.33],[15,x,.44],[23,x,.48],[25,x,.67],[27,x,.87],[29,x,.9],[31,x+.05,.92]].forEach(([i,a,b])=>{p[i+s]={x:a,y:b,visibility:1};});
 }
 return p;
}
describe('exercise-specific landmarks',()=>{
 it('measures standing and bent arm positions',()=>{const p=standing();expect(assessPose(p,'curl').angle).toBeCloseTo(180);p[15]={x:.5,y:.23,visibility:1};expect(assessPose(p,'curl').angle).toBeLessThan(65);});
 it('uses both arms for lateral raises',()=>{const p=standing();expect(assessPose(p,'lateral_raise').angle).toBeCloseTo(0);p[13]={x:.25,y:.2,visibility:1};p[15]={x:.1,y:.2,visibility:1};p[14]={x:.75,y:.2,visibility:1};p[16]={x:.9,y:.2,visibility:1};expect(assessPose(p,'lateral_raise').angle).toBeCloseTo(90);p[14].visibility=0;expect(assessPose(p,'lateral_raise').ready).toBe(false);});
 it('does not count an overhead-only jumping jack',()=>{const p=standing();expect(assessPose(p,'jumping_jack').angle).toBeCloseTo(0);p[13]={x:.4,y:.13,visibility:1};p[15]={x:.4,y:.04,visibility:1};p[14]={x:.6,y:.13,visibility:1};p[16]={x:.6,y:.04,visibility:1};expect(assessPose(p,'jumping_jack').angle).toBeLessThan(145);p[27].x=.2;p[28].x=.8;expect(assessPose(p,'jumping_jack').angle).toBeGreaterThanOrEqual(145);});
 it('requires visible foot landmarks for calf raises',()=>{const p=standing();p[31].visibility=p[32].visibility=0;expect(assessPose(p,'calf_raise').ready).toBe(false);});
 it('keeps preferred side when visible and switches after loss',()=>{const p=standing();expect(assessPose(p,'lunge',1,'right').side).toBe('right');p[26].visibility=0;expect(assessPose(p,'lunge',1,'right').side).toBe('left');});
 it('rejects a shoulder press starting with arms lowered',()=>expect(assessPose(standing(),'shoulder_press').ready).toBe(false));
 it('requires a bar-height arm position for pull-ups',()=>expect(assessPose(standing(),'pullup').ready).toBe(false));
});
describe('rep state machines',()=>{
 for(const [exercise,config] of Object.entries(EXERCISES)){
  const start=config.start==='high'?Math.min(180,config.high+20):Math.max(0,config.low-20);
  const target=config.start==='high'?Math.max(0,config.low-20):Math.min(180,config.high+20);
  const middle=(config.low+config.high)/2;
  it('counts complete '+exercise+' cycles once, with scores',()=>{
    const c=new RepCounter(exercise);let time=0;const hold=(a,n=15,score=90)=>{for(let i=0;i<n;i++)c.update(a,score,time+=70);};
    hold(start);hold(target);hold(start);expect(c.reps).toBe(1);expect(c.scores).toEqual([90]);hold(start);expect(c.reps).toBe(1);hold(target);hold(start);expect(c.reps).toBe(2);
  });
  it('rejects partial, noisy, and interrupted '+exercise+' movements',()=>{
    const c=new RepCounter(exercise);let t=0;const feed=(a,n)=>{for(let i=0;i<n;i++)c.update(a,100,t+=70);};
    feed(start,15);feed(middle,20);feed(start,15);expect(c.reps).toBe(0);
    feed(target,1);feed(start,15);expect(c.reps).toBe(0);
    feed(target,15);c.invalidate();feed(start,15);expect(c.reps).toBe(0);
  });
  it('does not count a rep from the wrong starting position for '+exercise,()=>{
    let t=0;const c=new RepCounter(exercise);for(const a of [...Array(15).fill(target),...Array(15).fill(start)])c.update(a,100,t+=60);expect(c.reps).toBe(0);
  });
 }
 it('discards a cycle when tracked side changes',()=>{const c=new RepCounter('lunge');let t=0;for(let i=0;i<20;i++)c.update(175,100,t+=70,'left');for(let i=0;i<20;i++)c.update(60,100,t+=70,'left');for(let i=0;i<20;i++)c.update(175,100,t+=70,'right');expect(c.reps).toBe(0);});
});
describe('accuracy',()=>{it('compares actual and detected',()=>{expect(accuracy(10,8)).toEqual({error:2,percent:80});expect(accuracy(0,0).percent).toBe(100);expect(accuracy(0,1).percent).toBe(0);expect(accuracy(1,9).percent).toBe(0);expect(accuracy(-1,0)).toBeNull();});});
