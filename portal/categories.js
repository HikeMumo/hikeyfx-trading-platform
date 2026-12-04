(() => {
 const cfg=window.WORLDSERVA_SUPABASE_CONFIG||{};
 if(!window.supabase||!cfg.url||!cfg.publishableKey)return;
 const db=window.supabase.createClient(cfg.url,cfg.publishableKey,{auth:{persistSession:true,autoRefreshToken:true}});
 const aliases={"Social & communities":"social-communities","Education & learning":"education-learning","Learning library":"education-learning","Currency converter":"currency-exchange","Currency & exchange":"currency-exchange"};
 const special={"Social & communities":"../community/","Learning library":"../learning/","Education & learning":"../learning/","Currency converter":"../currency/","Currency & exchange":"../currency/","Jobs & careers":"../jobs/","Shopping & marketplaces":"../marketplace/"};
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 (async()=>{
  const {data:cats,error}=await db.from("service_categories").select("id,name,slug").eq("is_active",true);
  if(error)return;
  const {data:listings}=await db.from("service_listings").select("category_id").eq("status","published");
  const count=new Map();(listings||[]).forEach(x=>count.set(x.category_id,(count.get(x.category_id)||0)+1));
  const byName=new Map((cats||[]).map(c=>[c.name.toLowerCase(),c]));
  document.querySelectorAll(".service").forEach(card=>{
   const heading=card.querySelector("h3");if(!heading)return;
   const name=heading.textContent.trim();let category=byName.get(name.toLowerCase());
   const slug=aliases[name];if(!category&&slug)category=(cats||[]).find(c=>c.slug===slug);
   if(!category)return;
   const target=special[name]||("../service-market/?category="+encodeURIComponent(category.slug));
   heading.innerHTML='<a href="'+target+'">'+esc(name)+'</a>';
   const state=card.querySelector(".state");
   if(state){
    const isDedicated=!!special[name];
    state.textContent=isDedicated?"Open service":"Request service";
    state.innerHTML='<a href="'+target+'">'+(isDedicated?"Open service":"Request service")+'</a>';
   }
   card.dataset.search=(card.dataset.search||"")+" "+category.slug+" "+category.name;
  });
 })();
})();