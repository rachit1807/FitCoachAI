import { cp, mkdir, access, writeFile } from 'node:fs/promises';
await mkdir('public/wasm',{recursive:true});
await cp('node_modules/@mediapipe/tasks-vision/wasm','public/wasm',{recursive:true});
await mkdir('public/models',{recursive:true});
const filename='public/models/pose_landmarker_lite.task';
try {await access(filename); console.log('Local pose model available');}
catch {
  try {
    const res=await fetch('https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task',{signal:AbortSignal.timeout(30000)});
    if(!res.ok)throw Error(res.status);await writeFile(filename,Buffer.from(await res.arrayBuffer()));console.log('Pose model downloaded');
  } catch(e){ console.error('Model download unavailable. Run npm run assets on an internet-connected Mac, or the app will attempt the official model URL.',e.message);process.exitCode=1; }
}
