import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import { assessPose } from './engine';
const MODEL='https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task';
const wasm='/wasm';
export async function createPose() {
  const files=await FilesetResolver.forVisionTasks(wasm);
  let model='/models/pose_landmarker_lite.task';
  try {
    const response=await fetch(model,{method:'GET'});
    if(!response.ok || response.headers.get('content-type')?.includes('text/html')) model=MODEL;
  } catch { model=MODEL; }
  return PoseLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:model,delegate:'CPU'},runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:.55,minPosePresenceConfidence:.55,minTrackingConfidence:.55});
}
const edges=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28],[27,31],[28,32],[0,11],[0,12]];
export function renderSkeleton(canvas, landmarks, width,height){
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
  const ctx=canvas.getContext('2d');ctx.clearRect(0,0,width,height);
  if(!landmarks)return;
  const valid=p=>p&&(p.visibility??1)>.5;
  ctx.strokeStyle='#b8fa62';ctx.lineWidth=Math.max(2,width/230);ctx.lineCap='round';
  for(const [a,b] of edges){const p=landmarks[a],q=landmarks[b];if(!valid(p)||!valid(q))continue;ctx.beginPath();ctx.moveTo(p.x*width,p.y*height);ctx.lineTo(q.x*width,q.y*height);ctx.stroke();}
  for(const p of landmarks){if(!valid(p))continue;ctx.beginPath();ctx.arc(p.x*width,p.y*height,Math.max(3,width/150),0,Math.PI*2);ctx.fillStyle='#f2ffe2';ctx.fill();}
}
export function lightLevel(video,sample){
  const ctx=sample.getContext('2d',{willReadFrequently:true});sample.width=32;sample.height=24;ctx.drawImage(video,0,0,32,24);
  const data=ctx.getImageData(0,0,32,24).data;let sum=0;
  for(let i=0;i<data.length;i+=4)sum+=.2126*data[i]+.7152*data[i+1]+.0722*data[i+2];
  return sum/(data.length/4);
}
export function framePose(model, video, canvas, exercise, sample, now) {
  const result=model.detectForVideo(video,now);const points=result.landmarks?.[0];
  renderSkeleton(canvas,points,video.videoWidth,video.videoHeight);
  const lighting=lightLevel(video,sample);
  if(lighting<42)return {ready:false,feedback:'Lighting is too low — turn on a light',lighting};
  return {...assessPose(points,exercise,video.videoWidth/video.videoHeight),lighting};
}
