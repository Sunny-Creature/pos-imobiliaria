import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../auth'
import { Carga, TIPOS, brl, useDados } from '../components'

export default function ImovelDetalhe() {
  const { id } = useParams()
  const { user } = useAuth()
  const nav = useNavigate()
  const { dados: i, carregando, erro, recarregar, setDados } = useDados(() => api.get(`/imoveis/${id}/`), [id, user?.id])
  const [foto, setFoto] = useState(0)

  async function favoritar() {
    try {
      await (i.favoritado ? api.del : api.post)(`/imoveis/${id}/favoritar/`)
      setDados({ ...i, favoritado: !i.favoritado })
    } catch (e) { alert(e.message) }
  }

  return (
    <Carga carregando={carregando} erro={erro} onRetry={recarregar} voltar="/">
      {i && (
        <div className="detalhe">
          <div className="galeria">
            {i.fotos.length ? <img className="principal" src={i.fotos[foto]?.imagem} alt={i.titulo} /> : <div className="sem-foto grande">Sem foto</div>}
            <div className="miniaturas">
              {i.fotos.map((f, n) => <img key={f.id} src={f.imagem} alt="" className={n === foto ? 'on' : ''} onClick={() => setFoto(n)} />)}
            </div>
          </div>
          <div className="info">
            <h1>{i.titulo}</h1>
            <p className="suave">{TIPOS[i.tipo]} · {i.bairro_nome}</p>
            <ul className="caract">
              <li>{i.quartos} quartos</li><li>{i.banheiros} banheiros</li><li>{i.vagas_garagem} vagas</li><li>{i.area} m²</li>
              <li>{i.mobiliado ? 'Mobiliado' : 'Sem mobília'}</li><li>{i.aceita_pets ? 'Aceita pets' : 'Não aceita pets'}</li>
            </ul>
            <div className="valores">
              <p>Aluguel <b>{brl(i.aluguel)}</b></p>
              <p>Condomínio <b>{brl(i.condominio)}</b></p>
              <p className="preco">Total {brl(i.valor_total)}<small> /mês</small></p>
            </div>
            <p>{i.descricao}</p>
            <p className="endereco"><b>Endereço:</b> {i.endereco ?? 'disponível após a confirmação da visita.'}</p>
            <div className="acoes">
              {user?.is_staff ? <Link className="botao" to={`/admin/imoveis/${i.id}`}>Editar imóvel</Link> : (
                <>
                  {user
                    ? <Link className="botao" to={`/imoveis/${i.id}/agendar`}>Agendar visita</Link>
                    : <Link className="botao" to="/entrar" state={{ de: `/imoveis/${i.id}` }}>Entre para agendar</Link>}
                  <button className="sec" onClick={() => (user ? favoritar() : nav('/entrar', { state: { de: `/imoveis/${i.id}` } }))}>
                    {i.favoritado ? '♥ Favoritado' : '♡ Favoritar'}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </Carga>
  )
}
