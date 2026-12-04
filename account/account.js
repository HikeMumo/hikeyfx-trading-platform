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
  let user=null,currentAvatarUrl=null;
  async function load(){
    const {data,error}=await client.auth.getSession();
    if(error||!data.session){location.replace("../auth/");return;}
    user=data.session.user;
    $("email").textContent=user.email||"Email unavailable";
    $("accountId").textContent=user.id||"Unavailable";
    const metadata=user.user_metadata||{};
    const {data:publicProfile,error:publicProfileError}=await client.from("profiles").select("display_name,avatar_url").eq("id",user.id).maybeSingle();
    $("username").value=metadata.username||"";
    $("displayName").value=metadata.display_name||metadata.full_name||publicProfile?.display_name||"";
    $("bio").value=metadata.bio||"";
    $("pronouns").value=metadata.pronouns||"";
    $("location").value=metadata.location||"";
    $("website").value=metadata.website||"";
    const preferred=localStorage.getItem("worldserva_language")||metadata.preferred_language||"en";$("language").value=["en","sw","fr","ar","es"].includes(preferred)?preferred:"site";
    if(publicProfile?.avatar_url){currentAvatarUrl=publicProfile.avatar_url;$("avatarPreview").src=publicProfile.avatar_url;$("avatarPreview").style.display="block";}
  }
  $("profileForm").addEventListener("submit",async event=>{
    event.preventDefault();
    const username=$("username").value.trim().replace(/^@+/,"");
    const displayName=$("displayName").value.trim();
    const selectedLanguage=$("language").value,language=selectedLanguage==="site"?(localStorage.getItem("worldserva_language")||(user.user_metadata||{}).preferred_language||"en"):selectedLanguage;
    const bio=$("bio").value.trim(),pronouns=$("pronouns").value.trim();
    const locationValue=$("location").value.trim(),website=$("website").value.trim();
    if(displayName.length<2){setStatus("profileStatus","Enter a display name with at least 2 characters.",true);return;}
    if(username&&!/^[a-zA-Z0-9_.-]{2,40}$/.test(username)){setStatus("profileStatus","Username must be 2–40 characters using letters, numbers, dot, underscore or hyphen.",true);return;}
    if(website&&!/^https?:\/\//i.test(website)){setStatus("profileStatus","Website link must begin with http:// or https://.",true);return;}
    $("saveProfile").disabled=true;setStatus("profileStatus","Saving profile…");
    const {data,error}=await client.auth.updateUser({data:{
      ...(user.user_metadata||{}),username,display_name:displayName,bio,pronouns,
      location:locationValue,website,preferred_language:language
    }});
    if(error){setStatus("profileStatus",error.message,true);}
    else{user=data.user;const {data:publicRow,error:publicError}=await client.from("profiles").update({display_name:displayName}).eq("id",user.id).select("id").maybeSingle();if(publicError||!publicRow)setStatus("profileStatus","Account profile saved, but the public display name could not sync. "+(publicError?.message||"Profile row unavailable."),true);else{setStatus("profileStatus","Your profile details have been saved.");if(selectedLanguage!=="site"){const names={en:"English",sw:"Kiswahili",fr:"French",ar:"Arabic",es:"Spanish"};localStorage.setItem("worldserva_language",language);localStorage.setItem("worldserva_language_name",names[language]||language);window.setTimeout(()=>location.reload(),650);}}}
    $("saveProfile").disabled=false;
  });
  let avatarFile=null;
  $("avatarFile").addEventListener("change",()=>{avatarFile=$("avatarFile").files?.[0]||null;if(!avatarFile)return;if(!["image/jpeg","image/png","image/webp"].includes(avatarFile.type)||avatarFile.size>8*1024*1024){avatarFile=null;$("avatarFile").value="";setStatus("avatarStatus","Choose a JPG, PNG or WEBP image no larger than 8 MB.",true);return;}const preview=URL.createObjectURL(avatarFile);$("avatarPreview").src=preview;$("avatarPreview").style.display="block";setStatus("avatarStatus","Photo selected. Save to upload.");});
  function ownedAvatarPath(url){const marker="/storage/v1/object/public/worldserva-media/";const i=String(url||"").indexOf(marker);if(i<0)return null;try{const path=decodeURIComponent(url.slice(i+marker.length));return path.startsWith(user.id+"/avatars/")?path:null;}catch(e){return null;}}
  $("uploadAvatar").addEventListener("click",async()=>{if(!avatarFile){setStatus("avatarStatus","Choose a photo first.",true);return;}const button=$("uploadAvatar");button.disabled=true;setStatus("avatarStatus","Uploading profile photo…");const previous=currentAvatarUrl;const ext=avatarFile.type==="image/jpeg"?"jpg":avatarFile.type==="image/png"?"png":"webp";const path=user.id+"/avatars/"+Date.now()+"-"+Math.random().toString(36).slice(2)+"."+ext;try{const {error:uploadError}=await client.storage.from("worldserva-media").upload(path,avatarFile,{cacheControl:"3600",upsert:false,contentType:avatarFile.type});if(uploadError)throw uploadError;const url=client.storage.from("worldserva-media").getPublicUrl(path).data.publicUrl;const {data,error}=await client.from("profiles").update({avatar_url:url}).eq("id",user.id).select("id").maybeSingle();if(error||!data)throw new Error(error?.message||"Your public profile record was not found.");$("avatarPreview").src=url;currentAvatarUrl=url;avatarFile=null;$("avatarFile").value="";setStatus("avatarStatus","Profile photo saved and connected to your public member profile.");const oldPath=ownedAvatarPath(previous);if(oldPath&&oldPath!==path)await client.storage.from("worldserva-media").remove([oldPath]);}catch(error){setStatus("avatarStatus",error.message||"Profile photo upload failed.",true);}finally{button.disabled=false;}});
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
  $("deleteAccount").addEventListener("click",async()=>{
    const confirmed=window.confirm("Permanently delete your WORLDSERVA account? This cannot be undone.");
    if(!confirmed)return;
    const typed=window.prompt('Type DELETE to confirm permanent account deletion.');
    if(typed!=="DELETE"){setStatus("deleteAccountStatus","Deletion cancelled. Type DELETE exactly to confirm.",true);return;}
    const button=$("deleteAccount");button.disabled=true;setStatus("deleteAccountStatus","Deleting your account securely…");
    try{
      const {data:{session},error:sessionError}=await client.auth.getSession();
      if(sessionError||!session)throw new Error("Your session has expired. Please sign in again.");
      const {data,error}=await client.functions.invoke("worldserva-delete-account",{headers:{Authorization:"Bearer "+session.access_token},body:{confirm:"DELETE"}});
      if(error)throw error;
      if(!data?.ok)throw new Error(data?.error||"Account deletion could not be confirmed.");
      await client.auth.signOut();
      window.location.replace("../");
    }catch(error){setStatus("deleteAccountStatus","Account deletion failed: "+(error.message||"Please try again."),true);button.disabled=false;}
  });
  $("signOut").addEventListener("click",async()=>{
    $("signOut").disabled=true;setStatus("signOutStatus","Signing out…");
    const {error}=await client.auth.signOut();
    if(error){setStatus("signOutStatus",error.message,true);$("signOut").disabled=false;return;}
    location.replace("../auth/");
  });
  load().catch(error=>setStatus("profileStatus",error.message||"Unable to load account settings.",true));
})();