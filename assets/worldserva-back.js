(()=>{const communityTabs=[...document.querySelectorAll(".tabs button")].map(b=>(b.dataset.tab||b.textContent).trim().toLowerCase());if(["classes","spotlight","alliance","favourites"].every(label=>communityTabs.includes(label))){document.querySelectorAll("[data-ws-back],a.back,a.back-link,button.back-link,.mobile-back,#backButton").forEach(el=>{if(!el.closest(".composer,.comment-panel,.profile-screen,.camera-screen,[role=dialog]"))el.remove()});return;}if(document.querySelector("[data-ws-back]"))return;
const target=document.querySelector("main")||document.querySelector(".wrap")||document.body;
let back=target.querySelector(":scope > a.back, :scope > .back-link, :scope > button.back-link, :scope > .mobile-back, :scope > #backButton");
if(!back)back=document.querySelector("a.back, a.back-link, button.back-link, .mobile-back, #backButton");
if(!back){back=document.createElement("a");back.href="../portal/";}
back.textContent="← Back";back.setAttribute("data-ws-back","1");back.setAttribute("aria-label","Back");
back.style.cssText="display:inline-block;position:static;float:none;clear:both;z-index:auto;margin:0 0 18px;padding:0;border:0;border-radius:0;background:transparent;color:#16834a;text-decoration:none;font:inherit;font-weight:600;box-shadow:none;transform:none";
if(back.tagName==="A"&&!back.getAttribute("href"))back.href="../portal/";
const dupes=[...document.querySelectorAll("a.back, a.back-link, button.back-link, .mobile-back, #backButton")].filter(el=>el!==back&&!el.closest(".composer,.comment-panel,.profile-screen,.camera-screen,[role=dialog]"));dupes.forEach(el=>el.remove());
target.prepend(back);back.addEventListener("click",e=>{if(history.length>1){e.preventDefault();history.back();}});
})();