// Agendador privado. O segredo de invocação é independente da chave da API.
const env = (k:string) => Deno.env.get(k) || "";
Deno.serve(async req=>{
  const query=new URL(req.url).searchParams;
  if(req.method==="GET" && env("WA_VERIFY") && query.get("hub.mode")==="subscribe" &&
    query.get("hub.verify_token")===env("WA_VERIFY")){
    return new Response(query.get("hub.challenge"),{headers:{"Content-Type":"text/plain"}});
  }
  const webhook=req.headers.get("x-hub-signature-256");
  if(webhook && env("WA_APP_SECRET") && env("WA_PHONE_ID")){
    if(!/^sha256=[a-f0-9]{64}$/.test(webhook))return new Response(null,{status:403});
    const raw=await req.arrayBuffer();
    const hmac=await crypto.subtle.importKey("raw",new TextEncoder().encode(env("WA_APP_SECRET")),
      {name:"HMAC",hash:"SHA-256"},false,["verify"]);
    const sig=Uint8Array.from(webhook.slice(7).match(/../g)!,x=>parseInt(x,16));
    if(!await crypto.subtle.verify("HMAC",hmac,sig,raw))return new Response(null,{status:403});
    try{
      const payload=JSON.parse(new TextDecoder().decode(raw));
      for(const entry of payload.entry||[])for(const change of entry.changes||[]){
        if(change.value?.metadata?.phone_number_id!==env("WA_PHONE_ID"))continue;
        for(const status of change.value.statuses||[]){
          if(!["sent","delivered","read","failed"].includes(status.status)||!/^[-a-zA-Z0-9._+=/]+$/.test(status.id))continue;
          const key=env("SUPABASE_SERVICE_ROLE_KEY");
          const guard=status.status==="read"?"":status.status==="delivered"?"&or=(entrega.is.null,entrega.neq.read)":"&or=(entrega.is.null,entrega.eq.sent)";
          const r=await fetch(env("SUPABASE_URL")+"/rest/v1/mensagens?referencia=eq."+encodeURIComponent(status.id)+guard,{
            method:"PATCH",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"},
            body:JSON.stringify({entrega:status.status,atualizado:new Date().toISOString()})});
          if(!r.ok)throw Error();
        }
      }
      return new Response("ok");
    }catch{return new Response(null,{status:500})}
  }
  const secret=env("DG_CRON");
  if(req.method!=="POST" || !secret || req.headers.get("x-dg-cron")!==secret)
    return new Response(null,{status:403});
  const token=env("WA_TOKEN"), sender=env("WA_PHONE_ID"), version=env("WA_VERSION");
  const key=env("SUPABASE_SERVICE_ROLE_KEY");
  if(!token || !/^\d+$/.test(sender) || !/^v\d+\.\d+$/.test(version) || !key || env("WA_ENABLED")!=="true")
    return new Response(null,{status:503});
  const base=env("SUPABASE_URL")+"/rest/v1/";
  async function db(path:string,method="GET",body?:unknown){
    const r=await fetch(base+path,{method,headers:{apikey:key,Authorization:"Bearer "+key,
      "Content-Type":"application/json"},body:JSON.stringify(body)});
    if(!r.ok)throw Error("DB");
    return method==="PATCH"?null:r.json();
  }
  try{
    for(let i=0;i<10;i++){
      const m=await db("rpc/proxima_mensagem","POST",{});
      if(!m)break;
      const path="mensagens?id=eq."+m.id+"&estado=eq.processando";
      if(!(await db(path+"&select=id")).length)continue;
      let referencia=null;
      try{
        const parameters=(m.tipo==="retorno"?[m.nome]:[m.nome,m.dia,m.hora,m.servico,m.profissional]).map((text:string)=>({type:"text",text:text.replace(/\s+/g," ").trim()}));
        const response=await fetch("https://graph.facebook.com/"+version+"/"+sender+"/messages",{
          method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},
          signal:AbortSignal.timeout(8000),
          body:JSON.stringify({messaging_product:"whatsapp",to:m.tel,type:"template",
            template:{name:"dg_"+m.tipo,language:{code:"pt_BR"},components:[{type:"body",parameters}]}})
        });
        if(response.ok) referencia=(await response.json()).messages?.[0]?.id||null;
      }catch{ /* resposta incerta exige reconciliação antes de outra tentativa */ }
      await db(path,"PATCH",{estado:referencia?"aceita":"erro",referencia,atualizado:new Date().toISOString()});
    }
    return new Response(null,{status:204});
  }catch{return new Response(null,{status:502})}
});
