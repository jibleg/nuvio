-- 0017_cancelaciones_programadas.sql
-- Revisión automática de las cancelaciones que esperan respuesta del receptor.
--
-- `cancelacion_programacion`: a qué hora y qué días la quiere cada tenant (hora
-- del centro de México) y el resultado de la última corrida. La fila se crea
-- sola con los valores por defecto (06:00, todos los días).
-- `cancelacion_notificacion`: bitácora de cada cambio de estatus; alimenta la
-- tarjeta "Solicitudes de cancelación" del tablero.
--
-- Aplicar ANTES de desplegar el código: el tablero ya consulta estas tablas.

BEGIN;

CREATE TABLE IF NOT EXISTS cfdi.cancelacion_programacion (
  cve_cliente       integer     PRIMARY KEY REFERENCES corporativo.clientes(cve_cliente),
  activo            smallint    NOT NULL DEFAULT 1 CHECK (activo IN (0, 1)),
  hora              varchar(5)  NOT NULL DEFAULT '06:00' CHECK (hora ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  -- 0 = domingo … 6 = sábado.
  dias              smallint[]  NOT NULL DEFAULT '{0,1,2,3,4,5,6}'
    CHECK (cardinality(dias) > 0 AND dias <@ '{0,1,2,3,4,5,6}'::smallint[]),
  -- Día (en México) de la última corrida: impide repetirla el mismo día.
  ultimo_dia        date,
  ultima_ejecucion  timestamptz,
  revisadas         integer     NOT NULL DEFAULT 0,
  actualizadas      integer     NOT NULL DEFAULT 0,
  errores           integer     NOT NULL DEFAULT 0
);

CREATE SEQUENCE IF NOT EXISTS cfdi.sq_cfdi_cancelacion_notificacion;

CREATE TABLE IF NOT EXISTS cfdi.cancelacion_notificacion (
  cve_notificacion  integer      PRIMARY KEY DEFAULT nextval('cfdi.sq_cfdi_cancelacion_notificacion'),
  -- Factura o complemento de pago: ambos son filas de cfdi.factura.
  cve_factura       integer      NOT NULL REFERENCES cfdi.factura(cve_factura) ON DELETE CASCADE,
  estatus           varchar(20)  NOT NULL,
  -- Texto del SAT, p. ej. "Cancelado con aceptación" o "Plazo vencido".
  detalle_sat       varchar(100),
  fecha             timestamptz  NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_cancelacion_notificacion_factura
  ON cfdi.cancelacion_notificacion (cve_factura, fecha DESC);

ALTER TABLE cfdi.cancelacion_programacion OWNER TO nuvio;
ALTER TABLE cfdi.cancelacion_notificacion OWNER TO nuvio;
ALTER SEQUENCE cfdi.sq_cfdi_cancelacion_notificacion OWNER TO nuvio;

COMMIT;
