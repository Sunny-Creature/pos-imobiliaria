import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from 'backend/api';

export default function Login({ onLogin }) {
  const [modoCadastro, setModoCadastro] = useState(false);
  const [form, setForm] = useState({ username: '', email: '', password: '' });
  const navigate = useNavigate();

  const enviar = async (e) => {
    e.preventDefault();
    try {
      if (modoCadastro) {
        await api('/auth/registro/', { method: 'POST', body: JSON.stringify(form) });
        alert('Conta criada! Agora faça login.');
        setModoCadastro(false);
        return;
      }

      const res = await api('/auth/login/', {
        method: 'POST',
        body: JSON.stringify({ username: form.username, password: form.password }),
      });

      localStorage.setItem('token', res.access || res.token);
      const perfil = await api('/auth/me/');
      onLogin(perfil);
      navigate('/');
    } catch (err) {
      alert('Erro: ' + err.message);
    }
  };

  return (
    <article style={{ maxWidth: 420, margin: '0 auto' }}>
      <h3>{modoCadastro ? 'Criar Conta' : 'Entrar'}</h3>
      <form onSubmit={enviar}>
        <input required placeholder="Usuário" onChange={(e) => setForm({ ...form, username: e.target.value })} />
        {modoCadastro && (
          <input required type="email" placeholder="E-mail" onChange={(e) => setForm({ ...form, email: e.target.value })} />
        )}
        <input required type="password" placeholder="Senha" onChange={(e) => setForm({ ...form, password: e.target.value })} />
        <button type="submit">{modoCadastro ? 'Cadastrar' : 'Entrar'}</button>
      </form>
      <a href="#trocar" onClick={(e) => { e.preventDefault(); setModoCadastro(!modoCadastro); }}>
        {modoCadastro ? 'Já tem conta? Entrar' : 'Não tem conta? Criar conta'}
      </a>
    </article>
  );
}
