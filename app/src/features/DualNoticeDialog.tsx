import { useEffect, useRef } from 'react';

interface DualNoticeDialogProps {
  open: boolean;
  onCancel: () => void;
  onContinue: () => void;
}

export function DualNoticeDialog({ open, onCancel, onContinue }: DualNoticeDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const cancelRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open) {
      if (!dlg.open) dlg.showModal();
      cancelRef.current?.focus();
    } else if (dlg.open) {
      dlg.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      id="dualNotice"
      aria-labelledby="dualNoticeTitle"
      aria-describedby="dualNoticeDescription"
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
    >
      <div className="legal-head">
        <h2 id="dualNoticeTitle">Antes de elegir tu segundo programa</h2>
      </div>
      <div className="dual-notice-copy" id="dualNoticeDescription">
        <p>
          Esta simulación puede no coincidir con tu doble programa real. Algunas materias,
          homologaciones o condiciones de matrícula pueden ser distintas.
        </p>
        <p>
          Confirma tu plan con tu coordinación. Si tienes una malla de doble programa,
          homologaciones o alguna corrección, escríbenos a{' '}
          <a href="mailto:enma.university@gmail.com?subject=Doble%20programa">
            enma.university@gmail.com
          </a>
          . Nos ayudarás a mejorar Malla.
        </p>
      </div>
      <div className="legal-actions">
        <button ref={cancelRef} id="dualNoticeCancel" type="button" onClick={onCancel}>
          Volver
        </button>
        <button
          id="dualNoticeContinue"
          className="primary"
          type="button"
          onClick={onContinue}
        >
          Entendido, continuar
        </button>
      </div>
    </dialog>
  );
}
