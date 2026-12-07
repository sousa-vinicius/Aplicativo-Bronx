import { supabase } from "./supabaseClient"
import type { Checklist } from "../types"

// Colunas sem as fotos: as fotos só são buscadas quando alguém abre um checklist.
const COLUNAS =
  "id, vehicle, data, user_id, conferente, pintura, pintura_obs, pneus, pneus_obs, externo_limpeza, avaria_externa, avaria_externa_obs, km, combustivel, interno_limpeza, porta_malas, porta_malas_obs, avaria_interna, avaria_interna_obs, observacoes"

function fromDb(r: any): Checklist {
  return {
    id: r.id,
    vehicle: r.vehicle,
    data: r.data,
    userId: r.user_id ?? undefined,
    conferente: r.conferente,
    pintura: r.pintura,
    pinturaObs: r.pintura_obs ?? "",
    pneus: r.pneus,
    pneusObs: r.pneus_obs ?? "",
    externoLimpeza: r.externo_limpeza,
    avariaExterna: !!r.avaria_externa,
    avariaExternaObs: r.avaria_externa_obs ?? "",
    km: r.km,
    combustivel: r.combustivel,
    internoLimpeza: r.interno_limpeza,
    portaMalas: r.porta_malas,
    portaMalasObs: r.porta_malas_obs ?? "",
    avariaInterna: !!r.avaria_interna,
    avariaInternaObs: r.avaria_interna_obs ?? "",
    observacoes: r.observacoes ?? "",
    fotos: r.fotos ?? undefined,
  }
}

export async function fetchChecklists(): Promise<Checklist[]> {
  const { data, error } = await supabase.from("frota_checklists").select(COLUNAS).order("data", { ascending: false })
  if (error) throw error
  return (data ?? []).map(fromDb)
}

export async function fetchChecklistFotos(id: string): Promise<string[]> {
  const { data, error } = await supabase.from("frota_checklists").select("fotos").eq("id", id).single()
  if (error) throw error
  return data?.fotos ?? []
}

export async function insertChecklist(c: Omit<Checklist, "id">): Promise<Checklist> {
  const { data, error } = await supabase
    .from("frota_checklists")
    .insert({
      vehicle: c.vehicle,
      data: c.data,
      user_id: c.userId,
      conferente: c.conferente,
      pintura: c.pintura,
      pintura_obs: c.pinturaObs || null,
      pneus: c.pneus,
      pneus_obs: c.pneusObs || null,
      externo_limpeza: c.externoLimpeza,
      avaria_externa: c.avariaExterna,
      avaria_externa_obs: c.avariaExternaObs || null,
      km: c.km,
      combustivel: c.combustivel,
      interno_limpeza: c.internoLimpeza,
      porta_malas: c.portaMalas,
      porta_malas_obs: c.portaMalasObs || null,
      avaria_interna: c.avariaInterna,
      avaria_interna_obs: c.avariaInternaObs || null,
      observacoes: c.observacoes || null,
      fotos: c.fotos ?? [],
    })
    .select(COLUNAS)
    .single()
  if (error) throw error
  return fromDb(data)
}

export async function deleteChecklist(id: string): Promise<void> {
  const { error } = await supabase.from("frota_checklists").delete().eq("id", id)
  if (error) throw error
}

// ─── Regras de leitura ───────────────────────────────────────────────────────

// Lista dos problemas encontrados num checklist (vazia = tudo certo).
export function problemas(c: Checklist): string[] {
  const p: string[] = []
  if (c.pintura !== "OK") p.push("Pintura")
  if (c.pneus !== "Calibrados") p.push("Pneus")
  if (c.avariaExterna) p.push("Avaria externa")
  if (c.portaMalas !== "OK") p.push("Avaria no porta-malas")
  if (c.avariaInterna) p.push("Avaria interna")
  return [...new Set(p)]
}
