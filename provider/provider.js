(() => {
  const cfg=window.WORLDSERVA_SUPABASE_CONFIG||{};
  const $=id=>document.getElementById(id);
  const setStatus=(id,msg,error=false)=>{$(id).textContent=msg;$(id).classList.toggle("error",error);};
  const escapeHtml=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  if(!window.supabase||!cfg.url||!cfg.publishableKey){setStatus("profileStatus","Account configuration unavailable.",true);return;}
  const db=window.supabase.createClient(cfg.url,cfg.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  let user=null,profile=null,categories=[],deliveryModels=[];
  const statusLabel=s=>({draft:"Draft",submitted:"Under review",approved:"Approved",rejected:"Changes requested",suspended:"Suspended",published:"Published",paused:"Paused"}[s]||s);
  async function load(){
    const {data,error}=await db.auth.getSession();
    if(error||!data.session){location.replace("../auth/");return;}
    user=data.session.user;
    const [p,c,l,rq,bk,qt,sb,av]=await Promise.all([
      db.from("provider_profiles").select("*").eq("user_id",user.id).maybeSingle(),
      db.from("service_categories").select("id,name,slug").eq("is_active",true).order("sort_order"),
      db.from("service_listings").select("id,title,description,status,price_model,price_amount,currency,model_type,delivery_days,created_at").eq("provider_user_id",user.id).order("created_at",{ascending:false}),
      db.from("service_requests").select("id,request_message,status,created_at,service_listings(title)").eq("provider_user_id",user.id).order("created_at",{ascending:false}),
      db.from("service_bookings").select("id,slot_start,slot_end,timezone,status,service_listings(title)").eq("provider_id",user.id).order("slot_start",{ascending:true}),
      db.from("service_quotes").select("id,brief,status,amount,currency,delivery_days,created_at,service_listings(title)").eq("provider_id",user.id).order("created_at",{ascending:false}),
      db.from("service_subscriptions").select("id,plan,status,created_at,service_listings(title)").eq("provider_id",user.id).order("created_at",{ascending:false}),
      db.from("provider_availability").select("id,day_of_week,start_time,end_time,timezone,active").eq("provider_id",user.id).order("day_of_week")
    ]);
    if(p.error){setStatus("profileStatus","Could not load provider profile: "+p.error.message,true);}else{profile=p.data;fillProfile();}
    if(c.error){setStatus("listingStatus","Could not load categories: "+c.error.message,true);}else{categories=c.data||[];$("category").innerHTML='<option value="">Choose a category</option>'+categories.map(x=>'<option value="'+x.id+'">'+escapeHtml(x.name)+'</option>').join("");}
    const dm=await db.from("service_delivery_models").select("category_id,model_type,enabled").eq("enabled",true);
    if(dm.error){setStatus("listingStatus","Could not load delivery models: "+dm.error.message,true);}else{deliveryModels=dm.data||[];refreshModelOptions();}
    if(l.error){$("listings").innerHTML='<p class="empty">Could not load listings: '+escapeHtml(l.error.message)+'</p>';}else{renderListings(l.data||[]);$("packageService").innerHTML='<option value="">Choose your package-based listing</option>'+(l.data||[]).filter(x=>x.model_type==="package").map(x=>'<option value="'+escapeHtml(x.id)+'">'+escapeHtml(x.title)+'</option>').join("");const ids=(l.data||[]).map(x=>x.id);if(ids.length){const pk=await db.from("service_packages").select("id,service_id,tier,title,description,price,currency,delivery_days,active").in("service_id",ids).order("created_at",{ascending:false});renderPackages(pk.data||[],pk.error);}}
    if(rq.error){$("requests").innerHTML='<p class="empty">Could not load customer requests: '+escapeHtml(rq.error.message)+'</p>';}else await renderRequests(rq.data||[]);
    renderBookings(bk.data||[],bk.error);renderQuotes(qt.data||[],qt.error);renderSubscriptions(sb.data||[],sb.error);renderAvailability(av.data||[],av.error);
  }
  function renderAvailability(rows,error){
    const target=$("availabilityList");if(!target)return;if(error){target.textContent="Could not load availability: "+error.message;return;}
    const days=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
    target.innerHTML=rows.length?rows.map(a=>'<article class="listing"><div><b>'+days[a.day_of_week]+'</b><p>'+escapeHtml(a.start_time.slice(0,5))+' – '+escapeHtml(a.end_time.slice(0,5))+' · '+escapeHtml(a.timezone)+'</p></div><button class="btn secondary remove-availability" data-id="'+escapeHtml(a.id)+'">Remove</button></article>').join(""):'<div class="empty">Add the hours when customers can book you.</div>';
    target.querySelectorAll(".remove-availability").forEach(b=>b.addEventListener("click",async()=>{b.disabled=true;const {error}=await db.from("provider_availability").delete().eq("id",b.dataset.id).eq("provider_id",user.id);if(error){setStatus("availabilityStatus",error.message,true);b.disabled=false;return;}await load();}));
  }
  function renderBookings(rows,error){
    const target=$("bookings");if(!target)return;if(error){target.textContent="Could not load bookings: "+error.message;return;}
    if(!rows.length){target.innerHTML='<div class="empty">No booking requests.</div>';return;}
    target.innerHTML=rows.map(b=>'<article class="listing"><div><h3>'+escapeHtml(b.service_listings?.title||"Service booking")+'</h3><p>'+escapeHtml(new Date(b.slot_start).toLocaleString())+' – '+escapeHtml(new Date(b.slot_end).toLocaleTimeString())+' · '+escapeHtml(b.timezone)+'</p><p>Status: '+escapeHtml(b.status)+'</p></div><div class="actions">'+(b.status==="requested"?'<button class="btn booking-action" data-id="'+escapeHtml(b.id)+'" data-action="confirm">Confirm</button><button class="btn secondary booking-action" data-id="'+escapeHtml(b.id)+'" data-action="decline">Decline</button>':b.status==="confirmed"?'<button class="btn booking-action" data-id="'+escapeHtml(b.id)+'" data-action="complete">Complete</button>':'')+'</div></article>').join("");
    target.querySelectorAll(".booking-action").forEach(btn=>btn.addEventListener("click",async()=>{btn.disabled=true;let link=null;if(btn.dataset.action==="confirm"){link=prompt("Meeting link (optional, HTTPS only):")||null;}const {error}=await db.rpc("worldserva_provider_update_booking",{p_booking_id:btn.dataset.id,p_action:btn.dataset.action,p_meeting_url:link});if(error){setStatus("listingStatus",error.message,true);btn.disabled=false;return;}setStatus("listingStatus","Booking updated.");await load();}));
  }
  function renderQuotes(rows,error){
    const target=$("quotes");if(!target)return;if(error){target.textContent="Could not load quote requests: "+error.message;return;}
    if(!rows.length){target.innerHTML='<div class="empty">No quote requests.</div>';return;}
    target.innerHTML=rows.map(q=>'<article class="listing" style="display:block"><h3>'+escapeHtml(q.service_listings?.title||"Quote request")+' · '+escapeHtml(q.status)+'</h3><p>'+escapeHtml(q.brief)+'</p>'+(q.status==="submitted"?'<form class="quote-form" data-id="'+escapeHtml(q.id)+'"><div class="grid"><div class="field"><label>Quote amount</label><input name="amount" type="number" min="0" step="0.01" required></div><div class="field"><label>Currency</label><input name="currency" value="KES" maxlength="3" required></div><div class="field"><label>Delivery days</label><input name="days" type="number" min="0" max="365" value="7" required></div></div><button class="btn" type="submit">Send quote</button></form>':'<p>Quote: '+escapeHtml(q.currency||"")+' '+escapeHtml(q.amount??"Not set")+' · '+escapeHtml(q.delivery_days??"")+' days</p>')+'</article>').join("");
    target.querySelectorAll(".quote-form").forEach(form=>form.addEventListener("submit",async e=>{e.preventDefault();const button=form.querySelector("button");button.disabled=true;const {error}=await db.rpc("worldserva_provider_send_quote",{p_quote_id:form.dataset.id,p_amount:Number(form.elements.amount.value),p_currency:form.elements.currency.value.trim().toUpperCase(),p_delivery_days:Number(form.elements.days.value)});if(error){setStatus("listingStatus",error.message,true);button.disabled=false;return;}setStatus("Quote sent.");await load();}));
  }
  function renderSubscriptions(rows,error){
    const target=$("subscriptions");if(!target)return;if(error){target.textContent="Could not load subscription requests: "+error.message;return;}
    target.innerHTML=rows.length?rows.map(s=>'<article class="listing"><div><h3>'+escapeHtml(s.service_listings?.title||"Subscription request")+'</h3><p>'+escapeHtml(s.plan)+' · '+escapeHtml(s.status)+'</p></div></article>').join(""):'<div class="empty">No subscription requests.</div>';
  }
  function refreshModelOptions(){
    const categoryId=Number($("category").value),allowed=deliveryModels.filter(x=>x.category_id===categoryId).map(x=>x.model_type);
    const labels={self_service:"Self-service / instant",booking:"Booking",quote_milestone:"Quote / milestones",package:"Package",subscription:"Subscription"};
    $("modelType").innerHTML=allowed.map(x=>'<option value="'+x+'">'+labels[x]+'</option>').join("");
    if(!allowed.length)$("modelType").innerHTML='<option value="">No delivery model configured</option>';
    $("modelType").dispatchEvent(new Event("change"));
    $("packageService").querySelectorAll("option[data-dynamic]").forEach(x=>x.remove());
  }
  function renderPackages(rows,error){
    const target=$("packages");if(!target)return;if(error){target.textContent="Could not load packages: "+error.message;return;}
    target.innerHTML=rows.length?rows.map(p=>'<article class="listing"><div><h3>'+escapeHtml(p.title)+' · '+escapeHtml(p.tier)+'</h3><p>'+escapeHtml(p.currency)+' '+escapeHtml(p.price)+' · '+escapeHtml(p.delivery_days)+' days</p></div></article>').join(""):'<div class="empty">No packages created yet.</div>';
  }
  function fillProfile(){
    if(!profile)return;
    $("publicName").value=profile.public_name||"";
    $("legalName").value=profile.legal_business_name||"";
    $("country").value=(profile.country_code||"KE").trim();
    $("city").value=profile.city||"";
    $("website").value=profile.website_url||"";
    $("bio").value=profile.bio||"";
    $("profileState").textContent="Profile status: "+statusLabel(profile.status);
    $("submitProfile").disabled=!["draft","rejected"].includes(profile.status);
    $("submitProfile").textContent=profile.status==="submitted"?"Under review":"Submit for review";
  }
  async function renderRequests(rows){
    const target=$("requests");
    if(!rows.length){target.innerHTML='<div class="empty">No customer requests yet.</div>';return;}
    const expanded=await Promise.all(rows.map(async request=>{
      const {data}=await db.from("service_request_messages").select("id,body,sender_user_id,created_at").eq("request_id",request.id).order("created_at",{ascending:true});
      return {...request,messages:data||[]};
    }));
    target.innerHTML=expanded.map(request=>{
      const actions=request.status==="new"?'<button class="btn" data-request-action="accept" data-id="'+escapeHtml(request.id)+'">Accept</button><button class="btn secondary" data-request-action="decline" data-id="'+escapeHtml(request.id)+'">Decline</button>':request.status==="accepted"?'<button class="btn" data-request-action="complete" data-id="'+escapeHtml(request.id)+'">Mark completed</button>':"";
      const messages=request.messages.map(m=>'<p><b>'+(m.sender_user_id===user.id?"You":"Customer")+'</b>: '+escapeHtml(m.body)+' <small>'+escapeHtml(new Date(m.created_at).toLocaleString())+'</small></p>').join("");
      return '<article class="listing" style="display:block"><div style="display:flex;justify-content:space-between;gap:12px"><b>'+escapeHtml(request.service_listings?.title||"Service request")+'</b><span class="state">'+escapeHtml(statusLabel(request.status))+'</span></div><p>'+escapeHtml(request.request_message)+'</p><div style="padding:10px 0">'+(messages||'<p>No messages yet.</p>')+'</div><form class="message-form" data-id="'+escapeHtml(request.id)+'"><textarea name="body" maxlength="4000" required placeholder="Write a reply…" style="width:100%;min-height:55px;padding:8px;border:1px solid #ddd"></textarea><button class="btn" type="submit">Send message</button></form><div class="actions" style="margin-top:10px">'+actions+'</div></article>';
    }).join("");
    target.querySelectorAll(".message-form").forEach(form=>form.addEventListener("submit",async event=>{
      event.preventDefault();const button=form.querySelector("button");button.disabled=true;
      const body=form.elements.body.value.trim();
      const {error}=await db.from("service_request_messages").insert({request_id:form.dataset.id,sender_user_id:user.id,body});
      if(error){setStatus("listingStatus",error.message,true);button.disabled=false;return;}
      setStatus("listingStatus","Message sent.");await load();
    }));
    target.querySelectorAll("[data-request-action]").forEach(button=>button.addEventListener("click",async()=>{
      button.disabled=true;const {error}=await db.rpc("worldserva_update_service_request",{p_request_id:button.dataset.id,p_decision:button.dataset.requestAction});
      if(error){setStatus("profileStatus",error.message,true);button.disabled=false;return;}
      setStatus("profileStatus","Request updated.");await load();
    }));
  }
  function renderListings(rows){
    if(!rows.length){$("listings").innerHTML='<div class="empty">No service listings yet. Create your first draft above.</div>';return;}
    $("listings").innerHTML=rows.map(x=>{
      const submitAction=profile&&profile.status==="approved"&&["draft","rejected"].includes(x.status)?'<button class="btn secondary submit-listing" data-id="'+escapeHtml(x.id)+'" type="button">Submit for review</button>':"";
      return '<article class="listing"><div><h3>'+escapeHtml(x.title)+'</h3><p>'+escapeHtml(x.description.slice(0,170))+(x.description.length>170?"…":"")+'</p><p>'+(x.price_model==="fixed"||x.price_model==="hourly"?escapeHtml(x.currency)+" "+escapeHtml(x.price_amount)+" · "+escapeHtml(x.price_model):escapeHtml(x.price_model))+'</p></div><div><span class="state">'+escapeHtml(statusLabel(x.status))+'</span><div>'+submitAction+'</div></div></article>';
    }).join("");
    $("listings").querySelectorAll(".submit-listing").forEach(button=>button.addEventListener("click",async()=>{
      button.disabled=true;setStatus("listingStatus","Submitting listing for review…");
      const {error}=await db.rpc("worldserva_submit_service_listing",{p_listing_id:button.dataset.id});
      if(error){setStatus("listingStatus",error.message,true);button.disabled=false;return;}
      setStatus("listingStatus","Listing submitted for moderation.");await load();
    }));
  }
  $("profileForm").addEventListener("submit",async e=>{
    e.preventDefault();$("saveProfile").disabled=true;setStatus("profileStatus","Saving…");
    const values={public_name:$("publicName").value.trim(),legal_business_name:$("legalName").value.trim()||null,bio:$("bio").value.trim(),country_code:$("country").value.trim().toUpperCase(),city:$("city").value.trim(),website_url:$("website").value.trim()||null,updated_at:new Date().toISOString()};
    if(!/^[A-Z]{2}$/.test(values.country_code)){setStatus("profileStatus","Enter a valid 2-letter country code.",true);$("saveProfile").disabled=false;return;}
    const result=profile?await db.from("provider_profiles").update(values).eq("user_id",user.id).select().single():await db.from("provider_profiles").insert({...values,user_id:user.id}).select().single();
    if(result.error)setStatus("profileStatus",result.error.message,true);else{profile=result.data;fillProfile();setStatus("profileStatus","Provider profile saved.");}
    $("saveProfile").disabled=false;
  });
  $("submitProfile").addEventListener("click",async()=>{
    if(!profile){setStatus("profileStatus","Save your provider profile first.",true);return;}
    $("submitProfile").disabled=true;setStatus("profileStatus","Submitting for review…");
    const {data,error}=await db.rpc("worldserva_submit_provider_profile");
    if(error){setStatus("profileStatus",error.message,true);$("submitProfile").disabled=false;return;}
    profile.status=data;fillProfile();setStatus("profileStatus","Your provider profile has been submitted.");
  });
  $("category").addEventListener("change",refreshModelOptions);$("modelType").addEventListener("change",()=>{$("digitalFileWrap").classList.toggle("hidden",$("modelType").value!=="self_service");$("digitalFile").required=$("modelType").value==="self_service";});$("priceModel").addEventListener("change",()=>{
    const needs=["fixed","hourly"].includes($("priceModel").value);
    $("amountWrap").classList.toggle("hidden",!needs);$("currencyWrap").classList.toggle("hidden",!needs);
    $("amount").required=needs;$("currency").required=needs;
  });$("priceModel").dispatchEvent(new Event("change"));
  $("availabilityForm").addEventListener("submit",async e=>{e.preventDefault();const button=$("saveAvailability");button.disabled=true;const {error}=await db.from("provider_availability").insert({provider_id:user.id,day_of_week:Number($("availabilityDay").value),start_time:$("availabilityStart").value,end_time:$("availabilityEnd").value,timezone:$("availabilityTimezone").value.trim(),active:true});if(error){setStatus("availabilityStatus",error.message,true);button.disabled=false;return;}setStatus("availabilityStatus","Availability saved.");$("availabilityForm").reset();$("availabilityTimezone").value="Africa/Nairobi";await load();button.disabled=false;});
  $("packageForm").addEventListener("submit",async e=>{e.preventDefault();const button=$("savePackage");button.disabled=true;const {error}=await db.rpc("worldserva_provider_save_package",{p_service_id:$("packageService").value,p_tier:$("packageTier").value,p_title:$("packageTitle").value.trim(),p_description:$("packageDescription").value.trim(),p_price:Number($("packagePrice").value),p_currency:$("packageCurrency").value.trim().toUpperCase(),p_delivery_days:Number($("packageDays").value)});if(error){setStatus("packageStatus",error.message,true);button.disabled=false;return;}setStatus("packageStatus","Package saved.");$("packageForm").reset();await load();button.disabled=false;});
  $("listingForm").addEventListener("submit",async e=>{
    e.preventDefault();$("saveListing").disabled=true;setStatus("listingStatus","Saving draft…");
    const modelType=$("modelType").value,priceModel=$("priceModel").value,needs=["fixed","hourly"].includes(priceModel),amount=needs?Number($("amount").value):null,file=$("digitalFile").files[0]||null;
    if(needs&&(!Number.isFinite(amount)||amount<0||!$("currency").value.trim())){setStatus("listingStatus","Enter a valid amount and currency.",true);$("saveListing").disabled=false;return;}
    if(modelType==="self_service"&&!file){setStatus("listingStatus","Choose the digital product file to upload.",true);$("saveListing").disabled=false;return;}
    if(modelType==="self_service"&&file&&file.size>50*1024*1024){setStatus("listingStatus","The file must be 50 MB or smaller.",true);$("saveListing").disabled=false;return;}
    const country=$("listingCountry").value.trim().toUpperCase();
    if(!/^[A-Z]{2}$/.test(country)){setStatus("listingStatus","Enter a valid 2-letter country code.",true);$("saveListing").disabled=false;return;}
    const row={provider_user_id:user.id,category_id:Number($("category").value),model_type:modelType,delivery_days:Number($("deliveryDays").value)||null,title:$("title").value.trim(),description:$("description").value.trim(),service_region:$("region").value.trim(),country_code:country,city:$("listingCity").value.trim()||null,price_model:priceModel,price_amount:amount,currency:needs?$("currency").value.trim().toUpperCase():null};
    const created=await db.from("service_listings").insert(row).select("id").single();
    if(created.error){setStatus("listingStatus",created.error.message,true);$("saveListing").disabled=false;return;}
    if(modelType==="self_service"){
      const safeName=file.name.normalize("NFKD").replace(/[^A-Za-z0-9._-]+/g,"_").slice(-120)||"download",extension=safeName.split(".").pop().toLowerCase();
      const mimeByExtension={pdf:"application/pdf",zip:"application/zip",epub:"application/epub+zip",doc:"application/msword",docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",xls:"application/vnd.ms-excel",xlsx:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",ppt:"application/vnd.ms-powerpoint",pptx:"application/vnd.openxmlformats-officedocument.presentationml.presentation",txt:"text/plain",mp3:"audio/mpeg",m4a:"audio/mp4",mp4:"video/mp4"};
      const productMime=mimeByExtension[extension];if(!productMime){setStatus("listingStatus","Unsupported file type. Upload PDF, ZIP, EPUB, Office, TXT, MP3, M4A or MP4.",true);$("saveListing").disabled=false;return;}
      const path=user.id+"/"+created.data.id+"/"+crypto.randomUUID()+"-"+safeName;
      const uploaded=await db.storage.from("worldserva-downloads").upload(path,file,{contentType:productMime,upsert:false});
      if(uploaded.error){setStatus("listingStatus","Draft saved, but file upload failed: "+uploaded.error.message,true);$("saveListing").disabled=false;await load();return;}
      const product=await db.from("service_digital_products").insert({service_id:created.data.id,provider_id:user.id,title:row.title,description:row.description,storage_path:path,original_filename:file.name,mime:productMime,size_bytes:file.size});
      if(product.error){await db.storage.from("worldserva-downloads").remove([path]);setStatus("listingStatus","File uploaded but product record failed: "+product.error.message,true);$("saveListing").disabled=false;await load();return;}
    }
    $("listingForm").reset();$("listingCountry").value="KE";$("region").value="Online";$("priceModel").dispatchEvent(new Event("change"));$("modelType").dispatchEvent(new Event("change"));setStatus("listingStatus",modelType==="self_service"?"Draft and digital file saved. Submit the listing for review when ready.":"Draft saved. It is private until submitted and approved.");await load();
    $("saveListing").disabled=false;
  });
  load().catch(e=>setStatus("profileStatus",e.message||"Unable to load provider workspace.",true));
})();