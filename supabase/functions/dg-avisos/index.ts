// Agendador privado. O segredo de invocação é independente da chave da API.
const env = (k:string) => Deno.env.get(k) || "";
Deno.serve(async req=>{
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
        const parameters=[m.nome,m.dia,m.hora,m.servico].map(text=>({type:"text",text:text.replace(/\s+/g," ").trim()}));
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
