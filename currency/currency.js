(() => {
 const $=id=>document.getElementById(id),currencies=["KES","USD","EUR","GBP","UGX","TZS","NGN","ZAR","INR","JPY","CNY","AED","CAD","AUD","CHF","GHS","RWF","ETB"];
 for(const id of ["base","quote"]){$(id).innerHTML=currencies.map(c=>'<option value="'+c+'">'+c+'</option>').join("");}
 $("base").value="USD";$("quote").value="KES";
 let cache=new Map();
 async function convert(){
  const amount=Number($("amount").value),base=$("base").value,quote=$("quote").value;
  if(!Number.isFinite(amount)||amount<0){$("status").textContent="Enter a valid non-negative amount.";return;}
  $("status").textContent="Fetching reference rate…";$("converted").textContent="—";
  try{
   let data=cache.get(base);
   if(!data){try{const saved=JSON.parse(localStorage.getItem("worldserva-fx-"+base)||"null");if(saved&&saved.expires>Date.now()&&saved.payload?.result==="success")data=saved.payload;}catch(_){}}
   if(!data){const res=await fetch("https://open.er-api.com/v6/latest/"+encodeURIComponent(base));if(!res.ok)throw new Error("Rate provider returned HTTP "+res.status);data=await res.json();if(data.result!=="success"||!data.rates)throw new Error("Rate data is unavailable.");try{localStorage.setItem("worldserva-fx-"+base,JSON.stringify({payload:data,expires:(data.time_next_update_unix||0)*1000}));}catch(_){}}
   cache.set(base,data);
   const rate=base===quote?1:data.rates[quote];if(!Number.isFinite(rate))throw new Error("This currency pair is not currently supported.");
   const value=amount*rate;$("converted").textContent=new Intl.NumberFormat(undefined,{maximumFractionDigits:4}).format(value)+" "+quote;
   $("rate").textContent="1 "+base+" = "+new Intl.NumberFormat(undefined,{maximumFractionDigits:6}).format(rate)+" "+quote;
   $("updated").textContent="Provider last updated: "+(data.time_last_update_utc||"date unavailable")+".";
   $("status").textContent="Reference conversion calculated successfully.";
  }catch(e){$("converted").textContent="Rate unavailable";$("rate").textContent="";$("status").textContent=e.message+" Please retry later.";}
 }
 let timer;["amount","base","quote"].forEach(id=>$(id).addEventListener(id==="amount"?"input":"change",()=>{clearTimeout(timer);timer=setTimeout(convert,250);}));
 $("swap").addEventListener("click",()=>{const a=$("base").value;$("base").value=$("quote").value;$("quote").value=a;convert();});
 convert();
})();