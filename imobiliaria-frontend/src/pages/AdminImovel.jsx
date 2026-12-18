import { useEffect, useState } from 'react';
import { api } from 'backend/api';

const FORM_INICIAL = {
  titulo: '', tipo: 'casa', bairro: '', endereco: '',
  quartos: 1, banheiros: 1, vagas_garagem: 0, area: 50,
  aluguel: '', condominio: 0, descricao: ''
};

export default function AdminImovel() {
  const [bairros, setBairros] = useState([]);
  const [imoveis, setImoveis] = useState([]);
  const [novoBairro, setNovoBairro] = useState('');
  const [editando, setEditando] = useState(null);
  const [form, setForm] = useState(FORM_INICIAL);

  const carregarTudo = () => {
    api('/bairros/').then((d) => setBairros(d.results || d));
    api('/imoveis/').then((d) => setImoveis(d.results || d));
  };
  useEffect(() => { carregarTudo(); }, []);

  const criarBairro = async (e) => {
    e.preventDefault();
    await api('/bairros/', { method: 'POST', body: JSON.stringify({ nome: novoBairro }) });
    setNovoBairro('');
    carregarTudo();
  };

  const abrirEdicao = async (id) => {
    const detalhe = await api(`/imoveis/${id}/`);
    setEditando(detalhe);
    setForm(detalhe);
  };

  const salvarImovel = async (e) => {
    e.preventDefault();
    const url = editando ? `/imoveis/${editando.id}/` : '/imoveis/';
    const method = editando ? 'PATCH' : 'POST';
    const salvo = await api(url, { method, body: JSON.stringify(form) });
    
    alert('Imóvel salvo! Agora você pode gerenciar as fotos abaixo.');
    abrirEdicao(salvo.id);
    carregarTudo();
  };

  const alternarDisponivel = async (im) => {
    if (im.disponivel && !confirm('Visitas solicitadas serão canceladas. Continuar?')) return;
    await api(`/imoveis/${im.id}/`, { method: 'PATCH', body: JSON.stringify({ disponivel: !im.disponivel }) });
    carregarTudo();
  };

  const enviarFotos = async (files) => {
    for (const file of files) {
      const fd = new FormData();
      fd.append('imagem', file);
      await api(`/imoveis/${editando.id}/fotos/`, { method: 'POST', body: fd });
    }
    abrirEdicao(editando.id);
  };

  const mudarOrdemFoto = async (fotoId, ordem) => {
    await api(`/fotos/${fotoId}/`, { method: 'PATCH', body: JSON.stringify({ ordem: Number(ordem) }) });
    abrirEdicao(editando.id);
  };

  const removerFoto = async (fotoId) => {
    await api(`/fotos/${fotoId}/`, { method: 'DELETE' });
    abrirEdicao(editando.id);
  };

  return (
    <div>
      <h2>Painel do Corretor</h2>

      <article>
        <h4>Bairros</h4>
        <form onSubmit={criarBairro} role="group">
          <input required placeholder="Nome do bairro" value={novoBairro} onChange={(e) => setNovoBairro(e.target.value)} />
          <button type="submit">Adicionar</button>
        </form>
        <small>{bairros.map((b) => `${b.nome} (${b.imoveis_count || 0})`).join(' • ')}</small>
      </article>

      <article>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <h4>Imóveis Cadastrados</h4>
          <button onClick={() => { setEditando(null); setForm(FORM_INICIAL); }}>+ Novo Imóvel</button>
        </div>
        <table>
          <thead><tr><th>Título</th><th>Aluguel</th><th>Disponível</th><th>Ações</th></tr></thead>
          <tbody>
            {imoveis.map((im) => (
              <tr key={im.id}>
                <td>{im.titulo}</td>
                <td>R$ {im.aluguel}</td>
                <td><input type="checkbox" checked={im.disponivel} onChange={() => alternarDisponivel(im)} /></td>
                <td><button className="outline" onClick={() => abrirEdicao(im.id)}>Editar / Fotos</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </article>

      <article>
        <h4>{editando ? `Editando: ${editando.titulo}` : 'Novo Imóvel'}</h4>
        <form onSubmit={salvarImovel}>
          <input required placeholder="Título" value={form.titulo} onChange={(e) => setForm({ ...form, titulo: e.target.value })} />
          <div className="grid">
            <select value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })}>
              <option value="casa">Casa</option>
              <option value="apartamento">Apartamento</option>
              <option value="kitnet">Kitnet</option>
              <option value="sala_comercial">Sala Comercial</option>
            </select>
            <select required value={form.bairro} onChange={(e) => setForm({ ...form, bairro: e.target.value })}>
              <option value="">Bairro...</option>
              {bairros.map((b) => <option key={b.id} value={b.id}>{b.nome}</option>)}
            </select>
          </div>
          <input required placeholder="Endereço" value={form.endereco} onChange={(e) => setForm({ ...form, endereco: e.target.value })} />
          <div className="grid">
            <input required type="number" placeholder="Aluguel" value={form.aluguel} onChange={(e) => setForm({ ...form, aluguel: e.target.value })} />
            <input type="number" placeholder="Condomínio" value={form.condominio} onChange={(e) => setForm({ ...form, condominio: e.target.value })} />
            <input required type="number" placeholder="Área (m²)" value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} />
          </div>
          <textarea required placeholder="Descrição" value={form.descricao} onChange={(e) => setForm({ ...form, descricao: e.target.value })} />
          <button type="submit">Salvar Dados do Imóvel</button>
        </form>

        {editando && (
          <div style={{ marginTop: 20 }}>
            <h5>Fotos (menor ordem = foto de capa)</h5>
            <input type="file" multiple accept="image/*" onChange={(e) => enviarFotos([...e.target.files])} />
            <div className="grid">
              {editando.fotos?.map((f) => (
                <div key={f.id} style={{ border: '1px solid #ddd', padding: 8 }}>
                  <img src={f.imagem} alt="" style={{ height: 100, width: '100%', objectFit: 'cover' }} />
                  <label>Ordem:
                    <input type="number" defaultValue={f.ordem} onBlur={(e) => mudarOrdemFoto(f.id, e.target.value)} />
                  </label>
                  <button className="secondary" onClick={() => removerFoto(f.id)}>Excluir</button>
                </div>
              ))}
            </div>
          </div>
        )}
      </article>
    </div>
  );
}
