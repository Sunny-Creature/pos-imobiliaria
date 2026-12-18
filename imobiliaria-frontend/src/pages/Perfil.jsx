import { useState } from 'react';
import { api } from 'backend/api';

export default function Perfil({ user, onUpdate }) {
  const [form, setForm] = useState({
    first_name: user?.first_name || '',
    email: user?.email || '',
  });

  if (!user) return <p>Faça login para ver seu perfil.</p>;

  const salvar = async (e) => {
    e.preventDefault();
    try {
      const atualizado = await api('/auth/me/', {
        method: 'PATCH',
        body: JSON.stringify(form),
      });
      onUpdate(atualizado);
      alert('Perfil atualizado!');
    } catch (err) {
      alert('Erro ao atualizar: ' + err.message);
    }
  };

  return (
    <article style={{ maxWidth: 420, margin: '0 auto' }}>
      <h3>Meu Perfil</h3>
      <p><strong>Usuário:</strong> {user.username} ({user.is_staff ? 'Administrador' : 'Interessado'})</p>
      
      <form onSubmit={salvar}>
        <label>Nome
          <input value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} />
        </label>
        <label>E-mail
          <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </label>
        <button type="submit">Salvar Alterações</button>
      </form>
    </article>
  );
}
