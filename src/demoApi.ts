import { accessibilityStandards } from './accessibilityStandards'
import { MODEL_VERSION } from './modelVersion'
import { inspectPhoto, type PhotoQuality } from './imageQuality'
import type { AnalysisProgress } from './assessmentInsights'
import { summarizeRampCriteria } from './rampCriteria'
import { reportReference } from './presentationReferences'

import {
  readLocal,
  removeLocal,
  writeLocal,
  localImages,
  clearDemoData
} from './demoStorage'

const read = readLocal
const write = writeLocal

const now=()=>new Date().toISOString()
const userDefault={id:1,name:'Demo User',email:'demo@example.com',organization:'Demo',preferred_language:'ar',notifications_enabled:true,created_at:now()}

export async function resetDemo() {
  await clearDemoData()
  location.reload()
}

export async function demoFetch(url:string,options:RequestInit={},onProgress?:(progress:AnalysisProgress)=>void):Promise<Response>{
 const path=url.replace(/^\/api/,'').split('?')[0], method=options.method||'GET';const json=(v:unknown,status=200)=>new Response(JSON.stringify(v),{status,headers:{'Content-Type':'application/json'}});const fail=(detail:string,status=400)=>json({detail},status)
 try{
 const body=typeof options.body==='string'?JSON.parse(options.body):{};
 const rows=read<any[]>('assessments',[]), imgs=read<any[]>('images',[]);const facility=read<any>('facility',null);const user=read('user',userDefault);
 if(path==='/public/contact')return json({});
 if(path==='/auth/login')return json({access_token:'demo-only',token_type:'bearer'});
 if(path==='/auth/register')return json({id:1});
 if(path==='/auth/me'){if(method==='PATCH'){const u={...user,name:String(body.name||user.name),email:userDefault.email,organization:String(body.organization||''),preferred_language:body.preferred_language||user.preferred_language,notifications_enabled:body.notifications_enabled??user.notifications_enabled};write('user',u);return json(u)}return json(user)}
 if(path==='/auth/change-password'||path==='/support/messages'||path.startsWith('/privacy/requests'))return fail('Demo only — no request was sent. / نسخة استعراضية — لم يُرسل أي طلب.',403);
 if(path==='/facilities/me'){if(method==='PUT'){const f={...body,id:1,public_id:'DEMO-001',is_demo:true,identification_verification_status:'not_verified',created_at:facility?.created_at||now()};write('facility',f);return json(f)}return json(facility)}
 if(path==='/analysis/status')return json({mode:'real',available:true,model_version:MODEL_VERSION});
 if(path==='/dashboard'){const latest=rows.find(r=>['completed','verification'].includes(r.status)); const image=latest?imgs.find(i=>i.assessment_id===latest.id):null;return json({total_assessments:rows.length,completed_assessments:rows.filter(r=>r.status==='completed').length,verification_assessments:rows.filter(r=>r.status==='verification').length,generated_reports:read<any[]>('reports',[]).filter(r=>rows.some(a=>a.id===r.id)).length,latest_assessment:latest?{...latest,image_id:image?.id??null}:null});}
 
if(path==='/reports'){
  const reports = read<any[]>('reports',[]);

  if(method==='POST'){
    const assessment = rows.find(
      r=>r.id===Number(body.assessment_id)
    );

    if(!assessment)
      return fail('Assessment not found',404);

    const report = {
      id:assessment.id,
      reference:reportReference(assessment.id),
      generated_at:now()
    };

    write('reports',[
      report,
      ...reports.filter(r=>r.id!==report.id)
    ]);

    return json(report);
  }

  return json(
    reports.filter(r=>rows.some(a=>a.id===r.id)).map(r=>({...r,reference:reportReference(r.id)}))
  );
}

if(path==='/standards')
  return json(accessibilityStandards);

if(path==='/notifications')
  return json([]);

 if(path.startsWith('/reports/'))return fail('Actual reports are unavailable in this demo. / التقارير الفعلية غير متاحة في النسخة الاستعراضية.',409);
 if(path==='/assessments'){if(method==='POST'){if(!facility)return fail('Facility required',409);const a={...body,id:Date.now(),facility_name:facility.name,facility_type:facility.facility_type,facility_public_id:facility.public_id,location:facility.location,workflow_step:3,status:'draft',readiness_score:null};write('assessments',[a,...rows]);return json(a)}return json(rows)}
 const m=path.match(/^\/assessments\/(\d+)(?:\/(\w+))?$/);
 if(m){const id=Number(m[1]),a=rows.find(r=>r.id===id);if(!a)return fail('Assessment not found',404);const sub=m[2];
 if(!sub){if(method==='PATCH'){const updated={...a,...body,id,...(Object.keys(body).every(k=>['assessment_name','notes','assessment_date'].includes(k))?{}:{status:'draft',readiness_score:null})};write('assessments',rows.map(r=>r.id===id?updated:r));return json(updated)}if(method==='DELETE'){for(const i of imgs.filter(x=>x.assessment_id===id))await localImages.delete(i.id);write('images',imgs.filter(x=>x.assessment_id!==id));write('assessments',rows.filter(r=>r.id!==id));removeLocal('draft-inputs-'+id);removeLocal('results-'+id);write('reports',read<any[]>('reports',[]).filter(r=>r.id!==id));return json(null)}return json(a)}
 
if(sub==='analyze'){

  if (
    !Array.isArray(a.categories) ||
    a.categories.length !== 1 ||
    a.categories[0] !== 'ramps' ||
    imgs.some(x =>
      x.assessment_id === id &&
      x.category &&
      !['ramp','ramps'].includes(x.category)
    )
  ) {
    return fail(
      'يدعم الإصدار الحالي تقييم المنحدرات فقط. / The current version supports ramp assessment only.',
      400
    );
  }


  const selected = imgs.filter(x=>x.assessment_id===id);

  if(!selected.length)
    return fail('At least one uploaded image is required');

  const progress=(phase:AnalysisProgress['phase'],completed:number)=>onProgress?.({phase,completed,total:selected.length});
  progress('loading',0);
  const {assessRamp}=await import('./rampAssessment');
  const {loadRampModel}=await import('./rampInference');
  await loadRampModel();
  const results = [];

  for(const image of selected){
    progress('analyzing',results.length);
    const blob = await localImages.get(image.id);

    if(!blob)
      return fail('Image not found',404);

    const result = await assessRamp(
      blob,
      image.id,
      selected.length===1 ? a.measurements||{} : {},
      image.category || a.categories?.[0] || ''
    );

    results.push(result);
  }

  progress('evaluating',selected.length);
  const criteria = results.flatMap(
    r=>r.criterion_evaluations
  );

  const {evaluated, readiness: score, coverage} = summarizeRampCriteria(criteria);

  const updated = {
    ...a,
    status:criteria.length && evaluated===criteria.length
      ? 'completed':'verification',
    readiness_score:score,
    assessment_coverage:coverage
  };

  const latestRows=read<any[]>('assessments',[]);
  const latest=latestRows.find(row=>row.id===id);
  const latestImages=read<any[]>('images',[]).filter(row=>row.assessment_id===id).map(row=>row.id);
  if(!latest||JSON.stringify(latest.measurements||{})!==JSON.stringify(a.measurements||{})||JSON.stringify(latest.categories)!==JSON.stringify(a.categories)||JSON.stringify(latestImages)!==JSON.stringify(selected.map(row=>row.id)))return fail('Assessment changed during analysis. Run it again. / تغيّر التقييم أثناء التحليل؛ أعيدي تشغيله.',409);
  progress('saving',selected.length);
  write('results-'+id,results);
  removeLocal('draft-inputs-'+id);

  write('assessments',
    latestRows.map(r=>r.id===id?{...latest,status:updated.status,readiness_score:updated.readiness_score,assessment_coverage:updated.assessment_coverage}:r)
  );

  return json({
    mode:'real',
    results,
    readiness_score:score,
    assessment_coverage:coverage
  });
}

if(sub==='results')
  return json(read('results-'+id,[]));

if(sub==='measurements')return json(Object.entries(a.measurements||{}).filter(([k])=>!k.endsWith('_source')).map(([name,value],id)=>({id,name,value:['ramp_width','ramp_rise','ramp_run'].includes(name)&&value!==''&&value!=null?Number((Number(value)*10).toPrecision(12)):value,unit:({ramp_width:'mm',ramp_rise:'mm',ramp_run:'mm',ramp_slope:'%',ramp_illumination:'lux'} as Record<string,string>)[name]||'',source:a.measurements[name+'_source']||'user-provided',verification_status:'requires_verification'})));
 if(sub==='images'){
    if(method==='POST'&&options.body instanceof FormData){
      const fd=options.body;
      const candidates:{file:File, quality:PhotoQuality}[]=[];
      for(const f of fd.getAll('files')){
        if(!(f instanceof File)||!['image/jpeg','image/png'].includes(f.type)||f.size>10*1024*1024)return fail('Only JPG/PNG up to 10 MB / ملفات JPG أو PNG حتى 10 ميجابايت فقط');
        let bitmap:ImageBitmap;
        try{bitmap=await createImageBitmap(f)}catch{return fail('Unable to read image / تعذر قراءة الصورة')}
        try{
          if(bitmap.width<320||bitmap.height<320)return fail('Image resolution must be at least 320 × 320 / دقة الصورة يجب ألا تقل عن 320 × 320');
          candidates.push({file:f,quality:inspectPhoto(bitmap)});
        }finally{bitmap.close()}
      }
      const added:{id:number,assessment_id:number,filename:string,category:string,note:string,quality:PhotoQuality}[]=[];
      let nextId=Math.max(Date.now(),...imgs.map(i=>Number(i.id)+1));
      try{
        for(const {file,quality} of candidates){
          const item={id:nextId++,assessment_id:id,filename:file.name,category:String(fd.get('category')||''),note:String(fd.get('note')||''),quality};
          await localImages.set(item.id,file);added.push(item)
        }
        write('images',[...imgs,...added]);
      }catch(error){for(const item of added)await localImages.delete(item.id).catch(()=>{});throw error}
      return json(added)
    }
    return json(imgs.filter(x=>x.assessment_id===id))
  }}
 const im=path.match(/^\/images\/(\d+)(\/file)?$/);if(im){const id=Number(im[1]);if(method==='DELETE'){await localImages.delete(id);write('images',imgs.filter(x=>x.id!==id));return json(null)}const blob=await localImages.get(id);return blob?new Response(blob):fail('Image not found',404)}
 return fail('Unavailable in demo',404)
 }catch(e){return fail(e instanceof Error?e.message:'Demo request failed',500)}
}
