import React,{useEffect,useRef,useState} from 'react';
import {EXERCISES} from './engine';
// Original schematic poses: head, shoulder, hip, knee, ankle, elbow, wrist.
const S=[[160,48],[160,72],[160,132],[160,166],[160,201],[163,109],[164,143]];
const side=(head,shoulder,hip,knee,ankle,elbow,wrist)=>[head,shoulder,hip,knee,ankle,elbow,wrist];
const standing=S;
const poses={
 squat:[standing,side([175,88],[168,112],[132,151],[180,166],[165,201],[195,121],[209,122])],
 pushup:[side([71,106],[91,115],[171,147],[220,168],[263,192],[92,153],[92,198]),side([66,155],[91,158],[169,170],[219,181],[263,192],[126,177],[92,198])],
 curl:[standing,side([160,48],[160,72],[160,132],[160,166],[160,201],[163,109],[183,83])],
 pullup:[side([160,84],[160,104],[160,151],[160,176],[160,201],[160,70],[160,34]),side([160,20],[160,43],[160,102],[160,139],[160,171],[194,67],[177,34])],
 shoulder_press:[side([160,48],[160,72],[160,132],[160,166],[160,201],[204,80],[204,44]),side([160,48],[160,72],[160,132],[160,166],[160,201],[185,42],[185,12])],
 lunge:[standing,side([165,78],[165,101],[165,151],[206,158],[214,201],[166,131],[167,159])],
 lateral_raise:[standing,side([160,48],[160,72],[160,132],[160,166],[160,201],[211,73],[256,73])],
 front_raise:[standing,side([160,48],[160,72],[160,132],[160,166],[160,201],[201,72],[244,72])],
 jumping_jack:[standing,side([160,48],[160,72],[160,132],[193,166],[219,201],[193,39],[202,10])],
 situp:[side([61,172],[86,183],[165,197],[208,158],[256,201],[99,159],[108,138]),side([155,96],[161,120],[165,197],[208,158],[256,201],[183,130],[196,143])],
 glute_bridge:[side([54,185],[79,197],[164,197],[211,150],[257,201],[119,197],[144,197]),side([54,185],[79,197],[160,160],[211,150],[257,201],[119,197],[144,197])],
 calf_raise:[standing,side([160,36],[160,60],[160,120],[160,155],[160,189],[163,97],[164,131])],
 deadlift:[standing,side([233,99],[211,109],[139,132],[153,168],[160,201],[211,144],[213,170])],
 tricep_extension:[side([160,48],[160,72],[160,132],[160,166],[160,201],[160,37],[160,5]),side([160,48],[160,72],[160,132],[160,166],[160,201],[160,37],[188,65])],
 knee_raise:[standing,side([160,48],[160,72],[160,132],[209,123],[216,171],[163,109],[164,143])]
};
const FRONT=new Set(['pullup','shoulder_press','lateral_raise','jumping_jack']);
export function demoPose(id,f){const pair=poses[id];if(!pair)return null;return pair[0].map((p,i)=>p.map((v,j)=>v+(pair[1][i][j]-v)*f));}
export default function Demo({exercise}){
 const canvas=useRef(null),[playing,setPlaying]=useState(false),[position,setPosition]=useState(0);
 useEffect(()=>{let raf,start;const c=canvas.current;if(!c)return;const ctx=c.getContext('2d'),front=FRONT.has(exercise);
  function draw(f){
   const p=demoPose(exercise,f);if(!p)return;ctx.clearRect(0,0,320,225);
   ctx.strokeStyle='#6b80ac';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(32,204);ctx.lineTo(288,204);ctx.stroke();
   if(exercise==='pullup'){ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(90,32);ctx.lineTo(230,32);ctx.stroke();}
   const line=(a,b,color='#ffad8d',width=5)=>{ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();};
   const dot=p=>{ctx.fillStyle='#eef3ff';ctx.beginPath();ctx.arc(...p,3,0,Math.PI*2);ctx.fill();};
   const [head,sh,hip,k,ank,el,w]=p;
   if(front){const mirror=q=>[320-q[0],q[1]],rs=[175,sh[1]],ls=[145,sh[1]],lh=[149,hip[1]],rh=[171,hip[1]];line(ls,rs);line(lh,rh);line(ls,lh);line(rs,rh);line(rs,[el[0]+15,el[1]]);line([el[0]+15,el[1]],[w[0]+15,w[1]]);line(ls,mirror([el[0]+15,el[1]]));line(mirror([el[0]+15,el[1]]),mirror([w[0]+15,w[1]]));line(rh,[k[0]+11,k[1]]);line([k[0]+11,k[1]],[ank[0]+11,ank[1]]);line(lh,mirror([k[0]+11,k[1]]));line(mirror([k[0]+11,k[1]]),mirror([ank[0]+11,ank[1]]));}
   else {line(sh,hip);line(hip,k);line(k,ank);line(sh,el);line(el,w);if(exercise==='lunge'||exercise==='knee_raise'){const bk=exercise==='lunge'?[130,190]:[160,166],ba=exercise==='lunge'?[105,201]:[160,201];line(hip,bk,'#91b0ff',4);line(bk,ba,'#91b0ff',4);}line(ank,[ank[0]+13,exercise==='calf_raise'?201:ank[1]],'#91b0ff',3);}
   line(head,sh,'#91b0ff',3);ctx.strokeStyle='#eef3ff';ctx.lineWidth=3;ctx.beginPath();ctx.arc(...head,11,0,Math.PI*2);ctx.stroke();p.slice(1).forEach(dot);
  }
  if(!playing){draw(position);return;}
  function loop(t){start??=t;draw((1-Math.cos((t-start)/1200*Math.PI))/2);raf=requestAnimationFrame(loop);}
  raf=requestAnimationFrame(loop);return()=>cancelAnimationFrame(raf);
 },[exercise,playing,position]);
 return <section className="panel demo-panel"><div className="card-top"><b>Movement demonstration</b><span className="status">{EXERCISES[exercise].view}</span></div><canvas ref={canvas} width={320} height={225} aria-label={'Schematic '+EXERCISES[exercise].name+' movement'}/><div className="demo-controls"><button className="secondary" onClick={()=>{setPlaying(false);setPosition(0)}}>Starting pose</button><button className="primary" onClick={()=>setPlaying(p=>!p)}>{playing?'Pause':'Animate'}</button><button className="secondary" onClick={()=>{setPlaying(false);setPosition(1)}}>Target pose</button></div><p>{EXERCISES[exercise].position} {EXERCISES[exercise].cue}. Schematic demonstration, not a clinical form assessment.</p></section>;
}
