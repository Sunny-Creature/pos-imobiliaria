import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from 'backend/api';

export default function Favoritos() {
  const [lista, setLista] = useState([]);

  const carregar = () => api('/imoveis/favoritos/').then((d) => setLista(d.results || d));
  useEffect(() => { carregar(); }, []);

  const remover = async (id) => {
    await api(`/imoveis/${id}/favoritar/`, { method: 'DELETE' });
    carregar();
  };

  return (
    <div>
      <h2>Meus Favoritos</h2>
      {lista.length === 0 && <p>Nenhum imóvel favoritado.</p>}
      <div className="grid">
        {lista.map((im) => (
          <article key={im.id}>
            {im.foto_capa && <img src={im.foto_capa} alt={im.titulo} style={{ height: 150, width: '100%', objectFit: 'cover' }} />}
            <h4>{im.titulo}</h4>
            <p><strong>Total: R$ {im.valor_total}</strong></p>
            <div style={{ display: 'flex', gap: 8 }}>
              <Link to={`/imoveis/${im.id}`} role="button">Ver</Link>
              <button className="secondary outline" onClick={() => remover(im.id)}>Remover</button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
