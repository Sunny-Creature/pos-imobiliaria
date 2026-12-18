import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from 'backend/api';

export default function VisitaDetalhe({ user }) {
  const { id } = useParams();
  const [visita, setVisita] = useState(null);
  const [imovel, setImovel] = useState(null);
  const [nota, setNota] = useState(5);
  const [comentario, setComentario] = useState('');

  const carregar = async () => {
    const v = await api(`/visitas/${id}/`);
    setVisita(v);
    const im = await api(`/imoveis/${v.imovel}/`);
    setImovel(im);
  };

  useEffect(() => { carregar(); }, [id]);

  const acao = async (endpoint, body = null) => {
    try {
      await api(`/visitas/${id}/${endpoint}/`, {
        method: 'POST',
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      carregar();
    } catch (err) {
      alert('Erro: ' + err.message);
    }
  };

  if (!visita || !imovel) return <p>Carregando...</p>;

  return (
    <article style={{ maxWidth: 600, margin: '0 auto' }}>
      <Link to="/visitas">← Voltar para visitas</Link>
      <h3 style={{ marginTop: 12 }}>Visita #{visita.id} — {imovel.titulo}</h3>

      <p><strong>Data e Hora:</strong> {new Date(visita.data_hora).toLocaleString()}</p>
      <p><strong>Status:</strong> <mark>{visita.status.toUpperCase()}</mark></p>

      <p>
        <strong>Endereço:</strong>{' '}
        {imovel.endereco ? imovel.endereco : <em>Disponível após confirmação do corretor</em>}
      </p>

      <hr />
      <p><strong>Telefone:</strong> {visita.telefone}</p>
      {visita.interessado_nome && <p><strong>Interessado:</strong> {visita.interessado_nome}</p>}
      {visita.mensagem && <p><strong>Mensagem:</strong> {visita.mensagem}</p>}

      <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
        {user?.is_staff && visita.status === 'solicitada' && (
          <button onClick={() => acao('confirmar')}>Confirmar Visita</button>
        )}
        {user?.is_staff && visita.status === 'confirmada' && (
          <button onClick={() => acao('concluir')}>Concluir Visita</button>
        )}
        {['solicitada', 'confirmada'].includes(visita.status) && (
          <button className="secondary" onClick={() => acao('cancelar')}>Cancelar Visita</button>
        )}
      </div>

      {!user?.is_staff && visita.status === 'realizada' && !visita.nota && (
        <form
          style={{ marginTop: 24, borderTop: '1px solid #ccc', paddingTop: 16 }}
          onSubmit={(e) => { e.preventDefault(); acao('avaliar', { nota: Number(nota), comentario }); }}
        >
          <h4>Avaliar Atendimento</h4>
          <label>Nota (1 a 5)
            <select value={nota} onChange={(e) => setNota(e.target.value)}>
              {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} estrelas</option>)}
            </select>
          </label>
          <textarea placeholder="Comentário (opcional)" value={comentario} onChange={(e) => setComentario(e.target.value)} />
          <button type="submit">Enviar Avaliação</button>
        </form>
      )}

      {visita.nota && (
        <div style={{ marginTop: 20, padding: 12, background: '#f4f4f4', borderRadius: 6 }}>
          <strong>Avaliação:</strong> {visita.nota}/5
          {visita.comentario && <p style={{ margin: '4px 0 0' }}>{visita.comentario}</p>}
        </div>
      )}
    </article>
  );
}
