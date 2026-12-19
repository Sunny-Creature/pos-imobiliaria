import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../auth'
import { Badge, BotaoMais, Campo, Carga, ErroGeral, Vazio, dataHora, useDados, usePaginado } from '../components'

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const HORAS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17]

// Próximos 14 dias, a partir de amanhã, sem domingos.
function proximosDias() {
  const dias = []
  for (let n = 1; n <= 14; n++) {
    const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n)
    if (d.getDay() !== 0) dias.push(d)
  }
  return dias
}

// ---------- I1. Agendar visita ----------
export function Agendar() {
  const { id } = useParams()
  const nav = useNavigate()
  const dias = proximosDias()
  const [dia, setDia] = useState(iso(dias[0]))
  const [hora, setHora] = useState(null)
  const [erro, setErro] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const imovel = useDados(() => api.get(`/imoveis/${id}/`), [id])
  const ocupados = useDados(() => api.get(`/visitas/horarios-ocupados/?data=${dia}`), [dia])

  async function enviar(e) {
    e.preventDefault()
    if (hora == null) return setErro({ status: 400, data: { data_hora: 'Escolha um horário.' } })
    setErro(null); setEnviando(true)
    const f = new FormData(e.target)
    try {
      // O horário de atendimento é o de Recife (UTC-3).
      const v = await api.post('/visitas/', {
        imovel: Number(id), data_hora: `${dia}T${String(hora).padStart(2, '0')}:00:00-03:00`,
        telefone: f.get('telefone'), mensagem: f.get('mensagem'),
      })
      nav(`/visitas/${v.id}`, { replace: true })
    } catch (err) { setErro(err); setHora(null); ocupados.recarregar() } finally { setEnviando(false) }
  }

  return (
    <Carga carregando={imovel.carregando} erro={imovel.erro} onRetry={imovel.recarregar} voltar="/">
      <form className="form" onSubmit={enviar}>
        <h1>Agendar visita</h1>
        <p className="suave">{imovel.dados?.titulo}</p>
        <Campo label="Dia" name="data_hora" erro={erro}>
          <div className="chips">
            {dias.map((d) => (
              <button type="button" key={iso(d)} className={`chip ${iso(d) === dia ? 'on' : ''}`} onClick={() => { setDia(iso(d)); setHora(null) }}>
                {d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })}
              </button>
            ))}
          </div>
        </Campo>
        <div className="campo">
          <span>Horário</span>
          {ocupados.carregando ? <p className="suave">Verificando horários…</p> : ocupados.erro ? (
            <p className="msg-erro">{ocupados.erro.message} <button type="button" className="link" onClick={ocupados.recarregar}>Tentar de novo</button></p>
          ) : (
            <div className="chips">
              {HORAS.map((h) => {
                const rotulo = `${String(h).padStart(2, '0')}:00`
                const ocupado = ocupados.dados.includes(rotulo)
                return <button type="button" key={h} disabled={ocupado} className={`chip ${hora === h ? 'on' : ''}`} onClick={() => setHora(h)}>{rotulo}</button>
              })}
            </div>
          )}
        </div>
        <Campo label="Telefone" name="telefone" erro={erro}><input name="telefone" required placeholder="(84) 99999-0000" /></Campo>
        <Campo label="Mensagem (opcional)" name="mensagem" erro={erro}><textarea name="mensagem" rows="3" /></Campo>
        <ErroGeral erro={erro} />
        <button disabled={enviando}>{enviando ? 'Enviando…' : 'Solicitar visita'}</button>
      </form>
    </Carga>
  )
}

// ---------- I3. Minhas visitas ----------
export function MinhasVisitas() {
  const lista = usePaginado('/visitas/?ordering=-data_hora')
  return (
    <>
      <h1>Minhas visitas</h1>
      <Carga carregando={lista.carregando} erro={lista.erro && !lista.itens.length ? lista.erro : null} onRetry={lista.recarregar}>
        {lista.itens.length === 0 ? <Vazio>Nenhuma visita agendada.</Vazio> : (
          <>
            <div className="lista">
              {lista.itens.map((v) => (
                <Link key={v.id} to={`/visitas/${v.id}`} className="linha">
                  {v.imovel_info.foto_capa ? <img src={v.imovel_info.foto_capa} alt="" /> : <div className="sem-foto mini">—</div>}
                  <div><b>{v.imovel_info.titulo}</b><p className="suave">{dataHora(v.data_hora)}</p></div>
                  <Badge status={v.status} />
                </Link>
              ))}
            </div>
            <BotaoMais lista={lista} />
          </>
        )}
      </Carga>
    </>
  )
}

// ---------- I4 / A2. Detalhe da visita ----------
export function VisitaDetalhe() {
  const { id } = useParams()
  const { user } = useAuth()
  const { dados: v, carregando, erro, recarregar, setDados } = useDados(() => api.get(`/visitas/${id}/`), [id])
  const [erroAcao, setErroAcao] = useState(null)

  async function acao(nome, corpo) {
    setErroAcao(null)
    try { setDados(await api.post(`/visitas/${id}/${nome}/`, corpo)) } catch (e) { setErroAcao(e) }
  }
  const voltar = user?.is_staff ? '/admin' : '/visitas'

  return (
    <Carga carregando={carregando} erro={erro} onRetry={recarregar} voltar={voltar}>
      {v && (
        <div className="form">
          <h1>Visita <Badge status={v.status} /></h1>
          <p><b><Link to={`/imoveis/${v.imovel}`}>{v.imovel_info.titulo}</Link></b> · {v.imovel_info.bairro}</p>
          <p><b>Quando:</b> {dataHora(v.data_hora)}</p>
          <p><b>Endereço:</b> {v.imovel_info.endereco ?? 'disponível quando a visita for confirmada.'}</p>
          {user.is_staff && (
            <div className="caixa">
              <p><b>Interessado:</b> {v.interessado.nome}</p>
              <p><b>E-mail:</b> {v.interessado.email}</p>
              <p><b>Telefone:</b> {v.telefone}</p>
              {v.mensagem && <p><b>Mensagem:</b> {v.mensagem}</p>}
            </div>
          )}
          {v.nota && <div className="caixa"><p><b>Avaliação:</b> {'★'.repeat(v.nota)}{'☆'.repeat(5 - v.nota)}</p>{v.comentario && <p>{v.comentario}</p>}</div>}
          <ErroGeral erro={erroAcao} />
          <div className="acoes">
            {user.is_staff && v.status === 'solicitada' && <button onClick={() => acao('confirmar')}>Confirmar</button>}
            {user.is_staff && v.status === 'confirmada' && <button onClick={() => acao('concluir')}>Concluir</button>}
            {['solicitada', 'confirmada'].includes(v.status) && <button className="perigo" onClick={() => acao('cancelar')}>Cancelar visita</button>}
          </div>
          {!user.is_staff && v.status === 'realizada' && !v.nota && <Avaliar onEnviar={(d) => acao('avaliar', d)} />}
        </div>
      )}
    </Carga>
  )
}

function Avaliar({ onEnviar }) {
  return (
    <form className="caixa" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.target); onEnviar({ nota: Number(f.get('nota')), comentario: f.get('comentario') }) }}>
      <h3>Avaliar atendimento</h3>
      <select name="nota" defaultValue="5">{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{'★'.repeat(n)} ({n})</option>)}</select>
      <textarea name="comentario" rows="2" placeholder="Comentário (opcional)" />
      <button>Enviar avaliação</button>
    </form>
  )
}
