"""Contraseñas: se guarda un HASH con sal (PBKDF2-SHA256), nunca el texto original.

- Sal (salt): 16 bytes aleatorios distintos por usuario; dos contraseñas iguales
  producen hashes distintos.
- 200 000 iteraciones: hace muy lento probar contraseñas por fuerza bruta.
- compare_digest compara en tiempo constante (no da pistas por el tiempo de respuesta).
"""
import hashlib
import hmac
import secrets

ITERACIONES = 200_000


def hashear_clave(clave: str) -> str:
    sal = secrets.token_bytes(16)
    resumen = hashlib.pbkdf2_hmac("sha256", clave.encode("utf-8"), sal, ITERACIONES)
    return f"pbkdf2_sha256${ITERACIONES}${sal.hex()}${resumen.hex()}"


def verificar_clave(clave: str, guardado: str) -> bool:
    try:
        _, iteraciones, sal_hex, resumen_hex = guardado.split("$")
        resumen = hashlib.pbkdf2_hmac(
            "sha256", clave.encode("utf-8"), bytes.fromhex(sal_hex), int(iteraciones)
        )
        return hmac.compare_digest(resumen.hex(), resumen_hex)
    except (ValueError, TypeError):
        return False
