import '@fontsource-variable/inter';
import '@fontsource/roboto-mono/400.css';
import logoMark from './assets/logo-mark.svg';
import { VAULT_PATH } from './lib/routes';
import './landing.css';

const REPO_URL = 'https://github.com/lukafortun/jobist';

/** Store page of the browser extension. null until it is published: the buttons then point to its description. */
const EXTENSION_URL = null as string | null;
const extensionHref = EXTENSION_URL ?? '#extension';

const FEATURES = [
  {
    id: undefined,
    title: 'Une seule liste',
    text: "Toutes les candidatures, avec leur statut, leur salaire et leurs remarques, depuis le premier signet jusqu'à l'offre signée.",
  },
  {
    id: 'extension',
    title: "Depuis n'importe quel site",
    text: "L'extension de navigateur permet d'enregistrer une offre d'emploi en un clic et vous indique si vous avez déjà postulé.",
  },
  {
    id: undefined,
    title: 'Vos données sécurisées',
    text: "Chiffrées dans votre navigateur à l'aide d'une clé dérivée de votre mot de passe. Le serveur stocke vos données, mais ne peut pas les lire.",
  },
];

const INSTALL = [
  `git clone ${REPO_URL}`,
  'cd jobist/deploy/compose && cp .env.example .env',
  'docker compose up -d',
];

export function Landing() {
  return (
    <div className="landing" lang="fr">
      <header className="lp-nav">
        <a href="/" className="lp-logo">
          <img src={logoMark} alt="" width={36} height={36} />
          Jobist
        </a>
        <nav className="lp-links" aria-label="Principale">
          <a href="#fonctionnalites">Fonctionnalités</a>
          <a href="#auto-hebergement">Auto-hébergement</a>
          <a href={extensionHref}>Extension</a>
        </nav>
        <a href={VAULT_PATH} className="lp-button">
          Ouvrir le coffre
        </a>
      </header>

      <main>
        <section className="lp-hero">
          <h1>Suivez votre recherche d’emploi, sans prise de tête.</h1>
          <p className="lp-lead">
            Ajoutez une annonce en un clic depuis HelloWork, LinkedIn ou Welcome to the Jungle, puis suivez chaque
            candidature de l’envoi à la réponse.
          </p>
          <div className="lp-cta">
            <a href={VAULT_PATH} className="lp-button">
              Ouvrir le coffre
            </a>
            <a href={extensionHref} className="lp-button lp-button-secondary">
              Obtenir l’extension
            </a>
          </div>
        </section>

        <section id="fonctionnalites" className="lp-features">
          <h2>Tout ce qu’il faut, rien de superflu</h2>
          <div className="lp-cards">
            {FEATURES.map((feature, i) => (
              <article key={feature.title} id={feature.id} className="lp-card">
                <span className="lp-card-badge" aria-hidden="true">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <h3>{feature.title}</h3>
                <p>{feature.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="auto-hebergement" className="lp-selfhost">
          <div className="lp-banner">
            <div className="lp-banner-text">
              <h2>Votre instance pour plus de souveraineté</h2>
              <p>
                Une image Docker, quelques variables d’environnement, et votre suivi tourne sur votre serveur, votre
                cluster ou un petit VPS.
              </p>
            </div>
            <pre className="lp-terminal" aria-label="Installation">
              {INSTALL.map((command) => (
                <code key={command}>$ {command}</code>
              ))}
            </pre>
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <span>Jobist · Open source</span>
        <span>
          <a href={REPO_URL}>GitHub</a> · <a href={`${REPO_URL}#readme`}>Documentation</a>
        </span>
      </footer>
    </div>
  );
}
