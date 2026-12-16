export function resumirAtividades(atividades, agora = new Date()) {
  const futuras = atividades
    .filter(atividade => new Date(atividade.inicio) > agora)
    .sort((a, b) => new Date(a.inicio) - new Date(b.inicio))
  return {
    total: atividades.length,
    comVagas: atividades.filter(atividade => atividade.vagas_restantes > 0).length,
    esgotadas: atividades.filter(atividade => atividade.vagas_restantes === 0).length,
    proximas: futuras.slice(0, 5),
  }
}

export function resumirInscricoes(inscricoes) {
  return {
    total: inscricoes.length,
    participantes: new Set(inscricoes.map(inscricao => inscricao.participante.id)).size,
  }
}
