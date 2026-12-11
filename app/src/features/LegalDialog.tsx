import { useEffect, useRef, useState } from 'react';
import { saveTermsAcceptance } from '../domain/storage';

interface LegalDialogProps {
  open: boolean;
  startMode: boolean;
  onAccept: () => void;
  onClose: () => void;
}

export function LegalDialog({ open, startMode, onAccept, onClose }: LegalDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [canAccept, setCanAccept] = useState(false);

  const checkScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    if (el.scrollHeight - el.scrollTop - el.clientHeight <= 3) {
      setCanAccept(true);
    }
  };

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open) {
      setCanAccept(false);
      if (!dlg.open) dlg.showModal();
      if (scrollRef.current) {
        scrollRef.current.scrollTop = 0;
        scrollRef.current.focus();
      }
      requestAnimationFrame(checkScroll);
    } else if (dlg.open) {
      dlg.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      id="legalDialog"
      aria-labelledby="legalTitle"
      onCancel={(e) => {
        if (startMode) {
          e.preventDefault();
        } else {
          onClose();
        }
      }}
    >
      <div className="legal-head">
        <h2 id="legalTitle">Antes de empezar</h2>
        <p>Lee las condiciones de uso hasta el final.</p>
      </div>
      <div
        ref={scrollRef}
        id="legalScroll"
        className="legal-scroll"
        aria-label="Condiciones de uso"
        role="region"
        tabIndex={0}
        onScroll={checkScroll}
      >
        <h3>1. Qué es Malla</h3>
        <p>
          Malla es una herramienta gratuita de orientación académica desarrollada de forma
          independiente por Alejandro Villate Acevedo y Enmanuel David Diaz Molinares. No pertenece
          a la Universidad del Norte, no actúa en su nombre ni sustituye sus servicios oficiales. El
          uso de sus nombres y referencias identifica únicamente las fuentes académicas.
        </p>
        <h3>2. Los resultados son sugerencias</h3>
        <p>
          Los planes, costos, equivalencias y fechas que aparecen son simulaciones basadas en la
          información disponible y en los datos que ingreses. Pueden contener errores, omisiones,
          datos desactualizados o supuestos que no correspondan a tu situación. No constituyen
          asesoría profesional, una decisión institucional, una autorización de matrícula ni una
          promesa de graduación o ahorro.
        </p>
        <p>
          Antes de matricular materias, pagar créditos o tomar cualquier decisión académica o
          económica, verifica los resultados con tu coordinación, Registro y Tesorería. Confirma
          especialmente los prerrequisitos, cupos, horarios, homologaciones y permisos. La decisión
          de utilizar una sugerencia es tuya; no confíes exclusivamente en la simulación.
        </p>
        <h3>3. Costos y alcance</h3>
        <p>
          Los valores son referencias de 2027, no cotizaciones ni liquidaciones oficiales. El cálculo
          estima extracréditos y no incluye la matrícula ordinaria, intersemestrales u otros
          cobros. La oferta de materias y los requisitos de grado pueden cambiar. El sistema no
          realiza matrículas, pagos universitarios ni solicitudes en tu nombre.
        </p>
        <h3>4. Limitación de responsabilidad</h3>
        <p>
          En la máxima medida permitida por la legislación colombiana, los autores no garantizan
          exactitud, disponibilidad continua, compatibilidad, idoneidad para un fin particular ni que
          el uso de Malla produzca un resultado académico o económico determinado. No asumimos
          responsabilidad por decisiones adoptadas exclusivamente a partir de una simulación, datos
          incorrectos ingresados por el usuario, cambios de la Universidad, actuaciones de terceros
          o circunstancias ajenas a nuestro control, en cuanto la ley permita excluirla.
        </p>
        <p>
          En esa misma medida, se excluye la responsabilidad por pérdidas indirectas, oportunidades
          académicas perdidas, retrasos de graduación, gastos adicionales y pérdida de datos locales
          atribuibles a dichas circunstancias. Nada de estos términos excluye la responsabilidad por
          dolo o culpa grave, las obligaciones legales irrenunciables ni los derechos que
          correspondan al usuario, incluido el Estatuto del Consumidor cuando sea aplicable.
        </p>
        <h3>5. Datos y privacidad</h3>
        <p>
          No necesitas crear una cuenta ni ingresar tu identificación. Los datos de tu historial y
          preferencias se almacenan en tu navegador; la aplicación actual no los transmite a los
          autores. Puedes borrar los datos del sitio en la configuración de tu navegador. Si usas un
          dispositivo compartido, otras personas que accedan al mismo perfil podrían verlos. El
          proveedor de alojamiento puede tratar datos técnicos de conexión para prestar y proteger
          el servicio.
        </p>
        <p>
          Si nos escribes, utilizaremos tu dirección de correo y el contenido de tu mensaje para
          responder, atender solicitudes y corregir o actualizar Malla. No envíes historias
          académicas identificables, documentos de identidad, contraseñas ni datos de terceros.
          Conservaremos la información solo durante el tiempo necesario para atender esas
          finalidades y las obligaciones legales aplicables. Puedes solicitar acceso, actualización,
          rectificación, supresión o revocación de autorización cuando proceda, escribiendo a{' '}
          <a href="mailto:enma.university@gmail.com">enma.university@gmail.com</a>. También puedes
          acudir a la Superintendencia de Industria y Comercio en los términos de la Ley 1581 de
          2012. Los responsables del tratamiento de los mensajes recibidos son los autores
          identificados en el numeral 1.
        </p>
        <h3>6. Aportes voluntarios</h3>
        <p>
          Donar es completamente voluntario. No es un requisito para usar Malla, consultar los
          resultados ni acceder a ninguna funcionalidad. El QR bancario corresponde a un aporte fijo
          de $20.000 COP; para aportar otro monto, se puede transferir mediante la llave Bre-B
          publicada. Los aportes apoyan la creación de herramientas y proyectos para la comunidad
          universitaria; no compran un servicio ni garantizan mejoras o resultados. No son pagos de
          matrícula, no se reciben en nombre de la Universidad y no representan inversión ni derecho
          a rendimientos. Verifica el titular y la llave antes de transferir. Para consultar un
          aporte o informar un error de pago, escríbenos. No afirmamos que los aportes tengan
          beneficios tributarios.
        </p>
        <h3>7. Uso, cambios y contacto</h3>
        <p>
          Usa la herramienta de forma lícita y sin interferir con el servicio. Podemos actualizar las
          fuentes, corregir errores, cambiar o suspender funciones; las condiciones nuevas se
          aplicarán conforme a la ley y se presentarán al usuario para su aceptación cuando
          corresponda. Los enlaces externos pertenecen a sus respectivos responsables.
        </p>
        <p>
          Se aplica la legislación colombiana, sin restringir el acceso a las autoridades o
          mecanismos de protección que correspondan. Si alguna cláusula resulta inaplicable, las
          demás conservan sus efectos en lo permitido por la ley. Para preguntas, correcciones o
          solicitudes de privacidad:{' '}
          <a href="mailto:enma.university@gmail.com">enma.university@gmail.com</a>.
        </p>
        <p>
          <strong>Versión: 11 de diciembre de 2026.</strong>
        </p>
        <div aria-hidden="true" id="legalEnd" />
      </div>
      <div className="legal-actions">
        <button id="legalDecline" type="button" onClick={onClose}>
          {startMode ? 'Salir' : 'Cerrar'}
        </button>
        {startMode && (
          <button
            id="legalAccept"
            type="button"
            className="primary"
            disabled={!canAccept}
            onClick={() => {
              if (!canAccept) return;
              saveTermsAcceptance();
              onAccept();
            }}
          >
            Aceptar y continuar
          </button>
        )}
      </div>
    </dialog>
  );
}
