import { useEffect, useRef } from 'react';

interface SourcesDialogProps {
  open: boolean;
  onClose: () => void;
}

export function SourcesDialog({ open, onClose }: SourcesDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open) {
      if (!dlg.open) dlg.showModal();
      if (scrollRef.current) scrollRef.current.scrollTop = 0;
      closeBtnRef.current?.focus();
    } else if (dlg.open) {
      dlg.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      id="sourcesDialog"
      aria-labelledby="sourcesTitle"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="legal-head">
        <h2 id="sourcesTitle">Documentación usada</h2>
        <p>Estas son las fuentes con las que construimos Malla.</p>
      </div>
      <div
        ref={scrollRef}
        className="sources-scroll"
        tabIndex={0}
        role="region"
        aria-label="Fuentes académicas"
      >
        <ul className="source-list">
          <li>
            <a
              target="_blank"
              rel="noopener noreferrer"
              href="https://guayacan02.uninorte.edu.co/normatividad_interna/upload/File/reglamento-de-estudiantes-julio-2026.pdf"
            >
              Reglamento de estudiantes
            </a>
            <p>Julio de 2026 · requisitos, carga académica y matrícula.</p>
          </li>
          <li>
            <a target="_blank" rel="noopener noreferrer" href="https://www.uninorte.edu.co/carreras">
              Planes de estudio
            </a>
            <p>Consulta las mallas publicadas por cada carrera.</p>
          </li>
          <li>
            <a
              target="_blank"
              rel="noopener noreferrer"
              href="https://www.uninorte.edu.co/documents/19420483/68546913/Tarifas%2Bderechos%2Bpecuniarios%2Ben%2Bla%2Bweb%2B-%2Bajustado%2B2026%2Bmarzo%2B20%2B%281%29.pdf/9977c107-9cad-6a7a-925b-88e2393b5f49?t=1775593952436#page=2"
            >
              Valores de matrícula y extracréditos
            </a>
            <p>Tarifas de referencia 2027. Consulta las cifras de Tesorería.</p>
          </li>
          <li>
            <a
              target="_blank"
              rel="noopener noreferrer"
              href="https://www.uninorte.edu.co/web/admisiones-pregrado/doble-programa"
            >
              Doble programa
            </a>
            <p>Requisitos, carga permitida y procedimiento.</p>
          </li>
          <li>
            <a
              target="_blank"
              rel="noopener noreferrer"
              href="https://www.uninorte.edu.co/documents/13629531/0/Disposiciones%2Bfinancieras.pdf"
            >
              Disposiciones financieras
            </a>
            <p>Condiciones de matrícula y cobros.</p>
          </li>
        </ul>

        <details>
          <summary>Fuentes por carrera</summary>
          <ul className="source-list">
            <li>
              <strong>Ciencia de Datos</strong>
              <p>Documento aportado</p>
            </li>
            <li>
              <strong>Ingeniería Eléctrica</strong>
              <p>Malla de referencia de Alejandro; vigencia por confirmar</p>
            </li>
            <li>
              <strong>Ingeniería Electrónica</strong>
              <p>Malla de referencia de Alejandro; vigencia por confirmar</p>
            </li>
            <li>
              <strong>Ingeniería Industrial</strong>
              <p>
                <a
                  target="_blank"
                  rel="noopener noreferrer"
                  href="https://www.uninorte.edu.co/documents/14459488/43133668/Plan-de-estudios-Ingenieria-Industrial-desde-202330.pdf/5e0a2e21-3e13-18af-9423-05e8d195165e?t=1714430041417"
                >
                  Consultar fuente
                </a>
              </p>
            </li>
            <li>
              <strong>Matemáticas</strong>
              <p>
                <a
                  target="_blank"
                  rel="noopener noreferrer"
                  href="https://www.uninorte.edu.co/documents/14937043/0/Mallas-matematicas-2024.pdf/b2084190-d084-ff85-f251-766c88b330f4?t=1795470971659"
                >
                  Consultar fuente
                </a>
              </p>
            </li>
            <li>
              <strong>Ingeniería de Sistemas y Computación</strong>
              <p>
                <a
                  target="_blank"
                  rel="noopener noreferrer"
                  href="https://www.uninorte.edu.co/documents/15954508/22015673/malla-sistemas.png/382c6d56-b7df-ab2a-e25b-3927d8ae87fe?t=1648124898961"
                >
                  Consultar fuente
                </a>
              </p>
            </li>
            <li>
              <strong>Ingeniería Civil</strong>
              <p>
                <a
                  target="_blank"
                  rel="noopener noreferrer"
                  href="https://www.uninorte.edu.co/web/ingenieria-civil"
                >
                  Consultar fuente
                </a>
              </p>
            </li>
            <li>
              <strong>Ingeniería Mecánica</strong>
              <p>
                <a
                  target="_blank"
                  rel="noopener noreferrer"
                  href="https://www.uninorte.edu.co/web/ingenieria-mecanica"
                >
                  Consultar fuente
                </a>
              </p>
            </li>
            <li>
              <strong>Administración de Empresas</strong>
              <p>
                <a
                  target="_blank"
                  rel="noopener noreferrer"
                  href="https://www.uninorte.edu.co/web/administracion-de-empresas"
                >
                  Consultar fuente
                </a>
              </p>
            </li>
            <li>
              <strong>Negocios Internacionales</strong>
              <p>
                <a
                  target="_blank"
                  rel="noopener noreferrer"
                  href="https://www.uninorte.edu.co/web/negocios-internacionales"
                >
                  Consultar fuente
                </a>
              </p>
            </li>
            <li>
              <strong>Contaduría Pública</strong>
              <p>
                <a
                  target="_blank"
                  rel="noopener noreferrer"
                  href="https://www.uninorte.edu.co/web/contaduria-publica"
                >
                  Consultar fuente
                </a>
              </p>
            </li>
            <li>
              <strong>Licenciatura en Educación Infantil</strong>
              <p>Documento aportado</p>
            </li>
            <li>
              <strong>Economía</strong>
              <p>
                Documento aportado ·{' '}
                <a
                  target="_blank"
                  rel="noopener noreferrer"
                  href="https://www.uninorte.edu.co/web/economia"
                >
                  Consultar fuente
                </a>
              </p>
            </li>
            <li>
              <strong>Ciencia Política y Gobierno</strong>
              <p>
                Documento aportado ·{' '}
                <a
                  target="_blank"
                  rel="noopener noreferrer"
                  href="https://www.uninorte.edu.co/web/ciencia-politica-y-gobierno"
                >
                  Consultar fuente
                </a>
              </p>
            </li>
            <li>
              <strong>Relaciones Internacionales</strong>
              <p>
                Documento aportado ·{' '}
                <a
                  target="_blank"
                  rel="noopener noreferrer"
                  href="https://www.uninorte.edu.co/web/relaciones-internacionales"
                >
                  Consultar fuente
                </a>
              </p>
            </li>
            <li>
              <strong>Comunicación Social y Periodismo</strong>
              <p>
                Documento aportado (Plan 2017) ·{' '}
                <a
                  target="_blank"
                  rel="noopener noreferrer"
                  href="https://www.uninorte.edu.co/web/comunicacion-social-y-periodismo"
                >
                  Consultar fuente
                </a>
              </p>
            </li>
            <li>
              <strong>Lenguas Modernas y Cultura</strong>
              <p>
                Documento aportado (Plan 2026) ·{' '}
                <a
                  target="_blank"
                  rel="noopener noreferrer"
                  href="https://www.uninorte.edu.co/web/lenguas-modernas-y-cultura"
                >
                  Consultar fuente
                </a>
              </p>
            </li>
            <li>
              <strong>Diseño Gráfico</strong>
              <p>
                <a
                  target="_blank"
                  rel="noopener noreferrer"
                  href="https://www.uninorte.edu.co/documents/14458588/14606920/plan-de-estudios-2022.pdf/5256116c-fe42-d3bd-0096-9a41abaf63a6"
                >
                  Consultar fuente
                </a>
              </p>
            </li>
            <li>
              <strong>Diseño Industrial</strong>
              <p>
                <a
                  target="_blank"
                  rel="noopener noreferrer"
                  href="https://www.uninorte.edu.co/documents/14146254/42845038/Malla-curricular-actual-a-partir-del-2022-Diseno-Industrial.pdf/0c823208-9d17-af04-6787-d28c8789a765"
                >
                  Consultar fuente
                </a>
              </p>
            </li>
            <li>
              <strong>Arquitectura</strong>
              <p>
                Documento aportado ·{' '}
                <a
                  target="_blank"
                  rel="noopener noreferrer"
                  href="https://www.uninorte.edu.co/web/arquitectura"
                >
                  Consultar fuente
                </a>
              </p>
            </li>
          </ul>
          <p>Algunos planes nos los compartieron estudiantes. Confirma la versión con tu coordinación.</p>
        </details>

        <div className="source-contribute">
          <h3>Ayúdanos a mantener Malla al día</h3>
          <p>
            Si tienes una malla más reciente, encontraste un error o conoces algún cambio en el
            reglamento, escríbenos. Incluye tu carrera, el periodo de ingreso y el documento o
            enlace, si lo tienes. No envíes datos personales de estudiantes.
          </p>
          <a href="mailto:enma.university@gmail.com?subject=Actualizar%20Malla">
            enma.university@gmail.com
          </a>
        </div>
      </div>
      <div className="legal-actions">
        <button ref={closeBtnRef} id="closeSources" className="primary" type="button" onClick={onClose}>
          Cerrar
        </button>
      </div>
    </dialog>
  );
}
