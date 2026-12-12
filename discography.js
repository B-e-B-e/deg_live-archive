// Release statistics always use exact recording identity, independent of global version mode.
let disco=null, discoError=false, releaseId=null, releaseType='Album', releaseQuery='', releaseFold=true, releaseAscending=true, myReleaseType='Album', myReleaseAscending=true;
const normDisco=s=>String(s??'').trim().toLowerCase();
const recordingKey=(a,s,v)=>JSON.stringify([normDisco(a),normDisco(s),normDisco(v)]);
function recordingCounts(){const all=new Map(),mine=new Map();for(const e of events.filter(e=>!e.excluded))for(const p of e.performances)for(const l of p.lines.flatMap(l=>l.members||[l])){if(!l.song)continue;const k=recordingKey(p.group,l.song,l.version);all.set(k,(all.get(k)||0)+1);if(saved.has(e.id))mine.set(k,(mine.get(k)||0)+1);}return {all,mine};}
function releaseScope(){return (disco?.releases||[]).filter(r=>artist==='全アーティスト'||normDisco(r.Artist)===normDisco(artist));}
const releaseCategories=['','Album','Mini Album','Single','Others'];
function releaseCategory(r){return releaseCategories.slice(1,4).find(t=>normDisco(t)===normDisco(r.Type))||'Others';}
// Exact recording identity; one preferred release per recording.
let preferredReleaseSource=null, preferredReleaseIndex=new Map();
function preferredRelease(group,l){
 if(!disco||!l.song)return null;
 if(preferredReleaseSource!==disco){
  preferredReleaseIndex=new Map();preferredReleaseSource=disco;
  const priority=r=>({Album:0,'Mini Album':0,Single:1,Others:2})[releaseCategory(r)];
  const releases=new Map(disco.releases.map(r=>[r.ID,r]));
  for(const t of disco.tracks){const r=releases.get(t.ReleaseID);if(!r||!t.link)continue;const k=trackKey(r,t),old=preferredReleaseIndex.get(k);if(!old||priority(r)<priority(old)||(priority(r)===priority(old)&&dateKey(r)<dateKey(old)))preferredReleaseIndex.set(k,r);}
 }
 return preferredReleaseIndex.get(recordingKey(group,l.song,l.version))||null;
}
function setReleaseLinks(group,l){const rs=new Map();for(const m of l.members||[l]){const r=preferredRelease(group,m);if(r)rs.set(r.ID,r);}return [...rs.values()].map(r=>`<button class="textlink set-release-link" data-release="${esc(r.ID)}">${esc(r.Title)}</button>`).join('');}
function tourReleaseCounts(list){const counts=new Map();let total=0;for(const {e,p} of list){if(e.excluded)continue;for(const l of p.lines){const seen=new Set();for(const m of l.members||[l]){if(!m.song)continue;const k=recordingKey(p.group,m.song,m.version);if(seen.has(k))continue;seen.add(k);const r=preferredRelease(p.group,m),id=r?.ID??null;const row=counts.get(id)||{r,n:0};row.n++;counts.set(id,row);total++;}}}return {total,rows:[...counts.values()].sort((a,b)=>b.n-a.n||String(a.r?.Title||'').localeCompare(String(b.r?.Title||'')))};}
function tourReleaseStats(list){if(!disco)return '<h3>収録作品別披露割合</h3><p class="muted">収録作品データ未読込</p>';const {total,rows}=tourReleaseCounts(list);const colors=['#a06b62','#788ca8','#81977b','#b3a078','#8e7d9e','#709a9a','#ad819b','#8790ad'];const color=(r,i)=>r?colors[i%colors.length]:'#666666';return `<h3>収録作品別披露割合</h3>${total?`<div class="tour-release-stack">${rows.map(({r,n},i)=>`<span style="width:${100*n/total}%;background:${color(r,i)}" title="${esc(r?.Title||'収録作品不明')}：${n}回"></span>`).join('')}</div>${rows.map(({r,n},i)=>`<div class="rank"><span class="release-swatch" style="background:${color(r,i)}"></span><div>${r?`<button class="textlink" data-release="${esc(r.ID)}">${esc(r.Title)}</button>`:'収録作品不明'}<div class="bar" style="width:${100*n/total}%;background:${color(r,i)}"></div></div><strong>${n} 回（${(100*n/total).toFixed(1)}%）</strong></div>`).join('')}`:'<p>データなし</p>'}`;}
function releaseTracks(r){return disco.tracks.filter(t=>t.ReleaseID===r.ID).sort((a,b)=>Number(a.Disc)-Number(b.Disc)||Number(a.Track)-Number(b.Track));}
function trackKey(r,t){return t.link?recordingKey(r.Artist,t.link.song,t.link.version):null;}
function completion(r,c){const ts=releaseTracks(r).filter(t=>!t.excluded);return {total:ts.length,heard:ts.filter(t=>c.mine.has(trackKey(r,t))).length};}
function progress(r,c){const {total,heard}=completion(r,c),pct=total?100*heard/total:0;if(!total)return '';return `<div class="release-progress"><strong>${total?Math.floor(pct)+'%':'—'}</strong><span>${heard} / ${total} 曲</span></div><div class="release-meter"><div style="width:${pct}%"></div></div>`;}
function dateKey(r){return String(r.Date).trim().split('/').map((s,i)=>s.padStart(i?2:4,'0')).join('-');}
function releaseSort(a,b,asc){return (asc?1:-1)*dateKey(a).localeCompare(dateKey(b));}
function releaseFilters(type,asc,prefix){return `<div class="release-categories">${releaseCategories.map(t=>`<button type="button" data-${prefix}-category="${esc(t)}" aria-pressed="${t===type}" class="${t===type?'active':''}">${esc(t||'全種')}</button>`).join('')}</div><button type="button" data-${prefix}-sort>発売日：${asc?'古い順 ↑':'新しい順 ↓'}</button>`;}
function releaseCard(r,c){return `<article class="event release-card"><small>${esc(r.Date)} · ${esc(r.Type)} · ${esc(r.Artist)}</small><button class="textlink release-title" data-release="${esc(r.ID)}">${esc(r.Title)}</button>${progress(r,c)}</article>`;}
function releaseDetail(r,c){let disc=null;return `<button class="fixed-back" data-release-back>← 作品一覧</button><h2>${esc(r.Title)}</h2><p>${esc(r.Artist)} · ${esc(r.Date)} · ${esc(r.Type)}</p>${progress(r,c)}<p class="notice">再録・バージョン違いは個別集計。集計対象外の曲はコンプリート率に含みません。</p>${releaseTracks(r).map(t=>{const k=trackKey(r,t),n=c.all.get(k)||0,m=c.mine.get(k)||0,head=disc!==t.Disc?`<h3>DISC ${esc(t.Disc)}</h3><div class="release-track release-track-head"><span>#</span><span>Title</span><span>披露回数</span><span>聞いた回数</span></div>`:'';disc=t.Disc;return head+`<div class="release-track"><small>${esc(t.Track)}</small><div>${songMarkup(t.Song)}${t.excluded&&!t.link?'<small class="muted">ライブ未披露</small>':''}</div><div class="release-track-count">${t.link?n+' 回':'—'}</div><div class="release-track-count">${t.link?m+' 回':'—'}</div></div>`}).join('')||'<p>収録曲未登録</p>'}`;}

function renderDisco(keep){
 $('heading').textContent='DISCOGRAPHY';$('historySort').hidden=true;
 const rs=releaseScope(),c=recordingCounts(),r=rs.find(r=>r.ID===releaseId);
 $('summary').innerHTML='';
 if(!disco){$('controls').innerHTML='';$('content').textContent=discoError?'ディスコグラフィを読み込めません。':'読み込み中…';return;}
 if(r){$('controls').innerHTML='';$('content').innerHTML=releaseDetail(r,c);return;}
 if(!keep||!$('releaseSearch')){
  $('controls').innerHTML=`<input id="releaseSearch" placeholder="作品名・収録曲名検索" value="${esc(releaseQuery)}">${releaseFilters(releaseType,releaseAscending,'release')}`;
  const input=$('releaseSearch');let composing=false;
  const update=()=>{releaseQuery=input.value;render(true)};
  input.oncompositionstart=()=>{composing=true};input.oncompositionend=()=>{composing=false;update()};input.oninput=e=>{if(!composing&&!e.isComposing)update()};
  $('controls').querySelectorAll('[data-release-category]').forEach(b=>b.onclick=()=>{releaseType=b.dataset.releaseCategory;render(true)});
 }
 $('controls').querySelectorAll('[data-release-category]').forEach(b=>{const active=b.dataset.releaseCategory===releaseType;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active))});
 const sort=$('controls').querySelector('[data-release-sort]');sort.textContent='発売日：'+(releaseAscending?'古い順 ↑':'新しい順 ↓');sort.onclick=()=>{releaseAscending=!releaseAscending;render(true)};
 const q=normDisco(releaseQuery);
 $('content').innerHTML=rs.filter(r=>(!releaseType||releaseCategory(r)===releaseType)&&(!q||normDisco(r.Title).includes(q)||releaseTracks(r).some(t=>normDisco(t.Song).includes(q)))).sort((a,b)=>releaseSort(a,b,releaseAscending)).map(r=>releaseCard(r,c)).join('')||'<p>作品なし</p>';
}
const renderBeforeDisco=render;render=function(keep=false){renderBeforeDisco(keep);if(page==='disco'){renderDisco(keep);return;}if(page==='my'&&!detail){const mine=scope().filter(e=>saved.has(e.id)),rs=releaseScope(),c=recordingCounts();const completed=disco?rs.filter(r=>{const {total,heard}=completion(r,c);return total>0&&heard===total;}).length:'—';$('summary').innerHTML=`<div class="metrics">${metric(mine.length,'参加公演数')}${metric(counts(mine).length,'聞いた楽曲数<span class="metric-note">(バージョン違い'+(version?'個別':'合算')+')</span>')}${metric(completed,'コンプリート作品数')}</div>`;if(!disco)return;if(rs.length){const d=document.createElement('details');d.className='detail-fold';d.open=releaseFold;d.innerHTML=`<summary>作品別コンプリート率</summary>${releaseFilters(myReleaseType,myReleaseAscending,'my-release')}${rs.filter(r=>(!myReleaseType||releaseCategory(r)===myReleaseType)&&completion(r,c).heard>0).sort((a,b)=>releaseSort(a,b,myReleaseAscending)).map(r=>releaseCard(r,c)).join('')||'<p>該当作品なし</p>'}`;d.ontoggle=()=>{if(d.isConnected)releaseFold=d.open};$('content').prepend(d);d.querySelectorAll('[data-my-release-category]').forEach(b=>b.onclick=()=>{myReleaseType=b.dataset.myReleaseCategory;releaseFold=d.open;render(true)});d.querySelector('[data-my-release-sort]').onclick=()=>{myReleaseAscending=!myReleaseAscending;releaseFold=d.open;render(true)};}}if(detail?.type==='song'){const group=artist==='全アーティスト'?detail.key.split(' / ')[0]:artist;const rs=releaseScope().filter(r=>normDisco(r.Artist)===normDisco(group)&&releaseTracks(r).some(t=>t.link&&normDisco((artist==='全アーティスト'?group+' / ':'')+songName(t.link))===normDisco(detail.key)));if(rs.length){const d=document.createElement('details');d.className='detail-fold';d.open=true;d.innerHTML='<summary>収録作品</summary>'+rs.map(r=>`<div class="event"><button class="textlink" data-release="${esc(r.ID)}">${esc(r.Title)}</button> · ${esc(r.Date)}</div>`).join('');$('content').append(d);}}};
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.page){releaseId=null;releaseQuery='';releaseType='Album';myReleaseType='Album';}if(b.dataset.release){detail=null;releaseId=b.dataset.release;page='disco';render();window.scrollTo(0,0);}if(b.hasAttribute('data-release-back')){releaseId=null;render();window.scrollTo(0,0);}},true);
$('artist').addEventListener('change',()=>{releaseId=null;releaseType='Album';myReleaseType='Album';releaseQuery='';},true);
fetch('discography.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>{disco=d;render()}).catch(()=>{discoError=true;if(page==='disco'||page==='my')render()});
