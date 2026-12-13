import { useState } from "react"
import type { Inspecao } from "../types"
import { placaDe } from "../constants"
import { CATALOGO, ROTULO_OK } from "../lib/inspecaoCatalogo"
import { fetchInspecaoFotos, naoConformes, rotuloSemana } from "../lib/inspecaoApi"
import { exportInspecoesCSV, exportInspecoesPDF, rotuloLiberacao, rotuloSituacao, rotuloAprovacao } from "../lib/inspecaoExport"
import { FuelPip, Lightbox, inputCls } from "./ui"
import { fmt } from "../utils"

export function SeloStatus({ i }: { i: Inspecao }) {
  if (i.tipo === "diario") {
    const cls = i.liberacao === "sim" ? "bg-emerald-100 text-emerald-700" : i.liberacao === "restricao" ? "bg-amber-100 text-amber-800" : "bg-red-100 text-red-700"
    const txt = i.liberacao === "sim" ? "✓ Liberado" : i.liberacao === "restricao" ? "Com restrição" : "✕ Não liberado"
    return <span className={`text-xs font-bold px-2 py-0.5 rounded-full flex-shrink-0 ${cls}`}>{txt}</span>
  }
  const cls = i.aprovacao === "aprovado" ? "bg-emerald-100 text-emerald-700" : i.aprovacao === "devolvido" ? "bg-red-100 text-red-700" : "bg-blue-100 text-blue-700"
  return <span className={`text-xs font-bold px-2 py-0.5 rounded-full flex-shrink-0 ${cls}`}>{rotuloAprovacao(i.aprovacao)}</span>
}

// Detalhe completo de uma inspeção (todas as seções, NC, pendências, fotos).
export function InspecaoDetalhe({ i, fotos, onZoom }: { i: Inspecao; fotos: string[] | "carregando" | undefined; onZoom: (src: string) => void }) {
  const ok = ROTULO_OK[i.tipo]
  return (
    <div className="space-y-4">
      {CATALOGO[i.tipo].map((s) => {
        const nc = s.itens.filter((it) => i.itens[it.codigo]?.r === "NC").length
        const na = s.itens.filter((it) => i.itens[it.codigo]?.r === "NA").length
        return (
          <details key={s.codigo} open={nc > 0} className="group">
            <summary className="flex items-center justify-between cursor-pointer text-xs font-bold text-slate-500 uppercase tracking-wide py-1">
              <span>{s.titulo}</span>
              <span className={nc ? "text-red-600" : "text-emerald-600"}>{nc ? `${nc} NC` : `✓ ${s.itens.length - na} ${ok}`}{na ? ` · ${na} NA` : ""}</span>
            </summary>
            <ul className="mt-1">
              {s.itens.map((it) => {
                const r = i.itens[it.codigo]
                return (
                  <li key={it.codigo} className="flex items-start justify-between gap-3 py-1.5 border-b border-slate-100 last:border-0">
                    <span className="text-xs text-slate-600">{it.texto}</span>
                    <span className="text-right flex-shrink-0 max-w-[45%]">
                      <span className={`text-xs font-bold ${r?.r === "NC" ? "text-red-600" : r?.r === "NA" ? "text-slate-400" : "text-emerald-700"}`}>
                        {r?.r === "OK" ? ok : r?.r ?? "—"}
                      </span>
                      {r?.r === "NC" && r.obs && <span className="block text-xs text-slate-500">{r.obs}</span>}
                    </span>
                  </li>
                )
              })}
            </ul>
          </details>
        )
      })}

      {(i.avarias || i.manutencao || i.observacoes || i.obraDestino) && (
        <div className="text-xs text-slate-600 bg-slate-50 rounded-lg p-3 space-y-1">
          {i.obraDestino && <div><strong>Obra/destino:</strong> {i.obraDestino}</div>}
          {i.avarias && <div><strong>Avarias:</strong> {i.avarias}</div>}
          {i.manutencao && <div><strong>Manutenção:</strong> {i.manutencao}</div>}
          {i.observacoes && <div><strong>Observações:</strong> {i.observacoes}</div>}
        </div>
      )}

      {i.tipo === "semanal" && (
        <div>
          <div className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-1">Pendências</div>
          {i.pendencias.length === 0 ? <p className="text-xs text-slate-400">Nenhuma.</p> : (
            <ul className="space-y-1.5">
              {i.pendencias.map((p, k) => (
                <li key={k} className="text-xs bg-slate-50 rounded-lg px-3 py-2">
                  <div className="font-semibold text-slate-700">{p.descricao}</div>
                  <div className="text-slate-500">
                    {p.prioridade} · {p.status}{p.responsavel && ` · ${p.responsavel}`}{p.prazo && ` · até ${p.prazo.split("-").reverse().join("/")}`}
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="text-xs text-slate-600 mt-3"><strong>Situação geral:</strong> {rotuloSituacao(i.situacao)}</div>
          {i.aprovacao !== "pendente" && i.aprovadoPor && (
            <div className="text-xs text-slate-600 mt-1">
              <strong>{rotuloAprovacao(i.aprovacao)}</strong> por {i.aprovadoPor}{i.aprovadoEm && ` em ${fmt(i.aprovadoEm)}`}
              {i.comentarioAprovacao && <span> — “{i.comentarioAprovacao}”</span>}
            </div>
          )}
        </div>
      )}

      <div>
        <div className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-2">Fotos</div>
        {fotos === "carregando" ? <p className="text-xs text-slate-400">Carregando fotos...</p>
          : fotos && fotos.length ? (
            <div className="grid grid-cols-4 gap-2">
              {fotos.map((src, k) => (
                <button key={k} type="button" onClick={() => onZoom(src)} className="aspect-square rounded-lg overflow-hidden bg-slate-100">
                  <img src={src} alt={`Foto ${k + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          ) : <p className="text-xs text-slate-400">Sem fotos.</p>}
      </div>
    </div>
  )
}

// Caixa de aprovação do semanal (só administrador).
export function Aprovacao({ onDecidir }: { onDecidir: (d: "aprovado" | "devolvido", comentario: string) => Promise<void> }) {
  const [comentario, setComentario] = useState("")
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState("")
  async function decidir(d: "aprovado" | "devolvido") {
    if (d === "devolvido" && !comentario.trim()) { setErro("Escreva o motivo da devolução."); return }
    setSalvando(true)
    try { await onDecidir(d, comentario.trim()) } finally { setSalvando(false) }
  }
  return (
    <div className="border-2 border-blue-200 bg-blue-50/50 rounded-xl p-3 space-y-2">
      <div className="text-xs font-bold text-blue-800">Aprovação do responsável pela frota</div>
      <textarea value={comentario} onChange={(e) => { setComentario(e.target.value); setErro("") }} rows={2} placeholder="Comentário (obrigatório para devolver)" className={`${inputCls} resize-none text-sm`} />
      {erro && <p className="text-xs text-red-600 font-semibold">{erro}</p>}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" disabled={salvando} onClick={() => decidir("devolvido")} className="py-2.5 rounded-xl border-2 border-red-300 text-red-700 bg-white text-sm font-bold hover:bg-red-50 disabled:opacity-50">Devolver</button>
        <button type="button" disabled={salvando} onClick={() => decidir("aprovado")} className="py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-500 disabled:opacity-50">{salvando ? "Salvando..." : "Aprovar"}</button>
      </div>
    </div>
  )
}

export function InspecaoLista({ lista, tipo, rotulo, onDelete, onDecidir }: {
  lista: Inspecao[]
  tipo: Inspecao["tipo"]
  rotulo: string
  onDelete?: (id: string) => void
  onDecidir?: (id: string, d: "aprovado" | "devolvido", comentario: string) => Promise<void>
}) {
  const [aberto, setAberto] = useState<string | null>(null)
  const [fotos, setFotos] = useState<Record<string, string[] | "carregando">>({})
  const [zoom, setZoom] = useState<string | null>(null)
  const [limite, setLimite] = useState(30)
  const [gerandoPdf, setGerandoPdf] = useState(false)

  async function abrir(i: Inspecao) {
    const novo = aberto === i.id ? null : i.id
    setAberto(novo)
    if (novo && !fotos[i.id]) {
      setFotos((p) => ({ ...p, [i.id]: "carregando" }))
      try { const f = await fetchInspecaoFotos(i.id); setFotos((p) => ({ ...p, [i.id]: f })) }
      catch { setFotos((p) => ({ ...p, [i.id]: [] })) }
    }
  }

  return (
    <div>
      <div className="flex items-center gap-2 mb-4 md:max-w-md">
        <button type="button" onClick={() => exportInspecoesCSV(lista, tipo, rotulo)} disabled={lista.length === 0}
          className="flex-1 border border-slate-200 bg-white rounded-xl py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40">
          ⤓ Baixar CSV
        </button>
        <button type="button" disabled={lista.length === 0 || gerandoPdf}
          onClick={async () => { setGerandoPdf(true); try { await exportInspecoesPDF(lista, tipo, rotulo) } finally { setGerandoPdf(false) } }}
          className="flex-1 rounded-xl py-2.5 text-sm font-semibold border border-emerald-400 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-40">
          {gerandoPdf ? "Gerando..." : "⤓ Baixar PDF"}
        </button>
      </div>
      <div className="text-xs text-slate-400 mb-3" style={{ fontFamily: "var(--font-mono)" }}>{lista.length} checklist(s) encontrado(s)</div>

      <div className="grid gap-3 md:grid-cols-2 items-start">
        {lista.slice(0, limite).map((i) => {
          const ncs = naoConformes(i)
          const isOpen = aberto === i.id
          const placa = placaDe(i.vehicle)
          return (
            <div key={i.id} className={`bg-white rounded-2xl border ${i.ncSeguranca ? "border-red-200" : ncs.length ? "border-amber-200" : "border-slate-200"}`}>
              <button type="button" onClick={() => abrir(i)} className="w-full text-left p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="font-semibold text-slate-800 text-sm">{i.vehicle}{placa && <span className="text-slate-400 font-normal"> · {placa}</span>}</div>
                  <SeloStatus i={i} />
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  {i.tipo === "semanal" && i.semanaInicio && <>Semana {rotuloSemana(i.semanaInicio)} · </>}
                  {fmt(i.data)} · {i.responsavel}
                </div>
                <div className="flex items-center gap-3 mt-2">
                  <span className="text-xs font-semibold text-slate-700 tabular-nums">{i.km.toLocaleString("pt-BR")} km</span>
                  {i.combustivel !== undefined && <FuelPip level={i.combustivel} />}
                  <span className={`text-xs font-semibold ${ncs.length ? "text-red-600" : "text-emerald-600"}`}>
                    {ncs.length ? `${ncs.length} NC${i.ncSeguranca ? ` (${i.ncSeguranca} seg.)` : ""}` : "Sem NC"}
                  </span>
                </div>
                {ncs.length > 0 && <div className="text-xs text-red-600 mt-2 line-clamp-2">{ncs.map((n) => n.texto).join(" · ")}</div>}
              </button>

              {isOpen && (
                <div className="border-t border-slate-100 px-4 pb-4 pt-3 space-y-4">
                  {i.tipo === "semanal" && i.aprovacao === "pendente" && onDecidir && (
                    <Aprovacao onDecidir={(d, c) => onDecidir(i.id, d, c)} />
                  )}
                  <InspecaoDetalhe i={i} fotos={fotos[i.id]} onZoom={setZoom} />
                  {onDelete && (
                    <button type="button"
                      onClick={() => { if (window.confirm(`Excluir o checklist do ${i.vehicle} de ${fmt(i.data)}? Essa ação não pode ser desfeita.`)) onDelete(i.id) }}
                      className="w-full text-xs font-bold text-red-500 border border-red-200 rounded-xl py-2.5 hover:bg-red-50">
                      Excluir checklist
                    </button>
                  )}
                </div>
              )}
            </div>
          )
        })}
        {lista.length === 0 && <p className="text-center text-slate-400 text-sm py-10 md:col-span-2">Nenhum checklist encontrado.</p>}
      </div>
      {lista.length > limite && (
        <button type="button" onClick={() => setLimite((l) => l + 30)} className="w-full mt-4 text-sm font-semibold text-slate-600 border border-slate-200 bg-white rounded-xl py-3 hover:bg-slate-50">
          Mostrar mais ({lista.length - limite} restantes)
        </button>
      )}
      <Lightbox src={zoom} onClose={() => setZoom(null)} />
    </div>
  )
}

export { rotuloLiberacao }
