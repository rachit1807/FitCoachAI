import {describe,it,expect} from 'vitest';
import {motionFeatures,symmetry,recognizeExercise,MotionRecognizer,GestureLatch,validRoutine,summarizeTempo,crossedArms,gestureFeatures,GESTURE_HOLD_MS} from './advanced';
import {RepCounter,EXERCISES} from './engine';
import {makeReport,reportLines} from './report';
const standing=()=>({front:true,elbow:175,knee:175,hip:175,shoulder:8,body:175,elevation:85,wristAbove:-.5,elbowAbove:-.5,hipY:.5,footSpan:1,kneeDiff:3,hipDiff:3,ankle:95});
const sequence=(a,b)=>Array.from({length:12},(_,i)=>i<6?{...standing(),...a}:{...standing(),...b});
describe('movement recognition',()=>{
 it('does not classify standing still',()=>expect(recognizeExercise(sequence({},{}))).toBeNull());
 it('recognizes curl',()=>expect(recognizeExercise(sequence({elbow:55},{}))?.id).toBe('curl'));
 it('recognizes squat',()=>expect(recognizeExercise(sequence({knee:95,hip:95},{knee:175,hip:175}))?.id).toBe('squat'));
 it('recognizes pushup',()=>expect(recognizeExercise(sequence({elevation:12,elbow:75},{elevation:12,elbow:165}))?.id).toBe('pushup'));
 it('recognizes jumping jack',()=>expect(recognizeExercise(sequence({shoulder:160,footSpan:2.2},{shoulder:10,footSpan:1}))?.id).toBe('jumping_jack'));
 it('recognizes shoulder press',()=>expect(recognizeExercise(sequence({shoulder:85,elbow:85,wristAbove:.1},{shoulder:170,elbow:170,wristAbove:.8}))?.id).toBe('shoulder_press'));
 it('recognizes lateral raise',()=>expect(recognizeExercise(sequence({shoulder:85},{shoulder:5}))?.id).toBe('lateral_raise'));
 it('recognizes front raise',()=>expect(recognizeExercise(sequence({front:false,shoulder:85},{front:false,shoulder:5}))?.id).toBe('front_raise'));
 it('recognizes sit-up',()=>expect(recognizeExercise(sequence({elevation:5,knee:100},{elevation:70,knee:100}))?.id).toBe('situp'));
 it('recognizes deadlift',()=>expect(recognizeExercise(sequence({elevation:25,hip:95,knee:140},{elevation:80,hip:175,knee:175}))?.id).toBe('deadlift'));
 it('recognizes calf raise',()=>expect(recognizeExercise(sequence({ankle:125},{ankle:95}))?.id).toBe('calf_raise'));
 it('recognizes overhead triceps extension',()=>expect(recognizeExercise(sequence({shoulder:165,elbow:75},{shoulder:165,elbow:175}))?.id).toBe('tricep_extension'));
 it('recognizes lunge',()=>expect(recognizeExercise(sequence({knee:112,hip:125,kneeDiff:48},{knee:175,hip:175}))?.id).toBe('lunge'));
 it('recognizes glute bridge',()=>expect(recognizeExercise(sequence({elevation:10,hip:95,knee:100},{elevation:35,hip:165,knee:105}))?.id).toBe('glute_bridge'));
 it('recognizes pullup',()=>expect(recognizeExercise(sequence({shoulder:60,elbow:85,wristAbove:.7,hipY:.35},{shoulder:170,elbow:175,wristAbove:1,hipY:.5}))?.id).toBe('pullup'));
 it('recognizes knee raise',()=>expect(recognizeExercise(sequence({hip:115,hipDiff:80},{hip:175,hipDiff:5}))?.id).toBe('knee_raise'));
 it('requires repeated temporal evidence',()=>{const r=new MotionRecognizer();let result;for(let i=0;i<20;i++)result=r.update({...standing(),elbow:i%2?55:175},1000+i*200);expect(result?.id).toBe('curl');r.reset();expect(r.update(standing(),9000)).toBeNull();});
 it('refuses invalid poses',()=>expect(motionFeatures([])).toBeNull());
});
describe('gesture and symmetry',()=>{
 it('latches a deliberate gesture once until release',()=>{const g=new GestureLatch();let count=0;for(let t=0;t<3000;t+=100)if(g.update(true,t))count++;expect(count).toBe(1);for(let t=3000;t<3700;t+=100)g.update(false,t);for(let t=3700;t<5500;t+=100)if(g.update(true,t))count++;expect(count).toBe(2);});
 it('does not fire a momentary gesture',()=>{const g=new GestureLatch();expect(g.update(true,0)).toBe(false);expect(g.update(true,100)).toBe(false);expect(g.update(false,200)).toBe(false);});
 it('does not treat missing pose as crossed arms',()=>expect(crossedArms(null)).toBe(false));
 it('calculates only available paired angles and marks unilateral exercises',()=>{expect(symmetry({sides:[{elbow:80},{elbow:100}]},'curl')).toEqual({left:80,right:100,difference:20,alternating:true});expect(symmetry({sides:[{elbow:80},null]},'curl')).toBeNull();});
});
describe('tempo, routines and reports',()=>{
 it('records one timing for each completed rep',()=>{let t=0;const c=new RepCounter('squat');for(const a of [...Array(15).fill(175),...Array(15).fill(60),...Array(15).fill(175)])c.update(a,90,t+=70);expect(c.reps).toBe(1);const time=c.timings[0];expect(time.total).toBeGreaterThan(0);expect(time.outward+time.return).toBeCloseTo(time.total);expect(summarizeTempo(c.timings).total).toBeGreaterThan(0);});
 it('rejects invalid routine values',()=>{expect(validRoutine('Full body',[{exercise:'pullup',sets:3,target:5,rest:45}])).toBe(true);expect(validRoutine('X',[{exercise:'invalid',sets:2,target:5,rest:45}])).toBe(false);expect(validRoutine('X',[{exercise:'squat',sets:0,target:5,rest:45}])).toBe(false);});
 it('generates a valid PDF with real saved data and xref',()=>{const row={exercise:'squat',reps:8,sets:1,average_score:90,seconds:30,created_at:'2026-12-27T12:00:00Z'};const raw=new TextDecoder().decode(makeReport([row]));expect(raw.startsWith('%PDF-1.4')).toBe(true);expect(raw).toContain('8 reps');const offset=Number(raw.split('startxref\n')[1].split('\n')[0]);expect(raw.slice(offset,offset+4)).toBe('xref');expect(reportLines([row]).join(' ')).toContain('Total reps: 8');});
});

describe('camera-like landmark regression',()=>{
 const make=entries=>{const p=Array.from({length:33},()=>({x:.5,y:.5,visibility:0}));for(const [id,x,y,confidence=1] of entries)p[id]={x,y,visibility:confidence};return p;};
 const press=top=>make([[11,.4,.32],[12,.6,.32],[23,.4,.59],[24,.6,.59],
   [13,top ? .36 : .30,top ? .19 : .34],[14,top ? .64 : .70,top ? .19 : .34],
   [15,top ? .36 : .30,top ? .06 : .22],[16,top ? .64 : .70,top ? .06 : .22]]);
 const push=top=>make([[11,.24,top ? .40 : .56],[13,top ? .24 : .34,top ? .54 : .60],[15,.24,.71],[23,.50,top ? .47 : .61],[25,.70,top ? .53 : .65],[27,.90,.70]]);
 it('detects a shoulder press from upper-body landmarks without knees or ankles',()=>{
   const a=motionFeatures(press(false)),b=motionFeatures(press(true));expect(a.knee).toBeNull();
   const r=recognizeExercise(Array.from({length:12},(_,i)=>i%2?a:b));expect(r?.id).toBe('shoulder_press');
 });
 it('detects a side-on push-up from the visible side',()=>{
   const a=motionFeatures(push(false)),b=motionFeatures(push(true));
   expect(recognizeExercise(Array.from({length:12},(_,i)=>i%2?a:b))?.id).toBe('pushup');
 });
 it('switches from shoulder press to push-up when a new movement is observed',()=>{
   const r=new MotionRecognizer();let out;for(let i=0;i<20;i++)out=r.update(motionFeatures(press(i%2)),1000+i*150);
   expect(out?.id).toBe('shoulder_press');for(let i=0;i<20;i++)out=r.update(motionFeatures(push(i%2)),4000+i*150);
   expect(out?.id).toBe('pushup');
 });
 it('recognizes crossed hands without requiring lower body visibility',()=>{
   const p=make([[11,.35,.35],[12,.65,.35],[13,.46,.49],[14,.54,.49],[15,.64,.36,.38],[16,.36,.36,.38]]);
   expect(motionFeatures(p)).toBeNull();expect(crossedArms(gestureFeatures(p))).toBe(true);
 });
 it('rejects hands on their own shoulders',()=>{
   const p=make([[11,.35,.35],[12,.65,.35],[13,.25,.48],[14,.75,.48],[15,.35,.35],[16,.65,.35]]);
   expect(crossedArms(gestureFeatures(p))).toBe(false);
 });
 it('accepts a deliberate gesture at 450ms but not a shorter hold',()=>{
   const g=new GestureLatch();expect(g.update(true,100)).toBe(false);expect(g.update(true,349)).toBe(false);
   expect(g.update(true,100+GESTURE_HOLD_MS)).toBe(true);expect(g.progress).toBe(1);expect(g.update(true,650)).toBe(false);
 });
});
