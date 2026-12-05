(() => {
  "use strict";

  const config = window.WORLDSERVA_SUPABASE_CONFIG || {};
  const $ = id => document.getElementById(id);
  const status = $("status");
  const form = $("authForm");
  const submit = $("submitButton");
  const loginTab = $("loginTab");
  const signupTab = $("signupTab");
  const tabs = document.querySelector(".tabs");
  const nameField = $("nameField");
  const displayNameInput = $("displayName");
  const confirmField = $("confirmField");
  const confirmPasswordInput = $("confirmPassword");
  const passwordInput = $("password");
  const passwordToggle = $("passwordToggle");
  const confirmPasswordToggle = $("confirmPasswordToggle");
  const termsField = $("termsField");
  const termsAccepted = $("termsAccepted");
  const forgotPassword = $("forgotPassword");
  const heading = $("heading");
  const intro = $("intro");
  const emailInput = $("email");
  const otpPanel = $("otpVerification");
  const otpInput = $("emailOtp");
  const verifyOtpButton = $("verifyOtpButton");
  const resendOtpButton = $("resendOtpButton");
  const otpCountdown = $("otpCountdown");
  let pendingOtpEmail = "";
  let otpExpiresAt = 0;
  let otpCountdownInterval = null;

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
    mode = ["signup", "recovery"].includes(nextMode) ? nextMode : "login";
    const signup = mode === "signup";
    const recovery = mode === "recovery";
    const login = mode === "login";

    tabs.hidden = recovery;
    loginTab.classList.toggle("active", login);
    signupTab.classList.toggle("active", signup);
    loginTab.setAttribute("aria-selected", String(login));
    signupTab.setAttribute("aria-selected", String(signup));

    nameField.hidden = !signup;
    confirmField.hidden = !(signup || recovery);
    termsField.hidden = !signup;
    termsAccepted.required = signup;
    forgotPassword.hidden = !login;
    displayNameInput.required = signup;
    confirmPasswordInput.required = signup || recovery;
    passwordInput.autocomplete = signup || recovery ? "new-password" : "current-password";

    heading.textContent = signup ? "Create your account" : recovery ? "Reset your password" : "Welcome back";
    intro.textContent = signup
      ? "Create your WORLDSERVA account to get started."
      : recovery
        ? "Choose a new password for your WORLDSERVA account."
        : "Sign in to your WORLDSERVA workspace.";
    submit.textContent = signup ? "Create account" : recovery ? "Update password" : "Sign in";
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

  // Authentication itself is sufficient to open the member workspace.
  // The workspace currently loads member data directly and handles unavailable
  // marketplace tables gracefully; a missing bootstrap RPC must not block login.
  const bootstrapMember = async () => {
    const { error } = await client.rpc("worldserva_bootstrap_member");
    if (error) {
      // Do not block an authenticated member from entering the app when optional
      // profile bootstrap is unavailable; page-level data loading handles it.
      setStatus("Signed in. Some profile data may finish loading after the workspace opens.", "info");
      return false;
    }
    return true;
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
    passwordToggle.innerHTML = reveal
      ? '<svg class="password-eye" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8"/><path d="M9.9 5.2A10.8 10.8 0 0112 5c6.4 0 10 7 10 7a17 17 0 01-3.1 3.9M6.2 6.2C3.5 8 2 12 2 12s3.6 7 10 7c1.2 0 2.3-.2 3.3-.6"/></svg>'
      : '<svg class="password-eye" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
  });

  confirmPasswordToggle.addEventListener("click", () => {
    const reveal = confirmPasswordInput.type === "password";
    confirmPasswordInput.type = reveal ? "text" : "password";
    confirmPasswordToggle.setAttribute("aria-label", reveal ? "Hide confirmation password" : "Show confirmation password");
    confirmPasswordToggle.setAttribute("aria-pressed", String(reveal));
    confirmPasswordToggle.innerHTML = reveal
      ? '<svg class="password-eye" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8"/><path d="M9.9 5.2A10.8 10.8 0 0112 5c6.4 0 10 7 10 7a17 17 0 01-3.1 3.9M6.2 6.2C3.5 8 2 12 2 12s3.6 7 10 7c1.2 0 2.3-.2 3.3-.6"/></svg>'
      : '<svg class="password-eye" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
  });

  loginTab.addEventListener("click", () => setMode("login"));
  signupTab.addEventListener("click", () => setMode("signup"));

  forgotPassword.addEventListener("click", async () => {
    const email = emailInput.value.trim().toLowerCase();
    if (!emailInput.checkValidity() || !email) {
      emailInput.focus();
      setStatus("Enter your email address first, then choose Forgot password.", "error");
      return;
    }

    forgotPassword.disabled = true;
    setStatus("Sending password reset instructions…");
    try {
      const { error } = await client.auth.resetPasswordForEmail(email, {
        redirectTo: "https://worldwide-serva.onrender.com/auth/"
      });
      if (error) throw error;
      setStatus("If an account exists for this email, password reset instructions have been sent.", "success");
    } catch (error) {
      setStatus(friendlyError(error), "error");
    } finally {
      forgotPassword.disabled = false;
    }
  });

  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const queryParams = new URLSearchParams(window.location.search);
  if (queryParams.get("error") === "email_not_confirmed") {
    setStatus("Please confirm your email address using the link we sent before signing in.", "error");
  }
  const isRecoveryLink = hashParams.get("type") === "recovery" || queryParams.get("type") === "recovery";
  if (isRecoveryLink) setMode("recovery");
  else if (queryParams.get("mode") === "signup") setMode("signup");

  const startOtpCountdown = () => {
    otpExpiresAt = Date.now() + 5 * 60_000;
    resendOtpButton.disabled = true;
    if (otpCountdownInterval) clearInterval(otpCountdownInterval);
    const updateCountdown = () => {
      const remaining = Math.max(0, otpExpiresAt - Date.now());
      const seconds = Math.ceil(remaining / 1000);
      const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
      const ss = String(seconds % 60).padStart(2, "0");
      otpCountdown.textContent = remaining > 0 ? "OTP expires in " + mm + ":" + ss : "OTP expired. Request a new code.";
      otpCountdown.dataset.expired = String(remaining <= 0);
      resendOtpButton.disabled = remaining > 0;
      resendOtpButton.textContent = remaining > 0 ? "Resend code (" + ss + "s)" : "Resend code";
      if (remaining <= 0 && otpCountdownInterval) { clearInterval(otpCountdownInterval); otpCountdownInterval = null; }
    };
    updateCountdown();
    otpCountdownInterval = setInterval(updateCountdown, 250);
  };

  const verifyEmailOtp = async (resend = false) => {
    const token = otpInput.value.trim();
    if (!pendingOtpEmail) { setStatus("Please create your account again to request a verification code.", "error"); return; }
    if (!resend && !/^\d{6}$/.test(token)) { otpInput.focus(); setStatus("Enter the 6-digit code from your email.", "error"); return; }
    verifyOtpButton.disabled = true; resendOtpButton.disabled = true;
    setStatus(resend ? "Sending a new verification code…" : "Verifying your email code…");
    try {
      if (resend) {
        const { error } = await client.auth.resend({ type: "signup", email: pendingOtpEmail });
        if (error) throw error;
        otpInput.value = "";
        startOtpCountdown();
        setStatus("A new one-time code has been sent immediately to " + pendingOtpEmail + ".", "success");
      } else {
        const { data, error } = await client.auth.verifyOtp({ email: pendingOtpEmail, token, type: "signup" });
        if (error) throw error;
        if (!data.session) throw new Error("Email verified, but sign-in session was not created. Please sign in.");
        await bootstrapMember();
        setStatus("Email verified. Opening your WORLDSERVA workspace…", "success");
        window.location.assign("../community/");
      }
    } catch (error) { setStatus(friendlyError(error), "error"); }
    finally { verifyOtpButton.disabled = false; resendOtpButton.disabled = false; }
  };
  verifyOtpButton.addEventListener("click", () => verifyEmailOtp(false));
  resendOtpButton.addEventListener("click", () => verifyEmailOtp(true));
  otpInput.addEventListener("keydown", event => { if (event.key === "Enter") { event.preventDefault(); verifyEmailOtp(false); } });

  form.addEventListener("submit", async event => {
    event.preventDefault();
    setStatus("");

    const email = emailInput.value.trim().toLowerCase();
    const password = passwordInput.value;
    const displayName = displayNameInput.value.trim();

    if (mode !== "recovery" && !emailInput.checkValidity()) {
      emailInput.focus();
      setStatus("Enter a valid email address.", "error");
      return;
    }
    if (password.length < 8) {
      passwordInput.focus();
      setStatus("Your password must contain at least 8 characters.", "error");
      return;
    }
    if (mode === "signup" && !termsAccepted.checked) {
      termsAccepted.focus();
      setStatus("Please agree to the Terms of Service and Privacy Policy to create an account.", "error");
      return;
    }
    if (mode === "signup" && !displayName) {
      displayNameInput.focus();
      setStatus("Enter your full name to create an account.", "error");
      return;
    }
    if ((mode === "signup" || mode === "recovery") && password !== confirmPasswordInput.value) {
      confirmPasswordInput.focus();
      setStatus("Passwords do not match. Please check them.", "error");
      return;
    }

    setBusy(true);
    setStatus(mode === "signup" ? "Creating your account…" : mode === "recovery" ? "Updating your password…" : "Signing you in…");

    try {
      if (mode === "recovery") {
        const { error } = await client.auth.updateUser({ password });
        if (error) throw error;
        form.reset();
        window.history.replaceState(null, "", window.location.pathname);
        setMode("login");
        setStatus("Your password has been updated. Sign in with your new password.", "success");
        return;
      }

      if (mode === "signup") {
        const { data, error } = await client.auth.signUp({
          email,
          password,
          options: {
            data: { display_name: displayName },
            emailRedirectTo: "https://worldwide-serva.onrender.com/community/"
          }
        });
        if (error) throw error;

        if (!data.session) {
          pendingOtpEmail = email;
          otpPanel.hidden = false;
          form.hidden = true;
          tabs.hidden = true;
          otpInput.value = "";
          startOtpCountdown();
          otpInput.focus();
          setStatus("A one-time verification code has been sent immediately to " + email + ". Enter it below.", "success");
          return;
        }
      } else {
        const { data: signInData, error } = await client.auth.signInWithPassword({ email, password });
        if (error) throw error;
        const signedInUser = signInData?.user;
        if (signedInUser && !(signedInUser.email_confirmed_at || signedInUser.confirmed_at)) {
          await client.auth.signOut();
          throw new Error("email not confirmed");
        }
      }

      const { data: sessionData, error: sessionError } = await client.auth.getSession();
      if (sessionError) throw sessionError;
      if (!sessionData.session) {
        setStatus("Your session isn't ready yet. Please sign in again.", "error");
        return;
      }

      await bootstrapMember();
      setStatus("Signed in successfully. Opening your workspace…", "success");
      window.location.assign("../community/");
    } catch (error) {
      setStatus(friendlyError(error), "error");
    } finally {
      setBusy(false);
    }
  });

  client.auth.getSession().then(async ({ data, error }) => {
    // Do not auto-route an existing session away from the Create account tab; sign-up must never sign out or mimic deletion.
    if (error || !data.session || isRecoveryLink || mode === "signup" || queryParams.get("mode") === "signup") return;
    try {
      await bootstrapMember();
      window.location.assign("../community/");
    } catch (setupError) {
      setStatus(setupError.message, "error");
    }
  });
})();