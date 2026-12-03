(() => {
 const cfg=window.HIKEYFX_SUPABASE_CONFIG||{},$=id=>document.getElementById(id);
 const escape=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 if(!window.supabase||!cfg.url||!cfg.publishableKey){$("results").textContent="Marketplace is temporarily unavailable.";return;}
 const db=window.supabase.createClient(cfg.url,cfg.publishableKey,{auth:{persistSession:true,autoRefreshToken:true}});
 let records=[],group="all";
 function render(){
  const query=$("search").value.trim().toLowerCase();
  const filtered=records.filter(x=>(group==="all"||x.group_key===group)&&(!query||[x.title,x.description,x.provider_profiles?.public_name,x.service_categories?.name,x.city,x.country_code,x.service_region].join(" ").toLowerCase().includes(query)));
  $("results").innerHTML=filtered.map(x=>{
   const category=x.service_categories?.name||"Service";
   const provider=x.provider_profiles?.public_name||"Approved provider";
   const location=[x.city,x.country_code].filter(Boolean).join(", ")||x.service_region;
   const price=["fixed","hourly"].includes(x.price_model)?x.currency+" "+x.price_amount+" · "+x.price_model:x.price_model==="free"?"Free":"Request a quote";
   return '<article class="item"><h2>'+escape(x.title)+'</h2><p>'+escape(x.description)+'</p><p><b>'+escape(provider)+'</b> · '+escape(location)+'</p><div class="meta">'+escape(category)+' · '+escape(price)+'</div></article>';
  }).join("");
  $("empty").hidden=filtered.length>0;
  if(!filtered.length)$("results").innerHTML="";
 }
 async function init(){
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