(() => {
  const config=window.WORLDSERVA_SUPABASE_CONFIG||{};
  const $=id=>document.getElementById(id);
  const setStatus=(id,message,error=false)=>{$(id).textContent=message;$(id).classList.toggle("error",error);};
  if(!window.supabase||!config.url||!config.publishableKey){
    setStatus("profileStatus","Account configuration is unavailable.",true);
    $("saveProfile").disabled=true;$("savePassword").disabled=true;return;
  }
  const client=window.supabase.createClient(config.url,config.publishableKey,{
    auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}
  });
  let user=null;
  async function load(){
    const {data,error}=await client.auth.getSession();
    if(error||!data.session){location.replace("../auth/");return;}
    user=data.session.user;
    $("email").textContent=user.email||"Email unavailable";
    $("displayName").value=user.user_metadata?.display_name||user.user_metadata?.full_name||"";
    const language=user.user_metadata?.preferred_language||"en";
    $("language").value=["en","sw","fr","ar","es"].includes(language)?language:"en";
  }
  $("profileForm").addEventListener("submit",async event=>{
    event.preventDefault();
    const displayName=$("displayName").value.trim(),language=$("language").value;
    if(displayName.length<2){setStatus("profileStatus","Enter a display name with at least 2 characters.",true);return;}
    $("saveProfile").disabled=true;setStatus("profileStatus","Saving account details…");
    const {data,error}=await client.auth.updateUser({data:{
      ...(user.user_metadata||{}),display_name:displayName,preferred_language:language
    }});
    if(error){setStatus("profileStatus",error.message,true);}
    else{user=data.user;setStatus("profileStatus","Your account details have been updated.");}
    $("saveProfile").disabled=false;
  });
  $("passwordForm").addEventListener("submit",async event=>{
    event.preventDefault();
    const password=$("newPassword").value,confirmation=$("confirmPassword").value;
    if(password.length<8){setStatus("passwordStatus","Use at least 8 characters.",true);return;}
    if(password!==confirmation){setStatus("passwordStatus","The passwords do not match.",true);return;}
    $("savePassword").disabled=true;setStatus("passwordStatus","Updating password…");
    const {error}=await client.auth.updateUser({password});
    if(error){setStatus("passwordStatus",error.message,true);}
    else{$("passwordForm").reset();setStatus("passwordStatus","Password updated successfully.");}
    $("savePassword").disabled=false;
  });
  $("signOut").addEventListener("click",async()=>{
    $("signOut").disabled=true;setStatus("signOutStatus","Signing out…");
    const {error}=await client.auth.signOut();
    if(error){setStatus("signOutStatus",error.message,true);$("signOut").disabled=false;return;}
    location.replace("../auth/");
  });
  load().catch(error=>setStatus("profileStatus",error.message||"Unable to load account settings.",true));
})();