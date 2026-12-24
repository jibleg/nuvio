-- 0016_empresa_datos_cobro.sql
-- Cuenta bancaria donde cada empresa emisora (matriz o sucursal con RFC
-- propio) recibe transferencias. Se muestra en el recordatorio de pago que se
-- envía al cliente; no forma parte del CFDI. Opcional: sin CLABE, el
-- recordatorio sale sin datos bancarios.
--
-- Aplicar ANTES de desplegar el código: el alta de sucursales ya incluye
-- estas columnas en su INSERT.

BEGIN;

ALTER TABLE corporativo.empresas
  ADD COLUMN IF NOT EXISTS cobro_banco varchar(60),
  ADD COLUMN IF NOT EXISTS cobro_clabe varchar(18)
    CHECK (cobro_clabe ~ '^[0-9]{18}$');

COMMIT;
