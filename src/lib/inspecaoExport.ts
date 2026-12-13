import type { Inspecao } from "../types"
import { fmt, csvEscape, downloadBlob } from "../utils"
import { placaDe } from "../constants"
import { CATALOGO, LIBERACAO, SITUACAO, ROTULO_OK } from "./inspecaoCatalogo"
import { fetchInspecaoFotos, naoConformes, rotuloSemana } from "./inspecaoApi"

export const rotuloLiberacao = (v?: string) => LIBERACAO.find((x) => x.v === v)?.label ?? "—"
export const rotuloSituacao = (v?: string) => SITUACAO.find((x) => x.v === v)?.label ?? "—"
export const rotuloAprovacao = (v?: string) =>
  v === "aprovado" ? "Aprovado" : v === "devolvido" ? "Devolvido" : v === "pendente" ? "Aguardando aprovação" : "—"

function esc(v: unknown) {
  return String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
}

function slug(s: string) {
  return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
}

// CSV: uma coluna por item do checklist (OK/C, NC, NA) + a descrição dos NC.
export function exportInspecoesCSV(lista: Inspecao[], tipo: Inspecao["tipo"], rotulo: string) {
  const itens = CATALOGO[tipo].flatMap((s) => s.itens)
  const ok = ROTULO_OK[tipo]
  const base = tipo === "diario"
    ? ["Data", "Veículo", "Placa", "Conferente", "KM inicial", "Combustível (%)", "Total NC", "NC de segurança", "Liberado", "Avarias", "Manutenção", "Observações"]
    : ["Semana", "Data", "Veículo", "Placa", "Responsável", "KM atual", "Obra/destino", "Total NC", "NC de segurança", "Situação", "Pendências", "Aprovação", "Aprovado por", "Comentário", "Observações"]
  const cab = [...base, ...itens.map((i) => i.texto), "Descrição dos NC"]
  const linhas = lista.map((x) => {
    const b = tipo === "diario"
      ? [fmt(x.data), x.vehicle, placaDe(x.vehicle), x.responsavel, String(x.km), x.combustivel === undefined ? "" : String(x.combustivel), String(x.totalNc), String(x.ncSeguranca), rotuloLiberacao(x.liberacao), x.avarias, x.manutencao, x.observacoes]
      : [x.semanaInicio ? rotuloSemana(x.semanaInicio) : "", fmt(x.data), x.vehicle, placaDe(x.vehicle), x.responsavel, String(x.km), x.obraDestino, String(x.totalNc), String(x.ncSeguranca), rotuloSituacao(x.situacao),
        x.pendencias.map((p) => `${p.descricao} (${p.prioridade}, ${p.status}${p.responsavel ? ", " + p.responsavel : ""}${p.prazo ? ", prazo " + p.prazo.split("-").reverse().join("/") : ""})`).join(" | "),
        rotuloAprovacao(x.aprovacao), x.aprovadoPor ?? "", x.comentarioAprovacao ?? "", x.observacoes]
    const r = itens.map((i) => { const v = x.itens[i.codigo]?.r; return v === "OK" ? ok : v ?? "" })
    const desc = naoConformes(x).map((n) => `${n.texto}: ${n.obs}`).join(" | ")
    return [...b, ...r, desc].map(csvEscape).join(";")
  })
  downloadBlob(`checklist-${tipo}-${slug(rotulo)}.csv`, "﻿" + [cab.map(csvEscape).join(";"), ...linhas].join("\n"), "text/csv;charset=utf-8")
}

// PDF (pela impressão do navegador). Mostra os NC de cada checklist com descrição
// e as fotos dos que tiveram não conformidade.
export async function exportInspecoesPDF(lista: Inspecao[], tipo: Inspecao["tipo"], rotulo: string) {
  const win = window.open("", "_blank")
  if (!win) {
    alert("O navegador bloqueou a janela do relatório. Permita pop-ups para este site e tente de novo.")
    return
  }
  win.document.write(`<p style="font-family:Arial;padding:32px;color:#64748b">Gerando relatório…</p>`)

  const comNc = lista.filter((x) => x.totalNc > 0)
  const fotos: Record<string, string[]> = {}
  await Promise.all(comNc.slice(0, 40).map(async (x) => {
    try { fotos[x.id] = await fetchInspecaoFotos(x.id) } catch { fotos[x.id] = [] }
  }))

  const titulo = tipo === "diario" ? "Checklist Diário — Inspeção do Veículo" : "Checklist Semanal — Controle e Conservação"
  const totalItens = CATALOGO[tipo].flatMap((s) => s.itens).length

  const linhas = lista.map((x) => {
    const ncs = naoConformes(x)
    const f = fotos[x.id] ?? []
    const placa = placaDe(x.vehicle)
    const status = tipo === "diario"
      ? `<span class="pill ${x.liberacao === "sim" ? "ok" : x.liberacao === "restricao" ? "warn" : "bad"}">Liberado: ${esc(rotuloLiberacao(x.liberacao))}</span>`
      : `<span class="pill ${x.situacao === "disponivel" ? "ok" : x.situacao === "restricao" ? "warn" : "bad"}">${esc(rotuloSituacao(x.situacao))}</span>
         <div class="muted" style="margin-top:4px">${esc(rotuloAprovacao(x.aprovacao))}${x.aprovadoPor ? " · " + esc(x.aprovadoPor) : ""}${x.comentarioAprovacao ? " — " + esc(x.comentarioAprovacao) : ""}</div>`
    return `
      <tr class="${ncs.length ? "row-bad" : ""}">
        <td>
          <strong>${esc(x.vehicle)}</strong>${placa ? `<br/><span class="muted">${esc(placa)}</span>` : ""}<br/>
          <span class="muted">${tipo === "semanal" && x.semanaInicio ? "Semana " + esc(rotuloSemana(x.semanaInicio)) + "<br/>" : ""}${esc(fmt(x.data))}<br/>${esc(x.responsavel)}</span>
        </td>
        <td>
          <strong>${esc(x.km.toLocaleString("pt-BR"))} km</strong>${x.combustivel !== undefined ? ` · ${x.combustivel === 0 ? "Reserva" : x.combustivel + "%"}` : ""}
          ${x.obraDestino ? `<div class="muted">Destino: ${esc(x.obraDestino)}</div>` : ""}
          <div style="margin-top:4px">${totalItens - ncs.length} de ${totalItens} sem NC</div>
        </td>
        <td>
          ${ncs.length ? ncs.map((n) => `<div class="bad">⚠ ${esc(n.texto)}${n.seguranca ? " <b>[SEG]</b>" : ""}<span class="obs"> — ${esc(n.obs)}</span></div>`).join("") : `<span class="ok">✓ Nenhuma não conformidade</span>`}
          ${x.avarias ? `<div class="obs" style="margin-top:4px"><b>Avarias:</b> ${esc(x.avarias)}</div>` : ""}
          ${x.manutencao ? `<div class="obs"><b>Manutenção:</b> ${esc(x.manutencao)}</div>` : ""}
          ${x.pendencias.length ? `<div class="obs" style="margin-top:4px"><b>Pendências:</b> ${x.pendencias.map((p) => `${esc(p.descricao)} (${esc(p.prioridade)}, ${esc(p.status)}${p.responsavel ? ", " + esc(p.responsavel) : ""}${p.prazo ? ", até " + esc(p.prazo.split("-").reverse().join("/")) : ""})`).join("; ")}</div>` : ""}
          ${x.observacoes ? `<div class="obs" style="margin-top:4px">${esc(x.observacoes)}</div>` : ""}
        </td>
        <td>
          ${status}
          ${f.length ? `<div class="fotos">${f.slice(0, 4).map((src) => `<img src="${src}" />`).join("")}</div>` : ""}
        </td>
      </tr>`
  }).join("")

  const html = `<!DOCTYPE html>
  <html lang="pt-BR"><head><meta charset="utf-8" />
  <title>${esc(titulo)}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: Arial, Helvetica, sans-serif; color: #1e293b; padding: 28px; }
    h1 { font-size: 19px; margin: 0 0 2px; }
    .empresa { font-size: 11px; color: #64748b; font-weight: bold; letter-spacing: .05em; }
    .sub { color: #64748b; font-size: 12px; margin: 4px 0 14px; }
    .resumo { display: flex; gap: 10px; margin-bottom: 16px; }
    .resumo div { border: 1px solid #e2e8f0; border-radius: 8px; padding: 8px 12px; font-size: 11px; color: #64748b; }
    .resumo strong { display: block; font-size: 16px; color: #0f172a; }
    table { width: 100%; border-collapse: collapse; font-size: 10.5px; }
    th { text-align: left; background: #f1f5f9; padding: 7px 6px; border-bottom: 2px solid #cbd5e1; }
    td { padding: 7px 6px; border-bottom: 1px solid #e2e8f0; vertical-align: top; line-height: 1.5; }
    .row-bad td:first-child { border-left: 3px solid #ef4444; }
    .muted { color: #94a3b8; font-size: 10px; }
    .ok { color: #047857; } .bad { color: #b91c1c; } .obs { color: #475569; }
    .pill { display: inline-block; border-radius: 999px; padding: 2px 8px; font-weight: bold; font-size: 10px; }
    .pill.ok { background: #d1fae5; color: #047857; } .pill.warn { background: #fef3c7; color: #92400e; } .pill.bad { background: #fee2e2; color: #b91c1c; }
    .fotos { display: flex; gap: 4px; margin-top: 6px; flex-wrap: wrap; }
    .fotos img { width: 64px; height: 64px; object-fit: cover; border-radius: 4px; border: 1px solid #e2e8f0; }
    footer { margin-top: 18px; font-size: 10px; color: #94a3b8; }
    @media print { body { padding: 10px; } tr { page-break-inside: avoid; } }
  </style></head><body>
    <div class="empresa">BRONX ENGENHARIA · CONTROLE DE FROTA</div>
    <h1>${esc(titulo)}</h1>
    <div class="sub">Filtro: ${esc(rotulo)} · Gerado em ${esc(new Date().toLocaleString("pt-BR"))}</div>
    <div class="resumo">
      <div><strong>${lista.length}</strong>checklists</div>
      <div><strong>${comNc.length}</strong>com não conformidade</div>
      <div><strong>${lista.reduce((a, x) => a + x.totalNc, 0)}</strong>itens NC</div>
      <div><strong>${lista.reduce((a, x) => a + x.ncSeguranca, 0)}</strong>NC de segurança</div>
    </div>
    <table>
      <thead><tr><th style="width:17%">Veículo / data</th><th style="width:16%">Leituras</th><th>Não conformidades e ocorrências</th><th style="width:20%">${tipo === "diario" ? "Liberação" : "Situação / aprovação"} e fotos</th></tr></thead>
      <tbody>${linhas || `<tr><td colspan="4">Nenhum checklist encontrado.</td></tr>`}</tbody>
    </table>
    ${comNc.length > 40 ? `<p class="muted">Fotos incluídas apenas nos 40 checklists com NC mais recentes.</p>` : ""}
    <footer>Bronx · Checklist de Controle de Frota</footer>
    <script>window.onload = () => setTimeout(() => window.print(), 300);</script>
  </body></html>`

  win.document.open()
  win.document.write(html)
  win.document.close()
}
