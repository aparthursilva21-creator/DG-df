// Apenas uma cópia cifrada local. Sem busca pública de clientes ou de telefones.
const storage="dg.contato.v1", random=n=>crypto.getRandomValues(new Uint8Array(n));
const bytes=list=>new Uint8Array(list);
const $=id=>document.getElementById(id);
async function unlock(id,salt){
 const assertion=await navigator.credentials.get({publicKey:{
  challenge:random(32),allowCredentials:[{type:"public-key",id:bytes(id)}],
  userVerification:"required",extensions:{prf:{eval:{first:bytes(salt)}}}
 }});
 const value=assertion.getClientExtensionResults().prf?.results?.first;
 if(!value)throw Error();
 return crypto.subtle.importKey("raw",value,"AES-GCM",false,["encrypt","decrypt"]);
}
export function contact(){
 if(!window.PublicKeyCredential||!crypto.subtle)return;
 try{
 const update=()=>{
  const saved=!!localStorage.getItem(storage);
  $("saveContact").hidden=saved;$("unlock").hidden=$("forget").hidden=!saved;
 };
 update();
 $("forget").onclick=()=>{
  localStorage.removeItem(storage);update();$("saved").textContent="Cópia local removida. A chave de acesso pode ser removida no gerenciador do aparelho.";
 };
 $("unlock").onclick=async()=>{
  try{
   const {id,salt,iv,data}=JSON.parse(localStorage.getItem(storage));
   const key=await unlock(id,salt);
   const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv:bytes(iv)},key,bytes(data));
   const [name,phone]=JSON.parse(new TextDecoder().decode(plain));
   $("client").value=name;$("phone").value=phone;$("saved").textContent="Confira seus dados.";
  }catch{$("saved").textContent="Não foi possível desbloquear. Preencha os campos abaixo."}
 };
 $("saveContact").onclick=async()=>{
  const name=$("client").value.trim(), phone=$("phone").value;
  if(name.length<2||!/^(55)?[1-9]\d[2-9]\d{7,8}$/.test(phone.replace(/\D/g,""))){
   $("saved").textContent="Preencha o nome e WhatsApp antes de guardar.";return
  }
  try{
   const cred=await navigator.credentials.create({publicKey:{
    rp:{name:"DG Nails"},user:{id:random(32),name:"Contato DG Nails",displayName:"Contato DG Nails"},
    challenge:random(32),authenticatorSelection:{userVerification:"required"},
    pubKeyCredParams:[{type:"public-key",alg:-7},{type:"public-key",alg:-257}],extensions:{prf:{}}
   }});
   if(!cred.getClientExtensionResults().prf?.enabled)throw Error();
   const id=[...bytes(cred.rawId)],salt=random(32),iv=random(12),key=await unlock(id,salt);
   const data=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,new TextEncoder().encode(JSON.stringify([name,phone])));
   localStorage.setItem(storage,JSON.stringify({id,salt:[...salt],iv:[...iv],data:[...bytes(data)]}));
   update();$("saved").textContent="Dados protegidos neste navegador.";
  }catch{$("saved").textContent="Chave indisponível ou operação cancelada. Continue sem salvar."}
 };
 }catch{/* Armazenamento desativado. O formulário continua disponível. */}
}
