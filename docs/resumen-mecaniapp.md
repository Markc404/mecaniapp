# MecaniApp — Resumen

## ¿Qué es?
Aplicación móvil que conecta, en tiempo real y por GPS, a conductores de autos, motos y camiones varados en la vía pública con mecánicos cercanos a su ubicación exacta. Funciona bajo el modelo "On-Demand" (similar a Uber o inDrive), aplicado al auxilio mecánico.

## Problema
Quedar varado (llanta pinchada, falla eléctrica, batería descargada) lejos de un taller, especialmente de noche. Hoy la ayuda depende de grupos de WhatsApp o contactos personales, donde no se sabe quién está cerca, quién está disponible ni cuánto cobrará.

## Cómo funciona
1. **El conductor** abre la app, marca su ubicación y describe la falla (con fotos opcionales).
2. **La app** busca mecánicos activos y cercanos, y les envía una notificación en rondas de radio creciente (3 km, 6 km, 12 km).
3. **El mecánico** que acepta primero toma el trabajo y el conductor sigue su llegada en el mapa.
4. **Al terminar**, ambos se califican mutuamente.

## Usuarios
- **Conductores:** usan la app gratis y ven el costo de desplazamiento antes de confirmar.
- **Mecánicos:** obtienen ingresos extra recibiendo trabajos cercanos en sus horarios disponibles.

## Modelo de negocio
- Comisión aproximada del 10 % por servicio, descontada de un saldo prepago del mecánico.
- Comisión del 0 % durante los primeros meses para atraer mecánicos a la red.
- A futuro: planes para flotas (delivery, empresas) y membresía de auxilio para conductores.

## Seguridad
Verificación del cliente por SMS, perfil visible antes de aceptar, botón de pánico, compartir ubicación con un contacto de confianza y mecánicos verificados manualmente.

## Diferenciales
- Atención por proximidad real, no por grupos masivos.
- Disponible 24/7 con mecánicos que eligen cuándo conectarse.
- Cobertura de autos, motos y camiones.
- Mecánicos verificados y calificados.

## Tecnología
Expo (React Native) y Firebase (Auth, Firestore, Cloud Functions, notificaciones push). Mapas con OpenStreetMap, sin costo y sin depender de tarjetas internacionales.

## Mercado y estado
- **Ciudad inicial:** Santa Cruz de la Sierra, Bolivia.
- **Competencia:** existen servicios similares (Ecotaxi Auxilio Mecánico, Automóvil Club Boliviano y auxilio incluido en seguros), pero en pruebas propias el canal de atención de Ecotaxi no respondió.
- **Validación inicial:** encuesta informal a conductores conocidos, con buena recepción de la idea.
- **Etapa actual:** diseño del modelo de datos y del motor de despacho, previo al desarrollo.
