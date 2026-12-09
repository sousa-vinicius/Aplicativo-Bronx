// ─── Login e níveis de acesso ────────────────────────────────────────────────

export type Nivel = "comum" | "conferente" | "admin"

export interface Perfil {
  id: string
  nome: string
  email: string
  nivel: Nivel
  ativo: boolean
}

export type Condition = "Limpo" | "Sujo"
export type RecordStatus = "ativo" | "devolvido"
export type FrotasView = "home" | "saida" | "devolucao-select" | "devolucao-form" | "historico"

export interface FleetRecord {
  id: string
  vehicle: string
  driver: string
  departureTime: string
  condition: Condition
  fuelLevel: number
  route: string
  observations: string
  checkoutPhotos: string[]
  returnDriver?: string
  returnTime?: string
  returnCondition?: Condition
  returnFuelLevel?: number
  returnRoute?: string
  returnObservations?: string
  returnPhotos?: string[]
  status: RecordStatus
  userId?: string
  returnUserId?: string
}

// ─── Solicitação GLP ─────────────────────────────────────────────────────────

export type GlpView = "home" | "nova" | "historico"

export interface GlpRecord {
  id: string
  solicitante: string
  data: string
  fornecedor: string
  quantidade: number
  etapaServico: string
  obra: string
  observacao: string
  createdAt: string
  recebido: boolean
  movimentado: boolean
  userId?: string
}

// ─── Checklist diário dos veículos ───────────────────────────────────────────

export type StatusItem = "OK" | "Com problema"
export type StatusPneus = "Calibrados" | "Precisam de calibragem"

export interface Checklist {
  id: string
  vehicle: string
  data: string
  userId?: string
  conferente: string
  pintura: StatusItem
  pinturaObs: string
  pneus: StatusPneus
  pneusObs: string
  externoLimpeza: Condition
  avariaExterna: boolean
  avariaExternaObs: string
  km: number
  combustivel: number
  internoLimpeza: Condition
  portaMalas: StatusItem // "Com problema" = avaria no porta-malas
  portaMalasObs: string
  avariaInterna: boolean
  avariaInternaObs: string
  observacoes: string
  fotos?: string[]
}
