// Camada única de acesso à API: envia o Bearer token, renova o token uma vez em caso de 401
// e converte erros em ApiError com mensagem amigável.
const BASE = (import.meta.env.VITE_API_URL || 'http://localhost:8000/api').replace(/\/$/, '')

export class ApiError extends Error {
  constructor(status, data) {
    super(mensagem(status, data))
    this.status = status
    this.data = data
  }
}

function mensagem(status, data) {
  if (status === 0) return 'Não foi possível conectar ao servidor.'
  if (status === 404) return 'Não encontrado.'
  if (data?.detail) return [].concat(data.detail).join(' ')
  if (status === 403) return 'Você não tem permissão para fazer isso.'
  if (status === 401) return 'Sessão expirada. Entre novamente.'
  if (status === 400) return 'Corrija os campos destacados.'
  return 'Ocorreu um erro. Tente novamente.'
}

export const tokens = {
  salvar: (t) => { localStorage.setItem('access', t.access); if (t.refresh) localStorage.setItem('refresh', t.refresh) },
  limpar: () => { localStorage.removeItem('access'); localStorage.removeItem('refresh') },
  logado: () => !!localStorage.getItem('access'),
}

let renovando = null
function renovar() {
  const refresh = localStorage.getItem('refresh')
  if (!refresh) return Promise.resolve(false)
  renovando ||= fetch(`${BASE}/auth/renovar/`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh }),
  })
    .then(async (r) => { if (!r.ok) return false; tokens.salvar({ refresh, ...(await r.json()) }); return true })
    .catch(() => false)
    .finally(() => { renovando = null })
  return renovando
}

async function request(path, { method = 'GET', body, auth = true } = {}, jaTentou = false) {
  const headers = {}
  const form = body instanceof FormData
  if (body && !form) headers['Content-Type'] = 'application/json'
  const access = localStorage.getItem('access')
  if (auth && access) headers.Authorization = `Bearer ${access}`

  let r
  try {
    r = await fetch(path.startsWith('http') ? path : BASE + path, {
      method, headers, body: body ? (form ? body : JSON.stringify(body)) : undefined,
    })
  } catch {
    throw new ApiError(0, null)
  }

  if (r.status === 401 && auth && access && !jaTentou) {
    if (await renovar()) return request(path, { method, body, auth }, true)
    tokens.limpar()
    window.dispatchEvent(new Event('auth:logout'))
  }
  if (r.status === 204) return null
  const data = await r.json().catch(() => null)
  if (!r.ok) throw new ApiError(r.status, data)
  return data
}

export function qs(params) {
  const p = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => v !== '' && v != null && v !== false && p.set(k, v))
  const s = p.toString()
  return s ? `?${s}` : ''
}

export const api = {
  get: (path) => request(path),
  post: (path, body) => request(path, { method: 'POST', body }),
  patch: (path, body) => request(path, { method: 'PATCH', body }),
  del: (path) => request(path, { method: 'DELETE' }),
  // Percorre todas as páginas de uma lista.
  async todas(path) {
    let url = path, itens = []
    while (url) { const d = await request(url); itens = itens.concat(d.results); url = d.next }
    return itens
  },
  async login(email, senha) {
    tokens.salvar(await request('/auth/login/', { method: 'POST', auth: false, body: { username: email.trim().toLowerCase(), password: senha } }))
  },
  cadastro: (dados) => request('/auth/cadastro/', { method: 'POST', auth: false, body: dados }),
}
