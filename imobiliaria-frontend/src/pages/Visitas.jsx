import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from 'backend/api';

export default function Visitas({ user }) {
  const [visitas, setVisitas] = useState([]);
  const [offsetSemana, setOffsetSemana] = useState(0);
  const [filtroStatus, setFiltroStatus] = useState('');

  const getDiasSemana = () => {
    const hoje = new Date();
    const segunda = new Date(hoje);
    segunda.setDate(hoje.getDate() - ((hoje.getDay() + 6) % 7) + offsetSemana * 7);
    
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(segunda);
      d.setDate(segunda.getDate() + i);
      return d.toISOString().split('T')[0];
    });
  };

  const diasSemana = getDiasSemana();

  const carregar = () => {
    const query = new URLSearchParams({ ordering: user?.is_staff ? 'data_hora' : '-data_hora' });
    if (filtroStatus) query.set('status', filtroStatus);
    api(`/visitas/?${query.toString()}`).then((d) => setVisitas(d.results || d));
  };

  useEffect(() => { carregar(); }, [filtroStatus, offsetSemana]);

  const acao = async (id, endpoint, body = null) => {
    try {
      await api(`/visitas/${id}/${endpoint}/`, {
        method: 'POST',
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      carregar();
    } catch (err) {
      alert('Ação não permitida: ' + err.message);
    }
  };

  const visitasExibidas = user?.is_staff
    ? visitas.filter((v) => diasSemana.includes(v.data_hora.split('T')[0]))
    : visitas;

  return (
    <div>
      <h2>{user?.is_staff ? 'Agenda da Semana (Corretor)' : 'Minhas Visitas'}</h2>

      {user?.is_staff && (
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 16 }}>
          <button className="outline" onClick={() => setOffsetSemana(offsetSemana - 1)}>← Anterior</button>
          <strong>{diasSemana[0]} até {diasSemana[6]}</strong>
          <button className="outline" onClick={() => setOffsetSemana(offsetSemana + 1)}>Próxima →</button>

          <select style={{ width: 180, marginBottom: 0, marginLeft: 'auto' }} value={filtroStatus} onChange={(e) => setFiltroStatus(e.target.value)}>
            <option value="">Todos os status</option>
            <option value="solicitada">Solicitadas</option>
            <option value="confirmada">Confirmadas</option>
            <option value="realizada">Realizadas</option>
          </select>
        </div>
      )}

      {visitasExibidas.length === 0 && <p>Nenhuma visita neste período.</p>}

      {visitasExibidas.map((v) => (
        <article
          key={v.id}
          style={{
            borderLeft: v.status === 'solicitada' ? '5px solid orange' : '5px solid #ccc',
            padding: 12,
          }}
        >
          <p>
            <strong>Imóvel #{v.imovel}</strong> — {new Date(v.data_hora).toLocaleString()}
          </p>
          <p>Status: <strong>{v.status.toUpperCase()}</strong> | Tel: {v.telefone}</p>

          <div style={{ display: 'flex', gap: 8 }}>
            <Link to={`/visitas/${v.id}`} role="button" className="outline">Ver detalhes</Link>
            {user?.is_staff && v.status === 'solicitada' && (
              <button onClick={() => acao(v.id, 'confirmar')}>Confirmar</button>
            )}
            {user?.is_staff && v.status === 'confirmada' && (
              <button onClick={() => acao(v.id, 'concluir')}>Concluir</button>
            )}
            {['solicitada', 'confirmada'].includes(v.status) && (
              <button className="secondary" onClick={() => acao(v.id, 'cancelar')}>Cancelar</button>
            )}
          </div>
        </article>
      ))}
    </div>
  );
}
