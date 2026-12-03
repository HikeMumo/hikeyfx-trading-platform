(() => {
  const config = window.HIKEYFX_SUPABASE_CONFIG || {};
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
  client.auth.getSession().then(({ data, error }) => {
    if (error || !data.session) {
      window.location.replace("../auth/");
      return;
    }
    const user = data.session.user;
    const displayName = user.user_metadata?.display_name || user.user_metadata?.full_name || "";
    const firstName = displayName.trim().split(/\s+/)[0];
    const nameNode = document.getElementById("name");
    if (nameNode) nameNode.textContent = firstName ? ", " + firstName : ".";
    const emailNode = document.getElementById("accountEmail");
    if (emailNode) emailNode.textContent = user.email || "Signed-in account";
    loadPublishedServices(client);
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