import { useRef, useState } from 'react';
import { AUTHORS, DONATION_CONFIG } from '../config/publication';

interface SupportStepProps {
  onContinueWithoutDonating: () => void;
}

export function SupportStep({ onContinueWithoutDonating }: SupportStepProps) {
  const [copyStatus, setCopyStatus] = useState('');
  const keyRef = useRef<HTMLElement | null>(null);

  const handleCopyKey = async () => {
    try {
      await navigator.clipboard.writeText(DONATION_CONFIG.brebKey);
      setCopyStatus('Llave copiada.');
    } catch {
      if (keyRef.current) {
        const range = document.createRange();
        range.selectNodeContents(keyRef.current);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(range);
      }
      setCopyStatus('Llave seleccionada. Cópiala para transferir.');
    }
  };

  const handleSaveQr = () => {
    const a = document.createElement('a');
    a.href = DONATION_CONFIG.qrUrl;
    a.download = 'Malla-QR-BreB-20000.png';
    a.click();
  };

  return (
    <section id="donation" className="screen-enter">
      <div className="section-title">
        <h2>Apoya nuestro proyecto</h2>
        <p>
          Somos dos estudiantes de Uninorte. Tu aporte nos ayuda a crear más herramientas y
          proyectos para nuestra comunidad universitaria.
        </p>
      </div>

      <p className="donation-voluntary">
        <strong>La donación es voluntaria.</strong> No es un requisito para usar Malla ni para ver
        tu plan.
      </p>
      <button
        type="button"
        className="primary"
        id="skipDonation"
        onClick={onContinueWithoutDonating}
      >
        Continuar sin donar
      </button>

      <div className="donation-ideas">
        <h3>¿Tienes una idea para un nuevo proyecto?</h3>
        <p>Cuéntanos qué herramienta te gustaría tener en la universidad. Escríbenos:</p>
        <a
          href={`mailto:${DONATION_CONFIG.contactEmail}?subject=Idea%20para%20un%20proyecto`}
        >
          {DONATION_CONFIG.contactEmail}
        </a>
      </div>

      <div className="donation-payment">
        <p className="donation-label">Aporte sugerido</p>
        <p className="donation-amount">
          $20.000 <small>COP</small>
        </p>
        <p>Escanea el QR desde tu aplicación bancaria. El monto es fijo: $20.000.</p>
        <img
          id="donationQR"
          className="donation-qr"
          alt="QR Bre-B de aporte fijo de $20.000 COP"
          src={DONATION_CONFIG.qrUrl}
        />
        <button type="button" id="saveDonationQR" onClick={handleSaveQr}>
          Guardar QR
        </button>

        <p style={{ marginTop: '14px' }}>
          ¿Prefieres donar otro valor? Transfiérelo por Bre-B a esta llave:
        </p>
        <div className="donation-key">
          <strong ref={keyRef} id="donationKey">
            {DONATION_CONFIG.brebKey}
          </strong>
          <button type="button" id="copyDonationKey" onClick={handleCopyKey}>
            Copiar llave
          </button>
        </div>
        <small id="copyDonationStatus" role="status">
          {copyStatus}
        </small>
        <p className="donation-note">Verifica el titular antes de confirmar la transferencia.</p>
      </div>

      <div className="author-pair">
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

      <div className="next-action">
        <button
          className="primary"
          id="seeResults"
          type="button"
          onClick={onContinueWithoutDonating}
        >
          Ver mi plan
        </button>
      </div>
    </section>
  );
}
