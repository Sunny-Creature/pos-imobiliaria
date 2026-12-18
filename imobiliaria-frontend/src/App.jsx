import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';
import { api } from './api';
import Imoveis from './pages/Imoveis';
import ImovelDetalhe from './pages/ImovelDetalhe';
import Favoritos from './pages/Favoritos';
import Visitas from './pages/Visitas';
import VisitaDetalhe from './pages/VisitaDetalhe';
import AdminImovel from './pages/AdminImovel';
import Login from './pages/Login';
import Perfil from './pages/Perfil';

export default function App() {
  const [user, setUser] = useState(null);

  useEffect(() => {
    if (localStorage.getItem('token')) {
      api('/auth/me/').then(setUser).catch(() => localStorage.removeItem('token'));
    }
  }, []);

  const sair = () => {
    localStorage.removeItem('token');
    setUser(null);
  };

  return (
    <BrowserRouter>
      <header className="container">
        <nav>
          <ul><li><strong>Imobiliária</strong></li></ul>
          <ul>
            <li><Link to="/">Imóveis</Link></li>
            {user && !user.is_staff && <li><Link to="/favoritos">Favoritos</Link></li>}
            {user && <li><Link to="/visitas">{user.is_staff ? 'Agenda' : 'Minhas Visitas'}</Link></li>}
            {user?.is_staff && <li><Link to="/admin">Painel Admin</Link></li>}
            {user && <li><Link to="/perfil">Perfil</Link></li>}
            {user ? (
              <li><button className="outline" onClick={sair}>Sair ({user.username})</button></li>
            ) : (
              <li><Link to="/login" role="button">Entrar</Link></li>
            )}
          </ul>
        </nav>
      </header>

      <main className="container">
        <Routes>
          <Route path="/" element={<Imoveis />} />
          <Route path="/imoveis/:id" element={<ImovelDetalhe user={user} />} />
          <Route path="/favoritos" element={<Favoritos />} />
          <Route path="/visitas" element={<Visitas user={user} />} />
          <Route path="/visitas/:id" element={<VisitaDetalhe user={user} />} />
          <Route path="/admin" element={<AdminImovel />} />
          <Route path="/login" element={<Login onLogin={setUser} />} />
          <Route path="/perfil" element={<Perfil user={user} onUpdate={setUser} />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}
