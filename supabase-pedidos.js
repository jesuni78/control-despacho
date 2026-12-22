import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import * as cfg from "./supabase-config.js";

const SUPABASE_URL =
  cfg.SUPABASE_URL ||
  cfg.supabaseUrl ||
  cfg.url ||
  cfg.SUPABASE_PROJECT_URL ||
  window.SUPABASE_URL ||
  "";

const SUPABASE_KEY =
  cfg.SUPABASE_ANON_KEY ||
  cfg.SUPABASE_PUBLISHABLE_KEY ||
  cfg.publishableKey ||
  cfg.anonKey ||
  cfg.key ||
  window.SUPABASE_KEY ||
  "";

const supabase =
  cfg.supabase ||
  cfg.sb ||
  cfg.supabaseClient ||
  cfg.default ||
  window.sb ||
  createClient(SUPABASE_URL, SUPABASE_KEY);

window.sb = supabase;

function toNum(val, fallback = 0) {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function round2(val) {
  return Number(toNum(val, 0).toFixed(2));
}

async function obtenerClienteIdDemo() {
  const { data, error } = await supabase
    .from("clientes")
    .select("id")
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  if (data?.id) return data.id;

  const { data: creado, error: errIns } = await supabase
    .from("clientes")
    .insert({
      razon_social: "Cliente Prueba",
      rif: "J-00000000-0",
      direccion: "Barinas",
      telefono: "0412-0000000",
    })
    .select("id")
    .single();

  if (errIns) throw errIns;
  return creado.id;
}

function normalizarItemsPedido(codigo, items) {
  const baseDemo = [
    { item: 1, cantidad: 3, descripcion: "Thinner galon", precio_unit: 18 },
    { item: 2, cantidad: 5, descripcion: 'Clavo acero 2"', precio_unit: 6 },
  ];

  const fuente = Array.isArray(items) && items.length ? items : baseDemo;
  const filtrados = fuente.filter((it) => String(it?.descripcion || "").trim() !== "");
  const lista = filtrados.length ? filtrados : baseDemo;

  return lista.map((it, idx) => {
    const cantidad = toNum(it.cantidad, 0);
    const precioUnit = toNum(it.precio_unit ?? it.precio_unitario ?? it.precio, 0);
    const subtotal = round2(cantidad * precioUnit);

    return {
      pedido_id: codigo,
      item: toNum(it.item, idx + 1),
      cantidad,
      descripcion: String(it.descripcion || "").trim(),
      precio_unit: precioUnit,
      subtotal,
    };
  });
}

export async function guardarPedido(codigo = "PED-0002", payload = {}) {
  const clienteId = payload.cliente_id || (await obtenerClienteIdDemo());
  const hoy = new Date();
  const fechaDespacho = payload.fecha_despacho || hoy.toISOString().slice(0, 10);
  const diasCredito = toNum(payload.dias_credito, 15);
  const fechaVencimiento =
    payload.fecha_vencimiento ||
    new Date(hoy.getTime() + diasCredito * 86400000).toISOString().slice(0, 10);

  const pedidoRow = {
    id: codigo,
    cliente_id: clienteId,
    fecha_despacho: fechaDespacho,
    condicion_pago: payload.condicion_pago || `Credito ${diasCredito} dias`,
    fecha_vencimiento: fechaVencimiento,
    estado: payload.estado || "PENDIENTE",
  };

  const { error: errPed } = await supabase.from("pedidos").insert(pedidoRow);
  if (errPed) throw errPed;

  const items = normalizarItemsPedido(codigo, payload.items);
  const { error: errItems } = await supabase.from("pedido_items").insert(items);
  if (errItems) throw errItems;

  return { pedido: pedidoRow, items };
}

export async function cargarPedido(codigo) {
  const { data: pedido, error: errPed } = await supabase
    .from("pedidos")
    .select("*")
    .eq("id", codigo)
    .maybeSingle();

  if (errPed) throw errPed;
  if (!pedido) {
    throw new Error(`No existe el pedido ${codigo}`);
  }

  const [
    { data: cliente, error: errCli },
    { data: items, error: errItems },
    { data: abonos, error: errAbonos },
  ] = await Promise.all([
    supabase.from("clientes").select("*").eq("id", pedido.cliente_id).maybeSingle(),
    supabase
      .from("pedido_items")
      .select("*")
      .eq("pedido_id", codigo)
      .order("item", { ascending: true }),
    supabase
      .from("pedido_abonos")
      .select("*")
      .eq("pedido_id", codigo)
      .order("id", { ascending: true }),
  ]);

  if (errCli) throw errCli;
  if (errItems) throw errItems;
  if (errAbonos) throw errAbonos;

  const itemsNormalizados = (items || []).map((it) => {
    const cantidad = toNum(it.cantidad, 0);
    const precioUnit = toNum(it.precio_unit ?? it.precio_unitario ?? it.precio, 0);
    const subtotal =
      it.subtotal !== null && it.subtotal !== undefined
        ? toNum(it.subtotal, round2(cantidad * precioUnit))
        : round2(cantidad * precioUnit);

    return {
      ...it,
      cantidad,
      precio_unit: precioUnit,
      subtotal,
    };
  });

  const subtotal = round2(
    itemsNormalizados.reduce((acc, it) => acc + toNum(it.subtotal, 0), 0)
  );
  const totalAbonos = round2(
    (abonos || []).reduce((acc, ab) => acc + toNum(ab.monto, 0), 0)
  );
  const saldo = Math.max(0, round2(subtotal - totalAbonos));

  return {
    ...pedido,
    cliente: cliente || {},
    items: itemsNormalizados,
    abonos: abonos || [],
    subtotal,
    total: subtotal,
    saldo,
  };
}

export async function actualizarEstadoPedido(codigo, estado) {
  const { error } = await supabase
    .from("pedidos")
    .update({ estado })
    .eq("id", codigo);

  if (error) throw error;
}

export async function registrarAbono(codigo, monto, metodo = "ZELLE", nota = "") {
  const { error } = await supabase.from("pedido_abonos").insert({
    pedido_id: codigo,
    monto: toNum(monto, 0),
    metodo,
    nota,
  });

  if (error) throw error;
}
