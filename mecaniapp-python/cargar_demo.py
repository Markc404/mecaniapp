"""Carga CUENTAS DE DEMOSTRACIÓN para probar la app sin registrarse (solo en la base local).

    python cargar_demo.py

Todas usan la contraseña demo1234. No son personas reales.
"""
from mecaniapp import config
from mecaniapp.db.conexion import inicializar, transaccion
from mecaniapp.seguridad import hashear_clave

CLAVE = "demo1234"
CUENTAS = [
    # nombre, correo, celular, rol
    ("Admin Demo", "admin@demo.bo", "70000000", "admin"),
    ("Cliente Demo", "cliente@demo.bo", "70000001", "cliente"),
    ("Mecánico Verificado", "mecanico@demo.bo", "70000002", "mecanico"),
    ("Mecánico Sin Verificar", "nuevo@demo.bo", "70000003", "mecanico"),
]

if __name__ == "__main__":
    inicializar()
    lat, lng = config.SANTA_CRUZ
    with transaccion() as con:
        for nombre, correo, celular, rol in CUENTAS:
            if con.execute("SELECT 1 FROM usuarios WHERE correo = ?", (correo,)).fetchone():
                continue
            uid = con.execute("INSERT INTO usuarios (nombre, correo, celular, clave_hash, rol) VALUES (?, ?, ?, ?, ?)",
                              (nombre, correo, celular, hashear_clave(CLAVE), rol)).lastrowid
            if rol == "mecanico":
                verificado = correo == "mecanico@demo.bo"
                con.execute("""INSERT INTO mecanicos (usuario_id, verificado, disponible, lat, lng,
                               anios_experiencia, zona, presentacion) VALUES (?, ?, 0, ?, ?, 5, 'Centro', ?)""",
                            (uid, int(verificado), lat + 0.004, lng + 0.003,
                             "Gomero con moto, llevo gata y compresor."))
                con.executemany("INSERT INTO especialidades (mecanico_id, categoria_id) VALUES (?, ?)",
                                [(uid, 1), (uid, 2)])
            if rol == "cliente":
                con.execute("INSERT INTO vehiculos (cliente_id, tipo, marca, modelo, placa, color) "
                            "VALUES (?, 'auto', 'Toyota', 'Corolla', '1234ABC', 'Blanco')", (uid,))
    print("Cuentas de demostración listas (contraseña: demo1234):")
    for _, correo, _, rol in CUENTAS:
        print(f"  {rol:9} {correo}")
