import { useState } from 'react'
import { AlertTriangle, CheckCircle2, CircleHelp, Image as ImageIcon, RefreshCw, ArrowUpRight, ClipboardCheck } from 'lucide-react'
import { evaluateRampCriteria,summarizeRampCriteria } from './rampCriteria'
import { inputValue,validateMeasurements,comparisonSummary,comparableFindings,type AnalysisProgress,type InsightResult } from './assessmentInsights'
import type { PhotoQuality } from './imageQuality'
import { GUIDE_URL,standardsCatalog } from './standardsCatalog'

type Values=Record<string,string>
const titles:Record<string,string[]>={'RAMP-WIDTH':['العرض الصافي','Clear width'],'RAMP-SLOPE':['نسبة الميل','Slope'],'RAMP-ILLUMINATION':['الإضاءة','Illumination']}
const language=(ar:boolean,a:string,b:string)=>ar?a:b
function statusLabel(status:string,ar:boolean){
  return status==='meets'?language(ar,'مستوفٍ','Meets'):status==='does_not_meet'?language(ar,'غير مستوفٍ','Does not meet'):language(ar,'يحتاج تحققًا','Requires verification')
}
function FindingStatus({status,ar}:{status:string,ar:boolean}){
  return <span className={`status ${status==='meets'?'meets':status==='does_not_meet'?'notMeet':'verify'}`}>{statusLabel(status,ar)}</span>
}
function unit(unit:string,ar:boolean){return ar?({'mm':'ملم','lux':'لوكس'} as Record<string,string>)[unit]||unit:unit}
function fmt(v:number|null|undefined){return v==null||!Number.isFinite(v)?'—':String(Number(v.toFixed(2)))}
export function PhotoQualityIndicator({quality,ar}:{quality?:PhotoQuality,ar:boolean}){
  if(!quality)return null
  const warnings=quality.warnings||[]
  return <div className="photo-quality"><span dir="ltr">{quality.width} × {quality.height} px</span>
    {warnings.length?<><b><AlertTriangle size={14}/>{language(ar,'راجع وضوح الصورة','Review image quality')}</b><ul>{warnings.map(w=><li key={w}>{w==='dark'?language(ar,'إضاءة منخفضة محتملة','Possibly too dark'):w==='bright'?language(ar,'سطوع زائد محتمل','Possibly overexposed'):language(ar,'تفاصيل قليلة أو ضبابية محتملة','Possibly low detail or blurred')}</li>)}</ul></>:<small>{language(ar,'لا تنبيهات في الفحص الأولي','No basic quality warnings')}</small>}
  </div>
}
export function AnalysisProgressPanel({progress,ar}:{progress:AnalysisProgress,ar:boolean}){
  const steps=[['loading',language(ar,'تهيئة النموذج','Initialize model')],['analyzing',language(ar,'تحليل الصور','Analyze images')],['evaluating',language(ar,'تقييم المعايير','Evaluate criteria')],['saving',language(ar,'حفظ النتائج','Save results')]]
  const position=steps.findIndex(([k])=>k===progress.phase)
  return <section className="analysis-stage-panel" aria-live="polite" role="status"><h3>{language(ar,'معالجة التقييم','Assessment processing')}</h3><ol>{steps.map(([k,label],i)=><li key={k} className={i===position?'current':i<position?'done':''}><span>{i<position?<CheckCircle2 size={17}/>:i===position?<i className="mini-spinner"/>:<span className="stage-dot"/>}</span><div>{label}{k==='analyzing'&&i===position&&<small>{language(ar,`الصورة ${Math.min(progress.completed+1,progress.total)} من ${progress.total}`,`Image ${Math.min(progress.completed+1,progress.total)} of ${progress.total}`)}</small>}</div></li>)}</ol><p>{language(ar,'قد تستغرق التهيئة الأولى بعض الوقت. لا تغلق الصفحة أثناء المعالجة.','Initial model loading may take a while. Keep this page open during processing.')}</p></section>
}
// Only input validation belongs in the measurement form; actual compliance is determined after analysis.
export function MeasurementValidation({values,ar,multiple=false}:{values:Values,ar:boolean,multiple?:boolean}){
  const check=validateMeasurements(values)
  if(!check.invalid.length&&!check.conflict&&!check.unitWarning&&!multiple&&check.calculated===null)return null
  return <div className="measurement-validation" aria-live="polite">
    {check.calculated!==null&&<p className="measurement-calculated"><span>{language(ar,'الميل المحسوب من الارتفاع والطول','Slope calculated from rise and run')}</span><strong dir="ltr">{fmt(check.calculated)}%</strong></p>}
    {check.invalid.length>0&&<p className="insight-warning" role="alert"><AlertTriangle size={16}/>{language(ar,'راجعي القيم: لا يُقبل رقم سالب أو عرض/طول أفقي يساوي صفرًا.','Check your inputs: negative values or zero width/run are invalid.')}</p>}
    {check.conflict&&<p className="insight-warning" role="alert"><AlertTriangle size={16}/>{language(ar,'الميل المدخل لا يتطابق مع الميل المحسوب. سيحتاج المعيار إلى تحقق؛ عدّلي أحد المدخلات أو اتركي الميل المباشر فارغًا.','Entered and calculated slopes conflict. This criterion requires verification; correct an input or leave manual slope blank.')}</p>}
    {check.unitWarning&&<p className="insight-warning"><AlertTriangle size={16}/>{language(ar,'هل أدخلت العرض بالسنتيمتر؟ تحققي من أن القياس بالملم.','Did you enter width in centimeters? Check that the measurement is in millimeters.')}</p>}
    {multiple&&<p className="insight-warning"><CircleHelp size={16}/>{language(ar,'احتساب الجاهزية يتطلب صورة واحدة لمنحدر واحد.','Readiness requires one image of one ramp.')}</p>}
  </div>
}

const actions:Record<string,string[]>={
  'RAMP-WIDTH':['راجعي العرض الصافي بين الدرابزين مع مختص، ثم أعيدي القياس.','Review clear width between handrails with a specialist, then measure again.'],
  'RAMP-SLOPE':['راجعي الارتفاع والطول والميل مع مختص، ثم أعيدي القياس.','Review rise, run and slope with a specialist, then measure again.'],
  'RAMP-ILLUMINATION':['راجعي الإضاءة وقيسي المستوى ميدانيًا مرة أخرى.','Review illumination and repeat the on-site measurement.']
}
const verification:Record<string,string[]>={
  'RAMP-WIDTH':['أدخلي قياس العرض الصافي ميدانيًا.','Provide an on-site clear-width measurement.'],
  'RAMP-SLOPE':['تحققي من قياس الميل أو الارتفاع والطول الأفقي وتعارضها.','Verify slope or rise/run and resolve any conflicts.'],
  'RAMP-ILLUMINATION':['قيسي مستوى الإضاءة ميدانيًا.','Measure illumination on site.']
}
export function ImprovementPlan({results,values,ar,onReassess}:{results:InsightResult[],values:Values,ar:boolean,onReassess:()=>void}){
  const findings=comparableFindings(results)
  const [simulate,setSimulate]=useState(false)
  const [scenario,setScenario]=useState<Values>({})
  if(!findings)return null
  const issues=[...findings.filter(f=>f.status==='does_not_meet'),...findings.filter(f=>f.status==='requires_verification')]
  const current=summarizeRampCriteria(findings)
  const simulatedFindings=evaluateRampCriteria(scenario,1)
  const simulated=summarizeRampCriteria(simulatedFindings)
  const fields=[['ramp_width','RAMP-WIDTH','mm'],['ramp_slope','RAMP-SLOPE','%'],['ramp_illumination','RAMP-ILLUMINATION','lux']]
  function openSimulation(){
    // Use only confirmed criterion values; no fabricated missing measurements.
    const next:Values={}
    for(const [key,id,u] of fields){const f=findings?.find(f=>f.identifier===id);if(f?.measurement_source&&f.measured_value!=null){next[key]=String(u==='mm'?f.measured_value/10:f.measured_value);next[key+'_source']='user-provided'}}
    setScenario(next);setSimulate(true)
  }
  return <section className="card insight-card"><div className="insight-card-title"><div><h2>{language(ar,'خطة التحسين والتحقق','Improvement and verification plan')}</h2><p>{language(ar,'مرتبة حسب عدم استيفاء الاشتراط ثم الحاجة إلى تحقق؛ وليست أولوية سلامة هندسية.','Ordered by non-compliance then verification needs; not an engineering safety ranking.')}</p></div><ClipboardCheck size={23}/></div>
    {issues.length?<div className="improvement-list">{issues.map(f=><article key={f.identifier}><div><b>{titles[f.identifier][ar?0:1]}</b><FindingStatus ar={ar} status={f.status}/></div><p>{(f.status==='does_not_meet'?actions:verification)[f.identifier]?.[ar?0:1]}</p><a href={GUIDE_URL} target="_blank" rel="noreferrer">{language(ar,'المرجع، ص.','Reference, p.')} {standardsCatalog.find(c=>c.identifier===f.identifier)?.page} <ArrowUpRight size={13}/></a></article>)}</div>:<p className="insight-good"><CheckCircle2 size={18}/>{language(ar,'المعايير الثلاثة المختارة مستوفاة وفق القياسات المدخلة. هذا لا يمثل اعتمادًا للمنشأة.','The three selected criteria meet the supplied measurements. This is not facility certification.')}</p>}
    <div className="insight-actions"><button className="secondary" type="button" onClick={()=>simulate?setSimulate(false):openSimulation()}>{simulate?language(ar,'إخفاء المحاكاة','Hide simulation'):language(ar,'محاكاة قياسات التحسين','Simulate improved measurements')}</button><button className="primary" type="button" onClick={onReassess}><RefreshCw size={15}/>{language(ar,'إعادة التقييم','Reassess')}</button></div>
    {simulate&&<div className="scenario-panel"><h3>{language(ar,'ماذا لو تغيّرت القياسات؟','What if the measurements changed?')}</h3><p>{language(ar,'قيم افتراضية لا تُحفظ ولا تعدّل التقرير أو النتيجة الفعلية.','Hypothetical values; they never modify the saved result or report.')}</p><div className="measurement-grid">{fields.map(([key,id,u])=><label key={key}>{titles[id][ar?0:1]}<div className="unit-input"><input dir="ltr" type="number" inputMode="decimal" min="0" step="any" value={inputValue(key,scenario)} onChange={e=>setScenario(s=>({...s,[key]:e.target.value===''?'':String(u==='mm'?Number(e.target.value)/10:Number(e.target.value)),[key+'_source']:'user-provided'}))}/><span>{unit(u,ar)}</span></div></label>)}</div><div className="scenario-totals">{[[language(ar,'النتيجة الفعلية','Actual result'),current],[language(ar,'المحاكاة','Simulation'),simulated]].map(([label,summary])=>{const totals=summary as typeof current;return <div key={String(label)}><small>{String(label)}</small><strong dir="ltr">{totals.readiness===null?'—':totals.readiness+'%'}</strong><span>{language(ar,'التغطية','Coverage')}: <bdi dir="ltr">{totals.coverage}%</bdi></span></div>})}</div><div className="scenario-criterion-grid">{findings.map(actual=>{
      const trial=simulatedFindings.find(f=>f.identifier===actual.identifier)
      if(!trial)return null
      return <article className="scenario-criterion-card" key={actual.identifier}><h4>{titles[actual.identifier]?.[ar?0:1]||actual.identifier}</h4><div className="scenario-criterion-pair"><div><small>{language(ar,'النتيجة الفعلية','Actual result')}</small><b>{actual.measured_value==null?'—':actual.measurement_unit==='%'?<bdi dir="ltr">{fmt(actual.measured_value)}%</bdi>:<><bdi dir="ltr">{fmt(actual.measured_value)}</bdi> {unit(actual.measurement_unit||'',ar)}</>}</b><FindingStatus status={actual.status} ar={ar}/></div><div><small>{language(ar,'المحاكاة','Simulation')}</small><b>{trial.measured_value==null?'—':trial.measurement_unit==='%'?<bdi dir="ltr">{fmt(trial.measured_value)}%</bdi>:<><bdi dir="ltr">{fmt(trial.measured_value)}</bdi> {unit(trial.measurement_unit||'',ar)}</>}</b><FindingStatus status={trial.status} ar={ar}/></div></div></article>
    })}</div><p className="insight-footnote">{language(ar,'الجاهزية والتغطية تعرضان منفصلتين؛ لا تعني النسبة المحاكية نتيجة هندسية متحققة.','Readiness and coverage are shown separately; simulated values are not verified engineering results.')}</p></div>}
    {Object.keys(values).length===0&&<small>{language(ar,'لم تُسجل قياسات ميدانية كاملة.','Complete on-site measurements have not been recorded.')}</small>}
  </section>
}
export function ResultComparison({before,after,beforeName,afterName,ar}:{before:InsightResult[],after:InsightResult[],beforeName:string,afterName:string,ar:boolean}){
  const comparison=comparisonSummary(before,after)
  return <section className="card insight-card"><div className="insight-card-title"><div><h2>{language(ar,'مقارنة التقييمين','Assessment comparison')}</h2><p>{language(ar,'المقارنة بتقييم سابق مرتبط. تأكدي أن الصور والقياسات تخص المنحدر نفسه.','Linked previous assessment. Confirm both sets of images and measurements describe the same ramp.')}</p></div><ImageIcon size={23}/></div>
    {!comparison?<p className="insight-warning"><CircleHelp size={16}/>{language(ar,'لا تتوفر نتائج متماثلة في النطاق وإصدار النموذج والاشتراطات لتكوين مقارنة موثوقة.','Matching results, model version and requirements are unavailable for a comparable assessment.')}</p>:<><div className="scenario-totals">{[[beforeName,comparison.previous],[afterName,comparison.current]].map(([n,v],i)=>{const totals=v as typeof comparison.previous;return <div key={i}><small>{i===0?language(ar,'السابق','Previous'):language(ar,'الحالي','Current')} · <bdi>{String(n)}</bdi></small><strong dir="ltr">{totals.readiness===null?'—':totals.readiness+'%'}</strong><span>{language(ar,'التغطية','Coverage')}: <bdi dir="ltr">{totals.coverage}%</bdi></span></div>})}</div>
    <p className="insight-footnote">{comparison.delta===null?language(ar,'تختلف مجموعة المعايير المقيّمة أو البيانات ناقصة؛ لن نعرض فرق الجاهزية.','Evaluated criteria differ or are missing; a readiness difference is not shown.'):language(ar,`فرق الجاهزية: ${comparison.delta>0?'+':''}${comparison.delta} نقطة مئوية`,`Readiness difference: ${comparison.delta>0?'+':''}${comparison.delta} percentage points`)}</p>
    <div className="comparison-table"><table><thead><tr><th>{language(ar,'المعيار','Criterion')}</th><th>{language(ar,'السابق','Previous')}</th><th>{language(ar,'الحالي','Current')}</th></tr></thead><tbody>{comparison.a.map(f=>{const g=comparison.b.find(c=>c.identifier===f.identifier)!;return <tr key={f.identifier}><th>{titles[f.identifier]?.[ar?0:1]}</th>{[f,g].map((c,i)=><td key={i}><bdi>{c.measured_value==null?'—':fmt(c.measured_value)+' '+unit(c.measurement_unit||'',ar)}</bdi><FindingStatus status={c.status} ar={ar}/></td>)}</tr>})}</tbody></table></div></>}
  </section>
}
