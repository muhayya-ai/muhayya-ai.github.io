import { evaluateRampCriteria, summarizeRampCriteria } from './rampCriteria'

export type AnalysisProgress={phase:'loading'|'analyzing'|'evaluating'|'saving',completed:number,total:number}
export type Finding={identifier:string,status:string,measured_value?:number|null,measurement_unit?:string,measurement_source?:string,applicable_requirement?:string,standard_source?:string}
export type InsightResult={type?:string,model_version?:string,detected_objects?:unknown[],criterion_evaluations?:Finding[]}

export const rampLengthKeys=['ramp_width','ramp_rise','ramp_run'] as const
const keys=[...rampLengthKeys,'ramp_slope','ramp_illumination']
export function inputValue(key:string,values:Record<string,string>){
  const v=values[key]
  if(v===undefined||v==='')return ''
  return (rampLengthKeys as readonly string[]).includes(key)?String(Number((Number(v)*10).toPrecision(12))):String(v)
}
export function validateMeasurements(values:Record<string,string>){
  const invalid=keys.filter(key=>{
    const value=values[key]
    return value!==undefined&&value!==''&&(!Number.isFinite(Number(value))||Number(value)<0||(['ramp_width','ramp_run'].includes(key)&&Number(value)===0))
  })
  const read=(k:string)=>values[k]!==undefined&&values[k]!==''&&Number.isFinite(Number(values[k]))&&Number(values[k])>=0?Number(values[k]):null
  const rise=read('ramp_rise'),run=read('ramp_run'),manual=read('ramp_slope')
  const calculated=rise!==null&&run!==null&&run>0?rise/run*100:null
  const conflict=calculated!==null&&manual!==null&&Math.abs(manual-calculated)>.1
  const width=read('ramp_width'), widthMm=width===null?null:width*10
  // Common unit-entry mistake, advisory only; never a compliance rule.
  const unitWarning=widthMm!==null&&widthMm>0&&widthMm<200
  return {invalid,calculated,conflict,unitWarning}
}
export function comparableFindings(results:InsightResult[]){
  if(results.length!==1||results[0].type!=='real'||results[0].detected_objects?.length!==1)return null
  const findings=results[0].criterion_evaluations||[]
  const expected=['RAMP-WIDTH','RAMP-SLOPE','RAMP-ILLUMINATION']
  if(findings.length!==3||!expected.every(k=>findings.filter(f=>f.identifier===k).length===1))return null
  return findings
}
export function comparisonSummary(before:InsightResult[],after:InsightResult[]){
  const a=comparableFindings(before),b=comparableFindings(after)
  if(!a||!b||!before[0].model_version||before[0].model_version!==after[0].model_version)return null
  if(a.some(f=>!f.applicable_requirement||!f.standard_source||!b.some(g=>g.identifier===f.identifier&&g.applicable_requirement===f.applicable_requirement&&g.standard_source===f.standard_source)))return null
  const previous=summarizeRampCriteria(a),current=summarizeRampCriteria(b)
  const sameCoverage=a.every(f=>b.some(g=>g.identifier===f.identifier&&((g.status==='requires_verification')===(f.status==='requires_verification'))))
  return {a,b,previous,current,delta:sameCoverage&&previous.readiness!==null&&current.readiness!==null?Number((current.readiness-previous.readiness).toFixed(2)):null}
}
export function simulateMeasurements(values:Record<string,string>){
  return evaluateRampCriteria(values,1)
}
