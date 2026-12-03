(() => {
 const cfg=window.WORLDSERVA_SUPABASE_CONFIG||{},$=id=>document.getElementById(id);
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const status=(s,error=false)=>{$("status").textContent=s;$("status").classList.toggle("error",error);};
 if(!window.supabase||!cfg.url||!cfg.publishableKey){status("Account service is unavailable.",true);return;}
 const db=window.supabase.createClient(cfg.url,cfg.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
 async function load(){
  const {data,error}=await db.auth.getSession();if(error||!data.session){location.replace("../auth/");return;}
  const {data:queue,error:qerr}=await db.rpc("worldserva_moderation_queue");
  if(qerr){status("Access denied or moderation migration not installed: "+qerr.message,true);$("providers").innerHTML="";$("listings").innerHTML="";return;}
  status("Administrator access verified.");
  render("providers",queue.providerApplications||[],"provider");
  render("listings",queue.serviceSubmissions||[],"listing");
 }
 function render(target,items,type){
  if(!items.length){$(target).innerHTML='<div class="empty">No submissions awaiting review.</div>';return;}
  $(target).innerHTML=items.map(x=>{
   const id=type==="provider"?x.userId:x.id;
   const title=type==="provider"?x.publicName:x.title;
   const details=type==="provider"?
    [x.legalBusinessName,x.city+", "+x.countryCode,x.websiteUrl,x.bio].filter(Boolean).join(" · "):
    [x.providerName,x.category,x.city?x.city+", "+x.countryCode:x.countryCode,x.serviceRegion,x.priceModel==="fixed"||x.priceModel==="hourly"?x.currency+" "+x.priceAmount+" / "+x.priceModel:x.priceModel,x.description].filter(Boolean).join(" · ");
   return '<article class="item"><div><h3>'+esc(title)+'</h3><p>'+esc(details)+'</p><p>Submitted: '+esc(new Date(x.createdAt).toLocaleString())+'</p></div><div class="actions"><button class="btn" data-type="'+type+'" data-id="'+esc(id)+'" data-decision="approve">Approve</button><button class="btn reject" data-type="'+type+'" data-id="'+esc(id)+'" data-decision="reject">Reject</button></div></article>';
  }).join("");
  $(target).querySelectorAll("button").forEach(button=>button.addEventListener("click",()=>review(button)));
 }
 async function review(button){
  const type=button.dataset.type,id=button.dataset.id,decision=button.dataset.decision;
  const buttons=[...button.parentElement.querySelectorAll("button")];buttons.forEach(b=>b.disabled=true);
  status("Saving moderation decision…");
  const fn=type==="provider"?"worldserva_review_provider":"worldserva_review_listing";
  const args=type==="provider"?{p_user_id:id,p_decision:decision}:{p_listing_id:id,p_decision:decision};
  const {error}=await db.rpc(fn,args);
  if(error){status(error.message,true);buttons.forEach(b=>b.disabled=false);return;}
  status("Decision saved.");await load();
 }
 load().catch(e=>status(e.message||"Unable to load moderation queue.",true));
})();