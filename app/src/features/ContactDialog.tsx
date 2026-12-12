import { type RefObject, useEffect, useRef, useState } from 'react';
import { AUTHORS, DONATION_CONFIG } from '../config/publication';

interface ContactDialogProps {
  open: boolean;
  onClose: () => void;
  returnFocusRef?: RefObject<HTMLButtonElement | null>;
}

export function ContactDialog({ open, onClose, returnFocusRef }: ContactDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const emailRef = useRef<HTMLAnchorElement | null>(null);
  const [copyStatus, setCopyStatus] = useState('');
  const wasOpenRef = useRef(false);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open) {
      setCopyStatus('');
      if (!dlg.open) dlg.showModal();
      closeBtnRef.current?.focus();
    } else {
      if (dlg.open) dlg.close();
      if (wasOpenRef.current) {
        returnFocusRef?.current?.focus();
      }
    }
    wasOpenRef.current = open;
  }, [open, returnFocusRef]);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(DONATION_CONFIG.contactEmail);
      setCopyStatus('Correo copiado.');
    } catch {
      if (emailRef.current) {
        const range = document.createRange();
        range.selectNodeContents(emailRef.current);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(range);
      }
      setCopyStatus('Correo seleccionado. Cópialo para escribirnos.');
    }
  };

  return (
    <dialog
      ref={dialogRef}
      id="contactDialog"
      aria-labelledby="contactTitle"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="legal-head">
        <h2 id="contactTitle">Contacto y equipo</h2>
        <p>
          ¿Tienes ideas para proyectos, mejoras o correcciones en las mallas? Escríbenos directo.
        </p>
      </div>

      <div className="sources-scroll" style={{ display: 'grid', gap: '16px' }}>
        <div className="author-pair" style={{ marginTop: 0 }}>
          {AUTHORS.map((author) => (
            <article key={author.name}>
              {author.photo ? (
                <img alt={author.name} src={author.photo} />
              ) : (
                <div className="author-placeholder" aria-hidden="true">
                  {author.initials}
                </div>
              )}
              <h3>{author.name}</h3>
              <p>
                {author.program}
                <br />
                {author.semester}
              </p>
            </article>
          ))}
        </div>

        <div className="donation-ideas" style={{ margin: 0 }}>
          <h3>Proyectos, mejoras y sugerencias</h3>
          <p>
            Cuéntanos qué herramienta te gustaría tener en la universidad o qué podemos mejorar en
            Malla:
          </p>
          <div className="donation-key" style={{ justifyContent: 'center', marginTop: '8px' }}>
            <a
              ref={emailRef}
              href={`mailto:${DONATION_CONFIG.contactEmail}?subject=Proyecto%20o%20mejora%20Malla`}
            >
              {DONATION_CONFIG.contactEmail}
            </a>
            <button type="button" id="copyContactEmail" onClick={handleCopyEmail}>
              Copiar correo
            </button>
          </div>
          <small id="copyContactStatus" role="status">
            {copyStatus}
          </small>
        </div>
      </div>

      <div className="legal-foot">
        <button ref={closeBtnRef} type="button" className="primary" id="closeContact" onClick={onClose}>
          Cerrar
        </button>
      </div>
    </dialog>
  );
}
