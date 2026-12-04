(() => {
 const cfg=window.WORLDSERVA_SUPABASE_CONFIG||{},$=id=>document.getElementById(id),esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const status=(m,e=false)=>{$("status").textContent=m;$("status").classList.toggle("error",e);};
 if(!window.supabase||!cfg.url||!cfg.publishableKey){status("Learning library connection is unavailable.",true);return;}
 const db=window.supabase.createClient(cfg.url,cfg.publishableKey,{auth:{persistSession:true,autoRefreshToken:true}});
 let user=null,resources=[],saved=new Set(),onlySaved=false;
 async function load(){
  const [r,b]=await Promise.all([db.from("learning_resources").select("id,author_id,title,description,topic,resource_url,created_at").order("created_at",{ascending:false}).limit(200),user?db.from("learning_bookmarks").select("resource_id").eq("user_id",user.id):Promise.resolve({data:[],error:null})]);
  if(r.error||b.error){status((r.error||b.error).message,true);return;}
  resources=r.data||[];saved=new Set((b.data||[]).map(x=>x.resource_id));render();
 }
 function render(){
  const q=$("filter").value.trim().toLowerCase();
  const rows=resources.filter(x=>(!onlySaved||saved.has(x.id))&&(!q||[x.title,x.description,x.topic].join(" ").toLowerCase().includes(q)));
  $("resources").innerHTML=rows.length?rows.map(x=>'<article class="resource"><div class="meta">'+esc(x.topic)+' · '+esc(new Date(x.created_at).toLocaleDateString())+'</div><h2><a href="'+esc(x.resource_url)+'" target="_blank" rel="noopener noreferrer">'+esc(x.title)+'</a></h2><p>'+esc(x.description)+'</p><div class="actions"><a href="'+esc(x.resource_url)+'" target="_blank" rel="noopener noreferrer">Open resource</a>'+(user?'<button class="btn save" data-id="'+x.id+'">'+(saved.has(x.id)?"Remove saved":"Save resource")+'</button>': '<a href="../auth/">Sign in to save</a>')+(user&&x.author_id===user.id?'<button class="btn delete" data-id="'+x.id+'">Delete</button>':'')+'</div></article>').join(""):'<p class="empty">No resources match this view yet.</p>';
  status(rows.length+' resource'+(rows.length===1?'':'s')+' shown.');
 }
 $("filter").addEventListener("input",render);
 $("savedOnly").addEventListener("click",()=>{if(!user){location.href="../auth/";return;}onlySaved=!onlySaved;$("savedOnly").textContent=onlySaved?"Show all":"My saved";render();});
 $("resourceForm").addEventListener("submit",async e=>{
  e.preventDefault();if(!user){location.href="../auth/";return;}
  let url;try{url=new URL($("url").value.trim());}catch(_){status("Enter a valid HTTPS URL.",true);return;}
  if(url.protocol!=="https:"){status("Only HTTPS resource links are accepted.",true);return;}
  $("submit").disabled=true;
  const {error}=await db.from("learning_resources").insert({author_id:user.id,title:$("title").value.trim(),topic:$("topic").value.trim(),description:$("description").value.trim(),resource_url:url.href});
  $("submit").disabled=false;if(error){status(error.message,true);return;}e.target.reset();await load();
 });
 $("resources").addEventListener("click",async e=>{
  const b=e.target.closest("button");if(!b)return;if(!user){location.href="../auth/";return;}b.disabled=true;
  let result;if(b.classList.contains("save"))result=saved.has(b.dataset.id)?await db.from("learning_bookmarks").delete().eq("user_id",user.id).eq("resource_id",b.dataset.id):await db.from("learning_bookmarks").insert({user_id:user.id,resource_id:b.dataset.id});
  else if(b.classList.contains("delete"))result=await db.from("learning_resources").delete().eq("id",b.dataset.id).eq("author_id",user.id);else return;
  if(result.error){status(result.error.message,true);b.disabled=false;return;}await load();
 });
 (async()=>{const {data}=await db.auth.getSession();user=data.session?.user||null;$("submit").textContent=user?"Share resource":"Sign in to share";$("formHint").textContent=user?"Shared resources are public; never submit private or copyrighted material without permission.":"Sign in to contribute resources.";await load();})();
})();