(() => {
  const config = window.WORLDSERVA_SUPABASE_CONFIG || {};
  const signOutButton = document.getElementById("signOut");
  const fail = message => {
    document.body.innerHTML = '<main style="max-width:560px;margin:12vh auto;padding:24px;font:15px system-ui;color:#111;background:#fff"><h1>WORLDSERVA</h1><p>' + message.replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])) + '</p><a href="../auth/">Return to account access</a></main>';
  };
  if (!window.supabase || !config.url || !config.publishableKey) {
    fail("Account access is not configured. Please return to the sign-in page.");
    return;
  }
  const client = window.supabase.createClient(config.url, config.publishableKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
  async function loadPublishedServices(client) {
    const target = document.getElementById("liveListings");
    if (!target) return;
    const { data, error } = await client.from("service_listings")
      .select("id,title,description,service_region,country_code,city,price_model,price_amount,currency,provider_profiles(public_name),service_categories(name)")
      .eq("status", "published").order("created_at", { ascending: false }).limit(12);
    if (error) {
      target.textContent = "Published services will appear here when the marketplace database is enabled.";
      return;
    }
    if (!data.length) {
      target.textContent = "No services have been published yet. Provider submissions will appear here after moderation.";
      return;
    }
    const escape = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
    target.innerHTML = data.map(item => {
      const provider = item.provider_profiles?.public_name || "Verified provider";
      const category = item.service_categories?.name || "Service";
      const location = [item.city, item.country_code].filter(Boolean).join(", ") || item.service_region;
      const price = ["fixed","hourly"].includes(item.price_model) ? escape(item.currency) + " " + escape(item.price_amount) + " · " + escape(item.price_model) : escape(item.price_model);
      return '<article class="service"><h3>' + escape(item.title) + '</h3><p>' + escape(item.description) + '</p><p>' + escape(category) + ' · ' + escape(provider) + ' · ' + escape(location) + '</p><span class="state">' + price + '</span></article>';
    }).join("");
  }
  async function loadCustomerRequests(client,user) {
    const target=document.getElementById("customerRequests");
    if(!target)return;
    const {data:requests,error}=await client.from("service_requests")
      .select("id,request_message,status,created_at,service_listings(title),provider_profiles(public_name)")
      .eq("customer_user_id",user.id).order("created_at",{ascending:false});
    if(error){target.textContent="Your service requests will appear here when the request system is enabled.";return;}
    if(!requests.length){target.textContent="You have not requested a service yet.";return;}
    const escape=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
    const expanded=await Promise.all(requests.map(async request=>{
      const {data:messages}=await client.from("service_request_messages").select("id,body,sender_user_id,created_at").eq("request_id",request.id).order("created_at",{ascending:true});
      return {...request,messages:messages||[]};
    }));
    target.innerHTML=expanded.map(request=>{
      const messages=request.messages.map(message=>'<p style="font-size:11px;color:#555;margin:5px 0"><b>'+(message.sender_user_id===user.id?"You":"Provider")+'</b>: '+escape(message.body)+'</p>').join("");
      const cancel=request.status==="new"||request.status==="accepted"?'<button class="cancel-request" data-id="'+escape(request.id)+'" style="border:1px solid #111;background:#fff;padding:7px 10px;font-size:10px">Cancel request</button>':"";
      const form=["new","accepted"].includes(request.status)?'<form class="customer-message" data-id="'+escape(request.id)+'" style="margin-top:10px"><textarea name="body" required maxlength="4000" placeholder="Message the provider…" style="width:100%;min-height:50px;border:1px solid #ddd;padding:8px;font:inherit;font-size:11px"></textarea><button style="background:#111;color:#fff;border:1px solid #111;padding:7px 10px;font-size:10px">Send message</button></form>':"";
      return '<article style="padding:14px 0;border-bottom:1px solid #e8e8e8"><div style="display:flex;justify-content:space-between;gap:12px"><b style="font-size:12px">'+escape(request.service_listings?.title||"Service request")+'</b><span style="font-size:10px;color:#16834a;text-transform:uppercase">'+escape(request.status)+'</span></div><p style="font-size:11px;color:#666;margin:5px 0">Provider: '+escape(request.provider_profiles?.public_name||"Provider")+'</p><p style="font-size:11px;color:#555">'+escape(request.request_message)+'</p>'+messages+form+cancel+'</article>';
    }).join("");
    target.querySelectorAll(".customer-message").forEach(form=>form.addEventListener("submit",async event=>{
      event.preventDefault();const button=form.querySelector("button");button.disabled=true;
      const {error}=await client.from("service_request_messages").insert({request_id:form.dataset.id,sender_user_id:user.id,body:form.elements.body.value.trim()});
      if(error){button.disabled=false;alert(error.message);return;}await loadCustomerRequests(client,user);
    }));
    target.querySelectorAll(".cancel-request").forEach(button=>button.addEventListener("click",async()=>{
      button.disabled=true;const {error}=await client.rpc("worldserva_update_service_request",{p_request_id:button.dataset.id,p_decision:"cancel"});
      if(error){button.disabled=false;alert(error.message);return;}await loadCustomerRequests(client,user);
    }));
  }
  client.auth.getSession().then(async ({ data, error }) => {
    if (error || !data.session) {
      window.location.replace("../auth/");
      return;
    }
    const user = data.session.user;
    if (!(user.email_confirmed_at || user.confirmed_at)) {
      await client.auth.signOut();
      window.location.replace("../auth/?error=email_not_confirmed");
      return;
    }
    // Account confirmation may send members directly here before the auth page's
    // bootstrap callback has run. Ensure the member profile exists in this path too.
    const { error: bootstrapError } = await client.rpc("worldserva_bootstrap_member");
    if (bootstrapError) {
      fail("Your account is signed in, but workspace setup could not finish. Please try signing in again.");
      return;
    }
    const displayName = user.user_metadata?.display_name || user.user_metadata?.full_name || "";
    const firstName = displayName.trim().split(/\s+/)[0];
    const nameNode = document.getElementById("name");
    if (nameNode) nameNode.textContent = firstName ? ", " + firstName : ".";
    const emailNode = document.getElementById("accountEmail");
    if (emailNode) emailNode.textContent = user.email || "Signed-in account";
    loadPublishedServices(client);
    loadCustomerRequests(client, user);
    if (signOutButton) signOutButton.addEventListener("click", async () => {
      signOutButton.disabled = true;
      signOutButton.textContent = "Signing out…";
      const { error: signOutError } = await client.auth.signOut();
      if (signOutError) {
        signOutButton.disabled = false;
        signOutButton.textContent = "Sign out";
        alert("Sign out failed. Please try again.");
        return;
      }
      window.location.replace("../");
    });
  }).catch(() => fail("We could not verify your account session. Please sign in again."));
})();