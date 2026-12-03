const P = PropertiesService.getScriptProperties();
const SHEETS = {
  Users: ['Username','Name','PasswordHash','Role','Status','CreatedAt','PhotoUrl'],
  Cells: ['Row','Col','Value','UpdatedBy','UpdatedAt'],
  Activity: ['Time','Username','Action','Details'],
  Forms: ['FormId','FormName','FieldsJson','SheetName','CreatedAt','UpdatedAt'],
  Members: ['MemberId','Name','Email','Phone','DueDate','AmountDue','Status','PhotoUrl','CreatedAt','UpdatedAt'],
  ReminderLog: ['SentAt','MemberId','Email','Phase','DueDate','Result']
};

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Public Sheets App')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

// GitHub Actions can securely sync the ImgBB key using repository secrets.
function doPost(e) {
  try {
    const body=JSON.parse((e && e.postData && e.postData.contents)||'{}');
    const expected=P.getProperty('GITHUB_SYNC_SECRET');
    if(!expected || body.syncSecret!==expected) throw new Error('Unauthorized secret sync');
    if(!body.imgbbKey || String(body.imgbbKey).length<10) throw new Error('Invalid ImgBB key');
    P.setProperty('IMGBB_API_KEY',String(body.imgbbKey));
    return ContentService.createTextOutput(JSON.stringify({ok:true}))
      .setMimeType(ContentService.MimeType.JSON);
  } catch(err) {
    return ContentService.createTextOutput(JSON.stringify({ok:false,error:err.message}))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function initializeApp(adminName, adminUser, adminPassword) {
  if (!adminName || !adminUser || !adminPassword || adminPassword.length < 10)
    throw new Error('Admin name, username र कम्तीमा 10 अक्षरको password राख्नुहोस्।');
  let id=P.getProperty('DB_ID');
  const ss=id?SpreadsheetApp.openById(id):SpreadsheetApp.create('Public Sheets App Database');
  if(!id) P.setProperty('DB_ID',ss.getId());
  Object.keys(SHEETS).forEach(n=>ensure_(ss,n,SHEETS[n]));
  ensure_(ss,'Cells',SHEETS.Cells);
  const sh=ss.getSheetByName('Users'), vals=sh.getDataRange().getValues();
  if(vals.length>1) throw new Error('Admin पहिले नै सेटअप भइसकेको छ। Login गर्नुहोस्।');
  sh.appendRow([adminUser,adminName,hash_(adminPassword),'ADMIN','APPROVED',new Date(),'']);
  P.setProperty('DB_URL',ss.getUrl());
  return {ok:true,databaseUrl:ss.getUrl()};
}
function ensure_(ss,n,h){let s=ss.getSheetByName(n);if(!s)s=ss.insertSheet(n);if(!s.getLastRow())s.appendRow(h);}
function hash_(s){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,String(s),Utilities.Charset.UTF_8).map(b=>('0'+((b+256)%256).toString(16)).slice(-2)).join('');}
function setupStatus(){const id=P.getProperty('DB_ID');if(id){const ss=SpreadsheetApp.openById(id);Object.keys(SHEETS).forEach(n=>ensure_(ss,n,SHEETS[n]));}return {ready:!!id,databaseUrl:P.getProperty('DB_URL')||''};}
function db_(){const id=P.getProperty('DB_ID');if(!id)throw new Error('पहिले App Setup गर्नुहोस्।');return SpreadsheetApp.openById(id);}
function session_(t){const s=CacheService.getScriptCache().get('sess_'+t);if(!s)throw new Error('Session expired. फेरि login गर्नुहोस्।');return JSON.parse(s);}
function admin_(t){const u=session_(t);if(u.role!=='ADMIN')throw new Error('यो सुविधा Admin का लागि मात्र हो।');return u;}
function activity_(u,a,d){db_().getSheetByName('Activity').appendRow([new Date(),u,a,d]);}
function registerUser(name,user,pass){if(!name||!user||!pass||pass.length<8)throw new Error('सबै विवरण भर्नुहोस्। Password कम्तीमा 8 अक्षरको हुनुपर्छ।');const s=db_().getSheetByName('Users'),a=s.getDataRange().getValues();if(a.slice(1).some(r=>String(r[0]).toLowerCase()===String(user).toLowerCase()))throw new Error('Username पहिले नै छ।');s.appendRow([user,name,hash_(pass),'USER','PENDING',new Date(),'']);activity_(user,'REGISTER','');return 'Request पठाइयो। Admin approval पर्खनुहोस्।';}
function login(user,pass){const a=db_().getSheetByName('Users').getDataRange().getValues(),r=a.slice(1).find(x=>String(x[0]).toLowerCase()===String(user).toLowerCase());if(!r||r[2]!==hash_(pass))throw new Error('Username वा password गलत छ।');if(r[4]!=='APPROVED')throw new Error(r[4]==='PENDING'?'Admin approval बाँकी छ。':'Account blocked छ।');const token=Utilities.getUuid();CacheService.getScriptCache().put('sess_'+token,JSON.stringify({user:r[0],role:r[3]}),21600);activity_(r[0],'LOGIN','');return {token,user:r[0],role:r[3]};}
function getGrid(t){session_(t);const a=db_().getSheetByName('Cells').getDataRange().getValues().slice(1),g=Array.from({length:50},()=>Array(12).fill(''));a.forEach(r=>{let i=+r[0],j=+r[1];if(i>=0&&i<50&&j>=0&&j<12)g[i][j]=r[2];});return g;}
function saveCell(t,row,col,value){const u=session_(t);row=+row;col=+col;if(row<0||row>=50||col<0||col>=12)throw new Error('Cell सीमा बाहिर छ।');const s=db_().getSheetByName('Cells'),a=s.getDataRange().getValues();let f=false;for(let i=1;i<a.length;i++)if(+a[i][0]===row&&+a[i][1]===col){s.getRange(i+1,3,1,3).setValues([[value,u.user,new Date()]]);f=true;break;}if(!f)s.appendRow([row,col,value,u.user,new Date()]);return true;}
function adminUsers(t){admin_(t);return db_().getSheetByName('Users').getDataRange().getValues();}
function changeStatus(t,user,status){admin_(t);if(!['APPROVED','BLOCKED'].includes(status))throw new Error('Invalid status');const s=db_().getSheetByName('Users'),a=s.getDataRange().getValues();for(let i=1;i<a.length;i++)if(a[i][0]===user)s.getRange(i+1,5).setValue(status);activity_(session_(t).user,'USER_STATUS',user+': '+status);return true;}
function databaseUrl(t){admin_(t);return P.getProperty('DB_URL')||'';}

// Dynamic form builder: each form gets its own automatically-created sheet and header row.
function listForms(t){session_(t);const a=db_().getSheetByName('Forms').getDataRange().getValues();return a.slice(1).map(r=>({id:r[0],name:r[1],fields:JSON.parse(r[2]),sheet:r[3]}));}
function saveForm(t,id,name,fields){const u=admin_(t);if(!name||!Array.isArray(fields)||!fields.length)throw new Error('Form name र कम्तीमा एउटा field राख्नुहोस्।');fields=fields.map((f,i)=>({name:String(f.name||'').trim(),type:f.type||'text',required:!!f.required}));if(fields.some(f=>!f.name))throw new Error('सबै field को नाम राख्नुहोस्।');const s=db_().getSheetByName('Forms'),a=s.getDataRange().getValues();let row=-1;for(let i=1;i<a.length;i++)if(a[i][0]===id)row=i+1;let sheetName;if(row>0){sheetName=a[row-1][3];s.getRange(row,2,1,3).setValues([[name,JSON.stringify(fields),sheetName]]);s.getRange(row,5).setValue(new Date());}else{const formId=Utilities.getUuid();sheetName='F_'+formId.replace(/-/g,'').slice(0,12);const sh=db_().insertSheet(sheetName);sh.appendRow(['RecordId'].concat(fields.map(f=>f.name),['CreatedAt','UpdatedAt']));s.appendRow([formId,name,JSON.stringify(fields),sheetName,new Date(),new Date()]);id=formId;}activity_(u.user,'FORM_SAVE',name);return {id,sheet:sheetName};}
function deleteForm(t,id){const u=admin_(t),s=db_().getSheetByName('Forms'),a=s.getDataRange().getValues();for(let i=1;i<a.length;i++)if(a[i][0]===id){const sh=db_().getSheetByName(a[i][3]);if(sh)db_().deleteSheet(sh);s.deleteRow(i+1);activity_(u.user,'FORM_DELETE',a[i][1]);return true;}throw new Error('Form भेटिएन।');}
function formRecords(t,id){session_(t);const f=findForm_(id),s=db_().getSheetByName(f.sheet),a=s.getDataRange().getValues();return {form:f,records:a.slice(1).map(r=>({id:r[0],values:r.slice(1,1+f.fields.length)}))};}
function saveRecord(t,id,recordId,values){const u=session_(t),f=findForm_(id),s=db_().getSheetByName(f.sheet);if(!Array.isArray(values)||values.length!==f.fields.length)throw new Error('Form data मिलेन।');const a=s.getDataRange().getValues();if(recordId){for(let i=1;i<a.length;i++)if(a[i][0]===recordId){s.getRange(i+1,2,1,values.length+2).setValues([values.concat([a[i][a[i].length-2]||new Date(),new Date()])]);activity_(u.user,'RECORD_UPDATE',f.name);return true;}throw new Error('Record भेटिएन।');}s.appendRow([Utilities.getUuid()].concat(values,[new Date(),new Date()]));activity_(u.user,'RECORD_CREATE',f.name);return true;}
function deleteRecord(t,id,recordId){const u=session_(t),f=findForm_(id),s=db_().getSheetByName(f.sheet),a=s.getDataRange().getValues();for(let i=1;i<a.length;i++)if(a[i][0]===recordId){s.deleteRow(i+1);activity_(u.user,'RECORD_DELETE',f.name);return true;}throw new Error('Record भेटिएन।');}
function findForm_(id){const a=db_().getSheetByName('Forms').getDataRange().getValues();const r=a.slice(1).find(x=>x[0]===id);if(!r)throw new Error('Form भेटिएन।');return {id:r[0],name:r[1],fields:JSON.parse(r[2]),sheet:r[3]};}

// Member records and image upload (ImgBB key is read only from Script Properties on server).
function listMembers(t){session_(t);const a=db_().getSheetByName('Members').getDataRange().getValues();return a.slice(1).map(r=>({id:r[0],name:r[1],email:r[2],phone:r[3],dueDate:r[4],amountDue:r[5],status:r[6],photoUrl:r[7]}));}
function saveMember(t,m){const u=admin_(t);if(!m.name)throw new Error('Member name आवश्यक छ।');const s=db_().getSheetByName('Members'),a=s.getDataRange().getValues();if(m.id){for(let i=1;i<a.length;i++)if(a[i][0]===m.id){s.getRange(i+1,2,1,9).setValues([[m.name,m.email||'',m.phone||'',m.dueDate||'',Number(m.amountDue||0),m.status||'ACTIVE',m.photoUrl||a[i][7],a[i][8]||new Date(),new Date()]]);activity_(u.user,'MEMBER_UPDATE',m.name);return true;}}s.appendRow([Utilities.getUuid(),m.name,m.email||'',m.phone||'',m.dueDate||'',Number(m.amountDue||0),m.status||'ACTIVE',m.photoUrl||'',new Date(),new Date()]);activity_(u.user,'MEMBER_CREATE',m.name);return true;}
function deleteMember(t,id){const u=admin_(t),s=db_().getSheetByName('Members'),a=s.getDataRange().getValues();for(let i=1;i<a.length;i++)if(a[i][0]===id){s.deleteRow(i+1);activity_(u.user,'MEMBER_DELETE',a[i][1]);return true;}return false;}
function uploadImage(t,base64,mime,name){session_(t);const key=P.getProperty('IMGBB_API_KEY');if(!key)throw new Error('ImgBB API Key सेट गरिएको छैन। Admin ले Apps Script Project Settings → Script Properties मा IMGBB_API_KEY राख्नुहोस्।');const blob=Utilities.newBlob(Utilities.base64Decode(base64),mime||'image/jpeg',name||'upload.jpg');const res=UrlFetchApp.fetch('https://api.imgbb.com/1/upload?key='+encodeURIComponent(key),{method:'post',payload:{image:blob},muteHttpExceptions:true});const json=JSON.parse(res.getContentText());if(!json.success)throw new Error('ImgBB Upload असफल: '+res.getContentText());return {url:json.data.url,deleteUrl:json.data.delete_url};}
function setImgBBKey(t,key){admin_(t);if(!key||key.length<10)throw new Error('API Key ठीकसँग राख्नुहोस्।');P.setProperty('IMGBB_API_KEY',key);return true;}

// Daily Gmail reminder trigger: 3 days before, due date, then daily while overdue.
function configureReminders(t,hour,enabled){const u=admin_(t);hour=Math.max(0,Math.min(23,Number(hour)||9));P.setProperty('REMINDERS_ENABLED',enabled?'true':'false');P.setProperty('REMINDER_HOUR',String(hour));ScriptApp.getProjectTriggers().filter(x=>x.getHandlerFunction()==='sendMemberReminders').forEach(x=>ScriptApp.deleteTrigger(x));if(enabled)ScriptApp.newTrigger('sendMemberReminders').timeBased().everyDays(1).atHour(hour).create();activity_(u.user,'REMINDER_CONFIG',enabled?'ON at '+hour:'OFF');return true;}
function sendMemberReminders(){if(P.getProperty('REMINDERS_ENABLED')!=='true')return;const s=db_().getSheetByName('Members'),a=s.getDataRange().getValues(),today=new Date();today.setHours(0,0,0,0);const log=db_().getSheetByName('ReminderLog');for(let i=1;i<a.length;i++){const r=a[i],email=String(r[2]||''),due=r[4];if(!email||!due||r[6]!=='ACTIVE')continue;const d=new Date(due);if(isNaN(d.getTime()))continue;d.setHours(0,0,0,0);const diff=Math.round((d-today)/86400000);let phase=diff===3?'3_DAYS_BEFORE':diff===0?'DUE_TODAY':diff<0?'OVERDUE_DAILY':'';if(!phase)continue;const dateKey=Utilities.formatDate(today,Session.getScriptTimeZone(),'yyyy-MM-dd');const sent=log.getDataRange().getValues().slice(1).some(x=>x[1]===r[0]&&x[3]===phase&&Utilities.formatDate(new Date(x[0]),Session.getScriptTimeZone(),'yyyy-MM-dd')===dateKey);if(sent)continue;let result='SENT';try{GmailApp.sendEmail(email,'Payment reminder - '+r[1],'Hello '+r[1]+',\n\nThis is a reminder regarding your due amount: '+r[5]+'. Due date: '+Utilities.formatDate(d,Session.getScriptTimeZone(),'yyyy-MM-dd')+'.\n\nThank you.');}catch(e){result='FAILED: '+e.message;}log.appendRow([new Date(),r[0],email,phase,d,result]);}}
