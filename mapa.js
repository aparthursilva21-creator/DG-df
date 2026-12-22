const mapa = document.querySelector(".mapa iframe");
const aviso = document.querySelector("#permissao-mapa");
const painel = document.querySelector("#preferencias");
const aceite = painel.querySelector("input");
const chave = "dg.mapa.v1";
let escolha;
try {
  escolha = localStorage.getItem(chave);
} catch {}

function aplicar() {
  const ativo = escolha === "sim";
  if (ativo) mapa.src = mapa.dataset.src;
  else mapa.removeAttribute("src");
  mapa.hidden = !ativo;
  aviso.hidden = ativo;
  aviso.querySelector("p").textContent =
    escolha === "nao"
      ? "Mapa desativado. Você pode consultar o endereço ou mudar sua escolha."
      : "Ao carregar o mapa, o Google recebe dados como seu IP e pode usar cookies.";
  aviso.querySelector("#permitir").hidden = aviso.querySelector(
    "#recusar",
  ).hidden = escolha === "nao";
}

function salvar(permitir) {
  escolha = permitir ? "sim" : "nao";
  try {
    localStorage.setItem(chave, escolha);
  } catch {}
  aplicar();
}

function abrir() {
  aceite.checked = escolha === "sim";
  painel.returnValue = "";
  painel.showModal();
}
document.querySelector("#permitir").onclick = () => salvar(true);
document.querySelector("#recusar").onclick = () => salvar(false);
document.querySelector("#gerenciar").onclick = abrir;
document.querySelector('a[href="#preferencias"]').onclick = (e) => {
  e.preventDefault();
  abrir();
};
painel.onclose = () => {
  if (painel.returnValue === "salvar") salvar(aceite.checked);
  if (location.hash === "#preferencias")
    history.replaceState(null, "", location.pathname + location.search);
};
window.addEventListener("storage", (e) => {
  if (e.key === chave || e.key === null) {
    escolha = e.newValue;
    aplicar();
  }
});
aplicar();
if (location.hash === "#preferencias") abrir();
