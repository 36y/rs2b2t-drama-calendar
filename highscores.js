'use strict';
// Only participation metrics derived from existing public indexed conversation records.
const HS_METRICS={
 windows:{label:'Incident appearances',short:'Incidents',description:'Distinct indexed windows with a message by the alias.'},
 H:{label:'Heated disputes',short:'Heated',description:'Appearances in windows labelled heated dispute.'},
 D:{label:'Debates / disagreements',short:'Debates',description:'Appearances in windows labelled debate / disagreement.'},
 G:{label:'Complaints / grievances',short:'Complaints',description:'Appearances in windows labelled complaint or grievance.'},
 E:{label:'External discussions',short:'External',description:'Appearances in windows discussing outside controversies.'},
 B:{label:'Banter / minor friction',short:'Banter',description:'Appearances in windows labelled banter or minor friction.'},
 U:{label:'Unreviewed candidates',short:'Candidates',description:'Appearances in automatically screened candidate windows.'},
 key:{label:'Key-source appearances',short:'Key source',description:'Distinct windows containing one of the alias’s selected key-source messages.'},
 messages:{label:'Unique messages',short:'Messages',description:'Distinct source message IDs posted by the alias across matching windows.'},
 days:{label:'Active days',short:'Days',description:'Number of distinct dates with a matching indexed appearance.'},
 cases:{label:'Case-file appearances',short:'Cases',description:'Distinct case files linked to the alias’s matching discussion windows.'}
};
const hsState={metric:'windows',month:'',channel:'',type:'reviewed',search:'',player:null,compare:'',profileLimit:12,profileKind:'all'};
let hsCurrent=[];
function hsFiltered(data,filters){
 return data.filter(e=>(!filters.month||e.date.slice(5,7)===filters.month)&&(!filters.channel||e.channel===filters.channel)&&
  (filters.type==='all'||(filters.type==='reviewed'&&e.kind!=='U')||(filters.type==='conflict'&&['H','D'].includes(e.kind))||e.kind===filters.type));
}
function hsCalculate(data){
 const map=new Map();
 function record(name){if(!map.has(name))map.set(name,{name,windows:0,H:0,D:0,G:0,E:0,B:0,U:0,key:0,messageIds:new Set(),dateIds:new Set(),caseIds:new Set(),months:{},channels:{},arcs:{},partners:new Map(),events:[]});return map.get(name)}
 for(const e of data){
  const speakers=new Map();
  for(const s of e.sequence){const name=e.people[s[1]];if(!name)continue;if(!speakers.has(name))speakers.set(name,[]);speakers.get(name).push(s)}
  for(const [name,msg] of speakers){const p=record(name);p.windows++;p[e.kind]++;p.events.push(e);p.dateIds.add(e.date);
   for(const m of msg)p.messageIds.add(m[2]);if(msg.some(m=>m[3]))p.key++;
   for(const c of e.cases)p.caseIds.add(c);
   const mo=e.date.slice(5,7);p.months[mo]=(p.months[mo]||0)+1;p.channels[e.channel]=(p.channels[e.channel]||0)+1;p.arcs[e.arc]=(p.arcs[e.arc]||0)+1;
   for(const other of speakers.keys())if(other!==name)p.partners.set(other,(p.partners.get(other)||0)+1);
  }
 }
 return [...map.values()].map(p=>Object.assign(p,{messages:p.messageIds.size,days:p.dateIds.size,cases:p.caseIds.size,heatedShare:p.windows?Math.round(100*p.H/p.windows):0}));
}
function hsRank(rows,metric){
 const arr=rows.slice().sort((a,b)=>b[metric]-a[metric]||b.windows-a.windows||a.name.localeCompare(b.name,'en-GB'));let rank=0,last=null;
 return arr.map((p,i)=>{if(i===0||p[metric]!==last)rank=i+1;last=p[metric];return {...p,rank}});
}
function hsDisplayMetric(k){return HS_METRICS[k]?.label||'Incidents';}
function hsAvatar(name){return '<span class="hs-avatar" style="--hs-avatar:'+color(name)+'">'+esc(initials(name))+'</span>'}
function hsRankBadge(rank){return '<span class="hs-rank '+(rank<=3?'rank-'+rank:'')+'">'+String(rank).padStart(2,'0')+'</span>';}
function hsSortedMap(o){return Object.entries(o).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));}
function hsProfilePlayer(name,scroll=true){
 hsState.player=name;hsState.profileLimit=12;hsState.profileKind='all';
 if(hsState.compare===name)hsState.compare='';
 history.replaceState(null,'','#player='+encodeURIComponent(name));renderHighscores();
 if(scroll)requestAnimationFrame(()=>$('hsProfile').scrollIntoView({block:'start',behavior:'smooth'}));
}
function hsBarList(items,cls='',cap=8){let max=Math.max(1,...items.map(x=>x[1]));
 return items.slice(0,cap).map(([name,n])=>'<div class="hs-bar-row"><div class="hs-bar-label"><span>'+esc(name)+'</span><b>'+n+'</b></div><div class="hs-bar-track"><i class="'+cls+'" style="width:'+n/max*100+'%"></i></div></div>').join('')}
function hsMetricCell(p,k){let n=p[k];return '<td class="'+(hsState.metric===k?'hs-highlight ':'')+(k==='H'?'hs-heated':'')+'">'+count(n)+'</td>'}
function hsProfileHTML(p,rows){
 const compare=rows.find(x=>x.name===hsState.compare&&x.name!==p.name);
 const types=ORDER.map(k=>[LABEL[k],p[k],k]).filter(x=>x[1]);
 const scopeName=hsState.month?MONTHS[+hsState.month-7]+' 2026':'Jul–Dec 2026';
 const range=p.events.length?prettyDate(p.events[0].date)+' – '+prettyDate(p.events.at(-1).date):'No matching dates';
 const monthMax=Math.max(1,...MONTHS.flatMap((_,i)=>[p.months[String(i+7).padStart(2,'0')]||0,compare?.months[String(i+7).padStart(2,'0')]||0]));
 const months=MONTHS.map((m,i)=>{const k=String(i+7).padStart(2,'0'),v=p.months[k]||0,w=compare?.months[k]||0;return '<div class="hs-month-col"><div class="hs-month-bars"><div class="hs-month-bar-wrap"><span>'+v+'</span><i style="height:'+Math.max(0,v/monthMax*100)+'%"></i></div>'+(compare?'<div class="hs-month-bar-wrap contrast"><span>'+w+'</span><i style="height:'+Math.max(0,w/monthMax*100)+'%"></i></div>':'')+'</div><small>'+m.slice(0,3)+'</small></div>'}).join('');
 const partners=[...p.partners].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,8);
 const keyCats=['windows','H','D','key','messages','days','cases'];let ev=p.events.filter(e=>hsState.profileKind==='all'||e.kind===hsState.profileKind).slice().sort((a,b)=>b.date.localeCompare(a.date)||b.start.localeCompare(a.start)||b.id.localeCompare(a.id));
 const profileRanks=keyCats.map(k=>{let rank=1+rows.filter(x=>x[k]>p[k]).length;return [k,rank]});
 return '<div class="hs-profile-title"><div class="hs-profile-identity">'+hsAvatar(p.name)+'<div><div class="kicker">PLAYER PROFILE · '+esc(scopeName)+'</div><h2 id="hsProfileTitle">'+esc(p.name)+'</h2><p>'+esc(range)+' · rank #'+p.rank+' by '+esc(hsDisplayMetric(hsState.metric))+'</p></div></div><button class="secondary compact" data-hs-profile="'+esc(encodeURIComponent(p.name))+'" data-hs-copy="true">Copy profile link</button></div>'
 +'<div class="hs-profile-metrics">'+profileRanks.map(([k,r])=>'<div class="hs-profile-metric '+(k==='H'?'heat':'')+'"><span>'+esc(HS_METRICS[k].short)+'</span><strong>'+count(p[k])+'</strong><small>Rank #'+r+'</small></div>').join('')+'</div>'
 +'<div class="hs-profile-grid"><article class="panel hs-detail"><div class="hs-card-head"><div><h3>Monthly participation</h3><p>Indexed discussion windows, one appearance per window.</p></div></div><div class="hs-chart">'+months+'</div><div class="hs-chart-legend"><span><i></i> '+esc(p.name)+'</span>'+(compare?'<span class="compare"><i></i> '+esc(compare.name)+'</span>':'')+'</div><label class="hs-field hs-compare"><span>Compare with another player</span><select id="hsCompare"><option value="">No comparison</option>'+rows.filter(x=>x.name!==p.name).slice().sort((a,b)=>a.name.localeCompare(b.name)).map(x=>'<option value="'+esc(x.name)+'" '+(x.name===hsState.compare?'selected':'')+'>'+esc(x.name)+'</option>').join('')+'</select></label>'
 +(compare?'<div class="hs-compare-table"><table><thead><tr><th>Metric</th><th>'+esc(p.name)+'</th><th>'+esc(compare.name)+'</th></tr></thead><tbody>'+keyCats.map(k=>'<tr><td>'+esc(HS_METRICS[k].short)+'</td><td class="'+(p[k]>compare[k]?'hs-win':'')+'">'+p[k]+'</td><td class="'+(compare[k]>p[k]?'hs-win':'')+'">'+compare[k]+'</td></tr>').join('')+'</tbody></table></div>':'')+'</article>'
 +'<article class="panel hs-detail"><div class="hs-card-head"><div><h3>Discussion breakdown</h3><p>'+p.heatedShare+'% of appearances are classified as heated.</p></div></div><div class="hs-composition">'+types.map(([n,v,k])=>'<i class="'+k+'" style="flex:'+v+'" title="'+esc(n)+': '+v+'"></i>').join('')+'</div><div class="hs-category-list">'+ORDER.map(k=>'<div class="'+k+'"><span><i class="dot"></i> '+esc(LABEL[k])+'</span><strong>'+p[k]+'</strong><small>'+Math.round(p[k]/Math.max(1,p.windows)*100)+'%</small></div>').join('')+'</div></article>'
 +'<article class="panel hs-detail"><div class="hs-card-head"><div><h3>Channel breakdown</h3><p>Where their indexed discussions occurred.</p></div></div>'+hsBarList(hsSortedMap(p.channels).map(([n,v])=>['#'+n,v]),'teal')+'</article>'
 +'<article class="panel hs-detail"><div class="hs-card-head"><div><h3>Most frequent co-participants</h3><p>Shared indexed windows, not evidence of a rivalry.</p></div></div><div class="hs-partner-list">'+(partners.length?partners.map(([n,v])=>'<button class="hs-partner" data-hs-profile="'+esc(encodeURIComponent(n))+'">'+hsAvatar(n)+'<span>'+esc(n)+'</span><b>'+v+'</b><small>↗</small></button>').join(''):'<p class="hs-empty">No matching co-participants.</p>')+'</div></article>'
 +'<article class="panel hs-detail"><div class="hs-card-head"><div><h3>Storylines</h3><p>Number of appearances by storyline.</p></div></div>'+hsBarList(hsSortedMap(p.arcs),'violet',10)+'</article>'
 +'<article class="panel hs-detail"><div class="hs-card-head"><div><h3>Linked case files</h3><p>Source narratives containing at least one appearance.</p></div></div><div class="hs-case-links">'+(p.caseIds.size?[...p.caseIds].map(id=>{const c=meta.cases.find(x=>x.id===id);return c?'<button class="secondary" data-case="'+esc(id)+'">'+esc(c.name)+' ↗</button>':''}).join(''):'<p class="hs-empty">No linked case files in this scope.</p>')+'</div></article></div>'
 +'<section class="panel hs-history"><div class="panel-heading"><div><h3>Incident history</h3><p>'+ev.length+' matching windows · newest first · select any card for the original chat.</p></div><select id="hsProfileKind" aria-label="Filter player history"><option value="all">All matching categories</option>'+ORDER.map(k=>'<option value="'+k+'" '+(hsState.profileKind===k?'selected':'')+'>'+esc(LABEL[k])+' ('+p[k]+')</option>').join('')+'</select></div><div class="hs-history-grid">'+(ev.length?ev.slice(0,hsState.profileLimit).map(e=>card(e)).join(''):'<div class="empty-state">No matching windows in this category.</div>')+'</div><div class="hs-history-footer">'+(ev.length>hsState.profileLimit?'<button class="secondary" id="hsMore">Show '+Math.min(12,ev.length-hsState.profileLimit)+' more ('+(ev.length-hsState.profileLimit)+' remaining)</button>':'<span>All '+ev.length+' matching windows displayed.</span>')+'</div></section>';
}
function renderHighscores(){
 const scoped=hsFiltered(dataset,hsState),base=hsCalculate(scoped),ranked=hsRank(base,hsState.metric);hsCurrent=ranked;
 const query=hsState.search.trim().toLocaleLowerCase('en-GB'), visible=ranked.filter(p=>!query||p.name.toLocaleLowerCase('en-GB').includes(query));
 const allUnique=new Set(scoped.flatMap(e=>e.sequence.map(m=>m[2]))).size,heated=scoped.filter(e=>e.kind==='H').length;
 $('hsScope').textContent=count(scoped.length)+' windows · '+ranked.length+' display aliases';
 $('hsOverview').innerHTML=[['Player aliases',ranked.length,'At least one source message'],['Discussion windows',scoped.length,'Current filters'],['Heated windows',heated,'Across all matching aliases'],['Unique source messages',allUnique,'Deduplicated by message ID']].map(([name,v,desc],i)=>'<div class="hs-overview-stat '+(i===2?'heat':'')+'"><span>'+esc(name)+'</span><strong>'+count(v)+'</strong><small>'+esc(desc)+'</small></div>').join('');
 $('hsMetric').value=hsState.metric;$('hsMonth').value=hsState.month;$('hsChannel').value=hsState.channel;$('hsType').value=hsState.type;$('hsSearch').value=hsState.search;
 $('hsResults').textContent=visible.length+' / '+ranked.length+' players · '+scoped.length+' windows';
 // Leaders in the selected scope: one compact card per key metric.
 $('hsPodium').innerHTML=[['windows','Most incident appearances','gold'],['H','Most heated appearances','red'],['D','Most debate appearances','gold'],['messages','Most source messages','teal']].map(([k,label,c])=>{
   const leaders=hsRank(base,k);const p=leaders[0],tie=p?leaders.filter(x=>x[k]===p[k]).length:0;
   return '<div class="hs-spotlight '+c+'"><div class="hs-spotlight-label">'+esc(label)+'</div>'+(p&&p[k]>0?'<button class="hs-spotlight-player" data-hs-profile="'+esc(encodeURIComponent(p.name))+'">'+hsAvatar(p.name)+'<span>'+esc(p.name)+'</span></button><strong>'+count(p[k])+'</strong><small>'+(tie>1?'Tied with '+(tie-1)+' other '+(tie===2?'alias':'aliases'):'Rank #1 in scope')+'</small>':'<strong>—</strong><small>No matching activity</small>')+'</div>'
 }).join('');
 const cols=['windows','H','D','G','E','B',...(hsState.type==='all'||hsState.type==='U'?['U']:[]),'key','messages','days','cases'];
 $('hsTableTitle').textContent='Player highscores · '+hsDisplayMetric(hsState.metric);
 $('hsTableHead').innerHTML='<tr><th class="hs-rank-col" scope="col">Rank</th><th class="hs-name-col" scope="col">Player</th>'+cols.map(k=>'<th scope="col" aria-sort="'+(hsState.metric===k?'descending':'none')+'" class="'+(hsState.metric===k?'hs-highlight':'')+'"><button data-hs-metric="'+k+'" title="'+esc(HS_METRICS[k].description)+'">'+esc(HS_METRICS[k].short)+(hsState.metric===k?' ↓':'')+'</button></th>').join('')+'<th scope="col">Heated %</th></tr>';
 if(!hsState.player||!ranked.some(p=>p.name===hsState.player)){if(location.hash.startsWith('#player='))history.replaceState(null,'','#highscores');hsState.player=ranked[0]?.name||null;hsState.profileLimit=12;hsState.profileKind='all';hsState.compare='';}
 if(!ranked.some(p=>p.name===hsState.compare))hsState.compare='';
 $('hsTableBody').innerHTML=visible.length?visible.map(p=>'<tr class="'+(p.name===hsState.player?'hs-selected':'')+'"><td class="hs-rank-col">'+hsRankBadge(p.rank)+'</td><td class="hs-name-col"><button class="hs-name-button" data-hs-profile="'+esc(encodeURIComponent(p.name))+'">'+hsAvatar(p.name)+'<span>'+esc(p.name)+'</span></button></td>'+cols.map(k=>hsMetricCell(p,k)).join('')+'<td><span class="hs-percent">'+p.heatedShare+'%</span></td></tr>').join(''):'<tr><td colspan="'+(cols.length+3)+'" class="hs-empty">No matching players. Change filters or search.</td></tr>';
 $('hsTableFooter').textContent='Ranked by '+hsDisplayMetric(hsState.metric)+' · '+visible.length+' of '+ranked.length+' aliases · ties share rank · click an alias to inspect its profile';
 const p=ranked.find(x=>x.name===hsState.player);
 $('hsProfile').innerHTML=p?hsProfileHTML(p,ranked):'<div class="panel empty-state">No profile available for the current filters.</div>';
 if(p){
  $('hsCompare').onchange=ev=>{hsState.compare=ev.target.value;renderHighscores()};
  $('hsProfileKind').onchange=ev=>{hsState.profileKind=ev.target.value;hsState.profileLimit=12;renderHighscores()};
  if($('hsMore'))$('hsMore').onclick=()=>{hsState.profileLimit+=12;renderHighscores()};
 }
}
function hsExport(){
 const safe=v=>{let s=String(v??'');if(/^[=+\-@]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'};
 const q=hsState.search.trim().toLowerCase(),rows=[['rank','display alias','incident appearances','heated','debates','complaints','external','banter','unreviewed','key source appearances','unique messages','active days','case files','heated share %','ranking metric','month','channel','discussion type'],...hsCurrent.filter(p=>!q||p.name.toLowerCase().includes(q)).map(p=>[p.rank,p.name,p.windows,p.H,p.D,p.G,p.E,p.B,p.U,p.key,p.messages,p.days,p.cases,p.heatedShare,HS_METRICS[hsState.metric].label,hsState.month||'all',hsState.channel||'all',hsState.type])];
 const url=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(safe).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='rs2b2t-highscores.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function setupHighscores(){
 $('hsMetric').innerHTML=Object.entries(HS_METRICS).map(([k,v])=>'<option value="'+k+'">'+esc(v.label)+'</option>').join('');
 $('hsMonth').innerHTML='<option value="">All months</option>'+MONTHS.map((m,i)=>'<option value="'+String(i+7).padStart(2,'0')+'">'+esc(m)+'</option>').join('');
 $('hsChannel').innerHTML='<option value="">All channels</option>'+Object.keys(meta.channels).map(ch=>'<option value="'+esc(ch)+'">#'+esc(ch)+'</option>').join('');
 const controls={hsMetric:'metric',hsMonth:'month',hsChannel:'channel',hsType:'type'};
 for(const [id,k] of Object.entries(controls))$(id).onchange=ev=>{hsState[k]=ev.target.value;hsState.profileLimit=12;hsState.profileKind='all';if(k==='metric'){if(hsState.metric==='U'&&!['all','U'].includes(hsState.type))hsState.type='all';hsState.player=null}renderHighscores()};
 $('hsSearch').oninput=ev=>{hsState.search=ev.target.value;renderHighscores()};
 $('hsReset').onclick=()=>{Object.assign(hsState,{metric:'windows',month:'',channel:'',type:'reviewed',search:'',player:null,compare:'',profileLimit:12,profileKind:'all'});history.replaceState(null,'','#highscores');renderHighscores()};
 $('hsExport').onclick=hsExport;
 document.addEventListener('click',ev=>{
  const b=ev.target.closest('button');if(!b||b.disabled)return;
  if(b.dataset.hsMetric&&HS_METRICS[b.dataset.hsMetric]){hsState.metric=b.dataset.hsMetric;hsState.player=null;renderHighscores()}
  if(b.dataset.hsProfile){
   let n=decodeURIComponent(b.dataset.hsProfile);
   if(b.dataset.hsCopy){const url=location.href.split('#')[0]+'#player='+encodeURIComponent(n);if(navigator.clipboard?.writeText)navigator.clipboard.writeText(url).then(()=>showToast('Player link copied.')).catch(()=>showToast('Use the address bar to copy the profile link.'));else showToast('Use the address bar to copy the profile link.');return}
   hsProfilePlayer(n,true);
  }
 });
}
