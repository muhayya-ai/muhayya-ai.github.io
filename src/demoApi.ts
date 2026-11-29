const prefix='muhayya-demo-v1:'
const read=<T>(key:string,fallback:T):T=>{try{return JSON.parse(localStorage.getItem(prefix+key)||'null')??fallback}catch{return fallback}}
const write=(key:string,value:unknown)=>localStorage.setItem(prefix+key,JSON.stringify(value))
const now=()=>new Date().toISOString()
const userDefault={id:1,name:'Demo User',email:'demo@example.com',organization:'Demo',preferred_language:'ar',notifications_enabled:true,created_at:now()}
const db=()=>new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('muhayya-demo-images-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('images');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})
async function imageOp(mode:IDBTransactionMode, action:(s:IDBObjectStore)=>IDBRequest){const d=await db();try{return await new Promise<any>((resolve,reject)=>{const tx=d.transaction('images',mode);const r=action(tx.objectStore('images'));tx.oncomplete=()=>resolve(r.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)})}finally{d.close()}}
export async function resetDemo(){await imageOp('readwrite',s=>s.clear());for(const k of Object.keys(localStorage))if(k.startsWith(prefix))localStorage.removeItem(k);sessionStorage.removeItem('muhayya-demo-token');location.reload()}
export async function demoFetch(url:string,options:RequestInit={}):Promise<Response>{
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
 if(path==='/analysis/status')return json({mode:'demo',available:false,model_version:'not-connected'});
 if(path==='/dashboard')return json({total_assessments:rows.length,completed_assessments:0,verification_assessments:0,generated_reports:0,latest_assessment:null});
 if(path==='/standards'||path==='/reports'||path==='/notifications')return json([]);
 if(path.startsWith('/reports/'))return fail('Actual reports are unavailable in this demo. / التقارير الفعلية غير متاحة في النسخة الاستعراضية.',409);
 if(path==='/assessments'){if(method==='POST'){if(!facility)return fail('Facility required',409);const a={...body,id:Date.now(),facility_name:facility.name,facility_type:facility.facility_type,facility_public_id:facility.public_id,location:facility.location,workflow_step:3,status:'draft',readiness_score:null};write('assessments',[a,...rows]);return json(a)}return json(rows)}
 const m=path.match(/^\/assessments\/(\d+)(?:\/(\w+))?$/);
 if(m){const id=Number(m[1]),a=rows.find(r=>r.id===id);if(!a)return fail('Assessment not found',404);const sub=m[2];
 if(!sub){if(method==='PATCH'){const updated={...a,...body,id,status:'draft',readiness_score:null};write('assessments',rows.map(r=>r.id===id?updated:r));return json(updated)}if(method==='DELETE'){for(const i of imgs.filter(x=>x.assessment_id===id))await imageOp('readwrite',s=>s.delete(i.id));write('images',imgs.filter(x=>x.assessment_id!==id));write('assessments',rows.filter(r=>r.id!==id));return json(null)}return json(a)}
 if(sub==='analyze')return fail('The intelligent analysis service is currently unavailable.',409);
 if(sub==='results')return json([]);
 if(sub==='measurements')return json(Object.entries(a.measurements||{}).filter(([k])=>!k.endsWith('_source')).map(([name,value],id)=>({id,name,value,source:a.measurements[name+'_source']||'user-provided',verification_status:'requires_verification'})));
 if(sub==='images'){if(method==='POST'&&options.body instanceof FormData){const fd=options.body;const added:{id:number,assessment_id:number,filename:string,category:string,note:string}[]=[];for(const f of fd.getAll('files')){if(!(f instanceof File)||!['image/jpeg','image/png'].includes(f.type)||f.size>10*1024*1024)return fail('Only JPG/PNG up to 10 MB');const bitmap=await createImageBitmap(f);const valid=bitmap.width>=320&&bitmap.height>=320;bitmap.close();if(!valid)return fail('Image resolution too low');const item={id:Date.now()+added.length,assessment_id:id,filename:f.name,category:String(fd.get('category')||''),note:String(fd.get('note')||'')};await imageOp('readwrite',s=>s.put(f,item.id));added.push(item)}write('images',[...imgs,...added]);return json(added)}return json(imgs.filter(x=>x.assessment_id===id))}}
 const im=path.match(/^\/images\/(\d+)(\/file)?$/);if(im){const id=Number(im[1]);if(method==='DELETE'){await imageOp('readwrite',s=>s.delete(id));write('images',imgs.filter(x=>x.id!==id));return json(null)}const blob=await imageOp('readonly',s=>s.get(id));return blob?new Response(blob):fail('Image not found',404)}
 return fail('Unavailable in demo',404)
 }catch(e){return fail(e instanceof Error?e.message:'Demo request failed',500)}
}
