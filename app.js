'use strict';
const $ = s => document.querySelector(s);
let data;
function el(tag, text, cls) { const n=document.createElement(tag); if(text!==undefined)n.textContent=text; if(cls)n.className=cls; return n; }
function safeLink(url) {try{const u=new URL(url);return ['http:','https:'].includes(u.protocol)?u.href:null;}catch{return null;}}
function date(value){if(!value)return 'Дата не установлена';const d=new Date(value+'T12:00:00Z');return Number.isNaN(+d)?'Дата не установлена':d.toLocaleDateString('ru-RU');}
function tab(id){document.querySelectorAll('.panel').forEach(n=>n.hidden=n.id!==id);document.querySelectorAll('[data-tab]').forEach(n=>{n.classList.toggle('active',n.dataset.tab===id);n.setAttribute('aria-pressed',String(n.dataset.tab===id));});}
document.querySelectorAll('[data-tab]').forEach(n=>n.addEventListener('click',()=>tab(n.dataset.tab)));
$('#method-link').addEventListener('click',e=>{e.preventDefault();tab('sources');$('#sources').scrollIntoView({behavior:'smooth'});});
function field(root,title,text,cls){if(!text)return;const box=el('div',undefined,cls);box.append(el('span',title,'field-title'),el('p',text));root.append(box);}
function card(c){const n=el('article',undefined,'card');n.id='case-'+c.id;n.tabIndex=-1;const meta=el('div',undefined,'card-meta');meta.append(el('span',c.category,'tag'),el('span',c.historical?'ИСТОРИЧЕСКИЙ ПРИМЕР':date(c.published),c.historical?'historical':''));n.append(meta,el('h3',c.title),el('div',c.venue+' · '+c.country,'venue'));if(c.product_context)n.append(el('p',c.product_context,'product-context'));n.append(el('p',c.facts));field(n,'Механика кейса',c.mechanics,'mechanics');const details=el('div',undefined,'details');details.id='details-'+c.id;details.hidden=true;field(details,'Аудитория и задача',c.audience+' · '+c.goal);field(details,'Идея применения · гипотеза',c.idea,'idea');field(details,'Как проверить',c.metrics);n.append(details);const toggle=el('button','Идея применения и проверка ↗','details-toggle');toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls',details.id);toggle.addEventListener('click',()=>{details.hidden=!details.hidden;toggle.setAttribute('aria-expanded',String(!details.hidden));toggle.textContent=details.hidden?'Идея применения и проверка ↗':'Свернуть ↑';});n.append(toggle);n.append(el('p','Публикация: '+date(c.published)+(c.event_date?' · Событие: '+c.event_date:''),'date-note'));const links=el('div',undefined,'sources');(c.sources||[]).forEach(s=>{const href=safeLink(s.url);if(!href)return;const a=el('a',s.label||'Оригинал ↗');a.href=href;a.target='_blank';a.rel='noopener noreferrer';links.append(a);});n.append(links);return n;}
function render(){const q=$('#search').value.trim().toLocaleLowerCase('ru');const category=$('#category').value,region=$('#region').value,days=Number($('#period').value);const threshold=Date.now()-days*86400000;const list=data.cards.filter(c=>(!q||[c.title,c.venue,c.facts,c.mechanics,c.audience,c.goal].join(' ').toLocaleLowerCase('ru').includes(q))&&(!category||c.category===category)&&(!region||(region==='ru'?c.country==='Россия':c.country!=='Россия'))&&(!days||(c.published&&new Date(c.published)>=threshold))).sort((a,b)=>(b.published||'').localeCompare(a.published||''));$('#cards').replaceChildren(...list.map(card));$('#count').textContent=list.length;$('#empty').hidden=list.length>0;}
['search','category','region','period'].forEach(id=>$('#'+id).addEventListener(id==='search'?'input':'change',()=>data&&render()));$('#reset').addEventListener('click',()=>{['search','category','region','period'].forEach(id=>$('#'+id).value='');if(data)render();});
function issueCases(c) {
  return (c.case_ids || []).map(id => data.cards.find(x => x.id === id)).filter(Boolean);
}
function caseURL(c) {
  const u = new URL(location.href); u.hash = 'case-' + c.id; return u.href;
}
function caseSource(c) { return (c.sources||[]).map(s=>safeLink(s.url)).find(Boolean)||caseURL(c); }
function escapeHTML(v) { return String(v||'').replace(/[&<>"]/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch])); }
function isHouseBrand(card) {
  const identity = [card.venue, card.title, card.digest_title, ...(card.sources || []).map(source => source.label)].join(' ');
  return /(?:\bwine[\s_-]*folly\b|море[\s_-]+музыки)/iu.test(identity);
}
function digestPlan(c) {
  const cards=issueCases(c).filter(x=>!x.exclude_from_digest&&!isHouseBrand(x)&&!/москвариум/i.test(x.venue)&&x.digest_scope!=='adjacent');
  const priority=x=>x.digest_priority??({'Маркетинг':6,'Дополнительные услуги':5,'Опыт посещения':3}[x.category]||1);
  cards.sort((a,b)=>priority(b)-priority(a)||a.id.localeCompare(b.id));
  const main=cards.filter(x=>priority(x)>=5).slice(0,3);
  const groups=new Map();
  cards.filter(x=>!main.includes(x)).forEach(x=>{if(!groups.has(x.category))groups.set(x.category,[]);groups.get(x.category).push(x);});
  return {main,groups};
}
function digestCopy(x) {
  if(x.digest_text?.trim())return x.digest_text.trim();
  const text=(x.mechanics||x.facts||'').trim();
  const segmenter=new Intl.Segmenter('ru',{granularity:'sentence'});
  return [...segmenter.segment(text)][0]?.segment.trim()||'';
}
function digestSections(c) {
  // Trend observations retain all operators, including Moskvarium.
  if((data.directions||[]).some(x=>x.id===c.id))return [{title:c.summary,entries:issueCases(c).filter(x=>!isHouseBrand(x)),short:true}];
  const p=digestPlan(c),sections=[];
  if(p.main.length)sections.push({title:'Главное · механики',entries:p.main,short:false});
  p.groups.forEach((entries,title)=>sections.push({title,entries,short:true}));
  return sections;
}
function issueText(c) {
  const parts=[c.title,c.period];
  digestSections(c).forEach(s=>{parts.push(s.title);s.entries.forEach(x=>parts.push((x.digest_title||x.title)+' · '+x.venue+'\n'+(x.product_context?x.product_context+'\n':'')+digestCopy(x,s.short)+'\n'+caseSource(x)));});
  if(!digestSections(c).length)parts.push('Новых внешних кейсов для сводки нет.');
  return parts.join('\n\n');
}
function issueHTML(c) {
  let html='<p><b>'+escapeHTML(c.title)+'</b><br>'+escapeHTML(c.period)+'</p>';
  digestSections(c).forEach(s=>{
    html+='<p><b>'+escapeHTML(s.title)+'</b></p>';
    s.entries.forEach(x=>{html+='<p><b><a href="'+escapeHTML(caseSource(x))+'">'+escapeHTML(x.digest_title||x.title)+'</a></b> · '+escapeHTML(x.venue)+(s.short?' — ':'<br>')+(x.product_context?escapeHTML(x.product_context)+'<br>':'')+escapeHTML(digestCopy(x,s.short))+'</p>';});
  });
  if(!digestSections(c).length)html+='<p>Новых внешних кейсов для сводки нет.</p>';
  return html;
}
function openCase(id) {
  const item = data.cards.find(c => c.id === id || (c.merged_ids||[]).includes(id)); if (!item) return; id=item.id;
  ['search','category','region','period'].forEach(key => $('#'+key).value = '');
  render(); tab('feed');
  const target = document.getElementById('case-' + id);
  if (target) { target.scrollIntoView({behavior:'smooth', block:'start'}); target.focus({preventScroll:true}); }
}

function linkedCaseList(ids) {
  const box=el('div',undefined,'analysis-links');
  (ids||[]).forEach(id=>{
    const c=data.cards.find(x=>x.id===id);
    if(!c)return;
    const link=el('a',c.venue+' — '+(c.digest_title||c.title));
    link.href=caseURL(c);
    link.addEventListener('click',event=>{event.preventDefault();openCase(c.id);});
    box.append(link);
  });
  return box;
}
function signalCard(signal) {
  const n=el('article',undefined,'analysis-card signal-card');
  n.id='signal-'+signal.id;
  const meta=el('div',undefined,'analysis-meta');
  meta.append(el('span','СИГНАЛ','tag'));
  if(signal.potential)meta.append(el('span','ПЕРСПЕКТИВНЫЙ СИГНАЛ','analysis-potential'));
  n.append(meta,el('h3',signal.title),el('p',signal.essence));
  field(n,'Мотивы и интересы аудитории',signal.audience_motives);
  if(signal.source_industries?.length)field(n,'Отрасли-источники',signal.source_industries.join(' · '));
  if(signal.potential_reason)field(n,'Почему стоит наблюдать',signal.potential_reason);
  const links=linkedCaseList(signal.case_ids);
  if(links.childElementCount){links.prepend(el('span','Связанные кейсы','field-title'));n.append(links);}
  return n;
}
function trendCard(trend) {
  const n=el('article',undefined,'analysis-card trend-card');
  const label=trend.level==='stable'?'УСТОЙЧИВЫЙ ТРЕНД':'ФОРМИРУЮЩИЙСЯ ТРЕНД';
  n.append(el('div',label,'analysis-level'),el('h3',trend.title));
  field(n,'Суть тренда',trend.essence);
  field(n,'Темы, посылы и мотивы аудитории',trend.audience_motives);
  field(n,'Способы и механики реализации',trend.mechanics);
  field(n,'География и индустрии',trend.geography_industries);
  field(n,'Динамика развития',trend.dynamics);
  if(trend.signal_ids?.length){
    const related=el('div',undefined,'analysis-links');
    related.append(el('span','Связанные сигналы','field-title'));
    trend.signal_ids.forEach(id=>{
      const s=(data.signals||[]).find(x=>x.id===id);
      if(!s)return;
      const link=el('a',s.title);link.href='#signal-'+id;
      link.addEventListener('click',event=>{event.preventDefault();document.getElementById('signal-'+id)?.scrollIntoView({behavior:'smooth',block:'center'});});
      related.append(link);
    });
    n.append(related);
  }
  const links=linkedCaseList(trend.case_ids);
  if(links.childElementCount){links.prepend(el('span','Связанные кейсы','field-title'));n.append(links);}
  return n;
}
function archivedSignalCard(signal) {
  const n=signalCard(signal);n.classList.add('archived-analysis');
  const label=n.querySelector('.analysis-meta');
  if(label)label.prepend(el('span','АРХИВ','analysis-archived'));
  if(signal.archived_at)field(n,'В архиве с',date(signal.archived_at.slice(0,10)));
  return n;
}
function archivedTrendCard(trend) {
  const n=trendCard(trend);n.classList.add('archived-analysis');
  const label=n.querySelector('.analysis-level');
  if(label)label.textContent='АРХИВ · '+label.textContent;
  if(trend.archived_at)field(n,'В архиве с',date(trend.archived_at.slice(0,10)));
  return n;
}
function renderAnalysis() {
  const signals=data.signals||[],trends=data.trends||[];
  const archived=[...(data.archived_signals||[]).map(archivedSignalCard),...(data.archived_trends||[]).map(archivedTrendCard)];
  $('#analysis-updated').textContent=data.analysis_updated_at?'Анализ обновлён: '+date(data.analysis_updated_at.slice(0,10)):'Анализ ещё не запускался';
  $('#signal-items').replaceChildren(...signals.map(signalCard));
  $('#trend-items').replaceChildren(...trends.map(trendCard));
  $('#archived-items').replaceChildren(...archived);
  $('#analysis-archive').hidden=!archived.length;
  if(!signals.length)$('#signal-items').append(el('p','Сигналы появятся после первого автоматического анализа семантически обогащённых кейсов.','empty'));
  if(!trends.length)$('#trend-items').append(el('p','Пока нет достаточных оснований объединить сигналы в тренды. Это не означает отсутствия интересных единичных сигналов.','empty'));
}

function issue(c){
  const n=el('article',undefined,'issue');
  const actions=el('div',undefined,'issue-actions');
  const copy=el('button','Скопировать полную сводку','copy-issue');
  const status=el('span','','copy-status');status.setAttribute('role','status');
  const post=el('div',undefined,'telegram-post');
  // Content is escaped and source links allow only HTTP(S).
  post.innerHTML=issueHTML(c);
  copy.addEventListener('click',async()=>{
    try{
      if(!navigator.clipboard?.write||typeof ClipboardItem==='undefined')throw Error();
      await navigator.clipboard.write([new ClipboardItem({
        'text/html':new Blob([issueHTML(c)],{type:'text/html'}),
        'text/plain':new Blob([issueText(c)],{type:'text/plain'})
      })]);
      status.textContent='Скопировано с форматированием — вставьте в Telegram';
    }catch{
      const selection=window.getSelection(),range=document.createRange();
      range.selectNodeContents(post);selection.removeAllRanges();selection.addRange(range);
      status.textContent='Текст выделен. Нажмите Ctrl+C и вставьте в Telegram';
    }
  });
  actions.append(copy,status);
  if(!(data.directions||[]).some(x=>x.id===c.id))n.append(captionBlock(c));
  n.append(visualGallery(c));
  const full=el('details'),heading=el('summary','Полная текстовая сводка со всеми кейсами');full.append(heading,actions,post);n.append(full);return n;
}
window.addEventListener('hashchange',()=>{if(data&&location.hash.startsWith('#case-'))openCase(location.hash.slice(6));});
fetch('data.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error();return r.json();}).then(d=>{data=d;$('#updated').textContent='Проверено: '+date(d.checked_at);const stale=d.last_successful_scan&&Date.now()-new Date(d.last_successful_scan)>9*86400000;$('#notice').textContent=d.pilot?'Пилотная подборка. Автоматический сбор ещё не включён. Исторические кейсы отмечены отдельно.':stale?'Обновление задерживается. Ниже — последняя успешно опубликованная подборка.':'Последний успешный сбор: '+date((d.last_successful_scan||'').slice(0,10))+'. Новые кейсы и ранее найденные практики доступны в архиве.';render();if(location.hash.startsWith('#case-'))openCase(location.hash.slice(6));$('#issues').replaceChildren(...(d.issues||[]).map(issue));renderAnalysis();$('#source-list').replaceChildren(...d.sources.map(s=>{const a=el('a',s.name+' ↗');a.href=safeLink(s.url)||'#';a.target='_blank';a.rel='noopener noreferrer';return a;}));}).catch(()=>{$('#notice').textContent='Не удалось загрузить подборку. Обновите страницу позднее.';$('#updated').textContent='Данные временно недоступны';});


function visualPages(issue) {
  const plan=digestPlan(issue), pages=plan.main.map(x=>({title:'Главное · механика',entries:[x],short:false}));
  const rest=[...plan.groups.values()].flat();
  const size=Math.max(3,Math.ceil(rest.length/Math.max(1,7-pages.length)));
  for(let i=0;i<rest.length;i+=size){
    const entries=rest.slice(i,i+size),categories=[...new Set(entries.map(x=>x.category))];
    pages.push({title:categories.length===1?categories[0]:'Коротко · другие кейсы',entries,short:true});
  }
  return pages;
}
function wrapCardText(ctx,text,width,font){
  ctx.font=font;
  const lines=[];
  let line='';
  for(const word of String(text||'').trim().split(/\s+/u)){
    const next=line?line+' '+word:word;
    if(line&&ctx.measureText(next).width>width){lines.push(line);line='';}
    if(line){line=next;continue;}
    for(const char of word){
      if(line&&ctx.measureText(line+char).width>width){lines.push(line);line='';}
      line+=char;
    }
  }
  if(line)lines.push(line);
  return lines;
}
async function drawCasePhoto(ctx,item,x,y,w,h){
  ctx.fillStyle='#dce8dd';ctx.fillRect(x,y,w,h);
  const image=item.image;
  if(image?.url){
    try{
      const u=new URL(image.url,location.href);
      if(u.origin!==location.origin)throw Error('Only prepared local photos');
      const pic=new Image();pic.src=u.href;await pic.decode();
      const scale=Math.max(w/pic.width,h/pic.height),sw=w/scale,sh=h/scale;
      ctx.drawImage(pic,(pic.width-sw)/2,(pic.height-sh)/2,sw,sh,x,y,w,h);
      return true;
    }catch{}
  }
  ctx.font='26px system-ui';ctx.fillStyle='#637976';
  ctx.fillText('Фото не получено',x+25,y+h/2);
  return false;
}
async function visualCanvas(issue,page,index,total){
  const canvas=document.createElement('canvas');
  canvas.width=1080;
  const ctx=canvas.getContext('2d');
  const textBlocks=[], separators=[];
  function addText(text,y,font,spacing,color='#123e40',x=54,width=972){
    const lines=wrapCardText(ctx,text,width,font);
    textBlocks.push({lines,y,font,spacing,color,x});
    return y+lines.length*spacing;
  }

  addText('ЖИВОЙ РАДАР',57,'bold 30px system-ui',36,'#d8eea0');
  const header=Math.max(130,addText(issue.period,98,'24px system-ui',30,'#ffffff'));
  let y=addText(page.title.toUpperCase(),header+44,'bold 24px system-ui',30)+22;
  const lead=page.short?null:page.entries[0];
  const photoY=y;
  const showPhoto=Boolean(lead?.image?.url);
  if(showPhoto){
    y=addText('Фото публикации · '+(lead.image.credit||''),photoY+463,'20px system-ui',26,'#637976')+40;
  }
  for(const card of page.entries){
    y=addText(card.digest_title||card.title,y,lead?'bold 51px system-ui':'bold 36px system-ui',lead?60:44);
    y=addText(card.venue,y+8,'26px system-ui',33,'#146956');
    if(card.product_context)y=addText(card.product_context,y+8,'26px system-ui',34,'#637976');
    y=addText(digestCopy(card),y+18,'32px system-ui',44);
    if(page.short){separators.push(y+12);y+=76;}
  }

  const footer=Math.max(1260,y+24);
  canvas.height=footer+90;
  ctx.fillStyle='#f7f8f3';ctx.fillRect(0,0,1080,canvas.height);
  ctx.fillStyle='#123e40';ctx.fillRect(0,0,1080,header);ctx.fillRect(0,footer,1080,90);
  if(showPhoto)await drawCasePhoto(ctx,lead,54,photoY,972,435);
  addText('Источники и ссылки — в тексте сводки',footer+54,'23px system-ui',30,'#ffffff');
  addText((index+1)+' / '+total,footer+54,'23px system-ui',30,'#d8eea0',940,100);
  for(const block of textBlocks){
    ctx.font=block.font;ctx.fillStyle=block.color;
    block.lines.forEach((line,i)=>ctx.fillText(line,block.x,block.y+i*block.spacing));
  }
  ctx.strokeStyle='#dce3da';
  for(const lineY of separators){
    ctx.beginPath();ctx.moveTo(54,lineY);ctx.lineTo(1026,lineY);ctx.stroke();
  }
  return canvas;
}
function visualGallery(issue){
  const box=el('section',undefined,'visual-gallery'),head=el('div',undefined,'issue-actions');
  const button=el('button','Показать карточки сводки','copy-issue'),message=el('span','','copy-status');
  message.setAttribute('role','status');const grid=el('div',undefined,'visual-grid');head.append(button,message);box.append(head,grid);
  button.addEventListener('click',async()=>{
    button.disabled=true;message.textContent='Готовим изображения…';
    try{
      const pages=visualPages(issue);
      for(let i=0;i<pages.length;i++){
        const item=el('div',undefined,'visual-page'),canvas=await visualCanvas(issue,pages[i],i,pages.length);
        canvas.setAttribute('role','img');canvas.setAttribute('aria-label',pages[i].entries.map(x=>x.digest_title||x.title).join('; '));
        const save=el('button','Скачать карточку '+(i+1)+' · PNG','copy-issue');
        save.addEventListener('click',()=>canvas.toBlob(blob=>{if(!blob)return;const url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download=issue.id+'-'+(i+1)+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);},'image/png'));
        item.append(canvas,save);grid.append(item);
      }
      message.textContent=pages.length+' карточек · ссылки — в тексте поста';button.hidden=true;
    }catch{message.textContent='Не удалось подготовить карточки. Попробуйте ещё раз.';button.disabled=false;}
  });
  return box;
}

function captionParts(c) {
  const matches=c.period.match(/\d{4}-\d{2}-\d{2}/g);
  let period=c.period;
  if(matches?.length===2) {
    const format=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',timeZone:'UTC'});
    period=format.format(new Date(matches[0]+'T12:00:00Z'))+' — '+format.format(new Date(matches[1]+'T12:00:00Z'));
  }
  const main=digestPlan(c).main;
  (c.caption_case_ids||[]).forEach(id=>{
    const item=data.cards.find(x=>x.id===id);
    if(item&&!main.some(x=>x.id===item.id))main.push(item);
  });
  return {title:period,main};
}
function captionHTML(c) {
  const p=captionParts(c),home=new URL(location.href);home.hash='';
  return '<p><b>'+escapeHTML(p.title)+'</b></p>'+
    p.main.map(x=>'<p>• <b><a href="'+escapeHTML(caseSource(x))+'">'+escapeHTML(x.venue+' — '+(x.digest_title||x.title))+'</a></b>: '+(x.product_context?escapeHTML(x.product_context)+'<br>':'')+escapeHTML(digestCopy(x))+'</p>').join('')+
    '<p>Остальные кейсы — коротко в карточках. <a href="'+escapeHTML(home.href)+'">Все описания и источники — в радаре</a>.</p>'+
    '<p><i>В подборке есть анонсы. Коммерческий эффект описанных решений пока не подтверждён.</i></p>';
}
function captionText(c) {
  const p=captionParts(c),home=new URL(location.href);home.hash='';
  return [p.title,
    ...p.main.map(x=>'• '+x.venue+' — '+(x.digest_title||x.title)+': '+(x.product_context?x.product_context+'\n':'')+digestCopy(x)+'\n'+caseSource(x)),
    'Остальные кейсы — коротко в карточках. Все описания и источники — в радаре: '+home.href,
    'В подборке есть анонсы. Коммерческий эффект описанных решений пока не подтверждён.'].join('\n\n');
}
function captionBlock(c) {
  const box=el('section',undefined,'caption-block'),heading=el('h3','Подпись к карточкам · Telegram');
  const post=el('div',undefined,'telegram-post');post.innerHTML=captionHTML(c);
  const actions=el('div',undefined,'issue-actions'),copy=el('button','Скопировать подпись к карточкам','copy-issue'),status=el('span','','copy-status');
  status.setAttribute('role','status');
  copy.addEventListener('click',async()=>{
    try{
      await navigator.clipboard.write([new ClipboardItem({
        'text/html':new Blob([captionHTML(c)],{type:'text/html'}),
        'text/plain':new Blob([captionText(c)],{type:'text/plain'})
      })]);status.textContent='Подпись скопирована — вставьте в Telegram';
    }catch{
      const selection=window.getSelection(),range=document.createRange();
      range.selectNodeContents(post);selection.removeAllRanges();selection.addRange(range);
      status.textContent='Подпись выделена. Нажмите Ctrl+C и вставьте в Telegram';
    }
  });
  actions.append(copy,status);box.append(heading,post,actions);return box;
}
