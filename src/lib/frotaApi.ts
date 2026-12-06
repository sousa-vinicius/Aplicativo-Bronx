import { supabase } from "./supabaseClient"
import type { FleetRecord } from "../types"
import { localToISO } from "../utils"

// Banco usa snake_case; o app usa camelCase. Estas funções convertem nos dois sentidos.

function fromDb(row: any): FleetRecord {
  return {
    id: row.id,
    vehicle: row.vehicle,
    driver: row.driver,
    departureTime: row.departure_time,
    condition: row.condition,
    fuelLevel: row.fuel_level,
    route: row.route ?? "",
    observations: row.observations ?? "",
    checkoutPhotos: row.checkout_photos ?? [],
    returnDriver: row.return_driver ?? undefined,
    returnTime: row.return_time ?? undefined,
    returnCondition: row.return_condition ?? undefined,
    returnFuelLevel: row.return_fuel_level ?? undefined,
    returnRoute: row.return_route ?? undefined,
    returnObservations: row.return_observations ?? undefined,
    returnPhotos: row.return_photos ?? undefined,
    status: row.status,
    userId: row.user_id ?? undefined,
    returnUserId: row.return_user_id ?? undefined,
  }
}

export async function fetchFrotaRecords(): Promise<FleetRecord[]> {
  // Não busca as colunas de fotos aqui — elas podem estar pesando muitos MB por
  // registro e são a causa mais provável de timeout ao listar/filtrar o histórico.
  // As fotos são carregadas sob demanda (fetchFrotaRecordPhotos) só quando o
  // usuário abre um registro específico.
  const { data, error } = await supabase
    .from("frota_registros")
    .select("id, vehicle, driver, departure_time, condition, fuel_level, route, observations, return_driver, return_time, return_condition, return_fuel_level, return_route, return_observations, status, user_id, return_user_id")
    .order("departure_time", { ascending: false })
  if (error) throw error
  return (data ?? []).map(fromDb)
}

export async function fetchFrotaRecordPhotos(id: string): Promise<{ checkoutPhotos: string[]; returnPhotos: string[] }> {
  const { data, error } = await supabase
    .from("frota_registros")
    .select("checkout_photos, return_photos")
    .eq("id", id)
    .single()
  if (error) throw error
  return {
    checkoutPhotos: data?.checkout_photos ?? [],
    returnPhotos: data?.return_photos ?? [],
  }
}

export async function insertFrotaSaida(
  data: Omit<FleetRecord, "id" | "status">,
): Promise<FleetRecord> {
  const { data: row, error } = await supabase
    .from("frota_registros")
    .insert({
      vehicle: data.vehicle,
      driver: data.driver,
      departure_time: localToISO(data.departureTime),
      condition: data.condition,
      fuel_level: data.fuelLevel,
      route: data.route,
      observations: data.observations,
      checkout_photos: data.checkoutPhotos,
      user_id: data.userId,
      status: "ativo",
    })
    .select()
    .single()
  if (error) throw error
  return fromDb(row)
}

export async function updateFrotaDevolucao(
  id: string,
  data: Partial<FleetRecord>,
): Promise<FleetRecord> {
  const { data: row, error } = await supabase
    .from("frota_registros")
    .update({
      return_driver: data.returnDriver,
      return_time: localToISO(data.returnTime),
      return_condition: data.returnCondition,
      return_fuel_level: data.returnFuelLevel,
      return_route: data.returnRoute,
      return_observations: data.returnObservations,
      return_photos: data.returnPhotos,
      return_user_id: data.returnUserId,
      status: data.status,
    })
    .eq("id", id)
    .select()
    .single()
  if (error) throw error
  return fromDb(row)
}

// Só administrador (a regra do banco bloqueia os outros níveis).
export async function deleteFrotaRecord(id: string): Promise<void> {
  const { error } = await supabase.from("frota_registros").delete().eq("id", id)
  if (error) throw error
}

// Mensagem amigável para os erros mais comuns ao salvar.
export function mensagemErroFrota(err: any, padrao: string): string {
  if (err?.code === "23505") return "Este veículo já está em campo. Atualize a tela e confira a situação da frota."
  if (err?.code === "42501" || /row-level security/i.test(err?.message ?? "")) return "Você não tem permissão para esta ação."
  if (/jwt|session/i.test(err?.message ?? "")) return "Sua sessão expirou. Saia e entre novamente."
  return err?.message ?? padrao
}
