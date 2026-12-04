(() => {
 const cfg=window.WORLDSERVA_SUPABASE_CONFIG||{},$=id=>document.getElementById(id);
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const status=(m,e=false)=>{$("status").textContent=m;$("status").classList.toggle("error",e);};
 if(!window.supabase||!cfg.url||!cfg.publishableKey){status("Community connection is not configured.",true);return;}
 const db=window.supabase.createClient(cfg.url,cfg.publishableKey,{auth:{persistSession:true,autoRefreshToken:true}});
 let user=null,posts=[];
 const time=v=>new Date(v).toLocaleString();
 async function load(){
  const {data,error}=await db.from("community_posts").select("id,author_id,body,created_at").eq("visibility","public").order("created_at",{ascending:false}).limit(50);
  if(error){status("Could not load posts: "+error.message,true);return;}
  posts=data||[];
  const ids=posts.map(p=>p.id);
  let comments=[],likes=[];
  if(ids.length){const [c,l]=await Promise.all([db.from("community_comments").select("id,post_id,author_id,body,created_at").in("post_id",ids).order("created_at"),db.from("community_likes").select("post_id,user_id").in("post_id",ids)]);if(c.error||l.error){status((c.error||l.error).message,true);return;}comments=c.data||[];likes=l.data||[];}
  $("feed").innerHTML=posts.length?posts.map(p=>{
   const pc=comments.filter(c=>c.post_id===p.id),pl=likes.filter(l=>l.post_id===p.id),mine=!!user&&pl.some(l=>l.user_id===user.id);
   return '<article class="post" data-post="'+p.id+'"><div class="meta">WORLDSERVA member · '+esc(time(p.created_at))+(user&&p.author_id===user.id?' · <button class="btn delete-post" data-id="'+p.id+'">Delete</button>':'')+'</div><p class="body">'+esc(p.body)+'</p><div class="post-actions"><button class="like" data-id="'+p.id+'">'+(mine?'Unlike':'Like')+' · '+pl.length+'</button><span>'+pc.length+' comments</span></div><div class="comments">'+pc.map(c=>'<p class="comment"><b>Member:</b> '+esc(c.body)+' <small>'+esc(time(c.created_at))+'</small>'+(user&&c.author_id===user.id?' <button class="btn delete-comment" data-id="'+c.id+'">Delete</button>':'')+'</p>').join('')+(user?'<form class="comment-form" data-id="'+p.id+'"><textarea name="body" maxlength="1500" required placeholder="Write a comment…"></textarea><div class="actions"><span></span><button class="btn" type="submit">Comment</button></div></form>':'')+'</div></article>';
  }).join(""):'<p class="empty">No posts yet. Be the first to start a conversation.</p>';
  status(posts.length+' public post'+(posts.length===1?'':'s')+' loaded.');
 }
 $("postForm").addEventListener("submit",async e=>{
  e.preventDefault();if(!user){location.href="../auth/";return;}
  const body=$("postBody").value.trim();if(!body)return;
  $("publish").disabled=true;status("Publishing…");
  const {error}=await db.from("community_posts").insert({author_id:user.id,body,visibility:"public"});
  $("publish").disabled=false;if(error){status(error.message,true);return;}
  $("postBody").value="";await load();
 });
 $("feed").addEventListener("click",async e=>{
  const b=e.target.closest("button");if(!b)return;if(!user){location.href="../auth/";return;}
  b.disabled=true;let result;
  if(b.classList.contains("like")){const postId=b.dataset.id,post=posts.find(p=>p.id===postId);const {data}=await db.from("community_likes").select("post_id").eq("post_id",postId).eq("user_id",user.id).maybeSingle();result=data?await db.from("community_likes").delete().eq("post_id",postId).eq("user_id",user.id):await db.from("community_likes").insert({post_id:postId,user_id:user.id});}
  else if(b.classList.contains("delete-post"))result=await db.from("community_posts").delete().eq("id",b.dataset.id).eq("author_id",user.id);
  else if(b.classList.contains("delete-comment"))result=await db.from("community_comments").delete().eq("id",b.dataset.id).eq("author_id",user.id);
  else return;
  if(result?.error){status(result.error.message,true);b.disabled=false;return;}await load();
 });
 $("feed").addEventListener("submit",async e=>{
  const form=e.target.closest(".comment-form");if(!form)return;e.preventDefault();if(!user){location.href="../auth/";return;}
  const button=form.querySelector("button"),body=form.elements.body.value.trim();button.disabled=true;
  const {error}=await db.from("community_comments").insert({post_id:form.dataset.id,author_id:user.id,body});
  if(error){status(error.message,true);button.disabled=false;return;}await load();
 });
 (async()=>{const {data}=await db.auth.getSession();user=data.session?.user||null;$("publish").textContent=user?"Publish post":"Sign in to post";$("composeHint").textContent=user?"Posting publicly as a WORLDSERVA member.":"Sign in to publish and interact.";await load();})();
})();