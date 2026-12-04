(() => {
 const cfg=window.WORLDSERVA_SUPABASE_CONFIG||{},$=id=>document.getElementById(id);
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const say=(m,bad=false)=>{$("status").textContent=m;$("status").classList.toggle("error",bad);};
 if(!window.supabase||!cfg.url||!cfg.publishableKey){say("Social service is not configured.",true);return;}
 const db=window.supabase.createClient(cfg.url,cfg.publishableKey,{auth:{persistSession:true,autoRefreshToken:true}});
 let user=null,posts=[],stories=[],ads=[],likes=new Set(),following=new Set(),file=null;
 const bucket="worldserva-media",fmt=t=>new Date(t).toLocaleString();
 async function uploadMedia(f){
  if(!f)return {url:null,type:null};
  const allowed=/^(image\/(jpeg|png|webp|gif)|video\/(mp4|webm|quicktime))$/.test(f.type);
  if(!allowed)throw Error("Choose a JPG, PNG, WEBP, GIF, MP4, WEBM or MOV file.");
  if(f.size>100*1024*1024)throw Error("The maximum upload size is 100 MB.");
  const ext=(f.name.split(".").pop()||"bin").toLowerCase().replace(/[^a-z0-9]/g,"");
  const path=user.id+"/"+Date.now()+"-"+Math.random().toString(36).slice(2)+"."+ext;
  const {error}=await db.storage.from(bucket).upload(path,f,{cacheControl:"3600",upsert:false,contentType:f.type});
  if(error)throw error;
  return {url:db.storage.from(bucket).getPublicUrl(path).data.publicUrl,type:f.type.startsWith("video/")?"video":"image"};
 }
 function mediaMarkup(p){if(!p.media_url)return "";return p.media_type==="video"?'<video class="media" src="'+esc(p.media_url)+'" controls playsinline preload="metadata"></video>':'<img class="media" src="'+esc(p.media_url)+'" alt="Shared photo" loading="lazy">';}
 function renderStories(){
  const visible=stories.filter(s=>Date.now()-new Date(s.created_at).getTime()<86400000);
  $("stories").innerHTML='<div class="story" id="addStory"><div class="ring add-story">+</div>Your story</div>'+visible.map(s=>'<div class="story" data-story="'+s.id+'"><div class="ring">'+(s.media_type==="image"&&s.media_url?'<img src="'+esc(s.media_url)+'">':s.media_type==="video"?'▶':'T')+'</div>'+esc(s.author_id===user?.id?"Your story":"Member")+'</div>').join("");
 }
 function renderAd(a){return '<article class="ad"><small>Sponsored · '+esc(a.advertiser||"Advertiser")+'</small><h3>'+esc(a.title)+'</h3>'+(a.body?'<p>'+esc(a.body)+'</p>':'')+(a.media_url?'<img class="media" src="'+esc(a.media_url)+'" alt="Advertisement">':'')+(a.target_url?'<p><a href="'+esc(a.target_url)+'" target="_blank" rel="noopener">Learn more</a></p>':'')+'</article>';}
 function render(){
  renderStories();
  const chunks=[];
  posts.forEach((p,i)=>{
   const count=p.like_count||0,liked=likes.has(p.id),follow=following.has(p.author_id);
   chunks.push('<article class="post" data-post="'+p.id+'"><div class="post-head"><span><span class="author">'+(p.author_id===user?.id?"You":"WORLDSERVA member")+'</span> · '+esc(fmt(p.created_at))+'</span>'+(user&&p.author_id!==user.id?'<button class="follow" data-id="'+p.author_id+'">'+(follow?"Following":"Follow")+'</button>':'')+'</div>'+mediaMarkup(p)+'<p class="caption">'+esc(p.body)+'</p><div class="actions"><button class="like" data-id="'+p.id+'">'+(liked?"♥ Liked":"♡ Like")+' · '+count+'</button><button class="focus-comments" data-id="'+p.id+'">Comment</button><button class="share" data-id="'+p.id+'">Share</button></div><div class="comments" id="comments-'+p.id+'">'+(p.comments||[]).map(c=>'<p class="comment"><b>Member:</b> '+esc(c.body)+'</p>').join("")+(user?'<form class="comment-form" data-id="'+p.id+'"><input name="body" maxlength="1500" required placeholder="Write a comment…"><button type="submit">Send</button></form>':'')+'</div></article>');
   if((i+1)%4===0&&ads[(i+1)/4-1])chunks.push(renderAd(ads[(i+1)/4-1]));
  });
  $("feed").innerHTML=chunks.join("")||'<p class="empty">No posts yet. Be the first to share a photo, video or story.</p>';
 }
 async function load(){
  say("Loading feed…");
  const cutoff=new Date(Date.now()-86400000).toISOString();
  const [p,s,a]=await Promise.all([
   db.from("community_posts").select("id,author_id,body,media_url,media_type,post_kind,created_at").eq("visibility","public").eq("post_kind","post").order("created_at",{ascending:false}).limit(60),
   db.from("community_posts").select("id,author_id,body,media_url,media_type,post_kind,created_at").eq("visibility","public").eq("post_kind","story").gte("created_at",cutoff).order("created_at",{ascending:false}).limit(30),
   db.from("community_ads").select("id,title,body,media_url,target_url,advertiser").eq("active",true).limit(8)
  ]);
  if(p.error){say("Could not load feed: "+p.error.message,true);return;}
  posts=p.data||[];stories=s.data||[];ads=a.data||[];
  const ids=posts.map(x=>x.id),authorIds=[...new Set(posts.map(x=>x.author_id).filter(x=>x!==user?.id))];
  if(ids.length){const [l,c]=await Promise.all([db.from("community_likes").select("post_id,user_id").in("post_id",ids),db.from("community_comments").select("id,post_id,author_id,body,created_at").in("post_id",ids).order("created_at")]);
   if(!l.error){(l.data||[]).forEach(x=>{const p=posts.find(z=>z.id===x.post_id);if(p){p.like_count=(p.like_count||0)+1;if(user&&x.user_id===user.id)likes.add(p.id);}});}
   if(!c.error)(c.data||[]).forEach(x=>{const p=posts.find(z=>z.id===x.post_id);if(p){p.comments=p.comments||[];p.comments.push(x);}});
  }
  if(user&&authorIds.length){const {data}=await db.from("community_follows").select("followed_id").eq("follower_id",user.id).in("followed_id",authorIds);(data||[]).forEach(x=>following.add(x.followed_id));}
  render();say(posts.length+" posts · "+stories.length+" recent stories");
 }
 async function publish(kind){
  if(!user){location.href="../auth/";return;}
  const body=$("postBody").value.trim();if(!body){say("Add some text or a caption before publishing.",true);return;}
  $("publish").disabled=true;say("Uploading and publishing…");
  try{
   const uploaded=await uploadMedia(file);
   const {error}=await db.from("community_posts").insert({author_id:user.id,body,visibility:"public",media_url:uploaded.url,media_type:uploaded.type,post_kind:kind});
   if(error)throw error;
   $("postBody").value="";$("file").value="";$("fileName").textContent="";file=null;
   $("publish").disabled=false;say(kind==="story"?"Story published.":"Post published.");await load();
  }catch(e){$("publish").disabled=false;say(e.message||"Could not publish.",true);}
 }
 $("file").addEventListener("change",e=>{file=e.target.files?.[0]||null;$("fileName").textContent=file?file.name:"";});
 $("postForm").addEventListener("submit",e=>{e.preventDefault();publish("post");});
 $("newStory").addEventListener("click",()=>{if(!user){location.href="../auth/";return;}publish("story");});
 $("stories").addEventListener("click",e=>{if(e.target.closest("#addStory")){$("postBody").focus();return;}const item=e.target.closest("[data-story]");if(!item)return;const s=stories.find(x=>x.id===item.dataset.story);if(!s)return;$("storyTitle").textContent=s.author_id===user?.id?"Your story":"WORLDSERVA story";$("storyContent").innerHTML=(s.media_type==="video"?'<video class="modal-media" src="'+esc(s.media_url)+'" controls autoplay playsinline></video>':s.media_type==="image"?'<img class="modal-media" src="'+esc(s.media_url)+'">':'')+'<p>'+esc(s.body)+'</p><small>'+esc(fmt(s.created_at))+'</small>';$("storyModal").classList.add("open");});
 $("closeStory").addEventListener("click",()=>{$("storyModal").classList.remove("open");$("storyContent").innerHTML="";});
 $("feed").addEventListener("click",async e=>{
  const b=e.target.closest("button");if(!b)return;const id=b.dataset.id;
  if(b.classList.contains("focus-comments")){$("comments-"+id)?.scrollIntoView({behavior:"smooth",block:"center"});$("comments-"+id)?.querySelector("input")?.focus();return;}
  if(b.classList.contains("share")){const p=posts.find(x=>x.id===id),url=location.origin+location.pathname+"#"+id;try{if(navigator.share)await navigator.share({title:"WORLDSERVA post",text:p?.body||"See this post",url});else{await navigator.clipboard.writeText(url);say("Post link copied.");}}catch(err){if(err.name!=="AbortError")say("Could not share this post.",true);}return;}
  if(!user){location.href="../auth/";return;}
  b.disabled=true;
  if(b.classList.contains("like")){const already=likes.has(id),q=already?db.from("community_likes").delete().eq("post_id",id).eq("user_id",user.id):db.from("community_likes").insert({post_id:id,user_id:user.id});const {error}=await q;if(error)say(error.message,true);else{if(already)likes.delete(id);else likes.add(id);await load();}}
  if(b.classList.contains("follow")){const already=following.has(id),q=already?db.from("community_follows").delete().eq("follower_id",user.id).eq("followed_id",id):db.from("community_follows").insert({follower_id:user.id,followed_id:id});const {error}=await q;if(error)say(error.message,true);else{if(already)following.delete(id);else following.add(id);await load();}}
 });
 $("feed").addEventListener("submit",async e=>{const f=e.target.closest(".comment-form");if(!f)return;e.preventDefault();if(!user){location.href="../auth/";return;}const body=f.elements.body.value.trim();if(!body)return;const {error}=await db.from("community_comments").insert({post_id:f.dataset.id,author_id:user.id,body});if(error)say(error.message,true);else await load();});
 (async()=>{const {data,error}=await db.auth.getSession();if(error){say(error.message,true);return;}user=data.session?.user||null;$("sideUser").textContent=user?"Signed in as "+(user.email||"member"):"Sign in to follow and publish.";await load();})();
})();