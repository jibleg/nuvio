import type { ColumnaImportacion } from "@/lib/importacion";

export const COLUMNAS_CONTACTOS: ColumnaImportacion[] = [
  { clave: "tipo", titulo: "Tipo", ayuda: "Cliente o Proveedor. Vacío: Cliente.", ejemplo: "Cliente" },
  { clave: "razonSocial", titulo: "Razón social", requerida: true, ayuda: "Tal como aparece en su Constancia de Situación Fiscal, sin S.A. de C.V.", ejemplo: "COMERCIALIZADORA DEL SUR" },
  { clave: "rfc", titulo: "RFC", requerida: true, ayuda: "12 caracteres (empresa) o 13 (persona física).", ejemplo: "CSU010101AB1" },
  { clave: "nombreComercial", titulo: "Nombre comercial", ayuda: "Cómo lo conoces tú.", ejemplo: "Tiendas del Sur" },
  { clave: "regimen", titulo: "Régimen fiscal", ayuda: "Clave de 3 dígitos del SAT. Hace falta para facturarle.", ejemplo: "601" },
  { clave: "codigoPostal", titulo: "Código postal", ayuda: "El de su domicilio fiscal, 5 dígitos. Hace falta para facturarle.", ejemplo: "86000" },
  { clave: "uso", titulo: "Uso de CFDI", ayuda: "Clave del SAT que se propondrá al facturarle.", ejemplo: "G03" },
  { clave: "formaPago", titulo: "Forma de pago", ayuda: "Clave del SAT: 01 efectivo, 03 transferencia, 99 por definir…", ejemplo: "03" },
  { clave: "metodo", titulo: "Método de pago", ayuda: "PUE (una exhibición) o PPD (parcialidades o crédito).", ejemplo: "PUE" },
  { clave: "email", titulo: "Correo", ayuda: "A donde se envían las facturas.", ejemplo: "pagos@ejemplo.com" },
  { clave: "telefono", titulo: "Teléfono", ayuda: "", ejemplo: "9931234567" },
  { clave: "calle", titulo: "Calle", ayuda: "Calle y número.", ejemplo: "Av. Principal 100" },
  { clave: "colonia", titulo: "Colonia", ayuda: "", ejemplo: "Centro" },
  { clave: "ciudad", titulo: "Ciudad", ayuda: "", ejemplo: "Villahermosa" },
];
