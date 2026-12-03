(() => {
  "use strict";

  const config = window.WORLDSERVA_SUPABASE_CONFIG || {};
  const status = document.getElementById("status");
  const form = document.getElementById("authForm");
  const submit = document.getElementById("submitButton");
  const loginTab = document.getElementById("loginTab");
  const signupTab = document.getElementById("signupTab");
  const nameField = document.getElementById("nameField");
  const displayNameInput = document.getElementById("displayName");
  const confirmField = document.getElementById("confirmField");
  const confirmPasswordInput = document.getElementById("confirmPassword");
  const passwordInput = document.getElementById("password");
  const passwordToggle = document.getElementById("passwordToggle");
  const heading = document.getElementById("heading");
  const intro = document.getElementById("intro");
  const emailInput = document.getElementById("email");

  let mode = "login";
  let client = null;

  const setStatus = (message, kind = "info") => {
    status.textContent = message;
    status.dataset.kind = kind;
  };

  const setBusy = busy => {
    submit.disabled = busy;
    submit.setAttribute("aria-busy", String(busy));
  };

  const setMode = nextMode => {
    mode = nextMode === "signup" ? "signup" : "login";
    const signup = mode === "signup";

    loginTab.classList.toggle("active", !signup);
    signupTab.classList.toggle("active", signup);
    loginTab.setAttribute("aria-selected", String(!signup));
    signupTab.setAttribute("aria-selected", String(signup));

    nameField.hidden = !signup;
    confirmField.hidden = !signup;
    displayNameInput.required = signup;
    confirmPasswordInput.required = signup;
    passwordInput.autocomplete = signup ? "new-password" : "current-password";

    heading.textContent = signup ? "Create your account" : "Welcome back";
    intro.textContent = signup
      ? "Create your WORLDSERVA account to get started."
      : "Sign in to your WORLDSERVA workspace.";
    submit.textContent = signup ? "Create account" : "Sign in";
    setStatus("");
  };

  const friendlyError = error => {
    const message = String(error?.message || "").toLowerCase();
    if (message.includes("invalid login credentials")) return "Email or password is incorrect. Please try again.";
    if (message.includes("email not confirmed")) return "Please confirm your email address before signing in.";
    if (message.includes("already registered") || message.includes("already been registered")) return "An account with this email already exists. Try signing in.";
    if (message.includes("password") && (message.includes("weak") || message.includes("characters"))) return "Choose a stronger password with at least 8 characters.";
    if (message.includes("rate limit") || message.includes("too many requests")) return "Too many attempts. Please wait a little and try again.";
    if (message.includes("failed to fetch") || message.includes("network")) return "Connection problem. Check your internet connection and try again.";
    return error?.message || "We couldn't complete account access. Please try again.";
  };

  const bootstrapMember = async () => {
    const { error } = await client.rpc("worldserva_bootstrap_member");
    if (error) {
      throw new Error("Your account is authenticated, but workspace setup is not ready yet. Please try again later.");
    }
  };

  if (!window.supabase || !config.url || !config.publishableKey ||
      config.url.includes("YOUR-PROJECT-REF") || config.publishableKey.includes("YOUR_SUPABASE")) {
    setStatus("Supabase account connection is not configured yet. The interface is ready for that setup.", "info");
    setBusy(true);
    return;
  }

  client = window.supabase.createClient(config.url, config.publishableKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true
    }
  });

  passwordToggle.addEventListener("click", () => {
    const reveal = passwordInput.type === "password";
    passwordInput.type = reveal ? "text" : "password";
    passwordToggle.setAttribute("aria-label", reveal ? "Hide password" : "Show password");
    passwordToggle.setAttribute("aria-pressed", String(reveal));
  });

  loginTab.addEventListener("click", () => setMode("login"));
  signupTab.addEventListener("click", () => setMode("signup"));
  if (new URLSearchParams(window.location.search).get("mode") === "signup") {
    setMode("signup");
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();
    setStatus("");

    const email = emailInput.value.trim().toLowerCase();
    const password = passwordInput.value;
    const displayName = displayNameInput.value.trim();

    if (!emailInput.checkValidity()) {
      emailInput.focus();
      setStatus("Enter a valid email address.", "error");
      return;
    }
    if (password.length < 8) {
      passwordInput.focus();
      setStatus("Your password must contain at least 8 characters.", "error");
      return;
    }
    if (mode === "signup" && !displayName) {
      displayNameInput.focus();
      setStatus("Enter your full name to create an account.", "error");
      return;
    }
    if (mode === "signup" && password !== confirmPasswordInput.value) {
      confirmPasswordInput.focus();
      setStatus("The passwords do not match. Please check them.", "error");
      return;
    }

    setBusy(true);
    setStatus(mode === "signup" ? "Creating your account…" : "Signing you in…");

    try {
      if (mode === "signup") {
        const { data, error } = await client.auth.signUp({
          email,
          password,
          options: {
            data: { display_name: displayName },
            emailRedirectTo: new URL("../portal/", window.location.href).href
          }
        });
        if (error) throw error;

        if (!data.session) {
          setStatus("Account request received. Check your email for a confirmation link, then sign in.", "success");
          form.reset();
          setMode("login");
          return;
        }
      } else {
        const { error } = await client.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }

      const { data: sessionData, error: sessionError } = await client.auth.getSession();
      if (sessionError) throw sessionError;
      if (!sessionData.session) {
        setStatus("Your session isn't ready yet. Please sign in again.", "error");
        return;
      }

      await bootstrapMember();
      setStatus("Signed in successfully. Opening your workspace…", "success");
      window.location.assign("../portal/");
    } catch (error) {
      setStatus(friendlyError(error), "error");
    } finally {
      setBusy(false);
    }
  });

  client.auth.getSession().then(async ({ data, error }) => {
    if (error || !data.session) return;
    try {
      await bootstrapMember();
      window.location.assign("../portal/");
    } catch (setupError) {
      setStatus(setupError.message, "error");
    }
  });
})();