import { useRef, useState } from "react"
import type { Checklist, Condition, Perfil, StatusItem, StatusPneus } from "../types"
import { FUEL_OPTIONS } from "../constants"
import { BackBtn, ConditionPicker, Field, PhotoCapture, inputCls } from "./ui"
import { fmt } from "../utils"

// Duas opções grandes, fáceis de tocar com o celular na mão.
function Escolha<T extends string>({ valor, opcoes, onChange }: {
  valor: T | null
  opcoes: { v: T; label: string; tom: "ok" | "alerta" }[]
  onChange: (v: T) => void
}) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {opcoes.map((o) => {
        const on = valor === o.v
        const cor = o.tom === "ok"
          ? "border-emerald-400 bg-emerald-50 text-emerald-700"
          : "border-red-400 bg-red-50 text-red-700"
        return (
          <button
            key={o.v}
            type="button"
            onClick={() => onChange(o.v)}
            aria-pressed={on}
            className={`py-3 px-2 text-sm font-semibold rounded-xl border-2 transition-all ${on ? cor : "border-slate-200 text-slate-500 bg-white hover:border-slate-300"}`}
          >
            {on && "✓ "}{o.label}
          </button>
        )
      })}
    </div>
  )
}

function Secao({ titulo, numero, children }: { titulo: string; numero: number; children: React.ReactNode }) {
  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-4 md:p-5 space-y-5">
      <h3 className="flex items-center gap-2.5 font-bold text-slate-900" style={{ fontFamily: "var(--font-display)" }}>
        <span className="w-6 h-6 rounded-full bg-slate-900 text-white text-xs flex items-center justify-center">{numero}</span>
        {titulo}
      </h3>
      {children}
    </section>
  )
}

function Descricao({ value, onChange, placeholder, obrigatoria, erro }: {
  value: string; onChange: (v: string) => void; placeholder: string; obrigatoria?: boolean; erro?: boolean
}) {
  return (
    <textarea
      value={value}
      onChange={(e) => onChange(e.target.value)}
      rows={2}
      placeholder={placeholder + (obrigatoria ? " (obrigatório)" : "")}
      className={`${inputCls} mt-2 resize-none text-sm ${erro ? "border-red-300 ring-2 ring-red-100" : ""}`}
    />
  )
}

const SIM_NAO = [
  { v: "nao" as const, label: "Não", tom: "ok" as const },
  { v: "sim" as const, label: "Sim", tom: "alerta" as const },
]

export function ChecklistForm({
  veiculo, perfil, ultimo, saving, onSubmit, onBack,
}: {
  veiculo: string
  perfil: Perfil
  ultimo?: Checklist
  saving: boolean
  onSubmit: (c: Omit<Checklist, "id">) => void
  onBack: () => void
}) {
  const [pintura, setPintura] = useState<StatusItem | null>(null)
  const [pinturaObs, setPinturaObs] = useState("")
  const [pneus, setPneus] = useState<StatusPneus | null>(null)
  const [pneusObs, setPneusObs] = useState("")
  const [extLimpeza, setExtLimpeza] = useState<Condition | null>(null)
  const [avExt, setAvExt] = useState<"sim" | "nao" | null>(null)
  const [avExtObs, setAvExtObs] = useState("")

  const [km, setKm] = useState("")
  const [combustivel, setCombustivel] = useState<number | null>(null)
  const [intLimpeza, setIntLimpeza] = useState<Condition | null>(null)
  const [avPortaMalas, setAvPortaMalas] = useState<"sim" | "nao" | null>(null)
  const [portaMalasObs, setPortaMalasObs] = useState("")
  const [avInt, setAvInt] = useState<"sim" | "nao" | null>(null)
  const [avIntObs, setAvIntObs] = useState("")

  const [fotos, setFotos] = useState<string[]>([])
  const [obs, setObs] = useState("")
  const [faltando, setFaltando] = useState<string[]>([])
  const topo = useRef<HTMLDivElement>(null)

  const kmNum = km ? Number(km.replace(/\D/g, "")) : NaN
  const kmMenor = ultimo && !isNaN(kmNum) && kmNum < ultimo.km

  function validar(): string[] {
    const f: string[] = []
    if (!pintura) f.push("Pintura externa")
    else if (pintura === "Com problema" && !pinturaObs.trim()) f.push("Descrição do problema na pintura")
    if (!pneus) f.push("Calibragem dos pneus")
    if (!extLimpeza) f.push("Limpeza externa")
    if (!avExt) f.push("Avaria externa")
    else if (avExt === "sim" && !avExtObs.trim()) f.push("Descrição da avaria externa")
    if (isNaN(kmNum)) f.push("Quilometragem")
    if (combustivel === null) f.push("Combustível")
    if (!intLimpeza) f.push("Limpeza interna")
    if (!avPortaMalas) f.push("Avaria no porta-malas")
    else if (avPortaMalas === "sim" && !portaMalasObs.trim()) f.push("Descrição da avaria no porta-malas")
    if (!avInt) f.push("Avaria interna")
    else if (avInt === "sim" && !avIntObs.trim()) f.push("Descrição da avaria interna")
    if ((avExt === "sim" || avInt === "sim" || avPortaMalas === "sim") && fotos.length === 0) f.push("Foto da avaria")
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
    if (kmMenor && !window.confirm(`A quilometragem informada (${kmNum.toLocaleString("pt-BR")} km) é menor que a do último checklist (${ultimo!.km.toLocaleString("pt-BR")} km). Salvar assim mesmo?`)) return
    onSubmit({
      vehicle: veiculo,
      data: new Date().toISOString(),
      userId: perfil.id,
      conferente: perfil.nome,
      pintura: pintura!,
      pinturaObs: pintura === "Com problema" ? pinturaObs.trim() : "",
      pneus: pneus!,
      pneusObs: pneus === "Precisam de calibragem" ? pneusObs.trim() : "",
      externoLimpeza: extLimpeza!,
      avariaExterna: avExt === "sim",
      avariaExternaObs: avExt === "sim" ? avExtObs.trim() : "",
      km: kmNum,
      combustivel: combustivel!,
      internoLimpeza: intLimpeza!,
      portaMalas: avPortaMalas === "sim" ? "Com problema" : "OK",
      portaMalasObs: avPortaMalas === "sim" ? portaMalasObs.trim() : "",
      avariaInterna: avInt === "sim",
      avariaInternaObs: avInt === "sim" ? avIntObs.trim() : "",
      observacoes: obs.trim(),
      fotos,
    })
  }

  const erro = (nome: string) => faltando.some((f) => f.startsWith(nome))

  return (
    <div className="max-w-lg mx-auto px-4 md:px-5 pt-5 pb-28" ref={topo}>
      <div className="mb-4"><BackBtn onClick={onBack} /></div>
      <div className="mb-5">
        <div className="text-xs font-bold tracking-widest text-slate-400 uppercase" style={{ fontFamily: "var(--font-mono)" }}>Checklist do dia</div>
        <h2 className="text-xl font-bold text-slate-900 mt-1" style={{ fontFamily: "var(--font-display)" }}>{veiculo}</h2>
        <p className="text-sm text-slate-400 mt-0.5">
          {perfil.nome} · {fmt(new Date().toISOString())}
        </p>
      </div>

      {faltando.length > 0 && (
        <div className="mb-5 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-3">
          <strong>Falta preencher:</strong> {faltando.join(", ")}.
        </div>
      )}

      <form onSubmit={submit} className="space-y-4">
        <Secao numero={1} titulo="Checagem externa">
          <Field label="Pintura externa" required>
            <Escolha valor={pintura} onChange={setPintura} opcoes={[
              { v: "OK", label: "Sem problemas", tom: "ok" },
              { v: "Com problema", label: "Riscos ou amassados", tom: "alerta" },
            ]} />
            {pintura === "Com problema" && (
              <Descricao value={pinturaObs} onChange={setPinturaObs} placeholder="Onde? Ex: risco na porta traseira direita" obrigatoria erro={erro("Descrição do problema na pintura")} />
            )}
          </Field>

          <Field label="Calibragem dos pneus" required>
            <Escolha valor={pneus} onChange={setPneus} opcoes={[
              { v: "Calibrados", label: "Calibrados", tom: "ok" },
              { v: "Precisam de calibragem", label: "Precisam calibrar", tom: "alerta" },
            ]} />
            {pneus === "Precisam de calibragem" && (
              <Descricao value={pneusObs} onChange={setPneusObs} placeholder="Qual pneu? Ex: dianteiro esquerdo baixo" />
            )}
          </Field>

          <Field label="Limpeza externa" required>
            <ConditionPicker value={extLimpeza} onChange={setExtLimpeza} />
          </Field>

          <Field label="Alguma avaria externa?" required>
            <Escolha valor={avExt} onChange={setAvExt} opcoes={SIM_NAO} />
            {avExt === "sim" && (
              <Descricao value={avExtObs} onChange={setAvExtObs} placeholder="Descreva a avaria (farol, retrovisor, para-choque...)" obrigatoria erro={erro("Descrição da avaria externa")} />
            )}
          </Field>
        </Secao>

        <Secao numero={2} titulo="Checagem interna">
          <Field label="Quilometragem (painel)" required>
            <div className="relative">
              <input
                inputMode="numeric"
                value={km}
                onChange={(e) => setKm(e.target.value.replace(/\D/g, "").replace(/\B(?=(\d{3})+(?!\d))/g, "."))}
                placeholder="Ex: 45.210"
                className={`${inputCls} pr-12 text-lg font-semibold tabular-nums ${erro("Quilometragem") ? "border-red-300" : ""}`}
              />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-slate-400">km</span>
            </div>
            {ultimo && (
              <p className={`text-xs mt-1.5 ${kmMenor ? "text-red-500 font-semibold" : "text-slate-400"}`}>
                Último checklist: {ultimo.km.toLocaleString("pt-BR")} km em {fmt(ultimo.data)}
                {!isNaN(kmNum) && !kmMenor && kmNum > ultimo.km && ` · rodou ${(kmNum - ultimo.km).toLocaleString("pt-BR")} km`}
                {kmMenor && " · valor menor que o anterior, confira o painel"}
              </p>
            )}
          </Field>

          <Field label="Combustível" required>
            <div className="grid grid-cols-3 gap-2">
              {FUEL_OPTIONS.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => setCombustivel(o.value)}
                  aria-pressed={combustivel === o.value}
                  className={`py-2.5 rounded-xl border-2 text-sm font-semibold transition-all ${
                    combustivel === o.value ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                  }`}
                >
                  {o.value === 0 ? "Reserva" : `${o.value}%`}
                </button>
              ))}
            </div>
          </Field>

          <Field label="Limpeza interna" required>
            <ConditionPicker value={intLimpeza} onChange={setIntLimpeza} />
          </Field>

          <Field label="Alguma avaria no porta-malas?" required>
            <Escolha valor={avPortaMalas} onChange={setAvPortaMalas} opcoes={SIM_NAO} />
            {avPortaMalas === "sim" && (
              <Descricao value={portaMalasObs} onChange={setPortaMalasObs} placeholder="O que é? Ex: tampa não fecha, forro rasgado" obrigatoria erro={erro("Descrição da avaria no porta-malas")} />
            )}
          </Field>

          <Field label="Alguma avaria interna?" required>
            <Escolha valor={avInt} onChange={setAvInt} opcoes={SIM_NAO} />
            {avInt === "sim" && (
              <Descricao value={avIntObs} onChange={setAvIntObs} placeholder="Descreva a avaria (banco, painel, luz acesa...)" obrigatoria erro={erro("Descrição da avaria interna")} />
            )}
          </Field>
        </Secao>

        <Secao numero={3} titulo="Registro fotográfico">
          <div className={erro("Foto da avaria") ? "rounded-xl ring-2 ring-red-200 p-1" : ""}>
            <PhotoCapture label={avExt === "sim" || avInt === "sim" || avPortaMalas === "sim" ? "Fotos (obrigatório: foto da avaria)" : "Fotos do veículo"} photos={fotos} onChange={setFotos} />
          </div>
          <Field label="Observações gerais">
            <textarea value={obs} onChange={(e) => setObs(e.target.value)} rows={3} placeholder="Algo mais que precise registrar" className={`${inputCls} resize-none text-sm`} />
          </Field>
        </Secao>

        <button
          type="submit"
          disabled={saving}
          className="w-full bg-slate-900 text-white font-bold py-4 rounded-2xl hover:bg-slate-800 active:scale-[0.98] transition-all text-sm tracking-widest disabled:opacity-50"
        >
          {saving ? "SALVANDO..." : "SALVAR CHECKLIST"}
        </button>
      </form>
    </div>
  )
}
