import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'
import { Badge, BotaoMais, Campo, Carga, ErroGeral, TIPOS, Vazio, brl, useDados, usePaginado } from '../components'

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const segunda = (d) => { const x = new Date(d); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x }

// ---------- A1. Agenda semanal ----------
export function Agenda() {
  const [inicio, setInicio] = useState(() => segunda(new Date()))
  const [erroAcao, setErroAcao] = useState(null)
  const dias = Array.from({ length: 6 }, (_, n) => { const d = new Date(inicio); d.setDate(d.getDate() + n); return d })   // seg a sáb
  const { dados, carregando, erro, recarregar } = useDados(
    () => Promise.all(dias.map((d) => api.todas(`/visitas/?data=${iso(d)}&ordering=data_hora`))), [iso(inicio)])

  async function acao(v, nome) {
    setErroAcao(null)
    try { await api.post(`/visitas/${v.id}/${nome}/`); recarregar() } catch (e) { setErroAcao(e) }
  }
  const mover = (n) => setInicio((i) => { const d = new Date(i); d.setDate(d.getDate() + n * 7); return d })
  const total = dados ? dados.flat().length : 0

  return (
    <>
      <h1>Agenda de visitas</h1>
      <div className="semana">
        <button className="sec" onClick={() => mover(-1)}>← Anterior</button>
        <b>{dias[0].toLocaleDateString('pt-BR')} a {dias[5].toLocaleDateString('pt-BR')}</b>
        <button className="sec" onClick={() => mover(1)}>Próxima →</button>
        <button className="link" onClick={() => setInicio(segunda(new Date()))}>Hoje</button>
      </div>
      <ErroGeral erro={erroAcao} />
      <Carga carregando={carregando} erro={erro} onRetry={recarregar}>
        {total === 0 ? <Vazio>Nenhuma visita nesta semana.</Vazio> : dias.map((d, n) => dados?.[n]?.length > 0 && (
          <section key={iso(d)}>
            <h3 className="dia">{d.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' })}</h3>
            {dados[n].map((v) => (
              <div key={v.id} className={`visita-ag ${v.status}`}>
                <b>{new Date(v.data_hora).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</b>
                <div>
                  <Link to={`/visitas/${v.id}`}>{v.imovel_info.titulo}</Link>
                  <p className="suave">{v.interessado.nome} · {v.telefone}</p>
                </div>
                <Badge status={v.status} />
                <div className="acoes">
                  {v.status === 'solicitada' && <button onClick={() => acao(v, 'confirmar')}>Confirmar</button>}
                  {v.status === 'confirmada' && <button onClick={() => acao(v, 'concluir')}>Concluir</button>}
                  {['solicitada', 'confirmada'].includes(v.status) && <button className="perigo" onClick={() => acao(v, 'cancelar')}>Cancelar</button>}
                </div>
              </div>
            ))}
          </section>
        ))}
      </Carga>
    </>
  )
}

// ---------- A3. Imóveis (admin) ----------
export function AdminImoveis() {
  const lista = usePaginado('/imoveis/?ordering=-id')
  const [erroAcao, setErroAcao] = useState(null)

  async function alternar(i) {
    if (i.disponivel && !confirm('Ao tornar o imóvel indisponível, as visitas solicitadas serão canceladas. Continuar?')) return
    setErroAcao(null)
    try {
      const novo = await api.patch(`/imoveis/${i.id}/`, { disponivel: !i.disponivel })
      lista.setItens((l) => l.map((x) => (x.id === i.id ? novo : x)))
    } catch (e) { setErroAcao(e) }
  }

  return (
    <>
      <div className="titulo-acao"><h1>Imóveis</h1><Link className="botao" to="/admin/imoveis/novo">Novo imóvel</Link></div>
      <ErroGeral erro={erroAcao} />
      <Carga carregando={lista.carregando} erro={lista.erro && !lista.itens.length ? lista.erro : null} onRetry={lista.recarregar}>
        {lista.itens.length === 0 ? <Vazio>Cadastre o primeiro imóvel.</Vazio> : (
          <>
            <div className="tabela-rolagem">
              <table>
                <thead><tr><th></th><th>Título</th><th>Bairro</th><th>Aluguel</th><th>Disponível</th></tr></thead>
                <tbody>
                  {lista.itens.map((i) => (
                    <tr key={i.id}>
                      <td>{i.foto_capa ? <img className="mini" src={i.foto_capa} alt="" /> : <div className="sem-foto mini">—</div>}</td>
                      <td><Link to={`/admin/imoveis/${i.id}`}>{i.titulo}</Link></td>
                      <td>{i.bairro_nome}</td>
                      <td>{brl(i.aluguel)}</td>
                      <td><label className="chave"><input type="checkbox" checked={i.disponivel} onChange={() => alternar(i)} /><span /></label></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <BotaoMais lista={lista} />
          </>
        )}
      </Carga>
    </>
  )
}

// ---------- A4. Novo / editar imóvel ----------
export function ImovelForm() {
  const { id } = useParams()
  const imovel = useDados(() => (id ? api.get(`/imoveis/${id}/`) : Promise.resolve(null)), [id])
  const bairros = useDados(() => api.todas('/bairros/'), [])
  return (
    <Carga carregando={imovel.carregando || bairros.carregando} erro={imovel.erro || bairros.erro}
           onRetry={() => { imovel.recarregar(); bairros.recarregar() }} voltar="/admin/imoveis">
      <h1>{id ? 'Editar imóvel' : 'Novo imóvel'}</h1>
      <Formulario key={id || 'novo'} imovel={imovel.dados} bairros={bairros.dados || []} />
      {id && imovel.dados && <Fotos imovel={imovel.dados} recarregar={imovel.recarregar} />}
      {!id && <p className="suave">As fotos podem ser enviadas depois que o imóvel for salvo.</p>}
    </Carga>
  )
}

function Formulario({ imovel: i, bairros }) {
  const nav = useNavigate()
  const [erro, setErro] = useState(null)
  const [ok, setOk] = useState(false)

  async function enviar(e) {
    e.preventDefault()
    setErro(null); setOk(false)
    const f = new FormData(e.target)
    const corpo = Object.fromEntries(f)
    corpo.mobiliado = f.has('mobiliado'); corpo.aceita_pets = f.has('aceita_pets'); corpo.disponivel = f.has('disponivel')
    try {
      if (i) { await api.patch(`/imoveis/${i.id}/`, corpo); setOk(true) }
      else { const novo = await api.post('/imoveis/', corpo); nav(`/admin/imoveis/${novo.id}`, { replace: true }) }
    } catch (err) { setErro(err) }
  }
  const num = (name, label, extra = {}) => (
    <Campo label={label} name={name} erro={erro}><input name={name} type="number" required defaultValue={i?.[name] ?? extra.padrao} min={extra.min ?? 0} step={extra.step} /></Campo>
  )
  return (
    <form className="form grade-form" onSubmit={enviar}>
      <Campo label="Título" name="titulo" erro={erro}><input name="titulo" required maxLength="150" defaultValue={i?.titulo} /></Campo>
      <Campo label="Tipo" name="tipo" erro={erro}>
        <select name="tipo" required defaultValue={i?.tipo || 'apartamento'}>{Object.entries(TIPOS).map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>
      </Campo>
      <Campo label="Bairro" name="bairro" erro={erro}>
        <select name="bairro" required defaultValue={i?.bairro || ''}><option value="" disabled>Selecione…</option>{bairros.map((b) => <option key={b.id} value={b.id}>{b.nome}</option>)}</select>
      </Campo>
      <Campo label="Endereço" name="endereco" erro={erro}><input name="endereco" required maxLength="200" defaultValue={i?.endereco} /></Campo>
      {num('quartos', 'Quartos', { padrao: 1 })}
      {num('banheiros', 'Banheiros', { padrao: 1, min: 1 })}
      {num('vagas_garagem', 'Vagas de garagem', { padrao: 0 })}
      {num('area', 'Área (m²)', { min: 1 })}
      {num('aluguel', 'Aluguel (R$)', { min: 0.01, step: '0.01' })}
      {num('condominio', 'Condomínio (R$)', { padrao: 0, step: '0.01' })}
      <Campo label="Descrição" name="descricao" erro={erro}><textarea name="descricao" rows="4" required defaultValue={i?.descricao} /></Campo>
      <div className="checks">
        <label className="check"><input type="checkbox" name="mobiliado" defaultChecked={i?.mobiliado} /> Mobiliado</label>
        <label className="check"><input type="checkbox" name="aceita_pets" defaultChecked={i?.aceita_pets} /> Aceita pets</label>
        <label className="check"><input type="checkbox" name="disponivel" defaultChecked={i ? i.disponivel : true} /> Disponível</label>
      </div>
      <ErroGeral erro={erro} />
      {ok && <p className="msg-ok">Imóvel salvo.</p>}
      <div className="acoes"><button>Salvar</button><Link className="botao sec" to="/admin/imoveis">Voltar</Link></div>
    </form>
  )
}

function Fotos({ imovel, recarregar }) {
  const [erro, setErro] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const fotos = imovel.fotos

  async function enviar(e) {
    const arquivos = [...e.target.files]
    e.target.value = ''
    if (!arquivos.length) return
    setErro(null); setEnviando(true)
    let ordem = fotos.length ? Math.max(...fotos.map((f) => f.ordem)) + 1 : 0
    try {
      for (const arq of arquivos) {
        const f = new FormData(); f.append('imagem', arq); f.append('ordem', ordem++)
        await api.post(`/imoveis/${imovel.id}/fotos/`, f)
      }
    } catch (err) { setErro(err) } finally { setEnviando(false); recarregar() }
  }
  async function agir(fn) { setErro(null); try { await fn(); recarregar() } catch (err) { setErro(err) } }
  const capa = (f) => agir(() => api.patch(`/fotos/${f.id}/`, { ordem: Math.min(...fotos.map((x) => x.ordem)) - 1 }))
  const remover = (f) => confirm('Remover esta foto?') && agir(() => api.del(`/fotos/${f.id}/`))

  return (
    <section className="form">
      <h2>Fotos</h2>
      <p className="suave">A primeira foto é a capa.</p>
      <div className="fotos-adm">
        {fotos.map((f, n) => (
          <figure key={f.id}>
            <img src={f.imagem} alt="" />
            {n === 0 ? <span className="badge confirmada">Capa</span> : <button className="link" onClick={() => capa(f)}>Definir capa</button>}
            <button className="link perigo" onClick={() => remover(f)}>Remover</button>
          </figure>
        ))}
      </div>
      <label className="botao sec">{enviando ? 'Enviando…' : 'Enviar fotos'}<input type="file" accept="image/*" multiple hidden onChange={enviar} disabled={enviando} /></label>
      <ErroGeral erro={erro?.data?.imagem ? { status: 400, data: { detail: erro.data.imagem } } : erro} />
    </section>
  )
}

// ---------- A5. Bairros ----------
export function Bairros() {
  const { dados, carregando, erro, recarregar } = useDados(() => api.todas('/bairros/'), [])
  const [editando, setEditando] = useState(null)
  const [erroAcao, setErroAcao] = useState(null)

  async function agir(fn) { setErroAcao(null); try { await fn(); setEditando(null); recarregar() } catch (e) { setErroAcao(e) } }
  const criar = (e) => { e.preventDefault(); const f = e.target; agir(async () => { await api.post('/bairros/', { nome: f.nome.value }); f.reset() }) }
  const renomear = (e, b) => { e.preventDefault(); agir(() => api.patch(`/bairros/${b.id}/`, { nome: e.target.nome.value })) }
  const excluir = (b) => confirm(`Excluir o bairro ${b.nome}?`) && agir(() => api.del(`/bairros/${b.id}/`))

  return (
    <>
      <h1>Bairros</h1>
      <form className="form-linha" onSubmit={criar}>
        <Campo label="Novo bairro" name="nome" erro={erroAcao}><input name="nome" required maxLength="100" /></Campo>
        <button>Criar</button>
      </form>
      <ErroGeral erro={erroAcao} />
      <Carga carregando={carregando} erro={erro} onRetry={recarregar}>
        {dados?.length === 0 ? <Vazio>Nenhum bairro cadastrado.</Vazio> : (
          <div className="lista">
            {dados?.map((b) => (
              <div key={b.id} className="linha">
                {editando === b.id ? (
                  <form className="form-linha" onSubmit={(e) => renomear(e, b)}>
                    <input name="nome" defaultValue={b.nome} required maxLength="100" autoFocus />
                    <button>Salvar</button><button type="button" className="sec" onClick={() => setEditando(null)}>Cancelar</button>
                  </form>
                ) : (
                  <>
                    <div><b>{b.nome}</b><p className="suave">{b.qtd_imoveis} imóve{b.qtd_imoveis === 1 ? 'l disponível' : 'is disponíveis'}</p></div>
                    <div className="acoes"><button className="sec" onClick={() => setEditando(b.id)}>Renomear</button><button className="perigo" onClick={() => excluir(b)}>Excluir</button></div>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </Carga>
    </>
  )
}
