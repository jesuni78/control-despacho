import { SUPABASE_CONFIG } from "./supabase-config.js";

const HEADERS = {
  apikey: SUPABASE_CONFIG.publishableKey,
  Authorization: `Bearer ${SUPABASE_CONFIG.publishableKey}`,
  "Content-Type": "application/json",
  Prefer: "return=representation"
};

function calcularVencimiento(fechaDespacho, condicionPago) {
  const diasMatch = String(condicionPago || "").match(/(\d+)\s*d[ií]as/i);
  if (!diasMatch) return fechaDespacho;
  const dias = Number(diasMatch[1]);
  const d = new Date(`${fechaDespacho}T00:00:00`);
  d.setDate(d.getDate() + dias);
  return d.toISOString().slice(0, 10);
}

export async function obtenerOrCrearCliente(cliente) {
  const q = encodeURIComponent(cliente.rif);
  const resGet = await fetch(
    `${SUPABASE_CONFIG.url}/rest/v1/clientes?rif=eq.${q}&select=id,razon_social,rif,direccion,telefono`,
    { headers: HEADERS }
  );
  if (!resGet.ok) throw new Error(await resGet.text());
  const existentes = await resGet.json();
  if (Array.isArray(existentes) && existentes.length > 0) {
    return existentes[0];
  }

  const resPost = await fetch(`${SUPABASE_CONFIG.url}/rest/v1/clientes`, {
    method: "POST",
    headers: HEADERS,
    body: JSON.stringify([{
      razon_social: cliente.razon_social,
      rif: cliente.rif,
      direccion: cliente.direccion,
      telefono: cliente.telefono
    }])
  });
  if (!resPost.ok) throw new Error(await resPost.text());
  const creados = await resPost.json();
  return creados[0];
}

export async function guardarPedido({ id, cliente, fecha_despacho, condicion_pago, items }) {
  const cli = await obtenerOrCrearCliente(cliente);

  const itemsNormalizados = items.map((it, idx) => {
    const cantidad = Number(it.cantidad);
    const precio_unit = Number(it.precio_unit);
    return {
      pedido_id: id,
      item: it.item ?? idx + 1,
      cantidad,
      descripcion: it.descripcion,
      precio_unit,
      subtotal: Number((cantidad * precio_unit).toFixed(2))
    };
  });

  const total = Number(
    itemsNormalizados.reduce((acc, it) => acc + it.subtotal, 0).toFixed(2)
  );
  const fecha_vencimiento = calcularVencimiento(fecha_despacho, condicion_pago);

  const resPedido = await fetch(`${SUPABASE_CONFIG.url}/rest/v1/pedidos`, {
    method: "POST",
    headers: HEADERS,
    body: JSON.stringify([{
      id,
      cliente_id: cli.id,
      fecha_despacho,
      condicion_pago,
      fecha_vencimiento,
      estado: "PENDIENTE",
      total,
      saldo: total
    }])
  });
  if (!resPedido.ok) throw new Error(await resPedido.text());

  const resItems = await fetch(`${SUPABASE_CONFIG.url}/rest/v1/pedido_items`, {
    method: "POST",
    headers: HEADERS,
    body: JSON.stringify(itemsNormalizados)
  });
  if (!resItems.ok) throw new Error(await resItems.text());

  return { id, total, fecha_vencimiento };
}

export async function cargarPedido(id) {
  const select =
    "id,fecha_despacho,condicion_pago,fecha_vencimiento,estado,total,saldo," +
    "clientes(razon_social,rif,direccion,telefono)," +
    "pedido_items(item,cantidad,descripcion,precio_unit,subtotal)," +
    "pedido_abonos(id,monto,metodo,nota,creado_en)";

  const res = await fetch(
    `${SUPABASE_CONFIG.url}/rest/v1/pedidos?id=eq.${encodeURIComponent(id)}&select=${select}`,
    {
      headers: {
        apikey: SUPABASE_CONFIG.publishableKey,
        Authorization: `Bearer ${SUPABASE_CONFIG.publishableKey}`
      }
    }
  );
  if (!res.ok) throw new Error(await res.text());
  const rows = await res.json();
  return rows[0] || null;
}

export async function actualizarEstadoPedido(pedidoId, nuevoEstado) {
  const res = await fetch(
    `${SUPABASE_CONFIG.url}/rest/v1/pedidos?id=eq.${encodeURIComponent(pedidoId)}`,
    {
      method: "PATCH",
      headers: HEADERS,
      body: JSON.stringify({ estado: nuevoEstado })
    }
  );
  if (!res.ok) throw new Error(await res.text());
  const rows = await res.json();
  return rows[0];
}

export async function registrarAbono({ pedidoId, monto, metodo = "EFECTIVO", nota = "" }) {
  const montoNum = Number(monto);
  if (!Number.isFinite(montoNum) || montoNum <= 0) {
    throw new Error("El monto del abono debe ser mayor a 0.");
  }

  const pedido = await cargarPedido(pedidoId);
  if (!pedido) throw new Error("Pedido no encontrado.");

  const saldoActual = Number(pedido.saldo ?? pedido.total ?? 0);
  if (montoNum > saldoActual + 0.0001) {
    throw new Error(`El abono (${montoNum.toFixed(2)}) supera el saldo (${saldoActual.toFixed(2)}).`);
  }

  const nuevoSaldo = Number(Math.max(0, saldoActual - montoNum).toFixed(2));
  const nuevoEstado = nuevoSaldo === 0 ? "PAGADO" : "ABONADO";

  const resAbono = await fetch(`${SUPABASE_CONFIG.url}/rest/v1/pedido_abonos`, {
    method: "POST",
    headers: HEADERS,
    body: JSON.stringify([{
      pedido_id: pedidoId,
      monto: montoNum,
      metodo,
      nota
    }])
  });
  if (!resAbono.ok) throw new Error(await resAbono.text());

  const resPedido = await fetch(
    `${SUPABASE_CONFIG.url}/rest/v1/pedidos?id=eq.${encodeURIComponent(pedidoId)}`,
    {
      method: "PATCH",
      headers: HEADERS,
      body: JSON.stringify({ saldo: nuevoSaldo, estado: nuevoEstado })
    }
  );
  if (!resPedido.ok) throw new Error(await resPedido.text());

  return { pedidoId, nuevoSaldo, nuevoEstado };
}