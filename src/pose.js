import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import { assessPose } from './engine';
import {motionFeatures,gestureFeatures} from './advanced';
const wasm='/wasm';
export async function localAssetsReady(){
 try{
  const responses=await Promise.all(['/models/pose_landmarker_lite.task','/wasm/vision_wasm_internal.wasm','/wasm/vision_wasm_nosimd_internal.wasm'].map(path=>fetch(path,{method:'HEAD',cache:'no-store'})));
  return responses.every(r=>r.ok&&!r.headers.get('content-type')?.includes('text/html')&&(r.headers.get('content-length')===null||Number(r.headers.get('content-length'))>1000));
 }catch{return false;}
}
export async function createPose() {
  if(!await localAssetsReady())throw Error('Local pose assets missing. Run npm run assets in the terminal, then retry.');
  const files=await FilesetResolver.forVisionTasks(wasm);
  return PoseLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:'/models/pose_landmarker_lite.task',delegate:'CPU'},runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:.55,minPosePresenceConfidence:.55,minTrackingConfidence:.55});
}
const edges=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28],[27,31],[28,32],[0,11],[0,12]];
export function renderSkeleton(canvas, landmarks, width,height){
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
  const ctx=canvas.getContext('2d');ctx.clearRect(0,0,width,height);
  if(!landmarks)return;
  const valid=p=>p&&(p.visibility??1)>.5;
  ctx.strokeStyle='#ffab87';ctx.lineWidth=Math.max(2,width/230);ctx.lineCap='round';
  for(const [a,b] of edges){const p=landmarks[a],q=landmarks[b];if(!valid(p)||!valid(q))continue;ctx.beginPath();ctx.moveTo(p.x*width,p.y*height);ctx.lineTo(q.x*width,q.y*height);ctx.stroke();}
  for(const p of landmarks){if(!valid(p))continue;ctx.beginPath();ctx.arc(p.x*width,p.y*height,Math.max(3,width/150),0,Math.PI*2);ctx.fillStyle='#eff4ff';ctx.fill();}
}
export function lightLevel(video,sample){
  const ctx=sample.getContext('2d',{willReadFrequently:true});sample.width=32;sample.height=24;ctx.drawImage(video,0,0,32,24);
  const data=ctx.getImageData(0,0,32,24).data;let sum=0;
  for(let i=0;i<data.length;i+=4)sum+=.2126*data[i]+.7152*data[i+1]+.0722*data[i+2];
  return sum/(data.length/4);
}
export function framePose(model, video, canvas, exercise, sample, now, preferredSide=null) {
  const result=model.detectForVideo(video,now);const points=result.landmarks?.[0];
  renderSkeleton(canvas,points,video.videoWidth,video.videoHeight);
  const lighting=lightLevel(video,sample);
  if(lighting<42)return {ready:false,feedback:'Lighting is too low — turn on a light',lighting};
  const aspect=video.videoWidth/video.videoHeight;return {...assessPose(points,exercise,aspect,preferredSide),lighting,features:motionFeatures(points,aspect),gesture:gestureFeatures(points,aspect)};
}
