(() => {
 const cfg=window.WORLDSERVA_SUPABASE_CONFIG||{},$=id=>document.getElementById(id);
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const say=(m,error=false)=>{const n=$("categoryRequestStatus");if(n){n.textContent=m;n.style.color=error?"#b42323":"#16834a";}};
 if(!window.supabase||!cfg.url||!cfg.publishableKey){$("results").textContent="WORLDSERVA services are temporarily unavailable.";return;}
 const db=window.supabase.createClient(cfg.url,cfg.publishableKey,{auth:{persistSession:true,autoRefreshToken:true}});
 let categories=[],records=[],user=null,group="all";
 const requestedSlug=new URLSearchParams(location.search).get("category")||"";
 const initialQuery=new URLSearchParams(location.search).get("q")||"";
 $("search").value=initialQuery;
 function renderCategories(){
  const q=$("search").value.trim().toLowerCase();
  const rows=categories.filter(c=>!q||[c.name,c.description,c.slug].join(" ").toLowerCase().includes(q));
  $("categoryDirectory").innerHTML=rows.map(c=>'<article style="padding:12px 10px 12px 0;border-bottom:1px solid #ddd"><h3 style="font-size:14px;margin:0 0 4px"><a href="#categoryRequest" class="choose-category" data-slug="'+esc(c.slug)+'">'+esc(c.name)+'</a></h3><p style="font-size:11px;margin:0 0 6px">'+esc(c.description)+'</p><a href="#categoryRequest" class="choose-category" data-slug="'+esc(c.slug)+'" style="font-size:11px;font-weight:bold">Request this service</a></article>').join("")||'<p class="empty">No categories match your search.</p>';
  $("requestCategory").innerHTML='<option value="">Choose a service category</option>'+categories.map(c=>'<option value="'+esc(c.slug)+'">'+esc(c.name)+'</option>').join("");
  if(requestedSlug&&categories.some(c=>c.slug===requestedSlug)){$("requestCategory").value=requestedSlug;const c=categories.find(x=>x.slug===requestedSlug);$("requestIntro").textContent="Send a request for "+c.name+". The team will review it and check available providers.";}
 }
 function renderListings(){
  const q=$("search").value.trim().toLowerCase();
  const filtered=records.filter(x=>!q||[x.title,x.description,x.provider_profiles?.public_name,x.service_categories?.name,x.city,x.country_code,x.service_region].join(" ").toLowerCase().includes(q));
  $("results").innerHTML=filtered.map(x=>{
   const category=x.service_categories?.name||"Service",provider=x.provider_profiles?.public_name||"Approved provider";
   const location=[x.city,x.country_code].filter(Boolean).join(", ")||x.service_region;
   const price=["fixed","hourly"].includes(x.price_model)?x.currency+" "+x.price_amount+" · "+x.price_model:x.price_model==="free"?"Free":"Request a quote";
   const action=user?'<details><summary style="cursor:pointer;font-size:11px;font-weight:750;margin-top:14px">Request this provider</summary><form class="request-form" data-id="'+esc(x.id)+'"><textarea name="message" minlength="10" maxlength="3000" required placeholder="Describe what you need (at least 10 characters)" style="width:100%;min-height:75px;margin-top:10px;padding:8px;border:0;border-bottom:1px solid #888;font:inherit;font-size:11px"></textarea><button type="submit" style="margin-top:8px">Send provider request</button><span class="request-status" style="display:block;font-size:10px;margin-top:5px"></span></form></details>':'<p style="margin-top:12px"><a href="../auth/" style="font-size:11px;font-weight:750">Sign in to request this service</a></p>';
   return '<article class="item"><h2>'+esc(x.title)+'</h2><p>'+esc(x.description)+'</p><p><b>'+esc(provider)+'</b> · '+esc(location)+'</p><div class="meta">'+esc(category)+' · '+esc(price)+'</div>'+action+'</article>';
  }).join("");
  $("empty").hidden=filtered.length>0;
  if(!filtered.length)$("results").innerHTML='<p class="empty">No published provider listings match your search. You can still request help using the category form above.</p>';
  $("results").querySelectorAll(".request-form").forEach(form=>form.addEventListener("submit",async e=>{
   e.preventDefault();const button=form.querySelector("button"),status=form.querySelector(".request-status");button.disabled=true;status.textContent="Sending…";
   const {error}=await db.rpc("worldserva_create_service_request",{p_listing_id:form.dataset.id,p_message:form.elements.message.value.trim()});
   if(error){status.textContent=error.message;button.disabled=false;return;}status.textContent="Request sent to the provider.";form.reset();await loadMyEnquiries();
  }));
 }
 async function loadMyEnquiries(){
  if(!user){$("myEnquiries").innerHTML='<a href="../auth/">Sign in to view your service requests.</a>';return;}
  const {data,error}=await db.from("service_enquiries").select("id,status,request_message,location_text,created_at,service_categories(name)").eq("customer_user_id",user.id).order("created_at",{ascending:false}).limit(50);
  if(error){$("myEnquiries").textContent="Could not load your requests: "+error.message;return;}
  $("myEnquiries").innerHTML=data?.length?data.map(x=>'<article style="padding:10px 0;border-bottom:1px solid #ddd"><b>'+esc(x.service_categories?.name||"Service")+'</b><span style="margin-left:12px;color:#16834a;font-size:11px">'+esc(x.status)+'</span><p style="font-size:12px;margin:5px 0">'+esc(x.request_message)+'</p><span style="font-size:11px;color:#555">'+esc(x.location_text||"Location not specified")+' · '+esc(new Date(x.created_at).toLocaleString())+'</span></article>').join(""):'No service requests yet.';
 }
 async function init(){
  const [session,c,l]=await Promise.all([db.auth.getSession(),db.from("service_categories").select("id,name,slug,description,group_key").eq("is_active",true).order("sort_order"),db.from("service_listings").select("id,title,description,service_region,country_code,city,price_model,price_amount,currency,created_at,provider_profiles(public_name),service_categories(name,group_key)").eq("status","published").order("created_at",{ascending:false}).limit(100)]);
  user=session.data?.session?.user||null;
  if(c.error){$("categoryDirectory").textContent="Could not load categories: "+c.error.message;return;}
  categories=c.data||[];renderCategories();
  if(l.error){$("results").textContent="Published provider listings could not be loaded: "+l.error.message;return;}
  records=l.data||[];renderListings();await loadMyEnquiries();
  $("requestIntro").textContent=user?"Choose a category and describe what you need. Your enquiry will be sent to WORLDSERVA operations for review.":"Sign in to send a request. You can browse all categories and published listings without an account.";
 }
 $("search").addEventListener("input",()=>{renderCategories();renderListings();});
 $("categoryDirectory").addEventListener("click",e=>{const a=e.target.closest(".choose-category");if(!a)return;$("requestCategory").value=a.dataset.slug;const c=categories.find(x=>x.slug===a.dataset.slug);$("requestIntro").textContent="Request "+(c?.name||"this service")+". Your enquiry will be sent to WORLDSERVA operations for review.";});
 $("categoryRequestForm").addEventListener("submit",async e=>{
  e.preventDefault();if(!user){location.href="../auth/?next=services";return;}
  const slug=$("requestCategory").value,message=$("requestMessage").value.trim(),locationText=$("requestLocation").value.trim();
  if(!slug){say("Choose a category first.",true);return;}if(message.length<10){say("Please describe what you need in at least 10 characters.",true);return;}
  const b=$("sendCategoryRequest");b.disabled=true;say("Submitting your request…");
  const {data,error}=await db.rpc("worldserva_create_category_enquiry",{p_category_slug:slug,p_message:message,p_location:locationText});
  b.disabled=false;if(error){say(error.message,true);return;}
  e.target.reset();say("Request submitted. Reference: "+data+". You can track its status below.");await loadMyEnquiries();
 });
 init();
})();