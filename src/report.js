import {EXERCISES} from './engine';
const clean=s=>String(s??'').normalize('NFKD').replace(/[^\x20-\x7E]/g,' ').replace(/([\\()])/g,'\\$1');
const text=(s,x,y,size=11)=>`BT /F1 ${size} Tf 1 0 0 1 ${x} ${y} Tm (${clean(s)}) Tj ET\n`;
export function reportLines(rows){
 const all=rows.reduce((n,r)=>n+r.reps,0);
 const avg=rows.length?Math.round(rows.reduce((n,r)=>n+r.average_score*r.reps,0)/all):null;
 const lines=[`Workout sessions: ${rows.length}   Total reps: ${all}   Avg form: ${avg===null?'N/A':avg+'%'}`,'Only locally saved workout results are included.','Scores and angle measurements are estimates, not medical assessments.',''];
 for(const r of rows){
  const date=new Date(r.created_at).toLocaleDateString('en-GB');
  const tempo=r.analytics?.tempo?.total;
  const symmetry=r.analytics?.symmetry;
  lines.push(`${date} | ${EXERCISES[r.exercise]?.name??r.exercise} | ${r.reps} reps | ${r.average_score}% form`);
  lines.push(`Sets: ${r.sets}  Duration: ${r.seconds}s  Avg rep: ${tempo==null?'N/A':tempo+'s'}  Angle gap: ${symmetry==null?'N/A':symmetry+' deg'}`);
  if(r.routine?.name)lines.push('Routine: '+r.routine.name.slice(0,60));
 }
 return lines;
}
export function makeReport(rows,generated=new Date()){
 const lines=reportLines(rows),chunks=[];
 for(let i=0;i<lines.length;i+=35)chunks.push(lines.slice(i,i+35));
 const objects=['','<< /Type /Catalog /Pages 2 0 R >>','', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'],refs=[];
 chunks.forEach((chunk,i)=>{
   const pageId=objects.length,streamId=pageId+1;refs.push(pageId+' 0 R');
   let stream='0.07 0.12 0.24 rg 38 718 536 77 re f\n1 1 1 rg\n'+text('FitCoachAI | Workout report',54,763,23)+text(generated.toISOString().slice(0,10),54,739,11)+'0.12 0.16 0.25 rg\n';
   chunk.forEach((line,j)=>{stream+=text(line,45,694-j*17,10);});
   stream+=text('Page '+(i+1)+' of '+chunks.length,45,35,10);
   objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${streamId} 0 R >>`);
   objects.push(`<< /Length ${stream.length} >>\nstream\n${stream}endstream`);
 });
 objects[2]=`<< /Type /Pages /Kids [${refs.join(' ')}] /Count ${refs.length} >>`;
 let pdf='%PDF-1.4\n',offsets=[0];
 for(let i=1;i<objects.length;i++){offsets.push(pdf.length);pdf+=i+' 0 obj\n'+objects[i]+'\nendobj\n';}
 const xref=pdf.length;pdf+='xref\n0 '+objects.length+'\n0000000000 65535 f \n';
 offsets.slice(1).forEach(o=>{pdf+=String(o).padStart(10,'0')+' 00000 n \n';});
 pdf+=`trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
 return new Uint8Array([...pdf].map(c=>c.charCodeAt(0)));
}
export function downloadReport(rows){
 const url=URL.createObjectURL(new Blob([makeReport(rows)],{type:'application/pdf'}));
 const link=document.createElement('a');link.href=url;link.download='FitCoachAI-workout-report.pdf';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
