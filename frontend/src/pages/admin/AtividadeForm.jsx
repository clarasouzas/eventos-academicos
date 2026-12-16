import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { api } from '../../api/client.js'
import CampoErro from '../../components/CampoErro.jsx'
import Carregando from '../../components/Carregando.jsx'
import Erro from '../../components/Erro.jsx'
import { useApi, usePaginado } from '../../hooks/useApi.js'
import { dataParaApi, dataParaFormulario, imagemUrl } from '../../formatos.js'

const inicial = {
  titulo: '',
  descricao: '',
  tipo: 'palestra',
  palestrantes: [],
  local: '',
  inicio: '',
  fim: '',
  vagas: 1,
  imagem: '',
}

export default function AdminAtividadeForm() {
  const { id } = useParams()
  const navegar = useNavigate()
  const existente = useApi(id ? `/atividades/${id}/` : null, Boolean(id))
  const palestrantes = usePaginado('/palestrantes/?ordering=nome')
  const [formulario, setFormulario] = useState(inicial)
  const [imagem, setImagem] = useState(null)
  const [erro, setErro] = useState(null)
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    if (!existente.dados) return
    const dados = existente.dados
    setFormulario({
      titulo: dados.titulo,
      descricao: dados.descricao || '',
      tipo: dados.tipo,
      palestrantes: dados.palestrantes.map(item => String(item.id)),
      local: dados.local,
      inicio: dataParaFormulario(dados.inicio),
      fim: dataParaFormulario(dados.fim),
      vagas: dados.vagas,
      imagem: dados.imagem || '',
    })
  }, [existente.dados])

  function atualizar(evento) {
    const { name, value, selectedOptions } = evento.target
    setFormulario(atual => ({
      ...atual,
      [name]: name === 'palestrantes'
        ? Array.from(selectedOptions, opcao => opcao.value)
        : value,
    }))
  }

  async function enviar(evento) {
    evento.preventDefault()
    setErro(null)
    setEnviando(true)
    const dados = new FormData()
    Object.entries(formulario).forEach(([campo, valor]) => {
      if (campo === 'imagem') return
      if (campo === 'palestrantes') {
        valor.forEach(idPalestrante => dados.append(campo, idPalestrante))
      } else {
        dados.append(campo, campo === 'inicio' || campo === 'fim'
          ? dataParaApi(valor, existente.dados?.[campo])
          : valor)
      }
    })
    if (imagem) dados.append('imagem', imagem)
    try {
      await api(id ? `/atividades/${id}/` : '/atividades/', {
        method: id ? 'PATCH' : 'POST',
        body: dados,
      })
      navegar('/admin/atividades', { state: { sucesso: id ? 'Atividade atualizada.' : 'Atividade cadastrada.' } })
    } catch (falha) {
      setErro(falha)
    } finally {
      setEnviando(false)
    }
  }

  if (id && existente.carregando) return <div className="container pagina"><Carregando /></div>
  if (id && existente.erro) return <div className="container pagina"><Erro erro={existente.erro} tentarNovamente={existente.recarregar} /></div>

  const opcoesPalestrantes = Array.from(new Map(
    [...(existente.dados?.palestrantes || []), ...palestrantes.itens].map(item => [item.id, item]),
  ).values())

  return (
    <div className="container pagina pagina-form-admin">
      <Link className="voltar" to="/admin/atividades"><ArrowLeft size={17} strokeWidth={1.8} aria-hidden="true" /> Atividades</Link>
      <div className="cabecalho-pagina"><div><span className="sobretitulo texto-verde">ADMINISTRAÇÃO</span><h1>{id ? 'Editar atividade.' : 'Nova atividade.'}</h1></div></div>
      {erro && <Erro erro={erro} />}
      {palestrantes.erro && <Erro erro={palestrantes.erro} tentarNovamente={palestrantes.recarregar} />}
      <form className="formulario-admin" onSubmit={enviar}>
        <div className="form-secao campo-largo"><span>01</span><div><h2>Sobre a atividade</h2><p>As informações que aparecem na programação.</p></div></div>
        <label className="campo campo-largo">Título<input maxLength="200" name="titulo" onChange={atualizar} required value={formulario.titulo} /><CampoErro erro={erro?.dados?.titulo} /></label>
        <label className="campo">Tipo<select name="tipo" onChange={atualizar} value={formulario.tipo}><option value="palestra">Palestra</option><option value="minicurso">Minicurso</option><option value="oficina">Oficina</option><option value="mesa_redonda">Mesa-redonda</option></select><CampoErro erro={erro?.dados?.tipo} /></label>
        <label className="campo campo-largo">Descrição<textarea name="descricao" onChange={atualizar} rows="5" value={formulario.descricao} /><CampoErro erro={erro?.dados?.descricao} /></label>
        <div className="form-secao campo-largo"><span>02</span><div><h2>Participação e agenda</h2><p>Defina quem conduz, quando e onde acontece.</p></div></div>
        <label className="campo campo-largo">Palestrantes (use Ctrl/Cmd para selecionar mais de um)
          <select multiple name="palestrantes" onChange={atualizar} required size="5" value={formulario.palestrantes}>
            {opcoesPalestrantes.map(item => <option key={item.id} value={item.id}>{item.nome}</option>)}
          </select>
          <CampoErro erro={erro?.dados?.palestrantes} />
        </label>
        {palestrantes.temMais && <button className="botao botao-contorno botao-pequeno" onClick={palestrantes.carregarMais} type="button">Carregar mais palestrantes</button>}
        <label className="campo">Local<input maxLength="100" name="local" onChange={atualizar} required value={formulario.local} /><CampoErro erro={erro?.dados?.local} /></label>
        <label className="campo">Vagas<input min="1" name="vagas" onChange={atualizar} required type="number" value={formulario.vagas} /><CampoErro erro={erro?.dados?.vagas} /></label>
        <label className="campo">Início (horário local)<input name="inicio" onChange={atualizar} required type="datetime-local" value={formulario.inicio} /><CampoErro erro={erro?.dados?.inicio} /></label>
        <label className="campo">Fim (horário local)<input name="fim" onChange={atualizar} required type="datetime-local" value={formulario.fim} /><CampoErro erro={erro?.dados?.fim} /></label>
        <div className="form-secao campo-largo"><span>03</span><div><h2>Imagem</h2><p>Adicione uma imagem para identificar a atividade.</p></div></div>
        <label className="campo campo-largo">Imagem da atividade<input accept="image/*" onChange={evento => setImagem(evento.target.files?.[0] || null)} type="file" /><CampoErro erro={erro?.dados?.imagem} /></label>
        {formulario.imagem && <img className="miniatura-form" src={imagemUrl(formulario.imagem)} alt="Imagem atual da atividade" />}
        <div className="acoes-form campo-largo">
          <Link className="botao botao-contorno" to="/admin/atividades">Cancelar</Link>
          <button className="botao botao-primario" disabled={enviando} type="submit">{enviando ? 'Salvando...' : 'Salvar atividade'}</button>
        </div>
      </form>
    </div>
  )
}
