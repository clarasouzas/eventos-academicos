import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import { useAuth } from '../AuthContext.js'
import AdminLayout from './AdminLayout.jsx'
import AlternarTema from './AlternarTema.jsx'
import Marca from './Marca.jsx'

export default function Layout() {
  const { usuario, sair } = useAuth()
  const [menuAberto, setMenuAberto] = useState(false)
  const admin = usuario?.is_staff
  const { pathname } = useLocation()
  const fecharMenu = () => setMenuAberto(false)

  if (admin && pathname.startsWith('/admin/')) {
    return <AdminLayout><Outlet /></AdminLayout>
  }

  return (
    <div className="aplicacao">
      <header className="cabecalho">
        <div className="container cabecalho-conteudo">
          <NavLink className="marca" to="/" onClick={fecharMenu}>
            <Marca />
          </NavLink>
          {admin && <span className="identificacao-area">Administração</span>}
          <AlternarTema />
          <button
            aria-controls="navegacao-principal"
            aria-expanded={menuAberto}
            className="menu-toggle"
            onClick={() => setMenuAberto(!menuAberto)}
            type="button"
          >
            {menuAberto ? 'Fechar' : 'Menu'} {menuAberto ? <X size={19} strokeWidth={1.8} aria-hidden="true" /> : <Menu size={19} strokeWidth={1.8} aria-hidden="true" />}
          </button>
          <nav id="navegacao-principal" className={`navegacao${menuAberto ? ' navegacao-aberta' : ''}`} aria-label="Navegação principal" onClick={fecharMenu}>
            {admin ? (
              <>
                <NavLink to="/admin/painel">Painel</NavLink>
                <NavLink to="/admin/atividades">Atividades</NavLink>
                <NavLink to="/admin/palestrantes">Palestrantes</NavLink>
                <NavLink to="/perfil">Perfil</NavLink>
              </>
            ) : (
              <>
                <NavLink to="/programacao">Programação</NavLink>
                <NavLink to="/palestrantes">Palestrantes</NavLink>
                {usuario && <NavLink to="/agenda">Minha agenda</NavLink>}
                {usuario && <NavLink to="/certificado">Certificado</NavLink>}
                {usuario && <NavLink to="/perfil">Perfil</NavLink>}
              </>
            )}
          </nav>
          <div className={`cabecalho-acoes${menuAberto ? ' cabecalho-acoes-abertas' : ''}`}>
            {usuario ? (
              <button className="botao botao-contorno botao-pequeno" onClick={() => { sair(); fecharMenu() }} type="button">
                Sair
              </button>
            ) : (
              <>
                <NavLink className="link-entrar" to="/login" onClick={fecharMenu}>Entrar</NavLink>
                <NavLink className="botao botao-primario botao-pequeno" to="/cadastro" onClick={fecharMenu}>
                  Criar conta
                </NavLink>
              </>
            )}
          </div>
        </div>
      </header>
      <main className="conteudo">
        <Outlet />
      </main>
      <footer className="rodape">
        <div className="container rodape-conteudo">
          <span>acadê. — Experiências acadêmicas</span>
          <span>Conhecimento em movimento.</span>
        </div>
      </footer>
    </div>
  )
}
