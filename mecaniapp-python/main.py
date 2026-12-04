"""MecaniApp — punto de arranque.

    python main.py          abre la app de escritorio (ventana con forma de celular)
    python main.py --web    la abre en el navegador (http://localhost:8550): permite abrir
                            varias pestañas a la vez (cliente, mecánico, admin) y ver el
                            tiempo real entre ellas
"""
import os
import secrets
import sys

import flet as ft

from mecaniapp import config
from mecaniapp.db.conexion import inicializar
from mecaniapp.ui.app import main

if __name__ == "__main__":
    inicializar()                                   # crea la base SQLite si no existe
    config.FOTOS.mkdir(parents=True, exist_ok=True)
    # Flet exige una clave secreta para firmar las subidas de fotos en modo navegador.
    os.environ.setdefault("FLET_SECRET_KEY", secrets.token_hex(16))
    if "--servidor" in sys.argv:
        vista, puerto = None, 8550
    elif "--web" in sys.argv:
        vista, puerto = ft.AppView.WEB_BROWSER, 8550
    else:
        vista, puerto = ft.AppView.FLET_APP, 0
    ft.app(target=main, assets_dir=str(config.ASSETS), upload_dir=str(config.FOTOS),
           view=vista, port=puerto)
