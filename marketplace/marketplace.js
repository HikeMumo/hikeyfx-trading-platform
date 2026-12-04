(() => {
 const cfg=window.WORLDSERVA_SUPABASE_CONFIG||{},$=id=>document.getElementById(id),esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const say=(m,e=false)=>{$("productStatus").textContent=m;$("productStatus").classList.toggle("error",e);};
 if(!window.supabase||!cfg.url||!cfg.publishableKey){$("products").textContent="Marketplace is not configured.";return;}
 const db=window.supabase.createClient(cfg.url,cfg.publishableKey,{auth:{persistSession:true,autoRefreshToken:true}});
 let user=null,products=[],ownIds=new Set();
 async function load(){
  const [c,p]=await Promise.all([db.from("service_categories").select("id,name").eq("is_active",true).order("sort_order"),db.from("marketplace_products").select(user?"id,seller_id,title,description,category_id,product_type,condition,price_amount,currency,location_text,delivery_notes,image_url,created_at":"id,title,description,category_id,product_type,condition,price_amount,currency,location_text,delivery_notes,image_url,created_at").eq("status","published").order("created_at",{ascending:false}).limit(100)]);
  if(c.error){$("category").textContent=c.error.message;return;}
  $("category").innerHTML='<option value="">Choose category</option>'+c.data.map(x=>'<option value="'+x.id+'">'+esc(x.name)+'</option>').join("");
  if(p.error){$("products").textContent=p.error.message;return;}products=p.data||[];render();
  await loadMine();
 }
 function render(){
  const q=$("search").value.trim().toLowerCase(),rows=products.filter(x=>[x.title,x.description,x.location_text,x.product_type,x.currency].join(" ").toLowerCase().includes(q));
  $("products").innerHTML=rows.length?rows.map(x=>'<article class="product"><h3>'+esc(x.title)+'</h3><div class="meta">'+esc(x.product_type)+' · '+esc(x.condition)+' · '+esc(x.location_text)+'</div>'+(x.image_url?'<p><a href="'+esc(x.image_url)+'" target="_blank" rel="noopener noreferrer">View product image</a></p>':'')+'<p>'+esc(x.description)+'</p><p><b>'+esc(x.currency)+' '+esc(Number(x.price_amount).toFixed(2))+'</b></p><p class="meta">'+esc(x.delivery_notes)+'</p>'+(user&&!ownIds.has(x.id)?'<form class="enquiry" data-id="'+x.id+'"><label>Message seller</label><textarea name="message" minlength="10" maxlength="2000" required placeholder="Ask about availability, delivery or product details…"></textarea><button class="btn" type="submit">Contact seller</button><span class="status"></span></form>':'')+'</article>').join(""):'<p class="empty">No published products match your search yet.</p>';
  $("products").querySelectorAll(".enquiry").forEach(form=>form.addEventListener("submit",async e=>{e.preventDefault();const b=form.querySelector("button"),s=form.querySelector(".status");b.disabled=true;s.textContent="Sending…";const {error}=await db.rpc("worldserva_enquire_product",{p_product_id:form.dataset.id,p_message:form.elements.message.value.trim()});if(error){s.textContent=error.message;b.disabled=false;return;}s.textContent="Your enquiry was sent privately to the seller.";form.reset();}));
 }
 async function loadMine(){
  if(!user){$("myProducts").innerHTML='<a href="../auth/">Sign in to list products.</a>';return;}
  const {data,error}=await db.from("marketplace_products").select("id,title,status,created_at").eq("seller_id",user.id).order("created_at",{ascending:false});
  if(error){$("myProducts").textContent=error.message;return;}ownIds=new Set((data||[]).map(x=>x.id));render();
  if(!data?.length){$("myProducts").textContent="You have not submitted products yet.";return;}
  const details=await Promise.all(data.map(async p=>{const {data:q}=await db.from("product_enquiries").select("id,buyer_id,message,created_at,status").eq("product_id",p.id).order("created_at",{ascending:false});return {...p,enquiries:q||[]};}));
  $("myProducts").innerHTML=details.map(p=>'<article class="product"><b>'+esc(p.title)+'</b> · <span class="meta">'+esc(p.status)+'</span><p class="meta">'+p.enquiries.length+' buyer enquiry(s)</p>'+p.enquiries.map(q=>'<div class="enquiry"><p class="meta">Buyer account '+esc(q.buyer_id)+' · '+esc(q.status)+' · '+esc(new Date(q.created_at).toLocaleString())+'</p><p>'+esc(q.message)+'</p><a href="../inbox/?user='+encodeURIComponent(q.buyer_id)+'">Reply in Inbox</a></div>').join("")+'</article>').join("");
 }
 $("search").addEventListener("input",render);
 $("productForm").addEventListener("submit",async e=>{
  e.preventDefault();if(!user){location.href="../auth/";return;}
  const img=$("image").value.trim()||null;if(img){try{if(new URL(img).protocol!=="https:")throw new Error();}catch(_){say("Product image must be a valid HTTPS URL.",true);return;}}
  const currency=$("currency").value.trim().toUpperCase();if(!/^[A-Z]{3}$/.test(currency)){say("Enter a 3-letter currency code.",true);return;}
  const b=$("submitProduct");b.disabled=true;say("Saving product…");
  const {data,error}=await db.from("marketplace_products").insert({seller_id:user.id,title:$("title").value.trim(),description:$("description").value.trim(),category_id:Number($("category").value),product_type:$("kind").value,condition:$("condition").value,price_amount:Number($("price").value),currency,location_text:$("location").value.trim()||"Online",delivery_notes:$("delivery").value.trim(),image_url:img}).select("id").single();
  if(error){b.disabled=false;say(error.message,true);return;}
  const {error:submitError}=await db.rpc("worldserva_submit_product",{p_product_id:data.id});b.disabled=false;
  if(submitError){say("Product saved as a draft but submission failed: "+submitError.message,true);await loadMine();return;}
  e.target.reset();$("currency").value="KES";say("Product submitted for review. It will appear after approval.");await loadMine();
 });
 (async()=>{const {data}=await db.auth.getSession();user=data.session?.user||null;await load();})();
})();