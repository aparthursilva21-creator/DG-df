const url = "https://fcmjwzlbeqlsxvravwxu.supabase.co";
const key = "sb_publishable_RhsUUfmUT6anXrGsiGLgOw_ToRvVjLo";
let auth;
export async function loginClient() {
  const { createClient } = await import("./auth.js");
  auth = createClient(url, key, { auth: { flowType: "pkce" } });
  return auth;
}
export async function api(path, data, method = data ? "POST" : "GET") {
  const token =
    auth && (await auth.auth.getSession()).data.session?.access_token;
  const r = await fetch(url + "/rest/v1/" + path, {
    method,
    headers: {
      apikey: key,
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: data ? JSON.stringify(data) : undefined,
  });
  const body = await r.text();
  if (!r.ok) {
    const msg = body.startsWith("{") ? JSON.parse(body).message : "";
    throw Error(
      /^(Horário|Confira|Limite|Transição|Acesso)/.test(msg)
        ? msg
        : "Não foi possível concluir. Confira os campos e sua conexão.",
    );
  }
  return body ? JSON.parse(body) : null;
}
export const rpc = (name, args = {}) => api("rpc/" + name, args);
export const money = (x) =>
  Number(x).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const esc = (x) =>
  String(x ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export const photo = (x) =>
  /^(https:\/\/|[\w -]+\.(png|jpe?g|webp)$)/i.test(x) ? esc(x) : "logo.png";
export const br = (x) =>
  x.slice(0, 10).split("-").reverse().join("/") + " " + x.slice(11, 16);
export const price = (item) =>
  (item.a_partir ? "A partir de " : "") + money(item.preco);

export async function watchAgenda(refresh){
 const {createClient}=await import("./auth.js");
 const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,storageKey:"dg-public"}});
 client.channel("vagas").on("postgres_changes",{event:"UPDATE",schema:"public",table:"revisao_agenda"},refresh)
 .subscribe(state=>{if(state==="SUBSCRIBED")refresh()});
}
