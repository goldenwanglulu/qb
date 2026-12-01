import {questions, dimensions, scale, familyOptions, optional, VERSION, cultureQuestions, isAnswered, score, reportData, compareRecords, createId, validRecord} from './model.js';
import {englishQuestions,englishScale,englishChoice} from './translations.js';
import * as cloud from './cloud.js';
import {loadState, saveState, legacyRecord, complete, download} from './storage.js';

const main=document.querySelector('#main');
const notice=document.querySelector('#notice');
let state=loadState(), page=0, selectedId=null, toastTimer;
let locale=state.locale;
const t=(zh,en)=>locale==='en'?en:zh;
const questionText=q=>t(q.text,englishQuestions[q.number-1]);
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=value=>value===null?'—':Number(value).toFixed(2);
const date=value=>value?new Date(value).toLocaleDateString(locale==='en'?'en-US':'zh-TW'):'—';
const values=value=>Array.isArray(value)?value.join('、'):String(value??'未答');
const routes=new Set(['home','assessment','workspace','services','privacy','result','compare','culture','research','cloud']);
function notify(message){notice.textContent=message;notice.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>notice.classList.remove('visible'),3500);}
function persist(next){try{saveState(next);state=next;return true;}catch{notify('無法儲存，請保留此頁並確認瀏覽器儲存空間。');return false;}}
function go(route){location.hash=route;if(location.hash==='#'+route)render();}
function title(kicker,heading,copy){return '<div class="section-title"><p class="eyebrow">'+esc(kicker)+'</p><h1>'+esc(heading)+'</h1><p>'+esc(copy)+'</p></div>';}
function button(text,action,secondary=false){return '<button type="button" class="btn '+(secondary?'secondary':'')+'" data-action="'+esc(action)+'">'+esc(text)+'</button>';}
function link(text,route,secondary=false){return '<a class="btn '+(secondary?'secondary':'')+'" href="#'+route+'">'+esc(text)+'</a>';}
function card(title,copy,route){return '<article class="card"><h3>'+esc(title)+'</h3><p>'+esc(copy)+'</p>'+link('開啟',route,true)+'</article>';}
function colors(){return '<div class="spectrum">'+dimensions.map(d=>'<span style="--color:'+d.color+'"></span>').join('')+'</div>';}
function home(){
  main.innerHTML='<section class="hero"><div>'+title('QB DECISION SPECTRUM','看見你的決策光譜','從 56 道問題探索個人決策偏好、關係與家庭情境，讓每一次對話更有方向。')+
    '<div class="actions">'+link(state.draft?'繼續作答':'開始個人評估','assessment')+link('了解服務','services',true)+'<a class="btn secondary" href="legacy.html">原版正式收件問卷</a></div><p class="muted">48 道核心題 · 5 道關係題 · 3 道家庭題</p></div><div class="hero-art"><div class="orbit">'+dimensions.map((d,i)=>'<span style="--angle:'+i*60+'deg;--color:'+d.color+'"><i></i></span>').join('')+'<strong>QB<small>六向度</small></strong></div>'+colors()+'<p>每個向度各自呈現，探索情境而非單一分類。</p></div></section>'+
    '<section class="section"><div class="section-head"><h2>探索與應用</h2><p>從個人理解延伸至關係與協作。</p></div><div class="grid">'+card('01 個人光譜','完成評估，查看研究版六向度及提問式行動建議。','assessment')+card('02 關係與團隊','經參與者同意後，對照各自的光譜與合作情境。','compare')+card('03 組織文化','記錄現況與理想文化，建立下一步討論。','culture')+'</div></section><p class="callout">研究試行版｜目前資料僅由此瀏覽器保存；請勿在共用裝置輸入真實個案資料。</p>';
}
function assessment(){
  if(!state.draft){
    main.innerHTML=title('01 / PERSONAL',t('個人決策光譜','Personal Decision Spectrum'),t('請以平時的感受作答。六向度為待確認的研究版計分，供自我反思及顧問討論。','Answer based on your usual feelings. The six-dimensional research scoring is provisional and intended for reflection.'))+
      '<div class="actions"><button data-action="switch-lang" class="btn secondary">'+t('English questionnaire','繁體中文問卷')+'</button></div><form id="start" class="panel narrow"><label>暱稱（選填）<input name="name" maxlength="40" placeholder="例如：匿名個人"></label><div class="callout">作答與報告僅保存於目前瀏覽器。您可以清除草稿或紀錄。請使用暱稱，避免輸入敏感個資。</div><label class="check"><input type="checkbox" name="consent" required> 我已閱讀資料用途與研究版說明，同意在此瀏覽器保存作答。</label><p><a href="#privacy">資料與隱私</a></p><button class="btn">開始 56 題評估</button></form>';
    return;
  }
  const draft=state.draft;
  const answered=questions.filter(q=>isAnswered(q,draft.answers[q.id])).length;
  const chunks=[questions.slice(0,8),questions.slice(8,16),questions.slice(16,24),questions.slice(24,32),questions.slice(32,40),questions.slice(40,48),questions.slice(48,53),questions.slice(53)];
  page=Math.min(Math.max(page,0),chunks.length-1);
  const section=chunks[page];
  const renderQuestion=q=>{
    const value=draft.answers[q.id], qname=esc(q.id);
    let options;
    if(q.type==='scale')options=scale.map((s,i)=>'<label class="score-option"><input type="radio" name="'+qname+'" value="'+(i+1)+'" '+(String(value)===String(i+1)?'checked':'')+'><span><b>'+(i+1)+'</b>'+esc(t(s,englishScale[i]))+'</span></label>').join('');
    else options=[...familyOptions[q.number],...optional].map(s=>'<label class="choice"><input type="'+(q.type==='multi'?'checkbox':'radio')+'" name="'+qname+'" value="'+esc(s)+'" '+((q.type==='multi'?Array.isArray(value)&&value.includes(s):value===s)?'checked':'')+'> '+esc(t(s,englishChoice(s)))+'</label>').join('');
    return '<fieldset class="question"><legend><small>Q'+String(q.number).padStart(2,'0')+'</small> '+esc(questionText(q))+'</legend><div class="'+(q.type==='scale'?'score-options':'choices')+'">'+options+'</div></fieldset>';
  };
  main.innerHTML=title('01 / PERSONAL',t('決策光譜評估','Decision Spectrum Assessment'),t('第 '+(page+1)+'／8 段 · 請依自己的感受作答。','Section '+(page+1)+' of 8. Answer according to your own feelings.'))+
    '<div class="progress"><div><span>完成 '+answered+' / 56 題</span><span>草稿自動儲存</span></div><progress max="56" value="'+answered+'"></progress></div>'+
    '<div class="steps">'+chunks.map((s,i)=>'<button type="button" data-page="'+i+'" class="'+(page===i?'active':'')+'" aria-current="'+(i===page?'step':'false')+'">'+(i+1)+'</button>').join('')+'</div>'+
    '<form id="survey" class="panel">'+section.map(renderQuestion).join('')+'<div class="actions spread">'+button(t('上一段','Previous section'),'prev',true)+(page<7?button(t('下一段','Next section'),'next'):button(t('確認完成並儲存','Finish and save'),'finish'))+'</div><div class="actions">'+button('暫停，返回首頁','pause',true)+button('清除草稿','clear-draft',true)+'</div></form>';
}
function radar(scores){
  const cx=170,cy=157,r=108;
  const xy=(i,v)=>[cx+Math.sin(i*Math.PI/3)*r*v/6,cy-Math.cos(i*Math.PI/3)*r*v/6];
  const poly=v=>scores.map((_,i)=>xy(i,v).map(n=>n.toFixed(1)).join(',')).join(' ');
  const axes=scores.map((d,i)=>{const [x,y]=xy(i,6);const [lx,ly]=xy(i,7.1);return '<line x1="'+cx+'" y1="'+cy+'" x2="'+x+'" y2="'+y+'"/><text x="'+lx+'" y="'+ly+'" fill="'+d.color+'" text-anchor="middle" dominant-baseline="middle">'+d.id+'</text>';}).join('');
  const shape=scores.every(d=>d.value!==null)?'<polygon points="'+scores.map((d,i)=>xy(i,d.value).join(',')).join(' ')+'" fill="#4569a52b" stroke="#4569a5" stroke-width="2"/>':'';
  const dots=scores.filter(d=>d.value!==null).map(d=>{const [x,y]=xy(scores.indexOf(d),d.value);return '<circle cx="'+x+'" cy="'+y+'" r="5" fill="'+d.color+'"/>';}).join('');
  return '<svg class="radar" viewBox="0 0 340 314" role="img" aria-label="六向度雷達圖，分數 1 至 6"><g stroke="#d8dce4" stroke-width="1" fill="none">'+[1,2,3,4,5,6].map(v=>'<polygon points="'+poly(v)+'"/>').join('')+axes+'</g>'+shape+dots+'</svg>';
}
function bars(scores){return '<div class="bars">'+scores.map(d=>'<div><span>'+esc(d.name)+'</span><strong>'+fmt(d.value)+'</strong><div class="bar"><i style="--color:'+d.color+';width:'+(d.value===null?0:d.value/6*100)+'%"></i></div></div>').join('')+'</div>';}
function currentRecord(){return selectedId===null?state.records[0]:state.records.find(r=>r.id===selectedId);}
function result(){
  const record=currentRecord();if(!record){main.innerHTML=title('RESULT','個人報告','目前沒有完成的紀錄。')+link('開始評估','assessment');return;}
  const data=reportData(record),draftText=record.interpretation??'';
  const baseline=state.records.find(r=>r.id===record.baselineId&&r.version===record.version);
  main.innerHTML=title('PERSONAL REPORT',record.name+' · 決策光譜','研究版｜'+esc(record.version)+' · '+date(record.createdAt))+
    '<div class="actions no-print">'+button('列印／儲存 PDF','print')+button('匯出此筆研究資料','export-record',true)+button('開始同一個案再測','retest',true)+link('返回工作台','workspace',true)+'</div>'+
    '<div class="panel report"><div class="callout">六個向度以各 8 題平均值計算（1–6 分），屬待核定研究規則。分數代表題目同意程度，供反思與討論。</div><div class="report-grid">'+radar(data.scores)+bars(data.scores)+'</div>'+
    (baseline?'<h2>再測與基線差距</h2><p>基線日期 '+date(baseline.createdAt)+' · 同版本比較</p><div class="scroll"><table><thead><tr><th>向度</th><th>基線</th><th>本次</th><th>差值</th></tr></thead><tbody>'+score(baseline.answers).map((d,i)=>'<tr><th>'+esc(d.name)+'</th><td>'+fmt(d.value)+'</td><td>'+fmt(data.scores[i].value)+'</td><td>'+fmt(data.scores[i].value-d.value)+'</td></tr>').join('')+'</tbody></table></div>':'')+
    '<h2>情境與反思</h2>'+data.scores.map(d=>'<p><strong style="color:'+d.color+'">'+esc(d.name)+' · '+fmt(d.value)+'</strong>　'+esc(d.prompt)+'</p>').join('')+
    '<h2>關係題 Q49–Q53</h2>'+data.relationship.map(d=>'<p>'+esc(d.text)+' <strong>'+esc(values(d.value))+'</strong></p>').join('')+'<h2>家庭情境</h2>'+data.family.map(d=>'<p>'+esc(d.text)+' <strong>'+esc(values(d.value))+'</strong></p>').join('')+
    '<h2>顧問審閱與解讀草稿</h2><p>狀態：'+(record.review==='reviewed'?'已標記審閱':'待審閱')+'</p><p class="print-only">'+esc(draftText)+'</p><form id="review" class="no-print"><label>顧問備註<textarea name="interpretation" rows="5" placeholder="在知情同意的前提下記錄討論">'+esc(draftText)+'</textarea></label><div class="actions"><button class="btn" name="review" value="draft">保存草稿</button><button class="btn secondary" name="review" value="reviewed">標記已審閱</button>'+button('產生解讀提示詞','prompt',true)+button('AI 產生草稿','ai',true)+'</div></form></div>';
}
function workspace(){
  const legacy=legacyRecord();
  main.innerHTML=title('WORKSPACE','本機顧問工作台','在此裝置管理試行評估、報告審閱及追蹤。選用雲端同步時請由帳號本人登入；本機工作台只適用於此裝置。')+
    '<div class="actions">'+link('新增評估','assessment')+link('雙人／家庭／團隊','compare',true)+link('組織文化','culture',true)+link('研究資料','research',true)+link('雲端同步','cloud',true)+'</div>'+
    (legacy&&!state.records.some(r=>r.id===legacy.id)?'<div class="callout">偵測到舊版作答。您可自行選擇是否在本機匯入。 '+button('匯入舊版','import-legacy',true)+'</div>':'')+
    '<div class="panel"><h2>評估紀錄 <span class="badge">'+state.records.length+'</span></h2>'+(!state.records.length?'<p class="muted">完成個人評估後，紀錄會顯示於此。</p>':state.records.map(r=>'<div class="record"><div><strong>'+esc(r.name)+'</strong><p>'+date(r.createdAt)+' · '+esc(r.version)+' · '+(r.review==='reviewed'?'已審閱':'待審閱')+'</p></div><div class="actions"><button class="btn secondary" data-record="'+esc(r.id)+'">查看報告</button><label class="check"><input type="checkbox" data-share="'+esc(r.id)+'" '+(r.share?'checked':'')+'> 同意納入本機比較</label><button class="text-button" data-delete="'+esc(r.id)+'">刪除</button></div></div>').join(''))+'</div>'+
    '<section class="panel"><h2>30／60／90 天行動追蹤</h2><form id="plan"><label>選擇紀錄<select name="record" required>'+state.records.map(r=>'<option value="'+esc(r.id)+'">'+esc(r.name)+'</option>').join('')+'</select></label><label>追蹤期限<select name="days"><option>30</option><option>60</option><option>90</option></select></label><label>行動與可觀察的成果<textarea name="goal" required maxlength="500" rows="3"></textarea></label><button class="btn" '+(!state.records.length?'disabled':'')+'>新增追蹤</button></form>'+state.plans.map(p=>'<div class="record"><span>'+esc(state.records.find(r=>r.id===p.record)?.name||'已移除紀錄')+' · '+p.days+' 天 · '+esc(p.goal)+'<small> 到期 '+date(p.due)+'</small></span><button class="btn secondary" data-plan="'+esc(p.id)+'">'+(p.done?'已完成／重開':'標記完成')+'</button></div>').join('')+'</section>';
}
function compare(){
  const eligible=state.records.filter(r=>r.share);
  main.innerHTML=title('RELATIONSHIPS & TEAMS','關係、家庭與團隊光譜','僅納入在工作台明確同意比較的紀錄；呈現各向度差異與共同討論題。')+
    '<form class="panel" id="compare"><label>比較情境<select name="context"><option>雙人關係</option><option>家庭成員</option><option>團隊協作</option></select></label><p>選擇至少兩份已同意的評估</p>'+eligible.map(r=>'<label class="check"><input type="checkbox" name="members" value="'+esc(r.id)+'">'+esc(r.name)+' · '+date(r.createdAt)+'</label>').join('')+
    (eligible.length<2?'<p class="muted">需要至少兩筆已啟用分享的紀錄。</p>'+link('前往工作台','workspace',true):'')+'<button class="btn" '+(eligible.length<2?'disabled':'')+'>比較光譜</button></form><div id="comparisons"></div>';
}
function drawComparison(ids,context){
  const records=state.records.filter(r=>r.share&&ids.includes(r.id));
  if(records.length<2||context==='雙人關係'&&records.length!==2){notify(context==='雙人關係'?'雙人比較須選擇兩筆紀錄。':'請至少選擇兩筆紀錄。');return;}
  if(new Set(records.map(r=>r.version)).size!==1){notify('請選擇相同量表版本的紀錄。');return;}
  if(context==='團隊協作'&&records.length<3){notify('團隊聚合至少需要三位同意的參與者。');return;}
  const average=compareRecords(records), rows=records.map(r=>({name:r.name,scores:score(r.answers)}));
  document.querySelector('#comparisons').innerHTML='<div class="panel"><h2>'+esc(context)+' · '+records.length+' 位參與者</h2><div class="scroll"><table><thead><tr><th>參與者</th>'+dimensions.map(d=>'<th style="color:'+d.color+'">'+d.id+'</th>').join('')+'</tr></thead><tbody>'+(context==='團隊協作'?'<tr><th>群體平均</th>'+average.map(d=>'<td>'+fmt(d.value)+'</td>').join('')+'</tr>':rows.map(r=>'<tr><th>'+esc(r.name)+'</th>'+r.scores.map(d=>'<td style="background:'+d.color+';color:white">'+fmt(d.value)+'</td>').join('')+'</tr>').join(''))+'</tbody></table></div><h3>共同分布（平均）</h3>'+bars(average)+'<h3>討論差異</h3>'+average.map(d=>'<p>'+esc(d.name)+'：'+fmt(d.min)+' – '+fmt(d.max)+'　'+esc(d.prompt)+'</p>').join('')+button('列印比較報告','print')+'</div>';
}
function culture(){
  main.innerHTML=title('CULTURE','組織文化觀測','以六項原創情境題描述您感知的現況與理想。此研究模組獨立於正式 56 題計分。')+
    '<form id="culture" class="panel"><label>群組代號／暱稱<input name="name" required maxlength="50"></label><div class="scroll"><table><thead><tr><th>情境</th><th>現況 1–6</th><th>理想 1–6</th></tr></thead><tbody>'+cultureQuestions.map((q,i)=>'<tr><th>'+esc(q)+'</th>'+['current','desired'].map(k=>'<td><select required name="'+k+i+'" aria-label="'+esc(q+' '+k)+'"><option value="">選擇</option>'+[1,2,3,4,5,6].map(n=>'<option>'+n+'</option>').join('')+'</select></td>').join('')+'</tr>').join('')+'</tbody></table></div><label class="check"><input type="checkbox" required> 同意在本機保存這筆研究紀錄</label><button class="btn">儲存文化觀測</button></form>'+
    '<div class="panel"><h2>文化紀錄與差距</h2>'+state.culture.map(c=>'<article class="culture-record"><h3>'+esc(c.name)+' · '+date(c.createdAt)+'</h3><div class="scroll"><table><thead><tr><th>向度</th><th>現況</th><th>理想</th><th>差值</th></tr></thead><tbody>'+dimensions.map((d,i)=>'<tr><th>'+esc(d.name)+'</th><td>'+c.current[i]+'</td><td>'+c.desired[i]+'</td><td>'+ (c.desired[i]-c.current[i])+'</td></tr>').join('')+'</tbody></table></div><button class="text-button" data-culture-delete="'+esc(c.id)+'">刪除此紀錄</button></article>').join('')+
    (state.culture.length?'':'<p class="muted">尚無文化觀測紀錄。</p>')+'</div>';
}
function services(){
  const plans=[['個人決策光譜','個人評估、研究版報告與自我反思'],['關係與家庭','個人報告、雙人或家庭互動比較'],['組織與團隊','協作比較、文化觀測與行動追蹤']];
  main.innerHTML=title('SERVICES','顧問服務方案','各方案價格及正式預約、付款流程待確認。')+'<div class="grid">'+plans.map(([name,desc])=>'<article class="card"><h3>'+esc(name)+'</h3><p>'+esc(desc)+'</p><button class="btn secondary" data-book="'+esc(name)+'">建立本機服務意向</button></article>').join('')+'</div><form class="panel" id="book"><h2>服務意向紀錄</h2><label>方案<select name="service">'+plans.map(([name])=>'<option>'+esc(name)+'</option>').join('')+'</select></label><label>偏好時間<input type="date" name="date"></label><label>備註（選填，請勿輸入敏感個資）<textarea name="note" maxlength="300"></textarea></label><button class="btn">儲存意向</button></form><div class="panel"><h2>本機意向</h2>'+state.bookings.map(b=>'<div class="record"><span>'+esc(b.service)+' · '+esc(b.date||'時間待定')+'</span><button class="text-button" data-book-delete="'+esc(b.id)+'">取消意向</button></div>').join('')+'<p class="muted">紀錄僅保存在本機，尚未傳送預約或收取款項。</p></div><div id="payment-links"></div>';
  fetch('/api/services').then(r=>r.ok?r.json():null).then(data=>{
    const box=document.querySelector('#payment-links');if(!box||!data)return;
    const links=Object.entries(data.links||{}).filter(([name,url])=>plans.some(p=>p[0]===name)&&/^https:\/\/buy\.stripe\.com\//.test(url));
    if(links.length)box.innerHTML='<div class="panel"><h2>正式服務付款</h2><p>開啟付款頁面可確認方案與價格。</p>'+links.map(([name,url])=>'<p><a class="btn secondary" target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+esc(name)+'：查看付款頁</a></p>').join('')+'</div>';
  }).catch(()=>{});
}
function research(){
  main.innerHTML=title('RESEARCH','研究資料與方法驗證','依量表版本保留可追溯的評估紀錄。')+'<div class="panel"><h2>研究資料</h2><p>個人紀錄 '+state.records.length+' 筆，文化觀測 '+state.culture.length+' 筆。</p><div class="actions">'+button('匯出移除姓名的研究分數','export-research')+button('匯出本機完整備份','backup',true)+'</div><label>匯入本機備份<input type="file" id="import" accept=".json,application/json"></label><h3>方法驗證</h3><p>量表版本 '+VERSION+'。六向度各 8 題均等加權，未完成的向度顯示缺值。正式信效度與常模待研究。</p><p>匿名匯出仍可能因分數特徵而被辨識，請限制用途與存取。研究時可比較首次與重測數值，並與實際情境觀察及顧問回饋核對；不同版本的結果須另行驗證可比較性。</p><label>導覽語言<select id="language"><option value="zh" '+(locale==='zh'?'selected':'')+'>繁體中文</option><option value="en" '+(locale==='en'?'selected':'')+'>English questionnaire (draft)</option></select></label><p class="muted">已提供 56 題英文試譯，正式對外使用須核對術語及跨語言效度；顧問報告仍以繁體中文為主。</p></div>';
}
function cloudView(){
  const config=cloud.settings();
  main.innerHTML=title('CLOUD','私有雲端同步','須先在您的 Supabase 專案安裝 QB 私有資料表及權限規則。每位登入者僅能存取自己的紀錄。')+
    '<div class="panel"><h2>專案連線</h2><form id="cloud-config"><label>Supabase Project URL<input name="url" type="url" required value="'+esc(config?.url||'')+'"></label><label>公開 anon / publishable key<input name="key" type="password" required autocomplete="off"></label><button class="btn">保存設定</button></form></div>'+
    '<div class="panel"><h2>帳號登入</h2>'+(cloud.signedIn()?'<p>已登入本次工作階段。</p>'+button('登出','cloud-out',true):'<form id="cloud-login"><label>帳號 Email<input type="email" name="email" required autocomplete="username"></label><label>密碼<input name="password" type="password" required autocomplete="current-password"></label><button class="btn">登入 Supabase</button></form>')+'</div>'+
    (cloud.signedIn()?'<div class="panel"><h2>同步紀錄</h2><p>僅同步您明確勾選且有權分享的紀錄；匯入資料留在本機且預設不加入比較。</p><form id="cloud-sync">'+state.records.map(r=>'<label class="check"><input type="checkbox" name="record" value="'+esc(r.id)+'">'+esc(r.name)+'</label>').join('')+'<label class="check"><input type="checkbox" name="consent" required> 我有權將這些紀錄保存到此帳號。</label><button class="btn">同步選取紀錄</button><button type="button" class="btn secondary" data-action="cloud-pull">下載我的紀錄</button><button type="button" class="btn secondary" data-action="cloud-delete">刪除所選雲端紀錄</button></form></div>':'');
}
function privacy(){
  main.innerHTML=title('PRIVACY','資料與隱私','預設在本機保存；可自行設定私有雲端同步。')+'<div class="panel"><h2>資料控制</h2><p>填答、顧問備註、比較同意及服務意向由此瀏覽器保存，可由使用者刪除。匯出檔案請自行保管。僅在您登入並明確選取同步時，才會傳送作答到指定的 Supabase 專案。</p><p>題目與六向度為研究工具，適合自我反思及溝通；正式使用需完成計分核定與權限驗收。</p><div class="actions">'+button('清除草稿','clear-draft',true)+button('清除所有本機新版資料','clear-all',true)+'</div></div>';
}
function render(){
  document.documentElement.lang=locale==='en'?'en':'zh-Hant';
  const [route='home', recordId]=location.hash.replace(/^#/,'').split('/');
  if(route==='result'&&recordId){try{selectedId=decodeURIComponent(recordId);}catch{selectedId='invalid';}}
  if(route==='survey'){location.replace('legacy.html'+location.hash);return;}
  const view=routes.has(route)?route:'home';
  const handlers={home,assessment,result,workspace,compare,culture,services,research,privacy,cloud:cloudView};
  handlers[view]();
  document.querySelectorAll('nav a').forEach(a=>{const current=a.hash==='#'+view;a.classList.toggle('active',current);if(current)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
  const labels=locale==='en'?['Home','Assessment','Workspace','Services']:['首頁','個人評估','工作台','服務方案'];
  document.querySelectorAll('nav a').forEach((a,i)=>a.textContent=labels[i]);
}
function changePage(target){
  page=Math.min(7,Math.max(0,target));if(state.draft)persist({...state,draft:{...state.draft,page}});render();window.scrollTo({top:0,behavior:'instant'});main.focus();
}
main.addEventListener('change',e=>{
  const el=e.target;
  if(el.closest('#survey')&&el.name&&state.draft){
    const answers={...state.draft.answers};
    if(el.type==='checkbox'){
      let list=Array.isArray(answers[el.name])?[...answers[el.name]]:[];
      if(el.checked){list=optional.includes(el.value)?[el.value]:[...list.filter(v=>!optional.includes(v)),el.value];}else list=list.filter(v=>v!==el.value);
      answers[el.name]=list;
    } else answers[el.name]=el.value;
    if(persist({...state,draft:{...state.draft,answers,page}})){
      const count=questions.filter(q=>isAnswered(q,answers[q.id])).length;
      document.querySelector('progress').value=count;
      document.querySelector('.progress span').textContent='完成 '+count+' / 56 題';
      if(el.type==='checkbox')el.closest('fieldset').querySelectorAll('input').forEach(i=>i.checked=answers[el.name].includes(i.value));
    }
  }else if(el.hasAttribute('data-share')){
    persist({...state,records:state.records.map(r=>r.id===el.dataset.share?{...r,share:el.checked}:r)});
  }else if(el.id==='language'){locale=el.value;if(persist({...state,locale}))render();}
  else if(el.id==='import'&&el.files[0]){
    el.files[0].text().then(text=>{
      const data=JSON.parse(text);
      if(!Array.isArray(data.records)||!data.records.every(validRecord))throw Error('invalid');
      const records=[...state.records,...data.records.filter(r=>!state.records.some(old=>old.id===r.id)).map(r=>({...r,share:false}))];
      if(persist({...state,records})){notify('已匯入符合格式的個人紀錄。');render();}
    }).catch(()=>notify('無法辨識此備份，未匯入資料。'));
  }
});
main.addEventListener('submit',async e=>{
  e.preventDefault();const form=e.target,f=new FormData(form);
  if(form.id==='cloud-config'){
    try{cloud.configure(String(f.get('url')),String(f.get('key')));notify('已保存公開連線設定。');render();}catch(err){notify(err.message);}
  }else if(form.id==='cloud-login'){
    try{await cloud.signIn(String(f.get('email')),String(f.get('password')));notify('已登入。');render();}catch(err){notify(err.message);}
  }else if(form.id==='cloud-sync'){
    if(!f.get('consent'))return;
    const records=state.records.filter(r=>f.getAll('record').includes(r.id));
    if(!records.length){notify('請選取紀錄。');return;}
    let count=0;try{for(const r of records){await cloud.syncRecord(r);count++;}notify('已同步 '+count+' 筆。');}catch(err){notify('已同步 '+count+' 筆。'+err.message);}
  }else if(form.id==='start'){
    if(!f.get('consent'))return;
    const draft={id:createId(),name:String(f.get('name')||'').trim(),createdAt:new Date().toISOString(),answers:{},page:0,baselineId:null,locale};
    if(persist({...state,draft})){page=0;render();}
  }else if(form.id==='review'){
    const r=currentRecord();if(r&&persist({...state,records:state.records.map(x=>x.id===r.id?{...x,interpretation:String(f.get('interpretation')||'').slice(0,5000),review:e.submitter?.value==='reviewed'?'reviewed':'draft'}:x)})){notify('已保存審閱紀錄。');render();}
  }else if(form.id==='compare'){drawComparison(f.getAll('members'),f.get('context'));}
  else if(form.id==='culture'){
    const c={id:createId(),name:String(f.get('name')).trim(),createdAt:new Date().toISOString(),current:dimensions.map((_,i)=>Number(f.get('current'+i))),desired:dimensions.map((_,i)=>Number(f.get('desired'+i)))};
    if(persist({...state,culture:[c,...state.culture]})){notify('已保存文化觀測。');render();}
  }else if(form.id==='plan'){
    const days=Number(f.get('days')),p={id:createId(),record:f.get('record'),days,goal:String(f.get('goal')),due:new Date(Date.now()+days*86400000).toISOString(),done:false};
    if(state.records.some(r=>r.id===p.record)&&persist({...state,plans:[p,...state.plans]})){notify('已新增行動追蹤。');render();}
  }else if(form.id==='book'){
    const b={id:createId(),service:String(f.get('service')),date:String(f.get('date')),note:String(f.get('note'))};
    if(persist({...state,bookings:[b,...state.bookings]})){notify('已保存服務意向。');render();}
  }
});
main.addEventListener('click',async e=>{
  const el=e.target.closest('button');if(!el)return;
  if(el.dataset.page!==undefined){changePage(Number(el.dataset.page));return;}
  if(el.dataset.record){selectedId=el.dataset.record;go('result/'+encodeURIComponent(selectedId));return;}
  if(el.dataset.delete){if(confirm('刪除此本機紀錄及其追蹤？')){const id=el.dataset.delete;if(persist({...state,records:state.records.filter(r=>r.id!==id),plans:state.plans.filter(p=>p.record!==id)}))render();}return;}
  if(el.dataset.plan){if(persist({...state,plans:state.plans.map(p=>p.id===el.dataset.plan?{...p,done:!p.done}:p)}))render();return;}
  if(el.dataset.cultureDelete){if(confirm('刪除此文化觀測？')&&persist({...state,culture:state.culture.filter(c=>c.id!==el.dataset.cultureDelete)}))render();return;}
  if(el.dataset.bookDelete){if(persist({...state,bookings:state.bookings.filter(b=>b.id!==el.dataset.bookDelete)}))render();return;}
  if(el.dataset.book){const form=document.querySelector('#book');form.elements.service.value=el.dataset.book;form.scrollIntoView({behavior:'smooth'});return;}
  switch(el.dataset.action){
    case 'switch-lang':locale=locale==='en'?'zh':'en';if(persist({...state,locale}))render();break;
    case 'cloud-out':cloud.signOut();render();break;
    case 'cloud-pull':try{
      const records=await cloud.pullRecords();
      if(!records.every(validRecord))throw Error('雲端資料格式不符。');
      const incoming=records.filter(r=>!state.records.some(x=>x.id===r.id)).map(r=>({...r,share:false}));
      if(persist({...state,records:[...incoming,...state.records]})){notify('已匯入 '+incoming.length+' 筆新紀錄。');render();}
    }catch(err){notify(err.message);}break;
    case 'cloud-delete':{
      const ids=[...document.querySelectorAll('#cloud-sync input[name=record]:checked')].map(x=>x.value);
      if(ids.length&&confirm('永久刪除選取的雲端紀錄？本機副本保留。')){
        try{for(const id of ids)await cloud.removeRecord(id);notify('雲端紀錄已刪除。');}catch(err){notify(err.message);}
      }break;
    }
    case 'next':changePage(page+1);break;
    case 'prev':changePage(page-1);break;
    case 'pause':go('home');break;
    case 'clear-draft':if(confirm('清除尚未完成的本機草稿？')&&persist({...state,draft:null})){page=0;render();}break;
    case 'clear-all':if(confirm('永久清除此瀏覽器內所有新版 QB 資料？')){const empty={draft:null,records:[],culture:[],plans:[],bookings:[],locale:'zh'};if(persist(empty)){locale='zh';notify('新版資料已清除。');render();}}break;
    case 'finish':{
      if(!state.draft)return;
      const missing=questions.find(q=>!isAnswered(q,state.draft.answers[q.id]));
      if(missing){const n=missing.number;changePage(n<=48?Math.floor((n-1)/8):n<=53?6:7);notify('請完成 Q'+String(n).padStart(2,'0')+'。');return;}
      try{const result=complete(state,state.draft);state=result.next;selectedId=result.record.id;page=0;notify('已儲存於此瀏覽器。');go('result/'+encodeURIComponent(selectedId));}catch{notify('儲存失敗，草稿仍可重試。');}break;
    }
    case 'import-legacy':{const r=legacyRecord();if(r&&persist({...state,records:[r,...state.records.filter(x=>x.id!==r.id)]}))render();break;}
    case 'retest':{
      const r=currentRecord();if(!r)return;
      if(state.draft){notify('請先完成或清除目前的草稿。');return;}
      if(confirm('為同一個案建立新一份評估，保留原紀錄並串接再測？')){
        const draft={id:createId(),name:r.name,baselineId:r.id,createdAt:new Date().toISOString(),answers:{},page:0,locale};
        if(persist({...state,draft})){page=0;go('assessment');}
      }break;
    }
    case 'print':window.print();break;
    case 'export-record':{const r=currentRecord();if(r)download('QB-'+r.id+'.json',JSON.stringify(r,null,2));break;}
    case 'backup':download('QB-local-backup.json',JSON.stringify(state,null,2));break;
    case 'export-research':download('QB-research.json',JSON.stringify({records:state.records.map(r=>({version:r.version,scores:score(r.answers).map(d=>({id:d.id,value:d.value}))})),culture:state.culture.map(c=>({current:c.current,desired:c.desired}))},null,2));break;
    case 'ai':{
      const r=currentRecord();if(!r)return;
      if(!confirm('僅傳送六個研究版分數至已設定的 AI 服務，產生供人工審閱的草稿？'))return;
      try{el.disabled=true;notify('正在產生 AI 草稿…');const text=await cloud.interpret(score(r.answers).map(({id,value})=>({id,value})));
        const field=document.querySelector('#review textarea');if(field)field.value=text;notify('已生成草稿，請核對後保存。');
      }catch(err){notify(err.message);}finally{el.disabled=false;}break;
    }
    case 'prompt':{const r=currentRecord();if(r){const scores=score(r.answers).map(d=>d.name+' '+fmt(d.value)).join('；');download('QB-AI-解讀提示詞.txt','依以下匿名研究版同意程度分數，提供六向度的反思問題與可觀察行動建議，勿推斷心理診斷或捏造資料。須經顧問核對。\n'+scores,'text/plain');notify('已產生本機提示詞，未傳送至 AI 服務。');}break;}
  }
});
window.addEventListener('hashchange',()=>{render();window.scrollTo({top:0,behavior:'instant'});});
if(state.draft)page=Number(state.draft.page)||0;
render();
