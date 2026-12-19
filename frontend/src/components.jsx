import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from './api'

// ---------- formatação ----------
export const brl = (v) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
export const dataHora = (iso) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
export const STATUS = { solicitada: 'Solicitada', confirmada: 'Confirmada', realizada: 'Realizada', cancelada: 'Cancelada' }
export const TIPOS = { casa: 'Casa', apartamento: 'Apartamento', kitnet: 'Kitnet', sala_comercial: 'Sala comercial' }

// ---------- hooks de dados ----------
export function useDados(buscar, deps) {
  const [s, setS] = useState({ dados: null, carregando: true, erro: null })
  const [tick, setTick] = useState(0)
  useEffect(() => {
    let vivo = true
    setS((x) => ({ ...x, carregando: true, erro: null }))
    buscar().then((dados) => vivo && setS({ dados, carregando: false, erro: null }))
      .catch((erro) => vivo && setS({ dados: null, carregando: false, erro }))
    return () => { vivo = false }
  }, [...deps, tick]) // eslint-disable-line react-hooks/exhaustive-deps
  return { ...s, recarregar: useCallback(() => setTick((t) => t + 1), []), setDados: (dados) => setS((x) => ({ ...x, dados })) }
}

// Lista paginada com "carregar mais".
export function usePaginado(path) {
  const [s, setS] = useState({ itens: [], proxima: null, total: 0, carregando: true, erro: null })
  const [tick, setTick] = useState(0)
  useEffect(() => {
    let vivo = true
    setS({ itens: [], proxima: null, total: 0, carregando: true, erro: null })
    api.get(path)
      .then((d) => vivo && setS({ itens: d.results, proxima: d.next, total: d.count, carregando: false, erro: null }))
      .catch((erro) => vivo && setS((x) => ({ ...x, carregando: false, erro })))
    return () => { vivo = false }
  }, [path, tick])

  async function mais() {
    try {
      const d = await api.get(s.proxima)
      setS((x) => ({ ...x, itens: [...x.itens, ...d.results], proxima: d.next }))
    } catch (erro) { setS((x) => ({ ...x, erro })) }
  }
  const setItens = (fn) => setS((x) => ({ ...x, itens: fn(x.itens) }))
  return { ...s, mais, setItens, recarregar: () => setTick((t) => t + 1) }
}

// ---------- estados de tela: carregando / erro / vazio ----------
export function Carga({ carregando, erro, onRetry, voltar, children }) {
  const nav = useNavigate()
  const naoEncontrado = erro?.status === 404
  useEffect(() => {
    if (naoEncontrado && voltar) { const t = setTimeout(() => nav(voltar), 2000); return () => clearTimeout(t) }
  }, [naoEncontrado, voltar, nav])

  if (carregando) return <p className="estado">Carregando…</p>
  if (erro) return (
    <div className="estado erro">
      <p>{erro.message}</p>
      {naoEncontrado ? (voltar && <p>Voltando para a lista…</p>) : <button onClick={onRetry}>Tentar de novo</button>}
    </div>
  )
  return children
}

export const Vazio = ({ children }) => <p className="estado">{children}</p>

export function BotaoMais({ lista }) {
  if (!lista.proxima) return null
  return <div className="centro"><button className="sec" onClick={lista.mais}>Carregar mais</button></div>
}

// ---------- formulários ----------
export function Campo({ label, name, erro, children }) {
  const msg = erro?.status === 400 && erro.data?.[name]
  return (
    <label className="campo">
      <span>{label}</span>
      {children}
      {msg && <small className="campo-erro">{[].concat(msg).join(' ')}</small>}
    </label>
  )
}

// Mensagem geral do erro (detail / non_field_errors); os erros por campo ficam em <Campo>.
export function ErroGeral({ erro }) {
  if (!erro) return null
  const d = erro.data
  const msg = erro.status === 400 ? [].concat(d?.detail ?? d?.non_field_errors ?? []).join(' ') : erro.message
  return msg ? <p className="msg-erro">{msg}</p> : null
}

export const Badge = ({ status }) => <span className={`badge ${status}`}>{STATUS[status]}</span>

// ---------- cartão de imóvel ----------
export function ImovelCard({ imovel: i, onFavoritar }) {
  return (
    <article className="card">
      <Link to={`/imoveis/${i.id}`}>
        {i.foto_capa ? <img src={i.foto_capa} alt={i.titulo} /> : <div className="sem-foto">Sem foto</div>}
      </Link>
      <div className="card-corpo">
        <h3><Link to={`/imoveis/${i.id}`}>{i.titulo}</Link></h3>
        <p className="suave">{i.bairro_nome} · {i.quartos} quartos · {i.area} m²</p>
        <p className="preco">{brl(i.valor_total)}<small> /mês</small></p>
        {!i.disponivel && <span className="badge cancelada">Indisponível</span>}
      </div>
      {onFavoritar && (
        <button className={`coracao ${i.favoritado ? 'on' : ''}`} onClick={() => onFavoritar(i)}
                aria-label={i.favoritado ? 'Remover dos favoritos' : 'Favoritar'}>♥</button>
      )}
    </article>
  )
}
