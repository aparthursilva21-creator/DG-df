import { photo } from "./api.js";

const perfis = new Map([
  [
    "10000000-0000-4000-8000-000000000001",
    ["assets/equipe/dg1.jpeg", "dionesiaguarino", "dg1.jpeg"],
  ],
  [
    "10000000-0000-4000-8000-000000000003",
    ["ingrid.jpg", "ciliosingridy.a", "ingridy.png"],
  ],
  [
    "10000000-0000-4000-8000-000000000002",
    ["marcia.jpg", "marciadsp01", "marcia.png"],
  ],
]);

export function perfil(p) {
  const [local, instagram, anterior] = perfis.get(p.id) || [];
  const img =
    local && (!p.foto || p.foto === anterior)
      ? local
      : p.foto === "dg1.jpeg"
        ? "assets/equipe/dg1.jpeg"
        : photo(p.foto);
  return { img, instagram };
}

// Arquivos locais para cadastros sem imagem ou com as fotos antigas.
const locais = new Map([
  ["Limpeza de pele", ["limpeza de pele.jpeg"]],
  ["Manicure simples", ["mao simples.jpeg"]],
  ["Pedicure simples", ["pé simples.jpeg"]],
  ["Pé e mão simples", ["pé simples.jpeg", "mao simples.jpeg"]],
  [
    "Manutenção de fibra de vidro simples",
    ["Manutenção de fibra simples.jpeg"],
  ],
  [
    "Manutenção de fibra de vidro com esmaltação em gel",
    ["Manutenção de fibra de vidro com esmaltação em gel.jpeg"],
  ],
  ["Manutenção de gel", ["manutençao de gel.jpeg"]],
  [
    "Manutenção de gel com esmaltação em gel",
    ["Manutenção de gel  com esmaltação em gel.jpeg"],
  ],
  ["Sobrancelha", ["sobrancelha.jpeg"]],
]);

export function fotos(s) {
  const arquivo = s.foto?.trim();
  const local = locais.get(s.nome?.trim()) || [];
  const antiga =
    (s.nome === "Limpeza de pele" && arquivo === "dg8.png") ||
    (s.nome === "Manicure simples" && arquivo === "manicure-tradicional.jpg");
  if (arquivo && !antiga) {
    const url = photo(arquivo);
    if (url !== "logo.png") return [url];
    if (/^[\p{L}\d _-]+\.(png|jpe?g|webp)$/iu.test(arquivo))
      return [encodeURIComponent(arquivo)];
  }
  return local.map(encodeURIComponent);
}
