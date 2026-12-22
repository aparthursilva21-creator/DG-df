import {esc, photo} from './api.js'

const secao = document.querySelector('#servicos')
const grade = secao.querySelector('#grade')
const filtros = secao.querySelector('#categorias')
const nav = secao.querySelector('#navegar')
const aviso = secao.querySelector('#aviso')
const anterior = nav.firstElementChild
const proximo = nav.lastElementChild

// Arquivos locais para cadastros sem imagem ou com as fotos antigas.
const locais = new Map([
  ['Limpeza de pele', ['limpeza de pele.jpeg']],
  ['Manicure simples', ['mao simples.jpeg']],
  ['Pedicure simples', ['pé simples.jpeg']],
  ['Pé e mão simples', ['pé simples.jpeg', 'mao simples.jpeg']],
  ['Manutenção de fibra de vidro simples', ['Manutenção de fibra simples.jpeg']],
  ['Manutenção de fibra de vidro com esmaltação em gel', ['Manutenção de fibra de vidro com esmaltação em gel.jpeg']],
  ['Manutenção de gel', ['manutençao de gel.jpeg']],
  ['Manutenção de gel com esmaltação em gel', ['Manutenção de gel  com esmaltação em gel.jpeg']],
  ['Sobrancelha', ['sobrancelha.jpeg']]
])

function fotos(s) {
  const arquivo = s.foto?.trim()
  const local = locais.get(s.nome?.trim()) || []
  const antiga = (s.nome === 'Limpeza de pele' && arquivo === 'dg8.png') ||
    (s.nome === 'Manicure simples' && arquivo === 'manicure-tradicional.jpg')
  if (arquivo && !antiga) {
    const url = photo(arquivo)
    if (url !== 'logo.png') return [url]
    if (/^[\p{L}\d _-]+\.(png|jpe?g|webp)$/iu.test(arquivo)) return [encodeURIComponent(arquivo)]
  }
  return local.map(encodeURIComponent)
}

function categoria(s) {
  return s.categoria?.trim() || (/pele|sobrancelha/i.test(s.nome) ? 'Estética'
    : /gel|fibra/i.test(s.nome) ? 'Gel e fibra'
    : /manicure|pedicure|pé e mão/i.test(s.nome) ? 'Pés e mãos' : 'Outros')
}

function cartao(s, equipe, vinculos) {
  const nomes = equipe.filter(p => vinculos.some(v => v.serv === s.id && v.prof === p.id))
    .map(p => p.n).join(', ')
  const tempo = Number(s.duracao) > 0 ? esc(s.duracao) + ' min' : 'Duração sob consulta'
  const nome = esc(s.nome || 'Serviço')
  return `<article class="procedimento">
    <div class="foto-servico">${fotos(s).map(src => `<img loading="lazy" src="${src}" alt="${nome}">`).join('')}</div>
    <div class="detalhes">
      <h3>${nome}</h3>
      <span class="tempo"><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>${tempo}</span>
      ${s.descricao ? `<p>${esc(s.descricao)}</p>` : ''}
      ${nomes ? `<small>Com ${nomes}</small>` : ''}
      ${s.id ? `<a href="agendamento.html?s=${encodeURIComponent(s.id)}" aria-label="Agendar horário para ${nome}">Agendar horário →</a>` : ''}
    </div>
  </article>`
}

function posicao() {
  const passo = grade.children[1]?.offsetLeft - grade.firstElementChild?.offsetLeft || grade.clientWidth || 1
  const inicio = Math.round(grade.scrollLeft / passo)
  const fim = Math.max(0, Math.round((grade.scrollWidth - grade.clientWidth) / passo))
  return {passo, inicio, fim}
}

function indicar() {
  if (grade.hidden) return
  const {inicio, fim} = posicao()
  const total = grade.childElementCount
  const ultimo = inicio + total - fim
  nav.hidden = !fim
  anterior.disabled = inicio <= 0
  proximo.disabled = inicio >= fim
  nav.querySelector('span').textContent = (total === fim + 1 ? ultimo : `${inicio+1}–${ultimo}`) + ' de ' + total
}

function mover(delta) {
  const {inicio, passo, fim} = posicao()
  grade.scrollTo({left: Math.max(0, Math.min(fim, inicio + delta)) * passo})
}
anterior.onclick = () => mover(-1)
proximo.onclick = () => mover(1)
grade.onkeydown = e => {
  const delta = {ArrowLeft:-1, ArrowRight:1, Home:-Infinity, End:Infinity}[e.key]
  if (typeof delta !== 'number' || e.altKey || e.ctrlKey || e.metaKey) return
  e.preventDefault()
  grade.focus({preventScroll:true})
  mover(delta)
}
grade.onscroll = indicar
new ResizeObserver(indicar).observe(grade)
grade.addEventListener('error', e => {
  if (e.target.matches('img')) e.target.remove()
}, true)

function mensagem(texto) {
  filtros.replaceChildren()
  grade.replaceChildren()
  grade.hidden = nav.hidden = true
  aviso.hidden = false
  aviso.textContent = texto
}

export function falha() {
  mensagem('Não foi possível carregar o catálogo. Recarregue a página.')
}

export function mostrar({servicos, vinculos = []}, equipe) {
  if (!servicos.length) return mensagem('Nenhum serviço disponível.')
  aviso.hidden = true
  grade.hidden = false
  const grupos = [null, ...new Set(servicos.map(categoria))]
  const ativo = filtros.querySelector('[aria-pressed=true]')?.textContent
  const inicio = posicao().inicio
  filtros.innerHTML = grupos.map(g => `<button>${esc(g || 'Todos')}</button>`).join('')
  function selecionar(i, indice = 0) {
    Array.from(filtros.children).forEach((b,k) => b.setAttribute('aria-pressed', k === i))
    grade.innerHTML = servicos.filter(s => !i || categoria(s) === grupos[i])
      .map(s => cartao(s, equipe, vinculos)).join('')
    grade.scrollTo({left:indice * posicao().passo, behavior:'instant'})
    indicar()
  }
  Array.from(filtros.children).forEach((b,i) => b.onclick = () => selecionar(i))
  selecionar(Math.max(0, grupos.indexOf(ativo)), inicio)
}
