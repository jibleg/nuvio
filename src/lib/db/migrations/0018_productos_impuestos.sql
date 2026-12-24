-- 0018_productos_impuestos.sql
-- Impuestos completos en el catálogo de productos y servicios: IVA 16%, 8%,
-- 0%, exento o no objeto, más retenciones de IVA e ISR. Los conceptos de
-- factura no necesitan cambios: `cfdi.concepto_impuestos` ya distinguía
-- traslado/retención, factor y tasa.
--
-- `gravado` se conserva solo para poder regresar a la versión anterior del
-- código; la nueva ya no lo lee ni lo escribe.
--
-- Aplicar ANTES de desplegar el código.

BEGIN;

ALTER TABLE cfdi.productos
  ADD COLUMN IF NOT EXISTS iva varchar(10)
    CHECK (iva IN ('16', '8', '0', 'exento', 'no_objeto')),
  ADD COLUMN IF NOT EXISTS retencion_iva numeric(8, 6) CHECK (retencion_iva > 0),
  ADD COLUMN IF NOT EXISTS retencion_isr numeric(8, 6) CHECK (retencion_isr > 0);

UPDATE cfdi.productos SET iva = CASE WHEN gravado = 0 THEN 'no_objeto' ELSE '16' END WHERE iva IS NULL;

ALTER TABLE cfdi.productos
  ALTER COLUMN iva SET DEFAULT '16',
  ALTER COLUMN iva SET NOT NULL;

COMMIT;
