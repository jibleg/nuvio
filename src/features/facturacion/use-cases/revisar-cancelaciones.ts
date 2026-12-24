import { momentoMexico } from "@/lib/cfdi/fecha";
import {
  apartarRevisionesPendientes,
  listDocumentosPorConfirmar,
  registrarResultadoRevision,
} from "../repositories/cancelaciones-repository";
import { verificarDocumento } from "./verificar-estatus-cancelacion";

/**
 * Consulta ante el SAT, una por una, las cancelaciones sin confirmar de un
 * tenant. Un documento que falla (PAC caído, datos incompletos) no detiene a
 * los demás: se cuenta como error y se reintenta en la siguiente corrida.
 */
async function revisarCliente(idCliente: number) {
  const resultado = { revisadas: 0, actualizadas: 0, errores: 0 };
  for (const id of await listDocumentosPorConfirmar(idCliente)) {
    resultado.revisadas++;
    try {
      const r = await verificarDocumento(id, idCliente);
      if (!r.ok) {
        resultado.errores++;
        console.error(`[cancelaciones] documento ${id}: ${r.error}`);
      } else if (r.cambio) {
        resultado.actualizadas++;
      }
    } catch (err) {
      resultado.errores++;
      console.error(`[cancelaciones] documento ${id}:`, err);
    }
  }
  return resultado;
}

/** Corre la revisión de cada tenant al que ya le tocó su horario de hoy. Se llama cada minuto (`src/instrumentation.ts`). */
export async function revisarCancelacionesProgramadas(ahora = new Date()): Promise<void> {
  for (const idCliente of await apartarRevisionesPendientes(momentoMexico(ahora))) {
    try {
      const r = await revisarCliente(idCliente);
      await registrarResultadoRevision(idCliente, r);
      console.log(
        `[cancelaciones] cliente ${idCliente}: ${r.revisadas} revisadas, ${r.actualizadas} actualizadas, ${r.errores} con error`,
      );
    } catch (err) {
      console.error(`[cancelaciones] cliente ${idCliente}:`, err);
    }
  }
}
