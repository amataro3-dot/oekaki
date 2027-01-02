/* ===== ロビー: ホーム、部屋を作る・入る・出る、画面の切りかえ ===== */

/* ホーム画面(なまえ、部屋を作る、部屋コードで入る) */
function home(err){
  if(window.BackGuard)BackGuard.set('home');/* 戻るボタン: 「ホームに戻りますか？」(backguard.js) */
  curKey='';
  app.innerHTML=`${langSwitchHtml()}<h1 class="logo">${PP.doodle()}<b>${TITLE()}</b></h1><p class="tag">${tx('2〜8人')}</p>
<div class="f"><label for="nm">${tx('なまえ')}</label><span class="uline"><input id="nm" maxlength="8" autocomplete="off" value="${esc(me.name)}">${PP.uline('u1')}</span></div>
<button id="mk" class="btn main wide mb">${tx('部屋を作る')}</button>
<div class="f"><span class="uline"><input id="cd" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="${tx('部屋コード(4けた)')}" value="${esc(LS.get('oekaki-room')||'')}">${PP.uline('u2')}</span><button id="jn" class="btn sm">${tx('入室する')}</button></div>
<div class="err ce" id="er">${err||''}</div>
<div class="paper about"><h2>${tx("お絵描き伝言ゲーム とは")}</h2><p>${tx("お題を絵だけで次の人へリレーする伝言ゲームです。前の人の絵は10秒しか見られないので、だんだんお題が変わっていきます。最後に全員の絵を再生して、どこで変わったかをみんなで答え合わせ。2〜8人で遊べます。")}</p><p><a href="${sitePath('/howto-oekaki.html')}">${tx('📖 遊び方を見る →')}</a></p></div>
<p class="foot"><a href="${sitePath('/')}">${tx("Muddy's Games トップ")}</a>　<a href="${sitePath('/privacy.html')}">${tx('プライバシーポリシー')}</a></p>`;
  /* 言語の切りかえ: 入力中のなまえを覚えてから読みこみ直す(i18n.js) */
  langSwitchInit(()=>{const v=$('nm').value.trim();if(v)LS.set('oekaki-name',v)});
  $('mk').onclick=()=>enter(null);
  $('jn').onclick=()=>enter($('cd').value.trim());}

/* 回線が切れたときの予約(v=8)。ロビーでは自分を消す。ゲーム中は消さずに、切れた時刻(off)だけ書く(同じ名前で戻れるように) */
let conn=false;
function presence(){
  const p=ref.child('players/'+me.id),k=room.state==='lobby'?'L':'G';
  if(odSet!==k){odSet=k;p.onDisconnect().cancel();
    if(k==='L')p.onDisconnect().remove();else p.child('off').onDisconnect().set(firebase.database.ServerValue.TIMESTAMP)}
  if(conn&&room.players[me.id].off)p.child('off').remove().catch(()=>{})}
/* つながり直したら、予約をし直す(firebase.js から呼ぶ) */
function onConn(c){conn=c;if(!c){odSet=false;return}if(ref&&room&&room.players&&room.players[me.id])presence()}
/* ゲーム中にページを閉じた人がロビーに残っていたら、60秒たってからホストが消す */
setInterval(()=>{
  if(!ref||!room||!(room.players&&room.players[me.id]))return;
  if(room.state==='lobby'&&isHost())plist().forEach(([id,p])=>{if(id!==me.id&&lost(p))ref.child('players/'+id).remove().catch(()=>{})});
  else if(room.state==='result')render()},2000);

/* 部屋から離れたあとの片づけ */
function cleanup(){
  try{ref.off()}catch(e){}
  odSet=false;room=null;curKey='';LS.del('oekaki-in')}/* 番号(oekaki-room)は入力欄に残す */

/* 読み直したとき: 前に入っていた部屋へ自動で入り直す(自分で出たときは oekaki-in が消えているので戻らない) */
function autoEnter(){
  const c=LS.get('oekaki-room');
  if(LS.get('oekaki-in')!=='1'||!c||!me.name)return;
  LS.del('oekaki-in');enter(c)}

/* 部屋に入る(code が null なら新しく作る) */
async function enter(code){
  const nm=$('nm').value.trim();
  if(!nm){$('er').textContent=tx('なまえを入れてね');return}
  me.name=nm;LS.set('oekaki-name',nm);
  const create=!code;
  try{
    let r=null,dupJoined=Infinity;
    const dups=[];
    if(create){
      /* あいている4けたのコードを探す */
      for(let i=0;i<20;i++){code=String(1000+Math.floor(Math.random()*9000));if(!(await db.ref('oekaki-rooms/'+code).get()).exists())break}}
    else{
      r=(await db.ref('oekaki-rooms/'+code).get()).val();
      if(!r)return $('er').textContent=tx('部屋がありません');
      const ps=r.players||{};
      if(r.state!=='lobby'){
        /* ゲーム中: 同じ名前で抜けていない人なら、その人として戻る */
        const ex=(r.order||[]).find(id=>ps[id]&&r.names&&r.names[id]===nm&&!(r.left&&r.left[id]));
        if(!ex)return $('er').textContent=tx('もう始まっています');
        me.id=ex}
      else{
        /* ロビー: 同じ名前の古い自分を探す(二重参加の解消) */
        Object.entries(ps).forEach(([id,p])=>{if(p.name===nm){dups.push(id);dupJoined=Math.min(dupJoined,p.joined||Infinity)}});
        if(Object.keys(ps).length-dups.length>=8)return $('er').textContent=tx('満員です')}}
    ref=db.ref('oekaki-rooms/'+code);
    if(create)await ref.update({state:'lobby',phaseId:0,category:'すべて'});
    const pr=ref.child('players/'+me.id);
    if((await pr.get()).exists())await pr.update({name:me.name});
    else await pr.set({name:me.name,joined:isFinite(dupJoined)?dupJoined:firebase.database.ServerValue.TIMESTAMP});
    /* 同じ名前の古い自分を消す(先に自分を入れてから。ルールで、部屋の中の人しか書けないため) */
    for(const id of dups)if(id!==me.id)await ref.child('players/'+id).remove();
    LS.set('oekaki-room',code);LS.set('oekaki-in','1');odSet=false;
    /* 部屋のデータが変わるたびに呼ばれる */
    ref.on('value',s=>{
      room=s.val();
      if(!room){cleanup();return home(tx('部屋が閉じました'))}
      if(!(room.players&&room.players[me.id])){const k=room.kicked&&room.kicked[me.id];cleanup();return home(k?tx('退出させられました'):tx('部屋から外れました'))}
      presence();
      render();});
  }catch(e){$('er').textContent=tx('接続エラー: ')+e.message}}

/* 画面の切りかえ。場面が変わったときだけ作り直す(lobby / play / result) */
function render(){
  const r=room;
  const key=r.state==='lobby'?'L'+plist().map(p=>p[0]).join()+r.category:r.state==='result'?'R'+r.ok+isHost():[r.state,r.step,r.sub].join();
  if(key===curKey)return;
  curKey=key;
  if(r.state==='lobby')lobby();else if(r.state==='play')play();else result();
  app.insertAdjacentHTML('beforeend','<div class="bot"><button class="btn xs" id="lv">'+tx('部屋を出る')+'</button></div>');
  $('lv').onclick=()=>leave();
  /* 戻るボタン: ゲーム中は「ゲームをやめますか？」、ロビー・結果は「ルームから出ますか？」。はいで部屋を出る */
  if(window.BackGuard)BackGuard.set(r.state==='play'?'game':'room',()=>leave(true));}

/* ロビー画面(ホストはジャンルを選んで開始、✕で退出させる) */
function lobby(){
  const p=plist(),h=isHost();
  app.innerHTML=`<div class="lobby"><div class="hd"><span class="lg">${TITLE()}</span><div class="code">${tx('部屋コード')}<b>${ref.key}</b></div></div>
<div class="paper lined mem"><div class="mh">${tx('{n}/8人',{n:p.length})}</div>${p.map(([id,v],i)=>`<div class="p">${PP.seal(pcol(id),v.name)}<span class="n ${id===me.id?'me':''}">${esc(v.name)}</span>${i===0?PP.crown:''}${h&&id!==me.id?`<button class="kk" data-id="${id}">✕</button>`:''}</div>`).join('')}</div>
${h?`<div class="setb">${PP.rectSvg('#8a93a6',1.6,'#fffef8','5 4','set')}<div class="dim">${tx('お題ジャンル')}</div><span class="uline"><select id="cat">${['すべて',...Object.keys(T)].map(c=>`<option value="${esc(c)}" ${c===room.category?'selected':''}>${esc(catName(c))}</option>`).join('')}</select>${PP.uline('u3')}</span>
<button id="st" class="btn main wide" ${p.length<2?'disabled':''}>${tx('ゲーム開始')}</button></div>`:`<div class="wait">${tx('ジャンル：')}${esc(catName(room.category))}<br><span class="dim">${tx('ホストの開始を待っています…')}</span></div>`}</div>`;
  if(h){
    $('cat').onchange=e=>ref.update({category:e.target.value});
    $('st').onclick=start;
    document.querySelectorAll('.kk').forEach(b=>b.onclick=()=>kick(b.dataset.id))}}

/* ゲーム開始(ホスト): 順番をまぜて、お題を1つ選ぶ */
function start(){
  const ids=plist().map(p=>p[0]);
  for(let i=ids.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[ids[i],ids[j]]=[ids[j],ids[i]]}
  const pool=(room.category==='すべて'||!T[room.category])?Object.values(T).flat():T[room.category];
  const pk=pool[Math.floor(Math.random()*pool.length)].split('|'),topic=pk[0],rd=pk.slice(1).join('|');
  const names={};
  ids.forEach(i=>names[i]=room.players[i].name);
  ref.update({state:'play',order:ids,names,topic,reading:rd||topic,step:0,sub:'draw',deadline:now()+DRAW,drawings:null,answer:null,ok:null,phaseId:(room.phaseId||0)+1,left:null});}

/* ホストが、ほかの人を退出させる */
async function kick(id){
  if(!confirm(tx('{n}を退出させますか？',{n:SAN(nameOf(id))})))return;
  await ref.child('kicked/'+id).set(true);
  await ref.child('players/'+id).remove()}

/* 部屋を出る(書き込む順番はルールに合わせてある。変えるとはじかれる) */
async function leave(sure){/* sure: 戻るボタンで、もう確認したとき */
  const r=room,id=me.id;
  if(!sure&&r.state==='play'&&!confirm(tx('ゲームの途中です。本当に部屋を出ますか？')))return;
  const others=Object.keys(r.players||{}).filter(k=>k!==id).length,rf=ref;
  rf.child('players/'+id).onDisconnect().cancel();
  cleanup();
  try{
    if(!others)await rf.remove();/* 最後の1人なら部屋ごと消す(自分がまだ部屋の中にいるうちに) */
    else{if(r.state==='play')await rf.child('left/'+id).set(true);await rf.child('players/'+id).remove()}}catch(e){}
  home()}
