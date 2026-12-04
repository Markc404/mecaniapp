"""Datos que leen todos: categorías (con su precio) y ajustes de la plataforma."""
from mecaniapp.db.conexion import conectar


def categorias() -> list[dict]:
    con = conectar()
    try:
        return [dict(f) for f in con.execute("SELECT * FROM categorias ORDER BY id")]
    finally:
        con.close()


def radio_km() -> float:
    con = conectar()
    try:
        return con.execute("SELECT radio_km FROM ajustes WHERE id = 1").fetchone()[0]
    finally:
        con.close()
