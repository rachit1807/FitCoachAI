import {describe,it,expect} from 'vitest';
import {browserWorkouts} from './storage';
const memory=()=>{const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};};
const workout={exercise:'shoulder_press',reps:2,sets:1,seconds:12,scores:[85,95],analytics:{timings:[{total:2,outward:1,return:1},{total:4,outward:2,return:2}],symmetry:[10,null]},routine:{id:'run',name:'Upper body',step:1,total:2}};
describe('private hosted workout storage',()=>{
 it('persists actual results with analytics and routine metadata',async()=>{
  const storage=memory(),db=browserWorkouts(storage,()=> 'one',()=> '2026-12-27T00:00:00Z');
  const row=await db.save(workout);expect(row.average_score).toBe(90);expect(row.analytics.tempo.total).toBe(3);expect(row.analytics.symmetry).toBe(10);expect(row.routine.name).toBe('Upper body');
  expect(await browserWorkouts(storage).list()).toEqual([row]);await db.remove('one');expect(await db.list()).toEqual([]);
 });
 it('isolates workout history across browser stores',async()=>{const a=browserWorkouts(memory(),()=> 'one'),b=browserWorkouts(memory(),()=> 'two');await a.save(workout);expect(await b.list()).toEqual([]);});
 it('rejects incomplete data rather than storing fabricated results',async()=>{const db=browserWorkouts(memory());await expect(db.save({...workout,reps:3})).rejects.toThrow('Invalid workout');expect(await db.list()).toEqual([]);});
 it('rejects invalid analytics',async()=>{const db=browserWorkouts(memory());await expect(db.save({...workout,analytics:{timings:[],symmetry:[]}})).rejects.toThrow('Invalid analytics');});
});
