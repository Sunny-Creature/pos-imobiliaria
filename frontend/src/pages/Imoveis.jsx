import { useNavigate, useSearchParams } from 'react-router-dom'
import { api, qs } from '../api'
import { useAuth } from '../auth'
import { BotaoMais, Carga, ImovelCard, TIPOS, Vazio, useDados, usePaginado } from '../components'

const FILTROS = ['search', 'tipo', 'bairro', 'aluguel_min', 'aluguel_max', 'quartos_min', 'mobiliado', 'aceita_pets', 'ordering']

// Lista de cartões com favoritar (usada em V1 e I2).
export function ListaImoveis({ lista, vazio, aoFavoritar }) {
  const { user } = useAuth()
  const nav = useNavigate()

  async function favoritar(imovel) {
    if (!user) return nav('/entrar', { state: { de: '/' } })
    try {
      await (imovel.favoritado ? api.del : api.post)(`/imoveis/${imovel.id}/favoritar/`)
      aoFavoritar(imovel)
    } catch (e) { alert(e.message) }
  }
  return (
    <Carga carregando={lista.carregando} erro={lista.erro && !lista.itens.length ? lista.erro : null} onRetry={lista.recarregar}>
      {lista.itens.length === 0 ? vazio : (
        <>
          <div className="grade">
            {lista.itens.map((i) => <ImovelCard key={i.id} imovel={i} onFavoritar={user?.is_staff ? null : favoritar} />)}
          </div>
          <BotaoMais lista={lista} />
        </>
      )}
    </Carga>
  )
}

export default function Imoveis() {
  const [params, setParams] = useSearchParams()
  const filtros = Object.fromEntries(FILTROS.map((f) => [f, params.get(f) || '']))
  const lista = usePaginado('/imoveis/' + qs(filtros))
  const bairros = useDados(() => api.todas('/bairros/'), [])

  function aplicar(e) {
    e.preventDefault()
    const f = new FormData(e.target)
    const novo = {}
    FILTROS.forEach((k) => { const v = f.get(k); if (v) novo[k] = v })
    setParams(novo)
  }
  const temFiltro = FILTROS.some((f) => filtros[f] && f !== 'ordering')

  return (
    <>
      <h1>Encontre seu imóvel</h1>
      <form className="filtros" onSubmit={aplicar} key={params.toString()}>
        <input name="search" placeholder="Buscar por título ou descrição" defaultValue={filtros.search} />
        <select name="tipo" defaultValue={filtros.tipo}>
          <option value="">Qualquer tipo</option>
          {Object.entries(TIPOS).map(([v, n]) => <option key={v} value={v}>{n}</option>)}
        </select>
        <select name="bairro" defaultValue={filtros.bairro}>
          <option value="">Qualquer bairro</option>
          {(bairros.dados || []).map((b) => <option key={b.id} value={b.id}>{b.nome}</option>)}
        </select>
        <input name="aluguel_min" type="number" min="0" placeholder="Aluguel mín." defaultValue={filtros.aluguel_min} />
        <input name="aluguel_max" type="number" min="0" placeholder="Aluguel máx." defaultValue={filtros.aluguel_max} />
        <input name="quartos_min" type="number" min="0" placeholder="Quartos mín." defaultValue={filtros.quartos_min} />
        <select name="ordering" defaultValue={filtros.ordering}>
          <option value="">Ordenar</option>
          <option value="aluguel">Menor aluguel</option>
          <option value="-aluguel">Maior aluguel</option>
          <option value="-area">Maior área</option>
          <option value="area">Menor área</option>
        </select>
        <label className="check"><input type="checkbox" name="mobiliado" value="true" defaultChecked={!!filtros.mobiliado} /> Mobiliado</label>
        <label className="check"><input type="checkbox" name="aceita_pets" value="true" defaultChecked={!!filtros.aceita_pets} /> Aceita pets</label>
        <button>Filtrar</button>
      </form>
      {!lista.carregando && !lista.erro && <p className="suave">{lista.total} imóve{lista.total === 1 ? 'l' : 'is'}</p>}
      <ListaImoveis
        lista={lista}
        aoFavoritar={(im) => lista.setItens((l) => l.map((x) => (x.id === im.id ? { ...x, favoritado: !x.favoritado } : x)))}
        vazio={<Vazio>
          Nenhum imóvel com esses filtros.{' '}
          {temFiltro && <button className="link" onClick={() => setParams({})}>Limpar filtros</button>}
        </Vazio>}
      />
    </>
  )
}
