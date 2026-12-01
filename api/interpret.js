// Optional server-side AI; only explicitly configured consultant accounts may use it.
const DIMENSIONS=['P','B','R','O','G','Y'];
export default async function handler(req,res){
  if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
  const {SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY,QB_AI_ALLOWED_USERS,OPENAI_API_KEY,OPENAI_MODEL}=process.env;
  if(!SUPABASE_URL||!SUPABASE_PUBLISHABLE_KEY||!QB_AI_ALLOWED_USERS||!OPENAI_API_KEY||!OPENAI_MODEL)
    return res.status(503).json({error:'Not configured'});
  const auth=req.headers.authorization;
  if(!auth?.startsWith('Bearer '))return res.status(401).json({error:'Unauthorized'});
  try{
    const userResponse=await fetch(SUPABASE_URL+'/auth/v1/user',{headers:{apikey:SUPABASE_PUBLISHABLE_KEY,Authorization:auth}});
    if(!userResponse.ok)return res.status(401).json({error:'Unauthorized'});
    const user=await userResponse.json();
    if(!QB_AI_ALLOWED_USERS.split(',').map(s=>s.trim()).includes(user.id))return res.status(403).json({error:'Forbidden'});
    const scores=req.body?.scores;
    if(!Array.isArray(scores)||scores.length!==6||scores.some((s,i)=>s.id!==DIMENSIONS[i]||!Number.isFinite(s.value)||s.value<1||s.value>6))
      return res.status(400).json({error:'Invalid scores'});
    const response=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+OPENAI_API_KEY,'Content-Type':'application/json'},
      body:JSON.stringify({model:OPENAI_MODEL,store:false,max_output_tokens:900,
        instructions:'以繁體中文，依紫藍紅橘綠黃六個研究版題目同意程度平均分數，生成反思問題與具體可觀察的行動建議。標示研究版，供顧問審閱；不可做心理診斷、預測或自動判定高影響決策。只使用提供的數值。',
        input:JSON.stringify(scores.map(({id,value})=>({id,value})))})});
    if(!response.ok)return res.status(502).json({error:'AI unavailable'});
    const data=await response.json();
    const text=data.output?.flatMap(x=>x.content||[]).filter(x=>x.type==='output_text').map(x=>x.text).join('\n');
    return text?res.status(200).json({text}):res.status(502).json({error:'No response'});
  }catch{return res.status(502).json({error:'Service unavailable'});}
}
