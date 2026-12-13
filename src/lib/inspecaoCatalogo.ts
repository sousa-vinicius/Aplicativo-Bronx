// Itens dos checklists de frota, conforme o documento "Checklist de Controle de Frota"
// da BRONX Engenharia. Cada item tem um código fixo: é ele que fica gravado no banco,
// então dá para corrigir o texto de um item sem perder o histórico.
//
//   seguranca → falha que compromete a segurança (gera alerta de "não usar")
//   avaria    → marcar NC neste item exige foto

export type TipoInspecao = "diario" | "semanal"
export type Resposta = "OK" | "NC" | "NA"

export interface ItemCatalogo {
  codigo: string
  texto: string
  seguranca?: boolean
  avaria?: boolean
}

export interface SecaoCatalogo {
  codigo: string
  titulo: string
  itens: ItemCatalogo[]
}

export const DIARIO: SecaoCatalogo[] = [
  {
    codigo: "externa",
    titulo: "Inspeção externa",
    itens: [
      { codigo: "d_pneus_condicao", texto: "Pneus em condições adequadas, sem cortes ou deformações", seguranca: true, avaria: true },
      { codigo: "d_pneus_calibragem", texto: "Pneus calibrados visualmente e sem aparência de baixa pressão", seguranca: true },
      { codigo: "d_rodas", texto: "Rodas e parafusos aparentemente íntegros", seguranca: true, avaria: true },
      { codigo: "d_farois", texto: "Faróis e lanternas funcionando", seguranca: true },
      { codigo: "d_setas_freio", texto: "Setas e luz de freio funcionando", seguranca: true },
      { codigo: "d_retrovisores", texto: "Retrovisores íntegros e ajustados", seguranca: true, avaria: true },
      { codigo: "d_vidros", texto: "Para-brisa e vidros sem danos que comprometam a visibilidade", seguranca: true, avaria: true },
      { codigo: "d_placas", texto: "Placas legíveis e fixadas corretamente" },
      { codigo: "d_carroceria", texto: "Carroceria sem novas avarias aparentes", avaria: true },
    ],
  },
  {
    codigo: "interna",
    titulo: "Inspeção interna e segurança",
    itens: [
      { codigo: "d_cintos", texto: "Cintos de segurança funcionando", seguranca: true },
      { codigo: "d_freio_estacionamento", texto: "Freio de estacionamento funcionando", seguranca: true },
      { codigo: "d_buzina", texto: "Buzina funcionando", seguranca: true },
      { codigo: "d_limpadores", texto: "Limpadores de para-brisa funcionando", seguranca: true },
      { codigo: "d_painel", texto: "Painel sem alertas críticos", seguranca: true },
      { codigo: "d_bancos", texto: "Bancos e assentos em condições adequadas", avaria: true },
      { codigo: "d_cabine", texto: "Cabine limpa e organizada" },
      { codigo: "d_documentacao", texto: "Documentação obrigatória disponível" },
    ],
  },
  {
    codigo: "mecanica",
    titulo: "Verificação mecânica e funcional",
    itens: [
      { codigo: "d_oleo", texto: "Nível de óleo do motor, conforme procedimento do fabricante", seguranca: true },
      { codigo: "d_arrefecimento", texto: "Nível do líquido de arrefecimento, com motor frio", seguranca: true },
      { codigo: "d_fluido_freio", texto: "Nível do fluido de freio, quando aplicável", seguranca: true },
      { codigo: "d_vazamentos", texto: "Ausência de vazamentos aparentes", seguranca: true },
      { codigo: "d_ruidos", texto: "Ausência de ruídos anormais" },
      { codigo: "d_freios", texto: "Freios funcionando normalmente", seguranca: true },
      { codigo: "d_direcao", texto: "Direção funcionando normalmente", seguranca: true },
      { codigo: "d_combustivel_suficiente", texto: "Combustível suficiente para o deslocamento planejado" },
    ],
  },
]

export const SEMANAL: SecaoCatalogo[] = [
  {
    codigo: "conservacao",
    titulo: "Conservação e estado do veículo",
    itens: [
      { codigo: "s_pintura", texto: "Estado geral da pintura e carroceria", avaria: true },
      { codigo: "s_avarias_nao_registradas", texto: "Existência de avarias não registradas", avaria: true },
      { codigo: "s_pneus_desgaste", texto: "Estado dos pneus e desgaste da banda de rodagem", seguranca: true },
      { codigo: "s_calibragem", texto: "Calibragem dos pneus conferida" },
      { codigo: "s_estepe", texto: "Estepe conferido" },
      { codigo: "s_limpeza_externa", texto: "Limpeza externa do veículo" },
      { codigo: "s_limpeza_interna", texto: "Limpeza e conservação interna" },
      { codigo: "s_bancos", texto: "Bancos, cintos e acabamento interno", seguranca: true },
      { codigo: "s_vidros_iluminacao", texto: "Vidros, retrovisores e iluminação", seguranca: true, avaria: true },
      { codigo: "s_ar_condicionado", texto: "Funcionamento do ar-condicionado" },
    ],
  },
  {
    codigo: "manutencao",
    titulo: "Manutenção preventiva",
    itens: [
      { codigo: "s_plano_preventiva", texto: "Plano de manutenção preventiva atualizado" },
      { codigo: "s_troca_oleo", texto: "KM para próxima troca de óleo verificado" },
      { codigo: "s_proxima_revisao", texto: "Próxima revisão identificada" },
      { codigo: "s_historico_manutencao", texto: "Histórico de manutenção atualizado" },
      { codigo: "s_ocorrencias_mecanicas", texto: "Ocorrências mecânicas da semana analisadas" },
      { codigo: "s_pendencias_encaminhadas", texto: "Pendências de manutenção encaminhadas" },
      { codigo: "s_freios_suspensao", texto: "Revisão de freios e suspensão programada conforme necessidade", seguranca: true },
      { codigo: "s_bateria", texto: "Bateria e sistema elétrico avaliados conforme necessidade" },
    ],
  },
  {
    codigo: "documentacao",
    titulo: "Documentação e regularidade",
    itens: [
      { codigo: "s_crlv", texto: "CRLV vigente" },
      { codigo: "s_licenciamento", texto: "Licenciamento em dia" },
      { codigo: "s_seguro", texto: "Seguro vigente, quando contratado" },
      { codigo: "s_cnh", texto: "CNH do motorista válida e compatível com o veículo" },
      { codigo: "s_multas", texto: "Multas e notificações consultadas" },
      { codigo: "s_responsavel", texto: "Identificação do responsável pelo veículo atualizada" },
    ],
  },
  {
    codigo: "utilizacao",
    titulo: "Controle de utilização e custos",
    itens: [
      { codigo: "s_km_registrado", texto: "KM inicial e final registrados" },
      { codigo: "s_consumo", texto: "Consumo de combustível acompanhado" },
      { codigo: "s_abastecimentos", texto: "Abastecimentos registrados com comprovantes" },
      { codigo: "s_despesas", texto: "Despesas de manutenção registradas" },
      { codigo: "s_uso_vinculado", texto: "Utilização do veículo vinculada a obra ou atividade" },
      { codigo: "s_uso_indevido", texto: "Uso fora da finalidade autorizada verificado" },
      { codigo: "s_estacionamento", texto: "Veículo estacionado em local adequado ao final do expediente" },
      { codigo: "s_chaves", texto: "Chaves e documentos sob controle" },
    ],
  },
  {
    codigo: "equipamentos",
    titulo: "Equipamentos e organização",
    itens: [
      { codigo: "s_eq_triangulo", texto: "Triângulo de sinalização disponível", seguranca: true },
      { codigo: "s_eq_macaco", texto: "Macaco e chave de roda disponíveis, quando aplicáveis" },
      { codigo: "s_eq_primeiros_socorros", texto: "Kit de primeiros socorros, se previsto pela empresa" },
      { codigo: "s_eq_materiais", texto: "Materiais e ferramentas devidamente acondicionados", seguranca: true },
      { codigo: "s_eq_carga", texto: "Carga organizada e sem risco de deslocamento", seguranca: true },
      { codigo: "s_eq_objetos_soltos", texto: "Veículo sem objetos soltos que comprometam a segurança", seguranca: true },
    ],
  },
]

export const CATALOGO: Record<TipoInspecao, SecaoCatalogo[]> = { diario: DIARIO, semanal: SEMANAL }

// No diário a resposta positiva se chama "OK"; no semanal, "C" (conforme). No banco
// as duas ficam gravadas como "OK".
export const ROTULO_OK: Record<TipoInspecao, string> = { diario: "OK", semanal: "C" }

// Itens que já fizeram parte do diário e foram para o semanal. Ficam aqui só para
// os checklists diários antigos continuarem mostrando o texto certo no histórico.
const DIARIO_ANTIGO: SecaoCatalogo[] = [
  {
    codigo: "diario_antigo",
    titulo: "Itens que saíram do diário",
    itens: [
      { codigo: "d_estepe", texto: "Estepe em condições de uso" },
      ...equipamentosDe("d_"),
    ],
  },
]

function equipamentosDe(prefixo: string): ItemCatalogo[] {
  return (SEMANAL.find((x) => x.codigo === "equipamentos")?.itens ?? []).map((i) => ({ ...i, codigo: i.codigo.replace("s_eq_", prefixo) }))
}

const TODOS = new Map([...DIARIO, ...SEMANAL, ...DIARIO_ANTIGO].flatMap((s) => s.itens.map((i) => [i.codigo, { ...i, secao: s.titulo }] as const)))

export function itemPorCodigo(codigo: string) {
  return TODOS.get(codigo)
}

export const LIBERACAO = [
  { v: "sim", label: "Sim", tom: "ok" },
  { v: "restricao", label: "Sim, com restrição autorizada", tom: "alerta" },
  { v: "nao", label: "Não", tom: "ruim" },
] as const
export type Liberacao = (typeof LIBERACAO)[number]["v"]

export const SITUACAO = [
  { v: "disponivel", label: "Disponível", tom: "ok" },
  { v: "restricao", label: "Disponível com restrição", tom: "alerta" },
  { v: "indisponivel", label: "Indisponível para utilização", tom: "ruim" },
] as const
export type Situacao = (typeof SITUACAO)[number]["v"]

export const PRIORIDADES = ["Alta", "Média", "Baixa"] as const
export const STATUS_PENDENCIA = ["Aberta", "Em andamento", "Concluída"] as const
