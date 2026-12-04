"""Lo que puede hacer un MECÁNICO: perfil, disponibilidad, ubicación, ver solicitudes
cercanas, aceptar ("el primero gana") y avanzar el estado."""
import sqlite3

from mecaniapp.db.conexion import transaccion
from mecaniapp.servicios.errores import ErrorNegocio, exigir_activo, exigir_rol, traducir

# Orden del servicio: de cada estado, el siguiente permitido.
SIGUIENTE_ESTADO = {
    "asignado": "en_camino",
    "en_camino": "llego",
    "llego": "en_servicio",
    "en_servicio": "completado",
}


def perfil(mecanico_id: int) -> dict:
    with transaccion() as con:
        usuario = exigir_rol(con, mecanico_id, "mecanico")
        m = dict(con.execute("SELECT * FROM mecanicos WHERE usuario_id = ?", (mecanico_id,)).fetchone())
        m["nombre"], m["suspendido"] = usuario["nombre"], usuario["suspendido"]
        m["especialidades"] = [
            f[0] for f in con.execute(
                "SELECT categoria_id FROM especialidades WHERE mecanico_id = ?", (mecanico_id,))
        ]
        p = con.execute(
            "SELECT promedio, cantidad FROM promedio_mecanico WHERE mecanico_id = ?", (mecanico_id,)
        ).fetchone()
        m["promedio"], m["cantidad"] = (p["promedio"], p["cantidad"]) if p else (None, 0)
        m["comentarios"] = [dict(f) for f in con.execute(
            "SELECT estrellas, comentario, creado_en FROM calificaciones WHERE mecanico_id = ? ORDER BY creado_en DESC",
            (mecanico_id,))]
        return m


def poner_disponible(mecanico_id: int, disponible: bool):
    with transaccion() as con:
        exigir_rol(con, mecanico_id, "mecanico")
        con.execute("UPDATE mecanicos SET disponible = ? WHERE usuario_id = ?", (int(disponible), mecanico_id))


def guardar_ubicacion(mecanico_id: int, lat: float, lng: float):
    try:
        with transaccion() as con:
            exigir_rol(con, mecanico_id, "mecanico")
            con.execute("UPDATE mecanicos SET lat = ?, lng = ? WHERE usuario_id = ?", (lat, lng, mecanico_id))
    except sqlite3.Error as e:
        raise traducir(e) from e


def guardar_perfil(mecanico_id: int, anios: int, zona: str, presentacion: str):
    try:
        with transaccion() as con:
            exigir_rol(con, mecanico_id, "mecanico")
            con.execute(
                "UPDATE mecanicos SET anios_experiencia = ?, zona = ?, presentacion = ? WHERE usuario_id = ?",
                (int(anios), zona.strip() or None, presentacion.strip() or None, mecanico_id),
            )
    except (sqlite3.Error, ValueError) as e:
        raise ErrorNegocio("Revisa los datos: años de 0 a 60, zona de 2 a 80 letras, presentación hasta 300") from e


def guardar_especialidades(mecanico_id: int, categoria_ids: list[int]):
    if not categoria_ids:
        raise ErrorNegocio("Elige al menos una especialidad")
    with transaccion() as con:
        exigir_rol(con, mecanico_id, "mecanico")
        con.execute("DELETE FROM especialidades WHERE mecanico_id = ?", (mecanico_id,))
        con.executemany(
            "INSERT INTO especialidades (mecanico_id, categoria_id) VALUES (?, ?)",
            [(mecanico_id, c) for c in categoria_ids],
        )


# REGLA DE DESPACHO como consulta: la solicitud se ve si está 'buscando' Y el mecánico
# está verificado Y disponible Y no suspendido Y tiene la especialidad Y está a una
# distancia menor o igual al radio (Haversine dentro de SQLite).
_CERCANAS = """
    SELECT s.id, s.descripcion, s.foto, s.lat, s.lng, s.precio, s.creado_en,
           c.nombre AS categoria, v.tipo, v.marca || ' ' || v.modelo AS vehiculo,
           round(distancia_km(m.lat, m.lng, s.lat, s.lng), 1) AS km
      FROM solicitudes s
      JOIN categorias c ON c.id = s.categoria_id
      JOIN vehiculos  v ON v.id = s.vehiculo_id
      JOIN mecanicos  m ON m.usuario_id = :mec
      JOIN usuarios   u ON u.id = m.usuario_id
     WHERE s.estado = 'buscando'
       AND m.verificado = 1 AND m.disponible = 1 AND u.suspendido = 0
       AND EXISTS (SELECT 1 FROM especialidades e
                    WHERE e.mecanico_id = m.usuario_id AND e.categoria_id = s.categoria_id)
       AND distancia_km(m.lat, m.lng, s.lat, s.lng) <= (SELECT radio_km FROM ajustes WHERE id = 1)
"""


def solicitudes_cercanas(mecanico_id: int) -> list[dict]:
    with transaccion() as con:
        exigir_rol(con, mecanico_id, "mecanico")
        return [dict(f) for f in con.execute(_CERCANAS + " ORDER BY km", {"mec": mecanico_id})]


def detalle(mecanico_id: int, solicitud_id: int) -> dict:
    """Ve la solicitud si le corresponde por la regla de despacho o si ya es suya.
    El nombre y el celular del cliente SOLO aparecen cuando la solicitud es suya."""
    with transaccion() as con:
        exigir_rol(con, mecanico_id, "mecanico")
        fila = con.execute(_CERCANAS + " AND s.id = :sid", {"mec": mecanico_id, "sid": solicitud_id}).fetchone()
        if fila:
            datos = dict(fila)
            datos["estado"], datos["es_mia"] = "buscando", False
            return datos
        fila = con.execute(
            """SELECT s.*, c.nombre AS categoria, v.tipo, v.marca || ' ' || v.modelo AS vehiculo,
                      v.placa, v.color, u.nombre AS cliente_nombre, u.celular AS cliente_celular,
                      round(distancia_km(m.lat, m.lng, s.lat, s.lng), 1) AS km
                 FROM solicitudes s
                 JOIN categorias c ON c.id = s.categoria_id
                 JOIN vehiculos  v ON v.id = s.vehiculo_id
                 JOIN usuarios   u ON u.id = s.cliente_id
                 JOIN mecanicos  m ON m.usuario_id = s.mecanico_id
                WHERE s.id = ? AND s.mecanico_id = ?""",
            (solicitud_id, mecanico_id),
        ).fetchone()
        if fila is None:
            raise ErrorNegocio("Esta solicitud ya no está disponible")
        datos = dict(fila)
        datos["es_mia"] = True
        return datos


def aceptar(mecanico_id: int, solicitud_id: int) -> bool:
    """'El primero en aceptar gana': UPDATE atómico con la condición estado = 'buscando'.
    Si otro mecánico se adelantó, no se actualiza ninguna fila y devuelve False.
    El trigger solicitud_regla_de_despacho vuelve a revisar la regla completa."""
    try:
        with transaccion() as con:
            usuario = exigir_rol(con, mecanico_id, "mecanico")
            exigir_activo(usuario)
            cur = con.execute(
                "UPDATE solicitudes SET estado = 'asignado', mecanico_id = ? WHERE id = ? AND estado = 'buscando'",
                (mecanico_id, solicitud_id),
            )
            return cur.rowcount == 1
    except sqlite3.Error as e:
        raise traducir(e) from e


def avanzar(mecanico_id: int, solicitud_id: int) -> str:
    try:
        with transaccion() as con:
            exigir_rol(con, mecanico_id, "mecanico")
            s = con.execute(
                "SELECT estado FROM solicitudes WHERE id = ? AND mecanico_id = ?", (solicitud_id, mecanico_id)
            ).fetchone()
            if s is None or s["estado"] not in SIGUIENTE_ESTADO:
                raise ErrorNegocio("No puedes avanzar esta solicitud")
            nuevo = SIGUIENTE_ESTADO[s["estado"]]
            con.execute("UPDATE solicitudes SET estado = ? WHERE id = ?", (nuevo, solicitud_id))
            return nuevo
    except sqlite3.Error as e:
        raise traducir(e) from e


def trabajo_activo(mecanico_id: int) -> dict | None:
    with transaccion() as con:
        exigir_rol(con, mecanico_id, "mecanico")
        fila = con.execute(
            """SELECT s.id, s.estado, c.nombre AS categoria FROM solicitudes s
                 JOIN categorias c ON c.id = s.categoria_id
                WHERE s.mecanico_id = ? AND s.estado IN ('asignado','en_camino','llego','en_servicio')""",
            (mecanico_id,),
        ).fetchone()
        return dict(fila) if fila else None


def historial(mecanico_id: int) -> list[dict]:
    with transaccion() as con:
        exigir_rol(con, mecanico_id, "mecanico")
        filas = con.execute(
            """SELECT s.id, s.estado, s.precio, s.creado_en, c.nombre AS categoria, k.estrellas
                 FROM solicitudes s
                 JOIN categorias c ON c.id = s.categoria_id
                 LEFT JOIN calificaciones k ON k.solicitud_id = s.id
                WHERE s.mecanico_id = ? ORDER BY s.id DESC""",
            (mecanico_id,),
        )
        return [dict(f) for f in filas]
