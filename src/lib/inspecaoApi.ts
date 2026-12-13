import { supabase } from "./supabaseClient"
import type { Inspecao } from "../types"
import { CATALOGO, itemPorCodigo } from "./inspecaoCatalogo"

// Colunas sem as fotos: as fotos só são buscadas quando alguém abre uma inspeção.
const COLUNAS =
  "id, tipo, vehicle, data, semana_inicio, user_id, responsavel, km, combustivel, obra_destino, itens, total_nc, nc_seguranca, avarias, manutencao, liberacao, situacao, pendencias, observacoes, aprovacao, aprovado_por, aprovado_em, comentario_aprovacao"

function fromDb(r: any): Inspecao {
  return {
    id: r.id,
    tipo: r.tipo,
    vehicle: r.vehicle,
    data: r.data,
    semanaInicio: r.semana_inicio ?? undefined,
    userId: r.user_id ?? undefined,
    responsavel: r.responsavel,
    km: r.km,
    combustivel: r.combustivel ?? undefined,
    obraDestino: r.obra_destino ?? "",
    itens: r.itens ?? {},
    totalNc: r.total_nc ?? 0,
    ncSeguranca: r.nc_seguranca ?? 0,
    avarias: r.avarias ?? "",
    manutencao: r.manutencao ?? "",
    liberacao: r.liberacao ?? undefined,
    situacao: r.situacao ?? undefined,
    pendencias: r.pendencias ?? [],
    observacoes: r.observacoes ?? "",
    fotos: r.fotos ?? undefined,
    aprovacao: r.aprovacao ?? undefined,
    aprovadoPor: r.aprovado_por ?? undefined,
    aprovadoEm: r.aprovado_em ?? undefined,
    comentarioAprovacao: r.comentario_aprovacao ?? undefined,
  }
}

export async function fetchInspecoes(tipo?: Inspecao["tipo"]): Promise<Inspecao[]> {
  let q = supabase.from("frota_inspecoes").select(COLUNAS).order("data", { ascending: false })
  if (tipo) q = q.eq("tipo", tipo)
  const { data, error } = await q
  if (error) throw error
  return (data ?? []).map(fromDb)
}

// Diários de hoje (para os alertas na tela de Frotas).
export async function fetchDiariosDesde(isoInicio: string): Promise<Inspecao[]> {
  const { data, error } = await supabase
    .from("frota_inspecoes")
    .select(COLUNAS)
    .eq("tipo", "diario")
    .gte("data", isoInicio)
    .order("data", { ascending: false })
  if (error) throw error
  return (data ?? []).map(fromDb)
}

export async function fetchInspecaoFotos(id: string): Promise<string[]> {
  const { data, error } = await supabase.from("frota_inspecoes").select("fotos").eq("id", id).single()
  if (error) throw error
  return data?.fotos ?? []
}

export function contarNc(tipo: Inspecao["tipo"], itens: Inspecao["itens"]) {
  let total = 0
  let seguranca = 0
  for (const s of CATALOGO[tipo]) {
    for (const i of s.itens) {
      if (itens[i.codigo]?.r === "NC") {
        total++
        if (i.seguranca) seguranca++
      }
    }
  }
  return { total, seguranca }
}

export async function insertInspecao(i: Omit<Inspecao, "id" | "totalNc" | "ncSeguranca">): Promise<Inspecao> {
  const nc = contarNc(i.tipo, i.itens)
  const { data, error } = await supabase
    .from("frota_inspecoes")
    .insert({
      tipo: i.tipo,
      vehicle: i.vehicle,
      data: i.data,
      semana_inicio: i.semanaInicio ?? null,
      user_id: i.userId,
      responsavel: i.responsavel,
      km: i.km,
      combustivel: i.combustivel ?? null,
      obra_destino: i.obraDestino || null,
      itens: i.itens,
      total_nc: nc.total,
      nc_seguranca: nc.seguranca,
      avarias: i.avarias || null,
      manutencao: i.manutencao || null,
      liberacao: i.liberacao ?? null,
      situacao: i.situacao ?? null,
      pendencias: i.pendencias,
      observacoes: i.observacoes || null,
      fotos: i.fotos ?? [],
      aprovacao: i.tipo === "semanal" ? "pendente" : null,
    })
    .select(COLUNAS)
    .single()
  if (error) throw error
  return fromDb(data)
}

// Administrador aprova ou devolve o checklist semanal.
export async function decidirSemanal(
  id: string,
  decisao: "aprovado" | "devolvido",
  admin: { id: string; nome: string },
  comentario: string,
): Promise<Inspecao> {
  const { data, error } = await supabase
    .from("frota_inspecoes")
    .update({
      aprovacao: decisao,
      aprovado_por: admin.nome,
      aprovado_por_id: admin.id,
      aprovado_em: new Date().toISOString(),
      comentario_aprovacao: comentario || null,
    })
    .eq("id", id)
    .select(COLUNAS)
    .single()
  if (error) throw error
  return fromDb(data)
}

export async function deleteInspecao(id: string): Promise<void> {
  const { error } = await supabase.from("frota_inspecoes").delete().eq("id", id)
  if (error) throw error
}

// Lista "Seção: item" dos itens não conformes, com a descrição.
export function naoConformes(i: Inspecao): { codigo: string; texto: string; secao: string; obs: string; seguranca: boolean }[] {
  return Object.entries(i.itens)
    .filter(([, v]) => v.r === "NC")
    .map(([codigo, v]) => {
      const it = itemPorCodigo(codigo)
      return { codigo, texto: it?.texto ?? codigo, secao: it?.secao ?? "", obs: v.obs ?? "", seguranca: !!it?.seguranca }
    })
}

// ─── Datas da semana (segunda a domingo) ─────────────────────────────────────

export function segundaDaSemana(d = new Date()): string {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const dia = x.getDay() // 0 = domingo
  x.setDate(x.getDate() - (dia === 0 ? 6 : dia - 1))
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`
}

export function rotuloSemana(segunda: string): string {
  const [y, m, d] = segunda.split("-").map(Number)
  const ini = new Date(y, m - 1, d)
  const fim = new Date(y, m - 1, d + 6)
  const f = (x: Date) => x.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })
  return `${f(ini)} a ${f(fim)}`
}
