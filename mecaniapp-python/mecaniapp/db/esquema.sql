-- =============================================================================
-- MecaniApp — Esquema de la base de datos SQLite
-- =============================================================================
-- Principio del proyecto: las reglas críticas del negocio viven en la BASE DE DATOS,
-- no en la pantalla. Por eso aquí hay restricciones CHECK, claves foráneas, un índice
-- único parcial y TRIGGERS que rechazan lo que no está permitido aunque alguien
-- intente saltarse la interfaz.
--
-- Este archivo se ejecuta cada vez que arranca la app; todo usa IF NOT EXISTS, así que
-- no borra datos. La función distancia_km() la registra Python (mecaniapp/db.py) en cada
-- conexión: SQLite permite agregar funciones propias escritas en Python.
-- =============================================================================

-- 1. USUARIOS: una fila por persona. El rol decide qué pantallas ve.
CREATE TABLE IF NOT EXISTS usuarios (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre      TEXT    NOT NULL CHECK (length(trim(nombre)) BETWEEN 2 AND 80),
    correo      TEXT    NOT NULL UNIQUE COLLATE NOCASE CHECK (correo LIKE '%_@_%._%'),
    celular     TEXT    NOT NULL CHECK (length(celular) BETWEEN 7 AND 15),
    clave_hash  TEXT    NOT NULL,                      -- nunca la contraseña en texto
    rol         TEXT    NOT NULL CHECK (rol IN ('cliente', 'mecanico', 'admin')),
    suspendido  INTEGER NOT NULL DEFAULT 0 CHECK (suspendido IN (0, 1)),
    creado_en   TEXT    NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 2. MECÁNICOS: datos que solo tiene un mecánico (relación 1 a 1 con usuarios).
CREATE TABLE IF NOT EXISTS mecanicos (
    usuario_id         INTEGER PRIMARY KEY REFERENCES usuarios(id) ON DELETE CASCADE,
    verificado         INTEGER NOT NULL DEFAULT 0 CHECK (verificado IN (0, 1)),
    disponible         INTEGER NOT NULL DEFAULT 0 CHECK (disponible IN (0, 1)),
    lat                REAL CHECK (lat BETWEEN -90 AND 90),
    lng                REAL CHECK (lng BETWEEN -180 AND 180),
    anios_experiencia  INTEGER CHECK (anios_experiencia BETWEEN 0 AND 60),
    zona               TEXT CHECK (zona IS NULL OR length(zona) BETWEEN 2 AND 80),
    presentacion       TEXT CHECK (presentacion IS NULL OR length(presentacion) <= 300)
);

-- 3. CATEGORÍAS: el MVP tiene solo dos (Llanta y Batería). El precio lo edita el admin.
CREATE TABLE IF NOT EXISTS categorias (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    codigo       TEXT NOT NULL UNIQUE,
    nombre       TEXT NOT NULL,
    descripcion  TEXT NOT NULL,
    precio       REAL NOT NULL CHECK (precio > 0)
);

-- 4. ESPECIALIDADES: tabla de relación muchos a muchos (mecánico ↔ categoría).
CREATE TABLE IF NOT EXISTS especialidades (
    mecanico_id   INTEGER NOT NULL REFERENCES mecanicos(usuario_id) ON DELETE CASCADE,
    categoria_id  INTEGER NOT NULL REFERENCES categorias(id),
    PRIMARY KEY (mecanico_id, categoria_id)
);

-- 5. VEHÍCULOS del cliente.
CREATE TABLE IF NOT EXISTS vehiculos (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    cliente_id  INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    tipo        TEXT NOT NULL CHECK (tipo IN ('auto', 'moto', 'camioneta')),
    marca       TEXT NOT NULL CHECK (length(trim(marca)) >= 2),
    modelo      TEXT NOT NULL CHECK (length(trim(modelo)) >= 1),
    placa       TEXT NOT NULL CHECK (length(trim(placa)) BETWEEN 3 AND 10),
    color       TEXT
);

-- 6. AJUSTES de la plataforma: UNA sola fila (id = 1). Comisión y radio de búsqueda.
CREATE TABLE IF NOT EXISTS ajustes (
    id            INTEGER PRIMARY KEY CHECK (id = 1),
    comision_pct  REAL NOT NULL DEFAULT 10 CHECK (comision_pct BETWEEN 0 AND 50),
    radio_km      REAL NOT NULL DEFAULT 5  CHECK (radio_km > 0 AND radio_km <= 50)
);

-- 7. SOLICITUDES: la tabla central. Una fila = un pedido de auxilio.
CREATE TABLE IF NOT EXISTS solicitudes (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    cliente_id      INTEGER NOT NULL REFERENCES usuarios(id),
    vehiculo_id     INTEGER NOT NULL REFERENCES vehiculos(id),
    categoria_id    INTEGER NOT NULL REFERENCES categorias(id),
    mecanico_id     INTEGER REFERENCES usuarios(id),
    descripcion     TEXT NOT NULL DEFAULT '' CHECK (length(descripcion) <= 500),
    foto            TEXT,
    lat             REAL NOT NULL CHECK (lat BETWEEN -90 AND 90),
    lng             REAL NOT NULL CHECK (lng BETWEEN -180 AND 180),
    precio          REAL,                              -- lo pone el trigger, no la pantalla
    estado          TEXT NOT NULL DEFAULT 'buscando' CHECK (estado IN
                    ('buscando', 'asignado', 'en_camino', 'llego',
                     'en_servicio', 'completado', 'cancelado')),
    creado_en       TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    actualizado_en  TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- 8. CALIFICACIONES: una por solicitud completada (la clave primaria lo garantiza).
CREATE TABLE IF NOT EXISTS calificaciones (
    solicitud_id  INTEGER PRIMARY KEY REFERENCES solicitudes(id),
    mecanico_id   INTEGER NOT NULL REFERENCES usuarios(id),
    estrellas     INTEGER NOT NULL CHECK (estrellas BETWEEN 1 AND 5),
    comentario    TEXT NOT NULL DEFAULT '' CHECK (length(comentario) <= 300),
    creado_en     TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

-- =============================================================================
-- ÍNDICES
-- =============================================================================

-- "Un trabajo a la vez": índice ÚNICO PARCIAL. Solo puede existir UNA solicitud activa
-- por mecánico. Si intenta aceptar otra, SQLite la rechaza (UNIQUE constraint failed).
CREATE UNIQUE INDEX IF NOT EXISTS un_trabajo_activo_por_mecanico
    ON solicitudes (mecanico_id)
    WHERE estado IN ('asignado', 'en_camino', 'llego', 'en_servicio');

CREATE INDEX IF NOT EXISTS solicitudes_por_estado  ON solicitudes (estado);
CREATE INDEX IF NOT EXISTS solicitudes_por_cliente ON solicitudes (cliente_id);

-- =============================================================================
-- VISTA: promedio de calificaciones (se CALCULA, nunca se guarda a mano)
-- =============================================================================
CREATE VIEW IF NOT EXISTS promedio_mecanico AS
    SELECT mecanico_id,
           round(avg(estrellas), 1) AS promedio,
           count(*)                 AS cantidad
      FROM calificaciones
     GROUP BY mecanico_id;

-- =============================================================================
-- TRIGGERS (disparadores): reglas que se ejecutan solas dentro de la base
-- =============================================================================

-- T1. Al CREAR una solicitud: validar que quien la crea es un cliente activo, que el
--     vehículo es suyo, y que no viene "pre-asignada" ni con otro estado.
CREATE TRIGGER IF NOT EXISTS solicitud_validar_nueva
BEFORE INSERT ON solicitudes
BEGIN
    SELECT RAISE(ABORT, 'Solo un cliente activo puede pedir auxilio')
     WHERE NOT EXISTS (SELECT 1 FROM usuarios
                        WHERE id = NEW.cliente_id AND rol = 'cliente' AND suspendido = 0);
    SELECT RAISE(ABORT, 'El vehículo no pertenece al cliente')
     WHERE NOT EXISTS (SELECT 1 FROM vehiculos
                        WHERE id = NEW.vehiculo_id AND cliente_id = NEW.cliente_id);
    SELECT RAISE(ABORT, 'Una solicitud nueva siempre empieza buscando mecánico')
     WHERE NEW.estado <> 'buscando' OR NEW.mecanico_id IS NOT NULL;
    SELECT RAISE(ABORT, 'Ya tienes una solicitud en curso')
     WHERE EXISTS (SELECT 1 FROM solicitudes
                    WHERE cliente_id = NEW.cliente_id
                      AND estado NOT IN ('completado', 'cancelado'));
END;

-- T2. Después de crearla: el PRECIO lo fija la base copiándolo de la categoría.
--     Cualquier precio que haya mandado la pantalla se reemplaza.
CREATE TRIGGER IF NOT EXISTS solicitud_fijar_precio
AFTER INSERT ON solicitudes
BEGIN
    UPDATE solicitudes
       SET precio = (SELECT precio FROM categorias WHERE id = NEW.categoria_id)
     WHERE id = NEW.id;
END;

-- T3. El precio solo puede ser el oficial de la categoría (el que pone T2).
--     Cualquier otro valor (por ejemplo 1 Bs) se rechaza.
CREATE TRIGGER IF NOT EXISTS solicitud_precio_inmutable
BEFORE UPDATE OF precio ON solicitudes
WHEN NEW.precio IS NOT OLD.precio
 AND NEW.precio IS NOT (SELECT precio FROM categorias WHERE id = OLD.categoria_id)
BEGIN
    SELECT RAISE(ABORT, 'El precio lo fija el sistema y no se puede cambiar');
END;

-- T3b. Los datos de origen de la solicitud no se cambian después de creada.
CREATE TRIGGER IF NOT EXISTS solicitud_datos_fijos
BEFORE UPDATE OF cliente_id, vehiculo_id, categoria_id, lat, lng ON solicitudes
BEGIN
    SELECT RAISE(ABORT, 'Los datos de la solicitud no se pueden modificar');
END;

-- T4. Los estados solo avanzan en el orden permitido (máquina de estados).
CREATE TRIGGER IF NOT EXISTS solicitud_orden_de_estados
BEFORE UPDATE OF estado ON solicitudes
WHEN NEW.estado <> OLD.estado AND NOT (
       (OLD.estado = 'buscando'    AND NEW.estado IN ('asignado', 'cancelado'))
    OR (OLD.estado = 'asignado'    AND NEW.estado IN ('en_camino', 'cancelado'))
    OR (OLD.estado = 'en_camino'   AND NEW.estado = 'llego')
    OR (OLD.estado = 'llego'       AND NEW.estado = 'en_servicio')
    OR (OLD.estado = 'en_servicio' AND NEW.estado = 'completado'))
BEGIN
    SELECT RAISE(ABORT, 'Cambio de estado no permitido');
END;

-- T5. REGLA DE DESPACHO al asignar: el mecánico debe estar verificado Y disponible
--     Y no suspendido Y tener la especialidad Y estar dentro del radio.
CREATE TRIGGER IF NOT EXISTS solicitud_regla_de_despacho
BEFORE UPDATE OF estado ON solicitudes
WHEN OLD.estado = 'buscando' AND NEW.estado = 'asignado'
BEGIN
    SELECT RAISE(ABORT, 'Falta el mecánico asignado')
     WHERE NEW.mecanico_id IS NULL;
    SELECT RAISE(ABORT, 'El mecánico no cumple la regla de despacho')
     WHERE NOT EXISTS (
        SELECT 1
          FROM mecanicos m
          JOIN usuarios u ON u.id = m.usuario_id
         WHERE m.usuario_id = NEW.mecanico_id
           AND u.rol = 'mecanico' AND u.suspendido = 0
           AND m.verificado = 1 AND m.disponible = 1
           AND m.lat IS NOT NULL AND m.lng IS NOT NULL
           AND EXISTS (SELECT 1 FROM especialidades e
                        WHERE e.mecanico_id = m.usuario_id
                          AND e.categoria_id = NEW.categoria_id)
           AND distancia_km(m.lat, m.lng, NEW.lat, NEW.lng)
               <= (SELECT radio_km FROM ajustes WHERE id = 1));
END;

-- T6. Una vez asignado, el mecánico de la solicitud ya no cambia.
CREATE TRIGGER IF NOT EXISTS solicitud_mecanico_fijo
BEFORE UPDATE OF mecanico_id ON solicitudes
WHEN OLD.mecanico_id IS NOT NULL AND NEW.mecanico_id IS NOT OLD.mecanico_id
BEGIN
    SELECT RAISE(ABORT, 'La solicitud ya tiene mecánico');
END;

-- T7. Guardar la hora de cada cambio.
CREATE TRIGGER IF NOT EXISTS solicitud_hora_de_cambio
AFTER UPDATE OF estado ON solicitudes
BEGIN
    UPDATE solicitudes SET actualizado_en = datetime('now', 'localtime') WHERE id = NEW.id;
END;

-- T8. Solo se califica una solicitud COMPLETADA, y al mecánico que la atendió.
CREATE TRIGGER IF NOT EXISTS calificacion_validar
BEFORE INSERT ON calificaciones
BEGIN
    SELECT RAISE(ABORT, 'Solo se califica un servicio completado')
     WHERE NOT EXISTS (SELECT 1 FROM solicitudes
                        WHERE id = NEW.solicitud_id AND estado = 'completado'
                          AND mecanico_id = NEW.mecanico_id);
END;

-- T9. El rol no se cambia nunca después del registro (nadie se "asciende" a admin).
--     Una cuenta admin solo se crea con el script crear_admin.py.
CREATE TRIGGER IF NOT EXISTS usuario_rol_inmutable
BEFORE UPDATE OF rol ON usuarios
WHEN NEW.rol <> OLD.rol
BEGIN
    SELECT RAISE(ABORT, 'El rol de un usuario no se puede cambiar');
END;
