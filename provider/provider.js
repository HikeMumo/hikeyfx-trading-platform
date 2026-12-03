(() => {
  const cfg=window.WORLDSERVA_SUPABASE_CONFIG||{};
  const $=id=>document.getElementById(id);
  const setStatus=(id,msg,error=false)=>{$(id).textContent=msg;$(id).classList.toggle("error",error);};
  const escapeHtml=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  if(!window.supabase||!cfg.url||!cfg.publishableKey){setStatus("profileStatus","Account configuration unavailable.",true);return;}
  const db=window.supabase.createClient(cfg.url,cfg.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  let user=null,profile=null,categories=[];
  const statusLabel=s=>({draft:"Draft",submitted:"Under review",approved:"Approved",rejected:"Changes requested",suspended:"Suspended",published:"Published",paused:"Paused"}[s]||s);
  async function load(){
    const {data,error}=await db.auth.getSession();
    if(error||!data.session){location.replace("../auth/");return;}
    user=data.session.user;
    const [p,c,l,rq]=await Promise.all([
      db.from("provider_profiles").select("*").eq("user_id",user.id).maybeSingle(),
      db.from("service_categories").select("id,name,slug").eq("is_active",true).order("sort_order"),
      db.from("service_listings").select("id,title,description,status,price_model,price_amount,currency,created_at").eq("provider_user_id",user.id).order("created_at",{ascending:false}),
      db.from("service_requests").select("id,request_message,status,created_at,service_listings(title)").eq("provider_user_id",user.id).order("created_at",{ascending:false})
    ]);
    if(p.error){setStatus("profileStatus","Could not load provider profile: "+p.error.message,true);}else{profile=p.data;fillProfile();}
    if(c.error){setStatus("listingStatus","Could not load categories: "+c.error.message,true);}else{categories=c.data||[];$("category").innerHTML='<option value="">Choose a category</option>'+categories.map(x=>'<option value="'+x.id+'">'+escapeHtml(x.name)+'</option>').join("");}
    if(l.error){$("listings").innerHTML='<p class="empty">Could not load listings: '+escapeHtml(l.error.message)+'</p>';}else renderListings(l.data||[]);
    if(rq.error){$("requests").innerHTML='<p class="empty">Could not load customer requests: '+escapeHtml(rq.error.message)+'</p>';}else await renderRequests(rq.data||[]);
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
  $("priceModel").addEventListener("change",()=>{
    const needs=["fixed","hourly"].includes($("priceModel").value);
    $("amountWrap").classList.toggle("hidden",!needs);$("currencyWrap").classList.toggle("hidden",!needs);
    $("amount").required=needs;$("currency").required=needs;
  });$("priceModel").dispatchEvent(new Event("change"));
  $("listingForm").addEventListener("submit",async e=>{
    e.preventDefault();$("saveListing").disabled=true;setStatus("listingStatus","Saving draft…");
    const priceModel=$("priceModel").value,needs=["fixed","hourly"].includes(priceModel),amount=needs?Number($("amount").value):null;
    if(needs&&(!Number.isFinite(amount)||amount<0||!$("currency").value.trim())){setStatus("listingStatus","Enter a valid amount and currency.",true);$("saveListing").disabled=false;return;}
    const country=$("listingCountry").value.trim().toUpperCase();
    if(!/^[A-Z]{2}$/.test(country)){setStatus("listingStatus","Enter a valid 2-letter country code.",true);$("saveListing").disabled=false;return;}
    const row={provider_user_id:user.id,category_id:Number($("category").value),title:$("title").value.trim(),description:$("description").value.trim(),service_region:$("region").value.trim(),country_code:country,city:$("listingCity").value.trim()||null,price_model:priceModel,price_amount:amount,currency:needs?$("currency").value.trim().toUpperCase():null};
    const {error}=await db.from("service_listings").insert(row);
    if(error)setStatus("listingStatus",error.message,true);else{$("listingForm").reset();$("listingCountry").value="KE";$("region").value="Online";$("priceModel").dispatchEvent(new Event("change"));setStatus("listingStatus","Draft saved. It is private until submitted and approved.");await load();}
    $("saveListing").disabled=false;
  });
  load().catch(e=>setStatus("profileStatus",e.message||"Unable to load provider workspace.",true));
})();