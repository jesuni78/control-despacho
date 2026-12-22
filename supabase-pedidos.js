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
      telefono: "0412-0000000"
    })
    .select("id")
    .single();
  if (errIns) throw errIns;
  return creado.id;
}

export async function guardarPedido(codigo = "PED-0002") {
  const clienteId = await obtenerClienteIdDemo();
  const hoy = new Date();
  const fechaDespacho = hoy.toISOString().slice(0, 10);
  const fechaVencimiento = new Date(hoy.getTime() + 15 * 86400000)
    .toISOString()
    .slice(0, 10);

  const { error: errPed } = await supabase.from("pedidos").insert({
    id: codigo,
    cliente_id: clienteId,
    fecha_despacho: fechaDespacho,
    condicion_pago: "Credito 15 dias",
    fecha_vencimiento: fechaVencimiento,
    estado: "PENDIENTE"
  });
  if (errPed) throw errPed;

  const items = [
    {
      pedido_id: codigo,
      item: 1,
      cantidad: 3,
      descripcion: "Thinner galon",
      precio_unitario: 18
    },
    {
      pedido_id: codigo,
      item: 2,
      cantidad: 5,
      descripcion: 'Clavo acero 2"',
      precio_unitario: 6
    }
  ];

  const { error: errItems } = await supabase.from("pedido_items").insert(items);
  if (errItems) throw errItems;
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

  const [{ data: cliente }, { data: items }, { data: abonos }] =
    await Promise.all([
      supabase
        .from("clientes")
        .select("*")
        .eq("id", pedido.cliente_id)
        .maybeSingle(),
      supabase
        .from("pedido_items")
        .select("*")
        .eq("pedido_id", codigo)
        .order("item", { ascending: true }),
      supabase
        .from("pedido_abonos")
        .select("*")
        .eq("pedido_id", codigo)
        .order("id", { ascending: true })
    ]);

  const subtotal = (items || []).reduce(
    (acc, it) => acc + Number(it.cantidad || 0) * Number(it.precio_unitario || 0),
    0
  );
  const totalAbonos = (abonos || []).reduce(
    (acc, ab) => acc + Number(ab.monto || 0),
    0
  );
  const saldo = Math.max(0, subtotal - totalAbonos);

  return {
    ...pedido,
    cliente: cliente || {},
    items: items || [],
    abonos: abonos || [],
    subtotal,
    total: subtotal,
    saldo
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
    monto,
    metodo,
    nota
  });
  if (error) throw error;
}
