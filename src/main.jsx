import React,{useState,useRef,useEffect} from 'react';
import {createRoot} from 'react-dom/client';
import {Activity,Camera,CameraOff,Volume2,VolumeX,History,Target,Dumbbell,ShieldCheck,ChevronRight,Play,Pause,RotateCcw,Check,Timer,ChartNoAxesCombined,TriangleAlert,Trash2,Menu,X,ScanLine,Settings,Flame} from 'lucide-react';
import {EXERCISES,RepCounter,accuracy} from './engine';
import {createPose,framePose} from './pose';
import './style.css';

const fresh=()=>({reps:0,sets:0,inSet:0,scores:[],angle:null,phase:'waiting',feedback:'Position yourself in the frame',ready:false,restUntil:0,started:0,finished:false});
const formatTime=s=>[Math.floor(s/60),s%60].map(x=>String(x).padStart(2,'0')).join(':');
const pages=[['coach','Live coach',Activity],['history','Workout history',History],['accuracy','Accuracy lab',Target]];
function App(){
 const [page,setPage]=useState('coach'),[exercise,setExercise]=useState('squat'),[plan,setPlan]=useState({sets:3,target:10,rest:45}),[voice,setVoice]=useState(true),[camera,setCamera]=useState('off'),[error,setError]=useState(''),[session,setSession]=useState(fresh),[running,setRunning]=useState(false),[clock,setClock]=useState(Date.now()),[saved,setSaved]=useState(false),[saving,setSaving]=useState(false),[history,setHistory]=useState([]),[historyError,setHistoryError]=useState(''),[actual,setActual]=useState(''),[detected,setDetected]=useState(''),[navOpen,setNavOpen]=useState(false);
 const video=useRef(null),canvas=useRef(null),stream=useRef(null),model=useRef(null),raf=useRef(0),generation=useRef(0),lastVoice=useRef({text:'',time:0}),counter=useRef(new RepCounter(exercise)),live=useRef(session),settings=useRef({exercise,plan,voice,running}),mounted=useRef(true);
 settings.current={exercise,plan,voice,running};
 function publish(next){live.current=next;setSession(next);}
 function speak(text,force=false){
   if(!settings.current.voice||!window.speechSynthesis)return;
   const now=Date.now(),last=lastVoice.current;
   if(!force&&(now-last.time<2500||(text===last.text&&now-last.time<6500)))return;
   lastVoice.current={text,time:now};window.speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(text);utterance.lang='en-IN';utterance.rate=.95;window.speechSynthesis.speak(utterance);
 }
 function stopCamera(){
   generation.current++;cancelAnimationFrame(raf.current);stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;
   if(video.current)video.current.srcObject=null;model.current?.close();model.current=null;
   if(canvas.current){const c=canvas.current;c.getContext('2d').clearRect(0,0,c.width,c.height);}
   counter.current.invalidate();settings.current.running=false;setRunning(false);setCamera('off');
   window.speechSynthesis?.cancel();
 }
 async function enableCamera(){
   if(camera==='loading'||camera==='on')return;
   const token=++generation.current;setError('');setCamera('loading');
   try{
     if(!navigator.mediaDevices?.getUserMedia)throw Error('Camera requires localhost or a secure HTTPS connection.');
     const media=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:1280},height:{ideal:720},facingMode:'user'},audio:false});
     if(token!==generation.current){media.getTracks().forEach(t=>t.stop());return;}
     stream.current=media;video.current.srcObject=media;await video.current.play();
     const pose=await createPose();if(token!==generation.current){pose.close();return;}
     model.current=pose;setCamera('on');
     const sample=document.createElement('canvas');let lastFrame=-1,lastTick=0;
     function loop(now){
       if(token!==generation.current||!video.current||!canvas.current)return;
       raf.current=requestAnimationFrame(loop);
       if(now-lastTick<65||video.current.readyState<2||video.current.currentTime===lastFrame)return;
       lastTick=now;lastFrame=video.current.currentTime;
       try{
         const opts=settings.current, poseResult=framePose(pose,video.current,canvas.current,opts.exercise,sample,now);
         let s={...live.current,ready:poseResult.ready,feedback:poseResult.feedback};
         if(!poseResult.ready){counter.current.invalidate();s.angle=null;if(opts.running)speak(poseResult.feedback);}
         else if(opts.running&&!s.finished){
           if(s.restUntil>Date.now()){s.feedback='Rest — next set begins soon';s.angle=Math.round(poseResult.angle);counter.current.invalidate();}
           else {
             if(s.restUntil){s.restUntil=0;counter.current=new RepCounter(opts.exercise);speak('Next set. Get ready.',true);}
             const before=counter.current.reps;
             const out=counter.current.update(poseResult.angle,poseResult.score,now);
             s.angle=out.angle;s.phase=out.phase;
             if(poseResult.score<85)speak(poseResult.feedback);
             if(out.reps>before){
               const score=out.scores.at(-1);s.reps++;s.inSet++;s.scores=[...s.scores,score];speak(String(s.inSet),true);
               if(s.inSet===opts.plan.target){s.sets++;s.inSet=0;
                 if(s.sets===opts.plan.sets){s.finished=true;s.feedback='Workout complete! Save your results.';settings.current.running=false;setRunning(false);speak('Workout complete. Great job!',true);}
                 else{s.restUntil=Date.now()+opts.plan.rest*1000;speak('Set complete. Time to rest.',true);}
               }
             }else if(poseResult.score>=85&&s.phase==='ready'&&out.angle!==null&&out.angle<EXERCISES[opts.exercise].high-15){s.feedback=EXERCISES[opts.exercise].cue;speak(s.feedback);}
           }
         } else if(poseResult.ready){s.angle=Math.round(poseResult.angle);if(s.finished)s.feedback='Workout complete! Save your results.';else if(!opts.running)s.feedback='Body detected — ready to train';}
         publish(s);
       }catch(e){stopCamera();setError('Pose tracking stopped: '+e.message);}
     }
     raf.current=requestAnimationFrame(loop);
   }catch(e){if(token!==generation.current)return;stopCamera();setError(e.name==='NotAllowedError'?'Camera access was denied. In Safari, open Settings → Websites → Camera and allow localhost, then try again.':e.name==='NotFoundError'?'No camera was found. Connect a camera and try again.':e.name==='NotReadableError'?'Camera is in use by another app. Close that app and retry.':'Could not start camera or pose model: '+e.message);}
 }
 function reset(){counter.current=new RepCounter(exercise);settings.current.running=false;setRunning(false);publish(fresh());setSaved(false);setError('');}
 function changeExercise(id){if(live.current.started&&!saved)return;setExercise(id);counter.current=new RepCounter(id);publish(fresh());setSaved(false);}
 function start(){
   if(camera!=='on'||!live.current.ready||live.current.finished||saved)return;
   if(!live.current.started)publish({...live.current,started:Date.now()});
   counter.current.invalidate();settings.current.running=true;setRunning(true);speak('Ready. Begin in the starting position.',true);
 }
 function pause(){settings.current.running=false;setRunning(false);counter.current.invalidate();speak('Workout paused',true);}
 async function save(){
   const s=live.current;if(saving||saved||!s.reps)return;pause();setSaving(true);setError('');
   try{const response=await fetch('/api/workouts',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({exercise,reps:s.reps,sets:s.sets+(s.inSet>0?1:0),seconds:Math.min(86400,Math.floor((Date.now()-s.started)/1000)),scores:s.scores})});if(!response.ok)throw Error('API returned '+response.status);await response.json();publish({...live.current,finished:true,feedback:'Workout saved locally'});setSaved(true);await loadHistory();}
   catch(e){setError('Could not save results. Keep this page open and retry after starting the backend. '+e.message);}finally{setSaving(false);}
 }
 async function loadHistory(){try{const r=await fetch('/api/workouts');if(!r.ok)throw Error(r.status);setHistory(await r.json());setHistoryError('');}catch(e){setHistoryError('Cannot reach the local workout API. Start the backend and retry.');}}
 useEffect(()=>{mounted.current=true;loadHistory();const i=setInterval(()=>setClock(Date.now()),250);return()=>{mounted.current=false;clearInterval(i);generation.current++;cancelAnimationFrame(raf.current);stream.current?.getTracks().forEach(t=>t.stop());model.current?.close();window.speechSynthesis?.cancel();};},[]);
 function navigate(next){if(next!=='coach'&&camera!=='off')stopCamera();if(next==='accuracy')setDetected(String(live.current.reps));if(next==='history')loadHistory();setPage(next);setNavOpen(false);}
 const locked=!!session.started&&!saved, rest=Math.max(0,Math.ceil((session.restUntil-clock)/1000)), total=plan.sets*plan.target;
 const avg=session.scores.length?Math.round(session.scores.reduce((a,b)=>a+b,0)/session.scores.length):null;
 const current=EXERCISES[exercise];
 const compared=actual.trim()!==''&&detected.trim()!==''?accuracy(Number(actual),Number(detected)):null;
 const totalHistory=history.reduce((n,h)=>n+h.reps,0);
 async function remove(id){try{const r=await fetch('/api/workouts/'+id,{method:'DELETE'});if(!r.ok)throw Error(r.status);await loadHistory();}catch{setHistoryError('Delete failed. Please retry.');}}
 return <div className="shell">
 <aside className={navOpen?'sidebar open':'sidebar'}><div className="brand"><span className="brand-icon"><Activity size={26}/></span><div>FitCoach<span>AI</span><small>PERSONAL TRAINING SYSTEM</small></div></div><div className="nav-label">WORKSPACE</div>
 {pages.map(([id,name,Icon])=><button key={id} className={'nav '+(id===page?'selected':'')} onClick={()=>navigate(id)}><Icon size={19}/>{name}<ChevronRight size={14}/></button>)}
 <div className="privacy"><ShieldCheck size={22}/><b>Private by design</b><p>Camera frames stay on your device. Only workout results are stored locally.</p></div><div className="sidebar-footer">FITCOACH AI <span>v1.0</span></div></aside>
 <main><header><div className="breadcrumb"><button className="mobile-menu icon-btn" onClick={()=>setNavOpen(!navOpen)}>{navOpen?<X/>:<Menu/>}</button>Dashboard <ChevronRight size={15}/> <b>{pages.find(x=>x[0]===page)[1]}</b></div><span className="local"><i/> Local processing</span></header>
 {page==='coach'&&<><section className="heading"><div><div className="eyebrow">YOUR TRAINING SPACE</div><h1>Move with <em>confidence.</em></h1><p>Real-time guidance for every rep.</p></div><button className="secondary" onClick={()=>setVoice(!voice)}>{voice?<Volume2 size={18}/>:<VolumeX size={18}/>} Voice {voice?'on':'off'}</button></section>
 <div className="exercise-list">{Object.entries(EXERCISES).map(([id,ex])=><button key={id} disabled={locked} onClick={()=>changeExercise(id)} className={'exercise '+(exercise===id?'active':'')}><div className="exercise-icon"><Dumbbell size={22}/></div><div><b>{ex.name}</b><small>{ex.description}</small></div>{exercise===id&&<Check size={18}/>}</button>)}</div>
 <div className="coach-grid"><section className="camera-card panel"><div className="card-top"><div><Camera size={19}/> <b>Live camera</b></div><span className={'status '+(camera==='on'?'green':'')}>{camera==='on'?'● Camera active':camera==='loading'?'Connecting…':'○ Camera off'}</span></div>
 <div className="camera-stage"><video ref={video} autoPlay muted playsInline style={{visibility:camera==='off'?'hidden':'visible'}}/><canvas ref={canvas}/>{camera!=='on'&&<div className="camera-placeholder"><div className="scan"><ScanLine size={68}/></div><h2>{camera==='loading'?'Initializing pose tracking':'Your camera is off'}</h2><p>{camera==='loading'?'Loading the camera and pose model.':'Enable your camera to begin live pose analysis.'}</p><button className="primary" onClick={camera==='loading'?stopCamera:enableCamera}>{camera==='loading'?<X size={18}/>:<Camera size={18}/>} {camera==='loading'?'Cancel':'Enable camera'}</button></div>}{camera==='on'&&<span className={'frame-badge '+(session.ready?'ok':'')}>{session.ready?'● Body in frame':'● Adjust setup'}</span>}</div>
 <div className="feedback"><div className="feedback-icon"><Activity size={22}/></div><div><small>LIVE FORM FEEDBACK</small><b>{rest?('Rest · '+formatTime(rest)):session.feedback}</b></div>{camera==='on'&&<button title="Turn camera off" className="icon-btn" onClick={stopCamera}><CameraOff size={20}/></button>}</div>
 {error&&<div className="error"><TriangleAlert size={18}/>{error}</div>}</section>
 <section className="metrics panel"><div className="card-top"><b>Current workout</b><span className="status">{current.name}</span></div><div className="rep-hero"><div className="ring" style={{'--progress':(session.reps/total*100)+'%'}}><div><strong>{session.reps}</strong><small>OF {total} REPS</small></div></div><p>Set {Math.min(session.sets+1,plan.sets)} of {plan.sets} · {session.inSet} / {plan.target} reps</p></div>
 <div className="stats"><div><small>FORM SCORE</small><b>{avg===null?'—':avg}<span>{avg!==null?'%':''}</span></b></div><div><small>{current.joints.toUpperCase()}</small><b>{session.angle??'—'}<span>{session.angle!==null?'°':''}</span></b></div></div>
 {rest>0&&<div className="rest"><Timer size={18}/> Rest timer <strong>{formatTime(rest)}</strong></div>}
 <div className="actions"><button className="primary" disabled={!running&&(camera!=='on'||!session.ready||session.finished||saved)} onClick={running?pause:start}>{running?<Pause size={18}/>:<Play size={18}/>} {running?'Pause':session.started?'Resume':'Start workout'}</button><button className="secondary" onClick={()=>{if(!locked||confirm('Discard this unsaved workout?'))reset();}}><RotateCcw size={17}/> Reset</button></div>
 <div className="rep-scores">{session.scores.length>0&&<><small>REP SCORES</small><div>{session.scores.slice(-12).map((score,i)=><span key={i} title={'Rep '+(session.scores.length-Math.min(12,session.scores.length)+i+1)}>{score}%</span>)}</div></>}</div><button className="secondary full" disabled={!session.reps||saved||saving} onClick={save}>{saved?<Check size={17}/>:<ShieldCheck size={17}/>} {saved?'Saved locally':saving?'Saving…':'Save workout'}</button></section></div>
 <div className="bottom-grid"><section className="panel setup"><div className="card-top"><div><Settings size={18}/><b>Workout plan</b></div></div><div className="fields">{[['sets','Sets',1,10],['target','Reps per set',1,50],['rest','Rest seconds',5,300]].map(([k,label,min,max])=><label key={k}>{label}<input type="number" min={min} max={max} value={plan[k]} disabled={locked} onChange={e=>setPlan(p=>({...p,[k]:Math.min(max,Math.max(min,Number(e.target.value)||min))}))}/></label>)}</div><p>{total} target reps · {plan.rest}s between sets</p></section><section className="panel setup"><div className="card-top"><div><ScanLine size={19}/><b>Camera setup</b></div></div><ul><li>Use a well-lit space and a side-on camera view.</li><li>Keep your head, arms and feet fully in frame.</li><li>For curls, train one side at a time.</li></ul></section></div>
 <div className="safety"><TriangleAlert size={19}/><span>Stop if you feel pain. FitCoachAI provides general exercise feedback, not medical advice.</span></div></>}
 {page==='history'&&<><section className="heading"><div><div className="eyebrow">YOUR PROGRESS</div><h1>Training <em>history.</em></h1><p>Track completed workouts and personal records.</p></div><button className="secondary" onClick={loadHistory}><RotateCcw size={17}/> Refresh</button></section>{historyError&&<div className="error">{historyError}</div>}<div className="history-summary"><div className="panel"><Activity/><small>WORKOUTS</small><strong>{history.length}</strong></div><div className="panel"><Flame/><small>TOTAL REPS</small><strong>{totalHistory}</strong></div><div className="panel"><ChartNoAxesCombined/><small>BEST FORM</small><strong>{history.length?Math.max(...history.map(h=>h.average_score))+'%':'—'}</strong></div></div>
 <section className="panel history-panel"><div className="card-top"><b>Reps over time</b><span className="status">Last 12 workouts</span></div>{history.length?<div className="chart">{history.slice(0,12).reverse().map(h=><div key={h.id} className="bar-col" title={new Date(h.created_at).toLocaleString()+' · '+EXERCISES[h.exercise].name+' · '+h.reps+' reps'}><span>{h.reps}</span><div style={{height:Math.max(6,h.reps/Math.max(...history.slice(0,12).map(x=>x.reps))*120)+'px'}}/><small>{new Date(h.created_at).toLocaleDateString(undefined,{month:'short',day:'numeric'})}</small></div>)}</div>:<p className="empty">No saved workouts yet. Start your first session in Live coach.</p>}</section>
 <section className="panel history-panel"><div className="card-top"><b>Personal bests</b></div><div className="best-grid">{Object.entries(EXERCISES).map(([id,ex])=>{const rows=history.filter(h=>h.exercise===id);return <div key={id}><b>{ex.name}</b><strong>{rows.length?Math.max(...rows.map(h=>h.reps)):'—'}</strong><small>most reps in a workout</small></div>})}</div></section>
 <section className="panel history-panel"><div className="card-top"><b>Workout log</b></div>{history.length?<div className="table-scroll"><table><thead><tr><th>Date</th><th>Exercise</th><th>Reps</th><th>Sets</th><th>Score</th><th>Duration</th><th/></tr></thead><tbody>{history.map(h=><tr key={h.id}><td>{new Date(h.created_at).toLocaleString()}</td><td>{EXERCISES[h.exercise].name}</td><td>{h.reps}</td><td>{h.sets}</td><td>{h.average_score}%</td><td>{formatTime(h.seconds)}</td><td><button className="icon-btn" title="Delete workout" onClick={()=>confirm('Delete this workout permanently?')&&remove(h.id)}><Trash2 size={17}/></button></td></tr>)}</tbody></table></div>:<p className="empty">Your completed sessions will appear here.</p>}</section></>}
 {page==='accuracy'&&<><section className="heading"><div><div className="eyebrow">VALIDATION</div><h1>Accuracy <em>lab.</em></h1><p>Compare your manually counted reps with the detected count.</p></div></section><section className="panel accuracy-panel"><div className="card-top"><div><Target size={20}/><b>Rep count comparison</b></div></div><div className="fields"><label>Actual reps<input type="number" min="0" step="1" value={actual} placeholder="Enter actual count" onChange={e=>setActual(e.target.value)}/></label><label>Detected reps<input type="number" min="0" step="1" value={detected} onChange={e=>setDetected(e.target.value)}/></label></div><p><button className="secondary" onClick={()=>setDetected(String(live.current.reps))}>Use current workout count ({live.current.reps})</button></p>{compared?<div className="accuracy-result"><div><small>COUNT ACCURACY</small><strong>{compared.percent.toFixed(1)}%</strong></div><div><small>ABSOLUTE ERROR</small><strong>{compared.error}</strong></div></div>:<p className="empty">Enter two non-negative whole numbers to compare counts.</p>}<p>Accuracy = max(0, 100 × (1 − absolute error / actual reps)). Zero actual reps scores 100% only when the app also counts zero. This is a count comparison, not validation of form scores or a clinical assessment.</p></section></>}
 <footer>FitCoachAI <span>Made for private, mindful training.</span></footer>
 </main></div>;
}
createRoot(document.getElementById('root')).render(<App/>);
