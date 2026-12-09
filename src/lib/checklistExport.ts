import type { Checklist } from "../types"
import { fmt } from "../utils"
import { fetchChecklistFotos, problemas } from "./checklistApi"

// Protege o relatório contra textos digitados com < > & etc.
function esc(v: string | number | undefined | null) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

function item(ok: boolean, texto: string, obs?: string) {
  return `<div class="${ok ? "ok" : "bad"}">${ok ? "✓" : "⚠"} ${esc(texto)}${!ok && obs ? `<span class="obs"> — ${esc(obs)}</span>` : ""}</div>`
}

function combustivel(n: number) {
  return n === 0 ? "Reserva" : `${n}%`
}

// Abre o relatório numa nova aba e chama a impressão (Salvar como PDF).
// As fotos dos checklists com problema entram no relatório; as demais ficam de fora
// para o arquivo não ficar pesado.
export async function exportChecklistPDF(lista: Checklist[], rotulo: string) {
  // A aba precisa ser aberta já no clique, senão o navegador bloqueia o pop-up.
  const win = window.open("", "_blank")
  if (!win) {
    alert("O navegador bloqueou a janela do relatório. Permita pop-ups para este site e tente de novo.")
    return
  }
  win.document.write(`<p style="font-family:Arial;padding:32px;color:#64748b">Gerando relatório de checklist…</p>`)

  const comProblema = lista.filter((c) => problemas(c).length > 0)
  const fotos: Record<string, string[]> = {}
  await Promise.all(
    comProblema.slice(0, 40).map(async (c) => {
      try { fotos[c.id] = await fetchChecklistFotos(c.id) } catch { fotos[c.id] = [] }
    }),
  )

  const stamp = new Date().toLocaleString("pt-BR")
  const pctProblema = lista.length ? Math.round((comProblema.length / lista.length) * 100) : 0

  const linhas = lista.map((c) => {
    const probs = problemas(c)
    const f = fotos[c.id] ?? []
    return `
      <tr class="${probs.length ? "row-bad" : ""}">
        <td>
          <strong>${esc(c.vehicle)}</strong><br/>
          <span class="muted">${esc(fmt(c.data))}</span><br/>
          <span class="muted">${esc(c.conferente)}</span>
        </td>
        <td>
          ${item(c.pintura === "OK", c.pintura === "OK" ? "Pintura OK" : "Pintura: riscos/amassados", c.pinturaObs)}
          ${item(c.pneus === "Calibrados", c.pneus === "Calibrados" ? "Pneus calibrados" : "Pneus: precisam calibrar", c.pneusObs)}
          <div>Limpeza: ${esc(c.externoLimpeza)}</div>
          ${item(!c.avariaExterna, c.avariaExterna ? "Avaria externa" : "Sem avaria externa", c.avariaExternaObs)}
        </td>
        <td>
          <div><strong>${esc(c.km.toLocaleString("pt-BR"))} km</strong> · ${esc(combustivel(c.combustivel))}</div>
          <div>Limpeza: ${esc(c.internoLimpeza)}</div>
          ${item(c.portaMalas === "OK", c.portaMalas === "OK" ? "Porta-malas sem avaria" : "Avaria no porta-malas", c.portaMalasObs)}
          ${item(!c.avariaInterna, c.avariaInterna ? "Avaria interna" : "Sem avaria interna", c.avariaInternaObs)}
        </td>
        <td>
          ${probs.length ? `<span class="pill bad">${esc(probs.join(", "))}</span>` : `<span class="pill ok">Tudo certo</span>`}
          ${c.observacoes ? `<div class="obs" style="margin-top:6px">${esc(c.observacoes)}</div>` : ""}
          ${f.length ? `<div class="fotos">${f.slice(0, 4).map((src) => `<img src="${src}" />`).join("")}</div>` : ""}
        </td>
      </tr>`
  }).join("")

  const html = `<!DOCTYPE html>
  <html lang="pt-BR"><head><meta charset="utf-8" />
  <title>Relatório de Checklist dos Veículos</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: Arial, Helvetica, sans-serif; color: #1e293b; padding: 28px; }
    h1 { font-size: 20px; margin: 0 0 4px; }
    .sub { color: #64748b; font-size: 12px; margin-bottom: 14px; }
    .resumo { display: flex; gap: 10px; margin-bottom: 18px; }
    .resumo div { border: 1px solid #e2e8f0; border-radius: 8px; padding: 8px 12px; font-size: 11px; color: #64748b; }
    .resumo strong { display: block; font-size: 16px; color: #0f172a; }
    table { width: 100%; border-collapse: collapse; font-size: 10.5px; }
    th { text-align: left; background: #f1f5f9; padding: 7px 6px; border-bottom: 2px solid #cbd5e1; }
    td { padding: 7px 6px; border-bottom: 1px solid #e2e8f0; vertical-align: top; line-height: 1.55; }
    .row-bad td:first-child { border-left: 3px solid #ef4444; }
    .muted { color: #94a3b8; font-size: 10px; }
    .ok { color: #047857; }
    .bad { color: #b91c1c; }
    .obs { color: #475569; }
    .pill { display: inline-block; border-radius: 999px; padding: 2px 8px; font-weight: bold; font-size: 10px; }
    .pill.ok { background: #d1fae5; color: #047857; }
    .pill.bad { background: #fee2e2; color: #b91c1c; }
    .fotos { display: flex; gap: 4px; margin-top: 6px; flex-wrap: wrap; }
    .fotos img { width: 70px; height: 70px; object-fit: cover; border-radius: 4px; border: 1px solid #e2e8f0; }
    footer { margin-top: 20px; font-size: 10px; color: #94a3b8; }
    @media print { body { padding: 10px; } tr { page-break-inside: avoid; } }
  </style>
  </head><body>
    <h1>Relatório de Checklist dos Veículos</h1>
    <div class="sub">Filtro: ${esc(rotulo)} · Gerado em ${esc(stamp)}</div>
    <div class="resumo">
      <div><strong>${lista.length}</strong>checklists</div>
      <div><strong>${comProblema.length}</strong>com problema (${pctProblema}%)</div>
      <div><strong>${new Set(lista.map((c) => c.vehicle)).size}</strong>veículos</div>
    </div>
    <table>
      <thead><tr>
        <th style="width:18%">Veículo / data</th><th style="width:28%">Checagem externa</th><th style="width:28%">Checagem interna</th><th>Resultado e fotos</th>
      </tr></thead>
      <tbody>${linhas || `<tr><td colspan="4">Nenhum checklist encontrado.</td></tr>`}</tbody>
    </table>
    ${comProblema.length > 40 ? `<p class="muted">Fotos incluídas apenas nos 40 checklists com problema mais recentes.</p>` : ""}
    <footer>Bronx · Checklist diário dos veículos</footer>
    <script>
      // Espera as fotos carregarem antes de abrir a impressão.
      window.onload = () => setTimeout(() => window.print(), 300);
    </script>
  </body></html>`

  win.document.open()
  win.document.write(html)
  win.document.close()
}
