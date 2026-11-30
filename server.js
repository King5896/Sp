const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { URL } = require('url');

const PORT = process.env.PORT || 8787;
const HOST = process.env.HOST || '0.0.0.0';
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const PUBLIC_DIR = path.join(__dirname, 'public');
const ROLES = ['Super Admin', 'Officer in Charge', 'Security Officer'];
const VERIFY_RADIUS_M = 5;
const MAP_LINK_ERROR = 'Could not read GPS coordinates from that map link. Please paste a Google Maps share link.';
const DEFAULT_LOCATIONS = [
  { name: 'DoubleTree by Hilton Weerawila Rajawarna Resort', address: 'Weerawila Watta, Wirawila 82632', area: 'Wirawila', latitude: 6.282993, longitude: 81.2320366, status: 'Active' },
  { name: 'Team Village Hilton Weerawila', address: '76FJ+7G, Wirawila', area: 'Wirawila', latitude: 6.273218, longitude: 81.231348, status: 'Active' },
  { name: 'Stores Point', address: '76MM+98F Wirawila', area: 'DoubleTree by Hilton Weerawila', latitude: 6.2834483, longitude: 81.2332991, status: 'Active' },
  { name: 'Pool Point', address: '76JM+R9F Wirawila', area: 'DoubleTree by Hilton Weerawila', latitude: 6.2820503, longitude: 81.2334238, status: 'Active' },
  { name: 'Indian Point', address: '76JM+89J Wirawila', area: 'DoubleTree by Hilton Weerawila', latitude: 6.2808495, longitude: 81.2333936, status: 'Active' },
  { name: 'Chiller Zone', address: '76JJ+GP7 Wirawila', area: 'DoubleTree by Hilton Weerawila', latitude: 6.2812895, longitude: 81.2317893, status: 'Active' },
  { name: 'Spoon Bill', address: '76MM+329 Wirawila', area: 'DoubleTree by Hilton Weerawila', latitude: 6.2826545, longitude: 81.2326114, status: 'Active' },
  { name: 'Redshank', address: '76JJ+QXV Wirawila', area: 'DoubleTree by Hilton Weerawila', latitude: 6.2819933, longitude: 81.2324082, status: 'Active' }
];

fs.mkdirSync(DATA_DIR, { recursive: true });
function emptyDb(){ return { users:[], sessions:{}, officers:[], officersInCharge:[], locations:[], patrols:[], incidents:[], audit:[], linkCodes:[], meta:{} }; }
function normalizeRole(role){ if(role==='Administrator') return 'Super Admin'; if(role==='Supervisor') return 'Officer in Charge'; return ROLES.includes(role) ? role : 'Security Officer'; }
function numOrBlank(v){ if(v===undefined || v===null || v==='') return ''; const n=Number(v); return Number.isFinite(n) ? n : String(v); }
function numOrNull(v){ if(v===undefined || v===null || v==='') return null; const n=Number(v); return Number.isFinite(n) ? n : null; }
function pad2(n){ return String(n).padStart(2,'0'); }
function formatDateLocal(d){ return `${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())}`; }
function formatTimeLocal(d){ return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`; }
function validCoords(lat,lng){ return Number.isFinite(lat) && Number.isFinite(lng) && lat>=-90 && lat<=90 && lng>=-180 && lng<=180 && !(lat===0 && lng===0); }
function coordPair(lat,lng){ lat=Number(lat); lng=Number(lng); return validCoords(lat,lng) ? { latitude:lat, longitude:lng } : null; }
function extractCoordsFromText(text){
  if(!text) return null;
  let s=String(text);
  try{ s=decodeURIComponent(s); }catch{}
  s=s.replace(/\\u0026/gi,'&').replace(/%21/gi,'!').replace(/%2c/gi,',').replace(/%3d/gi,'=').replace(/%26/gi,'&').replace(/\\\//g,'/');
  try{ s=decodeURIComponent(s); }catch{}
  const patterns=[
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
    /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
    /[?&](?:q|query|ll|center|destination|daddr)=(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/i,
    /\/maps\/(?:search|dir)\/[^?#]*?(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/i,
    /"latitude"\s*:\s*(-?\d+(?:\.\d+)?)\s*,\s*"longitude"\s*:\s*(-?\d+(?:\.\d+)?)/i,
    /"lat"\s*:\s*(-?\d+(?:\.\d+)?)\s*,\s*"lng"\s*:\s*(-?\d+(?:\.\d+)?)/i,
    /center[=:]\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/i,
    /\[\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\]/,
    /\b(-?\d{1,2}\.\d{4,})\s*,\s*(-?\d{1,3}\.\d{4,})\b/
  ];
  for(const re of patterns){ const m=s.match(re); if(m){ const c=coordPair(m[1],m[2]); if(c) return c; } }
  return null;
}
function isAllowedMapUrl(u){
  const host=u.hostname.toLowerCase();
  if(host==='maps.app.goo.gl' || host==='goo.gl') return true;
  if(host.startsWith('maps.google.')) return true;
  if((host==='www.google.com' || host==='google.com' || host.startsWith('www.google.') || host.startsWith('google.')) && u.pathname.startsWith('/maps')) return true;
  return false;
}
async function resolveMapLink(link){
  const raw=String(link||'').trim();
  if(!raw) throw new Error(MAP_LINK_ERROR);
  let url;
  try{ url=new URL(raw); }catch{ throw new Error(MAP_LINK_ERROR); }
  if(!['http:','https:'].includes(url.protocol) || !isAllowedMapUrl(url)) throw new Error(MAP_LINK_ERROR);
  let coords=extractCoordsFromText(url.toString());
  if(coords) return coords;
  let current=url;
  for(let i=0;i<6;i++){
    let res;
    try{
      res=await fetch(current.toString(), { redirect:'manual', headers:{ 'User-Agent':'Mozilla/5.0 SECURITY-PATROL location resolver', 'Accept':'text/html,application/xhtml+xml' }, signal:AbortSignal.timeout(8000) });
    }catch{ throw new Error(MAP_LINK_ERROR); }
    coords=extractCoordsFromText(res.url || current.toString());
    if(coords) return coords;
    if([301,302,303,307,308].includes(res.status)){
      const loc=res.headers.get('location');
      if(!loc) break;
      try{ current=new URL(loc, current); }catch{ break; }
      coords=extractCoordsFromText(current.toString());
      if(coords) return coords;
      if(!isAllowedMapUrl(current)) break;
      continue;
    }
    try{
      const text=await res.text();
      coords=extractCoordsFromText(text.slice(0,2000000));
      if(coords) return coords;
      const refresh=text.match(/http-equiv=["']refresh["'][^>]*content=["'][^"']*url=([^"']+)["']/i);
      if(refresh){
        try{ current=new URL(refresh[1], current); }catch{ break; }
        coords=extractCoordsFromText(current.toString());
        if(coords) return coords;
        if(isAllowedMapUrl(current)) continue;
      }
    }catch{}
    break;
  }
  throw new Error(MAP_LINK_ERROR);
}
function haversineM(lat1,lng1,lat2,lng2){
  const R=6371000;
  const toRad=x=>x*Math.PI/180;
  const dLat=toRad(lat2-lat1), dLng=toRad(lng2-lng1);
  const a=Math.sin(dLat/2)**2 + Math.cos(toRad(lat1))*Math.cos(toRad(lat2))*Math.sin(dLng/2)**2;
  return 2*R*Math.asin(Math.min(1,Math.sqrt(a)));
}
function round1(n){ return Math.round(n*10)/10; }
function normalizeCheckpoint(cp, locations){
  const loc=(locations||[]).find(l=>l.id===cp.locationId);
  const completed = cp.status==='Completed' || !!cp.arrivalAt;
  return {
    id: cp.id || id('CHK'),
    locationId: cp.locationId || null,
    name: cp.name || (loc ? loc.name : 'Checkpoint'),
    latitude: numOrNull(cp.latitude ?? (loc ? loc.latitude : null)),
    longitude: numOrNull(cp.longitude ?? (loc ? loc.longitude : null)),
    status: completed ? 'Completed' : 'Pending',
    arrivalAt: cp.arrivalAt || null,
    arrivalLatitude: numOrNull(cp.arrivalLatitude),
    arrivalLongitude: numOrNull(cp.arrivalLongitude),
    verified: !!cp.verified,
    distanceM: numOrNull(cp.distanceM),
    verificationMethod: cp.verificationMethod || (cp.verified ? 'gps' : (completed ? 'manual' : null)),
    lastVerifyAt: cp.lastVerifyAt || null,
    lastDistanceM: numOrNull(cp.lastDistanceM),
    verifyAttempts: Number(cp.verifyAttempts || 0)
  };
}
function normalizePatrol(p, locations){
  const locs=locations || [];
  let checkpoints=Array.isArray(p.checkpoints) ? p.checkpoints.map(cp=>normalizeCheckpoint(cp, locs)) : [];
  if(!checkpoints.length && p.locationId){
    const loc=locs.find(l=>l.id===p.locationId);
    const completed = p.status==='Completed' || Number(p.completedCheckpoints||0)>0;
    checkpoints=[normalizeCheckpoint({ locationId:p.locationId, name:loc?loc.name:'Checkpoint', latitude:loc?loc.latitude:null, longitude:loc?loc.longitude:null, status:completed?'Completed':'Pending', arrivalAt:completed?(p.endedAt||p.createdAt||null):null }, locs)];
  }
  const startedAt=p.startedAt || p.createdAt || (p.date ? `${p.date}T${p.startTime || '00:00:00'}` : now());
  const startedDate=new Date(startedAt);
  const completedCount=checkpoints.filter(cp=>cp.status==='Completed').length;
  const allCompleted=checkpoints.length>0 && completedCount===checkpoints.length;
  const status = p.status==='Cancelled' ? 'Cancelled' : (allCompleted ? 'Completed' : (checkpoints.length ? 'In Progress' : (p.status || 'In Progress')));
  const endedAt=p.endedAt || (status==='Completed' ? (checkpoints.map(cp=>cp.arrivalAt).filter(Boolean).sort().pop() || p.createdAt || startedAt) : null);
  const endedDate=endedAt ? new Date(endedAt) : null;
  return {
    ...p,
    locationId: p.locationId || (checkpoints[0] ? checkpoints[0].locationId : null),
    checkpoints,
    startedAt,
    endedAt,
    date: p.date || (!isNaN(startedDate) ? formatDateLocal(startedDate) : String(startedAt).slice(0,10)),
    startTime: (!isNaN(startedDate) ? formatTimeLocal(startedDate) : (p.startTime || '')),
    endTime: endedDate && !isNaN(endedDate) ? formatTimeLocal(endedDate) : (p.endTime || ''),
    completedCheckpoints: checkpoints.length ? completedCount : Number(p.completedCheckpoints||0),
    missedCheckpoints: Number(p.missedCheckpoints||0),
    status
  };
}
function normalizeDb(raw){
  const db = { ...emptyDb(), ...(raw || {}) };
  db.users = (db.users || []).map(u => ({ ...u, role: normalizeRole(u.role), officerInChargeId: u.officerInChargeId || u.supervisorId || null, supervisorId: undefined, mustChangePassword: normalizeRole(u.role)==='Super Admin' ? !!u.mustChangePassword : false }));
  db.officersInCharge = (db.officersInCharge || db.supervisors || []).map(s => ({ id:s.id, name:s.name || '', mobile:s.mobile || '', email:s.email || '', location:s.location || '', createdAt:s.createdAt || now() }));
  delete db.supervisors;
  db.officers = (db.officers || []).map(o => ({ ...o, officerInChargeId: o.officerInChargeId || o.supervisorId || null, supervisorId: undefined }));
  db.locations = (db.locations || []).map(l => ({ ...l, latitude: numOrBlank(l.latitude ?? l.lat), longitude: numOrBlank(l.longitude ?? l.lng), lat: undefined, lng: undefined, parentId: l.parentId || null, mapLink: l.mapLink || l.googleMapsLink || l.mapUrl || '', googleMapsLink: undefined, mapUrl: undefined }));
  const locIds = new Set(db.locations.map(l=>l.id));
  db.locations.forEach(l=>{ const parent=db.locations.find(x=>x.id===l.parentId); if(!l.parentId || l.parentId===l.id || !locIds.has(l.parentId) || !parent || parent.parentId) l.parentId=null; });
  db.patrols = (db.patrols || []).map(p => normalizePatrol(p, db.locations));
  db.incidents = (db.incidents || []).map(i => ({ ...i, photoDataUrl: i.photoDataUrl || '', photoName: i.photoName || '', reportedBy: i.reportedBy || '', reporterName: i.reporterName || '' }));
  delete db.attendance;
  db.sessions = db.sessions || {};
  db.meta = db.meta || {};
  return db;
}
function loadDb(){ try { return normalizeDb(JSON.parse(fs.readFileSync(DB_FILE,'utf8'))); } catch { return emptyDb(); } }
function saveDb(){ fs.writeFileSync(DB_FILE, JSON.stringify(db,null,2)); }
let db = loadDb();
function id(prefix){ return prefix + '-' + crypto.randomBytes(5).toString('hex'); }
function now(){ return new Date().toISOString(); }
function seedDefaultLocations(){ if(db.meta.locationsSeeded) return; for(const loc of DEFAULT_LOCATIONS){ if(!db.locations.some(l=>String(l.name||'').toLowerCase()===loc.name.toLowerCase())) db.locations.push({ id:id('LOC'), ...loc, parentId:null, mapLink:'', createdAt:now() }); } db.meta.locationsSeeded = true; }
seedDefaultLocations();
saveDb();
function hashPassword(password){ const salt = crypto.randomBytes(16).toString('hex'); const hash = crypto.scryptSync(password, salt, 64).toString('hex'); return salt + ':' + hash; }
function verifyPassword(password, stored){ try{ if(!stored || !stored.includes(':')) return false; const [salt, hash] = stored.split(':'); const test = crypto.scryptSync(String(password || ''), salt, 64); const expected = Buffer.from(hash,'hex'); return expected.length===test.length && crypto.timingSafeEqual(expected, test); }catch{ return false; } }
function publicUser(u){ return u ? { id:u.id, username:u.username, name:u.name, role:normalizeRole(u.role), officerId:u.officerId||null, officerInChargeId:u.officerInChargeId||null, active:u.active!==false, mustChangePassword:normalizeRole(u.role)==='Super Admin' ? !!u.mustChangePassword : false, lastLoginAt:u.lastLoginAt||null, telegramLinked:!!u.telegramChatId } : null; }
function botAuthed(req){ return process.env.BOT_API_KEY && req.headers['x-bot-key']===process.env.BOT_API_KEY; }
function botUser(chatId){ return db.users.find(x=>String(x.telegramChatId||'')===String(chatId) && x.active!==false); }
function audit(actor, action, details){ db.audit.unshift({ id:id('AUD'), at:now(), actor: actor ? actor.username : 'system', action, details }); db.audit = db.audit.slice(0,500); }
function send(res, status, body, type='application/json'){ const data = type==='application/json' ? JSON.stringify(body) : body; res.writeHead(status, {'Content-Type': type + '; charset=utf-8', 'Cache-Control':'no-store'}); res.end(data); }
function parseBody(req){ return new Promise(resolve=>{ let raw=''; let tooLarge=false; req.on('data', c=>{ raw += c; if(raw.length > 6000000) tooLarge=true; }); req.on('end', ()=>{ if(tooLarge) return resolve({ __tooLarge:true }); try{ resolve(raw ? JSON.parse(raw) : {}); }catch{ resolve({}); } }); }); }
function cookies(req){ const out={}; (req.headers.cookie||'').split(';').forEach(p=>{ const i=p.indexOf('='); if(i>0) out[p.slice(0,i).trim()] = decodeURIComponent(p.slice(i+1).trim()); }); return out; }
function currentUser(req){ const token = cookies(req).sp_session; const s = token && db.sessions[token]; if(!s || s.expires < Date.now()) return null; const u = db.users.find(x=>x.id===s.userId && x.active!==false); return u || null; }
function isSuperAdmin(u){ return !!u && normalizeRole(u.role)==='Super Admin'; }
function isManager(u){ return !!u && (normalizeRole(u.role)==='Super Admin' || normalizeRole(u.role)==='Officer in Charge'); }
function nextOfficerId(){ const nums = db.officers.map(o=>parseInt(String(o.officerId||'').replace('SEC-',''),10)).filter(n=>!isNaN(n)); return 'SEC-' + (Math.max(1000, ...nums) + 1); }
function visibleOfficerIds(u){ if(isManager(u)) return db.officers.map(o=>o.id); if(normalizeRole(u.role)==='Security Officer') return u.officerId ? [u.officerId] : []; return []; }
function filteredData(u){ const ids = new Set(visibleOfficerIds(u)); const manager = isManager(u); return { user:publicUser(u), officers:db.officers.filter(o=>ids.has(o.id)), officersInCharge:db.officersInCharge, locations:db.locations, patrols:db.patrols.filter(p=>ids.has(p.officerId)), incidents: manager ? db.incidents : db.incidents.filter(i=>i.officerId===u.officerId), users:manager?db.users.map(publicUser):[], audit:isSuperAdmin(u)?db.audit.slice(0,100):[] }; }
function createUser({username,password,name,role,officerId=null,officerInChargeId=null,mustChangePassword=true}){ username=String(username||'').trim().toLowerCase(); role=normalizeRole(role); if(!username) throw new Error('Username is required.'); if(role==='Super Admin' && (!password || String(password).length<6)) throw new Error('Super Admin password must be at least 6 characters.'); if(db.users.some(u=>u.username===username)) throw new Error('Username already exists.'); const u={id:id('USR'), username, passwordHash: role==='Super Admin' ? hashPassword(String(password)) : null, name:name||username, role, officerId, officerInChargeId, active:true, mustChangePassword: role==='Super Admin' ? !!mustChangePassword : false, createdAt:now(), lastLoginAt:null}; db.users.push(u); return u; }
function requireManager(res,u){ if(!isManager(u)){ send(res,403,{error:'Officer in Charge or Super Admin access required.'}); return false; } return true; }
function requireSuperAdmin(res,u){ if(!isSuperAdmin(u)){ send(res,403,{error:'Super Admin access required.'}); return false; } return true; }
function pick(obj, fields){ const out={}; for(const f of fields){ if(obj[f] !== undefined) out[f]=obj[f]; } return out; }
function cleanPhoto(body){ const p=String(body.photoDataUrl || ''); if(!p) return ''; if(p.length > 2800000) throw new Error('Photo is too large. Please choose a smaller photo.'); if(!/^data:image\/(png|jpeg|jpg|webp);base64,/.test(p)) throw new Error('Photo must be a PNG, JPG or WebP image.'); return p; }
function locationById(locationId){ return db.locations.find(l=>l.id===locationId); }
function validateLocationParent(parentId, selfId=null){
  if(parentId===undefined || parentId===null || parentId==='') return null;
  const parent=locationById(parentId);
  if(!parent) throw new Error('Main location not found.');
  if(parent.id===selfId) throw new Error('A location cannot be its own main location.');
  if(parent.parentId) throw new Error('Sub-locations can only be added under a main location.');
  if(selfId && db.locations.some(l=>l.parentId===selfId)) throw new Error('A main location with sub-locations cannot become a sub-location.');
  return parent.id;
}
async function locationCoordsFromBody(body, existing=null){
  const mapLinkRaw = body.mapLink ?? body.googleMapsLink ?? body.mapUrl;
  const hasMapLinkField = mapLinkRaw !== undefined;
  const mapLink = hasMapLinkField ? String(mapLinkRaw || '').trim() : (existing ? existing.mapLink || '' : '');
  let latitude = existing ? numOrBlank(existing.latitude) : '';
  let longitude = existing ? numOrBlank(existing.longitude) : '';
  if(body.latitude!==undefined || body.lat!==undefined) latitude=numOrBlank(body.latitude ?? body.lat);
  if(body.longitude!==undefined || body.lng!==undefined) longitude=numOrBlank(body.longitude ?? body.lng);
  if(mapLink){
    const coords=await resolveMapLink(mapLink);
    latitude=coords.latitude;
    longitude=coords.longitude;
  }
  return { mapLink, latitude, longitude };
}
function requireSecurityOfficer(res,u){ if(normalizeRole(u.role)!=='Security Officer'){ send(res,403,{error:'Only Security Officers can start, submit or verify patrols.'}); return false; } return true; }
function patrolCheckpoint(patrol, checkpointId){ return (patrol.checkpoints||[]).find(cp=>cp.id===checkpointId); }
function refreshPatrolProgress(patrol){
  const checkpoints=patrol.checkpoints||[];
  patrol.completedCheckpoints=checkpoints.filter(cp=>cp.status==='Completed').length;
  if(checkpoints.length && patrol.completedCheckpoints===checkpoints.length){
    patrol.status='Completed';
    patrol.endedAt=patrol.endedAt || checkpoints.map(cp=>cp.arrivalAt).filter(Boolean).sort().pop() || now();
    patrol.endTime=formatTimeLocal(new Date(patrol.endedAt));
  } else if(patrol.status!=='Cancelled'){
    patrol.status='In Progress';
    patrol.endedAt=null;
    patrol.endTime='';
  }
}
function checkpointTargetCoords(cp){
  const loc=cp.locationId ? locationById(cp.locationId) : null;
  const latitude=numOrNull(loc ? loc.latitude : cp.latitude);
  const longitude=numOrNull(loc ? loc.longitude : cp.longitude);
  return validCoords(latitude,longitude) ? { latitude, longitude } : null;
}

async function api(req,res,url){
  const method=req.method, p=url.pathname;
  if(p==='/api/status' && method==='GET'){ const u=currentUser(req); return send(res,200,{setupRequired:db.users.length===0, user:publicUser(u)}); }
  const body = ['POST','PUT','PATCH'].includes(method) ? await parseBody(req) : {};
  if(body.__tooLarge) return send(res,413,{error:'Request is too large.'});
  if(p==='/api/setup' && method==='POST'){ if(db.users.length) return send(res,409,{error:'Setup already completed.'}); try{ const u=createUser({username:body.username,password:body.password,name:body.name||'Super Admin',role:'Super Admin',mustChangePassword:false}); audit(u,'setup','Super Admin created'); saveDb(); return send(res,201,{user:publicUser(u)}); }catch(e){ return send(res,400,{error:e.message}); } }
  if(p==='/api/login' && method==='POST'){ const u=db.users.find(x=>x.username===String(body.username||'').trim().toLowerCase() && x.active!==false); if(!u) return send(res,401,{error:'Invalid username.'}); if(isSuperAdmin(u) && !verifyPassword(body.password, u.passwordHash)) return send(res,401,{error:'Invalid username or password.'}); const token=crypto.randomBytes(32).toString('hex'); db.sessions[token]={userId:u.id, expires:Date.now()+12*60*60*1000}; u.lastLoginAt=now(); audit(u,'login','Signed in'); saveDb(); res.setHeader('Set-Cookie', `sp_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=43200`); return send(res,200,{user:publicUser(u)}); }
  if(p.startsWith('/api/bot/')){ if(!botAuthed(req)) return send(res,403,{error:'Bot access denied.'});
    if(p==='/api/bot/link' && method==='POST'){ const lc=(db.linkCodes||[]).find(x=>x.code===String(body.code||'') && x.expires>Date.now()); if(!lc) return send(res,400,{error:'Invalid or expired code.'}); const target=db.users.find(x=>x.id===lc.userId); if(!target) return send(res,404,{error:'User not found.'}); target.telegramChatId=String(body.chatId); db.linkCodes=db.linkCodes.filter(x=>x!==lc); audit(target,'telegram.link','Telegram linked'); saveDb(); return send(res,200,{user:publicUser(target)}); }
    const bu=botUser(body.chatId || url.searchParams.get('chatId')); if(!bu) return send(res,401,{error:'Telegram account is not linked.'});
    if(p==='/api/bot/me' && method==='GET'){ const ids=new Set(visibleOfficerIds(bu)); return send(res,200,{user:publicUser(bu), patrols:db.patrols.filter(x=>ids.has(x.officerId)).slice(0,10), incidents:(isManager(bu)?db.incidents:db.incidents.filter(x=>x.officerId===bu.officerId)).slice(0,10), locations:db.locations}); }
    if(p==='/api/bot/incident' && method==='POST'){ const inc={id:id('INC'), officerId:bu.officerId||null, patrolRef:body.patrolRef||'', title:body.title||'Telegram report', description:body.description||'', severity:body.severity||'Low', status:'Open', photoDataUrl:'', photoName:'', reportedBy:bu.username, reporterName:bu.name, createdAt:now()}; db.incidents.unshift(inc); audit(bu,'telegram.incident',inc.title); saveDb(); return send(res,201,inc); }
    return send(res,404,{error:'Bot endpoint not found.'}); }
  const u=currentUser(req); if(!u) return send(res,401,{error:'Please sign in.'});
  if(p==='/api/logout' && method==='POST'){ const token=cookies(req).sp_session; if(token) delete db.sessions[token]; saveDb(); res.setHeader('Set-Cookie','sp_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0'); return send(res,200,{ok:true}); }
  if(p==='/api/change-password' && method==='POST'){ if(!requireSuperAdmin(res,u)) return; if(!body.password || String(body.password).length<6) return send(res,400,{error:'Password must be at least 6 characters.'}); u.passwordHash=hashPassword(String(body.password)); u.mustChangePassword=false; audit(u,'password','Password changed'); saveDb(); return send(res,200,{user:publicUser(u)}); }
  if(p==='/api/data' && method==='GET') return send(res,200,filteredData(u));
  if(p==='/api/officers' && method==='POST'){ if(!requireManager(res,u)) return; const officer={id:id('OFF'), officerId:nextOfficerId(), fullName:body.fullName||'', nic:body.nic||'', mobile:body.mobile||'', email:body.email||'', address:body.address||'', emergencyContact:body.emergencyContact||'', designation:body.designation||'Security Officer', joiningDate:body.joiningDate||'', officerInChargeId:body.officerInChargeId||null, locationId:body.locationId||null, shift:body.shift||'Day', status:body.status||'Active', createdAt:now(), updatedAt:now()}; if(!officer.fullName) return send(res,400,{error:'Full name is required.'}); db.officers.push(officer); if(body.createLogin){ try{ createUser({username:body.username||officer.officerId.toLowerCase(), name:officer.fullName, role:'Security Officer', officerId:officer.id}); }catch(e){ db.officers.pop(); return send(res,400,{error:e.message}); } } audit(u,'officer.create',officer.officerId); saveDb(); return send(res,201,officer); }
  if(p.startsWith('/api/officers/') && method==='PUT'){ if(!requireManager(res,u)) return; const o=db.officers.find(x=>x.id===p.split('/').pop()); if(!o) return send(res,404,{error:'Officer not found.'}); const updates=pick(body,['fullName','nic','mobile','email','address','emergencyContact','designation','joiningDate','locationId','shift','status']); if(body.officerInChargeId!==undefined) updates.officerInChargeId=body.officerInChargeId||null; Object.assign(o, updates, {updatedAt:now()}); audit(u,'officer.update',o.officerId); saveDb(); return send(res,200,o); }
  if(p.startsWith('/api/officers/') && method==='DELETE'){ if(!requireManager(res,u)) return; const oid=p.split('/').pop(); db.officers=db.officers.filter(x=>x.id!==oid); db.users.forEach(x=>{ if(x.officerId===oid) x.active=false; }); audit(u,'officer.delete',oid); saveDb(); return send(res,200,{ok:true}); }
  if(p==='/api/officers-in-charge' && method==='POST'){ if(!requireManager(res,u)) return; const s={id:id('OIC'), name:body.name||'', mobile:body.mobile||'', email:body.email||'', location:body.location||'', createdAt:now()}; if(!s.name) return send(res,400,{error:'Name is required.'}); db.officersInCharge.push(s); if(body.createLogin){ try{ createUser({username:body.username||s.email.split('@')[0]||s.name.toLowerCase().replace(/\s+/g,'.'), name:s.name, role:'Officer in Charge', officerInChargeId:s.id}); }catch(e){ db.officersInCharge.pop(); return send(res,400,{error:e.message}); } } audit(u,'officerInCharge.create',s.name); saveDb(); return send(res,201,s); }
  if(p.startsWith('/api/officers-in-charge/') && method==='DELETE'){ if(!requireManager(res,u)) return; const sid=p.split('/').pop(); db.officersInCharge=db.officersInCharge.filter(x=>x.id!==sid); db.officers.forEach(o=>{ if(o.officerInChargeId===sid) o.officerInChargeId=null; }); db.users.forEach(x=>{ if(x.officerInChargeId===sid) x.active=false; }); audit(u,'officerInCharge.delete',sid); saveDb(); return send(res,200,{ok:true}); }
  if(p==='/api/locations' && method==='POST'){ if(!requireManager(res,u)) return; const name=String(body.name||'').trim(); if(!name) return send(res,400,{error:'Location name is required.'}); if(db.locations.some(l=>l.name.toLowerCase()===name.toLowerCase())) return send(res,409,{error:'Location already exists.'}); try{ const parentId=validateLocationParent(body.parentId); const coords=await locationCoordsFromBody(body); const l={id:id('LOC'), name, address:body.address||'', area:body.area||'', latitude:coords.latitude, longitude:coords.longitude, mapLink:coords.mapLink, parentId, status:body.status||'Active', createdAt:now()}; db.locations.push(l); audit(u,'location.create',name); saveDb(); return send(res,201,l); }catch(e){ return send(res,400,{error:e.message}); } }
  if(p.startsWith('/api/locations/') && method==='PUT'){ if(!requireManager(res,u)) return; const l=db.locations.find(x=>x.id===p.split('/').pop()); if(!l) return send(res,404,{error:'Location not found.'}); try{ const updates=pick(body,['name','address','area','status']); if(updates.name!==undefined){ updates.name=String(updates.name||'').trim(); if(!updates.name) return send(res,400,{error:'Location name is required.'}); if(db.locations.some(x=>x.id!==l.id && x.name.toLowerCase()===updates.name.toLowerCase())) return send(res,409,{error:'Location already exists.'}); } if(body.parentId!==undefined) updates.parentId=validateLocationParent(body.parentId, l.id); const coords=await locationCoordsFromBody(body,l); updates.mapLink=coords.mapLink; updates.latitude=coords.latitude; updates.longitude=coords.longitude; Object.assign(l,updates); audit(u,'location.update',l.name); saveDb(); return send(res,200,l); }catch(e){ return send(res,400,{error:e.message}); } }
  if(p.startsWith('/api/locations/') && method==='DELETE'){ if(!requireManager(res,u)) return; const lid=p.split('/').pop(); const target=locationById(lid); if(!target) return send(res,404,{error:'Location not found.'}); db.locations=db.locations.filter(x=>x.id!==lid); db.locations.forEach(x=>{ if(x.parentId===lid) x.parentId=null; }); db.officers.forEach(o=>{ if(o.locationId===lid) o.locationId=null; }); audit(u,'location.delete',target.name); saveDb(); return send(res,200,{ok:true}); }
  if(p==='/api/patrols' && method==='POST'){ if(!requireSecurityOfficer(res,u)) return; const officerId=u.officerId; if(!officerId) return send(res,400,{error:'Officer is required.'}); if(!db.officers.some(o=>o.id===officerId)) return send(res,400,{error:'Officer not found.'}); const requestedIds=[...(Array.isArray(body.locationIds)?body.locationIds:[]), ...(Array.isArray(body.checkpointLocationIds)?body.checkpointLocationIds:[]), ...(body.locationId?[body.locationId]:[])]; const locationIds=[...new Set(requestedIds.filter(Boolean))]; if(!locationIds.length) return send(res,400,{error:'Select at least one patrol checkpoint location.'}); const checkpointLocations=[]; for(const locationId of locationIds){ const loc=locationById(locationId); if(!loc) return send(res,400,{error:'Checkpoint location not found.'}); if(loc.status && loc.status!=='Active') return send(res,400,{error:`Checkpoint location is not active: ${loc.name}`}); checkpointLocations.push(loc); } const started=new Date(); const patrol={id:id('PAT'), ref:'PAT-'+Math.floor(1000+Math.random()*9000), officerId, locationId:checkpointLocations[0].id, checkpoints:checkpointLocations.map(loc=>({id:id('CHK'), locationId:loc.id, name:loc.name, latitude:numOrNull(loc.latitude), longitude:numOrNull(loc.longitude), status:'Pending', arrivalAt:null, arrivalLatitude:null, arrivalLongitude:null, verified:false, distanceM:null, verificationMethod:null, lastVerifyAt:null, lastDistanceM:null, verifyAttempts:0})), startedAt:started.toISOString(), endedAt:null, date:formatDateLocal(started), startTime:formatTimeLocal(started), endTime:'', completedCheckpoints:0, missedCheckpoints:0, status:'In Progress', remarks:body.remarks||'', createdAt:now()}; db.patrols.unshift(patrol); audit(u,'patrol.start',patrol.ref); saveDb(); return send(res,201,patrol); }
  const checkpointAction=p.match(/^\/api\/patrols\/([^/]+)\/checkpoints\/([^/]+)\/(submit-arrival|verify-location)$/);
  if(checkpointAction && method==='POST'){ if(!requireSecurityOfficer(res,u)) return; const patrol=db.patrols.find(x=>x.id===checkpointAction[1]); if(!patrol) return send(res,404,{error:'Patrol not found.'}); if(patrol.officerId!==u.officerId) return send(res,403,{error:'Only the patrol officer can submit or verify checkpoints.'}); if(patrol.status!=='In Progress') return send(res,409,{error:'This patrol is not in progress.'}); const cp=patrolCheckpoint(patrol, checkpointAction[2]); if(!cp) return send(res,404,{error:'Checkpoint not found.'}); if(cp.status==='Completed') return send(res,409,{error:'Arrival at this location was already submitted.'});
    if(checkpointAction[3]==='submit-arrival'){ const arrived=new Date(); cp.status='Completed'; cp.arrivalAt=arrived.toISOString(); cp.arrivalLatitude=numOrNull(body.latitude ?? body.lat); cp.arrivalLongitude=numOrNull(body.longitude ?? body.lng); cp.verified=false; cp.verificationMethod='manual'; const target=checkpointTargetCoords(cp); cp.distanceM=(target && validCoords(cp.arrivalLatitude,cp.arrivalLongitude)) ? round1(haversineM(cp.arrivalLatitude,cp.arrivalLongitude,target.latitude,target.longitude)) : null; refreshPatrolProgress(patrol); audit(u,'patrol.submitArrival',`${patrol.ref} ${cp.name}`); saveDb(); return send(res,200,{patrol, checkpoint:cp}); }
    const latitude=numOrNull(body.latitude ?? body.lat), longitude=numOrNull(body.longitude ?? body.lng); if(!validCoords(latitude,longitude)) return send(res,400,{error:'GPS location is required to verify this checkpoint.'}); const target=checkpointTargetCoords(cp); if(!target) return send(res,400,{error:'This checkpoint has no saved GPS coordinates.'}); const distance=haversineM(latitude,longitude,target.latitude,target.longitude); const distanceM=round1(distance); cp.lastVerifyAt=now(); cp.lastDistanceM=distanceM; cp.verifyAttempts=Number(cp.verifyAttempts||0)+1;
    if(distance<=VERIFY_RADIUS_M){ const arrived=new Date(); cp.status='Completed'; cp.arrivalAt=arrived.toISOString(); cp.arrivalLatitude=latitude; cp.arrivalLongitude=longitude; cp.verified=true; cp.distanceM=distanceM; cp.verificationMethod='gps'; refreshPatrolProgress(patrol); audit(u,'patrol.verifyLocation',`${patrol.ref} ${cp.name} ${distanceM} m`); saveDb(); return send(res,200,{patrol, checkpoint:cp, distanceM, radiusM:VERIFY_RADIUS_M}); }
    const remainingM=Math.ceil(distance-VERIFY_RADIUS_M); audit(u,'patrol.verifyLocation.failed',`${patrol.ref} ${cp.name} ${distanceM} m`); saveDb(); return send(res,422,{error:`Location not verified. You are ${distanceM} m away; move ${remainingM} m closer (within ${VERIFY_RADIUS_M} m).`, distanceM, remainingM, radiusM:VERIFY_RADIUS_M, checkpoint:cp}); }
  if(p.startsWith('/api/patrols/') && method==='DELETE'){ return send(res,403,{error:'Patrols are watch-only for Officers in Charge and Super Admins.'}); }
  if(p==='/api/incidents' && method==='POST'){ const officerId = normalizeRole(u.role)==='Security Officer' ? u.officerId : (body.officerId || u.officerId || null); if(normalizeRole(u.role)==='Security Officer' && !officerId) return send(res,400,{error:'Officer is required.'}); if(officerId && !db.officers.some(o=>o.id===officerId)) return send(res,400,{error:'Officer not found.'}); let photoDataUrl=''; try{ photoDataUrl=cleanPhoto(body); }catch(e){ return send(res,400,{error:e.message}); } const inc={id:id('INC'), officerId, patrolRef:body.patrolRef||'', title:body.title||'', description:body.description||'', severity:body.severity||'Low', status:body.status||'Open', photoDataUrl, photoName:String(body.photoName||'').slice(0,120), reportedBy:u.username, reporterName:u.name, createdAt:now()}; if(!inc.title) return send(res,400,{error:'Title is required.'}); db.incidents.unshift(inc); audit(u,'incident.create',inc.title); saveDb(); return send(res,201,inc); }
  if(p==='/api/users' && method==='POST'){ if(!requireManager(res,u)) return; const role=normalizeRole(body.role||'Security Officer'); if(role==='Super Admin' && !isSuperAdmin(u)) return send(res,403,{error:'Only a Super Admin can create another Super Admin.'}); try{ const nu=createUser({username:body.username,password:body.password,name:body.name,role,officerId:body.officerId||null,officerInChargeId:body.officerInChargeId||null}); audit(u,'user.create',nu.username); saveDb(); return send(res,201,publicUser(nu)); }catch(e){ return send(res,400,{error:e.message}); } }
  if(p.startsWith('/api/users/') && p.endsWith('/telegram-code') && method==='POST'){ if(!requireManager(res,u)) return; const target=db.users.find(x=>x.id===p.split('/')[3]); if(!target) return send(res,404,{error:'User not found.'}); const code=String(Math.floor(100000+Math.random()*900000)); db.linkCodes=(db.linkCodes||[]).filter(x=>x.userId!==target.id); db.linkCodes.push({code,userId:target.id,expires:Date.now()+10*60*1000}); audit(u,'telegram.code',target.username); saveDb(); return send(res,201,{code, expiresInMinutes:10}); }
  if(p.startsWith('/api/users/') && method==='PUT'){ if(!requireManager(res,u)) return; const target=db.users.find(x=>x.id===p.split('/').pop()); if(!target) return send(res,404,{error:'User not found.'}); if(body.password){ if(!isSuperAdmin(target)) return send(res,400,{error:'Only Super Admin accounts use a password.'}); if(!requireSuperAdmin(res,u)) return; if(String(body.password).length<6) return send(res,400,{error:'Password must be at least 6 characters.'}); target.passwordHash=hashPassword(String(body.password)); target.mustChangePassword=true; } if(body.active!==undefined){ if(target.id===u.id && !body.active) return send(res,400,{error:'You cannot deactivate your own account.'}); if(isSuperAdmin(target) && !isSuperAdmin(u)) return send(res,403,{error:'Only a Super Admin can change a Super Admin account.'}); target.active=!!body.active; } audit(u,'user.update',target.username); saveDb(); return send(res,200,publicUser(target)); }
  if(p.startsWith('/api/users/') && method==='DELETE'){ if(!requireSuperAdmin(res,u)) return; const uid=p.split('/').pop(); if(uid===u.id) return send(res,400,{error:'You cannot delete your own account.'}); db.users=db.users.filter(x=>x.id!==uid); audit(u,'user.delete',uid); saveDb(); return send(res,200,{ok:true}); }
  return send(res,404,{error:'Not found.'});
}

function serveStatic(req,res,url){ let file = url.pathname==='/' ? 'index.html' : url.pathname.slice(1); const full=path.join(PUBLIC_DIR,file); if(!full.startsWith(PUBLIC_DIR) || !fs.existsSync(full) || fs.statSync(full).isDirectory()){ return send(res,404,'Not found','text/plain'); } const ext=path.extname(full); const types={'.html':'text/html','.js':'text/javascript','.css':'text/css'}; send(res,200,fs.readFileSync(full,'utf8'),types[ext]||'text/plain'); }

http.createServer(async (req,res)=>{ const url=new URL(req.url, `http://${req.headers.host}`); try{ if(url.pathname.startsWith('/api/')) await api(req,res,url); else serveStatic(req,res,url); }catch(e){ console.error(e); send(res,500,{error:'Server error.'}); } }).listen(PORT,HOST,()=>{ console.log(`SECURITY PATROL running at http://${HOST}:${PORT}`); });
