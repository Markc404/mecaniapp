"""Arranque de la interfaz: sesión del usuario, rutas (pantallas) y avisos en tiempo real.

- Cada persona que abre la app tiene su propia "page" (sesión) y su propio Contexto.
- Las rutas funcionan como en una web: /login, /cliente, /mecanico, /admin...
- Tiempo real: cuando alguien crea o cambia una solicitud, se envía un aviso por
  page.pubsub a TODAS las sesiones abiertas; cada una vuelve a leer sus datos de la base.
"""
import threading
import time
from urllib.parse import parse_qs, urlparse

import flet as ft

from mecaniapp.servicios import auth, mecanico
from mecaniapp.ui import componentes as ui
from mecaniapp.ui import vistas_admin, vistas_auth, vistas_cliente, vistas_mecanico

INICIO_POR_ROL = {"cliente": "/cliente", "mecanico": "/mecanico", "admin": "/admin"}


class Contexto:
    """Estado de UNA sesión: quién inició sesión y en qué pantalla está."""

    def __init__(self, page: ft.Page):
        self.page = page
        self.usuario: dict | None = None
        self.recargar = None            # función(aviso) de la pantalla actual para refrescarse
        self.rechazadas: set[int] = set()   # solicitudes que este mecánico ocultó
        self.extra: dict = {}               # datos de pantalla (por ejemplo, la pestaña del admin)
        self.sonido = ui.sonido_alerta()
        self.selector_fotos = ft.FilePicker()
        # Los avisos llegan en otros hilos: el candado evita dibujar dos pantallas a la vez
        self.candado = threading.RLock()
        page.overlay.extend([self.sonido, self.selector_fotos])

    # ---------- navegación ----------
    def ir(self, ruta: str):
        self.page.go(ruta)

    def mostrar(self, ruta_completa: str):
        with self.candado:
            self._mostrar(ruta_completa)

    def _mostrar(self, ruta_completa: str):
        url = urlparse(ruta_completa)
        ruta, parametros = url.path, {k: v[0] for k, v in parse_qs(url.query).items()}
        partes = [p for p in ruta.split("/") if p]
        self.recargar = None

        # Guardia de rutas: sin sesión solo se ve login/registro; con sesión, solo las
        # pantallas de su propio rol (un cliente no puede abrir /admin).
        publica = ruta in ("/login", "/registro")
        if self.usuario is None and not publica:
            return self.ir("/login")
        if self.usuario and (publica or not partes or partes[0] != self.usuario["rol"]):
            return self.ir(INICIO_POR_ROL[self.usuario["rol"]])

        if ruta == "/login":
            vista = vistas_auth.login(self)
        elif ruta == "/registro":
            vista = vistas_auth.registro(self, parametros.get("rol", "cliente"))
        elif partes[0] == "cliente":
            vista = vistas_cliente.construir(self, partes[1:], parametros)
        elif partes[0] == "mecanico":
            vista = vistas_mecanico.construir(self, partes[1:], parametros)
        else:
            vista = vistas_admin.construir(self)

        actual = self.page.views[-1] if self.page.views else None
        if actual is not None and actual.route == vista.route:
            # Misma pantalla (recarga por un aviso): se cambia el CONTENIDO de la vista
            # existente. Reemplazar la vista entera por otra con la misma ruta deja los
            # botones sin responder en Flet.
            actual.controls = vista.controls
            actual.appbar = vista.appbar
            actual.navigation_bar = vista.navigation_bar
        else:
            self.page.views.clear()
            self.page.views.append(vista)
        self.page.update()

    # ---------- sesión ----------
    def entrar(self, usuario: dict):
        self.usuario = usuario
        self.ir(INICIO_POR_ROL[usuario["rol"]])

    def salir(self, e=None):
        self.usuario = None
        self.rechazadas.clear()
        self.ir("/login")

    def refrescar_usuario(self):
        """Vuelve a leer al usuario de la base (por ejemplo, si el admin lo suspendió)."""
        if self.usuario:
            self.usuario = auth.obtener_usuario(self.usuario["id"])

    def cerrar_dialogo(self, dialogo):
        """Cierra un diálogo y espera su animación: si se cambia de pantalla con el diálogo
        todavía cerrándose, el navegador de Flet se bloquea (pantalla en blanco)."""
        self.page.close(dialogo)
        time.sleep(0.35)

    # ---------- mensajes ----------
    def mensaje(self, texto: str, error: bool = False):
        self.page.open(ft.SnackBar(ft.Text(texto), bgcolor=ui.ROJO if error else ui.VERDE))

    # ---------- tiempo real ----------
    def avisar_a_todos(self, tipo: str, solicitud_id: int | None = None):
        """Avisa a las DEMÁS sesiones abiertas (esta pantalla ya se actualiza sola)."""
        self.page.pubsub.send_others({"tipo": tipo, "id": solicitud_id})

    def al_recibir_aviso(self, aviso: dict):
        if self.usuario is None:
            return
        # Alerta al mecánico: solo si la solicitud NUEVA le corresponde por la regla de despacho
        if aviso.get("tipo") == "nueva" and self.usuario["rol"] == "mecanico":
            try:
                ids = [s["id"] for s in mecanico.solicitudes_cercanas(self.usuario["id"])]
            except Exception:
                ids = []
        else:
            ids = []
        if self.recargar:
            try:
                self.recargar(aviso)
            except Exception:
                pass
        if aviso.get("id") in ids:
            self.alertar_mecanico(aviso["id"])

    def alertar_mecanico(self, solicitud_id: int):
        """Sonido + aviso grande abajo con el botón "VER". (Se usa un SnackBar y no un
        diálogo: en Flet 0.28 cerrar un diálogo y cambiar de pantalla deja todo en blanco.)"""
        try:
            self.sonido.play()
        except Exception:
            pass   # sin audio: queda el aviso en pantalla
        self.page.open(ft.SnackBar(
            ft.Text("🔔 ¡Nueva solicitud cerca! Revísala antes que otro mecánico.",
                    size=16, weight=ft.FontWeight.BOLD),
            bgcolor=ui.NARANJA, duration=15000, show_close_icon=True,
            action="VER", action_color=ft.Colors.WHITE,
            on_action=lambda e: self.ir(f"/mecanico/solicitud/{solicitud_id}"),
        ))


def main(page: ft.Page):
    page.title = "MecaniApp"
    page.theme_mode = ft.ThemeMode.LIGHT
    page.theme = ft.Theme(color_scheme_seed=ui.AZUL)
    page.bgcolor = ui.FONDO
    if not page.web:                     # ventana con forma de celular en la computadora
        page.window.width = 430
        page.window.height = 860

    ctx = Contexto(page)
    page.on_route_change = lambda e: ctx.mostrar(e.route)
    page.pubsub.subscribe(ctx.al_recibir_aviso)
    ctx.mostrar("/login")
