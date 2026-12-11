interface WelcomeScreenProps {
  onBegin: () => void;
}

export function WelcomeScreen({ onBegin }: WelcomeScreenProps) {
  return (
    <div className="hero" id="welcome">
      <div aria-hidden="true" className="home-mark">
        <i />
        <i />
        <i />
        <i />
        <i />
        <i />
        <i />
        <i />
        <i />
      </div>
      <h1>Organiza tu carrera.</h1>
      <p>Encuentra qué materias cursar y cuánto podrías ahorrar en extracréditos.</p>
      <button type="button" className="primary" id="begin" onClick={onBegin}>
        Empezar
      </button>
    </div>
  );
}
