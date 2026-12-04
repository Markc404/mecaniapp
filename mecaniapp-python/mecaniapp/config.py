"""Configuración: rutas de archivos y valores fijos de la aplicación."""
import os
from pathlib import Path

# Carpeta raíz del proyecto (mecaniapp-python/)
RAIZ = Path(__file__).resolve().parent.parent

# Archivo de la base de datos SQLite. Se puede cambiar con la variable de entorno
# MECANIAPP_DB (las pruebas usan una base temporal para no tocar los datos reales).
DB_PATH = Path(os.environ.get("MECANIAPP_DB", RAIZ / "datos" / "mecaniapp.db"))

ESQUEMA_SQL = RAIZ / "mecaniapp" / "db" / "esquema.sql"
ASSETS = RAIZ / "assets"
FOTOS = ASSETS / "fotos"

# Centro de Santa Cruz de la Sierra (Plaza 24 de Septiembre): donde arranca el mapa.
SANTA_CRUZ = (-17.7834, -63.1821)

FOTO_MAX_BYTES = 2 * 1024 * 1024          # 2 MB, igual que en la versión web
FOTO_EXTENSIONES = {"jpg", "jpeg", "png", "webp"}
