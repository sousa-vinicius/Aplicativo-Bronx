import { useRef, useState } from "react"
import type { Inspecao, Pendencia, Perfil, RespostaItem } from "../types"
import { FUEL_OPTIONS, placaDe } from "../constants"
import {
  CATALOGO, ROTULO_OK, LIBERACAO, SITUACAO, PRIORIDADES, STATUS_PENDENCIA,
  type Liberacao, type Situacao, type TipoInspecao,
} from "../lib/inspecaoCatalogo"
import { rotuloSemana } from "../lib/inspecaoApi"
import { BackBtn, Field, PhotoCapture, inputCls } from "./ui"
import { fmt } from "../utils"

type Respostas = Record<string, { r: RespostaItem; obs?: string }>

const TOM: Record<string, string> = {
  ok: "border-emerald-400 bg-emerald-50 text-emerald-700",
  alerta: "border-amber-400 bg-amber-50 text-amber-800",
  ruim: "border-red-400 bg-red-50 text-red-700",
}

// Três botões por item: OK (ou C) / NC / NA.
function TresOpcoes({ valor, rotuloOk, onChange }: { valor?: RespostaItem; rotuloOk: string; onChange: (r: RespostaItem) => void }) {
  const ops: { v: RespostaItem; label: string; on: string }[] = [
    { v: "OK", label: rotuloOk, on: "bg-emerald-600 text-white border-emerald-600" },
    { v: "NC", label: "NC", on: "bg-red-600 text-white border-red-600" },
    { v: "NA", label: "NA", on: "bg-slate-500 text-white border-slate-500" },
  ]
  return (
    <div className="flex gap-1.5 flex-shrink-0">
      {ops.map((o) => (
        <button
          key={o.v}
          type="button"
          onClick={() => onChange(o.v)}
          aria-pressed={valor === o.v}
          className={`w-11 h-10 rounded-lg border-2 text-xs font-bold transition-colors ${valor === o.v ? o.on : "border-slate-200 text-slate-500 bg-white hover:border-slate-300"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

function Escolha<T extends string>({ valor, opcoes, onChange, colunas = 3 }: {
  valor: T | null
  opcoes: readonly { v: T; label: string; tom: string }[]
  onChange: (v: T) => void
  colunas?: number
}) {
  return (
    <div className={`grid gap-2 ${colunas === 3 ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-2"}`}>
      {opcoes.map((o) => (
        <button
          key={o.v}
          type="button"
          onClick={() => onChange(o.v)}
          aria-pressed={valor === o.v}
          className={`py-3 px-3 text-sm font-semibold rounded-xl border-2 transition-all text-left sm:text-center ${valor === o.v ? TOM[o.tom] : "border-slate-200 text-slate-500 bg-white hover:border-slate-300"}`}
        >
          {valor === o.v && "✓ "}{o.label}
        </button>
      ))}
    </div>
  )
}

function Bloco({ numero, titulo, children, acao }: { numero: number; titulo: string; children: React.ReactNode; acao?: React.ReactNode }) {
  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-4 md:p-5">
      <div className="flex items-center justify-between gap-3 mb-4">
        <h3 className="flex items-center gap-2.5 font-bold text-slate-900" style={{ fontFamily: "var(--font-display)" }}>
          <span className="w-6 h-6 rounded-full bg-slate-900 text-white text-xs flex items-center justify-center flex-shrink-0">{numero}</span>
          {titulo}
        </h3>
        {acao}
      </div>
      {children}
    </section>
  )
}

const PENDENCIA_VAZIA: Pendencia = { descricao: "", prioridade: "Média", responsavel: "", prazo: "", status: "Aberta" }

export function InspecaoForm({
  tipo, veiculo, perfil, ultimoKm, semanaInicio, saving, onSubmit, onBack,
}: {
  tipo: TipoInspecao
  veiculo: string
  perfil: Perfil
  ultimoKm?: { km: number; data: string }
  semanaInicio?: string
  saving: boolean
  onSubmit: (i: Omit<Inspecao, "id" | "totalNc" | "ncSeguranca">) => void
  onBack: () => void
}) {
  const secoes = CATALOGO[tipo]
  const rotuloOk = ROTULO_OK[tipo]
  const [resp, setResp] = useState<Respostas>({})
  const [km, setKm] = useState("")
  const [combustivel, setCombustivel] = useState<number | null>(null)
  const [obra, setObra] = useState("")
  const [avarias, setAvarias] = useState("")
  const [manutencao, setManutencao] = useState("")
  const [liberacao, setLiberacao] = useState<Liberacao | null>(null)
  const [situacao, setSituacao] = useState<Situacao | null>(null)
  const [pendencias, setPendencias] = useState<Pendencia[]>([])
  const [fotos, setFotos] = useState<string[]>([])
  const [obs, setObs] = useState("")
  const [faltando, setFaltando] = useState<string[]>([])
  const topo = useRef<HTMLDivElement>(null)

  const kmNum = km ? Number(km.replace(/\D/g, "")) : NaN
  const kmMenor = ultimoKm && !isNaN(kmNum) && kmNum < ultimoKm.km
  const todos = secoes.flatMap((s) => s.itens)
  const respondidos = todos.filter((i) => resp[i.codigo]).length
  const ncs = todos.filter((i) => resp[i.codigo]?.r === "NC")
  const ncSeg = ncs.filter((i) => i.seguranca)
  const precisaFoto = ncs.some((i) => i.avaria) || (tipo === "diario" && avarias.trim() !== "")

  function marcar(codigo: string, r: RespostaItem) {
    setResp((p) => ({ ...p, [codigo]: { r, obs: r === "NC" ? p[codigo]?.obs ?? "" : undefined } }))
  }
  function marcarSecaoOk(codigos: string[]) {
    setResp((p) => {
      const n = { ...p }
      for (const c of codigos) if (!n[c]) n[c] = { r: "OK" }
      return n
    })
  }

  function validar(): string[] {
    const f: string[] = []
    if (isNaN(kmNum)) f.push(tipo === "diario" ? "KM inicial" : "KM atual")
    if (tipo === "diario" && combustivel === null) f.push("Combustível")
    const semResposta = todos.filter((i) => !resp[i.codigo])
    if (semResposta.length) f.push(`${semResposta.length} item(ns) sem resposta`)
    const ncSemObs = ncs.filter((i) => !resp[i.codigo]?.obs?.trim())
    if (ncSemObs.length) f.push(`descrição de ${ncSemObs.length} item(ns) NC`)
    if (tipo === "diario" && !liberacao) f.push("Veículo liberado para utilização?")
    if (tipo === "semanal" && !situacao) f.push("Situação geral do veículo")
    if (tipo === "semanal" && pendencias.some((p) => !p.descricao.trim())) f.push("descrição da pendência")
    if (precisaFoto && fotos.length === 0) f.push("Foto da avaria")
    return f
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (saving) return
    const f = validar()
    setFaltando(f)
    if (f.length) {
      topo.current?.scrollIntoView({ behavior: "smooth", block: "start" })
      return
    }
    if (kmMenor && !window.confirm(`O KM informado (${kmNum.toLocaleString("pt-BR")}) é menor que o último registrado (${ultimoKm!.km.toLocaleString("pt-BR")}). Salvar assim mesmo?`)) return
    if (tipo === "diario" && ncSeg.length && liberacao === "sim" &&
      !window.confirm(`Há ${ncSeg.length} item(ns) de segurança NC e o veículo está marcado como liberado. Confirmar?`)) return
    const limpas: Respostas = {}
    for (const [c, v] of Object.entries(resp)) limpas[c] = v.r === "NC" ? { r: "NC", obs: v.obs?.trim() } : { r: v.r }
    onSubmit({
      tipo,
      vehicle: veiculo,
      data: new Date().toISOString(),
      semanaInicio: tipo === "semanal" ? semanaInicio : undefined,
      userId: perfil.id,
      responsavel: perfil.nome,
      km: kmNum,
      combustivel: tipo === "diario" ? combustivel! : undefined,
      obraDestino: tipo === "semanal" ? obra.trim() : "",
      itens: limpas,
      avarias: tipo === "diario" ? avarias.trim() : "",
      manutencao: tipo === "diario" ? manutencao.trim() : "",
      liberacao: tipo === "diario" ? liberacao! : undefined,
      situacao: tipo === "semanal" ? situacao! : undefined,
      pendencias: tipo === "semanal" ? pendencias.map((p) => ({ ...p, descricao: p.descricao.trim(), responsavel: p.responsavel.trim() })) : [],
      observacoes: obs.trim(),
      fotos,
    })
  }

  const placa = placaDe(veiculo)
  let n = 0

  return (
    <div className="max-w-2xl mx-auto px-4 md:px-5 pt-5 pb-28" ref={topo}>
      <div className="mb-4"><BackBtn onClick={onBack} /></div>
      <div className="mb-5">
        <div className="text-xs font-bold tracking-widest text-slate-400 uppercase" style={{ fontFamily: "var(--font-mono)" }}>
          {tipo === "diario" ? "Checklist diário · inspeção do veículo" : `Checklist semanal · semana ${semanaInicio ? rotuloSemana(semanaInicio) : ""}`}
        </div>
        <h2 className="text-xl font-bold text-slate-900 mt-1" style={{ fontFamily: "var(--font-display)" }}>
          {veiculo}{placa && <span className="text-slate-400 font-normal text-base"> · {placa}</span>}
        </h2>
        <p className="text-sm text-slate-400 mt-0.5">{perfil.nome} · {fmt(new Date().toISOString())}</p>
        <p className="text-xs text-slate-400 mt-2">
          Marque <strong>{rotuloOk}</strong> ({tipo === "diario" ? "ok" : "conforme"}), <strong>NC</strong> (não conforme) ou <strong>NA</strong> (não se aplica).
          Toda não conformidade precisa de descrição.
        </p>
      </div>

      {faltando.length > 0 && (
        <div className="mb-5 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-3">
          <strong>Falta preencher:</strong> {faltando.join(", ")}.
        </div>
      )}

      <form onSubmit={submit} className="space-y-4">
        {/* Dados iniciais */}
        <Bloco numero={++n} titulo="Dados do veículo">
          <div className="space-y-5">
            <Field label={tipo === "diario" ? "KM inicial (painel)" : "KM atual (painel)"} required>
              <div className="relative">
                <input
                  inputMode="numeric"
                  value={km}
                  onChange={(e) => setKm(e.target.value.replace(/\D/g, "").replace(/\B(?=(\d{3})+(?!\d))/g, "."))}
                  placeholder="Ex: 45.210"
                  className={`${inputCls} pr-12 text-lg font-semibold tabular-nums`}
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-slate-400">km</span>
              </div>
              {ultimoKm && (
                <p className={`text-xs mt-1.5 ${kmMenor ? "text-red-500 font-semibold" : "text-slate-400"}`}>
                  Último registro: {ultimoKm.km.toLocaleString("pt-BR")} km em {fmt(ultimoKm.data)}
                  {!isNaN(kmNum) && !kmMenor && kmNum > ultimoKm.km && ` · rodou ${(kmNum - ultimoKm.km).toLocaleString("pt-BR")} km`}
                  {kmMenor && " · menor que o anterior, confira o painel"}
                </p>
              )}
            </Field>
            {tipo === "diario" && (
                <Field label="Combustível" required>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {FUEL_OPTIONS.map((o) => (
                      <button
                        key={o.value}
                        type="button"
                        onClick={() => setCombustivel(o.value)}
                        aria-pressed={combustivel === o.value}
                        className={`py-2.5 rounded-xl border-2 text-sm font-semibold ${combustivel === o.value ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-600"}`}
                      >
                        {o.value === 0 ? "Reserva" : `${o.value}%`}
                      </button>
                    ))}
                  </div>
                </Field>
            )}
            {tipo === "semanal" && (
                <Field label="Obra / destino">
                  <input value={obra} onChange={(e) => setObra(e.target.value)} placeholder="Obra ou atividade em que o veículo está sendo usado" className={inputCls} />
                </Field>
            )}
          </div>
        </Bloco>

        {/* Seções de itens */}
        {secoes.map((s) => {
          const codigos = s.itens.map((i) => i.codigo)
          const faltam = codigos.filter((c) => !resp[c]).length
          return (
            <Bloco
              key={s.codigo}
              numero={++n}
              titulo={s.titulo}
              acao={faltam > 0 ? (
                <button type="button" onClick={() => marcarSecaoOk(codigos)} className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-3 py-1.5 hover:bg-emerald-100 whitespace-nowrap">
                  Restantes = {rotuloOk}
                </button>
              ) : <span className="text-xs font-semibold text-emerald-600">✓ completa</span>}
            >
              <ul className="divide-y divide-slate-100 -my-1">
                {s.itens.map((i) => {
                  const r = resp[i.codigo]
                  const semObs = faltando.length > 0 && r?.r === "NC" && !r.obs?.trim()
                  return (
                    <li key={i.codigo} className={`py-3 ${!r && faltando.length ? "bg-amber-50/60 -mx-2 px-2 rounded-lg" : ""}`}>
                      <div className="flex items-center gap-3">
                        <div className="flex-1 min-w-0 text-sm text-slate-700 leading-snug">
                          {i.texto}
                          {i.seguranca && <span className="ml-1.5 text-[10px] font-bold text-red-500 align-middle" title="Item de segurança">SEG</span>}
                        </div>
                        <TresOpcoes valor={r?.r} rotuloOk={rotuloOk} onChange={(v) => marcar(i.codigo, v)} />
                      </div>
                      {r?.r === "NC" && (
                        <textarea
                          value={r.obs ?? ""}
                          onChange={(e) => setResp((p) => ({ ...p, [i.codigo]: { r: "NC", obs: e.target.value } }))}
                          rows={2}
                          placeholder={`Descreva a não conformidade${i.avaria ? " (tire foto no final)" : ""}`}
                          className={`${inputCls} mt-2 resize-none text-sm ${semObs ? "border-red-300 ring-2 ring-red-100" : ""}`}
                        />
                      )}
                    </li>
                  )
                })}
              </ul>
            </Bloco>
          )
        })}

        {/* Fechamento */}
        {tipo === "diario" ? (
          <Bloco numero={++n} titulo="Registro de ocorrências">
            <div className="space-y-5">
              {ncs.length > 0 && (
                <div className={`text-sm rounded-xl px-4 py-3 ${ncSeg.length ? "bg-red-50 border border-red-200 text-red-700" : "bg-amber-50 border border-amber-200 text-amber-800"}`}>
                  {ncs.length} item(ns) não conforme(s){ncSeg.length ? `, ${ncSeg.length} de segurança — avalie antes de liberar o veículo` : ""}.
                </div>
              )}
              <Field label="Avarias ou irregularidades identificadas">
                <textarea value={avarias} onChange={(e) => setAvarias(e.target.value)} rows={2} placeholder="Se houver, descreva (foto obrigatória)" className={`${inputCls} resize-none text-sm`} />
              </Field>
              <Field label="Necessidade de manutenção">
                <textarea value={manutencao} onChange={(e) => setManutencao(e.target.value)} rows={2} placeholder="Ex: trocar lâmpada do farol esquerdo" className={`${inputCls} resize-none text-sm`} />
              </Field>
              <Field label="Veículo liberado para utilização?" required>
                <Escolha valor={liberacao} opcoes={LIBERACAO} onChange={setLiberacao} />
              </Field>
            </div>
          </Bloco>
        ) : (
          <>
            <Bloco
              numero={++n}
              titulo="Controle de pendências"
              acao={<button type="button" onClick={() => setPendencias((p) => [...p, { ...PENDENCIA_VAZIA }])} className="text-xs font-semibold text-slate-700 bg-slate-100 rounded-full px-3 py-1.5 hover:bg-slate-200 whitespace-nowrap">+ Pendência</button>}
            >
              {pendencias.length === 0 ? (
                <p className="text-sm text-slate-400">Nenhuma pendência. Use "+ Pendência" para registrar.</p>
              ) : (
                <div className="space-y-3">
                  {pendencias.map((p, idx) => {
                    const set = (d: Partial<Pendencia>) => setPendencias((l) => l.map((x, j) => (j === idx ? { ...x, ...d } : x)))
                    return (
                      <div key={idx} className="border border-slate-200 rounded-xl p-3 space-y-2">
                        <div className="flex gap-2">
                          <input value={p.descricao} onChange={(e) => set({ descricao: e.target.value })} placeholder="Pendência identificada" className={`${inputCls} text-sm py-2.5`} />
                          <button type="button" onClick={() => setPendencias((l) => l.filter((_, j) => j !== idx))} className="px-3 text-slate-400 hover:text-red-500" aria-label="Remover pendência">✕</button>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          <select value={p.prioridade} onChange={(e) => set({ prioridade: e.target.value as Pendencia["prioridade"] })} className={`${inputCls} text-sm py-2`} aria-label="Prioridade">
                            {PRIORIDADES.map((x) => <option key={x}>{x}</option>)}
                          </select>
                          <select value={p.status} onChange={(e) => set({ status: e.target.value as Pendencia["status"] })} className={`${inputCls} text-sm py-2`} aria-label="Status">
                            {STATUS_PENDENCIA.map((x) => <option key={x}>{x}</option>)}
                          </select>
                          <input value={p.responsavel} onChange={(e) => set({ responsavel: e.target.value })} placeholder="Responsável" className={`${inputCls} text-sm py-2`} />
                          <input type="date" value={p.prazo} onChange={(e) => set({ prazo: e.target.value })} className={`${inputCls} text-sm py-2`} aria-label="Prazo" />
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </Bloco>
            <Bloco numero={++n} titulo="Situação geral do veículo">
              <Escolha valor={situacao} opcoes={SITUACAO} onChange={setSituacao} />
            </Bloco>
          </>
        )}

        <Bloco numero={++n} titulo="Fotos e observações">
          <div className="space-y-5">
            <div className={precisaFoto && fotos.length === 0 && faltando.length ? "rounded-xl ring-2 ring-red-200 p-1" : ""}>
              <PhotoCapture label={precisaFoto ? "Fotos (obrigatório: foto da avaria)" : "Fotos do veículo"} photos={fotos} onChange={setFotos} />
            </div>
            <Field label="Observações">
              <textarea value={obs} onChange={(e) => setObs(e.target.value)} rows={3} className={`${inputCls} resize-none text-sm`} />
            </Field>
          </div>
        </Bloco>

        <div className="text-xs text-slate-400 text-center">
          {respondidos} de {todos.length} itens respondidos · {ncs.length} NC
          {tipo === "semanal" && " · depois de salvo, vai para aprovação do administrador"}
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full bg-slate-900 text-white font-bold py-4 rounded-2xl hover:bg-slate-800 active:scale-[0.98] transition-all text-sm tracking-widest disabled:opacity-50"
        >
          {saving ? "SALVANDO..." : tipo === "diario" ? "SALVAR CHECKLIST DIÁRIO" : "ENVIAR PARA APROVAÇÃO"}
        </button>
      </form>
    </div>
  )
}
