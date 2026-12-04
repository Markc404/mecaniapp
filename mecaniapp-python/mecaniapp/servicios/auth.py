"""Registro e inicio de sesión."""
import re
import sqlite3

from mecaniapp.db.conexion import conectar, transaccion
from mecaniapp.seguridad import hashear_clave, verificar_clave
from mecaniapp.servicios.errores import ErrorNegocio, traducir

ROLES_PUBLICOS = ("cliente", "mecanico")      # 'admin' NO se puede elegir al registrarse
PATRON_CORREO = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def registrar(nombre: str, correo: str, celular: str, clave: str, rol: str) -> dict:
    nombre, correo, celular = nombre.strip(), correo.strip().lower(), celular.strip()
    if rol not in ROLES_PUBLICOS:
        raise ErrorNegocio("Rol no válido")
    if len(nombre) < 2:
        raise ErrorNegocio("Escribe tu nombre")
    if not PATRON_CORREO.match(correo):
        raise ErrorNegocio("El correo no es válido")
    if not re.fullmatch(r"\+?\d{7,14}", celular):
        raise ErrorNegocio("El celular debe tener solo números (7 a 14 dígitos)")
    if len(clave) < 6:
        raise ErrorNegocio("La contraseña debe tener al menos 6 caracteres")
    try:
        with transaccion() as con:
            cur = con.execute(
                "INSERT INTO usuarios (nombre, correo, celular, clave_hash, rol) VALUES (?, ?, ?, ?, ?)",
                (nombre, correo, celular, hashear_clave(clave), rol),
            )
            if rol == "mecanico":
                con.execute("INSERT INTO mecanicos (usuario_id) VALUES (?)", (cur.lastrowid,))
            nuevo_id = cur.lastrowid
    except sqlite3.Error as e:
        raise traducir(e) from e
    return obtener_usuario(nuevo_id)


def iniciar_sesion(correo: str, clave: str) -> dict:
    con = conectar()
    try:
        fila = con.execute(
            "SELECT * FROM usuarios WHERE correo = ?", (correo.strip().lower(),)
        ).fetchone()
    finally:
        con.close()
    # Mismo mensaje si el correo no existe o la clave está mal: no se revela cuál falló.
    if fila is None or not verificar_clave(clave, fila["clave_hash"]):
        raise ErrorNegocio("Correo o contraseña incorrectos")
    return _publico(fila)


def obtener_usuario(usuario_id: int) -> dict | None:
    con = conectar()
    try:
        fila = con.execute("SELECT * FROM usuarios WHERE id = ?", (usuario_id,)).fetchone()
    finally:
        con.close()
    return _publico(fila) if fila else None


def _publico(fila) -> dict:
    """Datos del usuario SIN el hash de la contraseña (lo que puede ver la pantalla)."""
    datos = dict(fila)
    datos.pop("clave_hash", None)
    return datos
