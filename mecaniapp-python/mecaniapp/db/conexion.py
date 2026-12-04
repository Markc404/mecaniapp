"""Conexión a SQLite: crear la base, abrir conexiones y ejecutar transacciones.

Cada operación abre su propia conexión corta (Flet atiende los eventos en varios
hilos y una conexión de SQLite no debe compartirse entre hilos).
"""
import sqlite3
from contextlib import contextmanager

from mecaniapp import config
from mecaniapp.geo import distancia_km


def conectar() -> sqlite3.Connection:
    config.DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect(config.DB_PATH, timeout=10)
    con.row_factory = sqlite3.Row                 # filas accesibles por nombre: fila["nombre"]
    con.execute("PRAGMA foreign_keys = ON")       # SQLite las trae apagadas por defecto
    # Registrar Haversine como función SQL: distancia_km(lat1, lng1, lat2, lng2)
    con.create_function("distancia_km", 4, distancia_km, deterministic=True)
    return con


@contextmanager
def transaccion():
    """Abre una conexión, hace COMMIT si todo salió bien o ROLLBACK si hubo error."""
    con = conectar()
    try:
        yield con
        con.commit()
    except Exception:
        con.rollback()
        raise
    finally:
        con.close()


def inicializar():
    """Crea las tablas (si no existen) y los datos mínimos: categorías y ajustes."""
    with transaccion() as con:
        con.executescript(config.ESQUEMA_SQL.read_text(encoding="utf-8"))
        con.execute("INSERT OR IGNORE INTO ajustes (id, comision_pct, radio_km) VALUES (1, 10, 5)")
        # Precios iniciales de ejemplo: el administrador los cambia en "Ajustes".
        con.executemany(
            "INSERT OR IGNORE INTO categorias (codigo, nombre, descripcion, precio) VALUES (?, ?, ?, ?)",
            [
                ("llanta", "Llanta", "Cambio de llanta o arreglo de pinchazo", 60),
                ("bateria", "Batería", "Paso de corriente o cambio de batería", 80),
            ],
        )
