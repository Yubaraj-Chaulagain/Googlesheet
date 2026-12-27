
const P = PropertiesService.getScriptProperties();
const APP = { DB:'DB_ID', URL:'DB_URL' };

function doGet(){ return HtmlService.createHtmlOutputFromFile('Index').setTitle('Public Sheets App').setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL); }
function doPost(e){
  try {
    const d=JSON.parse(e && e.postData && e.postData.contents || '{}');
    const secret=P.getProperty('GITHUB_SYNC_SECRET');
    if(!secret || !d.syncSecret || !constantTimeEqual_(String(d.syncSecret),String(secret))) throw new Error('Unauthorized');
    if(!d.imgbbKey) throw new Error('ImgBB API Key missing');
    P.setProperty('IMGBB_API_KEY',String(d.imgbbKey));
    return json_({success:true,message:'ImgBB key saved'});
  } catch(err){ return json_({success:false,message:err.message}); }
}
function json_(o){return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);}
function constantTimeEqual_(a,b){if(a.length!==b.length)return false;let n=0;for(let i=0;i<a.length;i++)n|=a.charCodeAt(i)^b.charCodeAt(i);return n===0;}

function initializeApp(name,user,pass){
  name=String(name||'').trim();user=String(user||'').trim();pass=String(pass||'');
  if(!name||!user||pass.length<10)throw new Error('Admin name/username र कम्तीमा 10 अक्षरको password राख्नुहोस्।');
  const lock=LockService.getScriptLock();lock.waitLock(30000);
  try{
    let id=P.getProperty(APP.DB);let ss=id?SpreadsheetApp.openById(id):SpreadsheetApp.create('Public Sheets App Database');
    if(!id)P.setProperty(APP.DB,ss.getId());
    ensure_(ss,'Users',['Username','Name','PasswordHash','Role','Status','CreatedAt','PhotoURL','PhotoDeleteURL','Email']);
    ensure_(ss,'Cells',['Row','Col','Value','UpdatedBy','UpdatedAt']);
    ensure_(ss,'Activity',['Time','Username','Action','Details']);
    ensure_(ss,'Forms',['FormId','FormName','FieldsJSON','SheetName','CreatedAt','UpdatedAt']);
    ensure_(ss,'Members',['MemberId','Name','Email','Phone','DueDate','Amount','Status','PhotoURL','PhotoDeleteURL','LastReminderKey','CreatedAt','UpdatedAt']);
    ensure_(ss,'ReminderLog',['Time','MemberId','Email','Type','Status','Details']);
    const sh=ss.getSheetByName('Users');if(sh.getLastRow()>1)throw new Error('पहिले नै setup भएको छ। Login गर्नुहोस्।');
    sh.appendRow([user,name,hash_(pass),'ADMIN','APPROVED',new Date(),'','','']);
    P.setProperty(APP.URL,ss.getUrl());return {ok:true,databaseUrl:ss.getUrl()};
  } finally{lock.releaseLock();}
}
function ensure_(ss,n,h){let s=ss.getSheetByName(n);if(!s)s=ss.insertSheet(n);if(s.getLastRow()===0)s.appendRow(h);else{const old=s.getRange(1,1,1,s.getLastColumn()).getValues()[0];h.forEach(x=>{if(old.indexOf(x)<0){s.getRange(1,s.getLastColumn()+1).setValue(x);old.push(x);}});}}
function hash_(s){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,String(s),Utilities.Charset.UTF_8).map(b=>('0'+((b+256)%256).toString(16)).slice(-2)).join('');}
function setupStatus(){const id=P.getProperty(APP.DB);return {ready:!!id,databaseUrl:P.getProperty(APP.URL)||''};}
function db_(){const id=P.getProperty(APP.DB);if(!id)throw new Error('पहिले App Setup गर्नुहोस्।');return SpreadsheetApp.openById(id);}

// Login sessions survive app/WebView restarts. Tokens expire after 30 days or on logout.
function session_(t){
  t=String(t||'');
  if(!t)throw new Error('Login आवश्यक छ। फेरि login गर्नुहोस्।');
  const key='AUTH_SESSION_'+t, props=PropertiesService.getScriptProperties();
  let raw=props.getProperty(key);
  if(!raw) raw=CacheService.getScriptCache().get('sess_'+t);
  if(!raw)throw new Error('Session expired. फेरि login गर्नुहोस्।');
  const u=JSON.parse(raw);
  if(u.expiresAt && Date.now()>Number(u.expiresAt)){
    props.deleteProperty(key);CacheService.getScriptCache().remove('sess_'+t);
    throw new Error('Session expired. फेरि login गर्नुहोस्।');
  }
  return u;
}
function validateSession(t){const u=session_(t);return {valid:true,user:u.user,role:u.role};}
function logoutSession(t){t=String(t||'');if(t){PropertiesService.getScriptProperties().deleteProperty('AUTH_SESSION_'+t);CacheService.getScriptCache().remove('sess_'+t);}return true;}
function admin_(t){const u=session_(t);if(u.role!=='ADMIN')throw new Error('Admin permission आवश्यक छ।');return u;}
function activity_(u,a,d){db_().getSheetByName('Activity').appendRow([new Date(),u,a,d]);}

function registerUser(name,user,pass,email){
  name=String(name||'').trim();user=String(user||'').trim();
  if(!name||!user||String(pass||'').length<8)throw new Error('नाम, username र कम्तीमा 8 अक्षरको password राख्नुहोस्।');
  const s=db_().getSheetByName('Users'),v=s.getDataRange().getValues();
  if(v.slice(1).some(r=>String(r[0]).toLowerCase()===user.toLowerCase()))throw new Error('Username पहिले नै छ।');
  s.appendRow([user,name,hash_(pass),'USER','PENDING',new Date(),'','',String(email||'')]);
  activity_(user,'REGISTER','');
  return 'Request पठाइयो। Admin approval पर्खनुहोस्।';
}
function login(user,pass){
  const a=db_().getSheetByName('Users').getDataRange().getValues();
  const r=a.slice(1).find(x=>String(x[0]).toLowerCase()===String(user||'').trim().toLowerCase());
  if(!r||r[2]!==hash_(pass))throw new Error('Username वा password गलत छ।');
  if(r[4]!=='APPROVED')throw new Error(r[4]==='PENDING'?'Admin approval बाँकी छ।':'Account blocked छ।');
  const token=Utilities.getUuid(), expiresAt=Date.now()+30*24*60*60*1000;
  const session={user:r[0],role:r[3],expiresAt};
  PropertiesService.getScriptProperties().setProperty('AUTH_SESSION_'+token,JSON.stringify(session));
  CacheService.getScriptCache().put('sess_'+token,JSON.stringify(session),21600);
  activity_(r[0],'LOGIN','');
  return {token,user:r[0],role:r[3],expiresAt};
}

function getGrid(t){
  session_(t);
  const rows=db_().getSheetByName('Cells').getDataRange().getValues().slice(1);
  const g=Array.from({length:50},()=>Array(12).fill(''));
  rows.forEach(r=>{let i=+r[0],j=+r[1];if(i>=0&&i<50&&j>=0&&j<12)g[i][j]=r[2];});
  return g;
}
function saveCell(t,row,col,value){
  const u=session_(t);row=+row;col=+col;
  if(row<0||row>=50||col<0||col>=12)throw new Error('Cell सीमा बाहिर छ।');
  const s=db_().getSheetByName('Cells'),a=s.getDataRange().getValues();
  let found=false;
  for(let i=1;i<a.length;i++)if(+a[i][0]===row&&+a[i][1]===col){
    s.getRange(i+1,3,1,3).setValues([[value,u.user,new Date()]]);
    found=true;break;
  }
  if(!found)s.appendRow([row,col,value,u.user,new Date()]);
  return true;
}

// Return only safe user fields; never send PasswordHash to the browser.
function adminUsers(t){
  admin_(t);
  const a=db_().getSheetByName('Users').getDataRange().getValues();
  if(!a.length)return [];
  const headers=a[0].map(x=>String(x));
  const safeHeaders=headers.map(x=>x==='PasswordHash'?'PasswordStatus':x);
  const hashIndex=headers.indexOf('PasswordHash');
  const rows=a.slice(1).map(r=>r.map((v,i)=>i===hashIndex?'SET':v));
  return [safeHeaders].concat(rows);
}

// A logged-in user can change their own password after verifying the current one.
function changeMyPassword(t,currentPass,newPass){
  const u=session_(t);
  currentPass=String(currentPass||'');newPass=String(newPass||'');
  if(newPass.length<8)throw new Error('नयाँ Password कम्तीमा 8 अक्षरको हुनुपर्छ।');
  const s=db_().getSheetByName('Users'),a=s.getDataRange().getValues(),idx=a[0].indexOf('PasswordHash');
  if(idx<0)throw new Error('PasswordHash column भेटिएन।');
  for(let i=1;i<a.length;i++)if(String(a[i][0])===String(u.user)){
    if(String(a[i][idx])!==hash_(currentPass))throw new Error('हालको Password गलत छ।');
    s.getRange(i+1,idx+1).setValue(hash_(newPass));
    activity_(u.user,'PASSWORD_CHANGE','Self password changed');
    return 'Password सफलतापूर्वक परिवर्तन भयो।';
  }
  throw new Error('User भेटिएन।');
}

// Admin can reset another account's password; plaintext is never stored or returned.
function adminResetPassword(t,user,newPass){
  const admin=admin_(t);user=String(user||'').trim();newPass=String(newPass||'');
  if(!user)throw new Error('Username आवश्यक छ।');
  if(newPass.length<8)throw new Error('नयाँ Password कम्तीमा 8 अक्षरको हुनुपर्छ।');
  const s=db_().getSheetByName('Users'),a=s.getDataRange().getValues(),idx=a[0].indexOf('PasswordHash');
  if(idx<0)throw new Error('PasswordHash column भेटिएन।');
  for(let i=1;i<a.length;i++)if(String(a[i][0])===user){
    s.getRange(i+1,idx+1).setValue(hash_(newPass));
    activity_(admin.user,'PASSWORD_RESET',user);
    return 'Password Reset सफल भयो। नयाँ Password सम्बन्धित सदस्यलाई सुरक्षित रूपमा दिनुहोस्।';
  }
  throw new Error('Username भेटिएन।');
}

function changeStatus(t,user,status){
  admin_(t);
  if(!['APPROVED','BLOCKED'].includes(status))throw new Error('Invalid status');
  const s=db_().getSheetByName('Users'),a=s.getDataRange().getValues();
  for(let i=1;i<a.length;i++)if(a[i][0]===user)s.getRange(i+1,5).setValue(status);
  activity_(session_(t).user,'USER_STATUS',user+':'+status);
  return true;
}
function databaseUrl(t){admin_(t);return P.getProperty(APP.URL)||'';}

// Dynamic forms: each form owns a Google Sheets tab; records support create/read/update/delete.
function listForms(t){
  session_(t);
  const a=db_().getSheetByName('Forms').getDataRange().getValues();
  return a.slice(1).filter(r=>r[0]).map(r=>({id:r[0],name:r[1],fields:JSON.parse(r[2]),sheet:r[3]}));
}
function createForm(t,name,fields){
  const u=admin_(t);name=String(name||'').trim();
  if(!name||!Array.isArray(fields)||!fields.length)throw new Error('Form name र कम्तीमा एउटा field चाहिन्छ।');
  fields=fields.map((f,i)=>({name:String(f.name||'').trim(),type:String(f.type||'text'),required:!!f.required}));
  if(fields.some(f=>!f.name))throw new Error('सबै field को नाम राख्नुहोस्।');
  const ss=db_(),id=Utilities.getUuid(),sheet='F_'+id.replace(/-/g,'').slice(0,12);
  const sh=ss.insertSheet(sheet);
  sh.appendRow(['RecordId','CreatedAt','UpdatedAt','CreatedBy'].concat(fields.map(f=>f.name)));
  ss.getSheetByName('Forms').appendRow([id,name,JSON.stringify(fields),sheet,new Date(),new Date()]);
  activity_(u.user,'FORM_CREATE',name);
  return {id,name,fields,sheet};
}
function deleteForm(t,id){
  const u=admin_(t),ss=db_(),s=ss.getSheetByName('Forms'),a=s.getDataRange().getValues();
  for(let i=1;i<a.length;i++)if(a[i][0]===id){
    const tab=ss.getSheetByName(a[i][3]);if(tab)ss.deleteSheet(tab);
    s.deleteRow(i+1);activity_(u.user,'FORM_DELETE',a[i][1]);return true;
  }
  throw new Error('Form भेटिएन।');
}
function formRecords(t,id){
  session_(t);const f=getForm_(id),s=db_().getSheetByName(f.sheet),a=s.getDataRange().getValues();
  return {form:f,records:a.slice(1).filter(r=>r[0]).map(r=>({id:r[0],values:r.slice(4)}))};
}
function saveFormRecord(t,id,recordId,values){
  const u=session_(t),f=getForm_(id),s=db_().getSheetByName(f.sheet);
  if(!Array.isArray(values)||values.length!==f.fields.length)throw new Error('Form data मिलेन।');
  const a=s.getDataRange().getValues();
  if(recordId){
    for(let i=1;i<a.length;i++)if(a[i][0]===recordId){
      f.fields.forEach((field,j)=>{
        if(field.type==='photo' && values[j]){
          const old=String(a[i][j+4]||'');
          try{const o=JSON.parse(old),n=JSON.parse(values[j]);if(o.deleteUrl && o.deleteUrl!==n.deleteUrl)deleteImgBB_(o.deleteUrl);}catch(e){}
        }
      });
      s.getRange(i+1,3).setValue(new Date());
      s.getRange(i+1,5,1,values.length).setValues([values]);
      activity_(u.user,'RECORD_UPDATE',f.name);return recordId;
    }
    throw new Error('Record भेटिएन।');
  }
  recordId=Utilities.getUuid();
  s.appendRow([recordId,new Date(),new Date(),u.user].concat(values));
  activity_(u.user,'RECORD_CREATE',f.name);
  return recordId;
}
function deleteFormRecord(t,id,recordId){
  const u=session_(t),f=getForm_(id),s=db_().getSheetByName(f.sheet),a=s.getDataRange().getValues();
  for(let i=1;i<a.length;i++)if(a[i][0]===recordId){
    f.fields.forEach((field,j)=>{
      if(field.type==='photo'){
        try{const o=JSON.parse(String(a[i][j+4]||''));if(o.deleteUrl)deleteImgBB_(o.deleteUrl);}catch(e){}
      }
    });
    s.deleteRow(i+1);activity_(u.user,'RECORD_DELETE',f.name);return true;
  }
  throw new Error('Record भेटिएन।');
}
function getForm_(id){
  const a=db_().getSheetByName('Forms').getDataRange().getValues();
  const r=a.slice(1).find(x=>x[0]===id);
  if(!r)throw new Error('Form भेटिएन।');
  return {id:r[0],name:r[1],fields:JSON.parse(r[2]),sheet:r[3]};
}

// Member directory and scheduled email reminders.
function listMembers(t){
  session_(t);
  const a=db_().getSheetByName('Members').getDataRange().getValues();
  return a.slice(1).filter(r=>r[0]).map(r=>({id:r[0],name:r[1],email:r[2],phone:r[3],dueDate:r[4]?new Date(r[4]).toISOString().slice(0,10):'',amount:r[5],status:r[6],photo:r[7],deleteUrl:r[8]}));
}
function saveMember(t,m){
  const u=session_(t);m=m||{};
  if(!m.name||!m.email||!/^\S+@\S+\.\S+$/.test(m.email))throw new Error('Member नाम र सही Email चाहिन्छ।');
  const s=db_().getSheetByName('Members'),a=s.getDataRange().getValues();
  let id=m.id||Utilities.getUuid(),row=-1;
  for(let i=1;i<a.length;i++)if(a[i][0]===id){row=i+1;break;}
  const vals=[id,m.name,m.email,m.phone||'',m.dueDate?new Date(m.dueDate+'T12:00:00'):'',Number(m.amount||0),m.status||'ACTIVE',m.photo||'',m.deleteUrl||'',row>0?(a[row-1][9]||''):'',row>0?a[row-1][10]:new Date(),new Date()];
  if(row>0){
    if(m.photo && m.photo!==a[row-1][7] && a[row-1][8])deleteImgBB_(a[row-1][8]);
    s.getRange(row,1,1,vals.length).setValues([vals]);
  }else s.appendRow(vals);
  activity_(u.user,row>0?'MEMBER_UPDATE':'MEMBER_CREATE',m.name);
  return id;
}
function deleteMember(t,id){
  const u=session_(t),s=db_().getSheetByName('Members'),a=s.getDataRange().getValues();
  for(let i=1;i<a.length;i++)if(a[i][0]===id){
    const del=a[i][8];if(del)deleteImgBB_(del);
    s.deleteRow(i+1);activity_(u.user,'MEMBER_DELETE',a[i][1]);return true;
  }
  throw new Error('Member भेटिएन।');
}
function sendMemberReminders(){
  const ss=db_();const s=ss.getSheetByName('Members'),a=s.getDataRange().getValues(),today=new Date();
  today.setHours(0,0,0,0);
  a.slice(1).forEach((r,i)=>{
    if(!r[0]||!r[2]||String(r[6]||'ACTIVE')!=='ACTIVE'||!r[4])return;
    const due=new Date(r[4]);due.setHours(0,0,0,0);
    const diff=Math.round((due-today)/86400000);let type='';
    if(diff===3)type='BEFORE_3_DAYS';else if(diff===0)type='DUE_TODAY';else if(diff<0)type='OVERDUE_DAILY';
    if(!type)return;
    const key=Utilities.formatDate(today,Session.getScriptTimeZone(),'yyyy-MM-dd')+'_'+type;
    if(r[9]===key)return;
    try{
      const subject=type==='BEFORE_3_DAYS'?'Payment reminder: due in 3 days':type==='DUE_TODAY'?'Payment due today':'Overdue payment reminder';
      const body='Dear '+r[1]+',\n\nThis is a reminder regarding your payment.\nDue date: '+Utilities.formatDate(due,Session.getScriptTimeZone(),'dd MMM yyyy')+'\nAmount: '+r[5]+'\n\nPlease contact the administrator if already paid.\n\nPublic Sheets App';
      MailApp.sendEmail(String(r[2]),subject,body);
      s.getRange(i+2,10).setValue(key);
      ss.getSheetByName('ReminderLog').appendRow([new Date(),r[0],r[2],type,'SENT','']);
    }catch(err){
      ss.getSheetByName('ReminderLog').appendRow([new Date(),r[0],r[2],type,'FAILED',err.message]);
    }
  });
}
function configureReminders(t,hour){
  admin_(t);hour=Math.max(0,Math.min(23,Number(hour)));
  P.setProperty('REMINDER_HOUR',String(hour));
  ScriptApp.getProjectTriggers().filter(x=>x.getHandlerFunction()==='sendMemberReminders').forEach(x=>ScriptApp.deleteTrigger(x));
  ScriptApp.newTrigger('sendMemberReminders').timeBased().everyDays(1).atHour(hour).create();
  return 'Daily reminder trigger सेट भयो। Script timezone जाँच्नुहोस्।';
}
function reminderLog(t){admin_(t);return db_().getSheetByName('ReminderLog').getDataRange().getDisplayValues();}

// ImgBB upload. Keep the returned delete URL privately in the sheet; never expose API key to browser.
function uploadImage(t,base64,filename){
  const u=session_(t),key=P.getProperty('IMGBB_API_KEY');
  if(!key)throw new Error('GitHub Actions बाट IMGBB_API_KEY sync गर्नुहोस्।');
  const b=String(base64||'').replace(/^data:image\/[\w.+-]+;base64,/,'');
  if(!b)throw new Error('Image data खाली छ।');
  const res=UrlFetchApp.fetch('https://api.imgbb.com/1/upload?key='+encodeURIComponent(key),{method:'post',payload:{image:b,name:filename||'public-sheets-image'},muteHttpExceptions:true});
  const out=JSON.parse(res.getContentText());
  if(!out.success)throw new Error('ImgBB upload failed: '+(out.error&&out.error.message||res.getResponseCode()));
  activity_(u.user,'IMAGE_UPLOAD',filename||'');
  return {url:out.data.url,deleteUrl:out.data.delete_url||''};
}
function deleteImgBB_(deleteUrl){try{if(deleteUrl)UrlFetchApp.fetch(deleteUrl,{muteHttpExceptions:true});}catch(e){console.warn('ImgBB delete failed: '+e.message);}}
function replaceImage(t,oldDeleteUrl,base64,filename){const fresh=uploadImage(t,base64,filename);if(oldDeleteUrl)deleteImgBB_(oldDeleteUrl);return fresh;}
function saveUserPhoto(t,base64,filename){
  const u=session_(t),fresh=uploadImage(t,base64,filename),s=db_().getSheetByName('Users'),a=s.getDataRange().getValues();
  for(let i=1;i<a.length;i++)if(a[i][0]===u.user){
    deleteImgBB_(a[i][7]);s.getRange(i+1,7,1,2).setValues([[fresh.url,fresh.deleteUrl]]);
    return fresh.url;
  }
  throw new Error('User भेटिएन।');
}
function getProfile(t){
  const u=session_(t),a=db_().getSheetByName('Users').getDataRange().getValues(),r=a.slice(1).find(x=>x[0]===u.user);
  return {user:u.user,role:u.role,photo:r?r[6]||'':''};
}
