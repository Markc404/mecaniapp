"""Pantallas del ADMINISTRADOR: resumen, mecánicos, usuarios, ajustes y calificaciones."""
import flet as ft

from mecaniapp.servicios import admin, catalogo
from mecaniapp.servicios.errores import ErrorNegocio
from mecaniapp.ui import componentes as ui

PESTANAS = ["Resumen", "Mecánicos", "Usuarios", "Ajustes", "Calificaciones"]


def construir(ctx) -> ft.View:
    aid = ctx.usuario["id"]
    indice = ctx.extra.get("admin_tab", 0)
    # El resumen se actualiza en vivo; las demás pestañas no (para no borrar lo que se escribe)
    ctx.recargar = lambda aviso: ctx.mostrar("/admin") if ctx.extra.get("admin_tab", 0) == 0 else None

    def cambiar_pestana(e):
        ctx.extra["admin_tab"] = e.control.selected_index
        ctx.mostrar("/admin")

    contenido = [_resumen, _mecanicos, _usuarios, _ajustes, _calificaciones][indice](ctx, aid)
    barra = ft.AppBar(title=ft.Text("Administración", color=ft.Colors.WHITE), bgcolor=ui.AZUL,
                      actions=[ft.IconButton(ft.Icons.LOGOUT, icon_color=ft.Colors.WHITE,
                                             tooltip="Cerrar sesión", on_click=ctx.salir)])
    pestanas = ft.Tabs(selected_index=indice, on_change=cambiar_pestana, scrollable=True,
                       tabs=[ft.Tab(text=t) for t in PESTANAS])
    return ft.View("/admin", [pestanas, *contenido], appbar=barra, scroll=ft.ScrollMode.AUTO,
                   padding=16, bgcolor=ui.FONDO, spacing=12)


def _dato(titulo, valor, color=ui.AZUL) -> ft.Container:
    return ft.Container(
        ft.Column([ft.Text(str(valor), size=22, weight=ft.FontWeight.BOLD, color=color),
                   ft.Text(titulo, size=12, color=ft.Colors.BLUE_GREY_600)], spacing=2),
        bgcolor=ft.Colors.WHITE, padding=12, border_radius=12, width=150,
        border=ft.border.all(1, ft.Colors.BLUE_GREY_100),
    )


def _resumen(ctx, aid) -> list:
    r = admin.resumen(aid)
    e = r["por_estado"]
    activas = sum(e.get(k, 0) for k in ("asignado", "en_camino", "llego", "en_servicio"))
    tabla = ft.DataTable(
        columns=[ft.DataColumn(ft.Text(t)) for t in ("#", "Servicio", "Cliente", "Mecánico", "Estado", "Bs")],
        rows=[ft.DataRow(cells=[
            ft.DataCell(ft.Text(str(s["id"]))), ft.DataCell(ft.Text(s["categoria"])),
            ft.DataCell(ft.Text(s["cliente"])), ft.DataCell(ft.Text(s["mecanico"] or "—")),
            ft.DataCell(ui.etiqueta_estado(s["estado"])), ft.DataCell(ft.Text(f"{s['precio']:.0f}")),
        ]) for s in admin.solicitudes(aid)],
    )
    return [
        ft.Row([ft.Icon(ft.Icons.CIRCLE, color=ui.VERDE, size=10),
                ft.Text("En vivo", size=12, color=ft.Colors.GREY)]),
        ft.Row([_dato("Solicitudes", r["total"]), _dato("Buscando", e.get("buscando", 0), ft.Colors.AMBER_800),
                _dato("En curso", activas), _dato("Completadas", e.get("completado", 0), ui.VERDE),
                _dato("Canceladas", e.get("cancelado", 0), ft.Colors.GREY),
                _dato("Clientes", r["cuentas"].get("cliente", 0)),
                _dato("Mecánicos", r["cuentas"].get("mecanico", 0)),
                _dato("Por verificar", r["mecanicos_pendientes"], ft.Colors.AMBER_800),
                _dato("Facturado (est.)", f"Bs {r['facturado_est']:.0f}"),
                _dato(f"Comisión {r['ajustes']['comision_pct']:g} % (est.)", f"Bs {r['comision_est']:.2f}")],
               wrap=True),
        ft.Text("«est.» = estimado con la tarifa sugerida: la app no procesa pagos.", size=12,
                color=ft.Colors.GREY, italic=True),
        ui.titulo("Últimas solicitudes"),
        ft.Row([tabla], scroll=ft.ScrollMode.AUTO),
    ]


def _mecanicos(ctx, aid) -> list:
    controles = []
    for m in admin.mecanicos(aid):
        def verificar(e, mid=m["id"]):
            admin.verificar_mecanico(aid, mid, e.control.value)
            ctx.mensaje("Mecánico verificado" if e.control.value else "Verificación quitada")
            ctx.mostrar("/admin")

        controles.append(ui.tarjeta(
            ft.Row([ft.Text(m["nombre"], size=16, weight=ft.FontWeight.BOLD),
                    ft.Text("Suspendido", color=ui.ROJO) if m["suspendido"] else ft.Container()],
                   alignment=ft.MainAxisAlignment.SPACE_BETWEEN),
            ft.Text(f"{m['correo']} · {m['celular']}", size=12),
            ft.Text(f"Especialidades: {m['especialidades'] or '—'}"),
            ft.Text(f"Experiencia: {m['anios_experiencia'] if m['anios_experiencia'] is not None else '—'} años · "
                    f"Zona: {m['zona'] or '—'}"),
            ft.Text(m["presentacion"] or "Sin presentación", italic=True, color=ft.Colors.BLUE_GREY_600),
            ft.Row([ui.estrellas(m["promedio"]), ft.Text(f"{m['promedio'] or '—'} ({m['cantidad']})")]),
            ft.Switch(label="Verificado", value=bool(m["verificado"]), active_color=ui.VERDE, on_change=verificar),
        ))
    return controles or [ft.Text("No hay mecánicos registrados.")]


def _usuarios(ctx, aid) -> list:
    filtro = ctx.extra.get("admin_rol")

    def filtrar(e):
        ctx.extra["admin_rol"] = e.control.value or None
        ctx.mostrar("/admin")

    controles = [ft.Dropdown(label="Filtrar por rol", value=filtro or "", on_change=filtrar, width=220, options=[
        ft.dropdown.Option("", "Todos"), ft.dropdown.Option("cliente", "Clientes"),
        ft.dropdown.Option("mecanico", "Mecánicos"), ft.dropdown.Option("admin", "Administradores")])]
    for u in admin.usuarios(aid, filtro):
        def suspender(e, uid=u["id"]):
            try:
                admin.suspender_usuario(aid, uid, e.control.value)
                ctx.mensaje("Usuario suspendido" if e.control.value else "Suspensión quitada")
            except ErrorNegocio as ex:
                ctx.mensaje(str(ex), error=True)
            ctx.mostrar("/admin")

        controles.append(ft.ListTile(
            title=ft.Text(f"{u['nombre']} · {u['rol']}"),
            subtitle=ft.Text(f"{u['correo']} · {u['celular']} · desde {u['creado_en'][:10]}"),
            trailing=None if u["rol"] == "admin" else ft.Switch(
                label="Suspendido", value=bool(u["suspendido"]), active_color=ui.ROJO, on_change=suspender),
            bgcolor=ft.Colors.WHITE,
        ))
    return controles


def _ajustes(ctx, aid) -> list:
    r = admin.resumen(aid)["ajustes"]
    controles = [ui.titulo("Tarifas sugeridas (Bs)")]
    for c in catalogo.categorias():
        campo = ft.TextField(label=c["nombre"], value=f"{c['precio']:g}", width=160,
                             keyboard_type=ft.KeyboardType.NUMBER)

        def guardar(e, cid=c["id"], campo=campo):
            try:
                admin.cambiar_precio(aid, cid, campo.value)
                ctx.mensaje("Tarifa guardada (se aplica a las solicitudes nuevas)")
            except ErrorNegocio as ex:
                ctx.mensaje(str(ex), error=True)

        controles.append(ft.Row([campo, ft.FilledButton("Guardar", on_click=guardar)]))

    comision = ft.TextField(label="Comisión %", value=f"{r['comision_pct']:g}", width=200)
    radio = ft.TextField(label="Radio (km)", value=f"{r['radio_km']:g}", width=200)

    def guardar_ajustes(e):
        try:
            admin.cambiar_ajustes(aid, comision.value, radio.value)
            ctx.mensaje("Ajustes guardados")
        except ErrorNegocio as ex:
            ctx.mensaje(str(ex), error=True)

    controles += [ui.titulo("Plataforma"), ft.Row([comision, radio], wrap=True),
                  ft.FilledButton("Guardar ajustes", on_click=guardar_ajustes)]
    return controles


def _calificaciones(ctx, aid) -> list:
    filas = admin.calificaciones(aid)
    if not filas:
        return [ft.Text("Todavía no hay calificaciones.")]
    return [ft.ListTile(leading=ui.estrellas(k["estrellas"], 14), title=ft.Text(f"{k['mecanico']} · solicitud #{k['solicitud_id']}"),
                        subtitle=ft.Text(k["comentario"] or "—"),
                        bgcolor=ft.Colors.RED_50 if k["estrellas"] <= 2 else ft.Colors.WHITE)
            for k in filas]
