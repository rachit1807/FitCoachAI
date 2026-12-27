import {describe,it,expect} from 'vitest';
import {angle,RepCounter,assessPose,accuracy,EXERCISES} from './engine';
describe('geometry',()=>{
 it('calculates right and straight angles',()=>{expect(angle({x:1,y:0},{x:0,y:0},{x:0,y:1})).toBeCloseTo(90);expect(angle({x:1,y:0},{x:0,y:0},{x:-1,y:0})).toBeCloseTo(180);});
 it('rejects degenerate geometry',()=>expect(angle({x:0,y:0},{x:0,y:0},{x:0,y:1})).toBeNull());
 it('pauses for missing landmarks',()=>expect(assessPose([], 'squat').ready).toBe(false));
 it('checks complete visible body',()=>{const p=Array.from({length:33},()=>({x:.5,y:.5,visibility:0}));expect(assessPose(p,'curl').ready).toBe(false);});
});
describe('rep state machines',()=>{
 for(const exercise of Object.keys(EXERCISES)){
  it('counts complete '+exercise+' cycles once, with scores',()=>{
    const c=new RepCounter(exercise);let time=0;const hold=(a,n=15,score=90)=>{for(let i=0;i<n;i++)c.update(a,score,time+=70);};
    hold(175);hold(40);hold(175);expect(c.reps).toBe(1);expect(c.scores).toEqual([90]);hold(175);expect(c.reps).toBe(1);hold(40);hold(175);expect(c.reps).toBe(2);
  });
  it('rejects partial, noisy, and interrupted '+exercise+' movements',()=>{
    const c=new RepCounter(exercise);let t=0;const feed=(a,n)=>{for(let i=0;i<n;i++)c.update(a,100,t+=70);};
    feed(175,15);feed(120,20);feed(175,15);expect(c.reps).toBe(0);
    feed(40,1);feed(175,15);expect(c.reps).toBe(0);
    feed(40,15);c.invalidate();feed(175,15);expect(c.reps).toBe(0);
  });
 }
 it('does not count initial contracted position',()=>{let t=0;const c=new RepCounter('squat');for(const a of [...Array(15).fill(50),...Array(15).fill(175)])c.update(a,100,t+=60);expect(c.reps).toBe(0);});
});
describe('accuracy',()=>{it('compares actual and detected',()=>{expect(accuracy(10,8)).toEqual({error:2,percent:80});expect(accuracy(0,0).percent).toBe(100);expect(accuracy(0,1).percent).toBe(0);expect(accuracy(1,9).percent).toBe(0);expect(accuracy(-1,0)).toBeNull();});});
