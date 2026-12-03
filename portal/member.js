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