import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const root = new URL("../../", import.meta.url);
const read = path => readFile(new URL(path, root), "utf8");
const parse = (source, name) => assert.doesNotThrow(() => new vm.Script(source, { filename: name }));

test("WORLDSERVA public homepage exposes account access and six service categories", async () => {
  const html = await read("index.html");
  assert.match(html, /WORLDSERVA/);
  assert.match(html, /id="homeSearch"/);
  assert.match(html, /id="wsAiLaunch"[\s\S]*?ws-ai-launch-mark/);
  assert.match(html, /id="wsAiMic"[\s\S]*?<svg/);
  assert.match(html, /#wsAiMic svg,#wsAiLaunch \.ws-ai-launch-mark/);
  assert.match(html, /action="\.\/services\/" method="get"/);
  assert.match(html, /href="\.\/auth\/"/);
  assert.match(html, /href="\.\/auth\/\?mode=signup"/);
  assert.equal((html.match(/class="category"/g) || []).length, 6);
  assert.doesNotMatch(html, /HikeyFX/i);
});

test("homepage and language selector inline scripts parse", async () => {
  for (const path of ["index.html", "language/index.html"]) {
    const html = await read(path);
    const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
      .filter(match => !/\bsrc\s*=/.test(match[1]) && match[2].trim());
    assert.ok(scripts.length > 0, `${path} should contain its expected inline script`);
    scripts.forEach((match, index) => parse(match[2], `${path}-inline-${index + 1}.js`));
  }
});

test("Services directory is numbered and searchable; member workspace opens the feed", async () => {
  const directory = await read("services/index.html");
  const portal = await read("portal/index.html");
  assert.match(directory, /<h1>Services<\/h1>/);
  assert.match(directory, /id="serviceSearch"/);
  assert.match(directory, /1\. Everyday services/);
  assert.equal((directory.match(/<li>/g) || []).length, 53);
  assert.doesNotMatch(directory, /Planned/i);
  await assert.rejects(read("services/services.js"), { code: "ENOENT" });
  assert.match(portal, /iframe src="\.\.\/community\//);
  assert.match(portal, /href="\.\.\/services\/">Services/);
  assert.match(portal, /href="\.\.\/service-market\/">Find services/);
  assert.match(portal, /href="\.\.\/requests\/">My requests/);
  const inline = [...directory.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter(match => !/\bsrc\s*=/.test(match[1]) && match[2].trim());
  inline.forEach((match, index) => parse(match[2], `services-directory-inline-${index + 1}.js`));
});

test("Account access JavaScript parses and routes confirmed members to Community", async () => {
  const auth = await read("auth/auth.js");
  const member = await read("portal/member.js");
  parse(auth, "auth/auth.js");
  parse(member, "portal/member.js");
  assert.match(auth, /emailRedirectTo: "https:\/\/worldwide-serva\.onrender\.com\/community\//);
  assert.match(auth, /window\.location\.assign\("\.\.\/community\/"\)/);
  assert.match(auth, /signedInUser\.email_confirmed_at \|\| signedInUser\.confirmed_at/);
  assert.match(auth, /Please confirm your email address using the link we sent before signing in/);
  assert.match(member, /user\.email_confirmed_at \|\| user\.confirmed_at/);
  assert.match(member, /\.\.\/auth\/\?error=email_not_confirmed/);
  assert.match(auth, /const bootstrapMember = async \(\) => \{\s*const \{ error \} = await client\.rpc\("worldserva_bootstrap_member"\);\s*if \(error\) throw error;\s*\};/);
  assert.doesNotMatch(auth, /hikeyfx_bootstrap_member/);
  assert.match(member, /client\.auth\.getSession\(\)/);
  assert.match(member, /client\.rpc\("worldserva_bootstrap_member"\)/);
  assert.match(member, /client\.auth\.signOut\(\)/);
});

test("WORLDSERVA sign-in, sign-up and password recovery interfaces are implemented", async () => {
  const html = await read("auth/index.html");
  const auth = await read("auth/auth.js");
  assert.match(html, /id="loginTab"/);
  assert.match(html, /id="signupTab"/);
  assert.match(html, /id="displayName"/);
  assert.match(html, /id="confirmPassword"/);
  assert.match(html, /id="forgotPassword"/);
  assert.match(auth, /client\.auth\.signInWithPassword/);
  assert.match(auth, /client\.auth\.signUp/);
  assert.match(auth, /client\.auth\.resetPasswordForEmail/);
  assert.match(auth, /client\.auth\.updateUser\(\{ password \}\)/);
  assert.match(auth, /Passwords do not match/);
  assert.doesNotMatch(html + auth, /HIKEYFX_SUPABASE_CONFIG|HikeyFX/i);
  parse(auth, "auth/auth.js");
});

test("legacy trading route redirects visitors to the WORLDSERVA homepage", async () => {
  const html = await read("trading/index.html");
  assert.match(html, /location\.replace\("\.\.\/"\)/);
  assert.match(html, /former trading workspace is no longer part of the main experience/);
  assert.doesNotMatch(html, /HikeyFX/i);
});

test("WORLDSERVA admin moderation interface and script parse", async () => {
  const html = await read("admin/index.html");
  const js = await read("admin/admin.js");
  assert.match(html, /Marketplace moderation/);
  assert.match(html, /admin.js/);
  assert.doesNotMatch(html, /HikeyFX/i);
  parse(js, "admin/admin.js");
  assert.match(js, /worldserva_moderation_queue/);
  assert.match(js, /worldserva_review_provider/);
  assert.match(js, /worldserva_review_listing/);
});

test("WORLDSERVA profile bootstrap does not provision legacy trading accounts", async () => {
  const migration = await read("supabase/migrations/0019_worldserva_member_bootstrap.sql");
  assert.match(migration, /worldserva_bootstrap_member/);
  assert.match(migration, /insert into public\.profiles/);
  assert.doesNotMatch(migration, /trading_accounts|demo_orders|ledger_entries|deposit|withdrawal/i);
  assert.match(migration, /grant execute on function public\.worldserva_bootstrap_member\(\) to authenticated/);
});

test("marketplace foundation seeds all 24 categories and protects publishing controls", async () => {
  const migration = await read("supabase/migrations/0020_worldserva_marketplace_foundation.sql");
  const categoryRows = migration.match(/\('([a-z-]+)','[^']+','[^']+','(?:everyday|business|money|knowledge|life|technology)',\d+\)/g) || [];
  assert.equal(categoryRows.length, 24);
  assert.match(migration, /create table public\.provider_profiles/);
  assert.match(migration, /create table public\.service_listings/);
  assert.match(migration, /status='published' and exists/);
  assert.match(migration, /status='approved'/);
  assert.match(migration, /worldserva_submit_provider_profile/);
  assert.match(migration, /worldserva_submit_service_listing/);
  assert.doesNotMatch(migration, /grant (?:insert|update)\s*\([^)]*\bstatus\b[^)]*\) on public\.(?:provider_profiles|service_listings) to authenticated/i);
  assert.match(migration, /revoke all on public\.service_categories, public\.provider_profiles, public\.service_listings from public, anon, authenticated/);
});

test("provider workspace scripts parse and expose provider onboarding flows", async () => {
  const html = await read("provider/index.html");
  const js = await read("provider/provider.js");
  assert.match(html, /WORLDSERVA/);
  assert.match(html, /Save provider profile/);
  assert.match(html, /Submit for review/);
  assert.match(html, /Save listing draft/);
  assert.match(html, /customer payments/);
  assert.doesNotMatch(html, /HikeyFX/i);
  parse(js, "provider/provider.js");
  assert.match(js, /provider_profiles/);
  assert.match(js, /service_listings/);
  assert.match(js, /worldserva_submit_provider_profile/);
  assert.match(js, /statusLabel/);
});

test("provider workspace lets approved providers submit listing drafts", async () => {
  const js = await read("provider/provider.js");
  assert.match(js, /worldserva_submit_service_listing/);
  assert.match(js, /Submit for review/);
  assert.match(js, /profile\.status==="approved"/);
});
test("WORLDSERVA moderation migration is admin-gated and audited", async () => {
  const sql = await read("supabase/migrations/0021_worldserva_moderation.sql");
  assert.match(sql, /admin_memberships/);
  assert.match(sql, /role in \('owner','operations'\)/);
  assert.match(sql, /worldserva_moderation_queue/);
  assert.match(sql, /worldserva_review_provider/);
  assert.match(sql, /worldserva_review_listing/);
  assert.match(sql, /insert into public\.audit_events/);
  assert.match(sql, /revoke all on function public\.worldserva_moderation_queue\(\) from public, anon/);
});

test("member workspace loads only published provider listings into live marketplace", async () => {
  const html = await read("portal/index.html");
  const js = await read("portal/member.js");
  assert.match(html, /id="liveListings"/);
  parse(js, "portal/member.js");
  assert.match(js, /\.eq\("status", "published"\)/);
  assert.match(js, /provider_profiles\(public_name\)/);
  assert.match(js, /service_categories\(name\)/);
});

test("Services directory stays a plain numbered search list and provider discovery is functional", async () => {
  const directory = await read("services/index.html");
  const market = await read("service-market/index.html");
  const marketJs = await read("service-market/service-market.js");
  assert.match(directory, /id="serviceSearch"/);
  assert.match(directory, /1\. Everyday services/);
  assert.equal((directory.match(/<li>/g) || []).length, 53);
  assert.doesNotMatch(directory, /Planned/i);
  const inline = [...directory.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter(match => !/\bsrc\s*=/.test(match[1]) && match[2].trim());
  inline.forEach((match, index) => parse(match[2], `services-directory-inline-${index + 1}.js`));
  assert.match(market, /id="search"/);
  assert.match(market, /id="category"/);
  assert.match(market, /id="listings"/);
  assert.match(marketJs, /\.eq\("status","published"\)/);
  assert.match(marketJs, /db\.rpc\("worldserva_create_service_request"/);
  parse(marketJs, "service-market/service-market.js");
});

test("public homepage links to the Services directory", async () => {
  const html = await read("index.html");
  assert.match(html, /href="\.\/services\/">Explore service listings/);
});

test("service requests migration enforces participant-only access and valid status transitions", async () => {
  const sql = await read("supabase/migrations/0022_worldserva_service_requests.sql");
  assert.match(sql, /create table public\.service_requests/);
  assert.match(sql, /create table public\.service_request_messages/);
  assert.match(sql, /customer_user_id=\(select auth\.uid\(\)\) or provider_user_id=\(select auth\.uid\(\)\)/);
  assert.match(sql, /worldserva_create_service_request/);
  assert.match(sql, /worldserva_update_service_request/);
  assert.match(sql, /Participants can send messages while request is active/);
  assert.match(sql, /insert into public\.audit_events/);
  assert.doesNotMatch(sql, /create table public\.(?:payments|wallets|payouts|escrow)/i);
});
test("live provider marketplace request form calls authenticated service-request RPC", async () => {
  const js = await read("service-market/service-market.js");
  parse(js, "service-market/service-market.js");
  assert.match(js, /worldserva_create_service_request/);
  assert.match(js, /Sign in to request this service/);
});
test("provider and customer workspaces parse and expose private request messaging", async () => {
  const provider = await read("provider/provider.js");
  const member = await read("portal/member.js");
  parse(provider, "provider/provider.js");
  parse(member, "portal/member.js");
  assert.match(provider, /service_request_messages/);
  assert.match(provider, /worldserva_update_service_request/);
  assert.match(member, /service_request_messages/);
  assert.match(member, /worldserva_update_service_request/);
});


test("WORLDSERVA account settings provide authenticated profile, language and password management", async () => {
  const html = await read("account/index.html");
  const js = await read("account/account.js");
  const portal = await read("portal/index.html");
  const provider = await read("provider/index.html");
  assert.match(html, /Account Settings/);
  assert.match(html, /Preferred language/);
  assert.match(html, /Kiswahili/);
  assert.match(html, /Change password/);
  assert.match(html, /signOut/);
  assert.match(portal, /href="\.\.\/account\/">Account settings/);
  assert.match(provider, /href="\.\.\/account\/">Account settings/);
  parse(js, "account/account.js");
  assert.match(js, /client\.auth\.updateUser\(\{data:/);
  assert.match(js, /preferred_language/);
  assert.match(js, /client\.auth\.updateUser\(\{password\}/);
  assert.match(js, /password!==confirmation/);
  assert.match(js, /client\.auth\.signOut\(\)/);
});

test("WORLDSERVA interactive page scripts parse and expose actual workflows", async () => {
  for (const path of ["community/community.js","jobs/jobs.js","marketplace/marketplace.js","help-desk/support.js","requests/requests.js"]) {
    parse(await read(path), path);
  }
  const inbox = await read("inbox/index.html");
  const assistant = await read("virtual-assistant/index.html");
  for (const [path, html] of [["inbox/index.html", inbox], ["virtual-assistant/index.html", assistant]]) {
    const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
      .filter(match => !/\bsrc\s*=/.test(match[1]) && match[2].trim());
    scripts.forEach((match, index) => parse(match[2], path + "-inline-" + (index + 1)));
  }
  assert.match((await read("jobs/jobs.js")), /application-status/);
  assert.match((await read("marketplace/marketplace.js")), /Reply in Inbox/);
  assert.match(inbox, /requestedUser/);
});