import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from './auth'
import Imoveis from './pages/Imoveis'
import ImovelDetalhe from './pages/ImovelDetalhe'
import Favoritos from './pages/Favoritos'
import { Agendar, MinhasVisitas, VisitaDetalhe } from './pages/Visitas'
import { Agenda, AdminImoveis, ImovelForm, Bairros } from './pages/Admin'
import { Cadastro, Login, Perfil, AlterarSenha } from './pages/Conta'

function Protegida({ admin, usuario, children }) {
  const { user, carregando } = useAuth()
  const loc = useLocation()
  if (carregando) return <p className="estado">Carregando…</p>
  if (!user) return <Navigate to="/entrar" state={{ de: loc.pathname + loc.search }} replace />
  if (admin && !user.is_staff) return <Navigate to="/" replace />
  if (usuario && user.is_staff) return <Navigate to="/admin" replace />
  return children
}

function Menu() {
  const { user } = useAuth()
  const links = !user
    ? [['/', 'Imóveis'], ['/entrar', 'Entrar'], ['/cadastro', 'Criar conta']]
    : user.is_staff
      ? [['/admin', 'Agenda'], ['/admin/imoveis', 'Imóveis'], ['/admin/bairros', 'Bairros'], ['/perfil', 'Perfil']]
      : [['/', 'Imóveis'], ['/favoritos', 'Favoritos'], ['/visitas', 'Minhas visitas'], ['/perfil', 'Perfil']]
  return (
    <header className="topo">
      <Link to="/" className="logo">🏠 Casa Certa</Link>
      <nav>{links.map(([to, nome]) => <NavLink key={to} to={to} end={to === '/' || to === '/admin'}>{nome}</NavLink>)}</nav>
    </header>
  )
}

export default function App() {
  return (
    <>
      <Menu />
      <main>
        <Routes>
          <Route path="/" element={<Imoveis />} />
          <Route path="/imoveis/:id" element={<ImovelDetalhe />} />
          <Route path="/imoveis/:id/agendar" element={<Protegida usuario><Agendar /></Protegida>} />
          <Route path="/favoritos" element={<Protegida usuario><Favoritos /></Protegida>} />
          <Route path="/visitas" element={<Protegida usuario><MinhasVisitas /></Protegida>} />
          <Route path="/visitas/:id" element={<Protegida><VisitaDetalhe /></Protegida>} />
          <Route path="/entrar" element={<Login />} />
          <Route path="/cadastro" element={<Cadastro />} />
          <Route path="/perfil" element={<Protegida><Perfil /></Protegida>} />
          <Route path="/perfil/senha" element={<Protegida><AlterarSenha /></Protegida>} />
          <Route path="/admin" element={<Protegida admin><Agenda /></Protegida>} />
          <Route path="/admin/imoveis" element={<Protegida admin><AdminImoveis /></Protegida>} />
          <Route path="/admin/imoveis/novo" element={<Protegida admin><ImovelForm /></Protegida>} />
          <Route path="/admin/imoveis/:id" element={<Protegida admin><ImovelForm /></Protegida>} />
          <Route path="/admin/bairros" element={<Protegida admin><Bairros /></Protegida>} />
          <Route path="*" element={<div className="estado"><p>Página não encontrada.</p><Link to="/">Voltar ao início</Link></div>} />
        </Routes>
      </main>
    </>
  )
}
