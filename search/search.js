(() => {
 const $=id=>document.getElementById(id),cfg=window.WORLDSERVA_SUPABASE_CONFIG||{};
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 if(!window.supabase||!cfg.url||!cfg.publishableKey){$("status").textContent="Search is unavailable because the database connection is not configured.";return;}
 const db=window.supabase.createClient(cfg.url,cfg.publishableKey,{auth:{persistSession:true,autoRefreshToken:true}});
 let categories=[],listings=[],kind="all";
 const terms=s=>String(s||"").toLocaleLowerCase().normalize("NFKD");
 function render(){
  const q=terms($("query").value.trim()),out=[];
  if(kind!=="service") for(const c of categories) if(!q||terms([c.name,c.description,c.slug,c.group_key].join(" ")).includes(q)) out.push({kind:"category",title:c.name,description:c.description,meta:c.group_key,url:"../services/?q="+encodeURIComponent($("query").value.trim())});
  if(kind!=="category") for(const s of listings) if(!q||terms([s.title,s.description,s.city,s.country_code,s.service_region,s.service_categories?.name,s.provider_profiles?.public_name].join(" ")).includes(q)){
   const loc=[s.city,s.country_code].filter(Boolean).join(", ")||s.service_region||"Online";
   out.push({kind:"service",title:s.title,description:s.description,meta:[s.service_categories?.name,s.provider_profiles?.public_name,loc].filter(Boolean).join(" · "),url:"../services/?q="+encodeURIComponent($("query").value.trim())});
  }
  $("results").innerHTML=out.slice(0,100).map(x=>'<article class="result"><div class="kind">'+(x.kind==="category"?"Category":"Published service")+'</div><h3><a href="'+x.url+'">'+esc(x.title)+'</a></h3><p>'+esc(x.description)+'</p><p>'+esc(x.meta)+'</p></article>').join("");
  $("status").textContent=out.length?out.length+" matching catalogue result"+(out.length===1?"":"s")+(out.length>100?" (showing first 100)":"")+".":q?"No catalogue results match that search. Try a broader term.":"No catalogue entries are available yet.";
 }
 async function init(){
  const [c,s]=await Promise.all([
   db.from("service_categories").select("name,description,slug,group_key").eq("is_active",true).order("sort_order").limit(100),
   db.from("service_listings").select("id,title,description,service_region,country_code,city,provider_profiles(public_name),service_categories(name)").eq("status","published").order("created_at",{ascending:false}).limit(500)
  ]);
  if(c.error||s.error){$("status").textContent="Could not load catalogue data. "+(c.error?.message||s.error?.message||"Please try again.");return;}
  categories=c.data||[];listings=s.data||[];render();
 }
 $("searchForm").addEventListener("submit",e=>{e.preventDefault();render()});
 $("query").addEventListener("input",render);
 $("filters").querySelectorAll("button").forEach(b=>b.addEventListener("click",()=>{kind=b.dataset.kind;$("filters").querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));render()}));
 const webSearch=$("webSearch");const updateWebSearch=()=>{webSearch.href="https://duckduckgo.com/?q="+encodeURIComponent($("query").value.trim());};$("query").addEventListener("input",updateWebSearch);const initial=new URLSearchParams(location.search).get("q")||"";$("query").value=initial;updateWebSearch();init();
})();