import type { Ponto } from "../components/charts"

// ─── Pessoas ─────────────────────────────────────────────────────────────────
// Os registros antigos têm o nome digitado à mão ("Kassio", "Kassio Ricardo",
// "Kassio ricary"...). Agrupamos pelo primeiro nome, sem acento e sem maiúsculas,
// e mostramos a grafia mais usada daquela pessoa.

export function chavePessoa(nome: string): string {
  return (nome || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .split(/\s+/)[0] || "(sem nome)"
}

export function mapaNomes(nomes: string[]): Map<string, string> {
  const contagem = new Map<string, Map<string, number>>()
  for (const n of nomes) {
    const k = chavePessoa(n)
    const limpo = (n || "").trim().replace(/\s+/g, " ")
    const m = contagem.get(k) ?? new Map<string, number>()
    m.set(limpo, (m.get(limpo) ?? 0) + 1)
    contagem.set(k, m)
  }
  const out = new Map<string, string>()
  for (const [k, m] of contagem) {
    // Mais usada; em empate, a mais completa (mais longa).
    const melhor = [...m.entries()].sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)[0][0]
    out.set(k, melhor.replace(/(^|\s)(\p{L})/gu, (_m, esp, c) => esp + c.toUpperCase()))
  }
  return out
}

// ─── Período ─────────────────────────────────────────────────────────────────

export type Periodo = "7" | "30" | "90" | "tudo" | "personalizado"

export const PERIODOS: { id: Periodo; label: string }[] = [
  { id: "7", label: "7 dias" },
  { id: "30", label: "30 dias" },
  { id: "90", label: "90 dias" },
  { id: "tudo", label: "Tudo" },
  { id: "personalizado", label: "Personalizado" },
]

function diaLocal(d: Date) {
  const x = new Date(d)
  x.setMinutes(x.getMinutes() - x.getTimezoneOffset())
  return x.toISOString().slice(0, 10)
}

export function dataLocal(iso: string) {
  return iso ? diaLocal(new Date(iso)) : ""
}

export function intervalo(periodo: Periodo, de: string, ate: string): { de: string; ate: string } {
  if (periodo === "personalizado") return { de, ate }
  if (periodo === "tudo") return { de: "", ate: "" }
  const inicio = new Date()
  inicio.setDate(inicio.getDate() - Number(periodo) + 1)
  return { de: diaLocal(inicio), ate: "" }
}

export function dentro(iso: string, i: { de: string; ate: string }) {
  const d = dataLocal(iso)
  return (!i.de || d >= i.de) && (!i.ate || d <= i.ate)
}

export function rotuloPeriodo(periodo: Periodo, i: { de: string; ate: string }) {
  if (periodo === "tudo") return "Todo o período"
  if (periodo !== "personalizado") return `Últimos ${periodo} dias`
  const f = (s: string) => s.split("-").reverse().join("/")
  return `${i.de ? f(i.de) : "início"} a ${i.ate ? f(i.ate) : "hoje"}`
}

// ─── Agrupamentos ────────────────────────────────────────────────────────────

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"]

// Soma por mês, preenchendo os meses vazios entre o primeiro e o último.
export function porMes<T>(itens: T[], data: (t: T) => string, valor: (t: T) => number = () => 1): Ponto[] {
  if (itens.length === 0) return []
  const m = new Map<string, number>()
  for (const it of itens) {
    const k = dataLocal(data(it)).slice(0, 7)
    m.set(k, (m.get(k) ?? 0) + valor(it))
  }
  const chaves = [...m.keys()].sort()
  const out: Ponto[] = []
  let [y, mo] = chaves[0].split("-").map(Number)
  const [yf, mf] = chaves[chaves.length - 1].split("-").map(Number)
  // Evita gráficos com dezenas de meses vazios por causa de registros de teste antigos.
  let guarda = 0
  while ((y < yf || (y === yf && mo <= mf)) && guarda++ < 36) {
    const k = `${y}-${String(mo).padStart(2, "0")}`
    out.push({ label: `${MESES[mo - 1]}/${String(y).slice(2)}`, value: m.get(k) ?? 0 })
    mo++
    if (mo > 12) { mo = 1; y++ }
  }
  return out.slice(-12)
}

export function agrupar<T>(itens: T[], chave: (t: T) => string, valor: (t: T) => number = () => 1): Ponto[] {
  const m = new Map<string, number>()
  for (const it of itens) {
    const k = chave(it) || "(não informado)"
    m.set(k, (m.get(k) ?? 0) + valor(it))
  }
  return [...m.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value)
}

export function opcoes(valores: string[]) {
  return [...new Set(valores.filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"))
}
