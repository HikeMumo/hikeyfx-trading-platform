(() => {
  const config = window.HIKEYFX_SUPABASE_CONFIG || {};
  const status = document.getElementById("status");
  const form = document.getElementById("authForm");
  const submit = document.getElementById("submitButton");
  const loginTab = document.getElementById("loginTab");
  const signupTab = document.getElementById("signupTab");
  const nameField = document.getElementById("nameField");
  const passwordInput = document.getElementById("password");
  const passwordToggle = document.getElementById("passwordToggle");
  const heading = document.getElementById("heading");
  const intro = document.getElementById("intro");
  let mode = "login";
  let client;
  const setStatus = message => { status.textContent = message; };
  const setMode = next => {
    mode = next;
    const signup = mode === "signup";
    loginTab.classList.toggle("active", !signup);
    signupTab.classList.toggle("active", signup);
    nameField.hidden = !signup;
    document.getElementById("displayName").required = signup;
    passwordInput.autocomplete = signup ? "new-password" : "current-password";
    heading.textContent = signup ? "Create your account" : "Welcome back";
    intro.textContent = signup ? "Create your WORLDSERVA account." : "Sign in to your WORLDSERVA workspace.";
    submit.textContent = signup ? "Create account" : "Sign in";
    setStatus("");
  };
  if (!window.supabase || !config.url || !config.publishableKey ||
      config.url.includes("YOUR-PROJECT-REF") || config.publishableKey.includes("YOUR_SUPABASE")) {
    setStatus("Account setup is incomplete. Contact WORLDSERVA support.");
    submit.disabled = true;
    return;
  }
  client = window.supabase.createClient(config.url, config.publishableKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
  passwordToggle.addEventListener("click", () => {
    const reveal = passwordInput.type === "password";
    passwordInput.type = reveal ? "text" : "password";
    passwordToggle.setAttribute("aria-label", reveal ? "Hide password" : "Show password");
    passwordToggle.setAttribute("aria-pressed", String(reveal));
  });
  if (new URLSearchParams(window.location.search).get("mode") === "signup") setMode("signup");
  loginTab.addEventListener("click", () => setMode("login"));
  signupTab.addEventListener("click", () => setMode("signup"));
  form.addEventListener("submit", async event => {
    event.preventDefault();
    submit.disabled = true;
    setStatus("Please wait…");
    const email = document.getElementById("email").value.trim();
    const password = passwordInput.value;
    const displayName = document.getElementById("displayName").value.trim();
    try {
      if (mode === "signup") {
        const { data, error } = await client.auth.signUp({
          email, password,
          options: { data: { display_name: displayName }, emailRedirectTo: new URL("../portal/", window.location.href).href }
        });
        if (error) throw error;
        if (!data.session) {
          setStatus("Registration received. Check your email to confirm your address, then sign in.");
          return;
        }
      } else {
        const { error } = await client.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
      const { data: sessionData } = await client.auth.getSession();
      if (!sessionData.session) {
        setStatus("Sign-in is not complete yet. Check your email confirmation if requested.");
        return;
      }
      const { error: profileError } = await client.rpc("worldserva_bootstrap_member");
      if (profileError) throw profileError;
      window.location.assign("../portal/");
    } catch (error) {
      setStatus(error?.message || "Unable to complete account access. Please try again.");
    } finally {
      submit.disabled = false;
    }
  });
  client.auth.getSession().then(async ({ data, error }) => {
    if (error || !data.session) return;
    const { error: profileError } = await client.rpc("worldserva_bootstrap_member");
    if (!profileError) window.location.assign("../portal/");
    else setStatus("Your account is signed in, but profile setup needs attention: " + profileError.message);
  });
})();