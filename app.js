"use strict";
(function(){
  // ===== Konfiguration =====
  var SOLL_WOCHE=40, URLAUB_JAHR=30, BACKUP_TAGE=7, SCHEMA=5;
  var KZ='kanzlei_zeit_v5', KA='kanzlei_abw_v5', KM='kanzlei_me_v5',
      KB='kanzlei_backup_v5', KBD='kanzlei_bdismiss_v5', KT='kanzlei_timer_v5';

  var KATS=[
    {id:'fibu', n:'Finanzbuchhaltung', c:'#5b8def'},
    {id:'lohn', n:'Lohnbuchhaltung', c:'#3ecf8e'},
    {id:'abschluss', n:'Jahresabschluss', c:'#a98bf0'},
    {id:'steuer', n:'Steuererklärung', c:'#f5b455'},
    {id:'ustva', n:'USt-Voranmeldung', c:'#48c9c9'},
    {id:'beratung', n:'Beratung / Korrespondenz', c:'#f06a6a'},
    {id:'fristen', n:'Mahnwesen / Fristen', c:'#e07ab8'},
    {id:'pruefung', n:'Betriebsprüfung', c:'#8a9bb8'},
    {id:'intern', n:'Interne Tätigkeit', c:'#6bc97a'},
    {id:'sonst', n:'Sonstiges', c:'#9fb0d0'}
  ];
  function katById(id){for(var i=0;i<KATS.length;i++)if(KATS[i].id===id)return KATS[i];return null;}

  // ===== Speicher-Sicherheit =====
  var storageOK=true;
  function lsGet(k,def){try{var v=localStorage.getItem(k);return v==null?def:JSON.parse(v);}catch(e){return def;}}
  function lsSet(k,val){try{localStorage.setItem(k,JSON.stringify(val));return true;}
    catch(e){storageOK=false;warnStore('Speichern fehlgeschlagen – Speicher voll oder blockiert. Bitte Sicherung (JSON) exportieren!');return false;}}
  function testStorage(){try{localStorage.setItem('__t','1');localStorage.removeItem('__t');}
    catch(e){storageOK=false;warnStore('Dieser Browser/Modus speichert nicht dauerhaft (z. B. privates Fenster). Daten gehen verloren.');}}
  function warnStore(t){var b=$('w3');if(b){b.className='msg err';b.textContent='⚠ '+t;}go('sync');}

  var zeit=lsGet(KZ,[]), abw=lsGet(KA,[]);
  if(!Array.isArray(zeit))zeit=[]; if(!Array.isArray(abw))abw=[];

  // ===== Helfer =====
  function $(id){return document.getElementById(id);}
  function pad(n){return(n<10?'0':'')+n;}
  function iso(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());}
  function todayStr(){return iso(new Date());}
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){
    return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function fmtD(d){if(!d||!/^\d{4}-\d{2}-\d{2}$/.test(d))return esc(d);var p=d.split('-');return p[2]+'.'+p[1]+'.'+p[0];}
  function fmtStamp(ts){if(!ts)return'';var d=new Date(ts);if(isNaN(d))return'';
    return pad(d.getDate())+'.'+pad(d.getMonth()+1)+'. '+pad(d.getHours())+':'+pad(d.getMinutes());}
  function validDate(s){return/^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(new Date(s).getTime());}
  function validTime(s){return/^\d{2}:\d{2}$/.test(s);}
  function dur(v,b){if(!validTime(v)||!validTime(b))return 0;var a=v.split(':'),c=b.split(':');
    var m=(+c[0]*60+ +c[1])-(+a[0]*60+ +a[1]);if(m<0)m+=1440;return m;}
  function fmtDur(m){var s=m<0?'-':'';m=Math.abs(m);var h=Math.floor(m/60),x=Math.round(m%60);
    return s+(h>0?h+'h ':'')+(x>0?x+'min':(h>0?'':'0min'));}
  function fmtHM(m){var s=m<0?'-':'';m=Math.abs(m);return s+pad(Math.floor(m/60))+':'+pad(Math.round(m%60));}
  function mondayOf(s){var d=new Date(s+'T00:00:00');var w=(d.getDay()+6)%7;d.setDate(d.getDate()-w);return iso(d);}
  function addDays(s,n){var d=new Date(s+'T00:00:00');d.setDate(d.getDate()+n);return iso(d);}
  function workdays(v,b){var s=new Date(v+'T00:00:00'),e=new Date(b+'T00:00:00'),n=0;if(e<s)return 0;
    var d=new Date(s);while(d<=e){var w=d.getDay();if(w!==0&&w!==6)n++;d.setDate(d.getDate()+1);}return n;}
  function meName(){var v=($('me').value||'').trim();return v||'(ohne Name)';}
  function initials(n){n=n.trim();if(!n||n==='(ohne Name)')return'–';var p=n.split(/\s+/);
    return(p[0][0]+(p[1]?p[1][0]:'')).toUpperCase();}
  function sortZ(a){return a.slice().sort(function(x,y){return(y.datum+y.von).localeCompare(x.datum+x.von);});}
  function msg(el,t,cls){var e=$(el);e.className='msg '+(cls||'');e.textContent=t||'';}

  window.setMe=function(){lsSet(KM,($('me').value||'').trim());$('avatar').textContent=initials(meName());};

  // ===== Navigation =====
  var idCounter=0;
  function genId(){return Date.now()*1000+(idCounter++%1000);}
  window.go=function(v){
    ['dashboard','erfassen','journal','abwesenheit','sync'].forEach(function(x){
      $('v-'+x).classList.toggle('active',x===v);
    });
    var btns=document.querySelectorAll('#tabs button');
    for(var i=0;i<btns.length;i++)btns[i].classList.toggle('active',btns[i].getAttribute('data-v')===v);
    if(v==='dashboard')renderDashboard();
    if(v==='journal')renderJournal();
    if(v==='abwesenheit')renderAbw();
    if(v==='sync')renderBackupStatus();
    window.scrollTo({top:0,behavior:'smooth'});
  };

  // ===== Live-Timer =====
  var timer=lsGet(KT,null); // {start, taet}
  var tick=null;
  function timerElapsed(){return timer?Math.floor((Date.now()-timer.start)/1000):0;}
  function renderTimer(){
    var s=timerElapsed();
    $('timerDisp').textContent=pad(Math.floor(s/3600))+':'+pad(Math.floor(s/60)%60)+':'+pad(s%60);
    var ic=$('timerIcon'),btn=$('timerToggle');
    if(timer){
      ic.innerHTML='<rect x="6" y="5" width="4" height="14"/><rect x="14" y="5" width="4" height="14"/>';
      btn.className='tbtn stop';$('timerSub').textContent='Läuft seit '+fmtStamp(timer.start);
      if($('timerTaet')!==document.activeElement&&timer.taet)$('timerTaet').value=timer.taet;
    }else{
      ic.innerHTML='<path d="M8 5v14l11-7z"/>';
      btn.className='tbtn start';$('timerSub').textContent='Bereit zum Starten';
    }
  }
  window.toggleTimer=function(){
    if(timer){
      // Stoppen -> als Eintrag speichern
      var startD=new Date(timer.start), endD=new Date();
      var secs=Math.floor((endD-startD)/1000);
      if(secs<30){if(!confirm('Weniger als 30 Sekunden – trotzdem speichern?')){return;}}
      var taet=($('timerTaet').value||'').trim()||timer.taet||'(ohne Bezeichnung)';
      var e={id:genId(),datum:iso(startD),von:pad(startD.getHours())+':'+pad(startD.getMinutes()),
        bis:pad(endD.getHours())+':'+pad(endD.getMinutes()),taet:taet,kat:'',erfasst:Date.now()};
      // Falls über Mitternacht oder >0: speichern
      zeit.push(e);lsSet(KZ,zeit);
      timer=null;lsSet(KT,null);$('timerTaet').value='';
      renderTimer();renderRecent();
      msg('w1','Timer gestoppt und als Eintrag gespeichert ('+fmtDur(dur(e.von,e.bis))+').','ok');
    }else{
      timer={start:Date.now(),taet:($('timerTaet').value||'').trim()};
      lsSet(KT,timer);renderTimer();
    }
  };
  window.resetTimer=function(){
    if(timer&&!confirm('Laufenden Timer verwerfen (ohne Speichern)?'))return;
    timer=null;lsSet(KT,null);$('timerTaet').value='';renderTimer();
  };
  tick=setInterval(function(){if(timer)renderTimer();},1000);

  // ===== Zeiteinträge =====
  var editingZ=null;
  window.addZeit=function(){
    var datum=$('datum').value,von=$('von').value,bis=$('bis').value,
        taet=($('taet').value||'').trim(),kat=$('kat').value;
    if(!validDate(datum)){msg('w1','Bitte ein gültiges Datum wählen.','err');return;}
    if(!validTime(von)||!validTime(bis)){msg('w1','Bitte gültige Uhrzeiten angeben.','err');return;}
    if(!taet){msg('w1','Bitte eine Tätigkeit angeben.','err');return;}
    if(von===bis){msg('w1','Von- und Bis-Zeit dürfen nicht identisch sein.','err');return;}
    var overlap=zeit.some(function(e){if(e.datum!==datum||(editingZ&&e.id===editingZ))return false;return von<e.bis&&bis>e.von;});
    if(editingZ){
      var it=zeit.filter(function(e){return e.id===editingZ;})[0];
      if(it){it.datum=datum;it.von=von;it.bis=bis;it.taet=taet;it.kat=kat;it.geaendert=Date.now();}
      editingZ=null;$('btnZeit').textContent='Eintrag speichern';
    }else{
      zeit.push({id:genId(),datum:datum,von:von,bis:bis,taet:taet,kat:kat,erfasst:Date.now()});
    }
    if(!lsSet(KZ,zeit))return;
    $('von').value='';$('bis').value='';$('taet').value='';
    msg('w1',overlap?'Gespeichert. Hinweis: zeitliche Überschneidung mit anderem Eintrag.':'Gespeichert.',overlap?'warn':'ok');
    renderRecent();
  };
  window.editZeit=function(id){
    var it=zeit.filter(function(e){return e.id===id;})[0];if(!it)return;
    go('erfassen');
    $('datum').value=it.datum;$('von').value=it.von;$('bis').value=it.bis;$('taet').value=it.taet;$('kat').value=it.kat||'';
    editingZ=id;$('btnZeit').textContent='Änderung speichern';
    msg('w1','Eintrag wird bearbeitet – Felder anpassen und speichern.','warn');
  };
  window.delZeit=function(id){
    if(!confirm('Diesen Zeiteintrag wirklich löschen?'))return;
    zeit=zeit.filter(function(e){return e.id!==id;});lsSet(KZ,zeit);
    if(editingZ===id){editingZ=null;$('btnZeit').textContent='Eintrag speichern';}
    renderRecent();renderJournal();
  };

  var ICON_EDIT='<svg viewBox="0 0 24 24"><path d="M11 4H4v16h16v-7"/><path d="M18.5 2.5a2.1 2.1 0 0 1 3 3L12 15l-4 1 1-4z"/></svg>';
  var ICON_DEL='<svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>';
  function rowZeit(e){
    var k=katById(e.kat);
    var katCell=k?'<span class="cat-badge" style="background:'+k.c+'22;color:'+k.c+'">'+esc(k.n)+'</span>':'<span class="stamp">–</span>';
    var changed=e.geaendert?'<br><span class="stamp">ber. '+fmtStamp(e.geaendert)+'</span>':'';
    return '<tr><td>'+fmtD(e.datum)+'</td><td>'+esc(e.von)+'–'+esc(e.bis)+'</td>'+
      '<td><span class="dur-badge">'+fmtDur(dur(e.von,e.bis))+'</span></td>'+
      '<td>'+esc(e.taet)+'</td><td>'+katCell+'</td>'+
      '<td class="stamp">'+fmtStamp(e.erfasst)+changed+'</td>'+
      '<td style="white-space:nowrap"><button class="act edit" title="Bearbeiten" onclick="editZeit('+e.id+')">'+ICON_EDIT+'</button>'+
      '<button class="act del" title="Löschen" onclick="delZeit('+e.id+')">'+ICON_DEL+'</button></td></tr>';
  }
  function renderRecent(){
    var rows=sortZ(zeit).slice(0,10);
    $('recentEmpty').style.display=rows.length?'none':'block';
    $('tbRecent').innerHTML=rows.map(rowZeit).join('');
    checkReminder();
  }

  // ===== Journal =====
  window.jReset=function(){$('jVon').value='';$('jBis').value='';$('jSuche').value='';renderJournal();};
  window.renderJournal=function(){
    var fV=$('jVon').value,fB=$('jBis').value,fS=($('jSuche').value||'').toLowerCase();
    var rows=sortZ(zeit).filter(function(e){
      if(fV&&e.datum<fV)return false;if(fB&&e.datum>fB)return false;
      if(fS&&e.taet.toLowerCase().indexOf(fS)<0)return false;return true;});
    $('journalEmpty').style.display=rows.length?'none':'block';
    var total=0,days={};rows.forEach(function(e){total+=dur(e.von,e.bis);days[e.datum]=1;});
    $('jStats').innerHTML=rows.length?
      tile('blue','clock',rows.length,'Einträge')+
      tile('green','sum',fmtDur(total),'Gesamtzeit')+
      tile('purple','cal',Object.keys(days).length,'Arbeitstage'):'';
    $('tbJournal').innerHTML=rows.map(rowZeit).join('');
  };

  // ===== Abwesenheit =====
  var editingA=null;
  window.addAbw=function(){
    var art=$('aArt').value,von=$('aVon').value,bis=$('aBis').value,notiz=($('aNotiz').value||'').trim();
    if(!validDate(von)||!validDate(bis)){msg('w2','Bitte gültige Daten wählen.','err');return;}
    if(bis<von){msg('w2','Enddatum liegt vor Startdatum.','err');return;}
    if(editingA){
      var it=abw.filter(function(e){return e.id===editingA;})[0];
      if(it){it.art=art;it.von=von;it.bis=bis;it.notiz=notiz;it.geaendert=Date.now();}
      editingA=null;$('btnAbw').textContent='Speichern';
    }else{abw.push({id:genId(),art:art,von:von,bis:bis,notiz:notiz,erfasst:Date.now()});}
    if(!lsSet(KA,abw))return;
    $('aNotiz').value='';msg('w2','Gespeichert.','ok');renderAbw();
  };
  window.editAbw=function(id){var it=abw.filter(function(e){return e.id===id;})[0];if(!it)return;
    $('aArt').value=it.art;$('aVon').value=it.von;$('aBis').value=it.bis;$('aNotiz').value=it.notiz;
    editingA=id;$('btnAbw').textContent='Änderung speichern';msg('w2','Eintrag wird bearbeitet.','warn');};
  window.delAbw=function(id){if(!confirm('Diesen Eintrag wirklich löschen?'))return;
    abw=abw.filter(function(e){return e.id!==id;});lsSet(KA,abw);
    if(editingA===id){editingA=null;$('btnAbw').textContent='Speichern';}renderAbw();};
  function renderAbw(){
    var rows=abw.slice().sort(function(x,y){return y.von.localeCompare(x.von);});
    $('abwEmpty').style.display=rows.length?'none':'block';
    var yr=new Date().getFullYear(),u=0,k=0;
    abw.forEach(function(e){if(String(e.von).slice(0,4)==String(yr)){var t=workdays(e.von,e.bis);if(e.art==='u')u+=t;else k+=t;}});
    var rest=URLAUB_JAHR-u;
    $('aStats').innerHTML=
      tile('blue','cal',u,'Urlaub genommen '+yr)+
      tile(rest>=0?'green':'red','sun',rest,'Resturlaub (von '+URLAUB_JAHR+')')+
      tile('red','med',k,'Krankheitstage '+yr);
    $('tbAbw').innerHTML=rows.map(function(e){
      var t=workdays(e.von,e.bis);
      var lbl=e.art==='u'?'<span class="pill u">Urlaub</span>':'<span class="pill k">Krankheit</span>';
      var zr=e.von===e.bis?fmtD(e.von):fmtD(e.von)+' – '+fmtD(e.bis);
      return '<tr><td>'+lbl+'</td><td>'+zr+'</td><td>'+t+' '+(t===1?'Tag':'Tage')+'</td><td>'+esc(e.notiz)+'</td>'+
        '<td style="white-space:nowrap"><button class="act edit" onclick="editAbw('+e.id+')">'+ICON_EDIT+'</button>'+
        '<button class="act del" onclick="delAbw('+e.id+')">'+ICON_DEL+'</button></td></tr>';
    }).join('');
  }

  // ===== Dashboard =====
  var TILE_ICONS={
    clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    sum:'<path d="M4 4h16L10 12l10 8H4"/>',
    cal:'<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4"/>',
    sun:'<circle cx="12" cy="12" r="5"/><path d="M12 1v3M12 20v3M4 12H1M23 12h-3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
    med:'<path d="M19 8h-4V4H9v4H5v6h4v6h6v-6h4z"/>',
    trend:'<path d="M3 17l6-6 4 4 7-8"/><path d="M21 7h-4M21 7v4"/>',
    fire:'<path d="M12 2c2 4-2 5 0 9 1-1 2-3 2-3s3 3 3 6a5 5 0 0 1-10 0c0-3 3-5 5-12z"/>'
  };
  function tile(color,icon,val,label,delta){
    return '<div class="tile"><div class="ic '+color+'"><svg viewBox="0 0 24 24">'+(TILE_ICONS[icon]||'')+'</svg></div>'+
      '<div class="v">'+val+'</div><div class="l">'+label+'</div>'+(delta||'')+'</div>';
  }
  function renderDashboard(){
    var mon=mondayOf(todayStr()),sun=addDays(mon,6);
    var weekMin=0,monthMin=0,todayMin=0,allMin=0;
    var monStart=todayStr().slice(0,7)+'-01';
    zeit.forEach(function(e){
      var d=dur(e.von,e.bis);allMin+=d;
      if(e.datum>=mon&&e.datum<=sun)weekMin+=d;
      if(e.datum>=monStart)monthMin+=d;
      if(e.datum===todayStr())todayMin+=d;
    });
    var soll=SOLL_WOCHE*60,diff=weekMin-soll;
    var diffHtml='<div class="delta" style="color:'+(diff>=0?'var(--green)':'var(--amber)')+'">'+
      (diff>=0?'+':'')+fmtDur(diff)+' ggü. Soll</div>';
    // Streak: aufeinanderfolgende Tage mit Erfassung
    var streak=calcStreak();
    $('tiles').innerHTML=
      tile('green','clock',fmtDur(todayMin),'Heute erfasst')+
      tile('blue','sum',fmtDur(weekMin),'Diese Woche',diffHtml)+
      tile('purple','trend',fmtDur(monthMin),'Diesen Monat')+
      tile('amber','fire',streak+(streak===1?' Tag':' Tage'),'Erfassungs-Streak');

    // Ring
    var pct=soll>0?Math.min(100,Math.round(weekMin/soll*100)):0;
    var r=54,circ=2*Math.PI*r,off=circ*(1-pct/100);
    var col=pct>=100?'var(--green)':'var(--accent)';
    $('ring').innerHTML='<svg width="130" height="130" viewBox="0 0 130 130">'+
      '<circle cx="65" cy="65" r="'+r+'" stroke="var(--line)" stroke-width="11" fill="none"/>'+
      '<circle cx="65" cy="65" r="'+r+'" stroke="'+col+'" stroke-width="11" fill="none" stroke-linecap="round" '+
      'stroke-dasharray="'+circ+'" stroke-dashoffset="'+off+'" style="transition:stroke-dashoffset .7s cubic-bezier(.2,.8,.2,1)"/></svg>'+
      '<div class="pct"><b>'+pct+'%</b><span>erreicht</span></div>';
    $('ringinfo').innerHTML=
      '<div class="line"><span>Soll / Woche</span><b>'+fmtDur(soll)+'</b></div>'+
      '<div class="line"><span>Ist erfasst</span><b>'+fmtDur(weekMin)+'</b></div>'+
      '<div class="line"><span>Differenz</span><b style="color:'+(diff>=0?'var(--green)':'var(--amber)')+'">'+(diff>=0?'+':'')+fmtDur(diff)+'</b></div>';

    // Wochen-Chart
    var labels=['Mo','Di','Mi','Do','Fr','Sa','So'],maxMin=1;
    var dayMin=[];
    for(var i=0;i<7;i++){var ds=addDays(mon,i),sum=0;
      zeit.forEach(function(e){if(e.datum===ds)sum+=dur(e.von,e.bis);});
      dayMin.push(sum);if(sum>maxMin)maxMin=sum;}
    var maxScale=Math.max(maxMin,soll/5);
    $('weekChart').innerHTML=dayMin.map(function(m,i){
      var h=Math.round(m/maxScale*130);
      var isToday=addDays(mon,i)===todayStr();
      return '<div class="col"><div class="bar'+(isToday?' today':'')+'" style="height:'+h+'px" data-v="'+fmtDur(m)+'"></div>'+
        '<div class="lbl">'+labels[i]+'</div></div>';
    }).join('');

    // Kategorie-Verteilung 30 Tage
    var since=addDays(todayStr(),-30),catMin={},catTotal=0;
    zeit.forEach(function(e){if(e.datum>=since){var d=dur(e.von,e.bis);var key=e.kat||'sonst';
      catMin[key]=(catMin[key]||0)+d;catTotal+=d;}});
    var arr=Object.keys(catMin).map(function(k){return{k:k,m:catMin[k]};}).sort(function(a,b){return b.m-a.m;});
    if(!arr.length){$('catBreakdown').innerHTML='<div class="empty" style="padding:20px"><div>Noch keine kategorisierten Einträge in den letzten 30 Tagen.</div></div>';}
    else{$('catBreakdown').innerHTML=arr.map(function(o){
      var k=katById(o.k)||{n:'Sonstiges',c:'#9fb0d0'};
      var pc=catTotal>0?Math.round(o.m/catTotal*100):0;
      return '<div class="catrow"><span class="dot" style="background:'+k.c+'"></span>'+
        '<span class="nm">'+esc(k.n)+'</span>'+
        '<span class="track"><span class="fill" style="width:'+pc+'%;background:'+k.c+'"></span></span>'+
        '<span class="vv">'+fmtDur(o.m)+'</span></div>';
    }).join('');}
  }
  function calcStreak(){
    if(!zeit.length)return 0;
    var days={};zeit.forEach(function(e){days[e.datum]=1;});
    var streak=0,d=todayStr();
    if(!days[d])d=addDays(d,-1); // heute optional
    while(days[d]){streak++;d=addDays(d,-1);}
    return streak;
  }

  // ===== Backup-Erinnerung =====
  function daysBetween(a,b){return Math.round((new Date(b+'T00:00:00')-new Date(a+'T00:00:00'))/86400000);}
  function checkReminder(){
    var box=$('reminder');if(!box)return;
    if(zeit.length===0&&abw.length===0){box.style.display='none';return;}
    if(lsGet(KBD,'')===todayStr()){box.style.display='none';return;}
    var last=lsGet(KB,''),show=false,text='';
    if(!last||!validDate(last)){text='<b>Noch keine Sicherung erstellt.</b> Bitte JSON-Sicherung exportieren und im SharePoint-Ordner ablegen.';show=true;}
    else{var diff=daysBetween(last,todayStr());if(diff>=BACKUP_TAGE){text='<b>Letzte Sicherung vor '+diff+' Tagen.</b> Mindestens wöchentlich sichern wird empfohlen.';show=true;}}
    if(show){$('reminderText').innerHTML='⏷ '+text;box.style.display='flex';}else box.style.display='none';
  }
  window.dismissReminder=function(){lsSet(KBD,todayStr());checkReminder();};
  function renderBackupStatus(){
    var last=lsGet(KB,'');
    var s=$('backupStatus');if(!s)return;
    if(!last||!validDate(last))s.innerHTML='<b style="color:var(--amber)">Noch keine Sicherung erstellt.</b> Erste Sicherung jetzt anlegen.';
    else{var diff=daysBetween(last,todayStr());
      s.innerHTML='Letzte Sicherung: <b>'+fmtD(last)+'</b> ('+(diff===0?'heute':diff+' Tage her')+'). '+
        (diff>=BACKUP_TAGE?'<b style="color:var(--amber)">Eine neue Sicherung wird empfohlen.</b>':'<b style="color:var(--green)">Aktuell.</b>');}
  }

  // ===== Exporte =====
  function dl(blob,name){var a=document.createElement('a');var url=URL.createObjectURL(blob);
    a.href=url;a.download=name;document.body.appendChild(a);a.click();
    setTimeout(function(){document.body.removeChild(a);URL.revokeObjectURL(url);},100);}
  function slug(s){return String(s).replace(/[^a-zA-Z0-9]+/g,'_').replace(/^_|_$/g,'')||'mitarbeiter';}
  function katName(id){var k=katById(id);return k?k.n:'';}

  window.exportCSV=function(){
    var rows=sortZ(zeit);if(!rows.length){alert('Keine Zeiteinträge vorhanden.');return;}
    var L=['Mitarbeiter;Datum;Von;Bis;Stunden;Kategorie;Taetigkeit;Erfasst_am'];
    rows.forEach(function(e){L.push([meName(),e.datum,e.von,e.bis,(dur(e.von,e.bis)/60).toFixed(2).replace('.',','),
      katName(e.kat),e.taet,fmtStamp(e.erfasst)].map(function(v){return '"'+String(v==null?'':v).replace(/"/g,'""')+'"';}).join(';'));});
    dl(new Blob(['\ufeff'+L.join('\r\n')],{type:'text/csv;charset=utf-8'}),'zeiten_'+slug(meName())+'_'+todayStr()+'.csv');
  };
  window.exportJSON=function(){
    var data={app:'Kanzlei-Zeiterfassung',schema:SCHEMA,mitarbeiter:meName(),exportiert:new Date().toISOString(),zeit:zeit,abw:abw};
    dl(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),'sicherung_'+slug(meName())+'_'+todayStr()+'.json');
    lsSet(KB,todayStr());lsSet(KBD,'');checkReminder();renderBackupStatus();
  };
  window.importJSON=function(ev){
    var f=ev.target.files&&ev.target.files[0];if(!f)return;
    if(f.size>5*1024*1024){msg('w3','Datei zu groß – vermutlich keine gültige Sicherung.','err');ev.target.value='';return;}
    var r=new FileReader();
    r.onload=function(){try{var d=JSON.parse(r.result);
      if(!d||(!Array.isArray(d.zeit)&&!Array.isArray(d.abw)))throw 0;
      if(!confirm('Achtung: Vorhandene Daten werden ERSETZT. Fortfahren?')){ev.target.value='';return;}
      zeit=Array.isArray(d.zeit)?d.zeit:[];abw=Array.isArray(d.abw)?d.abw:[];
      if(d.mitarbeiter&&d.mitarbeiter!=='(ohne Name)'){$('me').value=d.mitarbeiter;setMe();}
      lsSet(KZ,zeit);lsSet(KA,abw);renderRecent();renderJournal();renderAbw();renderDashboard();
      msg('w3','Import erfolgreich.','ok');
    }catch(e){msg('w3','Datei konnte nicht gelesen werden – keine gültige Sicherung.','err');}ev.target.value='';};
    r.onerror=function(){msg('w3','Datei konnte nicht gelesen werden.','err');ev.target.value='';};
    r.readAsText(f);
  };
  window.wipe=function(){
    if(!confirm('Wirklich ALLE Daten löschen? Bitte zuvor Sicherung exportieren!'))return;
    if(!confirm('Letzte Bestätigung: alle Zeit- und Abwesenheitsdaten unwiderruflich entfernen?'))return;
    zeit=[];abw=[];lsSet(KZ,zeit);lsSet(KA,abw);editingZ=editingA=null;
    $('btnZeit').textContent='Eintrag speichern';$('btnAbw').textContent='Speichern';
    renderRecent();renderJournal();renderAbw();renderDashboard();msg('w3','Alle Daten wurden gelöscht.','warn');
  };

  // ===== XLSX (ohne Bibliothek) =====
  window.exportXLSX=function(){
    try{
      var sheets=[
        {name:'Zeiten',head:['Mitarbeiter','Datum','Von','Bis','Stunden','Kategorie','Taetigkeit','Erfasst am'],
         rows:sortZ(zeit).map(function(e){return [meName(),e.datum,e.von,e.bis,+(dur(e.von,e.bis)/60).toFixed(2),katName(e.kat),e.taet,fmtStamp(e.erfasst)];})},
        {name:'Urlaub_Krankheit',head:['Mitarbeiter','Art','Von','Bis','Werktage','Notiz'],
         rows:abw.slice().sort(function(x,y){return y.von.localeCompare(x.von);}).map(function(e){
           return [meName(),e.art==='u'?'Urlaub':'Krankheit',e.von,e.bis,workdays(e.von,e.bis),e.notiz];})}
      ];
      dl(buildXlsx(sheets),'zeiterfassung_'+slug(meName())+'_'+todayStr()+'.xlsx');
    }catch(e){alert('Excel-Export fehlgeschlagen. Bitte CSV nutzen.');}
  };
  function xmlEsc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){
    return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c];});}
  function colRef(c){var s='';c++;while(c>0){var m=(c-1)%26;s=String.fromCharCode(65+m)+s;c=(c-m-1)/26;}return s;}
  function sheetXml(sh){
    var x='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>';
    var all=[sh.head].concat(sh.rows);
    for(var r=0;r<all.length;r++){x+='<row r="'+(r+1)+'">';
      for(var c=0;c<all[r].length;c++){var v=all[r][c],ref=colRef(c)+(r+1);
        if(typeof v==='number'&&isFinite(v))x+='<c r="'+ref+'"><v>'+v+'</v></c>';
        else x+='<c r="'+ref+'" t="inlineStr"><is><t xml:space="preserve">'+xmlEsc(v)+'</t></is></c>';}
      x+='</row>';}
    return x+'</sheetData></worksheet>';
  }
  function buildXlsx(sheets){
    var files={};
    files['[Content_Types].xml']='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'+sheets.map(function(s,i){return '<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';}).join('')+'</Types>';
    files['_rels/.rels']='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>';
    files['xl/workbook.xml']='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'+sheets.map(function(s,i){return '<sheet name="'+xmlEsc(s.name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>';}).join('')+'</sheets></workbook>';
    files['xl/_rels/workbook.xml.rels']='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+sheets.map(function(s,i){return '<Relationship Id="rId'+(i+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>';}).join('')+'</Relationships>';
    sheets.forEach(function(s,i){files['xl/worksheets/sheet'+(i+1)+'.xml']=sheetXml(s);});
    return zipStore(files);
  }
  var crcTable=(function(){var t=[];for(var n=0;n<256;n++){var c=n;for(var k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
  function crc32(b){var c=0xFFFFFFFF;for(var i=0;i<b.length;i++)c=crcTable[(c^b[i])&0xFF]^(c>>>8);return(c^0xFFFFFFFF)>>>0;}
  function strBytes(s){return new TextEncoder().encode(s);}
  function zipStore(files){
    var chunks=[],central=[],offset=0;
    function u16(n){return[n&255,(n>>8)&255];}function u32(n){return[n&255,(n>>8)&255,(n>>16)&255,(n>>24)&255];}
    var names=Object.keys(files);
    names.forEach(function(name){var nameB=strBytes(name),data=strBytes(files[name]),crc=crc32(data);
      var local=[].concat(u32(0x04034b50),u16(20),u16(0),u16(0),u16(0),u16(0),u32(crc),u32(data.length),u32(data.length),u16(nameB.length),u16(0));
      chunks.push(new Uint8Array(local));chunks.push(nameB);chunks.push(data);
      var cen=[].concat(u32(0x02014b50),u16(20),u16(20),u16(0),u16(0),u16(0),u16(0),u32(crc),u32(data.length),u32(data.length),u16(nameB.length),u16(0),u16(0),u16(0),u16(0),u32(0),u32(offset));
      central.push({head:new Uint8Array(cen),name:nameB});offset+=local.length+nameB.length+data.length;});
    var cenStart=offset,cenSize=0;
    central.forEach(function(c){chunks.push(c.head);chunks.push(c.name);cenSize+=c.head.length+c.name.length;});
    chunks.push(new Uint8Array([].concat(u32(0x06054b50),u16(0),u16(0),u16(names.length),u16(names.length),u32(cenSize),u32(cenStart),u16(0))));
    return new Blob(chunks,{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  }

  // ===== PWA Install + Service Worker =====
  var deferredPrompt=null;
  window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();deferredPrompt=e;$('installBar').style.display='flex';});
  var ib=$('installBtn');if(ib)ib.onclick=function(){if(!deferredPrompt)return;deferredPrompt.prompt();
    deferredPrompt.userChoice.then(function(){deferredPrompt=null;$('installBar').style.display='none';});};
  window.addEventListener('appinstalled',function(){$('installBar').style.display='none';});
  if('serviceWorker' in navigator){window.addEventListener('load',function(){
    navigator.serviceWorker.register('sw.js').catch(function(){});});}

  // ===== Kategorie-Select befüllen =====
  (function(){var sel=$('kat');var o='<option value="">— Kategorie —</option>';
    KATS.forEach(function(k){o+='<option value="'+k.id+'">'+k.n+'</option>';});sel.innerHTML=o;})();

  // ===== Init =====
  $('me').value=lsGet(KM,'')||'';$('avatar').textContent=initials(meName());
  $('datum').value=todayStr();$('aVon').value=todayStr();$('aBis').value=todayStr();
  testStorage();renderTimer();renderRecent();renderDashboard();checkReminder();
})();
