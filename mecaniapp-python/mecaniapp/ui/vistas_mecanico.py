"""Pantallas del MECÁNICO: panel, detalle de solicitud, perfil e historial."""
import flet as ft

from mecaniapp.servicios import catalogo, mecanico
from mecaniapp.servicios.errores import ErrorNegocio
from mecaniapp.ui import componentes as ui

PESTANAS = ["/mecanico", "/mecanico/historial", "/mecanico/perfil"]


def construir(ctx, partes: list[str], parametros: dict) -> ft.View:
    if len(partes) == 2 and partes[0] == "solicitud" and partes[1].isdigit():
        return detalle(ctx, int(partes[1]))
    if partes == ["perfil"]:
        return perfil(ctx)
    if partes == ["historial"]:
        return historial(ctx)
    return panel(ctx)


def _vista(ctx, ruta, controles, titulo, atras=None) -> ft.View:
    barra = ft.AppBar(
        title=ft.Text(titulo, color=ft.Colors.WHITE), bgcolor=ui.AZUL,
        leading=ft.IconButton(ft.Icons.ARROW_BACK, icon_color=ft.Colors.WHITE,
                              on_click=lambda e: ctx.ir(atras)) if atras else None,
        actions=[ft.IconButton(ft.Icons.LOGOUT, icon_color=ft.Colors.WHITE, tooltip="Cerrar sesión",
                               on_click=ctx.salir)],
    )
    navegacion = None
    if ruta in PESTANAS:
        navegacion = ft.NavigationBar(
            selected_index=PESTANAS.index(ruta),
            on_change=lambda e: ctx.ir(PESTANAS[e.control.selected_index]),
            destinations=[ft.NavigationBarDestination(icon=ft.Icons.HOME, label="Panel"),
                          ft.NavigationBarDestination(icon=ft.Icons.HISTORY, label="Historial"),
                          ft.NavigationBarDestination(icon=ft.Icons.PERSON, label="Mi perfil")],
        )
    return ft.View(ruta, controles, appbar=barra, navigation_bar=navegacion, scroll=ft.ScrollMode.AUTO,
                   padding=16, bgcolor=ui.FONDO, spacing=14)


# --------------------------------------------------------------------------- PANEL
def panel(ctx) -> ft.View:
    ctx.refrescar_usuario()
    uid = ctx.usuario["id"]
    # Se recarga con cualquier aviso, salvo mientras el mecánico marca su ubicación
    ctx.recargar = lambda aviso: None if ctx.extra.get("editando_ubicacion") else ctx.mostrar("/mecanico")
    ctx.extra["editando_ubicacion"] = False
    p = mecanico.perfil(uid)
    radio = catalogo.radio_km()
    controles = [ft.Text(f"Hola, {p['nombre'].split()[0]}", size=24, weight=ft.FontWeight.BOLD)]

    if p["suspendido"]:
        controles.append(ui.aviso("Tu cuenta está suspendida: no puedes aceptar trabajos."))
    if not p["verificado"]:
        controles.append(ui.aviso("Tu cuenta está pendiente de verificación. El administrador debe "
                                  "aprobarte antes de que recibas solicitudes.", ft.Colors.AMBER_800,
                                  ft.Icons.HOURGLASS_TOP))
    if not p["especialidades"] or p["anios_experiencia"] is None or not p["zona"]:
        controles.append(ft.Container(ui.aviso("Completa tu perfil profesional y tus especialidades.",
                                               ft.Colors.BLUE_700, ft.Icons.INFO),
                                      on_click=lambda e: ctx.ir("/mecanico/perfil")))

    # --- disponible ---
    def cambiar_disponible(e):
        mecanico.poner_disponible(uid, e.control.value)
        ctx.mensaje("Estás disponible: te avisaremos con sonido" if e.control.value else "Ya no recibes solicitudes")
        ctx.mostrar("/mecanico")

    controles.append(ui.tarjeta(
        ft.Switch(label="Disponible para trabajar", value=bool(p["disponible"]),
                  active_color=ui.VERDE, on_change=cambiar_disponible),
        ft.Text("Mantén la app abierta: cuando llegue una solicitud cerca sonará una alerta.",
                size=12, color=ft.Colors.GREY),
    ))

    # --- ubicación ---
    nueva = {"lat": p["lat"], "lng": p["lng"]}
    texto_ubicacion = ft.Text(
        f"Tu punto: {p['lat']:.5f}, {p['lng']:.5f}" if p["lat"] is not None else "Todavía no marcaste tu ubicación",
        color=ui.VERDE if p["lat"] is not None else ui.ROJO)

    def tocar(e):
        ctx.extra["editando_ubicacion"] = True
        nueva["lat"], nueva["lng"] = e.coordinates.latitude, e.coordinates.longitude
        capa.markers = [ui.marcador(nueva["lat"], nueva["lng"], ui.AZUL, ft.Icons.BUILD_CIRCLE)]
        texto_ubicacion.value = f"Nuevo punto: {nueva['lat']:.5f}, {nueva['lng']:.5f} (sin guardar)"
        texto_ubicacion.color = ft.Colors.AMBER_800
        ctx.page.update()

    def guardar_ubicacion(e):
        if nueva["lat"] is None:
            return ctx.mensaje("Toca el mapa para marcar tu ubicación", error=True)
        mecanico.guardar_ubicacion(uid, nueva["lat"], nueva["lng"])
        ctx.mensaje("Ubicación guardada")
        ctx.mostrar("/mecanico")

    inicial = [ui.marcador(p["lat"], p["lng"], ui.AZUL, ft.Icons.BUILD_CIRCLE)] if p["lat"] is not None else []
    caja_mapa, capa = ui.mapa(inicial, centro=(p["lat"], p["lng"]) if p["lat"] is not None else None,
                              al_tocar=tocar, alto=220, zoom=13)
    controles.append(ui.tarjeta(ft.Text("Mi ubicación de trabajo", weight=ft.FontWeight.BOLD),
                                ft.Text("Toca el mapa donde estás y guarda.", size=12, color=ft.Colors.GREY),
                                caja_mapa, texto_ubicacion,
                                ft.OutlinedButton("Guardar ubicación", icon=ft.Icons.SAVE,
                                                  on_click=guardar_ubicacion)))

    # --- trabajo activo ---
    activo = mecanico.trabajo_activo(uid)
    if activo:
        controles.append(ui.tarjeta(
            ft.Text("Trabajo en curso", weight=ft.FontWeight.BOLD),
            ft.Row([ft.Text(activo["categoria"], size=16), ui.etiqueta_estado(activo["estado"])],
                   alignment=ft.MainAxisAlignment.SPACE_BETWEEN),
            ui.boton("Continuar", lambda e: ctx.ir(f"/mecanico/solicitud/{activo['id']}"), ft.Icons.PLAY_ARROW,
                     color=ui.AZUL),
            color=ft.Colors.ORANGE_50,
        ))

    # --- solicitudes cercanas (la BASE aplica la regla de despacho) ---
    cercanas = [s for s in mecanico.solicitudes_cercanas(uid) if s["id"] not in ctx.rechazadas]
    controles.append(ui.titulo(f"Solicitudes cercanas (hasta {radio:g} km)"))
    controles.append(ft.Row([ft.Icon(ft.Icons.CIRCLE, color=ui.VERDE, size=10),
                             ft.Text("En vivo", size=12, color=ft.Colors.GREY)]))
    if not cercanas:
        motivo = ("Ponte disponible para ver solicitudes." if not p["disponible"]
                  else "No hay solicitudes cerca por ahora.")
        controles.append(ft.Text(motivo, color=ft.Colors.GREY))
    for s in cercanas:
        controles.append(ui.tarjeta(
            ft.Row([ft.Text(s["categoria"], size=16, weight=ft.FontWeight.BOLD),
                    ft.Text(f"{s['km']} km", color=ui.NARANJA, weight=ft.FontWeight.BOLD)],
                   alignment=ft.MainAxisAlignment.SPACE_BETWEEN),
            ft.Text(f"{s['vehiculo']} ({s['tipo']}) · Bs {s['precio']:.0f}"),
            ft.Text(s["descripcion"] or "Sin descripción", color=ft.Colors.BLUE_GREY_600, max_lines=2),
            on_click=lambda e, sid=s["id"]: ctx.ir(f"/mecanico/solicitud/{sid}"),
        ))
    return _vista(ctx, "/mecanico", controles, "Panel del mecánico")


# --------------------------------------------------------------------------- DETALLE
def detalle(ctx, sid: int) -> ft.View:
    uid = ctx.usuario["id"]
    ruta = f"/mecanico/solicitud/{sid}"
    try:
        s = mecanico.detalle(uid, sid)
    except ErrorNegocio as ex:
        return _vista(ctx, ruta, [ft.Text(str(ex)), ui.boton("Volver al panel", lambda e: ctx.ir("/mecanico"))],
                      "Solicitud", atras="/mecanico")
    ctx.recargar = lambda aviso: ctx.mostrar(ruta) if aviso.get("id") == sid else None

    p = mecanico.perfil(uid)
    marcadores = [ui.marcador(s["lat"], s["lng"])]
    if p["lat"] is not None:
        marcadores.append(ui.marcador(p["lat"], p["lng"], ui.AZUL, ft.Icons.BUILD_CIRCLE))
    caja_mapa, _ = ui.mapa(marcadores, centro=(s["lat"], s["lng"]), alto=220)

    controles = [
        ft.Row([ui.titulo(s["categoria"]), ui.etiqueta_estado(s["estado"])],
               alignment=ft.MainAxisAlignment.SPACE_BETWEEN),
        ui.tarjeta(
            ft.Text(f"A {s['km']} km de tu ubicación (línea recta)", color=ui.NARANJA, weight=ft.FontWeight.BOLD),
            ft.Text(f"Vehículo: {s['vehiculo']} ({s['tipo']})"),
            ft.Text(f"Tarifa sugerida: Bs {s['precio']:.0f}", weight=ft.FontWeight.BOLD),
            ft.Text(f"Descripción: {s['descripcion'] or '—'}"),
            ui.foto(s["foto"], alto=180),
        ),
    ]

    if not s["es_mia"]:
        def aceptar(e):
            try:
                if mecanico.aceptar(uid, sid):
                    ctx.avisar_a_todos("cambio", sid)
                    ctx.mensaje("¡Solicitud aceptada! Contacta al cliente")
                else:
                    ctx.mensaje("Otro mecánico se adelantó", error=True)
            except ErrorNegocio as ex:
                ctx.mensaje(str(ex), error=True)
            ctx.mostrar(ruta)

        def rechazar(e):
            ctx.rechazadas.add(sid)     # solo se oculta en ESTA sesión; no cambia la base
            ctx.ir("/mecanico")

        controles += [ui.boton("Aceptar", aceptar, ft.Icons.CHECK, color=ui.VERDE),
                      ui.boton("Rechazar", rechazar, ft.Icons.CLOSE, color=ft.Colors.GREY_600)]
    else:
        controles.append(ui.tarjeta(
            ft.Text("Cliente", weight=ft.FontWeight.BOLD),
            ft.Text(f"{s['cliente_nombre']} · Placa {s['placa']}" + (f" · {s['color']}" if s["color"] else "")),
            ft.Row([
                ft.OutlinedButton("Llamar", icon=ft.Icons.CALL,
                                  on_click=lambda e: ctx.page.launch_url(f"tel:{s['cliente_celular']}")),
                ft.OutlinedButton("WhatsApp", icon=ft.Icons.CHAT,
                                  on_click=lambda e: ctx.page.launch_url(ui.enlace_whatsapp(s["cliente_celular"]))),
            ], wrap=True),
            ft.OutlinedButton("Abrir ruta en Google Maps", icon=ft.Icons.DIRECTIONS,
                              on_click=lambda e: ctx.page.launch_url(ui.enlace_ruta(s["lat"], s["lng"]))),
        ))
        if s["estado"] in ui.TEXTO_AVANZAR:
            def avanzar(e):
                try:
                    nuevo = mecanico.avanzar(uid, sid)
                    ctx.avisar_a_todos("cambio", sid)
                    ctx.mensaje(f"Estado: {ui.ESTADOS[nuevo][0]}")
                except ErrorNegocio as ex:
                    ctx.mensaje(str(ex), error=True)
                ctx.mostrar(ruta)

            controles.append(ui.boton(ui.TEXTO_AVANZAR[s["estado"]], avanzar, ft.Icons.ARROW_FORWARD))
        elif s["estado"] == "completado":
            controles.append(ui.aviso("Servicio completado. ¡Buen trabajo!", ui.VERDE, ft.Icons.CHECK_CIRCLE))
        elif s["estado"] == "cancelado":
            controles.append(ui.aviso("El cliente canceló esta solicitud."))
    controles.append(caja_mapa)          # el mapa al final: los botones quedan a la vista
    return _vista(ctx, ruta, controles, "Solicitud", atras="/mecanico")


# --------------------------------------------------------------------------- PERFIL
def perfil(ctx) -> ft.View:
    uid = ctx.usuario["id"]
    p = mecanico.perfil(uid)
    anios = ft.TextField(label="Años de experiencia", value=str(p["anios_experiencia"] or ""),
                         keyboard_type=ft.KeyboardType.NUMBER)
    zona = ft.TextField(label="Zona donde trabajas", value=p["zona"] or "", hint_text="Ej.: Plan 3000")
    presentacion = ft.TextField(label="Presentación", value=p["presentacion"] or "", multiline=True,
                                max_length=300)

    def guardar_perfil(e):
        try:
            if not (anios.value or "").strip().isdigit():
                raise ErrorNegocio("Los años deben ser un número")
            mecanico.guardar_perfil(uid, int(anios.value), zona.value or "", presentacion.value or "")
            ctx.mensaje("Perfil guardado")
        except ErrorNegocio as ex:
            ctx.mensaje(str(ex), error=True)

    casillas = [ft.Checkbox(label=c["nombre"], value=c["id"] in p["especialidades"], data=c["id"])
                for c in catalogo.categorias()]

    def guardar_especialidades(e):
        try:
            mecanico.guardar_especialidades(uid, [c.data for c in casillas if c.value])
            ctx.mensaje("Especialidades guardadas")
        except ErrorNegocio as ex:
            ctx.mensaje(str(ex), error=True)

    comentarios = [ft.ListTile(leading=ui.estrellas(c["estrellas"], 14), title=ft.Text(c["comentario"] or "—"),
                               subtitle=ft.Text(c["creado_en"]), bgcolor=ft.Colors.WHITE)
                   for c in p["comentarios"]] or [ft.Text("Todavía no tienes calificaciones.", color=ft.Colors.GREY)]

    controles = [
        ui.tarjeta(ft.Text(p["nombre"], size=20, weight=ft.FontWeight.BOLD),
                   ft.Row([ui.estrellas(p["promedio"], 22),
                           ft.Text(f"{p['promedio']} ({p['cantidad']} calificaciones)"
                                   if p["promedio"] else "Todavía sin calificaciones")]),
                   ft.Text("Verificado ✓" if p["verificado"] else "Pendiente de verificación",
                           color=ui.VERDE if p["verificado"] else ft.Colors.AMBER_800)),
        ui.tarjeta(ui.titulo("Perfil profesional"), anios, zona, presentacion,
                   ui.boton("Guardar perfil", guardar_perfil, ft.Icons.SAVE, color=ui.AZUL)),
        ui.tarjeta(ui.titulo("Especialidades"), *casillas,
                   ui.boton("Guardar especialidades", guardar_especialidades, ft.Icons.SAVE, color=ui.AZUL)),
        ui.titulo("Lo que dicen tus clientes"), *comentarios,
    ]
    return _vista(ctx, "/mecanico/perfil", controles, "Mi perfil")


# --------------------------------------------------------------------------- HISTORIAL
def historial(ctx) -> ft.View:
    filas = mecanico.historial(ctx.usuario["id"])
    controles = [ui.titulo("Mis trabajos")]
    if not filas:
        controles.append(ft.Text("Todavía no aceptaste trabajos.", color=ft.Colors.GREY))
    for s in filas:
        controles.append(ft.ListTile(
            leading=ft.Icon(ft.Icons.BUILD),
            title=ft.Text(f"{s['categoria']} · Bs {s['precio']:.0f}"),
            subtitle=ft.Text(s["creado_en"] + (f" · {s['estrellas']}★" if s["estrellas"] else "")),
            trailing=ui.etiqueta_estado(s["estado"]), bgcolor=ft.Colors.WHITE,
            on_click=lambda e, sid=s["id"]: ctx.ir(f"/mecanico/solicitud/{sid}"),
        ))
    return _vista(ctx, "/mecanico/historial", controles, "Historial")
