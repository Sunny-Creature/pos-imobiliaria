import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api, tokens } from './api'

const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [carregando, setCarregando] = useState(tokens.logado())

  const carregarPerfil = useCallback(async () => {
    try { setUser(await api.get('/auth/eu/')) } catch { setUser(null) } finally { setCarregando(false) }
  }, [])

  useEffect(() => { if (tokens.logado()) carregarPerfil() }, [carregarPerfil])
  useEffect(() => {   // o wrapper avisa quando o refresh falha
    const sair = () => setUser(null)
    window.addEventListener('auth:logout', sair)
    return () => window.removeEventListener('auth:logout', sair)
  }, [])

  async function entrar(email, senha) {
    await api.login(email, senha)
    const perfil = await api.get('/auth/eu/')
    setUser(perfil)
    return perfil
  }
  function sair() { tokens.limpar(); setUser(null) }

  return <AuthContext.Provider value={{ user, carregando, entrar, sair, setUser }}>{children}</AuthContext.Provider>
}
