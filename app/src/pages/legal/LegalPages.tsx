// Páginas PÚBLICAS (no piden iniciar sesión): Política de privacidad y Términos de uso.
// Google las exige para abrir "Continuar con Google" a cualquier persona (app "En producción").
// Describen lo que la app hace DE VERDAD hoy: si algo cambia en el código, hay que actualizarlas.
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { SUPPORT_EMAIL } from '../../data/constants'

const UPDATED = '29 de noviembre de 2026'

function Contact() {
  return SUPPORT_EMAIL ? (
    <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-action-600">{SUPPORT_EMAIL}</a>
  ) : (
    <span className="font-semibold text-amber-700">(correo de soporte pendiente de publicar)</span>
  )
}

function LegalLayout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto max-w-2xl space-y-5 p-6 text-slate-700">
      <Link to="/login" className="text-sm font-semibold text-action-600">← Volver a MecaniApp</Link>
      <h1 className="text-3xl font-extrabold text-brand-700">{title}</h1>
      <p className="text-sm text-slate-500">Última actualización: {UPDATED}</p>
      {children}
    </main>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-lg font-bold text-brand-700">{title}</h2>
      {children}
    </section>
  )
}

export function PrivacyPage() {
  return (
    <LegalLayout title="Política de privacidad">
      <p>
        MecaniApp es una plataforma de asistencia mecánica bajo demanda en Santa Cruz de la Sierra,
        Bolivia, desarrollada como proyecto de grado de la Licenciatura en Innovación e Inteligencia
        Artificial (Unicen). Conecta a personas con su vehículo varado (llanta o batería) con mecánicos
        cercanos. Aquí explicamos qué datos usamos, para qué y quién los ve.
      </p>

      <Section title="1. Datos que recogemos">
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>Cuenta:</strong> nombre, correo electrónico, celular y tipo de cuenta (cliente o mecánico). Si entras con Google, recibimos solo tu nombre y tu correo de Google.</li>
          <li><strong>Vehículo:</strong> marca, modelo, año, color y placa.</li>
          <li><strong>Solicitud de auxilio:</strong> el punto en el mapa donde necesitas ayuda, la descripción y, si la agregas, una foto de la avería.</li>
          <li><strong>Mecánicos:</strong> el punto de ubicación que marcan, disponibilidad, especialidades, años de experiencia, zona de trabajo y presentación.</li>
          <li><strong>Calificaciones:</strong> estrellas y comentario que el cliente deja al terminar un servicio.</li>
          <li><strong>Avisos:</strong> si un mecánico activa los avisos, guardamos la dirección técnica de notificaciones de su teléfono.</li>
        </ul>
        <p>
          <strong>No seguimos tu ubicación de forma continua:</strong> solo guardamos el punto que tú
          eliges. La app <strong>no procesa pagos</strong> ni guarda datos de tarjetas.
        </p>
      </Section>

      <Section title="2. Para qué los usamos">
        <ul className="list-disc space-y-1 pl-5">
          <li>Avisar a los mecánicos verificados y disponibles que están cerca de tu punto (5 km o menos).</li>
          <li>Que el cliente y el mecánico se puedan contactar una vez aceptado el servicio.</li>
          <li>Mostrar el estado del servicio y el historial de cada usuario.</li>
          <li>Verificar mecánicos, atender reclamos y mantener la plataforma segura.</li>
        </ul>
        <p>No usamos tus datos para publicidad y <strong>no los vendemos</strong> a nadie.</p>
      </Section>

      <Section title="3. Quién ve tus datos">
        <ul className="list-disc space-y-1 pl-5">
          <li>Un mecánico ve tu nombre, celular y placa <strong>solo después de aceptar</strong> tu solicitud.</li>
          <li>Como cliente, ves el nombre, celular y calificación del mecánico asignado.</li>
          <li>La foto de la avería la ven solo tú, los mecánicos que pueden atender esa solicitud y el administrador.</li>
          <li>El administrador de MecaniApp puede ver la información para supervisar el servicio.</li>
        </ul>
        <p>Estas reglas las aplica la base de datos, no solo la pantalla.</p>
      </Section>

      <Section title="4. Servicios de terceros">
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>Supabase:</strong> guarda la base de datos, las fotos y gestiona el inicio de sesión.</li>
          <li><strong>Vercel:</strong> aloja la aplicación web.</li>
          <li><strong>Google:</strong> solo si eliges "Continuar con Google".</li>
          <li><strong>OpenStreetMap:</strong> muestra los mapas (recibe tu dirección IP al cargarlos).</li>
          <li><strong>Servicio de notificaciones de tu teléfono</strong> (Google o Apple): entrega los avisos cifrados al mecánico.</li>
        </ul>
      </Section>

      <Section title="5. Seguridad">
        <p>
          La conexión es cifrada (HTTPS). Cada usuario solo puede leer los datos que le corresponden
          (seguridad por fila en la base de datos) y las fotos se muestran con enlaces temporales.
        </p>
      </Section>

      <Section title="6. Tus derechos">
        <p>
          Puedes pedir ver, corregir o eliminar tus datos y tu cuenta escribiendo a <Contact />. Atendemos
          el pedido en un plazo máximo de 15 días.
        </p>
      </Section>

      <Section title="7. Menores de edad">
        <p>MecaniApp está dirigida a personas mayores de 18 años.</p>
      </Section>

      <Section title="8. Cambios">
        <p>Si cambiamos esta política, actualizaremos la fecha de arriba.</p>
      </Section>
    </LegalLayout>
  )
}

export function TermsPage() {
  return (
    <LegalLayout title="Términos de uso">
      <Section title="1. Qué es MecaniApp">
        <p>
          MecaniApp conecta a clientes que necesitan auxilio con su vehículo (llanta o batería) con
          mecánicos independientes cercanos. MecaniApp es un intermediario: el servicio lo presta el
          mecánico. Es un proyecto de grado universitario en etapa de prueba.
        </p>
      </Section>

      <Section title="2. Precios y pagos">
        <p>
          La app muestra una <strong>tarifa sugerida</strong> por tipo de servicio. El pago se acuerda y
          se realiza directamente entre el cliente y el mecánico: MecaniApp no cobra ni procesa pagos.
        </p>
      </Section>

      <Section title="3. Mecánicos">
        <p>
          Los mecánicos deben completar su perfil profesional y ser verificados por el administrador
          antes de recibir solicitudes. La verificación es básica y no reemplaza tu propio criterio:
          revisa la calificación del mecánico asignado.
        </p>
      </Section>

      <Section title="4. Uso correcto">
        <p>
          No está permitido crear solicitudes falsas, dar datos de otra persona ni maltratar a otros
          usuarios. El administrador puede suspender las cuentas que no cumplan estas reglas.
        </p>
      </Section>

      <Section title="5. Responsabilidad">
        <p>
          MecaniApp no garantiza que siempre haya un mecánico disponible cerca, y no es responsable por
          el trabajo realizado por el mecánico. Ante una emergencia de riesgo, llama a los servicios
          de emergencia.
        </p>
      </Section>

      <Section title="6. Contacto">
        <p>Consultas y reclamos: <Contact />.</p>
      </Section>
    </LegalLayout>
  )
}
