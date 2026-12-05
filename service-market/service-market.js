(()=>{
const cfg=window.WORLDSERVA_SUPABASE_CONFIG||{},$=id=>document.getElementById(id),esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const say=(m,bad=false)=>{$("status").textContent=m;$("status").classList.toggle("error",bad)};
if(!window.supabase||!cfg.url||!cfg.publishableKey){$("listings").textContent="Service marketplace connection is unavailable.";say("Connection unavailable.",true);return}
const db=window.supabase.createClient(cfg.url,cfg.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
let user=null,categories=[],listings=[],models=[],packages=[],digitalProducts=[];const categoryById=new Map(),modelByCategory=new Map(),packageByService=new Map(),productByService=new Map();
const modelName={self_service:"Instant service",booking:"Booking",quote_milestone:"Quote and milestones",package:"Packages",subscription:"Subscription"};
const priceLabel=x=>x.price_model==="free"?"Free":x.price_model==="fixed"||x.price_model==="hourly"?(x.currency||"")+" "+Number(x.price_amount||0).toLocaleString()+" · "+x.price_model:"Request a quote";
async function load(){
 const [c,l,m,p,d]=await Promise.all([
  db.from("service_categories").select("id,name,slug,description").eq("is_active",true).order("sort_order"),
  db.from("service_listings").select("id,provider_user_id,category_id,title,description,service_region,country_code,city,price_model,price_amount,currency,model_type,delivery_days,created_at,service_categories(name),provider_profiles(public_name)").eq("status","published").order("created_at",{ascending:false}).limit(200),
  db.from("service_delivery_models").select("category_id,model_type,is_primary,implementation_notes,launch_priority,enabled").eq("enabled",true),
  db.from("service_packages").select("id,service_id,tier,title,description,price,currency,delivery_days,scope_json").eq("active",true),
  db.from("service_digital_products").select("id,service_id,title,description,storage_path,mime,size_bytes,original_filename").eq("active",true)
 ]);
 for(const [r,label] of [[c,"categories"],[l,"services"],[m,"delivery models"],[p,"packages"],[d,"digital products"]])if(r.error){$("listings").textContent="Could not load "+label+": "+r.error.message;say(r.error.message,true);return}
 categories=c.data||[];listings=l.data||[];models=m.data||[];packages=p.data||[];digitalProducts=d.data||[];
 categories.forEach(x=>categoryById.set(x.id,x));
 models.forEach(x=>{if(!modelByCategory.has(x.category_id))modelByCategory.set(x.category_id,[]);modelByCategory.get(x.category_id).push(x)});
 packages.forEach(x=>{if(!packageByService.has(x.service_id))packageByService.set(x.service_id,[]);packageByService.get(x.service_id).push(x)});digitalProducts.forEach(x=>productByService.set(x.service_id,x));
 const params=new URLSearchParams(location.search);const select=$("category"),initial=params.get("category"),seed=params.get("q");if(seed)$("search").value=seed;
 select.innerHTML='<option value="">All categories</option>'+categories.map(x=>'<option value="'+esc(x.slug)+'">'+esc(x.name)+'</option>').join("");
 if(initial&&categories.some(x=>x.slug===initial))select.value=initial;
 render();
}
function renderCategoryEnquiry(slug){
 let panel=$("categoryEnquiry");if(!panel){panel=document.createElement("section");panel.id="categoryEnquiry";panel.style.marginTop="28px";$("listings").after(panel)}
 const cat=categories.find(x=>x.slug===slug);if(!cat){panel.replaceChildren();return}
 const modelsForCat=modelByCategory.get(cat.id)||[],primary=modelsForCat.find(x=>x.is_primary)||modelsForCat[0],kind=primary?.model_type||"quote_milestone";
 const action=kind==="booking"?"Tell us what appointment you need":kind==="quote_milestone"?"Describe the project for a quote":kind==="subscription"?"Describe the ongoing support you need":kind==="package"?"Describe the package you need":"Tell us what you want to access";
 panel.innerHTML='<h2>'+esc(cat.name)+'</h2><p>Delivery: '+esc(modelsForCat.map(x=>modelName[x.model_type]).join(" · ")||"Request")+'</p><form id="categoryEnquiryForm"><div class="field"><label for="enquiryMessage">'+esc(action)+'</label><textarea id="enquiryMessage" name="message" minlength="10" maxlength="3000" required placeholder="Describe what you need"></textarea></div><div class="field"><label for="enquiryLocation">Location (optional)</label><input id="enquiryLocation" name="location" maxlength="160" placeholder="City, country or Online"></div><button class="btn" type="submit">Send request</button><span class="status" id="enquiryStatus" role="status"></span></form>';
 $("categoryEnquiryForm").addEventListener("submit",async e=>{e.preventDefault();const form=e.currentTarget,status=$("enquiryStatus"),button=form.querySelector("button"),message=form.elements.message.value.trim(),locationText=form.elements.location.value.trim();if(!user){status.innerHTML='Sign in to send a request. <a href="../auth/">Sign in</a>';return}if(message.length<10){status.textContent="Please add more detail.";return}button.disabled=true;status.textContent="Sending…";const {error}=await db.rpc("worldserva_create_category_enquiry",{p_category_slug:slug,p_message:message,p_location:locationText});if(error){status.textContent=error.message;button.disabled=false;return}form.reset();status.innerHTML='Request received. <a href="../requests/">Track request</a>';});
}
function listingAction(x){
 const own=x.provider_user_id===user?.id;if(own)return '<p class="meta">Your service listing</p>';
 if(!user)return '<p><a href="../auth/">Sign in to continue</a></p>';
 const model=x.model_type||"quote_milestone",base='<form class="delivery-form" data-id="'+esc(x.id)+'" data-model="'+esc(model)+'">';
 if(model==="booking")return base+'<div class="field"><label>Choose date and time</label><input type="datetime-local" name="slot" required min="'+new Date(Date.now()+3600000).toISOString().slice(0,16)+'"></div><div class="field"><label>Timezone</label><input name="timezone" value="Africa/Nairobi" maxlength="80" required></div><div class="field"><label>What is the appointment for?</label><textarea name="brief" minlength="10" maxlength="3000" required></textarea></div><button class="btn" type="submit">Request booking</button><span class="status"></span></form>';
 if(model==="quote_milestone")return base+'<div class="field"><label>Project brief</label><textarea name="brief" minlength="10" maxlength="6000" required placeholder="Explain the work, requirements and expected result"></textarea></div><button class="btn" type="submit">Request a quote</button><span class="status"></span></form>';
 if(model==="package"){const ps=packageByService.get(x.id)||[];return ps.length?base+'<div class="field"><label>Choose a package</label><select name="package" required>'+ps.map(p=>'<option value="'+esc(p.id)+'">'+esc(p.title)+' — '+esc(p.currency)+' '+Number(p.price).toLocaleString()+' · '+esc(p.delivery_days)+' days</option>').join("")+'</select></div><div class="field"><label>Requirements</label><textarea name="brief" minlength="10" maxlength="6000" required></textarea></div><button class="btn" type="submit">Request package</button><span class="status"></span></form>':'<p class="meta">This provider has not published a package yet.</p>'}
 if(model==="subscription")return base+'<div class="field"><label>What ongoing support do you need?</label><textarea name="brief" minlength="10" maxlength="3000" required></textarea></div><div class="field"><label>Preferred plan</label><select name="plan"><option value="monthly">Monthly</option><option value="weekly">Weekly</option><option value="custom">Discuss a plan</option></select></div><button class="btn" type="submit">Request subscription</button><span class="status">No charge is made here; billing activates only after a payment partner is connected.</span></form>';
 if(model==="self_service"){const product=productByService.get(x.id);if(!product)return '<p class="meta">Digital file not available yet.</p>';if(x.price_model==="free")return '<p class="meta">'+esc(product.title)+' · '+(Number(product.size_bytes)/1048576).toFixed(1)+' MB</p><button class="btn download-product" type="button" data-path="'+esc(product.storage_path)+'">Download</button><span class="status download-status"></span>';return '<p class="meta">'+esc(product.title)+' · Secure checkout is not connected. Download is locked.</p>';}
 return '<p class="meta">Instant checkout or protected access has not been connected for this listing yet. Contact the provider through a service request.</p><form class="request-form" data-id="'+esc(x.id)+'"><div class="field"><label>Message provider</label><textarea name="message" minlength="10" maxlength="3000" required></textarea></div><button class="btn" type="submit">Contact provider</button><span class="status"></span></form>';
}
function render(){
 const q=$("search").value.trim().toLowerCase(),slug=$("category").value;renderCategoryEnquiry(slug);
 const rows=listings.filter(x=>{const cat=categoryById.get(x.category_id);return(!slug||cat?.slug===slug)&&(!q||[x.title,x.description,x.service_region,x.country_code,x.city,x.provider_profiles?.public_name,cat?.name].some(v=>String(v||"").toLowerCase().includes(q)))});
 $("listings").innerHTML=rows.map(x=>{const cat=categoryById.get(x.category_id),loc=[x.city,x.country_code].filter(Boolean).join(", ")||x.service_region||"Online";return '<article class="listing"><h2>'+esc(x.title)+'</h2><p class="meta">'+esc(cat?.name||"Service")+' · '+esc(x.provider_profiles?.public_name||"Provider")+' · '+esc(loc)+' · '+esc(modelName[x.model_type]||"Service")+'</p><p class="price">'+esc(priceLabel(x))+'</p><p class="description">'+esc(x.description)+'</p>'+listingAction(x)+'</article>'}).join("")||'<p class="empty">No published services match your search.</p>';
}
$("search").addEventListener("input",render);$("category").addEventListener("change",render);
$("listings").addEventListener("click",async e=>{const button=e.target.closest(".download-product");if(!button)return;button.disabled=true;const status=button.nextElementSibling;status.textContent="Preparing secure download…";const {data,error}=await db.storage.from("worldserva-downloads").createSignedUrl(button.dataset.path,60);if(error){status.textContent=error.message;button.disabled=false;return;}status.textContent="Opening download…";location.assign(data.signedUrl);});
$("listings").addEventListener("submit",async e=>{
 const form=e.target.closest(".delivery-form,.request-form");if(!form)return;e.preventDefault();
 const button=form.querySelector("button"),status=form.querySelector(".status"),id=form.dataset.id,model=form.dataset.model;button.disabled=true;status.textContent="Sending…";
 let result;
 if(form.classList.contains("request-form")){result=await db.rpc("worldserva_create_service_request",{p_listing_id:id,p_message:form.elements.message.value.trim()})}
 else if(model==="booking"){
  const start=new Date(form.elements.slot.value);if(Number.isNaN(start.getTime())||start<=new Date()){status.textContent="Choose a future time.";button.disabled=false;return}
  result=await db.from("service_bookings").insert({service_id:id,buyer_id:user.id,provider_id:listings.find(x=>x.id===id).provider_user_id,slot_start:start.toISOString(),slot_end:new Date(start.getTime()+60*60000).toISOString(),timezone:form.elements.timezone.value.trim(),delivery_mode:"online"});
 }else if(model==="quote_milestone"||model==="package"){
  const listing=listings.find(x=>x.id===id),packageId=model==="package"?form.elements.package?.value:null,selectedPackage=packageId?(packageByService.get(id)||[]).find(p=>p.id===packageId):null;
  result=await db.from("service_quotes").insert({service_id:id,package_id:packageId||null,buyer_id:user.id,provider_id:listing.provider_user_id,brief:(selectedPackage?"Package: "+selectedPackage.title+" ("+selectedPackage.currency+" "+selectedPackage.price+")\n":"")+form.elements.brief.value.trim()});
 }else if(model==="subscription"){
  const listing=listings.find(x=>x.id===id);
  result=await db.from("service_subscriptions").insert({service_id:id,buyer_id:user.id,provider_id:listing.provider_user_id,plan:form.elements.plan.value,status:"pending_partner"});
 }else{status.textContent="This delivery model is not available yet.";button.disabled=false;return}
 if(result.error){status.textContent=result.error.message;button.disabled=false;return}
 status.textContent=model==="booking"?"Booking request sent.":model==="subscription"?"Subscription request saved. Billing is not active yet.":model==="quote_milestone"||model==="package"?"Quote request sent.":"Request sent.";
 form.reset();button.disabled=true;
});
(async()=>{const {data,error}=await db.auth.getSession();if(error){say(error.message,true);return}user=data.session?.user||null;if(user&&!(user.email_confirmed_at||user.confirmed_at)){await db.auth.signOut();location.replace("../auth/?error=email_not_confirmed");return}await load()})()
})();