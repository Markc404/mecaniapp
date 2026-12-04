"""Pantallas del CLIENTE: inicio, pedir auxilio, estado de la solicitud y calificar."""
import shutil
import uuid

import flet as ft

from mecaniapp import config
from mecaniapp.servicios import catalogo, cliente
from mecaniapp.servicios.errores import ErrorNegocio
from mecaniapp.ui import componentes as ui


def construir(ctx, partes: list[str], parametros: dict) -> ft.View:
    if partes == ["nueva"]:
        return nueva_solicitud(ctx, parametros.get("cat"))
    if len(partes) == 2 and partes[0] == "solicitud" and partes[1].isdigit():
        return estado_solicitud(ctx, int(partes[1]))
    return inicio(ctx)


def _barra(ctx, titulo: str, atras: str | None = None) -> ft.AppBar:
    return ft.AppBar(
        title=ft.Text(titulo, color=ft.Colors.WHITE), bgcolor=ui.AZUL,
        leading=ft.IconButton(ft.Icons.ARROW_BACK, icon_color=ft.Colors.WHITE,
                              on_click=lambda e: ctx.ir(atras)) if atras else None,
        actions=[ft.IconButton(ft.Icons.LOGOUT, icon_color=ft.Colors.WHITE, tooltip="Cerrar sesión",
                               on_click=ctx.salir)],
    )


def _vista(ruta, controles, barra) -> ft.View:
    return ft.View(ruta, controles, appbar=barra, scroll=ft.ScrollMode.AUTO, padding=16,
                   bgcolor=ui.FONDO, spacing=14)


# --------------------------------------------------------------------------- INICIO
def inicio(ctx) -> ft.View:
    ctx.refrescar_usuario()
    uid = ctx.usuario["id"]
    ctx.recargar = lambda aviso: ctx.mostrar("/cliente")
    solicitudes = cliente.mis_solicitudes(uid)
    en_curso = next((s for s in solicitudes if s["estado"] not in ("completado", "cancelado")), None)
    controles = [ft.Text(f"Hola, {ctx.usuario['nombre'].split()[0]}", size=24, weight=ft.FontWeight.BOLD)]

    if ctx.usuario["suspendido"]:
        controles.append(ui.aviso("Tu cuenta está suspendida: no puedes pedir auxilio."))

    if en_curso:
        controles.append(ui.tarjeta(
            ft.Text("Tu solicitud en curso", weight=ft.FontWeight.BOLD),
            ft.Row([ft.Text(en_curso["categoria"], size=16), ui.etiqueta_estado(en_curso["estado"])],
                   alignment=ft.MainAxisAlignment.SPACE_BETWEEN),
            ui.boton("Ver el estado", lambda e: ctx.ir(f"/cliente/solicitud/{en_curso['id']}"),
                     ft.Icons.VISIBILITY, color=ui.AZUL),
            color=ft.Colors.ORANGE_50,
        ))
    else:
        controles.append(ui.titulo("¿Qué necesitas?"))
        for c in catalogo.categorias():
            icono = ft.Icons.TIRE_REPAIR if c["codigo"] == "llanta" else ft.Icons.BATTERY_CHARGING_FULL
            controles.append(ui.tarjeta(
                ft.Row([ft.Icon(icono, size=40, color=ui.NARANJA),
                        ft.Column([ft.Text(c["nombre"], size=18, weight=ft.FontWeight.BOLD),
                                   ft.Text(c["descripcion"], color=ft.Colors.BLUE_GREY_600)],
                                  expand=True, spacing=2),
                        ft.Text(f"Bs {c['precio']:.0f}", size=18, weight=ft.FontWeight.BOLD, color=ui.AZUL)]),
                on_click=lambda e, cid=c["id"]: ctx.ir(f"/cliente/nueva?cat={cid}"),
            ))

    controles += [ui.titulo("Mis vehículos"), *_lista_vehiculos(ctx, uid)]

    controles.append(ui.titulo("Historial"))
    if not solicitudes:
        controles.append(ft.Text("Todavía no pediste auxilio.", color=ft.Colors.GREY))
    for s in solicitudes:
        controles.append(ft.ListTile(
            leading=ft.Icon(ft.Icons.BUILD), title=ft.Text(f"{s['categoria']} · Bs {s['precio']:.0f}"),
            subtitle=ft.Text(s["creado_en"]), trailing=ui.etiqueta_estado(s["estado"]),
            bgcolor=ft.Colors.WHITE, on_click=lambda e, sid=s["id"]: ctx.ir(f"/cliente/solicitud/{sid}"),
        ))
    return _vista("/cliente", controles, _barra(ctx, "MecaniApp"))


def _lista_vehiculos(ctx, uid) -> list:
    filas = [ft.ListTile(leading=ft.Icon(ft.Icons.DIRECTIONS_CAR),
                         title=ft.Text(f"{v['marca']} {v['modelo']}"),
                         subtitle=ft.Text(f"{v['tipo'].capitalize()} · Placa {v['placa']}"),
                         bgcolor=ft.Colors.WHITE)
             for v in cliente.vehiculos(uid)]
    filas.append(ft.OutlinedButton("Agregar vehículo", icon=ft.Icons.ADD,
                                   on_click=lambda e: dialogo_vehiculo(ctx)))
    return filas


def dialogo_vehiculo(ctx, al_guardar=None):
    tipo = ft.Dropdown(label="Tipo", value="auto", options=[
        ft.dropdown.Option("auto", "Auto"), ft.dropdown.Option("moto", "Moto"),
        ft.dropdown.Option("camioneta", "Camioneta")])
    marca, modelo = ft.TextField(label="Marca"), ft.TextField(label="Modelo")
    placa, color = ft.TextField(label="Placa", capitalization=ft.TextCapitalization.CHARACTERS), ft.TextField(label="Color (opcional)")
    error = ft.Text(color=ui.ROJO)

    def guardar(e):
        try:
            nuevo = cliente.agregar_vehiculo(ctx.usuario["id"], tipo.value, marca.value or "",
                                             modelo.value or "", placa.value or "", color.value or "")
            ctx.cerrar_dialogo(dlg)
            ctx.mensaje("Vehículo guardado")
            if al_guardar:
                al_guardar(nuevo)
            else:
                ctx.mostrar(ctx.page.route)
        except ErrorNegocio as ex:
            error.value = str(ex)
            error.update()

    dlg = ft.AlertDialog(title=ft.Text("Nuevo vehículo"),
                         content=ft.Column([tipo, marca, modelo, placa, color, error], tight=True),
                         actions=[ft.TextButton("Cancelar", on_click=lambda e: ctx.page.close(dlg)),
                                  ft.FilledButton("Guardar", on_click=guardar)])
    ctx.page.open(dlg)


# --------------------------------------------------------------------------- PEDIR AUXILIO
def nueva_solicitud(ctx, cat_inicial) -> ft.View:
    uid = ctx.usuario["id"]
    categorias = {str(c["id"]): c for c in catalogo.categorias()}
    estado = {"lat": None, "lng": None, "foto": None, "pendiente": None}

    categoria = ft.Dropdown(label="1. ¿Qué avería tienes?", value=cat_inicial if cat_inicial in categorias else "1",
                            options=[ft.dropdown.Option(k, c["nombre"]) for k, c in categorias.items()])
    vehiculo = ft.Dropdown(label="2. Tu vehículo")

    def cargar_vehiculos(seleccionar=None):
        lista = cliente.vehiculos(uid)
        vehiculo.options = [ft.dropdown.Option(str(v["id"]), f"{v['marca']} {v['modelo']} ({v['placa']})")
                            for v in lista]
        vehiculo.value = str(seleccionar) if seleccionar else (vehiculo.options[0].key if lista else None)

    cargar_vehiculos()
    descripcion = ft.TextField(label="3. Describe el problema (opcional)", multiline=True,
                               min_lines=2, max_length=500)

    # --- foto ---
    vista_foto = ft.Column()
    texto_foto = ft.Text("Ayuda al mecánico a llevar la herramienta correcta.", color=ft.Colors.GREY)

    def mostrar_foto():
        vista_foto.controls = [ui.foto(estado["foto"], alto=160)]
        texto_foto.value = "Foto lista ✓"
        ctx.page.update()

    def al_elegir(e: ft.FilePickerResultEvent):
        if not e.files:
            return
        f = e.files[0]
        ext = f.name.rsplit(".", 1)[-1].lower()
        if ext not in config.FOTO_EXTENSIONES:
            return ctx.mensaje("La foto debe ser JPG, PNG o WEBP", error=True)
        if f.size > config.FOTO_MAX_BYTES:
            return ctx.mensaje("La foto pesa más de 2 MB", error=True)
        nombre = f"{uuid.uuid4().hex}.{ext}"          # nombre único: nadie pisa la foto de otro
        config.FOTOS.mkdir(parents=True, exist_ok=True)
        if f.path:                                    # app de escritorio: copiar el archivo
            shutil.copy(f.path, config.FOTOS / nombre)
            estado["foto"] = nombre
            mostrar_foto()
        else:                                         # navegador: subir el archivo al servidor
            estado["pendiente"] = nombre
            texto_foto.value = "Subiendo foto…"
            texto_foto.update()
            ctx.selector_fotos.upload([ft.FilePickerUploadFile(
                f.name, upload_url=ctx.page.get_upload_url(nombre, 600))])

    def al_subir(e: ft.FilePickerUploadEvent):
        if e.error:
            ctx.mensaje("No se pudo subir la foto", error=True)
        elif e.progress == 1:
            estado["foto"] = estado["pendiente"]
            mostrar_foto()

    def elegir_foto(e):
        ctx.selector_fotos.on_result = al_elegir
        ctx.selector_fotos.on_upload = al_subir
        ctx.selector_fotos.pick_files(dialog_title="Foto de la avería",
                                      file_type=ft.FilePickerFileType.CUSTOM,
                                      allowed_extensions=sorted(config.FOTO_EXTENSIONES))

    # --- ubicación en el mapa ---
    texto_ubicacion = ft.Text("Toca el mapa en el lugar donde estás.", color=ui.ROJO)

    def tocar_mapa(e):
        estado["lat"], estado["lng"] = e.coordinates.latitude, e.coordinates.longitude
        capa.markers = [ui.marcador(estado["lat"], estado["lng"])]
        texto_ubicacion.value = f"Ubicación marcada ✓ ({estado['lat']:.5f}, {estado['lng']:.5f})"
        texto_ubicacion.color = ui.VERDE
        ctx.page.update()

    caja_mapa, capa = ui.mapa(al_tocar=tocar_mapa, alto=300)

    # --- resumen con precio de la BASE ---
    precio = ft.Text(size=22, weight=ft.FontWeight.BOLD, color=ui.AZUL)

    def actualizar_precio(e=None):
        precio.value = f"Bs {categorias[categoria.value]['precio']:.0f}"
        if e:
            precio.update()

    categoria.on_change = actualizar_precio
    actualizar_precio()
    error = ft.Text(color=ui.ROJO)

    def confirmar(e):
        try:
            if not vehiculo.value:
                raise ErrorNegocio("Agrega tu vehículo primero")
            sid = cliente.crear_solicitud(uid, int(categoria.value), int(vehiculo.value),
                                          descripcion.value or "", estado["lat"], estado["lng"], estado["foto"])
            ctx.avisar_a_todos("nueva", sid)       # tiempo real: avisa a los mecánicos
            ctx.ir(f"/cliente/solicitud/{sid}")
        except ErrorNegocio as ex:
            error.value = str(ex)
            error.update()

    controles = [
        categoria,
        ft.Row([vehiculo], wrap=True),
        ft.TextButton("+ Agregar otro vehículo", on_click=lambda e: dialogo_vehiculo(
            ctx, al_guardar=lambda nuevo: (cargar_vehiculos(nuevo), ctx.page.update()))),
        descripcion,
        ui.tarjeta(ft.Text("4. Foto de la avería (opcional)", weight=ft.FontWeight.BOLD), texto_foto,
                   vista_foto, ft.OutlinedButton("Tomar o subir foto", icon=ft.Icons.PHOTO_CAMERA,
                                                 on_click=elegir_foto)),
        ft.Text("5. ¿Dónde estás?", weight=ft.FontWeight.BOLD), caja_mapa, texto_ubicacion,
        ui.tarjeta(ft.Text("Tarifa sugerida"), precio,
                   ft.Text("La fija el sistema: es la misma para todos y no se puede cambiar.",
                           size=12, color=ft.Colors.GREY), color=ft.Colors.ORANGE_50),
        error,
        ui.boton("Confirmar y pedir auxilio", confirmar, ft.Icons.SOS),
    ]
    return _vista("/cliente/nueva", controles, _barra(ctx, "Pedir auxilio", atras="/cliente"))


# --------------------------------------------------------------------------- ESTADO
def estado_solicitud(ctx, sid: int) -> ft.View:
    uid = ctx.usuario["id"]
    ruta = f"/cliente/solicitud/{sid}"
    try:
        s = cliente.detalle(uid, sid)
    except ErrorNegocio as ex:
        return _vista(ruta, [ft.Text(str(ex))], _barra(ctx, "Solicitud", atras="/cliente"))
    # Solo se recarga si el aviso es de ESTA solicitud (no borra el formulario de calificar)
    ctx.recargar = lambda aviso: ctx.mostrar(ruta) if aviso.get("id") == sid else None

    marcadores = [ui.marcador(s["lat"], s["lng"])]
    if s.get("mecanico_lat") is not None:
        marcadores.append(ui.marcador(s["mecanico_lat"], s["mecanico_lng"], ui.AZUL, ft.Icons.BUILD_CIRCLE))
    caja_mapa, _ = ui.mapa(marcadores, centro=(s["lat"], s["lng"]), alto=220)

    controles = [
        ft.Row([ui.titulo(s["categoria"]), ui.etiqueta_estado(s["estado"])],
               alignment=ft.MainAxisAlignment.SPACE_BETWEEN),
        ft.Row([ft.Icon(ft.Icons.CIRCLE, color=ui.VERDE, size=10),
                ft.Text("En vivo: esta pantalla se actualiza sola", size=12, color=ft.Colors.GREY)]),
    ]
    if s["estado"] == "buscando":
        controles.append(ui.aviso("Buscando un mecánico verificado y cercano…", ft.Colors.AMBER_800,
                                  ft.Icons.HOURGLASS_TOP))

    if s["mecanico_id"]:
        controles.append(ui.tarjeta(
            ft.Text("Tu mecánico", weight=ft.FontWeight.BOLD),
            ft.Text(s["mecanico_nombre"], size=18),
            ft.Row([ui.estrellas(s["mecanico_promedio"]),
                    ft.Text(f"{s['mecanico_promedio']} ({s['mecanico_calificaciones']} calificaciones)"
                            if s["mecanico_promedio"] else "Todavía sin calificaciones")]),
            ft.Row([
                ft.OutlinedButton("Llamar", icon=ft.Icons.CALL,
                                  on_click=lambda e: ctx.page.launch_url(f"tel:{s['mecanico_celular']}")),
                ft.OutlinedButton("WhatsApp", icon=ft.Icons.CHAT,
                                  on_click=lambda e: ctx.page.launch_url(ui.enlace_whatsapp(s["mecanico_celular"]))),
            ]),
        ))

    controles += [
        caja_mapa,
        ui.tarjeta(
            ft.Text(f"Vehículo: {s['vehiculo']}"),
            ft.Text(f"Tarifa sugerida: Bs {s['precio']:.0f}", weight=ft.FontWeight.BOLD),
            ft.Text(f"Descripción: {s['descripcion'] or '—'}"),
            ui.foto(s["foto"], alto=160),
            ft.Text(f"Pedido: {s['creado_en']} · Último cambio: {s['actualizado_en']}", size=12,
                    color=ft.Colors.GREY),
        ),
    ]

    if s["estado"] in ("buscando", "asignado"):
        controles.append(ui.boton("Cancelar solicitud", lambda e: _confirmar_cancelar(ctx, sid),
                                  ft.Icons.CANCEL, color=ui.ROJO))
    if s["estado"] == "completado" and s["mi_calificacion"] is None:
        controles.append(_formulario_calificar(ctx, sid))
    elif s["mi_calificacion"]:
        controles.append(ft.Row([ft.Text("Tu calificación:"), ui.estrellas(s["mi_calificacion"], 22)]))

    return _vista(ruta, controles, _barra(ctx, "Estado de tu solicitud", atras="/cliente"))


def _confirmar_cancelar(ctx, sid):
    def si(e):
        ctx.cerrar_dialogo(dlg)
        try:
            cliente.cancelar(ctx.usuario["id"], sid)
            ctx.avisar_a_todos("cambio", sid)
            ctx.mensaje("Solicitud cancelada")
        except ErrorNegocio as ex:
            ctx.mensaje(str(ex), error=True)
        ctx.mostrar(f"/cliente/solicitud/{sid}")

    dlg = ft.AlertDialog(title=ft.Text("¿Cancelar la solicitud?"),
                         actions=[ft.TextButton("No", on_click=lambda e: ctx.page.close(dlg)),
                                  ft.FilledButton("Sí, cancelar", on_click=si)])
    ctx.page.open(dlg)


def _formulario_calificar(ctx, sid) -> ft.Container:
    elegido = {"n": 0}
    fila = ft.Row(spacing=0)
    comentario = ft.TextField(label="Comentario (opcional)", max_length=300, multiline=True)

    def pintar():
        fila.controls = [ft.IconButton(ft.Icons.STAR if i < elegido["n"] else ft.Icons.STAR_BORDER,
                                       icon_color=ft.Colors.AMBER, icon_size=34,
                                       on_click=lambda e, n=i + 1: elegir(n)) for i in range(5)]

    def elegir(n):
        elegido["n"] = n
        pintar()
        fila.update()

    def enviar(e):
        try:
            cliente.calificar(ctx.usuario["id"], sid, elegido["n"], comentario.value or "")
            ctx.mensaje("¡Gracias por calificar!")
            ctx.avisar_a_todos("cambio", sid)
            ctx.mostrar(f"/cliente/solicitud/{sid}")
        except ErrorNegocio as ex:
            ctx.mensaje(str(ex), error=True)

    pintar()
    return ui.tarjeta(ft.Text("¿Cómo te atendió el mecánico?", weight=ft.FontWeight.BOLD), fila,
                      comentario, ui.boton("Enviar calificación", enviar, ft.Icons.SEND))
