(() => {
 const cfg=window.WORLDSERVA_SUPABASE_CONFIG||{},$=id=>document.getElementById(id);
 const escape=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 if(!window.supabase||!cfg.url||!cfg.publishableKey){$("results").textContent="Marketplace is temporarily unavailable.";return;}
 const db=window.supabase.createClient(cfg.url,cfg.publishableKey,{auth:{persistSession:true,autoRefreshToken:true}});
 let records=[],group="all",signedIn=false;\n const initialQuery=new URLSearchParams(window.location.search).get("q")||"";\n $("search").value=initialQuery;
 function render(){
  const query=$("search").value.trim().toLowerCase();
  const filtered=records.filter(x=>(group==="all"||x.group_key===group)&&(!query||[x.title,x.description,x.provider_profiles?.public_name,x.service_categories?.name,x.city,x.country_code,x.service_region].join(" ").toLowerCase().includes(query)));
  $("results").innerHTML=filtered.map(x=>{
   const category=x.service_categories?.name||"Service";
   const provider=x.provider_profiles?.public_name||"Approved provider";
   const location=[x.city,x.country_code].filter(Boolean).join(", ")||x.service_region;
   const price=["fixed","hourly"].includes(x.price_model)?x.currency+" "+x.price_amount+" · "+x.price_model:x.price_model==="free"?"Free":"Request a quote";
   const action=signedIn?'<details><summary style="cursor:pointer;font-size:11px;font-weight:750;margin-top:14px">Request this service</summary><form class="request-form" data-id="'+escape(x.id)+'"><textarea name="message" minlength="10" maxlength="3000" required placeholder="Describe what you need (at least 10 characters)" style="width:100%;min-height:75px;margin-top:10px;padding:8px;border:1px solid #ddd;font:inherit;font-size:11px"></textarea><button type="submit" style="margin-top:8px;background:#111;color:#fff;border:1px solid #111;padding:8px 12px;font-size:10px">Send request</button><span class="request-status" style="display:block;font-size:10px;margin-top:5px"></span></form></details>':'<p style="margin-top:12px"><a href="../auth/" style="font-size:11px;font-weight:750;text-decoration:underline">Sign in to request this service</a></p>';
   return '<article class="item"><h2>'+escape(x.title)+'</h2><p>'+escape(x.description)+'</p><p><b>'+escape(provider)+'</b> · '+escape(location)+'</p><div class="meta">'+escape(category)+' · '+escape(price)+'</div>'+action+'</article>';
  }).join("");
  $("empty").hidden=filtered.length>0;
  if(!filtered.length)$("results").innerHTML="";
  $("results").querySelectorAll(".request-form").forEach(form=>form.addEventListener("submit",async event=>{
    event.preventDefault();
    const button=form.querySelector("button"),message=form.querySelector("textarea").value.trim(),status=form.querySelector(".request-status");
    button.disabled=true;status.textContent="Sending request…";
    const {error}=await db.rpc("worldserva_create_service_request",{p_listing_id:form.dataset.id,p_message:message});
    if(error){status.textContent=error.message;button.disabled=false;return;}
    status.textContent="Request sent to the provider. Sign in to your workspace to follow up.";
    form.reset();
  }));
 }
 async function init(){
  const session=await db.auth.getSession();
  signedIn=!!session.data?.session;
  const {data,error}=await db.from("service_listings")
   .select("id,title,description,service_region,country_code,city,price_model,price_amount,currency,created_at,provider_profiles(public_name),service_categories(name,group_key)")
   .eq("status","published").order("created_at",{ascending:false}).limit(100);
  if(error){$("results").textContent="Published listings are not available yet. The marketplace database must be enabled first.";return;}
  records=(data||[]).map(x=>({...x,group_key:x.service_categories?.group_key||"all"}));
  if(!records.length)$("results").innerHTML='<p class="empty">No services have been published yet. Approved providers will appear here as listings go live.</p>';
  else render();
 }
 $("search").addEventListener("input",render);
 document.querySelectorAll(".filter").forEach(b=>b.addEventListener("click",()=>{group=b.dataset.group;document.querySelectorAll(".filter").forEach(x=>x.classList.toggle("active",x===b));render();}));
 init();
})();