"""Piezas de interfaz reutilizables (Flet): colores, etiqueta de estado, mapa, foto,
mensajes y el sonido de alerta."""
import base64
import io
import math
import struct
import wave

import flet as ft
# El mapa se importa desde flet.core.map: en Flet 0.28.3 el atajo "import flet.map" falla
# (su __init__ nombra una clase que no existe).
from flet.core.map.map import Map, MapLatitudeLongitude
from flet.core.map.marker_layer import Marker, MarkerLayer
from flet.core.map.simple_attribution import SimpleAttribution
from flet.core.map.tile_layer import TileLayer

from mecaniapp import config

# Paleta de MecaniApp (la misma idea que la versión web)
AZUL = "#0f4c5c"
NARANJA = "#f97316"
VERDE = "#16a34a"
ROJO = "#dc2626"
FONDO = "#f8fafc"

# Estados de una solicitud: texto en español y color de la etiqueta
ESTADOS = {
    "buscando": ("Buscando mecánico", ft.Colors.AMBER_700),
    "asignado": ("Mecánico asignado", ft.Colors.BLUE_700),
    "en_camino": ("En camino", ft.Colors.INDIGO_600),
    "llego": ("El mecánico llegó", ft.Colors.PURPLE_600),
    "en_servicio": ("En servicio", ft.Colors.TEAL_700),
    "completado": ("Completado", VERDE),
    "cancelado": ("Cancelado", ft.Colors.GREY_600),
}

TEXTO_AVANZAR = {
    "asignado": "Salir hacia el cliente",
    "en_camino": "Ya llegué",
    "llego": "Iniciar el servicio",
    "en_servicio": "Completar el servicio",
}


def etiqueta_estado(estado: str) -> ft.Container:
    texto, color = ESTADOS.get(estado, (estado, ft.Colors.GREY))
    return ft.Container(
        ft.Text(texto, color=ft.Colors.WHITE, size=12, weight=ft.FontWeight.BOLD),
        bgcolor=color, padding=ft.padding.symmetric(4, 10), border_radius=20,
    )


def estrellas(valor, tam=16) -> ft.Row:
    valor = valor or 0
    return ft.Row(
        [ft.Icon(ft.Icons.STAR if i < round(valor) else ft.Icons.STAR_BORDER,
                 color=ft.Colors.AMBER, size=tam) for i in range(5)],
        spacing=0, tight=True,
    )


def tarjeta(*controles, on_click=None, color=ft.Colors.WHITE) -> ft.Container:
    return ft.Container(
        ft.Column(list(controles), spacing=8),
        bgcolor=color, padding=16, border_radius=14, on_click=on_click,
        border=ft.border.all(1, ft.Colors.BLUE_GREY_100),
    )


def titulo(texto: str) -> ft.Text:
    return ft.Text(texto, size=18, weight=ft.FontWeight.BOLD, color=AZUL)


def boton(texto, on_click, icono=None, color=NARANJA, expand=True) -> ft.FilledButton:
    return ft.FilledButton(
        texto, icon=icono, on_click=on_click, expand=expand, height=48,
        style=ft.ButtonStyle(bgcolor=color, color=ft.Colors.WHITE,
                             shape=ft.RoundedRectangleBorder(radius=12)),
    )


def aviso(texto: str, color=ROJO, icono=ft.Icons.WARNING_AMBER) -> ft.Container:
    return ft.Container(
        ft.Row([ft.Icon(icono, color=color), ft.Text(texto, color=color, expand=True)]),
        bgcolor=ft.Colors.with_opacity(0.08, color), padding=12, border_radius=12,
        border=ft.border.all(1, color),
    )


def punto(lat, lng) -> MapLatitudeLongitude:
    return MapLatitudeLongitude(lat, lng)


def marcador(lat, lng, color=ROJO, icono=ft.Icons.LOCATION_ON) -> Marker:
    return Marker(content=ft.Icon(icono, color=color, size=38), coordinates=punto(lat, lng),
                     width=40, height=40)


def mapa(marcadores=None, centro=None, al_tocar=None, alto=260, zoom=14):
    """Mapa de OpenStreetMap (gratis, sin tarjeta). Devuelve (contenedor, capa_de_marcadores)
    para poder mover los marcadores después."""
    capa = MarkerLayer(markers=marcadores or [])
    centro = centro or config.SANTA_CRUZ
    control = Map(
        initial_center=punto(*centro), initial_zoom=zoom, on_tap=al_tocar,
        layers=[
            TileLayer(url_template="https://tile.openstreetmap.org/{z}/{x}/{y}.png"),
            capa,
            SimpleAttribution(text="© OpenStreetMap"),
        ],
    )
    caja = ft.Container(control, height=alto, border_radius=14, clip_behavior=ft.ClipBehavior.HARD_EDGE)
    return caja, capa


def foto(nombre_archivo: str | None, alto=200):
    """Muestra la foto de la avería guardada en assets/fotos (codificada en base64)."""
    if not nombre_archivo:
        return ft.Text("Sin foto", italic=True, color=ft.Colors.GREY)
    ruta = config.FOTOS / nombre_archivo
    if not ruta.exists():
        return ft.Text("La foto no está disponible", italic=True, color=ft.Colors.GREY)
    datos = base64.b64encode(ruta.read_bytes()).decode()
    return ft.Image(src_base64=datos, height=alto, fit=ft.ImageFit.CONTAIN, border_radius=12)


def sonido_alerta() -> ft.Audio:
    """Genera en memoria tres pitidos (880/660 Hz) en formato WAV, sin archivos externos."""
    frecuencia_muestreo = 22050
    muestras = bytearray()
    for i in range(3):
        f = 880 if i % 2 == 0 else 660
        for n in range(int(frecuencia_muestreo * 0.3)):
            valor = int(9000 * math.sin(2 * math.pi * f * n / frecuencia_muestreo))
            muestras += struct.pack("<h", valor)
        muestras += b"\x00\x00" * int(frecuencia_muestreo * 0.05)   # pausa corta
    memoria = io.BytesIO()
    with wave.open(memoria, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(frecuencia_muestreo)
        w.writeframes(bytes(muestras))
    return ft.Audio(src_base64=base64.b64encode(memoria.getvalue()).decode(), autoplay=False, volume=1)


def enlace_whatsapp(celular: str) -> str:
    numero = "".join(c for c in celular if c.isdigit())
    if len(numero) == 8:                 # celular boliviano sin código de país
        numero = "591" + numero
    return f"https://wa.me/{numero}"


def enlace_ruta(lat, lng) -> str:
    return f"https://www.google.com/maps/dir/?api=1&destination={lat},{lng}"
