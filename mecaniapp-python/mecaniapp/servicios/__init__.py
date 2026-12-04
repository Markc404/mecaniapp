"""Capa de servicios: TODA la comunicación con la base de datos pasa por aquí.

Las pantallas (mecaniapp/ui) nunca escriben SQL. Cada función recibe el id del usuario
que tiene la sesión y vuelve a comprobar en la base su rol antes de actuar: así una
pantalla equivocada no puede hacer algo que el rol no permite.
"""
