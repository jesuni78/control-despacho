export function renderNotaEntregaHTML(pedido) {
  const c = pedido.clientes || {};
  const items = [...(pedido.pedido_items || [])].sort((a, b) => a.item - b.item);
  const abonos = [...(pedido.pedido_abonos || [])].sort(
    (a, b) => new Date(a.creado_en) - new Date(b.creado_en)
  );
  const fmt = (n) => Number(n || 0).toFixed(2);

  const filas = items.map((it) => `
    <tr>
      <td style="border:1px solid #cbd5e1;padding:6px;text-align:center;">${it.item}</td>
      <td style="border:1px solid #cbd5e1;padding:6px;text-align:center;">${it.cantidad}</td>
      <td style="border:1px solid #cbd5e1;padding:6px;">${it.descripcion}</td>
      <td style="border:1px solid #cbd5e1;padding:6px;text-align:right;">${fmt(it.precio_unit)}</td>
      <td style="border:1px solid #cbd5e1;padding:6px;text-align:right;">${fmt(it.subtotal)}</td>
    </tr>
  `).join("");

  const filasAbonos = abonos.length
    ? abonos.map((ab) => `
      <tr>
        <td style="border:1px solid #cbd5e1;padding:5px;">${String(ab.creado_en || "").slice(0, 10)}</td>
        <td style="border:1px solid #cbd5e1;padding:5px;">${ab.metodo || ""}</td>
        <td style="border:1px solid #cbd5e1;padding:5px;">${ab.nota || ""}</td>
        <td style="border:1px solid #cbd5e1;padding:5px;text-align:right;">${fmt(ab.monto)}</td>
      </tr>
    `).join("")
    : `<tr><td colspan="4" style="border:1px solid #cbd5e1;padding:6px;color:#64748b;">Sin abonos registrados.</td></tr>`;

  return `
    <div style="font-family:Arial,sans-serif;color:#0f172a;max-width:800px;margin:0 auto;padding:20px;">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #1e3a8a;padding-bottom:12px;margin-bottom:16px;">
        <div>
          <div style="font-size:20px;font-weight:bold;color:#1e3a8a;">NOTA DE ENTREGA - Control de Despacho de Mercancía</div>
          <div style="font-size:13px;color:#334155;">Referencia: ${pedido.id} · Estado: <strong>${pedido.estado || "PENDIENTE"}</strong></div>
        </div>
        <table style="border-collapse:collapse;font-size:12px;">
          <tr><td style="border:1px solid #1e3a8a;padding:4px 8px;background:#eff6ff;font-weight:bold;color:#1e3a8a;">Fecha de Despacho</td><td style="border:1px solid #1e3a8a;padding:4px 8px;">${pedido.fecha_despacho}</td></tr>
          <tr><td style="border:1px solid #1e3a8a;padding:4px 8px;background:#eff6ff;font-weight:bold;color:#1e3a8a;">Condición de Pago</td><td style="border:1px solid #1e3a8a;padding:4px 8px;">${pedido.condicion_pago}</td></tr>
          <tr><td style="border:1px solid #1e3a8a;padding:4px 8px;background:#eff6ff;font-weight:bold;color:#1e3a8a;">Fecha de Vencimiento</td><td style="border:1px solid #1e3a8a;padding:4px 8px;">${pedido.fecha_vencimiento}</td></tr>
        </table>
      </div>

      <div style="border:1px solid #1e3a8a;padding:10px 12px;margin-bottom:16px;font-size:13px;background:#f8fafc;">
        <div><strong>Razón Social:</strong> ${c.razon_social || ""}</div>
        <div><strong>RIF:</strong> ${c.rif || ""} &nbsp;|&nbsp; <strong>Teléfono:</strong> ${c.telefono || ""}</div>
        <div><strong>Dirección:</strong> ${c.direccion || ""}</div>
      </div>

      <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:12px;">
        <thead>
          <tr style="background:#1e3a8a;color:#fff;">
            <th style="padding:7px;border:1px solid #1e3a8a;width:60px;">Ítem</th>
            <th style="padding:7px;border:1px solid #1e3a8a;width:80px;">Cantidad</th>
            <th style="padding:7px;border:1px solid #1e3a8a;text-align:left;">Descripción</th>
            <th style="padding:7px;border:1px solid #1e3a8a;text-align:right;width:110px;">Precio Unitario</th>
            <th style="padding:7px;border:1px solid #1e3a8a;text-align:right;width:110px;">Total</th>
          </tr>
        </thead>
        <tbody>${filas}</tbody>
      </table>

      <div style="display:flex;justify-content:flex-end;margin-bottom:16px;">
        <table style="border-collapse:collapse;width:260px;font-size:13px;">
          <tr><td style="border:1px solid #cbd5e1;padding:6px;font-weight:bold;">Subtotal</td><td style="border:1px solid #cbd5e1;padding:6px;text-align:right;">${fmt(pedido.total)}</td></tr>
          <tr style="background:#eff6ff;"><td style="border:1px solid #1e3a8a;padding:6px;font-weight:bold;color:#1e3a8a;">Total a Pagar</td><td style="border:1px solid #1e3a8a;padding:6px;text-align:right;font-weight:bold;color:#1e3a8a;">${fmt(pedido.total)}</td></tr>
          <tr><td style="border:1px solid #cbd5e1;padding:6px;font-weight:bold;">Saldo Pendiente</td><td style="border:1px solid #cbd5e1;padding:6px;text-align:right;font-weight:bold;">${fmt(pedido.saldo)}</td></tr>
        </table>
      </div>

      <div style="margin-bottom:16px;">
        <div style="font-size:12px;font-weight:bold;color:#1e3a8a;margin-bottom:4px;">Historial de Abonos</div>
        <table style="width:100%;border-collapse:collapse;font-size:12px;">
          <thead>
            <tr style="background:#eff6ff;color:#1e3a8a;">
              <th style="border:1px solid #cbd5e1;padding:5px;text-align:left;width:110px;">Fecha</th>
              <th style="border:1px solid #cbd5e1;padding:5px;text-align:left;width:120px;">Método</th>
              <th style="border:1px solid #cbd5e1;padding:5px;text-align:left;">Nota</th>
              <th style="border:1px solid #cbd5e1;padding:5px;text-align:right;width:110px;">Monto</th>
            </tr>
          </thead>
          <tbody>${filasAbonos}</tbody>
        </table>
      </div>

      <div style="border:1px solid #cbd5e1;padding:10px;font-size:12px;margin-bottom:36px;">
        <strong>Observaciones:</strong> Plazo de crédito sujeto a la condición indicada (${pedido.condicion_pago}). Vence el ${pedido.fecha_vencimiento}.
      </div>

      <div style="display:flex;justify-content:space-between;gap:32px;font-size:12px;">
        <div style="flex:1;border-top:1px solid #0f172a;padding-top:6px;">Entregado por: Firma</div>
        <div style="flex:1;border-top:1px solid #0f172a;padding-top:6px;">Recibido Conforme: Nombre, Cédula, Firma y Sello</div>
      </div>
    </div>
  `;
}