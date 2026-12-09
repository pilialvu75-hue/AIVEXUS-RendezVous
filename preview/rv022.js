/* RendezVous 0.2.2 UI preview. Fictional data only. */
(() => {
  const el=document.getElementById('view');
  const oldBook=book, oldAgenda=agenda, oldSettings=settings, oldEntry=entry, oldDocs=docs;
  const fmt=(y,m,d)=>[y,String(m+1).padStart(2,'0'),String(d).padStart(2,'0')].join('-');
  const getProfile=()=>db.profile||null;
  const emailOK=s=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
  const clean=s=>String(s??'').trim();
  function monthView(admin){
    let [y,m]=date.split('-').map(Number);m--;
    const first=new Date(y,m,1,12), offset=(first.getDay()+6)%7;
    const last=new Date(y,m+1,0,12).getDate();
    const t=db.types.find(x=>x.id===kind)||db.types[0];
    const days=Array.from({length:offset},()=>'<span></span>');
    for(let d=1;d<=last;d++){
      const key=fmt(y,m,d), closed=key<dateNow()||!db.days.includes(new Date(y,m,d,12).getDay());
      const n=db.appointments.filter(a=>a.date===key&&a.status!=='cancelled').length;
      const free=Core.slots(db,key,t.duration,editing).length>0;
      const state=admin?(n?'rv-busy':closed?'rv-closed':'rv-free'):(closed?'rv-closed':free?'rv-free':'rv-full');
      const label=key+(admin?' : '+n+' rendez-vous':closed?' : fermé':free?' : disponible':' : complet');
      days.push('<button class="rv-day '+state+(key===date?' rv-selected':'')+'" aria-label="'+E(label)+'" '+(!admin&&(closed||!free)?'disabled':'')+' data-day="'+key+'">'+d+(admin&&n?'<small>'+n+' RDV</small>':'')+'</button>');
    }
    const title=new Intl.DateTimeFormat('fr-FR',{month:'long',year:'numeric'}).format(first);
    const box=document.createElement('section');box.className='card rv-month';
    box.innerHTML='<div class="rv-heading"><button class="secondary" data-month="-1" aria-label="Mois précédent">‹</button><strong>'+E(title)+'</strong><button class="secondary" data-month="1" aria-label="Mois suivant">›</button></div><div class="rv-grid">'+['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'].map(x=>'<span class="rv-week">'+x+'</span>').join('')+days.join('')+'</div><p class="muted">'+(admin?'Bleu : rendez-vous · Vert : ouvert · Gris : fermé/passé':'Vert foncé : disponible · Rouge foncé : complet · Gris : fermé/passé')+'</p>';
    box.querySelectorAll('[data-day]').forEach(b=>b.onclick=()=>{date=b.dataset.day;chosen=null;render()});
    box.querySelectorAll('[data-month]').forEach(b=>b.onclick=()=>{const n=new Date(y,m+Number(b.dataset.month),1,12);date=fmt(n.getFullYear(),n.getMonth(),1);chosen=null;render()});
    return box;
  }
  function profileForm(){
    const p=getProfile()||{};
    const box=document.createElement('div');box.className='card';
    box.innerHTML='<h2>Identification du client (démo locale)</h2><p class="muted">Aucun compte vérifié : utilisez uniquement des coordonnées fictives.</p>'+
      [['family','Nom'],['given','Prénom'],['email','Adresse e-mail'],['phone','Téléphone']].map(([k,l])=>'<label for="rv-'+k+'">'+l+' *</label><input id="rv-'+k+'" maxlength="120" value="'+E(p[k]||'')+'" '+(k==='email'?'type="email"':k==='phone'?'type="tel"':'')+'>').join('')+
      '<button id="rv-profile-save" class="secondary">Enregistrer mon profil</button>';
    box.querySelector('#rv-profile-save').onclick=()=>{const profile=readProfile();if(profile&&update(()=>db.profile=profile))toast('Profil fictif enregistré.')};
    return box;
  }
  function readProfile(){
    const p={};for(const k of ['family','given','email','phone'])p[k]=clean(document.getElementById('rv-'+k)?.value);
    if(!p.family||!p.given||!emailOK(p.email)||!p.phone){toast('Renseignez nom, prénom, e-mail et téléphone.');return null}
    return p;
  }
  book=function(){
    oldBook();
    const input=document.getElementById('date');
    if(input){const lab=input.previousElementSibling;input.replaceWith(monthView(false));if(lab)lab.remove()}
    const c=document.getElementById('confirm');
    if(c&&chosen!==null&&!editing){const n=document.getElementById('name');if(n){n.previousElementSibling?.remove();n.remove()}c.insertBefore(profileForm(),c.querySelector('label[for=attach]')||c.firstChild)}
  };
  let bookingPending=false;
  confirmBook=async function(){
    if(bookingPending)return;
    bookingPending=true;
    const confirmButton=document.querySelector('#confirm button.full');
    if(confirmButton)confirmButton.disabled=true;
    try {
    const t=db.types.find(x=>x.id===kind),sel=chosen,d=date,id=editing;
    const existing=db.appointments.find(a=>a.id===id);
    const p=existing?existing.profile:readProfile();if(!existing&&!p)return;
    if(sel===null||!t)return toast('Sélectionnez un créneau.');
    let f;try{f=await readFile(document.getElementById('attach')?.files[0])}catch(e){return toast(e.message)}
    const a={id:id||uid(),client:existing?.client||client,name:existing?.name||p.given+' '+p.family,profile:p||null,type:t.id,duration:existing?.duration||t.duration,date:d,start:sel,status:'confirmed'};
    if(update(()=>{if(!existing)db.profile=p;Core.reserve(db,a);if(f)db.docs.push({...f,id:uid(),client:a.client,from:role,date:new Date().toISOString(),appointment:a.id});db.messages.push({id:uid(),client:a.client,from:'system',body:'Rendez-vous '+(id?'déplacé':'confirmé')+' : '+d+' à '+Core.hh(sel)+'.',date:new Date().toISOString()})})){const stored=JSON.parse(localStorage.getItem('rv-v1')||'null');if(!stored?.appointments?.some(x=>x.id===a.id&&x.client===a.client&&x.date===a.date&&x.start===a.start)){toast('Erreur : sauvegarde non vérifiée. Ne recréez pas ce rendez-vous.');return}go(role==='admin'?'agenda':'mine');toast('Rendez-vous enregistré et vérifié : '+d+' à '+Core.hh(sel)+'.')}
    } catch(e){toast('Erreur de confirmation : '+e.message)} finally {bookingPending=false;if(confirmButton)confirmButton.disabled=false}
  };
  function row(a){const p=a.profile||{};return [a.date,Core.hh(a.start),Core.hh(a.start+a.duration),p.family||a.name,p.given||'',p.phone||'',p.email||'',db.types.find(t=>t.id===a.type)?.name||a.type,a.duration,a.status==='cancelled'?'Annulé':'Confirmé',db.docs.filter(d=>d.appointment===a.id).length]}
  const headers=['Date','Début','Fin','Nom','Prénom','Téléphone','E-mail','Motif','Durée (min)','Statut','Documents'];
  const allRows=()=>[headers,...db.appointments.slice().sort((a,b)=>a.date.localeCompare(b.date)||a.start-b.start).map(row)];
  function address(){const a=clean(db.exportEmail);if(!emailOK(a)){toast('Configurez une adresse e-mail dans Réglages.');return null}return a}
  function exportAgenda(mode='email'){
    if(role!=='admin')return;
    const to=mode==='email'?address():'';
    if(to===null)return;
    if(!window.RVExport)return toast('Partage Android indisponible.');
    const question='Préparer le fichier Excel de tous les rendez-vous fictifs'+(mode==='email'?' pour '+to:' et choisir comment le partager')+' ?';
    if(confirm(question))window.RVExport.shareExcelMode(JSON.stringify(allRows()),to,mode);
  }
  function sendAppointment(id,mode='email'){
    if(role!=='admin')return;
    const a=db.appointments.find(x=>x.id===id);
    if(!a)return;
    const to=mode==='email'?address():'';
    if(to===null)return;
    const docs=db.docs.filter(d=>d.appointment===id);
    const summary=headers.map((h,i)=>h+' : '+row(a)[i]).join('\n');
    if(!window.RVExport)return toast('Partage Android indisponible.');
    const unlinked=db.docs.filter(d=>d.client===a.client&&!d.appointment).length;
    if(!docs.length&&unlinked){toast('Des documents ne sont pas associés : ouvrez Documents, puis associez-les au rendez-vous.');return}
    if(!confirm('Préparer '+(mode==='email'?'un e-mail':'un partage')+' : '+docs.length+' document(s) joint(s)'+(unlinked?' · '+unlinked+' non associé(s), exclu(s)':'')+' ?'))return;
    try{
      const payload=docs.map(d=>{if(typeof d.data!=='string'||!d.data.includes(','))throw Error('Document illisible : '+d.name);return {name:d.name,mime:d.mime,data:d.data.split(',')[1],id:d.id,from:d.from,date:d.date}});
      window.RVExport.shareAppointmentBundle(JSON.stringify(payload),to,summary,a.id,mode);
    }catch(e){toast(e.message)}

  }
  entry=function(a){
    const html=oldEntry(a);if(role!=='admin')return html;
    const p=a.profile||{};const docs=db.docs.filter(d=>d.appointment===a.id);
    return html.slice(0,-6)+'<p class="muted">'+E(p.email||'E-mail non renseigné')+' · '+E(p.phone||'Téléphone non renseigné')+'</p><p class="muted">'+docs.length+' document(s) associé(s)</p>'+docs.map(d=>'<p class="muted">📎 '+E(d.name)+'</p>').join('')+'<div class="row"><button class="secondary" data-mail-id="'+E(a.id)+'">Envoyer par e-mail</button><button class="secondary" data-share-id="'+E(a.id)+'">Partager le dossier ZIP</button></div></div>';
  };
  agenda=function(){
    oldAgenda();
    const input=el.querySelector('input[type=date]');if(input){const lab=input.previousElementSibling;input.replaceWith(monthView(true));lab?.remove()}
    const b=document.createElement('button');b.className='secondary full';b.textContent='Exporter tous les rendez-vous (.xlsx) par e-mail';b.onclick=()=>exportAgenda('email');el.querySelector('.card')?.append(b);
    const share=document.createElement('button');share.className='secondary full';share.textContent='Partager le fichier Excel';share.onclick=()=>exportAgenda('share');el.querySelector('.card')?.append(share);
    // Keep the selected day visible, but never hide bookings on other dates.
    const active=db.appointments.filter(a=>a.status!=='cancelled').sort((a,b)=>a.date.localeCompare(b.date)||a.start-b.start);
    const month=el.querySelector('.rv-month');
    const count=document.createElement('p');count.className='muted';
    count.textContent=active.length+' rendez-vous actifs enregistrés · '+active.filter(a=>a.date===date).length+' le '+date;
    month?.append(count);
    const overview=document.createElement('section');overview.className='card';
    overview.innerHTML='<h2>Tous les rendez-vous actifs ('+active.length+')</h2>'+ (active.length?active.map(a=>entry(a)).join(''):'<p>Aucun rendez-vous actif enregistré.</p>');
    el.append(overview);
    el.querySelectorAll('[data-mail-id]').forEach(b=>b.onclick=()=>sendAppointment(b.dataset.mailId,'email'));
    el.querySelectorAll('[data-share-id]').forEach(b=>b.onclick=()=>sendAppointment(b.dataset.shareId,'share'));
  };
  docs=function(){
    oldDocs();
    const options=(owner,selected)=>'<option value="">Sans rendez-vous associé</option>'+db.appointments.filter(a=>a.client===owner).map(a=>'<option value="'+E(a.id)+'" '+(selected===a.id?'selected':'')+'>'+E(a.date+' · '+Core.hh(a.start)+' · '+a.name)+'</option>').join('');
    const form=document.getElementById('file')?.closest('.card');
    if(form){
      const label=document.createElement('label');label.textContent='Associer au rendez-vous (facultatif)';
      const select=document.createElement('select');select.id='rv-doc-appointment';select.innerHTML=options(client,'');
      form.append(label,select);
    }
    for(const d of db.docs.filter(d=>d.client===client)){
      const target=document.getElementById('doc-'+d.id)?.closest('.card');if(!target)continue;
      const label=document.createElement('label');label.textContent='Rendez-vous associé';
      const select=document.createElement('select');select.innerHTML=options(d.client,d.appointment||'');select.value=d.appointment||'';
      const button=document.createElement('button');button.className='secondary';button.textContent='Enregistrer le lien';
      button.onclick=()=>{const id=select.value;if(id&&!db.appointments.some(a=>a.id===id&&a.client===d.client))return toast('Rendez-vous invalide.');if(update(()=>{const target=db.docs.find(x=>x.id===d.id);if(id)target.appointment=id;else delete target.appointment})){docs();toast('Lien enregistré.')}};
      target.append(label,select,button);
    }
  };
  sendDoc=async function(){
    try{
      const id=document.getElementById('rv-doc-appointment')?.value||'';
      if(id&&!db.appointments.some(a=>a.id===id&&a.client===client))return toast('Rendez-vous invalide.');
      const f=await readFile(document.getElementById('file').files[0]);if(!f)return toast('Choisissez un fichier.');
      if(update(()=>db.docs.push({...f,id:uid(),client,from:role,date:new Date().toISOString(),...(id?{appointment:id}:{})}))){docs();toast('Document enregistré'+(id?' et associé.':'.'))}
    }catch(e){toast(e.message)}
  };
  const oldMine=mine;
  mine=function(){
    oldMine();
    const list=db.appointments.filter(a=>a.client===client);
    if(!list.length&&db.appointments.length)el.insertAdjacentHTML('beforeend','<div class="card">Aucun rendez-vous associé à ce profil de démonstration.</div>');
    const count=document.createElement('p');count.className='muted';count.textContent=list.length+' rendez-vous associés à ce profil';el.append(count);
  };
  settings=function(){
    oldSettings();
    const box=document.createElement('div');box.className='card';
    box.innerHTML='<h2>Export et messagerie</h2><label for="rv-mail">Adresse e-mail destinataire</label><input type="email" id="rv-mail" value="'+E(db.exportEmail||'')+'"><p class="muted">L’adresse sert uniquement à l’envoi par e-mail. Pour Partager, choisissez une application et vérifiez le destinataire avant l’envoi. Données fictives uniquement.</p><button id="rv-mail-save">Enregistrer</button>';
    box.querySelector('button').onclick=()=>{const a=clean(box.querySelector('input').value);if(!emailOK(a))return toast('Adresse invalide.');if(update(()=>db.exportEmail=a))toast('Adresse enregistrée.')};
    el.insertBefore(box,el.children[1]||null);
    const diag=document.createElement('section');diag.className='card';
    const title=document.createElement('h2');title.textContent='Diagnostic local (aucune donnée personnelle)';diag.append(title);
    const details=document.createElement('p');details.className='muted';
    try{const stored=JSON.parse(localStorage.getItem('rv-v1')||'null');const persisted=stored?.appointments||[];const own=persisted.filter(a=>a.client===client).length;details.textContent='En mémoire : '+db.appointments.length+' · Enregistrés : '+persisted.length+' · Associés au profil démo : '+own+' · Documents : '+(stored?.docs?.length||0);if(JSON.stringify(db)!==JSON.stringify(stored))details.textContent+=' · Écart mémoire/stockage détecté.';}catch(e){details.textContent='Lecture du stockage impossible. Ne pas effacer les données.'}diag.append(details);el.append(diag);
  };
  const style=document.createElement('style');style.textContent='.rv-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px}.rv-day{min-width:0;padding:4px 0;font-size:14px;min-height:44px;border-radius:5px}.rv-day small{display:block;font-size:9px}.rv-heading{display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:10px}.rv-heading strong{text-transform:capitalize}.rv-week{text-align:center;font-size:11px}.rv-free{background:#18552f;color:#fff}.rv-full{background:#791c2b;color:#fff}.rv-closed{background:#535d65;color:#fff}.rv-busy{background:#125566;color:#fff}.rv-day:disabled{opacity:1;cursor:default}.rv-selected{outline:3px solid #d6a128;outline-offset:1px}';
  document.head.append(style);
  render();
})();
