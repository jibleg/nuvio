-- 0019_notas_credito_factura_global.sql
-- Notas de crédito (CFDI de egreso) y factura global al público en general.
--
-- La nota de crédito no necesita tablas nuevas: es otra fila de `cfdi.factura`
-- (tipo de comprobante 2) ligada a la original por `cfdi_relacionado`. La
-- global guarda el periodo que ampara (nodo `InformacionGlobal`).
--
-- Agrega también dos formas de pago del SAT que las notas de crédito usan
-- cuando no se devuelve dinero: 15 Condonación y 17 Compensación.
--
-- Aplicar ANTES de desplegar el código.

BEGIN;

ALTER TABLE cfdi.factura
  ADD COLUMN IF NOT EXISTS global_periodicidad varchar(2)
    CHECK (global_periodicidad IN ('01', '02', '03', '04', '05')),
  ADD COLUMN IF NOT EXISTS global_meses varchar(2),
  ADD COLUMN IF NOT EXISTS global_anio smallint;

CREATE INDEX IF NOT EXISTS ix_factura_cfdi_relacionado
  ON cfdi.factura (cfdi_relacionado) WHERE cfdi_relacionado IS NOT NULL;

INSERT INTO cfdi.forma_pago (cve_forma_pago, nombre_forma_pago, descripcion_forma_pago, activo, real_forma_pago)
SELECT (SELECT max(cve_forma_pago) FROM cfdi.forma_pago) + n.orden, n.clave, n.descripcion, 1, 0
FROM (VALUES (1, '15', 'CONDONACION'), (2, '17', 'COMPENSACION')) AS n (orden, clave, descripcion)
WHERE NOT EXISTS (SELECT 1 FROM cfdi.forma_pago f WHERE f.nombre_forma_pago = n.clave);

COMMIT;
