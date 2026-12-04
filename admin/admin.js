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
  await loadEnquiries();
  await loadJobs();
  await loadProducts();
 }
 async function loadProducts(){
  const {data,error}=await db.rpc("worldserva_admin_product_queue");if(error){$("products").textContent="Could not load product submissions: "+error.message;return;}
  const items=data||[];if(!items.length){$("products").innerHTML='<div class="empty">No products awaiting review.</div>';return;}
  $("products").innerHTML=items.map(x=>'<article class="item"><h3>'+esc(x.title)+'</h3><p>'+esc(x.description)+'</p><p>'+esc(x.product_type)+' · '+esc(x.condition)+' · '+esc(x.currency)+' '+esc(x.price_amount)+' · '+esc(x.location_text)+'</p><div class="actions"><button class="product-review" data-id="'+esc(x.id)+'" data-decision="approve">Approve</button><button class="product-review reject" data-id="'+esc(x.id)+'" data-decision="reject">Reject</button></div></article>').join("");
  $("products").querySelectorAll(".product-review").forEach(b=>b.addEventListener("click",async()=>{b.disabled=true;const {error}=await db.rpc("worldserva_admin_review_product",{p_product_id:b.dataset.id,p_decision:b.dataset.decision});if(error){status(error.message,true);b.disabled=false;return;}status("Product moderation decision saved.");await loadProducts();}));
 }
 async function loadJobs(){
  const {data,error}=await db.rpc("worldserva_admin_job_queue");
  if(error){$("jobs").textContent="Could not load job submissions: "+error.message;return;}
  const items=data||[];if(!items.length){$("jobs").innerHTML='<div class="empty">No job vacancies awaiting review.</div>';return;}
  $("jobs").innerHTML=items.map(x=>'<article class="item"><h3>'+esc(x.title)+' · '+esc(x.company_name)+'</h3><p>'+esc(x.description)+'</p><p>'+esc(x.location_text)+' · '+esc(x.work_mode)+' · '+esc(x.employment_type)+' · '+esc(new Date(x.created_at).toLocaleString())+'</p><div class="actions"><button class="job-review" data-id="'+esc(x.id)+'" data-decision="approve">Approve</button><button class="job-review reject" data-id="'+esc(x.id)+'" data-decision="reject">Reject</button></div></article>').join("");
  $("jobs").querySelectorAll(".job-review").forEach(b=>b.addEventListener("click",async()=>{b.disabled=true;const {error}=await db.rpc("worldserva_admin_review_job",{p_job_id:b.dataset.id,p_decision:b.dataset.decision});if(error){status(error.message,true);b.disabled=false;return;}status("Job moderation decision saved.");await loadJobs();}));
 }
 async function loadEnquiries(){
  const {data,error}=await db.rpc("worldserva_admin_enquiry_queue");
  if(error){$("enquiries").textContent="Could not load customer enquiries: "+error.message;return;}
  const items=data||[];
  if(!items.length){$("enquiries").innerHTML='<div class="empty">No customer enquiries yet.</div>';return;}
  $("enquiries").innerHTML=items.map(x=>'<article class="item"><h3>'+esc(x.category_name)+' · '+esc(x.status)+'</h3><p>'+esc(x.request_message)+'</p><p>Customer: '+esc(x.customer_user_id)+' · Location: '+esc(x.location_text||"Not specified")+' · '+esc(new Date(x.created_at).toLocaleString())+'</p><label>Operations note <input class="ops-note" maxlength="1500" value="'+esc(x.operations_note||"")+'" style="width:100%;padding:8px 0;border:0;border-bottom:1px solid #888"></label><div class="actions"><button class="enquiry-update" data-id="'+esc(x.id)+'" data-status="reviewing">Mark reviewing</button><button class="enquiry-update" data-id="'+esc(x.id)+'" data-status="referred">Mark referred</button><button class="enquiry-update" data-id="'+esc(x.id)+'" data-status="closed">Close</button></div></article>').join("");
  $("enquiries").querySelectorAll(".enquiry-update").forEach(b=>b.addEventListener("click",async()=>{b.disabled=true;const note=b.closest(".item").querySelector(".ops-note").value;const {error}=await db.rpc("worldserva_admin_update_enquiry",{p_enquiry_id:b.dataset.id,p_status:b.dataset.status,p_note:note});if(error){status(error.message,true);b.disabled=false;return;}status("Enquiry updated.");await loadEnquiries();}));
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