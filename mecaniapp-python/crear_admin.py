"""Crea una cuenta de ADMINISTRADOR (el rol admin no se puede elegir al registrarse).

    python crear_admin.py
"""
import getpass

from mecaniapp.db.conexion import inicializar, transaccion
from mecaniapp.seguridad import hashear_clave

if __name__ == "__main__":
    inicializar()
    nombre = input("Nombre: ").strip()
    correo = input("Correo: ").strip().lower()
    celular = input("Celular: ").strip()
    clave = getpass.getpass("Contraseña (mínimo 6): ")
    if len(clave) < 6:
        raise SystemExit("La contraseña es muy corta")
    with transaccion() as con:
        con.execute("INSERT INTO usuarios (nombre, correo, celular, clave_hash, rol) VALUES (?, ?, ?, ?, 'admin')",
                    (nombre, correo, celular, hashear_clave(clave)))
    print(f"Administrador {correo} creado.")
