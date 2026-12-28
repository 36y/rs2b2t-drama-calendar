'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
const MONTHS=['07','08','09','10','11','12'];
const ROOT='../../';
const LABEL={H:'Heated dispute',D:'Debate / disagreement',G:'Complaint / grievance',E:'External discussion',B:'Banter / minor friction',U:'Unreviewed candidate',C:'Historical context'};
const COLORS={gold:'#f5bc6d',teal:'#7ac7ba',coral:'#ef7f79',violet:'#bbabf5'};
const PALS=['#735b88','#805d43','#416d68','#5d6d96','#9a5a69','#5e7353','#79725b'];
const fmt=n=>n.toLocaleString('en-GB');
const date=d=>new Date(d+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const href=id=>ROOT+'cases/'+encodeURIComponent(id)+'/';
const incident=id=>ROOT+'#incident='+encodeURIComponent(id);
const profile=name=>ROOT+'#player='+encodeURIComponent(name);
let metadata, story, timeline=[], texts={}, keyOnly=false;
async function data(name){
 const resp=await fetch(ROOT+'data/'+name+'.json');
 if(!resp.ok)throw Error('Unable to load '+name);
 return resp.json();
}
function source(e,id){return 'https://discord.com/channels/'+metadata.guild+'/'+e.cid+'/'+id;}
function initials(name){return name.trim().split(/\s+/).slice(0,2).map(x=>x[0]||'').join('').toUpperCase()||'?';}
function color(name){let hash=0;for(const c of name)hash=(hash+c.codePointAt(0))%PALS.length;return PALS[hash]}
function renderMessages(e){
 const el=$('messages-'+e.id);
 if(!el)return;
 const seq=keyOnly?e.sequence.filter(s=>s[3]):e.sequence;
 el.innerHTML=seq.length?seq.map(([time,pi,id,key])=>{
  const name=e.people[pi]||'Discord participant', msg=texts[id];
  return '<article class="message '+(key?'key':'')+'"><div class="avatar" style="--avatar:'+color(name)+'">'+esc(initials(name))+'</div><div class="msg-main"><div class="msg-head"><b>'+esc(name)+'</b><time>'+esc(time)+'</time>'+(key?'<span class="key-label">Key source</span>':'')+'</div><p>'+esc(typeof msg==='string'?msg:'Source text unavailable. Open the original Discord message.')+'</p></div><a class="jump" href="'+source(e,id)+'" target="_blank" rel="noopener noreferrer" aria-label="Open original message at '+esc(time)+'">↗</a></article>';
 }).join(''):'<p class="empty-state">No key-source messages were marked in this window. Uncheck Key sources only to read the full conversation.</p>';
 $('shown-'+e.id).textContent=seq.length+' / '+e.sequence.length+' messages';
}
function renderTimeline(){
 const chapters=new Map(story.chapters||[]);
 const chapter=id=>chapters.has(id)?'<h2 class="case-chapter-heading" id="chapter-'+esc(id)+'">'+esc(chapters.get(id))+'</h2>':'';
 if($('caseChapters')&&chapters.size){$('caseChapters').hidden=false;$('caseChapters').innerHTML=[...chapters].map(([id,name])=>'<a href="#chapter-'+esc(id)+'">'+esc(name)+'</a>').join('')}
 $('caseTimeline').innerHTML=timeline.map(({id,label,desc,e},i)=>chapter(id)+'<article class="case-milestone" id="milestone-'+esc(id)+'"><div class="case-number">'+String(i+1).padStart(2,'0')+'</div><div class="panel case-entry"><div class="case-entry-header"><span class="case-date">'+esc(date(e.date))+' · '+esc(e.start)+(e.end!==e.start?'–'+esc(e.end):'')+' · #'+esc(e.channel)+'</span><span class="category '+e.kind+'"><i class="dot"></i>'+esc(LABEL[e.kind]||'Discussion')+'</span></div><h3>'+esc(label)+'</h3><p class="case-desc">'+esc(desc)+'</p><div class="case-speakers">'+e.people.map(name=>'<a href="'+profile(name)+'">'+esc(name)+'</a>').join('')+'</div><details class="case-transcript" data-incident="'+esc(id)+'"><summary><span>Read chat transcript</span><small id="shown-'+esc(id)+'">'+e.sequence.length+' messages</small><span class="case-chevron" aria-hidden="true">⌄</span></summary><div id="messages-'+esc(id)+'" class="case-messages"></div></details><div class="case-entry-links"><a href="'+incident(id)+'">Interactive replay ↗</a><a href="'+source(e,e.sequence[0][2])+'" target="_blank" rel="noopener noreferrer">Original Discord ↗</a><a class="case-permalink" href="#milestone-'+esc(id)+'" aria-label="Link to this milestone">#</a></div></div></article>').join('');
 document.querySelectorAll('.case-transcript').forEach(d=>d.addEventListener('toggle',()=>{if(d.open){const row=timeline.find(x=>x.id===d.dataset.incident);if(row)renderMessages(row.e)}}));
 $('caseContents').innerHTML=timeline.map(({id,label,e},i)=>(chapters.has(id)?'<a class="case-contents-chapter" href="#chapter-'+esc(id)+'">'+esc(chapters.get(id))+'</a>':'')+'<a href="#milestone-'+esc(id)+'"><span>'+String(i+1).padStart(2,'0')+'</span><div>'+esc(label)+'<small>'+esc(date(e.date))+'</small></div></a>').join('');
}
function renderOverview(){
 document.body.style.setProperty('--case-accent',COLORS[story.color]||COLORS.gold);
 $('caseTag').textContent=story.tag+' / '+story.period;
 $('caseTitle').textContent=story.name;$('caseIntro').textContent=story.intro;$('caseOutcome').textContent=story.outcome;
 const ids=new Set(), people=new Map(), cases=new Set();
 for(const {e} of timeline){
  for(const [,i,id] of e.sequence){
   ids.add(id);const name=e.people[i]||'Discord participant';
   if(!people.has(name))people.set(name,new Set());people.get(name).add(id);
  }
  for(const c of e.cases||[])if(c!==story.id)cases.add(c);
 }
 const items=[[timeline.length,'Milestones'],[ids.size,'Unique messages'],[people.size,'Speaker aliases'],[timeline.filter(x=>x.e.kind==='H').length,'Heated windows']];
 $('caseStats').innerHTML=items.map(([n,label])=>'<div class="case-stat"><strong>'+fmt(n)+'</strong><span>'+esc(label)+'</span></div>').join('');
 $('caseParticipants').innerHTML=[...people].sort((a,b)=>b[1].size-a[1].size||a[0].localeCompare(b[0])).map(([name,msgs])=>'<a href="'+profile(name)+'"><span>'+esc(name)+'</span><b>'+fmt(msgs.size)+'</b></a>').join('');
 const related=metadata.cases.filter(c=>c.id!==story.id).sort((a,b)=>Number(cases.has(b.id))-Number(cases.has(a.id)));
 $('caseRelated').innerHTML=related.map(c=>'<a href="'+href(c.id)+'">'+esc(c.name)+' <span>↗</span></a>').join('');
}
async function copyLink(){
 const actual=location.href.split('#')[0];
 try{await navigator.clipboard.writeText(actual);$('copyStatus').textContent='Case link copied.'}
 catch{$('copyStatus').textContent='Copy the page address from your browser.'}
}
function jumpToHash(){
 const id=location.hash.slice(1);
 if(id.startsWith('milestone-')||id.startsWith('chapter-')){
  const el=$(id);if(el)el.scrollIntoView({block:'start'});
 }
}
async function init(){
 $('copyCase').onclick=copyLink;
 try{
  const results=await Promise.all([data('archive'),...MONTHS.map(data)]);
  metadata=results[0];
  story=metadata.cases.find(c=>c.id===document.body.dataset.case);
  if(!story)throw Error('Case file not found.');
  const map=new Map(results.slice(1).flat().map(e=>[e.id,e]));
  timeline=story.steps.map(([id,label,desc])=>({id,label,desc,e:map.get(id)}));
  if(timeline.some(x=>!x.e))throw Error('A source window is missing.');
  const required=[...new Set(timeline.map(x=>x.e.date.slice(5,7)))];
  Object.assign(texts,...await Promise.all(required.map(m=>data('messages-'+m))));
  renderOverview();renderTimeline();
  $('expandAll').onclick=()=>document.querySelectorAll('.case-transcript').forEach(d=>{d.open=true;const row=timeline.find(x=>x.id===d.dataset.incident);if(row)renderMessages(row.e)});
  $('collapseAll').onclick=()=>document.querySelectorAll('.case-transcript').forEach(d=>{d.open=false});
  $('keyOnly').onchange=ev=>{keyOnly=ev.target.checked;timeline.forEach(x=>{const d=document.querySelector('.case-transcript[data-incident="'+x.id+'"]');if(d?.open)renderMessages(x.e);else $('shown-'+x.id).textContent=(keyOnly?x.e.sequence.filter(s=>s[3]).length:x.e.sequence.length)+' messages';})};
  $('caseLoading').hidden=true;$('caseContent').hidden=false;
  if(location.hash)requestAnimationFrame(jumpToHash);
 }catch(err){$('caseLoading').textContent='Could not load the case. '+err.message;console.error(err);}
}
init();
