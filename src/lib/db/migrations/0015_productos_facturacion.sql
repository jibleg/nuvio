-- 0015_productos_facturacion.sql
-- Catálogo de productos y servicios que cada tenant factura de forma
-- habitual. Guarda una vez la clave SAT de producto/servicio, la clave de
-- unidad, la descripción y el precio para no recapturarlos en cada concepto:
-- al elegir un producto en "Agregar concepto" se prellenan esos campos, que
-- siguen siendo editables por factura.
--
-- Tabla nueva y propia: `infinity.productos` (heredada de factura-facil) es
-- del sistema de laboratorio, no tiene `cve_cliente` y no sirve para un
-- catálogo multitenant. `cfdi.concepto` NO gana FK hacia aquí a propósito: el
-- concepto timbrado es un snapshot y no debe cambiar si el producto cambia.

BEGIN;

CREATE SEQUENCE IF NOT EXISTS cfdi.sq_cfdi_productos;

CREATE TABLE IF NOT EXISTS cfdi.productos (
  cve_producto  integer       PRIMARY KEY DEFAULT nextval('cfdi.sq_cfdi_productos'),
  cve_cliente   integer       NOT NULL REFERENCES corporativo.clientes(cve_cliente),
  -- 1 = producto, 2 = servicio.
  tipo          smallint      NOT NULL CHECK (tipo IN (1, 2)),
  -- Código interno / SKU del tenant, opcional (mismo largo que NoIdentificacion del concepto).
  codigo        varchar(20),
  -- CFDI 4.0 limita Concepto/@Descripcion a 1000 caracteres.
  descripcion   varchar(1000) NOT NULL,
  cve_servicio  integer       NOT NULL REFERENCES cfdi.servicio(cve_servicio),
  cve_unidad    integer       NOT NULL REFERENCES cfdi.unidad(cve_unidad),
  precio        numeric(18,4) NOT NULL CHECK (precio > 0),
  -- 1 = IVA 16% trasladado, 0 = no objeto de impuesto (igual que el concepto).
  gravado       smallint      NOT NULL DEFAULT 1,
  activo        smallint      NOT NULL DEFAULT 1,
  fecha_alta    timestamptz   NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_productos_cliente
  ON cfdi.productos (cve_cliente, activo);

-- El código, si se captura, no se repite dentro del mismo tenant.
CREATE UNIQUE INDEX IF NOT EXISTS ux_productos_cliente_codigo
  ON cfdi.productos (cve_cliente, upper(codigo))
  WHERE codigo IS NOT NULL;

ALTER TABLE cfdi.productos          OWNER TO nuvio;
ALTER SEQUENCE cfdi.sq_cfdi_productos OWNER TO nuvio;

COMMIT;
