"""Lo que puede hacer el ADMINISTRADOR: supervisar, verificar, suspender y fijar precios."""
import sqlite3

from mecaniapp.db.conexion import transaccion
from mecaniapp.servicios.errores import ErrorNegocio, exigir_rol, traducir


def resumen(admin_id: int) -> dict:
    """Totales. 'Facturado' y 'comisión' son ESTIMADOS: la app no procesa pagos;
    se calculan con el precio sugerido de los servicios completados."""
    with transaccion() as con:
        exigir_rol(con, admin_id, "admin")
        por_estado = {f["estado"]: f["n"] for f in con.execute(
            "SELECT estado, count(*) AS n FROM solicitudes GROUP BY estado")}
        facturado = con.execute(
            "SELECT coalesce(sum(precio), 0) FROM solicitudes WHERE estado = 'completado'").fetchone()[0]
        ajustes = dict(con.execute("SELECT * FROM ajustes WHERE id = 1").fetchone())
        cuentas = {f["rol"]: f["n"] for f in con.execute(
            "SELECT rol, count(*) AS n FROM usuarios GROUP BY rol")}
        pendientes = con.execute(
            "SELECT count(*) FROM mecanicos WHERE verificado = 0").fetchone()[0]
        return {
            "por_estado": por_estado,
            "total": sum(por_estado.values()),
            "facturado_est": facturado,
            "comision_est": round(facturado * ajustes["comision_pct"] / 100, 2),
            "ajustes": ajustes,
            "cuentas": cuentas,
            "mecanicos_pendientes": pendientes,
        }


def solicitudes(admin_id: int, limite: int = 100) -> list[dict]:
    with transaccion() as con:
        exigir_rol(con, admin_id, "admin")
        filas = con.execute(
            """SELECT s.id, s.estado, s.precio, s.creado_en, c.nombre AS categoria,
                      uc.nombre AS cliente, um.nombre AS mecanico
                 FROM solicitudes s
                 JOIN categorias c ON c.id = s.categoria_id
                 JOIN usuarios uc ON uc.id = s.cliente_id
                 LEFT JOIN usuarios um ON um.id = s.mecanico_id
                ORDER BY s.id DESC LIMIT ?""",
            (limite,),
        )
        return [dict(f) for f in filas]


def mecanicos(admin_id: int) -> list[dict]:
    with transaccion() as con:
        exigir_rol(con, admin_id, "admin")
        filas = con.execute(
            """SELECT u.id, u.nombre, u.correo, u.celular, u.suspendido, m.verificado, m.disponible,
                      m.anios_experiencia, m.zona, m.presentacion, p.promedio, coalesce(p.cantidad, 0) AS cantidad,
                      (SELECT group_concat(c.nombre, ', ') FROM especialidades e
                         JOIN categorias c ON c.id = e.categoria_id WHERE e.mecanico_id = u.id) AS especialidades
                 FROM usuarios u
                 JOIN mecanicos m ON m.usuario_id = u.id
                 LEFT JOIN promedio_mecanico p ON p.mecanico_id = u.id
                ORDER BY m.verificado, u.id DESC"""
        )
        return [dict(f) for f in filas]


def usuarios(admin_id: int, rol: str | None = None) -> list[dict]:
    with transaccion() as con:
        exigir_rol(con, admin_id, "admin")
        sql = "SELECT id, nombre, correo, celular, rol, suspendido, creado_en FROM usuarios"
        parametros = ()
        if rol:
            sql += " WHERE rol = ?"
            parametros = (rol,)
        return [dict(f) for f in con.execute(sql + " ORDER BY id DESC", parametros)]


def verificar_mecanico(admin_id: int, mecanico_id: int, verificado: bool):
    with transaccion() as con:
        exigir_rol(con, admin_id, "admin")
        con.execute("UPDATE mecanicos SET verificado = ? WHERE usuario_id = ?", (int(verificado), mecanico_id))


def suspender_usuario(admin_id: int, usuario_id: int, suspendido: bool):
    with transaccion() as con:
        exigir_rol(con, admin_id, "admin")
        objetivo = con.execute("SELECT rol FROM usuarios WHERE id = ?", (usuario_id,)).fetchone()
        if objetivo is None or objetivo["rol"] == "admin":
            raise ErrorNegocio("No se puede suspender a un administrador")
        con.execute("UPDATE usuarios SET suspendido = ? WHERE id = ?", (int(suspendido), usuario_id))
        if suspendido:   # un mecánico suspendido deja de estar disponible
            con.execute("UPDATE mecanicos SET disponible = 0 WHERE usuario_id = ?", (usuario_id,))


def cambiar_precio(admin_id: int, categoria_id: int, precio: float):
    try:
        with transaccion() as con:
            exigir_rol(con, admin_id, "admin")
            con.execute("UPDATE categorias SET precio = ? WHERE id = ?", (float(precio), categoria_id))
    except (sqlite3.Error, ValueError) as e:
        raise ErrorNegocio("El precio debe ser un número mayor a 0") from e


def cambiar_ajustes(admin_id: int, comision_pct: float, radio_km: float):
    try:
        with transaccion() as con:
            exigir_rol(con, admin_id, "admin")
            con.execute("UPDATE ajustes SET comision_pct = ?, radio_km = ? WHERE id = 1",
                        (float(comision_pct), float(radio_km)))
    except (sqlite3.Error, ValueError) as e:
        raise ErrorNegocio("Comisión de 0 a 50 % y radio mayor a 0 y hasta 50 km") from e


def calificaciones(admin_id: int) -> list[dict]:
    with transaccion() as con:
        exigir_rol(con, admin_id, "admin")
        filas = con.execute(
            """SELECT k.estrellas, k.comentario, k.creado_en, u.nombre AS mecanico, k.solicitud_id
                 FROM calificaciones k JOIN usuarios u ON u.id = k.mecanico_id
                ORDER BY k.creado_en DESC"""
        )
        return [dict(f) for f in filas]
