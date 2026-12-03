const P = PropertiesService.getScriptProperties();

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Public Sheets App')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function initializeApp(adminName, adminUser, adminPassword) {
  if (!adminName || !adminUser || !adminPassword || adminPassword.length < 10)
    throw new Error('Admin name, username र कम्तीमा 10 अक्षरको password राख्नुहोस्।');

  let id = P.getProperty('DB_ID');
  let ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.create('Public Sheets App Database');
  if (!id) P.setProperty('DB_ID', ss.getId());

  ensure_(ss, 'Users', ['Username','Name','PasswordHash','Role','Status','CreatedAt']);
  ensure_(ss, 'Cells', ['Row','Col','Value','UpdatedBy','UpdatedAt']);
  ensure_(ss, 'Activity', ['Time','Username','Action','Details']);

  const sh = ss.getSheetByName('Users');
  const vals = sh.getDataRange().getValues();
  if (vals.length > 1) throw new Error('Admin वा User पहिले नै सेटअप भइसकेको छ। Login गर्नुहोस्।');
  sh.appendRow([adminUser, adminName, hash_(adminPassword), 'ADMIN', 'APPROVED', new Date()]);
  P.setProperty('DB_URL', ss.getUrl());
  return {ok:true, databaseUrl:ss.getUrl()};
}

function ensure_(ss, name, headers) {
  let sh=ss.getSheetByName(name);
  if (!sh) sh=ss.insertSheet(name);
  if (sh.getLastRow()===0) sh.appendRow(headers);
}
function hash_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,String(s),Utilities.Charset.UTF_8)
    .map(b=>('0'+((b+256)%256).toString(16)).slice(-2)).join('');
}
function setupStatus() {
  const id=P.getProperty('DB_ID');
  return {ready:!!id, databaseUrl:P.getProperty('DB_URL')||''};
}
function registerUser(name,user,pass) {
  if(!name||!user||!pass||pass.length<8) throw new Error('सबै विवरण भर्नुहोस्। Password कम्तीमा 8 अक्षरको हुनुपर्छ।');
  const sh=db_().getSheetByName('Users'), a=sh.getDataRange().getValues();
  if(a.slice(1).some(r=>String(r[0]).toLowerCase()===String(user).toLowerCase())) throw new Error('Username पहिले नै छ।');
  sh.appendRow([user,name,hash_(pass),'USER','PENDING',new Date()]);
  activity_('', 'REGISTER', user);
  return 'Request पठाइयो। Admin approval पर्खनुहोस्।';
}
function login(user,pass) {
  const rows=db_().getSheetByName('Users').getDataRange().getValues();
  const r=rows.slice(1).find(x=>String(x[0]).toLowerCase()===String(user).toLowerCase());
  if(!r||r[2]!==hash_(pass)) throw new Error('Username वा password गलत छ।');
  if(r[4]!=='APPROVED') throw new Error(r[4]==='PENDING'?'Admin approval बाँकी छ।':'Account blocked छ।');
  const token=Utilities.getUuid();
  CacheService.getScriptCache().put('sess_'+token,JSON.stringify({user:r[0],role:r[3]}),21600);
  activity_(r[0],'LOGIN','');
  return {token, user:r[0], role:r[3]};
}
function session_(t) {
  const s=CacheService.getScriptCache().get('sess_'+t);
  if(!s) throw new Error('Session expired. फेरि login गर्नुहोस्।');
  return JSON.parse(s);
}
function getGrid(t) {
  session_(t);
  const rows=db_().getSheetByName('Cells').getDataRange().getValues().slice(1);
  const g=Array.from({length:50},()=>Array(12).fill(''));
  rows.forEach(r=>{let i=+r[0],j=+r[1];if(i>=0&&i<50&&j>=0&&j<12)g[i][j]=r[2];});
  return g;
}
function saveCell(t,row,col,value) {
  const u=session_(t); row=+row;col=+col;
  if(row<0||row>=50||col<0||col>=12) throw new Error('Cell सीमा बाहिर छ।');
  const sh=db_().getSheetByName('Cells'), a=sh.getDataRange().getValues();
  let found=false;
  for(let i=1;i<a.length;i++) if(+a[i][0]===row&&+a[i][1]===col){
    sh.getRange(i+1,3,1,3).setValues([[value,u.user,new Date()]]);found=true;break;
  }
  if(!found) sh.appendRow([row,col,value,u.user,new Date()]);
  return true;
}
function adminUsers(t) {
  if(session_(t).role!=='ADMIN') throw new Error('Admin only');
  return db_().getSheetByName('Users').getDataRange().getValues();
}
function changeStatus(t,user,status) {
  if(session_(t).role!=='ADMIN') throw new Error('Admin only');
  const sh=db_().getSheetByName('Users'),a=sh.getDataRange().getValues();
  for(let i=1;i<a.length;i++) if(a[i][0]===user) sh.getRange(i+1,5).setValue(status);
  activity_(session_(t).user,'USER_STATUS',user+': '+status);
  return true;
}
function databaseUrl(t) {
  if(session_(t).role!=='ADMIN') throw new Error('Admin only');
  return P.getProperty('DB_URL')||'';
}
function db_() {
  const id=P.getProperty('DB_ID');
  if(!id) throw new Error('पहिले App Setup गर्नुहोस्।');
  return SpreadsheetApp.openById(id);
}
function activity_(u,a,d) {
  db_().getSheetByName('Activity').appendRow([new Date(),u,a,d]);
}
