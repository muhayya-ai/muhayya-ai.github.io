import { assessmentReference, reportReference } from './presentationReferences'
import html2canvas from 'html2canvas'
import { jsPDF } from 'jspdf'
import { demoFetch } from './demoApi'
import css from './report_style.css?raw'
import labels from './reportLabels.json'
import headingFont from './assets/fonts/ThmanyahSerifDisplay-Black.otf?url'
type Report = {id:number;assessment_name:string|null;facility_name:string;facility_type?:string;facility_public_id?:string;location?:string;assessment_date:string;categories:string[];measurements?:Record<string,string>;notes?:string;status?:string;readiness_score?:number|null}
const esc=(v:unknown)=>String(v??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]||c))
export async function printDemoReport(a:Report,lang:string,preview=false){
 
const frame = document.createElement('iframe');

frame.style.cssText =
  'position:fixed;left:-10000px;top:0;width:794px;height:1123px;border:0;';

document.body.appendChild(frame);

const w = frame.contentWindow;

if (!w) {
  frame.remove();
  throw new Error('Unable to initialize PDF renderer');
}

try{
 const ar=lang.startsWith('ar'), tr=(x:string,y:string)=>ar?x:y, base=new URL(import.meta.env.BASE_URL,location.origin).href;
 const label=(group:Record<string,string[]>,key:string)=>group[key]?.[ar?0:1]||key;
 const title=tr('تقرير التقييم الأوليّ لإمكانيّة الوصول','Preliminary Accessibility Assessment Report');
 const ref=reportReference(a.id), date=new Intl.DateTimeFormat('sv-SE',{
  timeZone:'Asia/Riyadh',
  year:'numeric',
  month:'2-digit',
  day:'2-digit',
  hour:'2-digit',
  minute:'2-digit',
  hourCycle:'h23'
}).format(new Date())+' (UTC+3)';
 const rows=[[tr('اسم التقييم','Assessment Name'),a.assessment_name||assessmentReference(a.id)],[tr('المنشأة','Facility'),a.facility_name],[tr('نوع المنشأة','Facility type'),label(labels.FACILITY_LABELS,a.facility_type||'—')],[tr('المدينة','City'),tr('مكة المكرمة','Makkah')],
    [tr('معرّف المنشأة','Facility ID'),a.facility_public_id||'—'],[tr('تاريخ التقييم','Assessment date'),a.assessment_date],[tr('حالة التقييم','Assessment status'),a.status==='completed'
      ? tr('مكتمل','Completed')
      : a.status==='verification'
        ? tr('يتطلب التحقق','Requires Verification')
        : tr('مسودّة','Draft')],[tr('الفئات','Assessed features'),a.categories.map(c=>label(labels.CATEGORY_LABELS,c)).join(' · ')],[tr('تاريخ إنشاء التقرير','Report generated'),date]];
 
const units:Record<string,string> = {
  ramp_width:tr('ملم','mm'),
  ramp_rise:tr('ملم','mm'),
  ramp_run:tr('ملم','mm'),
  ramp_slope:'%',
  ramp_illumination:tr('لوكس','lux')
};

const localize = (value:unknown):string => {
  const text = String(value??'—');

  if(!ar) return text;

  const translations:Record<string,string> = {
    '950–1100 mm between handrails':
      '950–1100 ملم بين الدرابزين',
    'Minimum 100 lux':
      '100 لوكس على الأقل',
    'mm':'ملم',
    'lux':'لوكس',
    'The provided measurement meets the requirement.':
      'القياس المدخل مستوفٍ للاشتراط المرجعي.',
    'The provided measurement does not meet the requirement.':
      'القياس المدخل غير مستوفٍ للاشتراط المرجعي.',
    'On-site verification is required.':
      'يتطلب المعيار التحقق الميداني.',
    'Verify the clear width between handrails.':
      'التحقق من العرض الصافي بين الدرابزين.',
    'Resolve conflicting slope measurements.':
      'مراجعة التعارض بين قياسات الميل.',
    'Verify the ramp slope on-site.':
      'التحقق ميدانيًا من ميل المنحدر.',
    'Measure and verify illumination on-site.':
      'قياس مستوى الإضاءة والتحقق منه ميدانيًا.',
    'Simplified Universal Accessibility Guide, p. 11':
      'الدليل المبسط لمعايير الوصول الشامل، ص. 11',
    'Simplified Universal Accessibility Guide, p. 12':
      'الدليل المبسط لمعايير الوصول الشامل، ص. 12'
  };

  return translations[text]||text;
};

const formatMeasurement=(value:unknown,unit:string)=>value==null||value===''?'—':unit==='%'?`<span class="pdf-ltr-value" dir="ltr">${esc(value)}%</span>`:`<span class="pdf-ltr-value" dir="ltr">${esc(value)}</span> ${esc(unit)}`;
const measurements=Object.entries(a.measurements||{}).filter(([k,v])=>!k.endsWith('_source')&&v!==''&&v!=null).map(([k,v])=>`<tr><td>${esc(label(labels.MEASUREMENT_LABELS,k))}</td><td>${formatMeasurement(['ramp_width','ramp_rise','ramp_run'].includes(k)?Number((Number(v)*10).toPrecision(12)):v,units[k]||'')}</td><td>${tr('إدخال المستخدم','User-provided')}</td><td>${tr('يتطلّب التحقّق','Requires verification')}</td></tr>`).join('');
 
 const response = await demoFetch(
   `/api/assessments/${a.id}/results`
 );

 if(!response.ok)
   throw new Error('Unable to load assessment results');

 const results = await response.json() as any[];

 const criteria = results.flatMap(
   r => r.criterion_evaluations || []
 );

 const evaluated = criteria.filter(
   c => c.status === 'meets' ||
        c.status === 'does_not_meet'
 );

 const meets = evaluated.filter(
   c => c.status === 'meets'
 ).length;

 const readiness = evaluated.length
   ? Number((meets / evaluated.length * 100).toFixed(2)) + '%'
   : '—';

 const coverage = criteria.length
   ? Number((evaluated.length / criteria.length * 100).toFixed(2)) + '%'
   : '0%';

 const statusLabel = (status:string) =>
   status === 'meets'
     ? tr('مستوفٍ للمعيار','Meets')
     : status === 'does_not_meet'
       ? tr('غير مستوفٍ للمعيار','Does Not Meet')
       : tr('يتطلب التحقق','Requires Verification');

 const criterionNames:Record<string,string[]> = {
   'RAMP-WIDTH':['العرض الصافي بين الدرابزين','Clear width between handrails'],
   'RAMP-SLOPE':['ميل المنحدر','Ramp slope'],
   'RAMP-ILLUMINATION':['إضاءة المنحدر','Ramp illumination']
 };

 const criterionRows = criteria.map(c=>`
   <tr>
     <td>${esc(criterionNames[c.identifier]?.[ar?0:1] || c.identifier)}</td>
     <td>${formatMeasurement(c.measured_value,localize(c.measurement_unit||''))}</td>
     <td>${esc(statusLabel(c.status))}</td>
     <td>${esc(localize(c.applicable_requirement))}
    <small style="display:block;font-size:7pt;color:#718078">
      ${esc(localize(c.standard_source))}
    </small></td>
   </tr>
 `).join('');

 const findings = criterionRows ? `
   <table class="data-table">
     <thead><tr>
       <th>${tr('المعيار','Criterion')}</th>
       <th>${tr('القياس','Measurement')}</th>
       <th>${tr('النتيجة','Result')}</th>
       <th>${tr('الاشتراط','Requirement')}</th>
     </tr></thead>
     <tbody>${criterionRows}</tbody>
   </table>
 ` : tr('لا توجد نتائج تحليل.','No analysis results.');

 const detections = results.flatMap(
   r=>r.detected_objects||[]
 );

 const detectionSummary = results.length ? `
   <p>${tr('المنحدرات المكتشفة','Detected ramps')}: ${detections.length}</p>
   <p>${tr('إصدار النموذج','Model version')}: ${esc(results[0].model_version)}</p>
   ${detections.map((d,i)=>`
     <p>${tr('منحدر','Ramp')} ${i+1} —
     ${tr('ثقة الاكتشاف','Detection confidence')}:
     ${(Number(d.confidence)*100).toFixed(2)}%</p>
   `).join('')}
 ` : tr('لم يُجرَ التحليل.','Analysis has not been performed.');

 const recommendations = criteria
   .filter(c=>c.recommendation)
   .map(c=>`<li>${esc(localize(c.recommendation))}</li>`)
   .join('');

 
const metrics = [
  [tr('درجة جاهزية المعايير المقيّمة','Readiness of evaluated criteria'),readiness],
  [tr('تغطية المعايير','Assessment coverage'),coverage],
  [tr('مستوفٍ للمعيار','Meets'),meets],
  [tr('غير مستوفٍ للمعيار','Does not meet'),evaluated.length-meets],
  [tr('يتطلّب التحقّق','Requires verification'),criteria.length-evaluated.length]
];

const summary = `
  <div class="summary">
    <div class="summary-metrics">
      ${metrics.map(([name,value])=>`
        <div class="summary-metric">
          <strong><bdi dir="ltr">${esc(value)}</bdi></strong>
          <span>${esc(name)}</span>
        </div>
      `).join('')}
    </div>
    <p class="small">
      ${tr(
        'تُحسب الجاهزية من المعايير التي أمكن تقييمها فقط، ولا تمثل جاهزية المنشأة بالكامل.',
        'Readiness is calculated only from evaluated criteria and does not represent the entire facility.'
      )}
    </p>
  </div>
`;

const images=await (await demoFetch(`/api/assessments/${a.id}/images`)).json() as {id:number;filename:string;note?:string}[];
 
const visualResults = await (
  await demoFetch(`/api/assessments/${a.id}/results`)
).json();

const photos = await Promise.all(images.map(async i => {

  const response = await demoFetch(`/api/images/${i.id}/file`);

  if (!response.ok) return '';

  const blob = await response.blob();
  const bitmap = await createImageBitmap(blob);

  const canvas = document.createElement('canvas');

  canvas.width = bitmap.width;
  canvas.height = bitmap.height;

  const ctx = canvas.getContext('2d');

  if (!ctx) {
    bitmap.close();
    throw new Error('Image rendering unavailable');
  }

  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();

  const result = visualResults.find(
    (r:any) => Number(r.image_id) === Number(i.id)
  );

  const objects = result?.detected_objects || [];

  const stroke = Math.max(3, canvas.width / 350);
  const fontSize = Math.max(16, canvas.width / 55);

  const details:string[] = [];

  for (const detection of objects) {

    const box = detection.bounding_box || detection.box;

    if (!Array.isArray(box) || box.length !== 4) continue;

    const [x1,y1,x2,y2] = box;

    ctx.strokeStyle = '#426B58';
    ctx.lineWidth = stroke;

    ctx.strokeRect(x1,y1,x2-x1,y2-y1);

    const confidence =
      (Number(detection.confidence)*100).toFixed(2)+'%';

    ctx.font = `bold ${fontSize}px sans-serif`;

    const tag = ar ? confidence : `Ramp ${confidence}`;
    const tagWidth = ctx.measureText(tag).width + 16;
    const tagY = Math.max(0,y1-fontSize-12);

    ctx.fillStyle = '#426B58';
    ctx.fillRect(x1,tagY,tagWidth,fontSize+12);

    ctx.fillStyle = '#ffffff';
    ctx.fillText(tag,x1+8,tagY+fontSize);

    details.push(`
      <p><strong>${tr('ثقة الاكتشاف','Detection confidence')}</strong></p>
      <p style="font-size:17pt;color:#426B58;font-weight:700">
        <bdi dir="ltr">${esc(confidence)}</bdi>
      </p>
    `);

    for (const line of detection.measurement_lines || []) {

      if (!Array.isArray(line.points) ||
          line.points.length !== 4) continue;

      const [ax,ay,bx,by] = line.points;

      const primary =
        line.label === 'primary_edge_candidate';

      const color = primary ? '#D4AD51' : '#5799CE';

      ctx.beginPath();
      ctx.moveTo(ax,ay);
      ctx.lineTo(bx,by);

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = stroke+3;
      ctx.stroke();

      ctx.strokeStyle = color;
      ctx.lineWidth = stroke;
      ctx.stroke();

      const name = primary
        ? tr('الحافة المرشحة الأولى','Primary edge candidate')
        : tr('الحافة المرشحة الثانية','Secondary edge candidate');

      details.push(`
        <div style="border-inline-start:3px solid ${color};
                    padding:2mm;margin-top:2mm">
          <strong>${name}</strong>
          <p><bdi dir="ltr">${esc(line.length_px)} px</bdi></p>
          <p><bdi dir="ltr">${esc(line.image_angle_degrees)}°</bdi></p>
        </div>
      `);
    }
  }

  const src = canvas.toDataURL('image/jpeg',0.95);

  return `
    <div class="report-visual-card">
      <figure class="report-visual-photo">
        <img src="${src}" alt="${esc(i.filename)}">
        <figcaption>${esc(i.filename)}</figcaption>
      </figure>

      <div class="report-visual-details">
        <strong>${tr('التحليل البصري','Visual analysis')}</strong>

        <p>${tr('المنحدرات المكتشفة','Detected ramps')}: ${objects.length}</p>

        ${details.join('')}
      </div>
    </div>
  `;
}));

const fonts=['dm-sans-latin-400-normal','dm-sans-latin-700-normal','ibm-plex-sans-arabic-arabic-400-normal','ibm-plex-sans-arabic-arabic-600-normal','ibm-plex-sans-arabic-latin-400-normal','ibm-plex-sans-arabic-latin-600-normal'].map(f=>`@font-face{font-family:'${f.startsWith('dm')?'DM Sans':'IBM Plex Sans Arabic'}';font-weight:${f.match(/-(\d+)-normal/)?.[1]};src:url('${base}report_fonts/${f}.woff2');unicode-range:${f.includes('-arabic-arabic-')?'U+0600-06FF,U+0750-077F,U+08A0-08FF,U+FB50-FDFF,U+FE70-FEFF':'U+0000-024F,U+2000-206F'};}`).join('');
 const section=(name:string,body:string)=>`<section><h2>${name}</h2>${body}</section>`;
 w.document.open();w.document.write(`<!doctype html><html lang="${ar?'ar':'en'}" dir="${ar?'rtl':'ltr'}"><head><meta charset="utf-8"><title>${esc(title)} — ${ref}</title><style>${fonts}@font-face{font-family:Thmanyah;src:url('${new URL(headingFont,location.href).href}');font-weight:900}${css}body{print-color-adjust:exact;-webkit-print-color-adjust:exact}@media screen{body{max-width:210mm;margin:20px auto;padding:16mm 18mm;border:1px solid #B7A078}.toolbar{margin-bottom:20px}}@media print{.toolbar{display:none}}button{background:#244638;color:white;border:0;border-radius:8px;padding:12px 20px;cursor:pointer}</style></head><body><div class="toolbar"><button id="print">${tr('حفظ بصيغة PDF / طباعة','Save as PDF / Print')}</button></div><header><div class="masthead"><img class="logo" src="${base}muhayya-logo-transparent.png" alt="MUHAYYA"><div class="brand">${tr('مُهَيَّأ','MUHAYYA')}</div></div><h1>${title}</h1><div class="report-meta"><bdi class="report-ref" dir="ltr">${ref}</bdi><bdi dir="ltr">${date}</bdi> <span class="status">${a.status==='completed'
      ? tr('مكتمل','Completed')
      : a.status==='verification'
        ? tr('يتطلب التحقق','Requires Verification')
        : tr('مسودّة','Draft')}</span></div><hr class="header-rule"></header><main>${section(tr('بيانات التقييم','Assessment details'),`<table class="info-table">${rows.map(([k,v])=>`<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</table>`)}${section(tr('ملخّص نتائج التقييم','Assessment Summary'),summary)}${section(tr('القياسات المسجّلة','Recorded measurements'),measurements?`<table class="data-table"><thead><tr>${[tr('القياس','Measurement'),tr('القيمة','Value'),tr('المصدر','Source'),tr('التحقّق الميداني','Field verification')].map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${measurements}</tbody></table>`:tr('لا توجد قياسات مسجّلة.','No measurements have been recorded.'))}${section(tr('نتائج الاكتشاف الذكي','AI Detection Results'),detectionSummary)}${section(tr('نتائج المعايير','Criterion findings'),findings)}${section(tr('الصور والأدلّة','Photographs and evidence'),photos.length?`<div class="photos">${photos.join('')}</div>`:tr('لا توجد صور مرفقة.','No photographs are attached.'))}${section(tr('فرص التحسين والتوصيات','Improvement Opportunities and Recommendations'),recommendations
      ? `<ul>${recommendations}</ul>`
      : tr('لا توجد توصيات إضافية.','No additional recommendations.'))}<section class="notice"><h2>${tr('تنبيه مهم','Important notice')}</h2>${tr('هذا تقرير تقييم أولي للمعايير المختارة، ولا يُعدّ شهادة اعتماد رسمية. نسبة ثقة الاكتشاف لا تعني مطابقة المعايير، والقياسات الفيزيائية تعتمد على مدخلات المستخدم.','This is a preliminary assessment of selected criteria, not an official certificate. Detection confidence does not establish compliance. Physical measurements rely on user input.')}</section></main><footer style="margin-top:6mm;border-top:1px solid #B7A078;text-align:center">${tr('صُنع بأيادٍ سعوديّة، من الفكرة إلى الأثر.','Made by Saudi hands, from idea to impact.')}</footer></body></html>`);
w.document.close();

await w.document.fonts.ready;

await Promise.all(
  Array.from(w.document.images).map(img =>
    img.decode().catch(() => {})
  )
);

w.document.getElementById('print')?.remove();


const doc = w.document;
const element = doc.body;

element.style.cssText = `
  width:174mm;
  max-width:174mm;
  margin:0;
  padding:0;
  border:0;
  background:#ffffff;
`;

frame.style.width = '658px';

const logo = doc.querySelector<HTMLImageElement>('.logo');

if(logo){
  logo.style.width = '17mm';
  logo.style.height = '17mm';
  logo.style.objectFit = 'contain';
}

const previewPages:string[]=[];
const pdf = new jsPDF({
  orientation:'portrait',
  unit:'mm',
  format:'a4',
  compress:true
});

const main = doc.querySelector('main');

if(!main)
  throw new Error('Report content unavailable');


const reportStyle = doc.createElement('style');

reportStyle.textContent = `
  html,body {
    background:#ffffff !important;
    background-image:none !important;
  }

  .photo img {
    width:100%;
    height:auto !important;
    max-height:65mm;
    object-fit:contain;
  }

  .report-meta {
    direction:ltr;
    unicode-bidi:isolate;
  }

  .data-table td {
    vertical-align:top;
  }

  section h2 {
    margin-bottom:3mm;
  }
`;

doc.head.appendChild(reportStyle);

const alignmentStyle = doc.createElement('style');

alignmentStyle.textContent = `
  /* Assessment status */

  .report-meta {
    align-items: center !important;
  }

  .report-meta .status {
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
    text-align: center !important;
    min-height: 8mm;
    padding: 1.5mm 3mm !important;
    line-height: 1.25 !important;
    box-sizing: border-box;
    white-space: nowrap;
  }

  /* Table alignment */

  .info-table th,
  .info-table td,
  .data-table th,
  .data-table td {
    vertical-align: middle !important;
    padding-top: 1.8mm !important;
    padding-bottom: 1.8mm !important;
    line-height: 1.5 !important;
  }

  html[lang="ar"] .info-table th,
  html[lang="ar"] .info-table td,
  html[lang="ar"] .data-table th,
  html[lang="ar"] .data-table td {
    line-height: 1.65 !important;
  }

  /* Summary cards */

  .summary-metric {
    display: flex !important;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    gap: 1.2mm;
    padding: 3mm 2mm !important;
  }

  .summary-metric strong {
    line-height: 1.25 !important;
    margin: 0 !important;
  }

  .summary-metric span {
    line-height: 1.5 !important;
    margin: 0 !important;
  }
`;

doc.head.appendChild(alignmentStyle);



const visualStyle = doc.createElement('style');

visualStyle.textContent = `
  .report-visual-card {
    display:flex;
    align-items:flex-start;
    gap:4mm;
    border:0.5pt solid #DDE3DC;
    padding:3mm;
    border-radius:2mm;
    margin-bottom:3mm;
  }

  .report-visual-photo {
    flex:0 0 56%;
    min-width:0;
    margin:0;
  }

  .report-visual-photo img {
    display:block;
    width:100% !important;
    height:auto !important;
    max-height:none !important;
    object-fit:contain;
  }

  .report-visual-photo figcaption {
    font-size:7pt;
    text-align:center;
    margin-top:1mm;
  }

  .report-visual-details {
    flex:1;
    min-width:0;
    font-size:9pt;
  }

  .report-visual-details p {
    margin:1mm 0;
  }

  h1 {
    font-size:19pt !important;
  }

  .info-table td,
  .info-table th {
    padding-top:1.3mm;
    padding-bottom:1.3mm;
  }
`;

doc.head.appendChild(visualStyle);

const visualCards = main.querySelectorAll('.report-visual-card');

if (visualCards.length) {

  const photoSection = visualCards[0].closest('section');

  const detectionSection = main.children[3];

  if (photoSection && detectionSection &&
      photoSection !== detectionSection) {

    for (const card of Array.from(visualCards))
      detectionSection.appendChild(card);

    photoSection.remove();

    const note = doc.createElement('p');

    note.style.cssText =
      'font-size:8pt;color:#718078;margin-top:2mm';

    note.textContent = tr(
      'الخطوط المرشحة قياسات بصرية بالبكسل، ولا تمثل الأبعاد أو الميل الفيزيائي للمنحدر.',
      'Candidate lines are image-space measurements in pixels, not physical ramp dimensions or slope.'
    );

    detectionSection.appendChild(note);
  }
}

const sections = Array.from(main.children);


const header = doc.querySelector('header');
const footer = doc.querySelector('footer');

const groups:HTMLElement[][] = [
  [...(header?[header]:[]), ...sections.slice(0,3)] as HTMLElement[],
  sections.slice(3) as HTMLElement[]
];

const pages:HTMLDivElement[] = [];

for(const group of groups){

  const page = doc.createElement('div');

  page.style.cssText = `
    width:210mm;
    min-height:297mm;
    padding:16mm 18mm 22mm;
    background:white;
    position:relative;
    box-sizing:border-box;
  `;

  const content = doc.createElement('div');

  for(const item of group)
    content.appendChild(item.cloneNode(true));

  
page.style.display = 'flex';
page.style.flexDirection = 'column';

const border = doc.createElement('div');

border.style.cssText = `
  position:absolute;
  top:7mm;
  bottom:7mm;
  left:7mm;
  right:7mm;
  border:0.6pt solid #B7A078;
  pointer-events:none;
`;

page.appendChild(border);
page.appendChild(content);


  const signature = doc.createElement('div');

  signature.style.cssText = `
    margin-top:auto;min-height:5mm;
    padding-top:2mm;
    border-top:0.5pt solid #B7A078;
    font-size:8pt;
    text-align:center;
    color:#43574B;
  `;

  signature.textContent =
    footer?.textContent ||
    tr('صُنع بأيادٍ سعوديّة، من الفكرة إلى الأثر.',
       'Made by Saudi hands, from idea to impact.');

  page.appendChild(signature);

  pages.push(page);
}

element.replaceChildren(...pages);
element.style.width = '210mm';
element.style.maxWidth = '210mm';

frame.style.width = '794px';


/* PDF text baseline compensation */

const baselineStyle = doc.createElement('style');

baselineStyle.textContent = `
  .pdf-cell-text {
    display: block;
    position: relative;
    top: -1.4mm;
  }

  .pdf-status-text {
    display: block;
    position: relative;
    top: -1.5mm;
  }

  .summary-metric > strong,
  .summary-metric > span {
    position: relative;
    top: -1.3mm;
  }
`;

doc.head.appendChild(baselineStyle);

const directionStyle = doc.createElement('style');

directionStyle.textContent = `
  header h1 {
    margin-bottom: 4mm !important;
  }

  .report-meta {
    padding-top: 1mm;
    align-items: center !important;
  }

  .header-rule {
    margin-top: 3mm !important;
  }

  html[lang="ar"] .report-meta {
    direction: rtl !important;
    justify-content: flex-start;
  }

  html[lang="ar"] .report-meta .status {
    direction: rtl;
  }

  .pdf-ltr-value {
    display: inline-block;
    direction: ltr;
    unicode-bidi: isolate;
    white-space: nowrap;
  }
`;

doc.head.appendChild(directionStyle);

if(ar){

  const pattern =
    /(\d{4}-\d{2}-\d{2}(?:\s+\d{2}:\d{2}\s*\(UTC\+3\))?|\d+(?:\.\d+)?\s*[–-]\s*\d+(?:\.\d+)?%?|\d+(?:\.\d+)?\s*%)/g;

  const walker = doc.createTreeWalker(
    doc.body,
    NodeFilter.SHOW_TEXT
  );

  const textNodes: Text[] = [];

  while(walker.nextNode()){
    textNodes.push(walker.currentNode as Text);
  }

  for(const node of textNodes){

    if(node.parentElement?.closest('[dir="ltr"],.pdf-ltr-value'))continue;
    const text = node.nodeValue || '';
    const matches = Array.from(text.matchAll(pattern));

    if(!matches.length) continue;

    const fragment = doc.createDocumentFragment();
    let cursor = 0;

    for(const match of matches){

      const index = match.index ?? 0;

      fragment.appendChild(
        doc.createTextNode(text.slice(cursor,index))
      );

      const value = doc.createElement('span');

      value.className = 'pdf-ltr-value';
      value.dir = 'ltr';
      value.textContent = match[0];

      fragment.appendChild(value);

      cursor = index + match[0].length;
    }

    fragment.appendChild(
      doc.createTextNode(text.slice(cursor))
    );

    node.parentNode?.replaceChild(fragment,node);
  }
}


doc.querySelectorAll(
  '.info-table th, .info-table td, .data-table th, .data-table td'
).forEach(cell => {
  const wrapper = doc.createElement('div');
  wrapper.className = 'pdf-cell-text';

  while(cell.firstChild){
    wrapper.appendChild(cell.firstChild);
  }

  cell.appendChild(wrapper);
});

doc.querySelectorAll('.report-meta .status').forEach(status => {
  const wrapper = doc.createElement('span');
  wrapper.className = 'pdf-status-text';

  while(status.firstChild){
    wrapper.appendChild(status.firstChild);
  }

  status.appendChild(wrapper);
});


await doc.fonts.ready;

for(let i=0;i<pages.length;i++){

  const page = pages[i];

  const number = doc.createElement('div');

  number.style.cssText =
    'text-align:center;font-size:8pt;color:#43574B;margin-top:2mm';

  number.textContent =
    tr('صفحة','Page')+' '+(i+1)+' / '+pages.length;

  number.dir = ar ? 'rtl' : 'ltr';

    if(ar){
      number.textContent = 'صفحة ';
      const pageIndex = doc.createElement('span');
      pageIndex.dir = 'ltr';
      pageIndex.className = 'pdf-ltr-value';
      pageIndex.textContent = (i+1)+' / '+pages.length;
      number.appendChild(pageIndex);
    }
    page.appendChild(number);

  const canvas = await html2canvas(page,{
    scale:2.5,
    useCORS:true,
    backgroundColor:'#ffffff',
    logging:false,
    windowWidth:794
  });

  if(i>0) pdf.addPage();

  const height = canvas.height / canvas.width * 210;
  const scale = Math.min(1,297/height);

  const pageImage=canvas.toDataURL('image/jpeg',0.95);
  if(preview)previewPages.push(pageImage);
  pdf.addImage(
    pageImage,
    'JPEG',
    (210-210*scale)/2,
    0,
    210*scale,
    height*scale
  );
}

const filename=`${ref}-${ar?'AR':'EN'}.pdf`;
const output={filename,pages:previewPages,blob:pdf.output('blob')};
if(!preview)pdf.save(filename);
frame.remove();
return output;

}catch(e){frame.remove();throw e}
}
