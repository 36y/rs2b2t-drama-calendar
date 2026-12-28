'use strict';
const $=id=>document.getElementById(id), $$=sel=>Array.from(document.querySelectorAll(sel));
const MONTHS=['July','August','September','October','November','December'];
const ORDER=['H','D','G','E','B','U'], LABEL={H:'Heated dispute',D:'Debate / disagreement',G:'Complaint / grievance',E:'External discussion',B:'Banter / minor friction',U:'Unreviewed candidate'};
const COLORS={gold:'var(--gold)',teal:'var(--teal)',coral:'var(--red)',violet:'var(--violet)'};
const PALS=['#735b88','#805d43','#416d68','#5d6d96','#9a5a69','#5e7353','#79725b'];
const esc=s=>String(s??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
const count=n=>n.toLocaleString('en-GB');
const iso=(month,day=1)=>'2026-'+String(month).padStart(2,'0')+'-'+String(day).padStart(2,'0');
const prettyDate=d=>new Date(d+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const longDate=d=>new Date(d+'T12:00:00Z').toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'short',timeZone:'UTC'});
const state={view:'calendar',month:12,day:null,query:'',channel:'',arc:'',kind:new Set(ORDER.slice(0,5)),sort:'new',page:1};
let dataset=[], meta=null, incidents=new Map(), publicTexts=Object.create(null), localTexts=null, current=null, replayIndex=0, playing=null, toastTimer=null;
function source(e,id){return 'https://discord.com/channels/'+meta.guild+'/'+e.cid+'/'+id;}
function showToast(s){$('toast').textContent=s;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{$('toast').hidden=true},4500);}
function textSearch(e,q){q=q.trim().toLowerCase();if(!q)return true;
  const hay=[e.id,e.title,e.summary,e.date,e.channel,e.arc,LABEL[e.kind],...e.people].join(' ').toLowerCase();
  if(hay.includes(q))return true;
  return e.sequence.some(m=>(localTexts?.[m[2]]??publicTexts[m[2]]??'').toLowerCase().includes(q));
}
function matching(){return dataset.filter(e=>state.kind.has(e.kind)&&(!state.channel||e.channel===state.channel)&&(!state.arc||e.arc===state.arc)&&textSearch(e,state.query));}
function eventLink(e){return '#incident='+encodeURIComponent(e.id);}
function grouped(e){return e.people.length>0?e.people.slice(0,5).join(' · ')+(e.people.length>5?' +'+(e.people.length-5):''):'Speakers in source';}
function card(e,summary=false){return '<button class="event-card '+e.kind+'" data-incident="'+esc(e.id)+'"><div class="event-meta"><span class="event-category"><i class="dot"></i> '+esc(LABEL[e.kind])+'</span><span>·</span><span>'+esc(prettyDate(e.date))+' · '+esc(e.start)+'</span><span>#'+esc(e.channel)+'</span></div><h3>'+esc(e.title)+'</h3><span class="arrow">↗</span><div class="event-people">'+esc(grouped(e))+' · '+e.sequence.length+' messages</div>'+(summary&&e.summary?'<p class="event-summary">'+esc(e.summary)+'</p>':'')+'</button>';}
function setView(view,opts={}){if(!['calendar','stories','archive','highscores'].includes(view))view='calendar';state.view=view;
  if(!opts.nohash)history.replaceState(null,'','#'+view);
  stopReplay();if($('incidentDialog').open)$('incidentDialog').close();
  render();if(opts.scroll) (view==='highscores'?$('highscoresView'):view==='stories'?$('storiesView'):$('filters')).scrollIntoView({block:'start'});
}
function renderGlobal(){
 const reviewed=dataset.filter(e=>e.kind!=='U'), total=Object.values(meta.channels).reduce((a,b)=>a+b,0), dates=new Set(reviewed.map(e=>e.date)), uniqueSources=new Set(dataset.flatMap(e=>e.sequence.map(m=>m[2])));
 $('stats').innerHTML=[
 ['',''+count(total),'Messages screened','Six exported text channels'],
 ['',''+count(reviewed.length),'Labelled discussion windows','Plus '+count(dataset.length-reviewed.length)+' unreviewed candidates'],
 ['heat',''+count(reviewed.filter(e=>e.kind==='H').length),'Heated dispute windows','Editorial category, not unique feuds'],
 ['',''+count(uniqueSources.size),'Unique source messages',dates.size+' dates with labelled windows']
 ].map(([cl,n,h,s])=>'<div class="stat '+cl+'"><strong>'+n+'</strong><span>'+h+'</span><small>'+s+'</small></div>').join('');
 const bars=MONTHS.map((m,i)=>({m,i:i+7,v:reviewed.filter(e=>e.date.startsWith(iso(i+7).slice(0,7))).length})),peak=bars.reduce((a,b)=>a.v>=b.v?a:b);
 $('heroChart').innerHTML=bars.map(b=>'<button class="'+(b===peak?'peak':'')+'" data-month="'+b.i+'" aria-label="'+esc(b.m)+': '+b.v+' labelled windows"><i style="height:'+Math.max(4,b.v/peak.v*85)+'%"></i><small>'+b.m.slice(0,3)+'</small></button>').join('');
 $('peakMonth').textContent=peak.m;$('peakCount').textContent=peak.v;
 $('channel').innerHTML='<option value="">All channels</option>'+Object.keys(meta.channels).map(x=>'<option value="'+esc(x)+'">#'+esc(x)+'</option>').join('');
 $('arc').innerHTML='<option value="">All storylines</option>'+[...new Set(dataset.map(e=>e.arc))].sort().map(x=>'<option value="'+esc(x)+'">'+esc(x)+'</option>').join('');
 $('coverageTable').innerHTML='<table><thead><tr><th>Channel</th><th>Messages screened</th><th>Labelled windows</th></tr></thead><tbody>'+Object.entries(meta.channels).map(([ch,n])=>'<tr><td>#'+esc(ch)+'</td><td>'+count(n)+'</td><td>'+reviewed.filter(e=>e.channel===ch).length+'</td></tr>').join('')+'</tbody></table>';
}
function renderFilters(rows){
 $('filterStatus').textContent=count(rows.length)+' / '+count(dataset.length)+' discussion windows';
 $('legend').innerHTML=ORDER.map(k=>'<button class="'+k+(state.kind.has(k)?' on':'')+'" data-kind="'+k+'" aria-pressed="'+state.kind.has(k)+'"><span class="dot"></span>'+esc(LABEL[k])+' · '+dataset.filter(e=>e.kind===k).length+'</button>').join('');
 $('filters').hidden=state.view==='stories'||state.view==='highscores'; $('search').value=state.query;$('channel').value=state.channel;$('arc').value=state.arc;
}
function renderCalendar(rows){
 const prefix=iso(state.month).slice(0,7), monthRows=rows.filter(e=>e.date.startsWith(prefix)), dayMap=new Map();
 rows.forEach(e=>{if(!dayMap.has(e.date))dayMap.set(e.date,[]);dayMap.get(e.date).push(e)});
 $('months').innerHTML=MONTHS.map((n,i)=>{let m=i+7;return '<button class="month-tab '+(state.month===m?'active':'')+'" data-month="'+m+'" aria-pressed="'+(state.month===m)+'"><span>'+n+'</span><strong>'+rows.filter(e=>e.date.startsWith(iso(m).slice(0,7))).length+'</strong></button>'}).join('');
 $('monthName').textContent=MONTHS[state.month-7]+' 2026';$('monthInfo').textContent=monthRows.length+' windows · '+new Set(monthRows.map(e=>e.date)).size+' matching dates';
 $('prevMonth').disabled=state.month===7;$('nextMonth').disabled=state.month===12;
 const first=new Date(Date.UTC(2026,state.month-1,1)),off=(first.getUTCDay()+6)%7,days=new Date(Date.UTC(2026,state.month,0)).getUTCDate(),cells=Math.ceil((off+days)/7)*7;let html='';
 for(let i=0;i<cells;i++){const dt=new Date(Date.UTC(2026,state.month-1,i-off+1)),ds=dt.toISOString().slice(0,10),day=dt.getUTCDate(),outside=dt.getUTCMonth()!==state.month-1,arr=dayMap.get(ds)||[];
 const colors=ORDER.map(k=>[k,arr.filter(e=>e.kind===k).length]).filter(x=>x[1]);const ordered=arr.slice().sort((a,b)=>ORDER.indexOf(a.kind)-ORDER.indexOf(b.kind));
 html+='<button class="day '+(outside?'outside ':'')+(arr.length?'occupied ':'')+(state.day===ds?'selected':'')+'" data-day="'+ds+'" aria-label="'+esc(prettyDate(ds))+', '+arr.length+' matching windows" aria-pressed="'+(ds===state.day)+'"><span class="dn">'+day+(arr.length?'<span class="count">'+arr.length+'</span>':'')+'</span><span class="bands">'+colors.map(([k,n])=>'<i class="'+k+'" style="flex:'+n+'"></i>').join('')+'</span>'+ordered.slice(0,3).map(e=>'<span class="mini '+e.kind+'">'+esc(e.title)+'</span>').join('')+(arr.length>3?'<span class="more">+'+(arr.length-3)+' more</span>':'')+'</button>';}
 $('calendarGrid').innerHTML=html;
 const viewRows=state.day?(dayMap.get(state.day)||[]):monthRows.slice().reverse();
 $('timelineTitle').textContent=state.day?longDate(state.day):'Month timeline';$('timelineMeta').textContent=viewRows.length+' matching windows · select to inspect';
 $('timeline').innerHTML=viewRows.length?viewRows.map(e=>card(e)).join(''):'<div class="empty-state">No matching windows on this date.<br>Try another day or change the filters.</div>';
 $('wholeMonth').disabled=!state.day;
}
function casePreview(c){return '<button class="case-preview" data-case="'+esc(c.id)+'" style="--case-color:'+COLORS[c.color]+'"><span class="case-tag">'+esc(c.tag)+'</span><h3>'+esc(c.name)+'</h3><p>'+esc(c.intro)+'</p><div class="case-foot"><span>'+esc(c.period)+' · '+c.steps.length+' milestones</span><b>Read case ↗</b></div></button>'}
function renderStories(){
 $('featured').innerHTML=['rollback','boxing-day','nextgen'].map(id=>casePreview(meta.cases.find(c=>c.id===id))).join('');
 $('caseGrid').innerHTML=meta.cases.map(c=>'<article class="casefile" id="case-'+esc(c.id)+'" style="--case-color:'+COLORS[c.color]+'"><span class="case-tag">'+esc(c.tag)+'</span><h3>'+esc(c.name)+'</h3><div class="period">'+esc(c.period)+' · '+c.steps.length+' source-linked milestones</div><p class="intro">'+esc(c.intro)+'</p><div class="case-steps">'+c.steps.map(([id,label,desc])=>{const e=incidents.get(id);return '<button class="case-step" data-incident="'+esc(id)+'"><time>'+esc(prettyDate(e.date))+' · '+esc(e.start)+' · #'+esc(e.channel)+'</time><b>'+esc(label)+' ↗</b><p>'+esc(desc)+'</p></button>'}).join('')+'</div><div class="outcome"><b>Where it left off</b>'+esc(c.outcome)+'</div></article>').join('');
}
function renderArchive(rows){
 let arr=rows.slice();if(state.sort==='new')arr.reverse();else if(state.sort==='heat')arr.sort((a,b)=>ORDER.indexOf(a.kind)-ORDER.indexOf(b.kind)||b.date.localeCompare(a.date)||b.start.localeCompare(a.start));
 const size=30,pages=Math.max(1,Math.ceil(arr.length/size));state.page=Math.max(1,Math.min(pages,state.page));const start=(state.page-1)*size;
 $('archiveList').innerHTML=arr.length?arr.slice(start,start+size).map(e=>card(e,true)).join(''):'<div class="empty-state">No matching discussion windows.</div>';
 $('pagination').innerHTML='<button class="secondary compact" data-page="'+(state.page-1)+'" '+(state.page<=1?'disabled':'')+'>‹ Previous</button><span>Page '+state.page+' of '+pages+' · '+(arr.length?start+1:0)+'–'+Math.min(arr.length,start+size)+' of '+arr.length+'</span><button class="secondary compact" data-page="'+(state.page+1)+'" '+(state.page>=pages?'disabled':'')+'>Next ›</button>';
}
function render(){
 if(!meta)return;const rows=matching();renderFilters(rows);
 $$('nav .nav').forEach(b=>{b.classList.toggle('active',b.dataset.view===state.view);b.setAttribute('aria-current',b.dataset.view===state.view?'page':'false')});
 $('calendarView').hidden=state.view!=='calendar';$('storiesView').hidden=state.view!=='stories';$('archiveView').hidden=state.view!=='archive';$('highscoresView').hidden=state.view!=='highscores';$('hero').hidden=state.view==='highscores';$('stats').hidden=state.view==='highscores';
 if(state.view==='calendar')renderCalendar(rows);else if(state.view==='archive')renderArchive(rows);else if(state.view==='highscores')renderHighscores();
}
function initials(name){return name.trim().split(/\s+/).slice(0,2).map(x=>x[0]||'').join('').toUpperCase()||'?';}
function color(name){let n=0;for(const c of name)n=(n+c.codePointAt(0))%PALS.length;return PALS[n]}
function stopReplay(){if(playing){clearInterval(playing);playing=null;}const b=$('playReplay');if(b)b.textContent='▶ Play';}
function renderMessages(autoScroll=false){
 if(!current)return;const e=current,seq=e.sequence, pos=Math.max(1,Math.min(seq.length,replayIndex)), visible=seq.slice(0,pos);
 $('replayRange').value=pos;$('replayCounter').textContent=pos+' / '+seq.length;
 $('transcript').innerHTML=visible.map(([t,p,id,key],i)=>{const name=e.people[p]||'Discord participant',text=localTexts?.[id]??publicTexts[id];return '<article class="message '+(key?'key ':'')+(i===pos-1?'active':'')+'"><div class="avatar" style="--avatar:'+color(name)+'">'+esc(initials(name))+'</div><div class="msg-main"><div class="msg-head"><b>'+esc(name)+'</b><time>'+esc(t)+'</time>'+(key?'<span class="key-label">Key source</span>':'')+'</div>'+(typeof text==='string'?'<p>'+esc(text)+'</p>':'<p class="placeholder">Source text unavailable. Open the original message via Discord.</p>')+'</div><a class="jump" href="'+source(e,id)+'" target="_blank" rel="noopener noreferrer" aria-label="Open original message at '+esc(t)+'">↗</a></article>'}).join('');
 if(autoScroll)$('transcript').scrollTop=$('transcript').scrollHeight;
}
function openIncident(id,fromRoute=false){
 const e=incidents.get(id);if(!e){showToast('Incident not found.');return}stopReplay();current=e;replayIndex=e.sequence.length;
 if(!fromRoute&&location.hash!=='#incident='+id)history.pushState(null,'','#incident='+id);
 const earlier=dataset.filter(x=>x.id!==e.id&&x.kind!=='U'&&((x.cases.length&&x.cases.some(c=>e.cases.includes(c)))||(x.arc===e.arc&&x.date===e.date))).slice(0,6);
 const source1=source(e,e.sequence[0][2]),source2=source(e,e.sequence[e.sequence.length-1][2]);
 $('dialogContent').innerHTML='<div class="dossier-meta '+e.kind+'"><span class="category"><i class="dot"></i> '+esc(LABEL[e.kind])+'</span><span>· '+esc(e.id)+'</span><span>· '+esc(prettyDate(e.date))+' '+esc(e.start)+'–'+esc(e.end)+'</span><span>· #'+esc(e.channel)+'</span></div><h2 id="dialogTitle" class="dossier-title">'+esc(e.title)+'</h2><div class="dossier-summary">'+esc(e.summary|| (e.kind==='U'?'This is an automatically screened candidate, not a verified or labelled dispute. Examine its source sequence before judging the exchange.':'This window is indexed under '+e.arc+'. Open the original source sequence below to check what was said and how the discussion developed.'))+'</div><div class="dossier-people" aria-label="Speakers present">'+e.people.map(n=>'<button class="person" data-person="'+esc(n)+'" title="Search for this display alias">'+esc(n)+'</button>').join('')+'</div><div class="dossier-actions"><a class="primary" href="'+source1+'" target="_blank" rel="noopener noreferrer">Open in Discord ↗</a><a class="secondary" href="'+source2+'" target="_blank" rel="noopener noreferrer">Last message ↗</a><button class="secondary" id="copyIncident">Copy incident link</button></div>'+(e.cases.length?'<div class="related">Part of a case file:<br>'+e.cases.map(c=>'<button data-case="'+esc(c)+'">'+esc(meta.cases.find(x=>x.id===c).name)+' ↗</button>').join('')+'</div>':'')+'<div class="replay-header"><div><h3>Conversation replay</h3><p>'+e.sequence.length+' messages · '+(localTexts?'Private text loaded':'Original exported messages · sensitive details redacted where needed')+' · export time</p></div><button class="secondary compact" id="dialogLoad">'+(localTexts?'Replace replay':'Load private replay')+'</button></div><div class="replay-controls"><button class="secondary compact" id="playReplay">▶ Play</button><button class="secondary compact" id="stepBack" aria-label="Previous message">‹</button><input id="replayRange" type="range" min="1" max="'+e.sequence.length+'" value="'+e.sequence.length+'" aria-label="Replay progress"><button class="secondary compact" id="stepForward" aria-label="Next message">›</button><select id="speed" aria-label="Replay speed"><option value="1200">1×</option><option value="600">2×</option><option value="250">Fast</option></select><span class="replay-counter" id="replayCounter"></span></div><div id="transcript" class="transcript"></div><p class="transcript-hint">Highlighted rows are the selected key sources from the original screening. Discord permissions still apply. '+(localTexts?'<button class="text-btn" id="clearLocal">Clear private replay</button>':'Messages are reproduced from the export except marked privacy redactions. The original message link is provided for every row.')+'</p>'+(earlier.length?'<div class="related"><b>Related discussion windows</b><br>'+earlier.map(x=>'<button data-incident="'+esc(x.id)+'">'+esc(x.date.slice(5))+' · '+esc(x.title)+' ↗</button>').join('')+'</div>':'');
 renderMessages(false);
 if(!$('incidentDialog').open)$('incidentDialog').showModal();
 $('copyIncident').onclick=async()=>{try{await navigator.clipboard.writeText(location.href);showToast('Incident link copied.')}catch{showToast('Copy the address from your browser.')}};
 $('dialogLoad').onclick=()=>$('localFile').click();if($('clearLocal'))$('clearLocal').onclick=()=>{localTexts=null;updateLocal();openIncident(e.id,true);render();showToast('Private replay cleared.')};
 $('replayRange').oninput=ev=>{stopReplay();replayIndex=Number(ev.target.value);renderMessages(true)};
 $('stepBack').onclick=()=>{stopReplay();replayIndex=Math.max(1,replayIndex-1);renderMessages(true)};
 $('stepForward').onclick=()=>{stopReplay();replayIndex=Math.min(e.sequence.length,replayIndex+1);renderMessages(true)};
 function play(){if(playing){stopReplay();return}if(replayIndex>=e.sequence.length)replayIndex=1;renderMessages(true);$('playReplay').textContent='Ⅱ Pause';playing=setInterval(()=>{if(replayIndex>=e.sequence.length){stopReplay();return}replayIndex++;renderMessages(true);},Number($('speed').value))}
 $('playReplay').onclick=play;$('speed').onchange=()=>{if(playing){stopReplay();play()}};
}
function updateLocal(){$('loadLocal').classList.toggle('loaded',!!localTexts);$('localLabel').textContent=localTexts?'Private replay loaded':'Load private replay';}
function caseNavigate(id){setView('stories',{nohash:true});history.pushState(null,'','#case='+encodeURIComponent(id));requestAnimationFrame(()=>{document.getElementById('case-'+id)?.scrollIntoView({block:'start',behavior:'smooth'})})}
function route(){
 if(!meta)return;const h=location.hash.slice(1);
 if(h.startsWith('incident=')){const id=decodeURIComponent(h.slice(9));openIncident(id,true);return}
 if(h.startsWith('player=')){hsState.player=decodeURIComponent(h.slice(7));setView('highscores',{nohash:true});requestAnimationFrame(()=>$('hsProfile').scrollIntoView({block:'start'}));return}
 if(h.startsWith('case=')){setView('stories',{nohash:true});requestAnimationFrame(()=>document.getElementById('case-'+decodeURIComponent(h.slice(5)))?.scrollIntoView({block:'start'}));return}
 setView(['calendar','stories','archive','highscores'].includes(h)?h:'calendar',{nohash:true})
}
function exportCSV(){
 const sanitize=v=>{let s=String(v??'');if(/^[=+\-@]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};
 const rows=[['id','date','start (export)','end (export)','channel','category','title','storyline','speakers','message count','first source','last source'],...matching().map(e=>[e.id,e.date,e.start,e.end,e.channel,LABEL[e.kind],e.title,e.arc,e.people.join('; '),e.sequence.length,source(e,e.sequence[0][2]),source(e,e.sequence.at(-1)[2])])];
 const data='\ufeff'+rows.map(r=>r.map(sanitize).join(',')).join('\r\n'),a=document.createElement('a'),url=URL.createObjectURL(new Blob([data],{type:'text/csv;charset=utf-8'}));a.href=url;a.download='rs2b2t-discussion-index.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function setup(){
 document.addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b||b.disabled||!meta)return;
   if(b.dataset.incident){openIncident(b.dataset.incident);return}
   if(b.dataset.case){caseNavigate(b.dataset.case);return}
   if(b.dataset.view){setView(b.dataset.view,{scroll:true});return}
   if(b.dataset.month){state.month=+b.dataset.month;state.day=null;setView('calendar',{scroll:true});return}
   if(b.dataset.day){state.day=b.dataset.day;const month=+state.day.slice(5,7);if(month>=7&&month<=12)state.month=month;render();return}
   if(b.dataset.kind){const k=b.dataset.kind;state.kind.has(k)?state.kind.delete(k):state.kind.add(k);state.page=1;render();return}
   if(b.dataset.person){state.query=b.dataset.person;state.page=1;setView('archive',{scroll:true});return}
   if(b.dataset.page){state.page=+b.dataset.page;render();$('archiveView').scrollIntoView({block:'start'});return}
 });
 $('explore').onclick=()=>setView('calendar',{scroll:true});
 $('prevMonth').onclick=()=>{if(state.month>7){state.month--;state.day=null;render()}};
 $('nextMonth').onclick=()=>{if(state.month<12){state.month++;state.day=null;render()}};
 $('wholeMonth').onclick=()=>{state.day=null;render()};
 $('search').oninput=ev=>{state.query=ev.target.value;state.page=1;if(state.query&&state.view!=='archive'){state.view='archive';history.replaceState(null,'','#archive')}render()};
 $('channel').onchange=ev=>{state.channel=ev.target.value;state.page=1;render()};
 $('arc').onchange=ev=>{state.arc=ev.target.value;state.page=1;render()};
 $('sort').onchange=ev=>{state.sort=ev.target.value;state.page=1;render()};
 $('clearFilters').onclick=()=>{Object.assign(state,{query:'',channel:'',arc:'',page:1,kind:new Set(ORDER.slice(0,5))});render()};
 $('exportCsv').onclick=exportCSV;
 $('loadLocal').onclick=()=>$('localFile').click();
 $('localFile').onchange=async ev=>{
 const file=ev.target.files?.[0];ev.target.value='';if(!file)return;
 try{if(file.size>35_000_000)throw Error('Replay file is too large.');const obj=JSON.parse(await file.text());
 if(obj.format!=='rs2b2t-private-replay-v1'||!obj.messages||typeof obj.messages!=='object'||Array.isArray(obj.messages))throw Error('Choose the supplied private replay JSON file.');
 const sourceIds=new Set(dataset.flatMap(e=>e.sequence.map(s=>s[2]))), next=Object.create(null);let n=0;
 for(const [id,t] of Object.entries(obj.messages))if(sourceIds.has(id)&&typeof t==='string'){next[id]=t;n++}
 if(!n)throw Error('No matching conversation messages in this file.');
 localTexts=next;updateLocal();if(current&&$('incidentDialog').open)openIncident(current.id,true);render();showToast(count(n)+' private messages loaded into this browser.');
 }catch(err){showToast(err.message||'Could not read private replay.');}
 };
 $('closeDialog').onclick=()=>$('incidentDialog').close();$('incidentDialog').onclick=ev=>{if(ev.target===$('incidentDialog'))$('incidentDialog').close()};
 $('incidentDialog').addEventListener('close',()=>{stopReplay();current=null;if(location.hash.startsWith('#incident='))history.replaceState(null,'','#'+state.view)});
 window.addEventListener('hashchange',route);window.addEventListener('popstate',route);
}
async function init(){
 try{
  const files=['archive',...MONTHS.map((_,i)=>String(i+7).padStart(2,'0')),...MONTHS.map((_,i)=>'messages-'+String(i+7).padStart(2,'0'))];
  const result=await Promise.all(files.map(async name=>{const r=await fetch('./data/'+name+'.json');if(!r.ok)throw Error('Unable to load '+name);return r.json()}));
  meta=result[0];Object.assign(publicTexts,...result.slice(7));dataset=result.slice(1,7).flat().sort((a,b)=>a.date.localeCompare(b.date)||a.start.localeCompare(b.start)||a.id.localeCompare(b.id));
  incidents=new Map(dataset.map(e=>[e.id,e]));renderGlobal();renderStories();setup();setupHighscores();$('loading').hidden=true;$('content').hidden=false;route();
 }catch(err){$('loading').textContent='The archive could not load. Serve this folder over HTTP (e.g. GitHub Pages) rather than opening index.html directly. '+err.message;console.error(err)}
}
init();
