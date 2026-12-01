// Cloud is enabled only after the project owner provisions the RLS migration.
let session = null;
const settingsKey = 'qb_cloud_settings';
export function settings() {
  try { return JSON.parse(localStorage.getItem(settingsKey) || 'null'); } catch { return null; }
}
export function configure(url,key) {
  const parsed=new URL(url);
  if(parsed.protocol!=='https:' || !/^[a-z0-9-]+\.supabase\.co$/.test(parsed.hostname)) throw Error('請輸入有效的 Supabase 專案 HTTPS 網址');
  if(!key || (!key.startsWith('sb_publishable_') && key.split('.').length!==3)) throw Error('請使用公開 anon 或 publishable key');
  if(key.split('.').length===3){
    const payload=key.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');
    const role=JSON.parse(atob(payload)).role;
    if(role!=='anon')throw Error('請勿使用服務端密鑰');
  }
  localStorage.setItem(settingsKey,JSON.stringify({url:parsed.origin,key}));
  session=null;
}
async function request(path,{method='GET',body,auth=false,headers={}}={}){
  const config=settings();if(!config)throw Error('請先設定雲端專案');
  if(auth&&!session)throw Error('請先登入');
  const response=await fetch(config.url+path,{method,headers:{apikey:config.key,
    ...(auth?{Authorization:'Bearer '+session.access_token}:{}),'Content-Type':'application/json',...headers},
    body:body===undefined?undefined:JSON.stringify(body)});
  if(!response.ok)throw Error('雲端操作未成功（'+response.status+'）');
  const text=await response.text();return text?JSON.parse(text):null;
}
export async function signIn(email,password){
  session=await request('/auth/v1/token?grant_type=password',{method:'POST',body:{email,password}});
  if(!session?.access_token||!session?.user?.id){session=null;throw Error('登入未完成');}
}
export function signedIn(){return Boolean(session);}
export function signOut(){session=null;}
export async function syncRecord(record){
  if(!session)throw Error('請先登入');
  return request('/rest/v1/qb_private_records?on_conflict=owner_id,record_id',{method:'POST',auth:true,
    headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:{owner_id:session.user.id,record_id:record.id,payload:record}});
}
export async function pullRecords(){
  const rows=await request('/rest/v1/qb_private_records?select=payload',{auth:true});
  return rows.map(row=>row.payload);
}
export async function removeRecord(id){
  if(!session)throw Error('請先登入');
  return request('/rest/v1/qb_private_records?owner_id=eq.'+encodeURIComponent(session.user.id)+'&record_id=eq.'+encodeURIComponent(id),
    {method:'DELETE',auth:true,headers:{Prefer:'return=minimal'}});
}

export async function interpret(scores){
  if(!session)throw Error('須先登入授權的顧問帳號');
  const response=await fetch('/api/interpret',{method:'POST',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify({scores})});
  if(!response.ok)throw Error('AI 服務尚未啟用或無法使用（'+response.status+'）');
  return (await response.json()).text;
}
