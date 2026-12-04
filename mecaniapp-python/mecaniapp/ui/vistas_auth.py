"""Pantallas de entrada: iniciar sesión y crear cuenta."""
import flet as ft

from mecaniapp.servicios import auth
from mecaniapp.servicios.errores import ErrorNegocio
from mecaniapp.ui import componentes as ui


def _marco(*controles) -> list:
    logo = ft.Column(
        [ft.Icon(ft.Icons.BUILD_CIRCLE, size=72, color=ui.NARANJA),
         ft.Text("MecaniApp", size=30, weight=ft.FontWeight.BOLD, color=ui.AZUL),
         ft.Text("Auxilio mecánico cerca de ti en Santa Cruz", color=ft.Colors.BLUE_GREY_600)],
        horizontal_alignment=ft.CrossAxisAlignment.CENTER, spacing=4,
    )
    return [ft.Container(height=20), logo, ft.Container(height=10), *controles]


def login(ctx) -> ft.View:
    correo = ft.TextField(label="Correo", keyboard_type=ft.KeyboardType.EMAIL, prefix_icon=ft.Icons.EMAIL)
    clave = ft.TextField(label="Contraseña", password=True, can_reveal_password=True,
                         prefix_icon=ft.Icons.LOCK)
    error = ft.Text(color=ui.ROJO)

    def entrar(e):
        try:
            ctx.entrar(auth.iniciar_sesion(correo.value or "", clave.value or ""))
        except ErrorNegocio as ex:
            error.value = str(ex)
            error.update()

    clave.on_submit = entrar
    return ft.View("/login", _marco(
        ui.tarjeta(ui.titulo("Iniciar sesión"), correo, clave, error,
                   ui.boton("Entrar", entrar, ft.Icons.LOGIN)),
        ft.TextButton("¿No tienes cuenta? Regístrate", on_click=lambda e: ctx.ir("/registro")),
        ft.TextButton("Soy mecánico y quiero trabajar", on_click=lambda e: ctx.ir("/registro?rol=mecanico")),
    ), horizontal_alignment=ft.CrossAxisAlignment.CENTER, scroll=ft.ScrollMode.AUTO, padding=20)


def registro(ctx, rol_inicial: str) -> ft.View:
    nombre = ft.TextField(label="Nombre completo", prefix_icon=ft.Icons.PERSON)
    correo = ft.TextField(label="Correo", keyboard_type=ft.KeyboardType.EMAIL, prefix_icon=ft.Icons.EMAIL)
    celular = ft.TextField(label="Celular (WhatsApp)", keyboard_type=ft.KeyboardType.PHONE,
                           prefix_icon=ft.Icons.PHONE, hint_text="70000000")
    clave = ft.TextField(label="Contraseña (mínimo 6)", password=True, can_reveal_password=True,
                         prefix_icon=ft.Icons.LOCK)
    # El rol "admin" NO aparece: solo se crea con el script crear_admin.py
    rol = ft.RadioGroup(
        ft.Row([ft.Radio(value="cliente", label="Necesito auxilio"),
                ft.Radio(value="mecanico", label="Soy mecánico")], wrap=True),
        value=rol_inicial if rol_inicial in ("cliente", "mecanico") else "cliente",
    )
    error = ft.Text(color=ui.ROJO)

    def crear(e):
        try:
            usuario = auth.registrar(nombre.value or "", correo.value or "", celular.value or "",
                                     clave.value or "", rol.value)
            ctx.entrar(usuario)
            ctx.mensaje("¡Cuenta creada! Bienvenido a MecaniApp")
        except ErrorNegocio as ex:
            error.value = str(ex)
            error.update()

    return ft.View("/registro", _marco(
        ui.tarjeta(ui.titulo("Crear cuenta"), ft.Text("¿Cómo usarás MecaniApp?"), rol,
                   nombre, correo, celular, clave, error, ui.boton("Crear cuenta", crear, ft.Icons.PERSON_ADD)),
        ft.TextButton("Ya tengo cuenta", on_click=lambda e: ctx.ir("/login")),
    ), horizontal_alignment=ft.CrossAxisAlignment.CENTER, scroll=ft.ScrollMode.AUTO, padding=20)
