import {EXERCISES} from './engine';
export const browserStorageMode = import.meta.env.VITE_STORAGE_MODE === 'browser';
const KEY='fitcoach-workouts-v1';
const mean=values=>values.length?Math.round(values.reduce((a,b)=>a+b,0)/values.length*100)/100:null;
function read(storage){
 const raw=storage.getItem(KEY);
 if(!raw)return [];
 const rows=JSON.parse(raw);
 if(!Array.isArray(rows))throw Error('Workout storage is invalid');
 return rows;
}
function write(storage,rows){storage.setItem(KEY,JSON.stringify(rows));}
function valid(w){
 return !!EXERCISES[w.exercise]&&Number.isInteger(w.reps)&&w.reps>0&&w.reps<=5000&&Number.isInteger(w.sets)&&w.sets>0&&w.sets<=w.reps&&Number.isInteger(w.seconds)&&w.seconds>=0&&Array.isArray(w.scores)&&w.scores.length===w.reps&&w.scores.every(x=>Number.isInteger(x)&&x>=0&&x<=100);
}
export function browserWorkouts(storage,makeId=()=>crypto.randomUUID(),now=()=>new Date().toISOString()){
 return {
   async list(){return read(storage).sort((a,b)=>b.created_at.localeCompare(a.created_at));},
   async save(w){
     if(!valid(w))throw Error('Invalid workout results');
     const rows=read(storage);
     let analytics=null;
     if(w.analytics){
       const {timings,symmetry}=w.analytics;
       if(timings.length!==w.reps||symmetry.length!==w.reps||timings.some(t=>!Number.isFinite(t.total)||t.total<=0||!Number.isFinite(t.outward)||t.outward<0||!Number.isFinite(t.return)||t.return<0||Math.abs(t.total-t.outward-t.return)>.005)||symmetry.some(x=>x!==null&&(!Number.isFinite(x)||x<0||x>180)))throw Error('Invalid analytics');
       analytics={timings,rep_symmetry:symmetry,symmetry:mean(symmetry.filter(Number.isFinite)),tempo:{total:mean(timings.map(t=>t.total)),outward:mean(timings.map(t=>t.outward)),return:mean(timings.map(t=>t.return))}};
     }
     const row={id:makeId(),created_at:now(),exercise:w.exercise,reps:w.reps,sets:w.sets,seconds:w.seconds,scores:[...w.scores],average_score:mean(w.scores),analytics,routine:w.routine??null};
     write(storage,[row,...rows]);return row;
   },
   async remove(id){const rows=read(storage);const next=rows.filter(x=>x.id!==id);if(next.length===rows.length)throw Error('Workout not found');write(storage,next);}
 };
}
async function request(path,options){
 const r=await fetch(path,options);
 if(!r.ok)throw Error('API returned '+r.status);
 return r.json();
}
export function workoutStorage(){
 if(browserStorageMode)return browserWorkouts(window.localStorage);
 return {
    list:()=>request('/api/workouts'),
    save:w=>request('/api/workouts',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(w)}),
    remove:id=>request('/api/workouts/'+encodeURIComponent(id),{method:'DELETE'})
 };
}
