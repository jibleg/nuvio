import {
  listFormasPago,
  listMetodosPago,
  listRegimenesFiscales,
  listUsosCfdi,
  type CatalogoItem,
} from "@/lib/cfdi/catalogos";
import { conCeros, motivoZod, normalizar, type FilaImportacion, type RevisionImportacion } from "@/lib/importacion";
import { COLUMNAS_CONTACTOS } from "../importacion-columnas";
import { createContactos, listContactos } from "../repositories/contactos-repository";
import { contactoFormSchema } from "../schemas";
import type { ContactoFormData, TipoContacto } from "../types";

/** Persona moral (3 letras) o física (4), fecha y homoclave. */
const RFC = /^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/;
/** RFC genéricos (público en general y extranjeros): se comparten entre muchos clientes. */
const RFC_GENERICOS = ["XAXX010101000", "XEXX010101000"];
const LARGO_CP = 5;
const LARGO_FORMA_PAGO = 2;

function aTipo(texto: string): TipoContacto | undefined {
  const plano = normalizar(texto);
  if (plano === "" || plano === "cliente") return "cliente";
  return plano === "proveedor" ? "proveedor" : undefined;
}

function identidad(c: Pick<ContactoFormData, "tipo" | "rfc" | "razonSocial">): string {
  const rfc = c.rfc.toUpperCase();
  const nombre = RFC_GENERICOS.includes(rfc) ? c.razonSocial.trim().toLowerCase() : "";
  return `${c.tipo}|${rfc}|${nombre}`;
}

export async function importarContactosUseCase(
  filas: FilaImportacion[],
  idCliente: number,
  confirmar: boolean,
): Promise<RevisionImportacion> {
  const [regimenes, usos, formasPago, metodos, existentes] = await Promise.all([
    listRegimenesFiscales(),
    listUsosCfdi(),
    listFormasPago(),
    listMetodosPago(),
    listContactos(idCliente),
  ]);

  const vistos = new Set(existentes.map(identidad));
  const nuevos: ContactoFormData[] = [];
  const revision: RevisionImportacion = { nuevos: 0, omitidos: [], errores: [] };

  for (const f of filas) {
    const v = (clave: string) => f.valores[clave] ?? "";
    const error = (motivo: string) => revision.errores.push({ fila: f.fila, motivo });

    const tipo = aTipo(v("tipo"));
    if (!tipo) {
      error("Tipo: escribe Cliente o Proveedor");
      continue;
    }
    const rfc = v("rfc").toUpperCase().replace(/[\s-]/g, "");
    if (!RFC.test(rfc)) {
      error(rfc ? `RFC: "${rfc}" no tiene el formato correcto` : "RFC: Requerido");
      continue;
    }

    // Claves SAT → id. Una clave escrita que no existe es error, no se ignora.
    const invalidas: string[] = [];
    const idDe = (titulo: string, catalogo: CatalogoItem[], clave: string): string => {
      if (clave === "") return "";
      const item = catalogo.find((c) => c.id > 0 && c.clave === clave);
      if (!item) invalidas.push(`${titulo}: la clave "${clave}" no existe`);
      return item ? String(item.id) : "";
    };
    const claves = {
      idRegimen: idDe("Régimen fiscal", regimenes, v("regimen")),
      idUso: idDe("Uso de CFDI", usos, v("uso").toUpperCase()),
      idFormaPago: idDe("Forma de pago", formasPago, conCeros(v("formaPago"), LARGO_FORMA_PAGO)),
      idMetodo: idDe("Método de pago", metodos, v("metodo").toUpperCase()),
    };
    if (invalidas.length > 0) {
      error(invalidas[0]);
      continue;
    }

    const parsed = contactoFormSchema.safeParse({
      tipo,
      razonSocial: v("razonSocial"),
      rfc,
      nombreComercial: v("nombreComercial"),
      calle: v("calle"),
      colonia: v("colonia"),
      ciudad: v("ciudad"),
      codigoPostal: conCeros(v("codigoPostal"), LARGO_CP),
      telefono: v("telefono"),
      email: v("email"),
      ...claves,
    });
    if (!parsed.success) {
      error(motivoZod(parsed.error, COLUMNAS_CONTACTOS));
      continue;
    }

    const id = identidad(parsed.data);
    if (vistos.has(id)) {
      revision.omitidos.push({ fila: f.fila, motivo: `${parsed.data.razonSocial} (${rfc})` });
      continue;
    }
    vistos.add(id);
    nuevos.push(parsed.data);
  }

  revision.nuevos = confirmar ? await createContactos(idCliente, nuevos) : nuevos.length;
  return revision;
}
