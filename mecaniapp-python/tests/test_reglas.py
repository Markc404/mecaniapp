"""Pruebas automáticas de las reglas de negocio (unittest, incluido en Python).

Cada prueba usa una base SQLite NUEVA en una carpeta temporal: no toca los datos reales.
Ejecutar desde mecaniapp-python/:   python -m unittest -v
"""
import sqlite3
import tempfile
import unittest
from pathlib import Path

from mecaniapp import config
from mecaniapp.db.conexion import conectar, inicializar, transaccion
from mecaniapp.servicios import admin, auth, cliente, mecanico
from mecaniapp.servicios.errores import ErrorNegocio

CENTRO = config.SANTA_CRUZ
CERCA = (-17.7900, -63.1800)     # ~0,8 km del centro
LEJOS = (-17.9000, -63.1821)     # ~13 km del centro


class BaseDePrueba(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        config.DB_PATH = Path(self.tmp.name) / "prueba.db"
        inicializar()
        with transaccion() as con:
            con.execute("INSERT INTO usuarios (nombre, correo, celular, clave_hash, rol) "
                        "VALUES ('Admin', 'admin@prueba.bo', '70000000', 'x', 'admin')")
            self.admin_id = con.execute("SELECT id FROM usuarios WHERE rol = 'admin'").fetchone()[0]
        self.cli = auth.registrar("Ana Cliente", "ana@prueba.bo", "70000001", "clave123", "cliente")
        self.mec = auth.registrar("Beto Mecánico", "beto@prueba.bo", "70000002", "clave123", "mecanico")
        self.mec2 = auth.registrar("Carlos Mecánico", "carlos@prueba.bo", "70000003", "clave123", "mecanico")
        self.vehiculo = cliente.agregar_vehiculo(self.cli["id"], "auto", "Toyota", "Corolla", "1234ABC")
        self.llanta = 1
        for m in (self.mec, self.mec2):
            self._preparar_mecanico(m["id"], CENTRO)

    def tearDown(self):
        self.tmp.cleanup()

    def _preparar_mecanico(self, mid, punto):
        admin.verificar_mecanico(self.admin_id, mid, True)
        mecanico.guardar_especialidades(mid, [self.llanta])
        mecanico.guardar_ubicacion(mid, *punto)
        mecanico.poner_disponible(mid, True)

    def _pedir(self, punto=CERCA, categoria=None):
        return cliente.crear_solicitud(self.cli["id"], categoria or self.llanta, self.vehiculo,
                                       "Llanta pinchada", *punto)


class PruebasRegistro(BaseDePrueba):
    def test_01_clave_guardada_como_hash(self):
        con = conectar()
        guardado = con.execute("SELECT clave_hash FROM usuarios WHERE id = ?", (self.cli["id"],)).fetchone()[0]
        con.close()
        self.assertNotIn("clave123", guardado)
        self.assertTrue(guardado.startswith("pbkdf2_sha256$"))

    def test_02_login_correcto_e_incorrecto(self):
        self.assertEqual(auth.iniciar_sesion("ANA@prueba.bo", "clave123")["id"], self.cli["id"])
        with self.assertRaises(ErrorNegocio):
            auth.iniciar_sesion("ana@prueba.bo", "otra")

    def test_03_no_se_puede_registrar_admin(self):
        with self.assertRaises(ErrorNegocio):
            auth.registrar("Pirata", "pirata@prueba.bo", "70000009", "clave123", "admin")

    def test_04_correo_repetido(self):
        with self.assertRaisesRegex(ErrorNegocio, "ya está registrado"):
            auth.registrar("Otra Ana", "ana@prueba.bo", "70000008", "clave123", "cliente")

    def test_05_el_rol_no_se_puede_cambiar(self):
        with self.assertRaises(sqlite3.IntegrityError), transaccion() as con:
            con.execute("UPDATE usuarios SET rol = 'admin' WHERE id = ?", (self.cli["id"],))


class PruebasSolicitud(BaseDePrueba):
    def test_06_precio_lo_fija_la_base(self):
        # Aunque alguien inserte un precio falso directo en la base, el trigger lo reemplaza.
        with transaccion() as con:
            con.execute("INSERT INTO solicitudes (cliente_id, vehiculo_id, categoria_id, lat, lng, precio) "
                        "VALUES (?, ?, 1, ?, ?, 1)", (self.cli["id"], self.vehiculo, *CERCA))
            precio = con.execute("SELECT precio FROM solicitudes").fetchone()[0]
        self.assertEqual(precio, 60)

    def test_07_precio_no_se_puede_cambiar_despues(self):
        sid = self._pedir()
        with self.assertRaises(sqlite3.IntegrityError), transaccion() as con:
            con.execute("UPDATE solicitudes SET precio = 1 WHERE id = ?", (sid,))

    def test_08_vehiculo_ajeno_rechazado(self):
        otro = auth.registrar("Otro", "otro@prueba.bo", "70000010", "clave123", "cliente")
        with self.assertRaisesRegex(ErrorNegocio, "no pertenece"):
            cliente.crear_solicitud(otro["id"], 1, self.vehiculo, "", *CERCA)

    def test_09_mecanico_no_puede_pedir_auxilio(self):
        with self.assertRaises(ErrorNegocio):
            cliente.crear_solicitud(self.mec["id"], 1, self.vehiculo, "", *CERCA)

    def test_10_descripcion_maximo_500(self):
        with self.assertRaises(ErrorNegocio):
            cliente.crear_solicitud(self.cli["id"], 1, self.vehiculo, "x" * 501, *CERCA)

    def test_11_una_solicitud_en_curso_por_cliente(self):
        self._pedir()
        with self.assertRaisesRegex(ErrorNegocio, "en curso"):
            self._pedir()

    def test_12_cliente_suspendido_no_pide(self):
        admin.suspender_usuario(self.admin_id, self.cli["id"], True)
        with self.assertRaisesRegex(ErrorNegocio, "suspendida"):
            self._pedir()


class PruebasDespacho(BaseDePrueba):
    def test_13_mecanico_cercano_ve_la_solicitud(self):
        sid = self._pedir()
        self.assertIn(sid, [s["id"] for s in mecanico.solicitudes_cercanas(self.mec["id"])])

    def test_14_fuera_del_radio_no_la_ve_ni_acepta(self):
        sid = self._pedir(LEJOS)
        self.assertEqual(mecanico.solicitudes_cercanas(self.mec["id"]), [])
        with self.assertRaisesRegex(ErrorNegocio, "regla de despacho"):
            mecanico.aceptar(self.mec["id"], sid)

    def test_15_sin_verificar_no_la_ve(self):
        admin.verificar_mecanico(self.admin_id, self.mec["id"], False)
        self._pedir()
        self.assertEqual(mecanico.solicitudes_cercanas(self.mec["id"]), [])

    def test_16_no_disponible_no_la_ve(self):
        mecanico.poner_disponible(self.mec["id"], False)
        self._pedir()
        self.assertEqual(mecanico.solicitudes_cercanas(self.mec["id"]), [])

    def test_17_sin_especialidad_no_la_ve(self):
        self._pedir(categoria=2)   # Batería; el mecánico solo tiene Llanta
        self.assertEqual(mecanico.solicitudes_cercanas(self.mec["id"]), [])

    def test_18_el_radio_lo_cambia_el_admin(self):
        self._pedir(LEJOS)
        admin.cambiar_ajustes(self.admin_id, 10, 20)
        self.assertEqual(len(mecanico.solicitudes_cercanas(self.mec["id"])), 1)

    def test_19_el_primero_en_aceptar_gana(self):
        sid = self._pedir()
        self.assertTrue(mecanico.aceptar(self.mec["id"], sid))
        self.assertFalse(mecanico.aceptar(self.mec2["id"], sid))

    def test_20_un_trabajo_a_la_vez(self):
        sid = self._pedir()
        mecanico.aceptar(self.mec["id"], sid)
        otro = auth.registrar("Dora", "dora@prueba.bo", "70000011", "clave123", "cliente")
        v = cliente.agregar_vehiculo(otro["id"], "moto", "Honda", "XR", "999XYZ")
        sid2 = cliente.crear_solicitud(otro["id"], 1, v, "", *CERCA)
        with self.assertRaisesRegex(ErrorNegocio, "trabajo en curso"):
            mecanico.aceptar(self.mec["id"], sid2)

    def test_21_contacto_del_cliente_solo_tras_aceptar(self):
        sid = self._pedir()
        self.assertNotIn("cliente_celular", mecanico.detalle(self.mec["id"], sid))
        mecanico.aceptar(self.mec["id"], sid)
        self.assertEqual(mecanico.detalle(self.mec["id"], sid)["cliente_celular"], "70000001")


class PruebasEstados(BaseDePrueba):
    def test_22_estados_avanzan_en_orden_hasta_completar(self):
        sid = self._pedir()
        mecanico.aceptar(self.mec["id"], sid)
        recorrido = [mecanico.avanzar(self.mec["id"], sid) for _ in range(4)]
        self.assertEqual(recorrido, ["en_camino", "llego", "en_servicio", "completado"])

    def test_23_no_se_puede_saltar_estados(self):
        sid = self._pedir()
        mecanico.aceptar(self.mec["id"], sid)
        with self.assertRaises(sqlite3.IntegrityError), transaccion() as con:
            con.execute("UPDATE solicitudes SET estado = 'completado' WHERE id = ?", (sid,))

    def test_24_otro_mecanico_no_avanza_mi_solicitud(self):
        sid = self._pedir()
        mecanico.aceptar(self.mec["id"], sid)
        with self.assertRaises(ErrorNegocio):
            mecanico.avanzar(self.mec2["id"], sid)

    def test_25_cancelar_solo_antes_de_salir(self):
        sid = self._pedir()
        mecanico.aceptar(self.mec["id"], sid)
        mecanico.avanzar(self.mec["id"], sid)      # en camino
        with self.assertRaises(ErrorNegocio):
            cliente.cancelar(self.cli["id"], sid)


class PruebasCalificacion(BaseDePrueba):
    def _completada(self):
        sid = self._pedir()
        mecanico.aceptar(self.mec["id"], sid)
        for _ in range(4):
            mecanico.avanzar(self.mec["id"], sid)
        return sid

    def test_26_no_se_califica_sin_completar(self):
        sid = self._pedir()
        with self.assertRaises(ErrorNegocio):
            cliente.calificar(self.cli["id"], sid, 5)

    def test_27_promedio_calculado_y_una_sola_vez(self):
        sid = self._completada()
        cliente.calificar(self.cli["id"], sid, 4, "Rápido")
        self.assertEqual(mecanico.perfil(self.mec["id"])["promedio"], 4.0)
        with self.assertRaisesRegex(ErrorNegocio, "ya fue calificado"):
            cliente.calificar(self.cli["id"], sid, 5)


class PruebasAdmin(BaseDePrueba):
    def test_28_solo_admin_usa_funciones_de_admin(self):
        with self.assertRaises(ErrorNegocio):
            admin.verificar_mecanico(self.cli["id"], self.mec["id"], True)
        with self.assertRaises(ErrorNegocio):
            admin.cambiar_precio(self.mec["id"], 1, 1)

    def test_29_mecanico_suspendido_no_acepta(self):
        sid = self._pedir()
        admin.suspender_usuario(self.admin_id, self.mec["id"], True)
        with self.assertRaises(ErrorNegocio):
            mecanico.aceptar(self.mec["id"], sid)

    def test_30_ajustes_fuera_de_rango_rechazados(self):
        with self.assertRaises(ErrorNegocio):
            admin.cambiar_ajustes(self.admin_id, 80, 5)
        with self.assertRaises(ErrorNegocio):
            admin.cambiar_ajustes(self.admin_id, 10, 0)

    def test_31_comision_estimada(self):
        sid = self._pedir()
        mecanico.aceptar(self.mec["id"], sid)
        for _ in range(4):
            mecanico.avanzar(self.mec["id"], sid)
        r = admin.resumen(self.admin_id)
        self.assertEqual((r["facturado_est"], r["comision_est"]), (60, 6.0))


if __name__ == "__main__":
    unittest.main()
