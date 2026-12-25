/* ===== 結果: 答え合わせ、みんなの絵、最初から再生 ===== */

/* 結果画面(ホストは 正解/不正解 の切りかえと、もう一度あそぶ) */
function result(){
  const r=room,n=r.order.length;
  app.innerHTML=`<div class="hd"><span class="lg">${TITLE()}</span></div><h1 class="h1">${tx('結果発表')}</h1>
<div class="paper resp"><div class="qa"><span>${tx('お題')}</span><b>${esc(topicName(r.topic))}</b><span>${tx('{n}の答え',{n:SAN(esc(nameOf(r.order[n-1])))})}</span><b>${esc(r.answer||tx('(無回答)'))}</b></div>
<div class="jd ${r.ok?'ok':'ng'}">${r.ok?PP.hana(170,56,15,5):''}${(r.ok?tx('⭕ 正解！'):tx('❌ ざんねん…')).replace(/^(⭕|❌) /,'')}</div>
${isHost()?`<div><button class="btn xs" id="tg">${r.ok?tx('不正解にする'):tx('正解にする')}</button></div>`:''}</div>
<button id="rp" class="btn main wide">${tx('▶ 最初から再生')}</button>
<div class="gal">${r.order.slice(0,n-1).map((id,i)=>`<div><div class="cap"><b>${i+1}</b>${PP.seal(pcol(id),nameOf(id))}${esc(nameOf(id))}${r.left&&r.left[id]?tx('（退出）'):''}${i===0?`<small>${tx('（お題：{t}）',{t:esc(topicName(r.topic))})}</small>`:''}</div><div class="sheet"><canvas data-i="${i}" width="300" height="300"></canvas></div></div>`).join('')}</div>
${isHost()?'<button id="ag" class="btn main wide" style="margin-top:20px">'+tx('もう一度あそぶ')+'</button>':''}`;
  /* みんなの絵を描く */
  document.querySelectorAll('canvas[data-i]').forEach(c=>paint(c,fin(load(r.drawings&&r.drawings[c.dataset.i]).l)));
  $('rp').onclick=replay;
  if($('tg'))$('tg').onclick=()=>ref.update({ok:!r.ok});
  /* もう一度あそぶ: ゲームのデータを消してロビーへ */
  if($('ag'))$('ag').onclick=()=>ref.update({state:'lobby',order:null,names:null,topic:null,reading:null,step:null,sub:null,deadline:null,drawings:null,answer:null,ok:null,left:null,kicked:null});}

/* 1枚目から順に、描いた動きを再生する */
async function replay(){
  if(replaying)return;
  replaying=true;
  const cs=[...document.querySelectorAll('canvas[data-i]')];
  cs.forEach(clear);
  for(const c of cs){
    c.scrollIntoView({block:'center',behavior:'smooth'});
    await sleep(600);
    const dd=load(room.drawings&&room.drawings[c.dataset.i]);
    await playOne(c,dd);
    paint(c,fin(dd.l));
    await sleep(500)}
  replaying=false}
