export default function handler(req,res){
  if(req.method!=='GET')return res.status(405).json({error:'Method not allowed'});
  const links={};
  for(const [name,key] of [['個人決策光譜','QB_CHECKOUT_PERSONAL'],['關係與家庭','QB_CHECKOUT_RELATIONSHIP'],['組織與團隊','QB_CHECKOUT_TEAM']]){
    try{const url=new URL(process.env[key]);if(url.protocol==='https:'&&url.hostname==='buy.stripe.com')links[name]=url.href;}catch{}
  }
  res.setHeader('Cache-Control','no-store');
  return res.status(200).json({links});
}
