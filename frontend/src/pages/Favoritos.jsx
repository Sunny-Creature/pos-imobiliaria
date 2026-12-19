import { usePaginado, Vazio } from '../components'
import { ListaImoveis } from './Imoveis'

export default function Favoritos() {
  const lista = usePaginado('/imoveis/favoritos/')
  return (
    <>
      <h1>Favoritos</h1>
      <ListaImoveis
        lista={lista}
        aoFavoritar={(im) => lista.setItens((l) => l.filter((x) => x.id !== im.id))}   // desfavoritar remove da lista
        vazio={<Vazio>Nenhum imóvel favoritado.</Vazio>}
      />
    </>
  )
}
