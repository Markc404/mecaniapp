"""Prueba de humo de la interfaz: cada pantalla se puede construir sin errores
(con una base temporal y una página falsa, sin abrir ventanas)."""
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from mecaniapp import config
from mecaniapp.db.conexion import inicializar, transaccion
from mecaniapp.servicios import auth, cliente
from mecaniapp.ui import vistas_admin, vistas_auth, vistas_cliente, vistas_mecanico


class PaginaFalsa:
    web = True
    route = "/"

    def __init__(self):
        self.overlay, self.views = [], []
        self.pubsub = mock.Mock()

    def __getattr__(self, nombre):        # open, close, update, go, launch_url...
        return mock.Mock()


class ContextoFalso:
    def __init__(self, usuario):
        self.usuario, self.page = usuario, PaginaFalsa()
        self.recargar, self.rechazadas, self.extra = None, set(), {}
        self.selector_fotos = mock.Mock()

    def __getattr__(self, nombre):        # ir, mensaje, salir...
        return mock.Mock()

    def refrescar_usuario(self):
        self.usuario = auth.obtener_usuario(self.usuario["id"])


class PruebasPantallas(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        config.DB_PATH = Path(self.tmp.name) / "ui.db"
        inicializar()
        with transaccion() as con:
            con.execute("INSERT INTO usuarios (nombre, correo, celular, clave_hash, rol) "
                        "VALUES ('Admin', 'a@p.bo', '70000000', 'x', 'admin')")
        self.admin = auth.obtener_usuario(1)
        self.cli = auth.registrar("Ana Cliente", "ana@p.bo", "70000001", "clave123", "cliente")
        self.mec = auth.registrar("Beto Mecánico", "beto@p.bo", "70000002", "clave123", "mecanico")
        v = cliente.agregar_vehiculo(self.cli["id"], "auto", "Toyota", "Corolla", "1234ABC")
        self.sid = cliente.crear_solicitud(self.cli["id"], 1, v, "", *config.SANTA_CRUZ)

    def tearDown(self):
        self.tmp.cleanup()

    def test_pantallas_se_construyen(self):
        vistas_auth.login(ContextoFalso(None))
        vistas_auth.registro(ContextoFalso(None), "mecanico")
        c = ContextoFalso(self.cli)
        for partes in ([], ["nueva"], ["solicitud", str(self.sid)]):
            self.assertIsNotNone(vistas_cliente.construir(c, partes, {}))
        m = ContextoFalso(self.mec)
        for partes in ([], ["perfil"], ["historial"]):
            self.assertIsNotNone(vistas_mecanico.construir(m, partes, {}))
        a = ContextoFalso(self.admin)
        for pestana in range(5):
            a.extra["admin_tab"] = pestana
            self.assertIsNotNone(vistas_admin.construir(a))


if __name__ == "__main__":
    unittest.main()
