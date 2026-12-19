import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../auth'
import { Campo, ErroGeral } from '../components'

function useEnvio(acao) {
  const [erro, setErro] = useState(null)
  const [enviando, setEnviando] = useState(false)
  async function enviar(e) {
    e.preventDefault()
    setErro(null); setEnviando(true)
    try { await acao(Object.fromEntries(new FormData(e.target)), e.target) } catch (err) { setErro(err) } finally { setEnviando(false) }
  }
  return { erro, enviando, enviar, setErro }
}

export function Login() {
  const { entrar } = useAuth()
  const nav = useNavigate()
  const { state } = useLocation()
  const { erro, enviando, enviar } = useEnvio(async (d) => {
    const perfil = await entrar(d.email, d.senha)
    nav(state?.de || (perfil.is_staff ? '/admin' : '/'), { replace: true })
  })
  return (
    <form className="form estreito" onSubmit={enviar}>
      <h1>Entrar</h1>
      <Campo label="E-mail" name="username" erro={erro}><input name="email" type="email" required autoComplete="username" /></Campo>
      <Campo label="Senha" name="password" erro={erro}><input name="senha" type="password" required autoComplete="current-password" /></Campo>
      {erro?.status === 401 && <p className="msg-erro">E-mail ou senha incorretos.</p>}
      {erro && erro.status !== 401 && <ErroGeral erro={erro} />}
      <button disabled={enviando}>{enviando ? 'Entrando…' : 'Entrar'}</button>
      <p>Não tem conta? <Link to="/cadastro">Criar conta</Link></p>
    </form>
  )
}

export function Cadastro() {
  const { entrar } = useAuth()
  const nav = useNavigate()
  const { erro, enviando, enviar, setErro } = useEnvio(async (d) => {
    if (d.senha !== d.confirma) { setErro({ status: 400, data: { confirma: 'As senhas não coincidem.' } }); return }
    await api.cadastro({ nome: d.nome, email: d.email, senha: d.senha })
    await entrar(d.email, d.senha)
    nav('/', { replace: true })
  })
  return (
    <form className="form estreito" onSubmit={enviar}>
      <h1>Criar conta</h1>
      <Campo label="Nome" name="nome" erro={erro}><input name="nome" required /></Campo>
      <Campo label="E-mail" name="email" erro={erro}><input name="email" type="email" required /></Campo>
      <Campo label="Senha" name="senha" erro={erro}><input name="senha" type="password" required autoComplete="new-password" /></Campo>
      <Campo label="Confirmar senha" name="confirma" erro={erro}><input name="confirma" type="password" required autoComplete="new-password" /></Campo>
      <ErroGeral erro={erro?.data?.confirma ? null : erro} />
      <button disabled={enviando}>{enviando ? 'Criando…' : 'Criar conta'}</button>
      <p>Já tem conta? <Link to="/entrar">Entrar</Link></p>
    </form>
  )
}

export function Perfil() {
  const { user, setUser, sair } = useAuth()
  const nav = useNavigate()
  const [ok, setOk] = useState(false)
  const { erro, enviando, enviar } = useEnvio(async (d) => {
    setUser(await api.patch('/auth/eu/', { nome: d.nome }))
    setOk(true)
  })
  return (
    <form className="form estreito" onSubmit={(e) => { setOk(false); enviar(e) }}>
      <h1>Meu perfil</h1>
      <p className="suave">{user.email}{user.is_staff && ' · Administrador'}</p>
      <Campo label="Nome" name="nome" erro={erro}><input name="nome" defaultValue={user.nome} required /></Campo>
      <ErroGeral erro={erro} />
      {ok && <p className="msg-ok">Perfil atualizado.</p>}
      <button disabled={enviando}>Salvar</button>
      <Link to="/perfil/senha">Alterar senha</Link>
      <button type="button" className="sec" onClick={() => { sair(); nav('/') }}>Sair</button>
    </form>
  )
}

export function AlterarSenha() {
  const nav = useNavigate()
  const { erro, enviando, enviar, setErro } = useEnvio(async (d) => {
    if (d.nova_senha !== d.confirma) { setErro({ status: 400, data: { confirma: 'As senhas não coincidem.' } }); return }
    await api.post('/auth/alterar-senha/', { senha_atual: d.senha_atual, nova_senha: d.nova_senha })
    alert('Senha alterada com sucesso.')
    nav('/perfil')
  })
  return (
    <form className="form estreito" onSubmit={enviar}>
      <h1>Alterar senha</h1>
      <Campo label="Senha atual" name="senha_atual" erro={erro}><input name="senha_atual" type="password" required /></Campo>
      <Campo label="Nova senha" name="nova_senha" erro={erro}><input name="nova_senha" type="password" required autoComplete="new-password" /></Campo>
      <Campo label="Confirmar nova senha" name="confirma" erro={erro}><input name="confirma" type="password" required autoComplete="new-password" /></Campo>
      <ErroGeral erro={erro?.data?.confirma ? null : erro} />
      <button disabled={enviando}>Alterar senha</button>
    </form>
  )
}
