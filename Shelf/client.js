const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const iso=n=>new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'Asia/Almaty'}).format(new Date(Date.now()-n*86400000));
const fmt=n=>Number(n).toLocaleString('en-US').replace(/,/g,' ');
const P={
search:'<circle cx="10.8" cy="10.8" r="6.2"/><path d="m16 16 4 4"/>',
close:'<path d="m6 6 12 12M18 6 6 18"/>',
qr:'<rect x="3" y="3" width="6" height="6" rx="1"/><rect x="15" y="3" width="6" height="6" rx="1"/><rect x="3" y="15" width="6" height="6" rx="1"/><path d="M15 15h3v3h3m-6 3h2m4-6v2"/>',
dashboard:'<rect x=3 y=3 width=7 height=7 /><rect x=14 y=3 width=7 height=7 /><rect x=3 y=14 width=7 height=7 /><rect x=14 y=14 width=7 height=7 />',
item:'<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
booking:'<rect x=3 y=5 width=18 height=16 rx=2 /><path d="M8 3v4M16 3v4M3 10h18"/>',
users:'<circle cx=9 cy=8 r=3.5 /><path d="M2 20c0-4 3-6 7-6s7 2 7 6"/><path d="M16 4.5a3.5 3.5 0 010 7M18 14c2.5.6 4 2.4 4 6"/>',
lockers:'<rect x=5 y=11 width=14 height=10 rx=2 /><path d="M8 11V8a4 4 0 018 0v3"/>',
deposits:'<rect x=3 y=6 width=18 height=14 rx=2 /><path d="M3 10h18M16 15h2"/>',
reports:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
settings:'<circle cx=12 cy=12 r=3 /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
logout:'<path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/><polyline points="16 17 21 12 16 7" /><line x1=21 y1=12 x2=9 y2=12 />'};
const ic=k=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[k]}</svg>`;
const EYE=`<svg viewBox="0 0 24 24" fill="none" stroke="#777" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/></svg>`;
const EYEOFF=`<svg viewBox="0 0 24 24" fill="none" stroke="#777" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.9 17.9A10.9 10.9 0 0112 19c-7 0-11-7-11-7a20.4 20.4 0 015-5.9M9.9 4.24A11 11 0 0112 4c7 0 11 7 11 7a20.3 20.3 0 01-2.4 3.3M14.1 14.1a3 3 0 11-4.2-4.2"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`;
const brandMark='<span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i></span>';
const NAV=[['dashboard','Dashboard'],['item','Inventory'],['booking','Bookings'],['users','Users'],['lockers','Lockers'],['deposits','Deposits'],['reports','Reports'],['settings','Settings']];
const E={
 item:{t:'Items',k:'items',f:[['name','Name'],['category','Category','category'],['qty','Quantity','number'],['depositAmount','Deposit amount','number']]},
booking:{t:'Bookings',k:'bookings',f:[['item','Item','sel:items'],['user','User','sel:users'],['date','Date','date'],['days','Days','number'],['status','Status','sel:active,done,cancelled']]},
users:{t:'Users',k:'users',f:[['name','Full name'],['email','Email','email'],['role','Role','sel:member,admin']]},
lockers:{t:'Lockers',k:'lockers',f:[['no','Locker №'],['size','Size','sel:S,M,L'],['status','Status','sel:free,occupied'],['user','User','sel:users',1]]},
deposits:{t:'Deposits',k:'deposits',f:[['user','User','sel:users'],['amount','Amount','number'],['date','Date','date'],['status','Status','sel:held,returned']]}};

let db=null,q='',rt='dashboard',busy=false;
const me=()=>db?.users?.find(u=>u.email===db.me)||{name:'User',role:'member'};
const isAdmin=()=>me().role==='admin';
const needAdmin=()=>{if(!isAdmin()){toast('Admin access required');return false}return true};
const ini=n=>esc(n.split(' ').filter(Boolean).map(w=>w[0]).join('').slice(0,2).toUpperCase());
function toast(t){const e=$('#toast');e.textContent=t;e.className='show';clearTimeout(toast.t);toast.t=setTimeout(()=>e.className='',2200)}
const msg=t=>$('#err').textContent=t;
function eye(b){const i=b.previousElementSibling,show=i.type=='password';i.type=show?'text':'password';b.innerHTML=show?EYEOFF:EYE}

async function request(payload){
 const options=payload instanceof FormData?{method:'POST',body:payload}:
  payload?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}:{};
 const response=await fetch('/api',options);
 const result=await response.json().catch(()=>null);
 if(response.status===410){db=null;$('#app').innerHTML='<div class="auth-simple"><div class="card"><h2>The Shelf demo has ended</h2><p>The 48-hour testing period is complete.</p></div></div>';closeM(true);}
 if(response.status===401&&db?.me&&result?.error==='Sign in to continue'){
  db={me:null};closeM(true);clearListingPhoto();go();
  toast('Your session expired. Sign in again.');
 }
 if(response.status===413&&payload instanceof FormData)throw new Error(invalidListingPhoto);
 if(!response.ok||!result)throw new Error(result?.error||'Shelf is temporarily unavailable');
 return result;
}
async function action(payload,done,error=toast){
 if(busy)return;
 busy=true;
 const submitButtons=document.querySelectorAll('button[type=submit]:enabled,form button:not([type]):enabled');
 submitButtons.forEach(button=>button.disabled=true);
 try{db=await request(payload);done();}
 catch(problem){error(problem.message);}
 finally{busy=false;submitButtons.forEach(button=>button.disabled=false);}
}
const pwf=(label,name,autocomplete='new-password',required=false)=>`<label>${label}<span class="fld"><input name="${name}" type="password" autocomplete="${autocomplete}" maxlength="120" ${required?'required':''}><button type="button" class="eye" aria-label="Show or hide password" onclick="eye(this)">${EYE}</button></span></label>`;
function auth(mode,reason='Sign in to browse and reserve equipment.'){
 const signup=mode==='signup';
 return `<main class="auth"><div class="auth-content"><a class="brand" href="#login">${brandMark}Shelf</a><div class="box"><span class="eyebrow">Equipment library</span><h1>${signup?'Create your account':'Welcome back'}</h1><p>${signup?'Use a test email and a password of at least 12 characters.':esc(reason)}</p>
 <form class="f" onsubmit="submitAuth(event,${signup})">
 ${signup?'<label>Full name<input name="fn" required maxlength="70" autocomplete="name"></label>':''}
 <label>Email<input name="em" type="email" required maxlength="120" autocomplete="username"></label>
 ${pwf('Password','pw',signup?'new-password':'current-password',true)}
 ${signup?pwf('Confirm password','pw2','new-password',true):''}
 <div class="err" id="err" role="alert"></div><button class="btn">${signup?'Create account':'Sign in'}</button></form>
 <div class="auth-switch">${signup?'Already have an account? <a href="#login">Sign in</a>':'Need a member account? <a href="#signup">Sign up</a>'}</div></div></div>
 <div class="auth-visual"><strong>Good gear. Yours to borrow.</strong></div></main>`;
}
function submitAuth(event,signup){
 event.preventDefault();
 const fields=new FormData(event.target),password=fields.get('pw');
 if(signup&&password!==fields.get('pw2'))return msg('Passwords do not match');
 action({action:signup?'signup':'login',email:fields.get('em'),password,name:fields.get('fn')},()=>{
  if(location.hash!=='#additem'&&returnToken()===null)location.hash=isAdmin()?'#dashboard':'#home';
  go();
 },text=>{if($('#err'))msg(text);});
}
function logout(){action({action:'logout'},()=>{location.hash='#login';go();});}
function confirmLogout(){confirmAction('Log out of Shelf?','Log out',logout);}

/* ---------- charts ---------- */
function chart(type,vals,labels){
 const W=420,H=220,L=34,B=24,T=10,R=10,mx=Math.max(10,Math.ceil(Math.max(...vals)/10)*10),n=vals.length,step=(W-L-R)/n;
 const y=v=>T+(H-T-B)*(1-v/mx),x=i=>L+step*(i+.5);
 let s=`<svg viewBox="0 0 ${W} ${H}" width="100%">`;
 for(let g=0;g<=4;g++){const v=mx/4*g;s+=`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" stroke="#dce7d9" /><text x="${L-6}" y="${y(v)+3}" fill="#51634f" font-size="9" text-anchor="end">${Math.round(v)}</text>`}
 if(type=='line')s+=`<polyline fill="none" stroke="#477448" stroke-width="1.6" points="${vals.map((v,i)=>x(i)+','+y(v)).join(' ')}" />`+vals.map((v,i)=>`<circle cx="${x(i)}" cy="${y(v)}" r="3" fill="#477448" />`).join('');
 else s+=vals.map((v,i)=>`<rect x="${x(i)-step*.3}" y="${y(v)}" width="${step*.6}" height="${y(0)-y(v)}" rx="8" fill="#477448" />`).join('');
 labels.forEach((l,i)=>s+=`<text x="${x(i)}" y="${H-7}" fill="#51634f" font-size="9" text-anchor="middle">${esc(l)}</text>`);
 return s+'</svg>';
}

/* ---------- views ---------- */
function dash(){
 const u=me(),h=new Date().getHours(),g=h<12?'morning':h<18?'afternoon':'evening',B=db.bookings;
 const held=db.deposits.filter(deposit=>deposit.status==='held').reduce((total,deposit)=>total+deposit.amount,0);
 const wk=[6,5,4,3,2,1,0].map(iso),vals=wk.map(d=>B.filter(b=>b.date==d).length),labs=wk.map(d=>new Date(d+'T00:00').toLocaleDateString('en',{weekday:'short'}));
 const tc=Object.create(null);B.forEach(b=>tc[b.item]=(tc[b.item]||0)+1);const top=Object.entries(tc).sort((a,b)=>b[1]-a[1]).slice(0,5);
 const fd=d=>new Date(d+'T00:00').toLocaleDateString('en',{month:'short',day:'numeric'});
 const S=[['item','Equipment',db.items.length,db.items.reduce((s,i)=>s+i.qty,0)+' units in stock'],
 ['booking','Active bookings',B.filter(b=>b.status=='active').length,B.filter(b=>b.date==iso(0)).length+' start today'],
 ['users','Registered users',db.users.length,'+ '+db.users.filter(x=>x.created>=iso(7)).length+' this week'],
 ['deposits','Deposits held',money(held),'Refundable demo deposits']];
 return `<h1>Good ${g}, ${esc(u.name.split(' ')[0])}</h1><small>${new Date().toLocaleDateString('en-US',{weekday:'long',year:'numeric',month:'long',day:'numeric'})}</small>
 <div class="stats">${S.map(s=>`<div class="card st">${ic(s[0])}<div><small>${s[1]}</small><div class="big">${s[2]}</div><small style="color:var(--acc)">${s[3]}</small></div></div>`).join('')}</div>
 <div class="charts"><div class="card"><div class="ch"><div><b>Booking this week</b><br><small>${fd(wk[0])} - ${fd(wk[6])}, ${new Date().getFullYear()}</small></div><b class="big">${vals.reduce((a,b)=>a+b,0)}</b></div>${chart('line',vals,labs)}</div>
 <div class="card"><b>Most booked equipment</b><br><small>Top 5 by booking count</small>${chart('bar',top.map(t=>t[1]),top.map(t=>t[0]))}</div></div>
 ${handoffPanel()}`;
}
function handoffPanel(){
 const order={'no-locker':0,placing:1,ready:2};
 const rows=db.bookings.filter(b=>b.handoff in order).sort((a,b)=>order[a.handoff]-order[b.handoff]);
 const lockerFor=b=>db.lockers.find(l=>l.bookingId===b.id);
 return `<div class="card handoff-panel"><div class="card-head"><div><b>Locker handoffs</b><br><small>Paid bookings: owner places the item, then the member sees the locker</small></div><a href="#lockers" style="color:var(--acc)">Lockers</a></div>
 ${rows.length?`<div class="table-wrap"><table class="data-table"><thead><tr><th>Item</th><th>Member</th><th>Owner</th><th>Locker</th><th>Status</th><th>Actions</th></tr></thead><tbody>${rows.map(b=>{const l=lockerFor(b);return `<tr>
  <td>${esc(b.item)}</td><td>${esc(b.user)}</td><td>${esc(l?.owner||'—')}</td><td>${esc(b.lockerNo||'—')}</td><td>${handoffPill(b)}</td>
  <td>${b.handoff==='placing'&&l?`<div class="table-actions"><button onclick="placeItem(${l.id})">Mark placed</button></div>`:b.handoff==='no-locker'?'<small>Add or free a locker</small>':'<small>Visible to member</small>'}</td></tr>`}).join('')}</tbody></table></div>`:'<p class="mut">No paid bookings are waiting for a locker.</p>'}</div>`;
}
const tableExtras={
 deposits:[['Receipt',row=>row.receipt?`<span class="receipt-code">${esc(row.receipt)}</span>`:'Manual entry']],
 booking:[['Deposit',row=>row.payment?pill(row.payment.status):row.status==='active'&&row.depositAmount>0?pill('pending','Due'):'—'],
  ['Locker',row=>handoffPill(row)]],
 lockers:[['Handoff',row=>row.bookingId?`<b>${esc(row.item)}</b><br><small>Owner: ${esc(row.owner)}${row.status==='occupied'?' · placed '+esc(row.placedOn??''):''}</small>`:'—']],
};
function table(r){
 const e=E[r], term=q.trim().toLowerCase(), extras=tableExtras[r]??[];
 const rows=db[e.k].filter(row=>!term || [...e.f.map(field=>row[field[0]]),row.receipt,row.item,row.lockerNo].some(value=>String(value??'').toLowerCase().includes(term)));
 const recordType={booking:'booking',item:'item',users:'user',lockers:'locker',deposits:'deposit'}[r];
 const tableRows=rows.map(row=>{
  const actions=r==='deposits'&&row.bookingId?'<small>Linked to booking</small>':
   r==='lockers'&&row.bookingId?(row.status==='reserved'?`<div class="table-actions"><button onclick="placeItem(${row.id})">Mark placed</button></div>`:'<small>Linked to booking</small>'):
   `<div class="table-actions"><button onclick="openForm('${r}',${row.id})" aria-label="Edit row">Edit</button>
   ${r==='booking'&&row.payment?'':`<button class="danger" onclick="del('${r}',${row.id})" aria-label="Delete row">Delete</button>`}</div>`;
  return `<tr>${e.f.map(([key])=>`<td>${key==='status'?pill(row.status,row.returnedOn&&r==='booking'?'Returned':undefined):key==='amount'?money(row[key]):esc(row[key])}</td>`).join('')}
   ${extras.map(([,cell])=>`<td>${cell(row)}</td>`).join('')}<td>${actions}</td></tr>`;
 }).join('');
 return `<div class="hd"><div><h1>${e.t}</h1><small>${rows.length} ${rows.length===1?'record':'records'}</small></div>
  <button class="btn" onclick="openForm('${r}')">Add ${recordType}</button></div>
  <div class="card table-wrap"><table class="data-table"><thead><tr>${e.f.map(([,name])=>`<th>${name}</th>`).join('')}${extras.map(([name])=>`<th>${name}</th>`).join('')}<th>Actions</th></tr></thead>
  <tbody>${tableRows||`<tr><td colspan="${e.f.length+1+extras.length}" class="table-empty">${q?'Nothing matches your search':'No records yet'}</td></tr>`}</tbody></table></div>`;
}
function rep(){
 const B=db.bookings,c=s=>B.filter(b=>b.status==s).length,held=db.deposits.filter(d=>d.status=='held').reduce((s,d)=>s+d.amount,0),L=db.lockers;
 const R=[['Total bookings',B.length],['Active',c('active')],['Completed',c('done')],['Cancelled',c('cancelled')],['Deposits held',fmt(held)],['Lockers free',L.filter(l=>l.status=='free').length+' / '+L.length],['Users',db.users.length],['Items',db.items.length]];
 return `<div class="hd"><h2>Reports</h2></div><div class="stats">${R.map(r=>`<div class="card"><small>${r[0]}</small><div class="big">${r[1]}</div></div>`).join('')}</div>`;
}
function profileForm(){
 const user=me();
 return `<form class="f" onsubmit="saveProfile(event)">
 <label>Full name<input name="name" required maxlength="70" value="${esc(user.name)}"></label>
 <label>Email<input name="email" type="email" required maxlength="120" ${user.demo?'readonly':''} value="${esc(user.email)}"></label>
 ${user.demo?'':pwf('Current password','currentPassword','current-password')+pwf('New password','password')}
 <div class="err" data-profile-error role="alert"></div>
 <button class="btn">Save profile</button></form>`;
}
function sett(){
 return `<div class="hd"><h2>Settings</h2></div><div class="card" style="max-width:420px">${profileForm()}</div>
 <div style="display:flex;margin-top:16px"><button class="btn" onclick="confirmLogout()">Log out</button></div>`;
}
function saveProfile(event){
 event.preventDefault();
 const form=event.target;
 const error=form.querySelector('[data-profile-error]');
 const fields=Object.fromEntries(new FormData(form));
 error.textContent='';
 if(fields.password&&fields.password===fields.currentPassword){
  error.textContent='Choose a new password different from your current password';
  form.elements.password.focus();
  return;
 }
 action({action:'profile',fields},()=>{go();toast('Profile saved');},message=>{error.textContent=message;});
}

function del(entity,id){
 if(!needAdmin())return;
 confirmAction('Delete this record?','Delete',()=>{
  action({action:'delete',entity,id},()=>{go();toast('Record deleted');});
 });
}
function inp(field,row){
 const [name,,type='text',optional]=field;
 const value=row?.[name]??'';
 if(type==='category')return `<select name="${name}" required>${categoryOptions('Choose a category',value)}</select>`;
 if(type.startsWith('sel:')){
  const selectedId=row?.[name+'Id'];
  let choices=type==='sel:users'?db.users.map(u=>[u.id,u.name]):
   type==='sel:items'?db.items.map(i=>[i.id,i.name]):type.slice(4).split(',').map(text=>[text,text]);
  if(optional)choices=[['','— None —'],...choices];
  return `<select name="${name}" ${optional?'':'required'}>${choices.map(([key,label])=>`<option value="${esc(key)}" ${String(key)===String(selectedId??value)?'selected':''}>${esc(label)}</option>`).join('')}</select>`;
 }
 const monetary=['amount','depositAmount'].includes(name);
 return `<input name="${name}" type="${type}" value="${esc(value===''&&type==='date'?iso(0):value)}" ${optional?'':'required'} ${type==='number'?monetary?'min="0" max="100000" step="0.01" inputmode="decimal"':'min="0" step="1"':'maxlength="120"'}>`;
}
function openForm(entity,id=null){
 if(!needAdmin())return;
 if(entity==='item'&&id===null){location.hash='#additem';return;}
 const definition=E[entity],row=definition&&db[definition.k].find(entry=>entry.id===id);
 if(!definition)return;
 showModal(`<form class="f" role="dialog" aria-modal="true" aria-labelledby="edit-record-title" onsubmit="sub('${entity}',event,${id})">
 <h2 id="edit-record-title">${row?'Edit':'Add'} · ${definition.t}</h2>
 ${definition.f.map(field=>`<label>${field[1]}${inp(field,row)}</label>`).join('')}
 ${entity==='users'&&!row?pwf('Initial password (at least 12 characters)','password','new-password',true):''}
 <div class="row"><button class="btn">${row?'Save changes':'Create record'}</button><button type="button" class="btn secondary" onclick="closeM()">Cancel</button></div></form>`,'input, select');
}
let pendingConfirmation=null;
let modalOpener=null;
function closeM(force=false){
 const modal=$('#modal');
 if(!force&&modal.querySelector('.booking-form[data-submitting]'))return;
 modal.classList.remove('show');
 modal.innerHTML='';
 pendingConfirmation=null;
 depositView=null;
 returnView=null;
 window.clearInterval(depositPoll);
 window.clearInterval(returnPoll);
 window.clearTimeout(availabilityTimer);
 modalOpener?.focus({preventScroll:true});
 modalOpener=null;
}
function confirmAction(message,label,callback){
 pendingConfirmation=callback;
 showModal(`<form class="f" role="dialog" aria-modal="true" aria-labelledby="confirm-title" onsubmit="finishConfirmation(event)">
 <h2 id="confirm-title">${esc(message)}</h2>
 <div class="row"><button type="submit" class="btn">${esc(label)}</button><button type="button" class="btn secondary" onclick="closeM()">Back</button></div></form>`,'button[type=button]');
}
function finishConfirmation(event){
 event.preventDefault();
 const callback=pendingConfirmation;
 closeM();
 callback?.();
}
document.addEventListener('keydown',event=>{
 const modal=$('#modal.show');
 if(!modal)return;
 if(event.key==='Escape'){event.preventDefault();closeM();return;}
 if(event.key!=='Tab')return;
 const controls=[...modal.querySelectorAll('button:enabled,input:enabled,select:enabled,a[href],[tabindex="0"]')].filter(node=>node.getClientRects().length);
 const first=controls[0],last=controls.at(-1);
 const active=document.activeElement;
 if(!controls.length||!controls.includes(active)||active===(event.shiftKey?first:last)){
  event.preventDefault();
  (event.shiftKey?last:first)?.focus();
 }
});
function sub(entity,event,id){
 event.preventDefault();
 const fields=Object.fromEntries(new FormData(event.target));
 for(const [name,,type] of E[entity].f){
  if(type==='number')fields[name]=Number(fields[name]);
  if(type==='sel:items'||type==='sel:users')fields[name+'Id']=fields[name]?Number(fields[name]):null;
 }
 action({action:'save',entity,id,fields},()=>{closeM();go();toast(id?'Changes saved':'Record created');});
}
function globalSearch(){
 const term=q.trim().toLowerCase();
 if(!term)return dash();
 const groups=Object.entries(E).map(([key,e])=>({key,e,rows:db[e.k].filter(o=>e.f.some(f=>String(o[f[0]]??'').toLowerCase().includes(term))).slice(0,5)})).filter(g=>g.rows.length);
 return `<div class="hd"><div><h2>Search results</h2><small>Results for “${esc(q)}”</small></div><button class="btn secondary" onclick="q='';document.querySelector('.top input').value='';document.querySelector('#pg').innerHTML=view()">Clear search</button></div>${groups.length?groups.map(g=>`<div class="card" style="margin-top:14px"><div class="card-head"><b>${g.e.t}</b><a href="#${g.key}" style="color:var(--acc)">View all</a></div>${g.rows.map(o=>`<div class="search-card">${ic(g.key)}<div><b>${esc(o.name||o.no||o.item||o.user)}</b><br><small>${esc(g.e.f.slice(1,3).map(f=>String(o[f[0]]??'')).join(' · '))}</small></div></div>`).join('')}</div>`).join(''):'<div class="card empty-card">No results found. Try another search.</div>'}`;
}


/* ---------- member experience ---------- */
const MEMBER_NAV = [['home','Discover','dashboard'],['mybookings','Bookings','booking'],['mylocker','Locker','lockers'],['profile','Profile','users']];
const myBookings = () => db.bookings;
const money = (amount=0) => new Intl.NumberFormat('en-US', {style:'currency',currency:'USD',
 minimumFractionDigits:Number.isInteger(amount)?0:2,maximumFractionDigits:2}).format(amount);
const dateLabel = value => new Intl.DateTimeFormat('en-US', {month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(value+'T00:00Z'));
const textStatus = {active:'Active', done:'Completed', cancelled:'Cancelled', held:'Deposit held', returned:'Returned', occupied:'Occupied', free:'Free', reserved:'Waiting for item'};
const handoffText = {deposit:'Waiting for deposit', 'no-locker':'No free locker yet', placing:'Owner is placing the item', ready:'Ready in locker'};
const handoffPill = booking => booking.handoff==='ready'?pill('occupied','Locker '+booking.lockerNo):
 booking.handoff==='placing'?pill('pending',isAdmin()?'Placing · '+booking.lockerNo:'Locker coming soon'):
 booking.handoff==='no-locker'?pill('pending',isAdmin()?'No free locker':'Locker coming soon'):
 booking.handoff==='deposit'?pill('',handoffText.deposit):'—';
const dropOffs = () => db.lockers.filter(locker=>locker.status==='reserved');
function placeItem(id){
 const locker=db.lockers.find(row=>row.id===id);
 confirmAction(`Is ${locker?.item||'the item'} inside locker ${locker?.no||''}?`,'Yes, it is inside',()=>{
  action({action:'locker-placed',id},()=>{go();toast('Locker '+(locker?.no||'')+' is ready for pickup');});
 });
}
const pill = (status, display = textStatus[status]) => `<span class="pill ${esc(status)}">${esc(display)}</span>`;
/* __GEAR_PHOTOS__ */
let selectedCategory = '';
const availableGear = () => db.items.filter(item => item.qty > 0);
const ownsItem = item => item.ownerId===me().id;
function categoryOptions(placeholder,selected=''){
 return `<option value="">${placeholder}</option>`+db.categories.map(category=>
  `<option value="${esc(category)}" ${category===selected?'selected':''}>${esc(category)}</option>`).join('');
}
function catalogItems() {
 const term=q.trim().toLowerCase();
 const matches=availableGear().filter(item=>
  (!selectedCategory || item.category===selectedCategory) && [item.name,item.category].some(value=>value.toLowerCase().includes(term)));
 if(!matches.length)return '<div class="card empty-card"><h3>No matching equipment</h3><p>Try a different search or category.</p></div>';
 return `<div class="catalog">${matches.map(item=>{
  const photoUrl=item.photoUrl??gearPhotos[item.id]?.src;
  return `<article class="product-card">
   <div class="product-art">${ic('item')}${photoUrl?`<img src="${esc(photoUrl)}" alt="${esc(item.name)}" width="720" height="440" loading="lazy" decoding="async" onerror="this.remove()">`:''}</div>
   <div class="product-copy"><span class="catlabel">${esc(item.category)}</span><h3>${esc(item.name)}</h3>
   <small>${item.available} of ${item.qty} ${item.qty===1?'unit':'units'} available</small>
   <div class="product-foot"><strong>Free to borrow</strong>
   ${ownsItem(item)?'<span class="pill">Your item</span>':item.available>0?`<button class="btn small" onclick="bookItem(${item.id})">Book now</button>`:'<button class="btn small" disabled>Fully booked</button>'}</div></div></article>`;
 }).join('')}</div>`;
}
function filterCategory(value){
 selectedCategory=value;
 $('#catalog-items').innerHTML=catalogItems();
}
function setCatalogSearch(value){
 q=value;
 $('#catalog-items').innerHTML=catalogItems();
}
function dropOffBanner(){
 const tasks=dropOffs();
 if(!tasks.length)return '';
 return `<section class="card handoff-banner" aria-live="polite">${ic('lockers')}<div><b>${tasks.length===1?'Someone booked your item':tasks.length+' of your items were booked'}</b>
  <small>${tasks.map(locker=>`Put ${esc(locker.item)} into locker <b>${esc(locker.no)}</b>`).join(' · ')}</small></div>
  <a class="btn small accent" href="#mylocker">Open locker</a></section>`;
}
function memberHome(){
 return `${dropOffBanner()}<section class="member-hero">
  <div class="hero-copy"><span class="eyebrow">Equipment library</span><h1>Good gear.<br><em>Yours to borrow.</em></h1>
  <p>Book cameras, audio gear and more for your next project.</p>
  <button class="btn accent" onclick="$('#catalog').scrollIntoView({behavior:'smooth'})">Explore equipment</button></div>
  <div class="hero-art" role="img" aria-label="Camera, headphones and audio gear on a studio workbench"></div>
 </section>
 <section id="catalog" aria-labelledby="catalog-title">
  <div class="hd catalog-heading"><div><h2 id="catalog-title">Explore equipment</h2><span class="mut">${availableGear().length} in the collection</span></div>
  <a class="btn" href="#additem">Add item</a></div>
  <div class="catalog-tools"><select class="category-filter" aria-label="Filter by category" onchange="filterCategory(this.value)">${categoryOptions('All categories',selectedCategory)}</select>
  <label class="member-search">${ic('search')}<input type="search" placeholder="Search equipment" aria-label="Search equipment" value="${esc(q)}" oninput="setCatalogSearch(this.value)"></label></div>
  <div id="catalog-items" aria-live="polite">${catalogItems()}</div>
 </section>`;
}
function memberBookings(){
 const bookings=myBookings().slice().sort((a,b)=>b.date.localeCompare(a.date) || Number(b.status==='active')-Number(a.status==='active'));
 const held=db.deposits.filter(d=>d.status==='held').reduce((sum,d)=>sum+d.amount,0);
 return `<div class="member-header"><div><h1>My bookings</h1><p>Manage your rentals and refundable deposits.</p></div><a class="btn" href="#home">Book equipment</a></div>
 <div class="card member-totals"><div><small>Active bookings</small><div class="big">${bookings.filter(b=>b.status==='active').length}</div></div><div><small>Deposits held</small><div class="big">${money(held)}</div></div></div>
 <div class="list-stack">${bookings.length?bookings.map(booking=>`<article class="card booking-row">
  <div>${pill(booking.status,booking.returnedOn?'Returned':undefined)}<h3>${esc(booking.item)}</h3>
    ${booking.returnedOn?`<small>Returned ${dateLabel(booking.returnedOn)}</small>`:''}</div>
  <div><small>Start date</small><div class="booking-meta">${dateLabel(booking.date)}</div><small>${booking.days} ${booking.days===1?'day':'days'} · Free rental</small></div>
  <div><small>Refundable deposit</small>${booking.payment?pill(booking.payment.status):booking.depositAmount===0?'<small>No deposit required</small>':booking.status==='active'?pill('pending',money(booking.depositAmount)+' due'):'<small>—</small>'}</div>
  <div class="button-row">
   ${booking.payment?`<button class="btn small secondary" onclick="openDeposit(${booking.id})">Receipt</button>`:booking.status==='active'&&booking.depositAmount>0?`<button class="btn small" onclick="openDeposit(${booking.id})">${ic('qr')} Pay deposit</button>`:''}
   ${booking.status==='active'&&booking.date<=iso(0)?`<button class="btn small accent" onclick="openReturn(${booking.id})">${ic('qr')} Return via QR</button>`:''}
   ${booking.status==='active'?`<button class="btn small secondary" onclick="cancelMine(${booking.id})">Cancel</button>`:''}
  </div>${handoffNote(booking)}</article>`).join(''):'<div class="card empty-card"><h3>No bookings yet</h3><p>Browse the equipment catalog to get started.</p></div>'}</div>`;
}
function handoffNote(booking){
 if(booking.handoff==='ready')return `<div class="handoff-note ready">${ic('lockers')}<span>Your item is waiting in <b>locker ${esc(booking.lockerNo)}</b>. Pick it up any time from ${dateLabel(booking.date)}.</span></div>`;
 if(booking.handoff==='placing'||booking.handoff==='no-locker')return `<div class="handoff-note">${ic('lockers')}<span><b>Your locker will appear soon.</b> The owner is placing the item; the locker number shows here as soon as it is inside.</span></div>`;
 if(booking.handoff==='deposit'&&booking.depositAmount>0)return `<div class="handoff-note muted">${ic('lockers')}<span>Pay the deposit to get a locker for this item.</span></div>`;
 return '';
}
function memberLocker() {
 const tasks=dropOffs(),mine=db.lockers.filter(locker=>locker.status!=='reserved');
 const waiting=db.bookings.filter(booking=>booking.handoff==='placing'||booking.handoff==='no-locker');
 return `<div class="member-header"><div><h1>My locker</h1><p>Pick up what you booked and drop off items others booked from you.</p></div></div>
 ${tasks.length?`<h2 class="section-title">Drop off</h2><div class="catalog">${tasks.map(locker=>`<article class="card locker-card task">
  <div class="locker-symbol">${ic('lockers')}</div><small>Put your item into locker</small><h2>${esc(locker.no)}</h2>
  <p><b>${esc(locker.item)}</b> · Size ${esc(locker.size)}${locker.bookingDate?'<br><small>Booking starts '+dateLabel(locker.bookingDate)+'</small>':''}</p>
  <button class="btn small accent" onclick="placeItem(${locker.id})">I put the item inside</button></article>`).join('')}</div>`:''}
 <h2 class="section-title">Pick up</h2>
 <div class="catalog">${mine.map(locker=>`<article class="card locker-card">
  <div class="locker-symbol">${ic('lockers')}</div><small>Locker</small><h2>${esc(locker.no)}</h2>
  <p>${locker.item?'<b>'+esc(locker.item)+'</b> · ':''}Size ${esc(locker.size)}</p>${pill(locker.status,locker.item?'Ready for pickup':undefined)}</article>`).join('')}
  ${waiting.map(booking=>`<article class="card locker-card">
  <div class="locker-symbol">${ic('lockers')}</div><small>Locker</small><h2>Coming soon</h2>
  <p><b>${esc(booking.item)}</b><br><small>The owner is placing the item. The locker number appears here when it is inside.</small></p>${pill('pending','Waiting for owner')}</article>`).join('')}
  ${!mine.length&&!waiting.length?'<div class="card empty-card"><h3>Nothing to pick up</h3><p>Book an item and pay its deposit — a locker appears once the owner places the item.</p></div>':''}</div>`;
}
function memberProfile(){
 const user=me(),bookings=myBookings(),held=db.deposits.filter(d=>d.status==='held').reduce((sum,d)=>sum+d.amount,0);
 return `<div class="member-header"><div><h1>My profile</h1><p>Account details and deposit history.</p></div></div>
 <div class="profile-grid"><section class="card"><div class="profile-avatar">${ini(user.name)}</div><h2>${esc(user.name)}</h2><small>${esc(user.email)}</small>
 <div class="profile-facts"><span>Completed bookings</span><b>${bookings.filter(b=>b.status==='done').length}</b></div>
 <div class="profile-facts"><span>Deposits held</span><b>${money(held)}</b></div></section>
 <section class="card"><h3>Edit profile</h3>${profileForm()}</section></div>
 ${db.deposits.length?`<section class="ledger"><h2>Deposit history</h2><div class="list-stack">${db.deposits.slice().reverse().map(deposit=>`
 <article class="card receipt-row"><div><strong>${money(deposit.amount)}</strong> ${pill(deposit.status)}<div><small>${dateLabel(deposit.date)}${deposit.receipt?' · '+esc(deposit.receipt):''}</small></div></div>${deposit.bookingId?`<button class="btn small secondary" onclick="openDeposit(${deposit.bookingId})">Receipt</button>`:''}</article>`).join('')}</div></section>`:''}`;
}
function bookItem(id){
 const item=db.items.find(entry=>entry.id===id);
 if(!item)return toast('This item is no longer in the catalog');
 if(item.available<=0)return toast('All units of this item are booked');
 if(ownsItem(item))return toast('You cannot book your own item');
 showModal(`<form class="f booking-form" data-item-id="${id}" role="dialog" aria-modal="true" aria-labelledby="booking-title" oninput="queueAvailability(this)" onchange="queueAvailability(this)" onsubmit="completeBooking(event)">
  <div class="modal-heading"><div><span class="eyebrow">Reserve equipment</span><h2 id="booking-title">${esc(item.name)}</h2></div><button class="iconbtn" type="button" onclick="closeM()" aria-label="Close">${ic('close')}</button></div>
  <div class="price-lines"><div><span>Rental</span><strong>Free</strong></div><div><span>Refundable demo deposit</span><strong>${item.depositAmount>0?money(item.depositAmount):'None'}</strong></div></div>
  <label>Start date<input type="date" name="date" min="${iso(0)}" max="${iso(-180)}" value="${iso(0)}" required></label>
  <label>How many days?<input type="number" name="days" min="1" max="30" value="2" required></label>
  <div class="booking-availability"><p role="status" class="mut" data-availability>Checking availability…</p><button type="button" class="btn small secondary" onclick="selectNextDate(this)" hidden>Use next available date</button></div>
  <div class="row"><button class="btn" type="submit" disabled>Confirm booking</button><button class="btn secondary" type="button" onclick="closeM()">Cancel</button></div>
 </form>`);
 queueAvailability(document.querySelector('.booking-form'),0);
}
let availabilityTimer=0;
function bookingInputs(form){
 return {itemId:Number(form.dataset.itemId),date:form.elements.date.value,days:form.elements.days.valueAsNumber};
}
function availabilityMessage(form,text,available=false,nextDate=null,state=''){
 const display=form.querySelector('[data-availability]');
 const suggestion=form.querySelector('[onclick^="selectNextDate"]');
 display.textContent=text;
 display.className=state==='error'?'err':'mut';
 suggestion.hidden=!nextDate;
 if(nextDate){
  suggestion.dataset.date=nextDate;
  suggestion.textContent='Use '+dateLabel(nextDate);
 }
 form.querySelector('button[type=submit]').disabled=!available;
}
function queueAvailability(form,delay=200){
 if(form.dataset.submitting)return;
 window.clearTimeout(availabilityTimer);
 const check=String(Number(form.dataset.check||0)+1);
 form.dataset.check=check;
 if(!form.checkValidity()){
  availabilityMessage(form,'Choose a start date and duration.');
  return;
 }
 availabilityMessage(form,'Checking availability…');
 availabilityTimer=window.setTimeout(async()=>{
  try{
   const {available,nextDate}=await request({action:'availability',fields:bookingInputs(form)});
   if(!form.closest('#modal.show')||form.dataset.check!==check)return;
   availabilityMessage(form,available?'Available for these dates':'Item not available for these dates',
    available>0,nextDate,available?'':'error');
  }catch(error){
   if(form.closest('#modal.show')&&form.dataset.check===check)availabilityMessage(form,error.message,false,null,'error');
  }
 },delay);
}
function selectNextDate(button){
 button.form.elements.date.value=button.dataset.date;
 queueAvailability(button.form,0);
}
async function completeBooking(event){
 event.preventDefault();
 const form=event.target;
 const button=form.querySelector('button[type=submit]');
 if(button.disabled||form.dataset.submitting||!form.reportValidity())return;
 const fields=bookingInputs(form);
 form.dataset.submitting='true';
 form.setAttribute('aria-busy','true');
 const busyControls=form.querySelectorAll('input,button[type=button]');
 busyControls.forEach(control=>control.disabled=true);
 availabilityMessage(form,'Confirming booking…');
 try{
  db=await request({action:'book',fields});
  if(!form.closest('#modal.show'))return;
  const created=db.bookings.filter(booking=>booking.itemId===fields.itemId).sort((a,b)=>b.id-a.id)[0];
  closeM(true);location.hash='#mybookings';go();
  toast(created?.handoff==='deposit'?'Booking confirmed. Pay the deposit to get a locker.':'Booking confirmed. Your locker will appear soon.');
 }catch(error){
  if(!form.closest('#modal.show'))return;
  delete form.dataset.submitting;
  form.removeAttribute('aria-busy');
  busyControls.forEach(control=>control.disabled=false);
  if(error.message==='Item not available for these dates')queueAvailability(form,0);
  else availabilityMessage(form,error.message,true,null,'error');
 }
}
function cancelMine(id){
 confirmAction('Cancel this booking?','Cancel booking',()=>{
  action({action:'cancel',id},()=>{go();toast('Booking cancelled');});
 });
}
function memberView(){
 if(rt==='additem')return addItemView();
 if(rt==='mybookings')return memberBookings();
 if(rt==='mylocker')return memberLocker();
 if(rt==='profile')return memberProfile();
 return memberHome();
}

/* ---------- item listing ---------- */
const requiredListingMessage='Please fill in all required fields';
const invalidListingPhoto='Invalid file format or size';
const maxListingPhoto=5_000_000;
const requiredListingFields={title:'Title',category:'Category',depositAmount:'Deposit amount',photo:'Photo'};
let listingPhotoUrl=null, listingPhotoReady=null, listingPhotoInvalid=false;

function addItemView(){
 return `<section class="listing-screen" aria-labelledby="listing-title">
  <div class="member-header"><div><h1 id="listing-title">Add item</h1><p>Neighbors borrow for free. You can set a refundable deposit.</p></div></div>
  <form class="card f listing-form" novalidate oninput="event.target.removeAttribute('aria-invalid')" onsubmit="submitListing(event)">
   <div class="listing-fields">
    <label><span>Title <small>(required)</small></span><input name="title" maxlength="100" required placeholder="e.g. Cordless drill"></label>
    <label><span>Category <small>(required)</small></span><select name="category" required>${categoryOptions('Choose a category')}</select></label>
    <label><span>Deposit amount (USD) <small>(required)</small></span><input name="depositAmount" type="number" inputmode="decimal" min="0" max="100000" step="0.01" required placeholder="0.00"><small>Enter 0 for no deposit.</small></label>
    <label><span>Quantity <small>(optional)</small></span><input name="qty" type="number" min="1" max="1000" step="1" placeholder="1"></label>
   </div>
   <div class="listing-upload">
    <label><span>Photo <small>(required)</small></span><input name="photo" type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" required
     aria-describedby="listing-photo-hint" onchange="previewListingPhoto(this)"></label>
    <small id="listing-photo-hint">JPG, PNG or WebP, under 5 MB.</small>
    <figure class="listing-preview" hidden><img alt="Photo preview"><figcaption></figcaption></figure>
   </div>
   <div class="err" id="listing-error" role="alert"></div>
   <div class="button-row"><button class="btn accent" type="submit">Publish item</button>
    <a class="btn secondary" href="${isAdmin()?'#item':'#home'}">Cancel</a></div>
  </form></section>`;
}
function clearListingPhoto(){
 if(listingPhotoUrl)URL.revokeObjectURL(listingPhotoUrl);
 listingPhotoUrl=null;
 listingPhotoReady=null;
 listingPhotoInvalid=false;
}
function setListingError(message){
 const error=$('#listing-error');
 if(error)error.textContent=message;
}
async function previewListingPhoto(input){
 clearListingPhoto();
 const preview=input.form.querySelector('.listing-preview');
 const image=preview.querySelector('img');
 preview.hidden=true;
 image.removeAttribute('src');
 input.removeAttribute('aria-invalid');
 setListingError('');
 const file=input.files[0];
 if(!file)return;
 const mime=file.type.toLowerCase();
 const supported=['image/jpeg','image/jpg','image/pjpeg','image/png','image/webp'].includes(mime)||
  ((!mime||mime==='application/octet-stream')&&/\.(jpe?g|png|webp)$/i.test(file.name));
 if(!supported||file.size===0||file.size>=maxListingPhoto){
  listingPhotoInvalid=true;
  input.value='';
  input.setAttribute('aria-invalid','true');
  setListingError(invalidListingPhoto);
  return;
 }
 const url=URL.createObjectURL(file);
 listingPhotoUrl=url;
 image.src=url;
 listingPhotoReady=image.decode().then(()=>true,()=>false);
 const valid=await listingPhotoReady;
 if(listingPhotoUrl!==url||!input.isConnected)return;
 if(valid){
  const size=file.size<1_000_000?file.size.toLocaleString('en-US')+' bytes':
   (file.size/1_000_000).toFixed(6).replace(/0+$/,'').replace(/\.$/,'')+' MB';
  preview.querySelector('figcaption').textContent='Photo preview · '+size;
  preview.hidden=false;
 }
 else{
  clearListingPhoto();
  listingPhotoInvalid=true;
  input.value='';
  input.setAttribute('aria-invalid','true');
  setListingError(invalidListingPhoto);
 }
}
async function submitListing(event){
 event.preventDefault();
 const form=event.target;
 if(busy)return;
 const fields=new FormData(form);
 const missing=Object.keys(requiredListingFields).filter(field=>field==='photo'?
  !form.elements.photo.files.length&&!listingPhotoInvalid:!String(fields.get(field)??'').trim());
 if(missing.length){
  missing.forEach(field=>form.elements[field].setAttribute('aria-invalid','true'));
  setListingError(requiredListingMessage+': '+missing.map(field=>requiredListingFields[field]).join(', ')+'.');
  form.elements[missing[0]].focus();
  return;
 }
 const ready=listingPhotoReady;
 if(listingPhotoInvalid||!ready||!await ready){
  setListingError(invalidListingPhoto);
  return;
 }
 if(!form.isConnected||ready!==listingPhotoReady)return;
 if(!form.elements.depositAmount.validity.valid){
  setListingError('Enter a valid deposit amount');
  form.elements.depositAmount.setAttribute('aria-invalid','true');
  form.elements.depositAmount.focus();
  return;
 }
 if(!form.elements.qty.validity.valid){
  setListingError('Enter a quantity between 1 and 1,000.');
  form.elements.qty.setAttribute('aria-invalid','true');
  form.elements.qty.focus();
  return;
 }
 setListingError('');
 const route=location.hash;
 action(fields,()=>{
  clearListingPhoto();
  if(location.hash===route){
   location.hash=isAdmin()?'#item':'#home';
   go();
   requestAnimationFrame(()=>$('#catalog')?.scrollIntoView({block:'start'}));
  }
  toast('Item published');
 },setListingError);
}
function memberShell(){
 const user=me();
 return `<div class="member-layout"><header class="member-nav"><div class="member-nav-inner">
  <a href="#home" class="brand" aria-label="Shelf home">${brandMark}Shelf</a>
  <nav aria-label="Member navigation">${MEMBER_NAV.map(([key,label,icon])=>`<a href="#${key}" ${rt===key?'class="active" aria-current="page"':''}>${ic(icon)}${label}</a>`).join('')}</nav>
  <div class="member-user"><span class="profile-avatar mini">${ini(user.name)}</span><span class="member-name">${esc(user.name.split(' ')[0])}</span>
  <button class="iconbtn" type="button" onclick="confirmLogout()" aria-label="Log out">${ic('logout')}</button></div></div></header>
  <main class="member-content">${memberView()}</main><footer class="member-footer"><strong>Shelf</strong><button class="photo-credits-link" type="button" onclick="showPhotoCredits()">Photo credits</button></footer></div>`;
}

function showPhotoCredits(){
 const credits=Object.values(gearPhotos).map(photo=>
  `<li>${esc(photo.name)} <a href="${esc(photo.source)}" target="_blank" rel="noopener noreferrer">${esc(photo.credit)}</a></li>`).join('');
 showModal(`<section role="dialog" aria-modal="true" aria-labelledby="photo-credits-title">
  <div class="modal-heading"><h2 id="photo-credits-title">Photo credits</h2><button class="iconbtn" type="button" onclick="closeM()" aria-label="Close">${ic('close')}</button></div>
  <ul class="photo-credit-list">${credits}</ul></section>`);
}

/* ---------- deposit checkout ---------- */
let depositView=null;
let depositPoll=0;
const checkoutUrl=token=>new URL('/#deposit='+token,location.origin).href;
const checkoutToken=()=>location.hash.startsWith('#deposit=')?location.hash.slice(9):null;

function showModal(markup,focus='button, input, a'){
 const modal=$('#modal');
 if(!modal.classList.contains('show'))modalOpener=document.activeElement;
 modal.innerHTML=markup;
 modal.classList.add('show');
 modal.querySelector(focus)?.focus();
}
function depositModalHtml(content){
 return `<section class="qr-modal" role="dialog" aria-modal="true" aria-labelledby="deposit-title">
  <div class="modal-heading"><div><span class="eyebrow">Demo checkout</span><h2 id="deposit-title">Refundable deposit</h2></div>
  <button class="iconbtn" type="button" onclick="closeM()" aria-label="Close deposit">${ic('close')}</button></div>${content}</section>`;
}
function paymentReceipt(checkout){
 const payment=checkout.payment;
 return `<div class="price-lines"><div><span>Deposit</span><strong>${money(payment.amount)}</strong></div>
 <div><span>Status</span><strong>${payment.status==='returned'?'Demo deposit returned':'Demo deposit held'}</strong></div>
 <div><span>Receipt</span><strong class="receipt-code">${esc(payment.receipt)}</strong></div></div>`;
}
const lockerSoon='<div class="handoff-note">'+ic('lockers')+'<span><b>Your locker will appear soon.</b> The owner is placing the item; you will see the locker number in My bookings once it is inside.</span></div>';
function renderDeposit(view,checkout){
 if(checkout.payment){
  const booking=db.bookings.find(row=>row.id===view.id);
  const note=checkout.payment.status!=='held'?'':booking?.handoff==='ready'?
   `<div class="handoff-note ready">${ic('lockers')}<span>Your item is waiting in <b>locker ${esc(booking.lockerNo)}</b>.</span></div>`:lockerSoon;
  showModal(depositModalHtml(`<p>${esc(checkout.equipment)}</p>${paymentReceipt(checkout)}${note}`));
  return;
 }
 const url=checkoutUrl(checkout.token);
 showModal(depositModalHtml(`<p>${esc(checkout.equipment)} · <strong>${money(checkout.amount)}</strong></p>
  <div class="qr-box"><img src="${qrCodeImage(url)}" width="170" height="170" alt="QR code for the demo deposit">
  <div><strong>Scan with your phone</strong><p>Pay the demo deposit on your phone or in this browser.</p>
   <a class="btn small" href="${esc(url)}" target="_blank" rel="noopener">Open checkout</a></div></div>
  <p class="mut" role="status" id="deposit-poll">Waiting for demo payment…</p>`));
 depositPoll=window.setInterval(()=>{
  if(Date.now()>=checkout.expiresAt){
   window.clearInterval(depositPoll);
   showModal(depositModalHtml(`<p>This QR code has expired.</p><button class="btn" onclick="openDeposit(${view.id})">Get a fresh QR code</button>`));
  }else refreshDeposit(view,checkout.token);
 },2500);
}
function qrCodeImage(url){
 const qr=qrcode(0,'M');
 qr.addData(url);
 qr.make();
 return qr.createDataURL(5,20);
}
async function openDeposit(id){
 window.clearInterval(depositPoll);
 const view={id};
 depositView=view;
 showModal(depositModalHtml('<p role="status">Preparing your checkout…</p>'));
 try{
  const checkout=await request({action:'deposit-link',id});
  if(depositView===view)renderDeposit(view,checkout);
 }catch(error){
  if(depositView===view)showModal(depositModalHtml(`<p role="alert">${esc(error.message)}</p>`));
 }
}
async function refreshDeposit(view,token){
 if(depositView!==view||view.refreshing)return;
 view.refreshing=true;
 try{
  const checkout=await request({action:'deposit-status',token});
  if(depositView!==view)return;
  if(checkout.payment){
   const latest=await request();
   if(depositView!==view)return;
   window.clearInterval(depositPoll);
   db=latest;go();renderDeposit(view,checkout);toast('Deposit paid. Your locker will appear soon.');
  }else if(checkout.bookingStatus!=='active'){
   window.clearInterval(depositPoll);
   showModal(depositModalHtml('<p>This booking is closed.</p>'));
  }
 }catch(error){
  if(depositView===view){
   $('#deposit-poll').textContent=error.message;
  }
 }finally{view.refreshing=false;}
}
function checkoutShell(body,eyebrow='Demo checkout'){
 return `<main class="checkout-page"><div class="checkout-wrap"><a class="brand" href="#mybookings">${brandMark}Shelf</a>
  <section class="card checkout-card"><span class="eyebrow">${eyebrow}</span>${body}<a class="checkout-return" href="#mybookings">Back to Shelf</a></section></div></main>`;
}
function renderCheckout(checkout){
 const closed=checkout.bookingStatus!=='active';
 const state=checkout.payment?(checkout.payment.status==='returned'?'Deposit returned':'Deposit paid'):closed?'Booking closed':'Pay refundable deposit';
 const details=checkout.payment?paymentReceipt(checkout):`<div class="price-lines"><div><span>Demo deposit</span><strong>${money(checkout.amount)}</strong></div></div>`;
 $('#app').innerHTML=checkoutShell(`<h1>${state}</h1><p>${esc(checkout.equipment)}</p>${details}
  ${checkout.payment?.status==='held'?lockerSoon:''}
  ${checkout.payment||closed?'':`<form class="f" onsubmit="submitDeposit(event)"><p class="mut">This simulates a payment. No money is charged.</p><div class="err" id="checkout-error" role="alert"></div>
  <button class="btn accent" type="submit">Pay ${money(checkout.amount)} · Demo</button></form>`}`);
}
async function loadCheckout(token){
 $('#app').innerHTML=checkoutShell('<h1>Checking your deposit</h1>');
 try{
  const checkout=await request({action:'deposit-status',token});
  if(checkoutToken()===token)renderCheckout(checkout);
 }catch(error){
  if(checkoutToken()===token && !$('#app').textContent.includes('demo has ended')){
   $('#app').innerHTML=checkoutShell(`<h1>Checkout unavailable</h1><p>${esc(error.message)}. Open a fresh QR code from your booking.</p>`);
  }
 }
}
async function submitDeposit(event){
 event.preventDefault();
 const token=checkoutToken(),button=event.target.querySelector('button');
 if(!token||button.disabled)return;
 button.disabled=true;
 try{
  const checkout=await request({action:'deposit-pay',token});
  if(checkoutToken()===token)renderCheckout(checkout);
 }catch(error){
  if($('#checkout-error'))$('#checkout-error').textContent=error.message;
 }finally{button.disabled=false;}
}

/* ---------- QR returns ---------- */
let returnView=null;
let returnPoll=0;
const returnToken=()=>location.hash.startsWith('#return=')?location.hash.slice(8):null;
const returnUrl=token=>new URL('/#return='+token,location.origin).href;

function returnModal(content){
 return `<section class="qr-modal" role="dialog" aria-modal="true" aria-labelledby="return-qr-title">
  <div class="modal-heading"><div><span class="eyebrow">Locker handoff</span><h2 id="return-qr-title">Return via QR</h2></div>
  <button class="iconbtn" type="button" onclick="closeM()" aria-label="Close return">${ic('close')}</button></div>${content}</section>`;
}
function returnSummary(result){
 return `<div class="price-lines">
 <div><span>Due date</span><strong>${dateLabel(result.dueDate)}</strong></div>
 ${result.returnedOn?`<div><span>Returned on</span><strong>${dateLabel(result.returnedOn)}</strong></div>`:''}
 ${result.payment?.status==='returned'?'<div><span>Deposit</span><strong>Demo deposit returned</strong></div>':''}
 </div>`;
}
async function openReturn(id){
 window.clearInterval(returnPoll);
 const view={id};
 returnView=view;
 showModal(returnModal('<p role="status">Preparing your return code…</p>'));
 try{
  const link=await request({action:'return-link',id});
  if(returnView!==view)return;
  const url=returnUrl(link.token);
  showModal(returnModal(`<p>${esc(link.equipment)} · Due ${dateLabel(link.dueDate)}</p>
   <div class="qr-box"><img src="${qrCodeImage(url)}" width="170" height="170" alt="QR code for returning the item">
   <div><strong>Scan with your phone</strong><p>Sign in to Shelf to confirm the return, or open the confirmation here.</p>
   <a class="btn small" href="${esc(url)}" target="_blank" rel="noopener">Open return</a></div></div>
   <p class="mut" role="status" id="return-poll">Waiting for return confirmation…</p>`));
  returnPoll=window.setInterval(()=>refreshReturn(view,link),2500);
 }catch(error){
  if(returnView===view)showModal(returnModal(`<p role="alert">${esc(error.message)}</p>`));
 }
}
async function refreshReturn(view,link){
 if(returnView!==view||view.refreshing)return;
 if(Date.now()>=link.expiresAt){
  window.clearInterval(returnPoll);
  showModal(returnModal(`<p>This QR code has expired.</p><button class="btn" onclick="openReturn(${view.id})">Get a fresh QR code</button>`));
  return;
 }
 view.refreshing=true;
 try{
  const result=await request({action:'return-status',token:link.token});
  if(returnView!==view)return;
  if(result.status==='active')return;
  const latest=await request();
  if(returnView!==view)return;
  window.clearInterval(returnPoll);
  db=latest;
  go();
  const message=result.returnedOn?'Item returned':'Booking closed';
  showModal(returnModal(`<p role="status"><strong>${message}</strong> · ${esc(result.equipment)}</p>${returnSummary(result)}`));
 }catch(error){
  if(returnView===view&&$('#return-poll'))$('#return-poll').textContent=error.message;
 }finally{view.refreshing=false;}
}
function renderReturnPage(result){
 const state=result.returnedOn?'Item returned':result.status==='active'?'Return item':'Booking closed';
 const instructions=result.status==='active'?`<form class="f" onsubmit="submitReturn(event)">
  <p class="mut">Place the equipment back in the locker before confirming. You can return it before the due date.</p>
  <div class="err" id="return-error" role="alert"></div>
  <button type="submit" class="btn accent">Confirm return</button></form>`:'';
 $('#app').innerHTML=checkoutShell(`<h1>${state}</h1><p>${esc(result.equipment)}</p>${returnSummary(result)}${instructions}`,'Locker handoff');
}
async function loadReturnPage(token){
 $('#app').innerHTML=checkoutShell('<h1>Checking your return</h1>','Locker handoff');
 try{
  const result=await request({action:'return-status',token});
  if(returnToken()===token)renderReturnPage(result);
 }catch(error){
  if(returnToken()===token&&db?.me){
   $('#app').innerHTML=checkoutShell(`<h1>Return unavailable</h1><p>${esc(error.message)}</p>`,'Locker handoff');
  }
 }
}
async function submitReturn(event){
 event.preventDefault();
 const token=returnToken(),button=event.target.querySelector('button');
 if(!token||button.disabled)return;
 button.disabled=true;
 try{
  const result=await request({action:'return-confirm',token});
  if(returnToken()!==token)return;
  renderReturnPage(result);
  const latest=await request();
  if(returnToken()===token)db=latest;
 }catch(error){
  if($('#return-error'))$('#return-error').textContent=error.message;
 }finally{button.disabled=false;}
}

/* ---------- shell + router ---------- */
const view=()=>rt==='additem'?addItemView():rt=='dashboard'?(q.trim()?globalSearch():dash()):rt=='reports'?rep():rt=='settings'?sett():table(rt);
function shell(){
 const u=me(),i=ini(u.name);
 return `<div class="app"><aside id="sidebar"><div class="brand">${brandMark}Shelf</div><nav>${NAV.map(n=>`<a href="#${n[0]}" class="${rt==n[0]?'on':''}" ${rt==n[0]?'aria-current="page"':''}>${ic(n[0])}${n[1]}</a>`).join('')}</nav>
 <div class="usr"><i class="av">${i}</i><div><b>${esc(u.name)}</b><small>${esc(u.email)}</small></div></div></aside>
 <div class="main"><div class="top"><button class="burger" onclick="document.querySelector('aside').classList.toggle('open')" aria-label="Open menu">☰</button>
 ${rt==='additem'?'<span class="top-spacer"></span>':`<input aria-label="Search for users, items, bookings" placeholder="Search for users, items, bookings" value="${esc(q)}" oninput="q=this.value;$('#pg').innerHTML=view()">`}<button class="iconbtn" onclick="confirmLogout()" title="Log out" aria-label="Log out">${ic('logout')}</button><i class="av">${i}</i></div>
 <div class="page" id="pg">${view()}</div></div></div>`;
}
function go(){
 if(!db)return;
 const returnCode=returnToken();
 if(returnCode!==null){
  if(db.me)loadReturnPage(returnCode);
  else $('#app').innerHTML=auth('login','Sign in with the Shelf account that booked this item.');
  return;
 }
 const route=location.hash.slice(1)||(isAdmin()?'dashboard':'home');
 if(!db.me){$('#app').innerHTML=auth(route==='signup'?'signup':'login');return;}
 const allowed=route==='additem'||(isAdmin()?NAV:MEMBER_NAV).some(n=>n[0]===route);
 rt=allowed?route:isAdmin()?'dashboard':'home';
 $('#app').innerHTML=isAdmin()?shell():memberShell();
 if(rt==='additem')window.scrollTo(0,0);
}
/* ---------- live refresh: lockers appear without reloading ---------- */
const liveRoutes=['home','mybookings','mylocker','dashboard','booking','lockers'];
const readyLockers=state=>new Set((state?.bookings??[]).filter(b=>b.handoff==='ready').map(b=>b.id));
window.setInterval(async()=>{
 if(!db?.me||busy||document.hidden||$('#modal.show')||!liveRoutes.includes(rt)||location.hash.includes('='))return;
 const active=document.activeElement;
 if(active&&['INPUT','SELECT','TEXTAREA'].includes(active.tagName))return;
 try{
  const latest=await request();
  if(busy||$('#modal.show')||JSON.stringify(latest)===JSON.stringify(db))return;
  const before=readyLockers(db),wasAdmin=isAdmin();
  db=latest;go();
  if(!wasAdmin)db.bookings.filter(b=>b.handoff==='ready'&&!before.has(b.id))
   .forEach(b=>toast(`${b.item} is ready in locker ${b.lockerNo}`));
 }catch{}
},6000);
let navigation=0;
window.onhashchange=async()=>{
 const current=++navigation;
 q='';selectedCategory='';closeM(true);
 window.scrollTo(0,0);
 clearListingPhoto();
 const token=checkoutToken();
 if(token!==null){loadCheckout(token);return;}
 go();
 if(!db?.me||rt==='additem'||returnToken()!==null)return;
 try{
  const latest=await request();
  if(current===navigation&&!busy){db=latest;go();}
 }catch(error){toast(error.message);}
};
$('#app').innerHTML='<div class="auth-simple"><div class="card">Loading Shelf…</div></div>';
request().then(state=>{
 db=state;
 const token=checkoutToken();
 if(token!==null)loadCheckout(token);
 else go();
}).catch(error=>{
 if(!$('#app').textContent.includes('demo has ended')){
  $('#app').innerHTML='<div class="auth-simple"><div class="card"><h2>Shelf</h2><p>'+esc(error.message)+'</p><button class="btn" onclick="location.reload()">Try again</button></div></div>';
 }
});
