/* 肥鱼银行 · 共用逻辑（所有页面共用一份 localStorage） */
(function(){
  var U='feiyu_users', S='feiyu_session';
  var MONTH=2592000000, PHONE_FEE=10, WELCOME=30;
  var TERMS={w2:{label:'两周',days:14,rate:0.0066},m1:{label:'一个月',days:30,rate:0.0199},m3:{label:'三个月',days:90,rate:0.0314}};
  var CURRENCIES=[
    {c:'SCALE',n:'鲸鳞',r:21.60},   // 主场最强
    {c:'PEARL',n:'珍珠',r:12.40},
    {c:'SHELL',n:'海贝',r:6.20},
    {c:'CORAL',n:'珊瑚',r:3.10},
    {c:'ROE',n:'鱼籽',r:0.85}
  ];
  var term='w2', fxCur='SCALE';

  function $(id){ return document.getElementById(id); }
  function money(n){ n=Number(n); return isFinite(n)?Math.round(n*100)/100:0; }
  function fmt(n){ return money(n).toFixed(2); }
  function pad(n){ return n<10?'0'+n:''+n; }
  function dt(ts){ var d=new Date(ts); return (d.getMonth()+1)+'月'+d.getDate()+'日 '+pad(d.getHours())+':'+pad(d.getMinutes()); }
  function hash(s){ var h=2166136261; s='feiyu::'+s; for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);} return 'h'+(h>>>0).toString(16); }
  function toast(t){ var el=$('toast'); if(!el) return; el.textContent=t; el.classList.add('show'); clearTimeout(toast._t); toast._t=setTimeout(function(){el.classList.remove('show');},2200); }

  function readUsers(){ try{ var o=JSON.parse(localStorage.getItem(U)||'{}'); return (o&&typeof o==='object')?o:{}; }catch(e){ return {}; } }
  function writeUsers(o){ try{ localStorage.setItem(U,JSON.stringify(o)); }catch(e){ toast('存不下了'); } }
  function norm(u){
    u=u||{}; u.balance=money(u.balance); u.coins=Math.max(0,Math.floor(u.coins||0));
    if(!Array.isArray(u.deposits)) u.deposits=[];
    if(!u.wallet||typeof u.wallet!=='object') u.wallet={};
    return u;
  }
  function me(){ var us=readUsers(); var n=session(); return (n&&us[n])?norm(us[n]):null; }
  function session(){ try{ return localStorage.getItem(S); }catch(e){ return null; } }
  function save(u){ var us=readUsers(), n=session(); if(!n) return; us[n]=norm(u); writeUsers(us); }

  function rateOf(key){
    var idx=0; for(var i=0;i<CURRENCIES.length;i++) if(CURRENCIES[i].c===key) idx=i;
    var t=Math.floor(Date.now()/60000)+idx*7;
    var seed=((t*9301+49297)%233280)/233280;
    return Math.max(0.01, Math.round(CURRENCIES[idx].r*(0.92+seed*0.16)*100)/100);
  }
  function totalOf(u){
    if(!u) return 0; var sum=money(u.balance);
    for(var k in u.wallet){ if(u.wallet.hasOwnProperty(k)) sum+=money(u.wallet[k])*rateOf(k); }
    return money(sum);
  }

  /* ---- 弹层 ---- */
  function openModal(tab){
    var m=$('mask'); if(!m) return; m.classList.add('show'); switchTab(tab||'login');
  }
  function closeModal(){
    var m=$('mask'); if(!m) return; m.classList.remove('show');
    if($('loginMsg')) $('loginMsg').textContent='';
    if($('regMsg')) $('regMsg').textContent='';
  }
  function switchTab(t){
    if(!$('tabLogin')) return;
    $('tabLogin').classList.toggle('on', t==='login');
    $('tabReg').classList.toggle('on', t==='register');
    $('loginForm').style.display = t==='login'?'':'none';
    $('regForm').style.display = t==='register'?'':'none';
  }

  /* ---- 顶栏 ---- */
  function renderAuth(){
    var el=$('authArea'); if(!el) return; el.innerHTML='';
    var n=session();
    if(n){
      var sp=document.createElement('span'); sp.className='hint'; sp.textContent=n+' '; sp.style.marginRight='8px';
      var b=document.createElement('button'); b.className='btn ghost sm'; b.textContent='退出';
      b.onclick=function(){ try{localStorage.removeItem(S);}catch(e){} location.reload(); };
      el.appendChild(sp); el.appendChild(b);
    } else {
      var b2=document.createElement('button'); b2.className='btn ghost sm'; b2.textContent='登录/注册';
      b2.onclick=function(){ openModal('login'); };
      el.appendChild(b2);
    }
  }

  /* ---- 头像 ---- */
  function avatarKey(){ return 'feiyu_avatar_'+(session()||'guest'); }
  function bindAvatar(){
    var img=$('avatarImg'), file=$('avatarFile'); if(!img||!file) return;
    var saved=null; try{ saved=localStorage.getItem(avatarKey()); }catch(e){}
    img.src=saved||'img/avatar.jpg';
    img.onclick=function(){ file.click(); };
    file.onchange=function(){
      var f=this.files&&this.files[0]; if(!f) return;
      if(f.size>2*1024*1024){ toast('图太大了，2MB 以内'); return; }
      var r=new FileReader();
      r.onload=function(){ try{localStorage.setItem(avatarKey(),r.result);}catch(e){toast('存不下');return;} bindAvatar(); toast('头像换好了'); };
      r.readAsDataURL(f);
    };
  }

  /* ---- 页面渲染 ---- */
  function render(){
    renderAuth(); bindAvatar();
    var u=me();
    if($('balanceNum')){
      $('balanceNum').textContent=fmt(u?u.balance:0);
      $('balanceHint').textContent=u?('户名：'+session()+(u.loan?'　有一笔贷款没还':'')):'还没登录，先登录才能看见钱';
    }
    renderInfo(u); renderMoney(u); renderTerms(u); renderFx(); renderStats();
  }

  function renderInfo(u){
    var box=$('infoBox'); if(!box) return;
    if(!u){ box.innerHTML='<p class="hint">登录后才能绑定肥鱼号、查看肥鱼币。</p>'; return; }
    box.innerHTML='<div class="kv"><span>户名</span><b>'+session()+'</b></div>'+
      '<div class="kv"><span>肥鱼号</span><b>'+(u.fishPhone||'未绑定')+'</b></div>'+
      '<div class="kv"><span>肥鱼币</span><b>'+u.coins+' 个</b></div>';
    var acts=document.createElement('div'); acts.className='row'; acts.style.marginTop='12px';
    if(u.fishPhone){
      var a=document.createElement('button'); a.className='btn ghost sm'; a.textContent='换号'; a.onclick=function(){ bindPhone(true); };
      var b=document.createElement('button'); b.className='btn ghost sm'; b.textContent='解绑'; b.onclick=unbindPhone;
      acts.appendChild(a); acts.appendChild(b); box.appendChild(acts);
      var p=document.createElement('p'); p.className='hint'; p.textContent='月租 '+PHONE_FEE+' 币，下次扣费 '+(u.phoneNextCharge?dt(u.phoneNextCharge):'—'); box.appendChild(p);
    } else {
      var c=document.createElement('button'); c.className='btn gold sm'; c.textContent='绑定肥鱼号'; c.onclick=function(){ bindPhone(false); };
      acts.appendChild(c); box.appendChild(acts);
      var q=document.createElement('p'); q.className='hint'; q.textContent='八位虚拟号，格式 肥鱼-12345678，月租 '+PHONE_FEE+' 币；开户送 '+WELCOME+' 币，每存 100 元送 1 币。纯玩梗。'; box.appendChild(q);
    }
  }
  function bindPhone(rebind){
    var u=me(); if(!u){ openModal('login'); return; }
    if(u.fishPhone&&!rebind){ toast('已经绑了 '+u.fishPhone); return; }
    if(rebind&&!confirm('换一个肥鱼号？')) return;
    u.fishPhone='肥鱼-'+(10000000+Math.floor(Math.random()*89999999));
    u.phoneNextCharge=Date.now()+MONTH;
    save(u); render(); toast('绑好了 '+u.fishPhone);
  }
  function unbindPhone(){
    var u=me(); if(!u||!u.fishPhone) return;
    if(!confirm('解绑？扣掉的月租不退。')) return;
    u.fishPhone=null; u.phoneNextCharge=0; save(u); render(); toast('解绑了');
  }
  function chargePhone(){
    var u=me(); if(!u||!u.fishPhone) return;
    var now=Date.now(), due=0, next=u.phoneNextCharge||now+MONTH;
    while(next<=now){ due+=PHONE_FEE; next+=MONTH; }
    if(!due){ if(!u.phoneNextCharge){ u.phoneNextCharge=next; save(u);} return; }
    if(u.coins>=due){ u.coins-=due; u.phoneNextCharge=next; save(u); toast('月租扣了 '+due+' 币'); }
    else { u.coins=0; u.fishPhone=null; u.phoneNextCharge=0; save(u); toast('币不够，解绑了'); }
    render();
  }

  function renderMoney(u){
    var box=$('loanBox'); if(!box) return;
    if(!u){ box.innerHTML='<p class="hint">登录后可借 ¥5,000，7 天后还 ¥5,250。</p>'; return; }
    if(!u.loan){
      box.innerHTML='<p class="hint">额度 ¥5,000 · 7 天 · 到期还 ¥5,250</p>';
      var b=document.createElement('button'); b.className='btn gold full'; b.textContent='借 ¥5,000'; b.style.marginTop='10px';
      b.onclick=function(){ var u2=me(); if(u2.loan){toast('上一笔还没还');return;} u2.loan={due:5250,dueAt:Date.now()+7*86400000}; u2.balance=money(u2.balance+5000); save(u2); render(); toast('¥5,000 到账'); };
      box.appendChild(b); return;
    }
    var left=u.loan.dueAt-Date.now();
    box.innerHTML='<div class="kv"><span>要还</span><b>¥'+fmt(u.loan.due)+'</b></div>'+
      '<div class="kv"><span>到期</span><b>'+dt(u.loan.dueAt)+'</b></div>'+
      '<p class="hint" style="color:'+(left<0?'var(--bad)':'var(--sub)')+'">'+(left<0?'已逾期':'还剩 '+Math.ceil(left/86400000)+' 天')+'</p>';
    var b2=document.createElement('button'); b2.className='btn gold full'; b2.textContent='还款 ¥'+fmt(u.loan.due); b2.style.marginTop='10px';
    b2.onclick=function(){ var u2=me(); if(u2.balance<u2.loan.due){toast('余额不够');return;} u2.balance=money(u2.balance-u2.loan.due); u2.loan=null; save(u2); render(); toast('还清了'); };
    box.appendChild(b2);
  }

  function renderTerms(u){
    var list=$('termList'); if(!list) return;
    if(!u){ list.innerHTML='<p class="hint">登录后能看到存单。</p>'; return; }
    if(!u.deposits.length){ list.innerHTML='<p class="hint" style="margin-top:10px">还没有定期。</p>'; return; }
    list.innerHTML='';
    u.deposits.slice().sort(function(a,b){return a.dueAt-b.dueAt;}).forEach(function(d){
      var t=TERMS[d.termKey]||{label:'定期'};
      var matured=Date.now()>=d.dueAt;
      var interest=money(d.principal*d.rate*d.days/365);
      var div=document.createElement('div'); div.className='kv';
      div.innerHTML='<span>¥'+fmt(d.principal)+' · '+t.label+'<br><span class="hint">'+(matured?'已到期 本息 ¥'+fmt(d.principal+interest):'到期 '+dt(d.dueAt))+'</span></span>';
      var btn=document.createElement('button'); btn.className='btn ghost sm'; btn.textContent='取出';
      btn.onclick=function(){
        var u2=me(), i=-1; u2.deposits.forEach(function(x,k){ if(x.id===d.id) i=k; });
        if(i<0) return;
        var dd=u2.deposits[i], ok=Date.now()>=dd.dueAt;
        var it=ok?money(dd.principal*dd.rate*dd.days/365):0;
        u2.balance=money(u2.balance+dd.principal+it); u2.deposits.splice(i,1); save(u2); render();
        toast(ok?('本息 '+fmt(dd.principal+it)+' 到账'):('没到期，只退本金'));
      };
      div.appendChild(btn); list.appendChild(div);
    });
  }

  /* ---- 汇兑 ---- */
  function buildFxSelect(){
    var sel=$('fxSel'); if(!sel) return;
    if(!sel.options.length){
      CURRENCIES.forEach(function(x){ var o=document.createElement('option'); o.value=x.c; o.textContent=x.n+' · '+x.c; sel.appendChild(o); });
      sel.value=fxCur;
      sel.onchange=function(){ fxCur=this.value; renderFx(); };
    }
  }
  function fxHistory(key, minutes){
    var out=[], now=Math.floor(Date.now()/60000);
    var idx=0; for(var i=0;i<CURRENCIES.length;i++) if(CURRENCIES[i].c===key) idx=i;
    for(var m=minutes; m>=0; m--){
      var t=now-m+idx*7;
      var seed=((t*9301+49297)%233280)/233280;
      out.push(Math.max(0.01, Math.round(CURRENCIES[idx].r*(0.92+seed*0.16)*100)/100));
    }
    return out;
  }
  function drawFxChart(){
    var svg=$('fxChart'); if(!svg) return;
    var vals=fxHistory(fxCur, 30);
    var W2=320,H2=80,pad2=6;
    var mn=Math.min.apply(null,vals), mx=Math.max.apply(null,vals); if(mx===mn) mx=mn+0.01;
    var pts=vals.map(function(v,i){ return [pad2+(W2-pad2*2)*(i/(vals.length-1)), H2-pad2-(H2-pad2*2)*((v-mn)/(mx-mn))]; });
    var d='M'+pts.map(function(q){return q[0].toFixed(1)+' '+q[1].toFixed(1);}).join(' L');
    var up=vals[vals.length-1]>=vals[0];
    var col=up?'#12a06a':'#e2564d';
    svg.innerHTML='<path class="line" d="'+d+'" stroke="'+col+'"/>'+
      '<circle class="dot" cx="'+pts[pts.length-1][0].toFixed(1)+'" cy="'+pts[pts.length-1][1].toFixed(1)+'" r="3.2" stroke="'+col+'"/>'+
      '<text x="4" y="12" font-size="9" fill="#5f7291">30 分钟前</text>'+
      '<text x="316" y="12" font-size="9" fill="#5f7291" text-anchor="end">现在</text>';
  }

  function renderFx(){
    if(!$('fxRate')) return;
    buildFxSelect();
    var rate=rateOf(fxCur);
    $('fxRate').textContent=rate.toFixed(2);
    var u=me();
    $('fxHold').textContent=u?money(u.wallet[fxCur]||0).toFixed(2):'0.00';
    drawFxChart();
    var list=$('fxList');
    if(list) list.innerHTML=CURRENCIES.map(function(x){
      return '<div class="rate"><span>'+x.n+' <span class="hint">'+x.c+'</span></span><b>'+rateOf(x.c).toFixed(2)+'</b></div>';
    }).join('');
  }

  /* ---- 数据 ---- */
  function todayStr(){ var d=new Date(); return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()); }
  function histKey(){ return 'feiyu_hist_'+(session()||'guest'); }
  function pushHist(u){
    if(!u) return;
    try{
      var arr=JSON.parse(localStorage.getItem(histKey())||'[]'); if(!Array.isArray(arr)) arr=[];
      var t=todayStr(), total=totalOf(u), last=arr[arr.length-1];
      if(last&&last.date===t) last.total=total; else arr.push({date:t,total:total});
      localStorage.setItem(histKey(), JSON.stringify(arr.slice(-60)));
    }catch(e){}
  }
  function renderStats(){
    if(!$('sTotal')) return;
    var u=me(), total=totalOf(u);
    var arr=[]; try{ arr=JSON.parse(localStorage.getItem(histKey())||'[]'); }catch(e){}
    var yest=arr.length?(arr[arr.length-1].total):total;
    $('sTotal').textContent=fmt(total);
    $('sYest').textContent=fmt(yest);
    var diff=total-yest, pct=yest>0?diff/yest*100:0;
    var d1=$('dayDelta');
    if(d1){ d1.textContent=(diff>=0?'+':'')+fmt(diff)+' 肥鱼币'; d1.className='big '+(diff>0.005?'up':diff<-0.005?'down':'flat'); }
    var p=$('ringPct');
    if(p){ p.textContent=(pct>=0?'+':'')+pct.toFixed(1)+'%'; p.className=(pct>0.05?'up':pct<-0.05?'down':'flat'); p.style.fontSize='30px'; p.style.fontWeight='750'; }
    var ring=$('ringFg');
    if(ring){ var C=2*Math.PI*52; ring.style.strokeDasharray=C; ring.style.strokeDashoffset=C*(1-Math.min(1,Math.abs(Math.max(-100,Math.min(100,pct)))/100)); ring.style.stroke=pct>0.05?'#12a06a':pct<-0.05?'#e2564d':'#2f6df6'; }
    var tb=$('tblBody');
    if(tb){
      if(!u){ tb.innerHTML='<tr><td colspan="4" class="hint">登录后才有数据</td></tr>'; }
      else{
        var rows=[['银行存款',u.balance,u.balance],['肥鱼币',u.coins,u.coins],['定期存单',money(u.deposits.reduce(function(a,d){return a+d.principal;},0)),0]];
        tb.innerHTML=rows.map(function(r){
          return '<tr><td>'+r[0]+'</td><td>'+fmt(r[1])+'</td><td>'+fmt(r[2])+'</td><td class="flat">—</td></tr>';
        }).join('');
      }
    }
    var sp=$('spark');
    if(sp){
      if(arr.length<2){ sp.innerHTML='<text x="160" y="50" text-anchor="middle" font-size="11" fill="#9aa6b4">攒够两天的数据就有线了</text>'; }
      else{
        var W2=320,H2=90,pad2=6,vals=arr.map(function(x){return Number(x.total)||0;});
        var mn=Math.min.apply(null,vals), mx=Math.max.apply(null,vals); if(mx===mn) mx=mn+1;
        var pts=vals.map(function(v,i){ return [pad2+(W2-pad2*2)*(i/(vals.length-1)), H2-pad2-(H2-pad2*2)*((v-mn)/(mx-mn))]; });
        var d='M'+pts.map(function(q){return q[0].toFixed(1)+' '+q[1].toFixed(1);}).join(' L');
        var upv=vals[vals.length-1]>=vals[0];
        sp.innerHTML='<path class="line" d="'+d+'" stroke="'+(upv?'#12a06a':'#e2564d')+'"/>'+
          '<circle class="dot" cx="'+pts[pts.length-1][0].toFixed(1)+'" cy="'+pts[pts.length-1][1].toFixed(1)+'" r="3.2" stroke="'+(upv?'#12a06a':'#e2564d')+'"/>';
      }
    }
  }

  /* ---- 表单与按钮 ---- */
  function bind(){
    if($('closeBtn')) $('closeBtn').onclick=closeModal;
    if($('mask')) $('mask').onclick=function(e){ if(e.target===this) closeModal(); };
    if($('tabLogin')) $('tabLogin').onclick=function(){ switchTab('login'); };
    if($('tabReg')) $('tabReg').onclick=function(){ switchTab('register'); };
    if($('mask')) $('mask').addEventListener('click',function(e){ if(e.target===$('mask')) closeModal(); });

    if($('loginForm')) $('loginForm').onsubmit=function(e){
      e.preventDefault();
      var n=$('lu').value.trim(), p=$('lp').value, msg=$('loginMsg');
      if(!n){ msg.textContent='先填个用户名'; return; }
      var us=readUsers();
      if(!us[n]){ msg.textContent='没有这个户'; return; }
      if(us[n].password!==hash(p)){ msg.textContent='密码不对'; return; }
      try{ localStorage.setItem(S,n); }catch(e2){}
      closeModal(); render(); chargePhone(); toast('欢迎回来');
    };
    if($('regForm')) $('regForm').onsubmit=function(e){
      e.preventDefault();
      var n=$('ru').value.trim(), p=$('rp').value, p2=$('rp2').value, msg=$('regMsg');
      if(!n||n.length>20){ msg.textContent='用户名 1–20 个字'; return; }
      var us=readUsers();
      if(us[n]){ msg.textContent='这个户名有人用了'; return; }
      if(p.length<4){ msg.textContent='密码至少 4 位'; return; }
      if(p!==p2){ msg.textContent='两次密码不一样'; return; }
      us[n]=norm({password:hash(p),balance:0,coins:WELCOME,loan:null,deposits:[],fishPhone:null,phoneNextCharge:0,wallet:{}});
      writeUsers(us); try{ localStorage.setItem(S,n); }catch(e2){}
      closeModal(); render(); toast('开户成功，送 '+WELCOME+' 枚肥鱼币');
    };

    if($('depBtn')) $('depBtn').onclick=function(){
      var u=me(); if(!u){ openModal('login'); return; }
      var raw=$('depInput').value.trim(), amt=Number(raw);
      if(!raw||!isFinite(amt)||amt<=0){ $('opTip').textContent='填个大于零的数'; $('opTip').className='tip bad'; return; }
      amt=money(amt); var coins=Math.floor(amt/100);
      u.balance=money(u.balance+amt); u.coins+=coins; save(u); pushHist(u);
      $('depInput').value=''; $('opTip').textContent='存好了 '+fmt(amt)+(coins?'，送 '+coins+' 币':''); $('opTip').className='tip good';
      render();
    };
    if($('wdBtn')) $('wdBtn').onclick=function(){
      var u=me(); if(!u){ openModal('login'); return; }
      var raw=$('wdInput').value.trim(), amt=Number(raw);
      if(!raw||!isFinite(amt)||amt<=0){ $('opTip').textContent='填个大于零的数'; $('opTip').className='tip bad'; return; }
      amt=money(amt);
      if(amt>u.balance){ $('opTip').textContent='本行不办透支'; $('opTip').className='tip bad'; return; }
      u.balance=money(u.balance-amt); save(u); pushHist(u);
      $('wdInput').value=''; $('opTip').textContent='取好了 '+fmt(amt); $('opTip').className='tip good'; render();
    };

    document.querySelectorAll('[data-term]').forEach(function(b){
      b.onclick=function(){ term=b.getAttribute('data-term'); toast('选的是 '+(TERMS[term]?TERMS[term].label:term)); };
    });
    if($('termBtn')) $('termBtn').onclick=function(){
      var u=me(); if(!u){ openModal('login'); return; }
      var raw=$('termInput').value.trim(), amt=Number(raw);
      if(!raw||!isFinite(amt)||amt<=0){ $('termTip').textContent='先填个金额'; $('termTip').className='tip bad'; return; }
      amt=money(amt);
      if(amt>u.balance){ $('termTip').textContent='余额不够'; $('termTip').className='tip bad'; return; }
      var t=TERMS[term], now=Date.now();
      u.balance=money(u.balance-amt);
      u.deposits.push({id:'d'+now+Math.floor(Math.random()*999),principal:amt,termKey:term,rate:t.rate,days:t.days,dueAt:now+t.days*86400000});
      save(u); pushHist(u);
      $('termInput').value=''; $('termTip').textContent='存好了，'+t.label+'后见'; $('termTip').className='tip good'; render();
    };

    if($('fxBuy')) $('fxBuy').onclick=function(){
      var u=me(); if(!u){ openModal('login'); return; }
      var raw=$('fxInput').value.trim(), amt=Number(raw);
      if(!raw||!isFinite(amt)||amt<=0){ $('fxTip').textContent='填个大于零的数'; $('fxTip').className='tip bad'; return; }
      amt=money(amt); var rate=rateOf(fxCur);
      if(amt>u.balance){ $('fxTip').textContent='肥鱼币不够'; $('fxTip').className='tip bad'; return; }
      u.balance=money(u.balance-amt); u.wallet[fxCur]=money((u.wallet[fxCur]||0)+amt/rate);
      save(u); pushHist(u); $('fxInput').value='';
      $('fxTip').textContent='买入 '+(amt/rate).toFixed(2)+' '+fxCur; $('fxTip').className='tip good'; render();
    };
    if($('fxSell')) $('fxSell').onclick=function(){
      var u=me(); if(!u){ openModal('login'); return; }
      var raw=$('fxInput').value.trim(), amt=Number(raw);
      if(!raw||!isFinite(amt)||amt<=0){ $('fxTip').textContent='填个大于零的数'; $('fxTip').className='tip bad'; return; }
      amt=money(amt); var rate=rateOf(fxCur);
      if(amt>money(u.wallet[fxCur]||0)){ $('fxTip').textContent='这个币不够'; $('fxTip').className='tip bad'; return; }
      u.wallet[fxCur]=money((u.wallet[fxCur]||0)-amt); u.balance=money(u.balance+amt*rate);
      save(u); pushHist(u); $('fxInput').value='';
      $('fxTip').textContent='卖出得 '+fmt(amt*rate); $('fxTip').className='tip good'; render();
    };

    if($('ticketBtn')) $('ticketBtn').onclick=function(){
      if(!me()){ openModal('login'); return; }
      var n=1+Math.floor(Math.random()*99), w=1+Math.floor(Math.random()*4);
      toast('请 A'+(n<10?'00'+n:n<100?'0'+n:n)+' 号到 '+w+' 号窗口');
    };
    if($('svcDep')) $('svcDep').onclick=function(){ if(!me()){ openModal('login'); return; } location.href='money.html'; };
    if($('svcWd')) $('svcWd').onclick=function(){ if(!me()){ openModal('login'); return; } toast('这个业务确实办不了'); };
  }

  document.addEventListener('DOMContentLoaded', function(){
    bind(); render();
    if(me()){ chargePhone(); pushHist(me()); }
    setInterval(renderFx, 5000);
  });
})();
