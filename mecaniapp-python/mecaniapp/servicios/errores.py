"""Errores del negocio y traducción de los errores de SQLite a mensajes en español."""
import sqlite3


class ErrorNegocio(Exception):
    """Error que se le muestra al usuario tal cual (ya está en español)."""


def traducir(error: sqlite3.Error) -> ErrorNegocio:
    texto = str(error)
    if "usuarios.correo" in texto:
        return ErrorNegocio("Ese correo ya está registrado")
    if "solicitudes.mecanico_id" in texto:
        return ErrorNegocio("Ya tienes un trabajo en curso: termínalo antes de aceptar otro")
    if "calificaciones.solicitud_id" in texto:
        return ErrorNegocio("Este servicio ya fue calificado")
    if "CHECK constraint failed" in texto:
        return ErrorNegocio("Algún dato no es válido. Revisa el formulario")
    if "FOREIGN KEY" in texto:
        return ErrorNegocio("Dato relacionado inexistente")
    # Los RAISE(ABORT, '...') de los triggers ya vienen en español.
    return ErrorNegocio(texto)


def exigir_rol(con, usuario_id: int, *roles: str) -> sqlite3.Row:
    """Lee al usuario desde la BASE (no desde la pantalla) y comprueba su rol."""
    fila = con.execute("SELECT * FROM usuarios WHERE id = ?", (usuario_id,)).fetchone()
    if fila is None or fila["rol"] not in roles:
        raise ErrorNegocio("No tienes permiso para esta acción")
    return fila


def exigir_activo(fila: sqlite3.Row):
    if fila["suspendido"]:
        raise ErrorNegocio("Tu cuenta está suspendida. Escribe a soporte")
