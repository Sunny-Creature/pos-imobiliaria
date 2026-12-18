import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from 'backend/api';

export default function Imoveis() {
  const [imoveis, setImoveis] = useState([]);
  const [bairros, setBairros] = useState([]);
  const [params, setParams] = useSearchParams();

  useEffect(() => {
    api('/bairros/').then((d) => setBairros(d.results || d));
  }, []);

  useEffect(() => {
    api(`/imoveis/?${params.toString()}`).then((d) => setImoveis(d.results || d));
  }, [params]);

  const filtrar = (chave, valor) => {
    const novos = new URLSearchParams(params);
    valor ? novos.set(chave, valor) : novos.delete(chave);
    setParams(novos);
  };

  return (
    <div>
      <h2>Imóveis Disponíveis</h2>
      
      <div className="grid">
        <select value={params.get('tipo') || ''} onChange={(e) => filtrar('tipo', e.target.value)}>
          <option value="">Todos os tipos</option>
          <option value="casa">Casa</option>
          <option value="apartamento">Apartamento</option>
          <option value="kitnet">Kitnet</option>
          <option value="sala_comercial">Sala Comercial</option>
        </select>

        <select value={params.get('bairro') || ''} onChange={(e) => filtrar('bairro', e.target.value)}>
          <option value="">Todos os bairros</option>
          {bairros.map((b) => <option key={b.id} value={b.id}>{b.nome}</option>)}
        </select>

        <input
          type="number"
          placeholder="Aluguel máx."
          value={params.get('aluguel_max') || ''}
          onChange={(e) => filtrar('aluguel_max', e.target.value)}
        />

        <select value={params.get('ordering') || ''} onChange={(e) => filtrar('ordering', e.target.value)}>
          <option value="">Ordenar por...</option>
          <option value="aluguel">Menor aluguel</option>
          <option value="-aluguel">Maior aluguel</option>
          <option value="area">Menor área</option>
          <option value="-area">Maior área</option>
        </select>

        <button className="secondary outline" onClick={() => setParams({})}>Limpar</button>
      </div>

      {imoveis.length === 0 && (
        <p>Nenhum imóvel com esses filtros. <button className="outline" onClick={() => setParams({})}>Limpar filtros</button></p>
      )}

      <div className="grid">
        {imoveis.map((im) => (
          <article key={im.id}>
            {im.foto_capa && <img src={im.foto_capa} alt={im.titulo} style={{ width: '100%', height: 160, objectFit: 'cover' }} />}
            <h4>{im.titulo}</h4>
            <p>{im.quartos} quartos • {im.area}m²</p>
            <p><strong>Total: R$ {im.valor_total}</strong></p>
            <Link to={`/imoveis/${im.id}`} role="button">Ver detalhes</Link>
          </article>
        ))}
      </div>
    </div>
  );
}
