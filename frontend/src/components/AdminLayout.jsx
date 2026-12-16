import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { CalendarDays, ExternalLink, LayoutDashboard, LogOut, Menu, Mic2, UserRound, X } from 'lucide-react'
import { useAuth } from '../AuthContext.js'
import AlternarTema from './AlternarTema.jsx'
import Marca from './Marca.jsx'

function Breadcrumbs({ caminho }) {
  const atividades = caminho.startsWith('/admin/atividades')
  const palestrantes = caminho.startsWith('/admin/palestrantes')
  const grupo = atividades ? 'Atividades' : palestrantes ? 'Palestrantes' : null
  const detalhe = caminho.endsWith('/nova') || caminho.endsWith('/novo')
    ? 'Novo cadastro'
    : caminho.endsWith('/editar') ? 'Edição' : caminho.endsWith('/inscritos') ? 'Inscritos' : null

  return (
    <nav className="admin-breadcrumb" aria-label="Caminho da página">
      {grupo ? <Link to="/admin/painel">Painel</Link> : <span aria-current="page">Painel</span>}
      {grupo && <><span aria-hidden="true">/</span>{detalhe ? <Link to={atividades ? '/admin/atividades' : '/admin/palestrantes'}>{grupo}</Link> : <span aria-current="page">{grupo}</span>}</>}
      {detalhe && <><span aria-hidden="true">/</span><span aria-current="page">{detalhe}</span></>}
    </nav>
  )
}

export default function AdminLayout({ children }) {
  const { usuario, sair } = useAuth()
  const { pathname } = useLocation()
  const [menuAberto, setMenuAberto] = useState(false)

  useEffect(() => setMenuAberto(false), [pathname])
  useEffect(() => {
    if (!menuAberto) return undefined
    const fecharComEscape = evento => {
      if (evento.key === 'Escape') setMenuAberto(false)
    }
    window.addEventListener('keydown', fecharComEscape)
    return () => window.removeEventListener('keydown', fecharComEscape)
  }, [menuAberto])

  return (
    <div className="admin-shell">
      <header className="admin-topbar">
        <Link className="marca admin-marca" to="/admin/painel" aria-label="acadê, painel de gestão">
          <Marca />
        </Link>
        <button className="admin-menu-toggle" type="button" aria-controls="admin-navegacao" aria-expanded={menuAberto} onClick={() => setMenuAberto(!menuAberto)}>
          {menuAberto ? <X size={20} strokeWidth={1.8} aria-hidden="true" /> : <Menu size={20} strokeWidth={1.8} aria-hidden="true" />} <span className="sr-only">{menuAberto ? 'Fechar menu' : 'Abrir menu'}</span>
        </button>
        <Breadcrumbs caminho={pathname} />
        <AlternarTema />
        <Link className="admin-conta" to="/perfil" aria-label={`Perfil de ${usuario.nome || usuario.email}`}>
          <span className="admin-avatar" aria-hidden="true">{(usuario.nome || usuario.email).slice(0, 1).toUpperCase()}</span>
          <span><strong>{usuario.nome || usuario.email}</strong><small>Administrador</small></span>
        </Link>
      </header>
      <div className="admin-corpo">
        {menuAberto && <button className="admin-menu-fundo" type="button" aria-label="Fechar menu" onClick={() => setMenuAberto(false)} />}
        <aside id="admin-navegacao" className={`admin-sidebar${menuAberto ? ' admin-sidebar-aberta' : ''}`}>
          <nav aria-label="Navegação administrativa">
            <p className="admin-grupo">VISÃO GERAL</p>
            <NavLink to="/admin/painel" onClick={() => setMenuAberto(false)}><LayoutDashboard size={19} strokeWidth={1.8} aria-hidden="true" /> Painel</NavLink>
            <p className="admin-grupo">GERENCIAMENTO</p>
            <NavLink to="/admin/atividades" onClick={() => setMenuAberto(false)}><CalendarDays size={19} strokeWidth={1.8} aria-hidden="true" /> Atividades</NavLink>
            <NavLink to="/admin/palestrantes" onClick={() => setMenuAberto(false)}><Mic2 size={19} strokeWidth={1.8} aria-hidden="true" /> Palestrantes</NavLink>
            <p className="admin-grupo">CONTA</p>
            <Link to="/perfil"><UserRound size={19} strokeWidth={1.8} aria-hidden="true" /> Meu perfil</Link>
            <Link to="/programacao"><ExternalLink size={19} strokeWidth={1.8} aria-hidden="true" /> Ver programação</Link>
          </nav>
          <button className="admin-sair" onClick={sair} type="button">Sair da conta <LogOut size={18} strokeWidth={1.8} aria-hidden="true" /></button>
        </aside>
        <main className="admin-conteudo">{children}</main>
      </div>
    </div>
  )
}
