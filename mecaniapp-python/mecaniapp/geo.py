"""Distancia entre dos puntos del planeta con la fórmula de Haversine.

Es distancia en LÍNEA RECTA sobre la esfera terrestre (no la ruta por calles).
La misma función se registra dentro de SQLite (db.py) para que la base de datos
pueda aplicar el radio de búsqueda en sus consultas y triggers.
"""
from math import asin, cos, radians, sin, sqrt

RADIO_TIERRA_KM = 6371.0


def distancia_km(lat1, lng1, lat2, lng2):
    """Devuelve los km entre (lat1, lng1) y (lat2, lng2), o None si falta un dato."""
    if None in (lat1, lng1, lat2, lng2):
        return None
    dlat = radians(lat2 - lat1)
    dlng = radians(lng2 - lng1)
    a = sin(dlat / 2) ** 2 + cos(radians(lat1)) * cos(radians(lat2)) * sin(dlng / 2) ** 2
    return 2 * RADIO_TIERRA_KM * asin(min(1.0, sqrt(a)))
