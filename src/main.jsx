import React,{useState,useRef,useEffect} from 'react';
import {createRoot} from 'react-dom/client';
import {Activity,Camera,CameraOff,Volume2,VolumeX,History,Target,Dumbbell,ShieldCheck,ChevronRight,Play,Pause,RotateCcw,Check,Timer,ChartNoAxesCombined,TriangleAlert,Trash2,Menu,X,ScanLine,Settings,Flame,Hand,Download,ListChecks,Brain} from 'lucide-react';
import {EXERCISES,RepCounter,accuracy} from './engine';
import {createPose,framePose,localAssetsReady} from './pose';
import {MotionRecognizer,GestureLatch,crossedArms,symmetry,measuredAverage,summarizeTempo} from './advanced';
import {downloadReport} from './report';
import {workoutStorage,browserStorageMode} from './storage';
import Demo from './Demo';
import Routines from './Routines';
import {createStartGate,advanceStartGate} from './startGate';
import './style.css';

const fresh=()=>({reps:0,sets:0,inSet:0,scores:[],angle:null,phase:'waiting',feedback:'Choose an exercise or enable Auto-detect',ready:false,restUntil:0,started:0,finished:false,preparing:false,countdownUntil:0,autoPaused:false,timings:[],symmetryScores:[],symmetryLive:null});
const formatTime=s=>[Math.floor(s/60),s%60].map(x=>String(x).padStart(2,'0')).join(':');
const pages=[['coach','Live coach',Activity],['routines','Workout routines',ListChecks],['history','Workout history',History],['accuracy','Accuracy lab',Target]];
const FLOATING_EQUIPMENT = [
 ['dumbbell','77%','8%','175px','18s','-4s','-32deg',.37],
 ['kettlebell','40%','4%','140px','16s','-9s','17deg',.25],
 ['plate','91%','43%','190px','21s','-12s','-12deg',.30],
 ['barbell','24%','60%','240px','24s','-8s','-36deg',.21],
 ['dumbbell','63%','79%','195px','19s','-15s','22deg',.25],
 ['kettlebell','8%','72%','145px','22s','-6s','-13deg',.14],
 ['plate','47%','39%','125px','17s','-11s','9deg',.15],
];
function MotionScene(){
 return <div className="motion-scene" aria-hidden="true"><div className="motion-current"/>{FLOATING_EQUIPMENT.map(([type,x,y,size,duration,delay,rotation,opacity],i)=><div className={'gym-float '+type} key={i} style={{'--x':x,'--y':y,'--size':size,'--duration':duration,'--delay':delay,'--rotation':rotation,'--opacity':opacity}}><span className="equipment"><i/></span></div>)}</div>;
}
export function App(){
 const [page,setPage]=useState('coach'),[exercise,setExercise]=useState(null),[category,setCategory]=useState('All'),[plan,setPlan]=useState({sets:3,target:10,rest:45}),[voice,setVoice]=useState(true),[camera,setCamera]=useState('off'),[error,setError]=useState(''),[session,setSession]=useState(fresh),[running,setRunning]=useState(false),[clock,setClock]=useState(Date.now()),[saved,setSaved]=useState(false),[saving,setSaving]=useState(false),[history,setHistory]=useState([]),[historyError,setHistoryError]=useState(''),[actual,setActual]=useState(''),[detected,setDetected]=useState(''),[navOpen,setNavOpen]=useState(false),[autoDetect,setAutoDetect]=useState(false),[gestures,setGestures]=useState(false),[recognition,setRecognition]=useState(null),[assetsReady,setAssetsReady]=useState(null),[activeRoutine,setActiveRoutine]=useState(null),[routineMessage,setRoutineMessage]=useState(''),[gestureStatus,setGestureStatus]=useState({state:'ready',progress:0});
 const video=useRef(null),canvas=useRef(null),stream=useRef(null),model=useRef(null),raf=useRef(0),generation=useRef(0),lastVoice=useRef({text:'',time:0}),counter=useRef(null),live=useRef(session),settings=useRef({exercise,plan,voice,running}),mounted=useRef(true),startGate=useRef(null),recognizer=useRef(new MotionRecognizer()),gesture=useRef(new GestureLatch()),symmetrySamples=useRef([]);
 settings.current={exercise,plan,voice,running,autoDetect,gestures,activeRoutine};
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
   startGate.current=null;recognizer.current.reset();gesture.current=new GestureLatch();setGestureStatus({state:'ready',progress:0});symmetrySamples.current=[];counter.current?.invalidate();settings.current.running=false;setRunning(false);setCamera('off');
   publish({...live.current,preparing:false,countdownUntil:0,autoPaused:false,ready:false,angle:null,feedback:'Camera off — enable camera to resume'});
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
     model.current=pose;setCamera('on');setAssetsReady(true);
     const sample=document.createElement('canvas');let lastFrame=-1,lastTick=0;
     function loop(now){
       if(token!==generation.current||!video.current||!canvas.current)return;
       raf.current=requestAnimationFrame(loop);
       if(now-lastTick<65||video.current.readyState<2||video.current.currentTime===lastFrame)return;
       lastTick=now;lastFrame=video.current.currentTime;
       try{
         const opts=settings.current, poseResult=framePose(pose,video.current,canvas.current,opts.exercise,sample,now,counter.current?.side);
         let s={...live.current,ready:poseResult.ready,feedback:poseResult.feedback,symmetryLive:symmetry(poseResult.features,opts.exercise)};
         if(opts.gestures){
           const triggered=gesture.current.update(crossedArms(poseResult.gesture),now);
           const status={state:gesture.current.state,progress:gesture.current.progress};
           setGestureStatus(old=>old.state===status.state&&old.progress===status.progress?old:status);
           if(triggered&&!s.finished&&!s.preparing){
             if(opts.running){pause();return;}
             if(opts.exercise){start(true);return;}
             speak('Choose an exercise or enable automatic detection first.',true);
           }
         }
         if(opts.autoDetect&&!opts.running&&!s.preparing&&!s.started&&!opts.activeRoutine){
           // Don't classify the command gesture as an exercise.
           const detected=recognizer.current.update(crossedArms(poseResult.gesture)?null:poseResult.features,now);
           if(detected){
             setRecognition(detected);
             if(detected.id!==opts.exercise){
               setExercise(detected.id);setCategory('All');settings.current.exercise=detected.id;counter.current=new RepCounter(detected.id);symmetrySamples.current=[];
               publish({...fresh(),feedback:'You are doing '+detected.name+' — ready to train'});
               speak('You are doing '+detected.name+'.',true);return;
             }
           }
         }
         if(!opts.exercise){
           s.feedback=opts.autoDetect?'Scanning movement — perform a few controlled repetitions':'Choose an exercise or enable Auto-detect';
           s.angle=null;publish(s);return;
         }
         if(startGate.current){
           const result=advanceStartGate(startGate.current,Date.now(),poseResult.ready);
           startGate.current=result.gate;
           s.angle=poseResult.ready?Math.round(poseResult.angle):null;
           s.feedback=result.seconds>0?'Get into position — workout starts soon':poseResult.ready?'Hold your position — getting ready':poseResult.feedback;
           if(result.start){
             startGate.current=null;counter.current?.invalidate();
             s={...s,preparing:false,countdownUntil:0,autoPaused:false,started:s.started||Date.now(),feedback:'Workout started — begin your reps'};
             settings.current.running=true;setRunning(true);speak('Workout started. Begin your exercise.',true);
           }
           publish(s);return;
         }
         if(!poseResult.ready){counter.current?.invalidate();symmetrySamples.current=[];s.angle=null;if(opts.running){s.autoPaused=true;speak(poseResult.feedback);}}
         else if(opts.running&&!s.finished){
           if(s.autoPaused){s.autoPaused=false;counter.current?.invalidate();symmetrySamples.current=[];speak('Body detected. Continue your workout.',true);}
           if(s.restUntil>Date.now()){s.feedback='Rest — next set begins soon';s.angle=Math.round(poseResult.angle);counter.current?.invalidate();}
           else {
             if(s.restUntil){s.restUntil=0;counter.current=new RepCounter(opts.exercise);symmetrySamples.current=[];speak('Next set. Get ready.',true);}
             const before=counter.current.reps;
             const out=counter.current.update(poseResult.angle,poseResult.score,now,poseResult.side);
             s.angle=out.angle;s.phase=out.phase;
             if(s.symmetryLive&&!s.symmetryLive.alternating&&(counter.current.motionAt!==null||out.reps>before))symmetrySamples.current.push(s.symmetryLive.difference);
             if(out.phase==='waiting'||(out.phase==='ready'&&counter.current.motionAt===null&&out.reps===before))symmetrySamples.current=[];

             if(poseResult.score<85)speak(poseResult.feedback);
             if(out.reps>before){
               const score=out.scores.at(-1);s.reps++;s.inSet++;s.scores=[...s.scores,score];s.timings=[...s.timings,out.timings.at(-1)];s.symmetryScores=[...s.symmetryScores,symmetrySamples.current.length>=3?measuredAverage(symmetrySamples.current):null];symmetrySamples.current=[];speak(String(s.inSet),true);
               if(s.inSet===opts.plan.target){s.sets++;s.inSet=0;
                 if(s.sets===opts.plan.sets){s.finished=true;s.feedback='Workout complete! Save your results.';settings.current.running=false;setRunning(false);speak('Workout complete. Great job!',true);}
                 else{s.restUntil=Date.now()+opts.plan.rest*1000;speak('Set complete. Time to rest.',true);}
               }
             }else if(poseResult.score>=85&&s.phase==='ready'&&out.angle!==null&&(EXERCISES[opts.exercise].start==='high'?out.angle<EXERCISES[opts.exercise].high-15:out.angle>EXERCISES[opts.exercise].low+15)){s.feedback=EXERCISES[opts.exercise].cue;speak(s.feedback);}
           }
         } else if(poseResult.ready){s.angle=Math.round(poseResult.angle);if(s.finished)s.feedback='Workout complete! Save your results.';else if(!opts.running)s.feedback='Body detected — ready to train';}
         publish(s);
       }catch(e){stopCamera();setError('Pose tracking stopped: '+e.message);}
     }
     raf.current=requestAnimationFrame(loop);
   }catch(e){if(token!==generation.current)return;stopCamera();setError(e.name==='NotAllowedError'?'Camera access was denied. Allow camera access for this site in your browser settings (on iPhone or iPad, check Safari website settings), then try again.':e.name==='NotFoundError'?'No camera was found. Connect a camera and try again.':e.name==='NotReadableError'?'Camera is in use by another app. Close that app and retry.':'Could not start camera or pose model: '+e.message);}
 }
 function reset(){startGate.current=null;recognizer.current.reset();symmetrySamples.current=[];counter.current=exercise?new RepCounter(exercise):null;settings.current.running=false;setRunning(false);publish(fresh());setSaved(false);setError('');}
 function changeExercise(id){if(activeRoutine||(live.current.started&&!saved)||live.current.preparing)return;setAutoDetect(false);setRecognition(null);recognizer.current.reset();symmetrySamples.current=[];setExercise(id);counter.current=new RepCounter(id);publish(fresh());setSaved(false);}
 function toggleAuto(){
   const enabled=!autoDetect;
   setAutoDetect(enabled);setRecognition(null);recognizer.current.reset();
   if(enabled){
     setExercise(null);settings.current.exercise=null;counter.current=null;symmetrySamples.current=[];setSaved(false);publish(fresh());
     speak('Automatic exercise detection enabled. Show me an exercise.',true);
   }
 }
 function toggleGestures(){
   const enabled=!gestures;gesture.current=new GestureLatch();setGestureStatus({state:'ready',progress:0});setGestures(enabled);
   if(enabled)speak('Gesture controls enabled. Cross your hands over your shoulders.',true);
 }
 function start(fromGesture=false){
   if((fromGesture===true?!model.current:camera!=='on')||!settings.current.exercise||live.current.finished||startGate.current)return;
   const handsFree=fromGesture===true;
   startGate.current=createStartGate(Date.now(),handsFree?0:10000);
   counter.current?.invalidate();symmetrySamples.current=[];settings.current.running=false;setRunning(false);
   publish({...live.current,preparing:true,countdownUntil:startGate.current.deadline,autoPaused:false,feedback:handsFree?'Gesture accepted — get into position':'Get into position — ten seconds to start'});
   speak(handsFree?'Gesture accepted. Get ready.':'Get ready. You have ten seconds to move into position.',true);
 }
 function cancelStart(){
   startGate.current=null;counter.current?.invalidate();symmetrySamples.current=[];settings.current.running=false;setRunning(false);
   publish({...live.current,preparing:false,countdownUntil:0,autoPaused:false,feedback:'Countdown cancelled'});
   speak('Countdown cancelled',true);
 }
 function pause(){startGate.current=null;settings.current.running=false;setRunning(false);counter.current?.invalidate();symmetrySamples.current=[];publish({...live.current,preparing:false,countdownUntil:0,autoPaused:false,feedback:'Workout paused'});speak('Workout paused',true);}
 function beginRoutine(r){
   const run={...r,runId:crypto.randomUUID(),index:0};setActiveRoutine(run);setRoutineMessage('');setAutoDetect(false);selectRoutineStep(run);setPage('coach');
 }
 function selectRoutineStep(run){
   const step=run.steps[run.index];setExercise(step.exercise);setPlan({sets:step.sets,target:step.target,rest:step.rest});
   counter.current=new RepCounter(step.exercise);startGate.current=null;settings.current.running=false;setRunning(false);symmetrySamples.current=[];setSaved(false);publish(fresh());
 }
 function endRoutine(){
   if(!confirm('End this routine? Saved exercises will be kept; the current unsaved exercise will be discarded.'))return;
   setActiveRoutine(null);setRoutineMessage('Routine ended. Saved workouts remain in History.');reset();
 }
 async function save(){
   const s=live.current;if(saving||saved||!s.reps)return;pause();setSaving(true);setError('');
   const routine=activeRoutine?{id:activeRoutine.runId,name:activeRoutine.name,step:activeRoutine.index+1,total:activeRoutine.steps.length}:null;
   const analytics=s.timings.length===s.reps&&s.symmetryScores.length===s.reps?{timings:s.timings,symmetry:s.symmetryScores}:null;
   try{
     await workoutStorage().save({exercise,reps:s.reps,sets:s.sets+(s.inSet>0?1:0),seconds:Math.min(86400,Math.floor((Date.now()-s.started)/1000)),scores:s.scores,analytics,routine});
     await loadHistory();
     if(activeRoutine&&s.finished&&activeRoutine.index+1<activeRoutine.steps.length){
       const next={...activeRoutine,index:activeRoutine.index+1};setActiveRoutine(next);selectRoutineStep(next);speak('Exercise saved. Next exercise: '+EXERCISES[next.steps[next.index].exercise].name,true);
     }else{
       publish({...live.current,finished:true,feedback:'Workout saved locally'});setSaved(true);
       if(activeRoutine){setRoutineMessage(s.finished?'Routine complete! All exercises saved.':'Partial exercise saved. Routine ended.');setActiveRoutine(null);}
     }
   }catch(e){setError('Could not save results. '+(browserStorageMode?'Check that browser storage is available. ':'Keep this page open and retry after starting the backend. ')+e.message);}finally{setSaving(false);}
 }
 async function loadHistory(){try{setHistory(await workoutStorage().list());setHistoryError('');}catch(e){setHistoryError(browserStorageMode?'Cannot read workout history from this browser.':'Cannot reach the local workout API. Start the backend and retry.');}}
 useEffect(()=>{mounted.current=true;loadHistory();localAssetsReady().then(value=>{if(mounted.current)setAssetsReady(value);});const i=setInterval(()=>setClock(Date.now()),250);return()=>{mounted.current=false;clearInterval(i);generation.current++;cancelAnimationFrame(raf.current);stream.current?.getTracks().forEach(t=>t.stop());model.current?.close();window.speechSynthesis?.cancel();};},[]);
 function navigate(next){if(next!=='coach'&&camera!=='off')stopCamera();if(next==='accuracy')setDetected(String(live.current.reps));if(next==='history')loadHistory();setPage(next);setNavOpen(false);}
 const locked=(!!session.started&&!saved)||session.preparing, countdown=Math.min(10,Math.max(0,Math.ceil((session.countdownUntil-clock)/1000))), rest=Math.max(0,Math.ceil((session.restUntil-clock)/1000)), total=plan.sets*plan.target;
 const avg=session.scores.length?Math.round(session.scores.reduce((a,b)=>a+b,0)/session.scores.length):null;
 const current=EXERCISES[exercise]??null;
 const tempo=summarizeTempo(session.timings),gap=measuredAverage(session.symmetryScores);
 const categories=['All','Upper body','Lower body','Core','Cardio'];
 const compared=actual.trim()!==''&&detected.trim()!==''?accuracy(Number(actual),Number(detected)):null;
 const totalHistory=history.reduce((n,h)=>n+h.reps,0);
 async function remove(id){try{await workoutStorage().remove(id);await loadHistory();}catch{setHistoryError('Delete failed. Please retry.');}}
 return <div className="shell"><MotionScene/>
 {navOpen&&<button className="mobile-nav-backdrop" aria-label="Close navigation" onClick={()=>setNavOpen(false)}/>}
 <aside id="workspace-nav" className={navOpen?'sidebar open':'sidebar'}><div className="brand"><span className="brand-icon"><Activity size={26}/></span><div>FitCoach<span>AI</span><small>PERSONAL TRAINING SYSTEM</small></div></div><button className="mobile-nav-close icon-btn" aria-label="Close navigation menu" onClick={()=>setNavOpen(false)}><X size={20}/></button><div className="nav-label">WORKSPACE</div>
 {pages.map(([id,name,Icon])=><button key={id} className={'nav '+(id===page?'selected':'')} onClick={()=>navigate(id)}><Icon size={19}/>{name}<ChevronRight size={14}/></button>)}
 <div className="privacy"><ShieldCheck size={22}/><b>Private by design</b><p>Camera frames stay on your device. {browserStorageMode?'Workout history stays in this browser.':'Only workout results are stored locally.'}</p></div><div className="sidebar-footer">FITCOACH AI <span>v1.0</span></div></aside>
 <main><header><div className="breadcrumb"><button className="mobile-menu icon-btn" aria-label="Open navigation menu" aria-expanded={navOpen} aria-controls="workspace-nav" onClick={()=>setNavOpen(!navOpen)}>{navOpen?<X/>:<Menu/>}</button>Dashboard <ChevronRight size={15}/> <b>{pages.find(x=>x[0]===page)[1]}</b></div><span className="local"><i/> {assetsReady===true?(browserStorageMode?'Private browser storage · on-device AI':'Offline-ready · local processing'):assetsReady===false?'Local model setup needed':'Checking local model'}</span></header>
 {page==='coach'&&<><section className="heading"><div><div className="eyebrow">YOUR TRAINING SPACE</div><h1>Move with <em>confidence.</em></h1><p>Real-time guidance for every rep.</p></div><button className="secondary" aria-pressed={voice} onClick={()=>setVoice(!voice)}>{voice?<Volume2 size={18}/>:<VolumeX size={18}/>} Voice {voice?'on':'off'}</button></section>
 {activeRoutine&&<div className="routine-banner"><div><b>{activeRoutine.name}</b><small>Exercise {activeRoutine.index+1} of {activeRoutine.steps.length} · {current.name}</small></div><button className="secondary" onClick={endRoutine}>End routine</button></div>}{routineMessage&&<div className="routine-banner" role="status">{routineMessage}<button className="icon-btn" onClick={()=>setRoutineMessage('')}>×</button></div>}
 <section className="panel coach-tools"><div><button className={autoDetect?'primary':'secondary'} aria-pressed={autoDetect} disabled={locked||!!activeRoutine} onClick={toggleAuto}><Brain size={18}/> Auto-detect {autoDetect?'on':'off'}</button><p>{autoDetect?(recognition?'Detected: '+recognition.name:'Scanning — perform a few controlled reps; ambiguous movements remain unselected.'):'Choose an exercise manually or enable recognition.'}</p></div><div><button className={gestures?'primary':'secondary'} aria-pressed={gestures} onClick={toggleGestures}><Hand size={18}/> Gestures {gestures?'on':'off'}</button><p>Face the camera, cross your hands over opposite shoulders for about half a second. Release to re-arm.</p>{gestures&&<div className="gesture-meter" role="status"><div><i style={{width:(gestureStatus.progress*100)+'%'}}/></div><span>{gestureStatus.state==='release'?'Gesture accepted — release hands':gestureStatus.state==='holding'?'Gesture detected — hold briefly':'Ready for your gesture'}</span></div>}</div></section>
 <section className="exercise-picker"><div className="picker-header"><div><h2>Exercise library</h2><p>{Object.keys(EXERCISES).length} tracked exercises</p></div><div className="exercise-filters" aria-label="Filter exercises">{categories.map(c=><button key={c} className={category===c?'filter-chip active':'filter-chip'} aria-pressed={category===c} onClick={()=>setCategory(c)}>{c}</button>)}</div></div><div className="exercise-list">{Object.entries(EXERCISES).filter(([id,ex])=>category==='All'||ex.category===category).map(([id,ex])=><button key={id} disabled={locked||!!activeRoutine} onClick={()=>changeExercise(id)} className={'exercise '+(exercise===id?'active':'')}><div className="exercise-icon"><Dumbbell size={22}/></div><div><b>{ex.name}</b><small>{ex.description}</small></div>{exercise===id&&<Check size={18}/>}</button>)}</div></section>
 <div className="coach-grid"><section className="camera-card panel"><div className="card-top"><div><Camera size={19}/> <b>Live camera</b></div><span className={'status '+(camera==='on'?'green':'')}>{camera==='on'?'● Camera active':camera==='loading'?'Connecting…':'○ Camera off'}</span></div>
 <div className={"camera-stage "+(camera!=='on'?'camera-inactive':'')}><video ref={video} autoPlay muted playsInline style={{visibility:camera==='off'?'hidden':'visible'}}/><canvas ref={canvas}/>{camera!=='on'&&<div className="camera-placeholder"><div className="scan"><ScanLine size={68}/></div><h2>{camera==='loading'?'Initializing pose tracking':'Your camera is off'}</h2><p>{camera==='loading'?'Loading the camera and pose model.':current?current.view+' · '+current.position:'Choose an exercise or turn on Auto-detect.'}</p><button className="primary" onClick={camera==='loading'?stopCamera:enableCamera}>{camera==='loading'?<X size={18}/>:<Camera size={18}/>} {camera==='loading'?'Cancel':'Enable camera'}</button></div>}{camera==='on'&&<span className={'frame-badge '+(session.ready?'ok':'')}>{!current?(autoDetect?'● Detecting exercise':'● Select exercise'):session.ready?'● Body in frame':'● Adjust setup'}</span>}{camera==='on'&&autoDetect&&recognition&&<div className="recognized-overlay"><Brain size={18}/><div><small>EXERCISE DETECTED</small><strong>{recognition.name}</strong></div></div>}{session.preparing&&<div className="countdown-overlay" role="status"><small>{countdown>0?'GET READY':'WAITING FOR POSITION'}</small>{countdown>0?<strong>{countdown}</strong>:<ScanLine size={34}/>}<span>{countdown>0?'Step back into the frame':'AI will start when your body is visible'}</span></div>}</div>
 <div className="feedback"><div className="feedback-icon"><Activity size={22}/></div><div><small>LIVE FORM FEEDBACK</small><b>{session.preparing?(countdown>0?'Starting in '+countdown+' seconds — step back':session.feedback):rest?('Rest · '+formatTime(rest)):session.autoPaused?'Tracking paused — return to the frame':session.feedback}</b></div>{camera==='on'&&<button title="Turn camera off" className="icon-btn" onClick={stopCamera}><CameraOff size={20}/></button>}</div>
 {error&&<div className="error"><TriangleAlert size={18}/>{error}</div>}</section>
 <section className="metrics panel"><div className="card-top"><b>Current workout</b><span className="status">{current?.name??'No exercise selected'}</span></div><div className="rep-hero"><div className="ring" style={{'--progress':(session.reps/total*100)+'%'}}><div><strong>{session.reps}</strong><small>OF {total} REPS</small></div></div><p>Set {Math.min(session.sets+1,plan.sets)} of {plan.sets} · {session.inSet} / {plan.target} reps</p></div>
 <div className="stats"><div><small>FORM SCORE</small><b>{avg===null?'—':avg}<span>{avg!==null?'%':''}</span></b></div><div><small>{current?.joints.toUpperCase()??'JOINT ANGLE'}</small><b>{session.angle??'—'}<span>{session.angle!==null?'°':''}</span></b></div></div>
 <div className="advanced-stats"><div><small>AVG REP TEMPO</small><b>{tempo.total===null?'—':tempo.total+'s'}</b><small>{tempo.outward===null?'':tempo.outward+'s out · '+tempo.return+'s return'}</small></div><div><small>LEFT / RIGHT ANGLE</small><b>{session.symmetryLive?session.symmetryLive.left+'° / '+session.symmetryLive.right+'°':'—'}</b><small>{session.symmetryLive?.alternating?'Unilateral movement':gap===null?'Both sides needed':'Avg difference '+gap+'°'}</small></div></div>
 {rest>0&&<div className="rest"><Timer size={18}/> Rest timer <strong>{formatTime(rest)}</strong></div>}
 <div className="actions"><button className="primary" disabled={!running&&!session.preparing&&(camera!=='on'||!current||session.finished||saved)} onClick={session.preparing?cancelStart:running?pause:start}>{session.preparing?<X size={18}/>:running?<Pause size={18}/>:<Play size={18}/>} {session.preparing?'Cancel countdown':running?'Pause':session.started?'Resume':'Start workout'}</button><button className="secondary" onClick={()=>{if(!locked||confirm('Discard this unsaved workout?'))reset();}}><RotateCcw size={17}/> Reset</button></div>
 {camera==='on'&&!session.finished&&!saved&&<p className="start-hint" role="status">{session.preparing?(countdown>0?'Starting in '+countdown+'s':'Waiting for your body to be visible…'):session.autoPaused?'Auto-paused: tracking will resume when you return.':!current?'Choose an exercise or wait for auto-detection.':!running?'Click start, or use a gesture.':'Workout active'}</p>}<div className="rep-scores">{session.scores.length>0&&<><small>REP SCORES</small><div>{session.scores.slice(-12).map((score,i)=><span key={i} title={'Rep '+(session.scores.length-Math.min(12,session.scores.length)+i+1)}>{score}%</span>)}</div></>}</div><button className="secondary full" disabled={!session.reps||saved||saving} onClick={save}>{saved?<Check size={17}/>:<ShieldCheck size={17}/>} {saved?'Saved locally':saving?'Saving…':activeRoutine?(session.finished?(activeRoutine.index+1<activeRoutine.steps.length?'Save & next exercise':'Save & finish routine'):'Save partial & end routine'):'Save workout'}</button></section></div>
 <div className="bottom-grid"><section className="panel setup"><div className="card-top"><div><Settings size={18}/><b>Workout plan</b></div></div><div className="fields">{[['sets','Sets',1,10],['target','Reps per set',1,50],['rest','Rest seconds',5,300]].map(([k,label,min,max])=><label key={k}>{label}<input type="number" min={min} max={max} value={plan[k]} disabled={locked||!!activeRoutine} onChange={e=>setPlan(p=>({...p,[k]:Math.min(max,Math.max(min,Number(e.target.value)||min))}))}/></label>)}</div><p>{total} target reps · {plan.rest}s between sets</p></section><section className="panel setup"><div className="card-top"><div><ScanLine size={19}/><b>Camera setup</b></div></div><ul><li>{current?<><strong>{current.view}:</strong> {current.position}</>:'Select an exercise for its camera position guide.'}</li><li>Use good lighting and keep your entire body visible.</li><li>For single-side movements, use the side closer to the camera.</li></ul></section></div>
 {exercise&&<Demo key={exercise} exercise={exercise}/>}
 <div className="safety"><TriangleAlert size={19}/><span>Stop if you feel pain. FitCoachAI provides general exercise feedback, not medical advice.</span></div></>}
 {page==='routines'&&<Routines onStart={beginRoutine} locked={locked||!!activeRoutine}/>}
 {page==='history'&&<><section className="heading"><div><div className="eyebrow">YOUR PROGRESS</div><h1>Training <em>history.</em></h1><p>Track completed workouts and personal records.</p></div><div className="routine-actions"><button className="secondary" onClick={loadHistory}><RotateCcw size={17}/> Refresh</button><button className="primary" disabled={!history.length} onClick={()=>downloadReport(history)}><Download size={17}/> Export PDF</button></div></section>{historyError&&<div className="error">{historyError}</div>}<div className="history-summary"><div className="panel"><Activity/><small>WORKOUTS</small><strong>{history.length}</strong></div><div className="panel"><Flame/><small>TOTAL REPS</small><strong>{totalHistory}</strong></div><div className="panel"><ChartNoAxesCombined/><small>BEST FORM</small><strong>{history.length?Math.max(...history.map(h=>h.average_score))+'%':'—'}</strong></div></div>
 <section className="panel history-panel"><div className="card-top"><b>Reps over time</b><span className="status">Last 12 workouts</span></div>{history.length?<div className="chart">{history.slice(0,12).reverse().map(h=><div key={h.id} className="bar-col" title={new Date(h.created_at).toLocaleString()+' · '+EXERCISES[h.exercise].name+' · '+h.reps+' reps'}><span>{h.reps}</span><div style={{height:Math.max(6,h.reps/Math.max(...history.slice(0,12).map(x=>x.reps))*120)+'px'}}/><small>{new Date(h.created_at).toLocaleDateString(undefined,{month:'short',day:'numeric'})}</small></div>)}</div>:<p className="empty">No saved workouts yet. Start your first session in Live coach.</p>}</section>
 <section className="panel history-panel"><div className="card-top"><b>Performance trends</b><span className="status">Recent workouts</span></div>{history.length?<div className="trend-grid"><div><h3>Form score (%)</h3><div className="chart">{history.slice(0,12).reverse().map(h=><div key={h.id} className="bar-col"><span>{h.average_score}</span><div style={{height:Math.max(4,h.average_score*1.2)+'px'}}/><small>{new Date(h.created_at).toLocaleDateString(undefined,{month:'short',day:'numeric'})}</small></div>)}</div></div><div><h3>Average rep tempo (seconds)</h3>{history.some(h=>h.analytics?.tempo?.total!=null)?<div className="chart">{history.filter(h=>h.analytics?.tempo?.total!=null).slice(0,12).reverse().map(h=><div key={h.id} className="bar-col"><span>{h.analytics.tempo.total}</span><div style={{height:Math.max(4,h.analytics.tempo.total/Math.max(...history.filter(x=>x.analytics?.tempo?.total!=null).map(x=>x.analytics.tempo.total))*120)+'px'}}/><small>{new Date(h.created_at).toLocaleDateString(undefined,{month:'short',day:'numeric'})}</small></div>)}</div>:<p className="empty">Record a workout with tempo tracking to see this trend.</p>}</div></div>:<p className="empty">Save a workout to see performance trends.</p>}</section>
 <section className="panel history-panel"><div className="card-top"><b>Personal bests</b></div><div className="best-grid">{Object.entries(EXERCISES).map(([id,ex])=>{const rows=history.filter(h=>h.exercise===id);return <div key={id}><b>{ex.name}</b><strong>{rows.length?Math.max(...rows.map(h=>h.reps)):'—'}</strong><small>most reps in a workout</small></div>})}</div></section>
 <section className="panel history-panel"><div className="card-top"><b>Workout log</b></div>{history.length?<div className="table-scroll"><table><thead><tr><th>Date</th><th>Exercise</th><th>Reps</th><th>Sets</th><th>Score</th><th>Duration</th><th>Tempo</th><th>Angle gap</th><th>Routine</th><th/></tr></thead><tbody>{history.map(h=><tr key={h.id}><td>{new Date(h.created_at).toLocaleString()}</td><td>{EXERCISES[h.exercise].name}</td><td>{h.reps}</td><td>{h.sets}</td><td>{h.average_score}%</td><td>{formatTime(h.seconds)}</td><td>{h.analytics?.tempo?.total==null?'—':h.analytics.tempo.total+'s'}</td><td>{h.analytics?.symmetry==null?'—':h.analytics.symmetry+'°'}</td><td>{h.routine? h.routine.name+' ('+h.routine.step+'/'+h.routine.total+')':'—'}</td><td><button className="icon-btn" title="Delete workout" onClick={()=>confirm('Delete this workout permanently?')&&remove(h.id)}><Trash2 size={17}/></button></td></tr>)}</tbody></table></div>:<p className="empty">Your completed sessions will appear here.</p>}</section></>}
 {page==='accuracy'&&<><section className="heading"><div><div className="eyebrow">VALIDATION</div><h1>Accuracy <em>lab.</em></h1><p>Compare your manually counted reps with the detected count.</p></div></section><section className="panel accuracy-panel"><div className="card-top"><div><Target size={20}/><b>Rep count comparison</b></div></div><div className="fields"><label>Actual reps<input type="number" min="0" step="1" value={actual} placeholder="Enter actual count" onChange={e=>setActual(e.target.value)}/></label><label>Detected reps<input type="number" min="0" step="1" value={detected} onChange={e=>setDetected(e.target.value)}/></label></div><p><button className="secondary" onClick={()=>setDetected(String(live.current.reps))}>Use current workout count ({live.current.reps})</button></p>{compared?<div className="accuracy-result"><div><small>COUNT ACCURACY</small><strong>{compared.percent.toFixed(1)}%</strong></div><div><small>ABSOLUTE ERROR</small><strong>{compared.error}</strong></div></div>:<p className="empty">Enter two non-negative whole numbers to compare counts.</p>}<p>Accuracy = max(0, 100 × (1 − absolute error / actual reps)). Zero actual reps scores 100% only when the app also counts zero. This is a count comparison, not validation of form scores or a clinical assessment.</p></section></>}
 <footer>FitCoachAI <span>Made for private, mindful training.</span></footer>
 </main></div>;
}
if(typeof document!=='undefined'&&document.getElementById('root'))createRoot(document.getElementById('root')).render(<App/>);
