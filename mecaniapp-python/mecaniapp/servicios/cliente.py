"""Lo que puede hacer un CLIENTE: vehículos, pedir auxilio, seguirlo, cancelar y calificar."""
import sqlite3

from mecaniapp.db.conexion import transaccion
from mecaniapp.servicios.errores import ErrorNegocio, exigir_activo, exigir_rol, traducir

TIPOS_VEHICULO = ("auto", "moto", "camioneta")


def vehiculos(cliente_id: int) -> list[dict]:
    with transaccion() as con:
        exigir_rol(con, cliente_id, "cliente")
        filas = con.execute(
            "SELECT * FROM vehiculos WHERE cliente_id = ? ORDER BY id", (cliente_id,)
        )
        return [dict(f) for f in filas]


def agregar_vehiculo(cliente_id, tipo, marca, modelo, placa, color="") -> int:
    if tipo not in TIPOS_VEHICULO:
        raise ErrorNegocio("Elige el tipo de vehículo")
    if not marca.strip() or not modelo.strip() or len(placa.strip()) < 3:
        raise ErrorNegocio("Completa marca, modelo y placa")
    try:
        with transaccion() as con:
            exigir_rol(con, cliente_id, "cliente")
            cur = con.execute(
                "INSERT INTO vehiculos (cliente_id, tipo, marca, modelo, placa, color) VALUES (?, ?, ?, ?, ?, ?)",
                (cliente_id, tipo, marca.strip(), modelo.strip(), placa.strip().upper(), color.strip()),
            )
            return cur.lastrowid
    except sqlite3.Error as e:
        raise traducir(e) from e


def crear_solicitud(cliente_id, categoria_id, vehiculo_id, descripcion, lat, lng, foto=None) -> int:
    """Crea la solicitud. NO recibe precio: lo pone el trigger solicitud_fijar_precio."""
    if lat is None or lng is None:
        raise ErrorNegocio("Marca tu ubicación en el mapa")
    if len(descripcion) > 500:
        raise ErrorNegocio("La descripción admite hasta 500 caracteres")
    try:
        with transaccion() as con:
            usuario = exigir_rol(con, cliente_id, "cliente")
            exigir_activo(usuario)
            cur = con.execute(
                """INSERT INTO solicitudes (cliente_id, vehiculo_id, categoria_id, descripcion, foto, lat, lng)
                   VALUES (?, ?, ?, ?, ?, ?, ?)""",
                (cliente_id, vehiculo_id, categoria_id, descripcion.strip(), foto, lat, lng),
            )
            return cur.lastrowid
    except sqlite3.Error as e:
        raise traducir(e) from e


_SELECT_SOLICITUD = """
    SELECT s.*, c.nombre AS categoria,
           v.marca || ' ' || v.modelo || ' (' || v.placa || ')' AS vehiculo,
           um.nombre AS mecanico_nombre, um.celular AS mecanico_celular,
           p.promedio AS mecanico_promedio, p.cantidad AS mecanico_calificaciones,
           k.estrellas AS mi_calificacion
      FROM solicitudes s
      JOIN categorias c ON c.id = s.categoria_id
      JOIN vehiculos  v ON v.id = s.vehiculo_id
      LEFT JOIN usuarios um ON um.id = s.mecanico_id
      LEFT JOIN promedio_mecanico p ON p.mecanico_id = s.mecanico_id
      LEFT JOIN calificaciones k ON k.solicitud_id = s.id
"""


def mis_solicitudes(cliente_id: int) -> list[dict]:
    with transaccion() as con:
        exigir_rol(con, cliente_id, "cliente")
        filas = con.execute(
            _SELECT_SOLICITUD + " WHERE s.cliente_id = ? ORDER BY s.id DESC", (cliente_id,)
        )
        return [dict(f) for f in filas]


def detalle(cliente_id: int, solicitud_id: int) -> dict:
    with transaccion() as con:
        exigir_rol(con, cliente_id, "cliente")
        fila = con.execute(
            _SELECT_SOLICITUD + " WHERE s.id = ? AND s.cliente_id = ?", (solicitud_id, cliente_id)
        ).fetchone()
        if fila is None:
            raise ErrorNegocio("Solicitud no encontrada")
        datos = dict(fila)
        if datos["mecanico_id"]:
            m = con.execute(
                "SELECT lat, lng FROM mecanicos WHERE usuario_id = ?", (datos["mecanico_id"],)
            ).fetchone()
            datos["mecanico_lat"], datos["mecanico_lng"] = (m["lat"], m["lng"]) if m else (None, None)
        return datos


def cancelar(cliente_id: int, solicitud_id: int):
    """El cliente solo puede pasar SU solicitud a 'cancelado' (y el trigger exige que
    todavía esté 'buscando' o 'asignado')."""
    try:
        with transaccion() as con:
            exigir_rol(con, cliente_id, "cliente")
            cur = con.execute(
                "UPDATE solicitudes SET estado = 'cancelado' WHERE id = ? AND cliente_id = ?",
                (solicitud_id, cliente_id),
            )
            if cur.rowcount == 0:
                raise ErrorNegocio("Solicitud no encontrada")
    except sqlite3.Error as e:
        raise ErrorNegocio("Ya no se puede cancelar: el mecánico está en camino o el servicio terminó") from e


def calificar(cliente_id: int, solicitud_id: int, estrellas: int, comentario: str = ""):
    if not 1 <= int(estrellas) <= 5:
        raise ErrorNegocio("Elige de 1 a 5 estrellas")
    try:
        with transaccion() as con:
            exigir_rol(con, cliente_id, "cliente")
            s = con.execute(
                "SELECT mecanico_id FROM solicitudes WHERE id = ? AND cliente_id = ?",
                (solicitud_id, cliente_id),
            ).fetchone()
            if s is None:
                raise ErrorNegocio("Solicitud no encontrada")
            con.execute(
                "INSERT INTO calificaciones (solicitud_id, mecanico_id, estrellas, comentario) VALUES (?, ?, ?, ?)",
                (solicitud_id, s["mecanico_id"], int(estrellas), comentario.strip()[:300]),
            )
    except sqlite3.Error as e:
        raise traducir(e) from e
