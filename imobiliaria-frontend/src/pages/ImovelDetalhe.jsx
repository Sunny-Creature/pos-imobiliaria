import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from 'backend/api';

export default function ImovelDetalhe({ user }) {
  const { id } = useParams();
  const [imovel, setImovel] = useState(null);
  const [data, setData] = useState('');
  const [hora, setHora] = useState('08:00');
  const [telefone, setTelefone] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [ocupados, setOcupados] = useState([]);

  useEffect(() => {
    api(`/imoveis/${id}/`).then(setImovel);
  }, [id]);

  useEffect(() => {
    if (data && user) {
      api(`/visitas/horarios-ocupados/?data=${data}`).then(setOcupados);
    }
  }, [data, user]);

  const favoritar = async () => {
    await api(`/imoveis/${id}/favoritar/`, { method: 'POST' });
    alert('Adicionado aos favoritos!');
  };

  const agendar = async (e) => {
    e.preventDefault();
    try {
      await api('/visitas/', {
        method: 'POST',
        body: JSON.stringify({ imovel: id, data_hora: `${data}T${hora}:00`, telefone, mensagem }),
      });
      alert('Visita solicitada!');
    } catch (err) {
      alert('Erro ao agendar: ' + err.message);
    }
  };

  if (!imovel) return <p>Carregando...</p>;

  const horarios = ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00'];

  return (
    <article>
      <Link to="/">← Voltar para imóveis</Link>
      <h2 style={{ marginTop: 12 }}>{imovel.titulo}</h2>

      <div className="grid">
        {imovel.fotos?.map((f) => (
          <img key={f.id} src={f.imagem} alt="" style={{ height: 180, width: '100%', objectFit: 'cover' }} />
        ))}
      </div>

      <p style={{ marginTop: 16 }}>{imovel.descricao}</p>
      <p>
        Aluguel: R$ {imovel.aluguel} | Condomínio: R$ {imovel.condominio} |{' '}
        <strong>Total: R$ {imovel.valor_total}</strong>
      </p>
      {imovel.endereco && <p><strong>Endereço:</strong> {imovel.endereco}</p>}

      {user ? (
        <>
          {!user.is_staff && <button onClick={favoritar}>Favoritar</button>}

          {!user.is_staff && (
            <form onSubmit={agendar} style={{ marginTop: 24, borderTop: '1px solid #ccc', paddingTop: 16 }}>
              <h3>Agendar Visita</h3>
              <div className="grid">
                <input type="date" required value={data} onChange={(e) => setData(e.target.value)} />
                <select value={hora} onChange={(e) => setHora(e.target.value)}>
                  {horarios.map((h) => (
                    <option key={h} value={h} disabled={ocupados.includes(h)}>
                      {h} {ocupados.includes(h) ? '(Ocupado)' : ''}
                    </option>
                  ))}
                </select>
                <input placeholder="Telefone" required value={telefone} onChange={(e) => setTelefone(e.target.value)} />
              </div>
              <textarea placeholder="Mensagem (opcional)" value={mensagem} onChange={(e) => setMensagem(e.target.value)} />
              <button type="submit">Solicitar Visita</button>
            </form>
          )}
        </>
      ) : (
        <p><Link to="/login">Entre para agendar uma visita</Link></p>
      )}
    </article>
  );
}
