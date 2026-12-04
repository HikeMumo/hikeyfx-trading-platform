(() => {
 const cfg=window.WORLDSERVA_SUPABASE_CONFIG||{},$=id=>document.getElementById(id),esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const say=(m,e=false)=>{$("jobStatus").textContent=m;$("jobStatus").classList.toggle("error",e);};
 if(!window.supabase||!cfg.url||!cfg.publishableKey){$("jobs").textContent="Jobs service is not configured.";return;}
 const db=window.supabase.createClient(cfg.url,cfg.publishableKey,{auth:{persistSession:true,autoRefreshToken:true}});
 let user=null,allJobs=[],myJobIds=new Set();
 async function loadJobs(){
  const {data,error}=await db.from("job_posts").select("id,company_name,title,description,location_text,work_mode,employment_type,application_url,deadline,created_at").eq("status","published").order("created_at",{ascending:false}).limit(100);
  if(error){$("jobs").textContent="Could not load jobs: "+error.message;return;}allJobs=data||[];renderJobs();
 }
 function renderJobs(){
  const q=$("search").value.trim().toLowerCase(),rows=allJobs.filter(x=>[x.company_name,x.title,x.description,x.location_text,x.work_mode,x.employment_type].join(" ").toLowerCase().includes(q));
  $("jobs").innerHTML=rows.length?rows.map(x=>'<article class="job"><h3>'+esc(x.title)+'</h3><div class="meta">'+esc(x.company_name)+' · '+esc(x.location_text)+' · '+esc(x.work_mode)+' · '+esc(x.employment_type.replace("_"," "))+(x.deadline?' · Deadline '+esc(x.deadline):'')+'</div><p>'+esc(x.description)+'</p>'+(x.application_url?'<p><a href="'+esc(x.application_url)+'" target="_blank" rel="noopener noreferrer">Employer application page</a></p>':'')+(user&&!myJobIds.has(x.id)?'<form class="apply" data-id="'+x.id+'"><label>Application message</label><textarea name="cover" minlength="20" maxlength="3000" required placeholder="Explain your relevant experience and interest (20–3000 characters)"></textarea><label>CV or portfolio link (optional, HTTPS)</label><input name="cv" type="url" placeholder="https://…"><button class="btn" type="submit">Apply for this job</button><span class="status"></span></form>':!user?'<p><a href="../auth/">Sign in to apply</a></p>':'')+'</article>').join(""):'<p class="empty">No published jobs match your search yet.</p>';
  $("jobs").querySelectorAll(".apply").forEach(form=>form.addEventListener("submit",async e=>{e.preventDefault();const b=form.querySelector("button"),s=form.querySelector(".status");b.disabled=true;s.textContent="Sending application…";const cv=form.elements.cv.value.trim()||null;const {error}=await db.rpc("worldserva_apply_job",{p_job_id:form.dataset.id,p_cover_message:form.elements.cover.value.trim(),p_cv_url:cv});if(error){s.textContent=error.message;b.disabled=false;return;}s.textContent="Application submitted privately to the employer.";form.reset();await loadMyJobs();await loadMyApplications();}));
 }
 async function loadMyApplications(){
  const target=$("myApplications");if(!user){target.innerHTML='<a href="../auth/">Sign in to track your applications.</a>';return;}
  const {data,error}=await db.from("job_applications").select("id,status,cover_message,cv_url,created_at,job_posts(title,company_name,location_text,employer_id)").eq("applicant_id",user.id).order("created_at",{ascending:false}).limit(100);
  if(error){target.textContent="Could not load your applications: "+error.message;return;}
  const rows=data||[];if(!rows.length){target.textContent="You have not applied to any vacancies yet.";return;}
  const labels={received:"Received",reviewing:"Reviewing",shortlisted:"Shortlisted",declined:"Declined"};
  target.innerHTML=rows.map(a=>{const job=Array.isArray(a.job_posts)?(a.job_posts[0]||{}):(a.job_posts||{});return '<article class="job"><h3>'+esc(job.title||"Job vacancy")+'</h3><p class="meta">'+esc(job.company_name||"Employer")+' · '+esc(job.location_text||"Location not listed")+' · '+esc(labels[a.status]||a.status)+'</p><p>'+esc(a.cover_message)+'</p><p class="meta">Applied '+esc(new Date(a.created_at).toLocaleString())+'</p>'+(a.cv_url?'<a href="'+esc(a.cv_url)+'" target="_blank" rel="noopener noreferrer">Open your CV / portfolio</a>':'')+(job.employer_id?'<p><a href="../inbox/?user='+encodeURIComponent(job.employer_id)+'">Message employer</a></p>':'')+'</article>';}).join("");
 }
 async function loadMyJobs(){
  if(!user){$("myJobs").innerHTML='<a href="../auth/">Sign in to manage vacancies.</a>';return;}
  const {data,error}=await db.from("job_posts").select("id,title,status,created_at").eq("employer_id",user.id).order("created_at",{ascending:false});
  if(error){$("myJobs").textContent=error.message;return;}
  myJobIds=new Set((data||[]).map(x=>x.id));renderJobs();if(!data?.length){$("myJobs").textContent="You have not posted any vacancies.";return;}
  const apps=await Promise.all(data.map(async job=>{const {data:a}=await db.from("job_applications").select("id,applicant_id,cover_message,cv_url,status,created_at").eq("job_id",job.id).order("created_at",{ascending:false});return {...job,applications:a||[]};}));
  $("myJobs").innerHTML=apps.map(job=>'<article class="job"><b>'+esc(job.title)+'</b> · <span class="meta">'+esc(job.status)+'</span><p class="meta">'+job.applications.length+' application(s)</p>'+job.applications.map(a=>'<div style="padding:8px 0;border-top:1px solid #eee"><p class="meta">Applicant account: '+esc(a.applicant_id)+' · '+esc(new Date(a.created_at).toLocaleString())+'</p><p>'+esc(a.cover_message)+'</p><p class="meta">Application status <select class="application-status" data-id="'+esc(a.id)+'"><option value="received" '+(a.status==="received"?"selected":"")+' >Received</option><option value="reviewing" '+(a.status==="reviewing"?"selected":"")+' >Reviewing</option><option value="shortlisted" '+(a.status==="shortlisted"?"selected":"")+' >Shortlisted</option><option value="declined" '+(a.status==="declined"?"selected":"")+' >Declined</option></select></p>'+(a.cv_url?'<a href="'+esc(a.cv_url)+'" target="_blank" rel="noopener noreferrer">Open CV / portfolio</a>':'')+' <a href="../inbox/?user='+encodeURIComponent(a.applicant_id)+'">Message applicant</a></div>').join("")+'</article>').join("");

  $("myJobs").querySelectorAll(".application-status").forEach(select=>select.addEventListener("change",async()=>{select.disabled=true;const {error}=await db.from("job_applications").update({status:select.value}).eq("id",select.dataset.id);if(error){say(error.message,true);select.disabled=false;return;}say("Application status updated.");select.disabled=false;}));
 }
 $("search").addEventListener("input",renderJobs);
 $("jobForm").addEventListener("submit",async e=>{
  e.preventDefault();if(!user){location.href="../auth/";return;}
  const ext=$("external").value.trim()||null;if(ext){try{if(new URL(ext).protocol!=="https:")throw new Error();}catch(_){say("External application link must be a valid HTTPS URL.",true);return;}}
  const b=$("submitJob");b.disabled=true;say("Saving vacancy…");
  const {data,error}=await db.from("job_posts").insert({employer_id:user.id,company_name:$("company").value.trim(),title:$("title").value.trim(),description:$("description").value.trim(),location_text:$("location").value.trim(),work_mode:$("mode").value,employment_type:$("type").value,application_url:ext,deadline:$("deadline").value||null}).select("id").single();
  if(error){b.disabled=false;say(error.message,true);return;}
  const {error:submitError}=await db.rpc("worldserva_submit_job",{p_job_id:data.id});b.disabled=false;
  if(submitError){say("Vacancy saved as a draft but submission failed: "+submitError.message,true);await loadMyJobs();return;}
  e.target.reset();say("Vacancy submitted for operations review. It will appear publicly after approval.");await loadMyJobs();
 });
 (async()=>{const {data}=await db.auth.getSession();user=data.session?.user||null;await loadJobs();await loadMyJobs();await loadMyApplications();})();
})();