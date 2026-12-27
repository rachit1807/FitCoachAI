// Arm the workout immediately, then wait for both the deadline and stable pose.
export const COUNTDOWN_MS=10_000;
export const POSE_STABLE_MS=400;
export function createStartGate(now,delay=COUNTDOWN_MS){
  return {deadline:now+delay,readySince:null,lastFrame:null};
}
export function advanceStartGate(gate,now,ready){
  const continuous=gate.lastFrame!==null&&now-gate.lastFrame<=800;
  const readySince=ready?(gate.readySince!==null&&continuous?gate.readySince:now):null;
  const next={...gate,readySince,lastFrame:now};
  const eligible=readySince!==null&&now-readySince>=POSE_STABLE_MS;
  return {gate:next,start:now>=gate.deadline&&eligible,seconds:Math.max(0,Math.ceil((gate.deadline-now)/1000))};
}
