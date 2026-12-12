import { Modal } from '../../components/UI';
import Icon from '../../components/Icon';
import { termsFor } from '../../../core/data/terms';
import { getLanguage } from '../../../core/i18n';

// İstifadə şərtləri və məxfilik siyasəti (qeydiyyatda və Profil → Kömək bölməsində açılır).
export default function TermsModal({ onClose }) {
  const terms = termsFor(getLanguage());
  return (
    <Modal title={terms.title} onClose={onClose} wide>
      <article className="terms">
        <p className="muted small">{terms.updated}</p>
        {terms.sections.map((section) => (
          <section key={section.title}>
            <h3>{section.title}</h3>
            {section.body.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </section>
        ))}
        <p className="terms-draft">
          <Icon name="alert-circle" size={15} /> {terms.draft}
        </p>
      </article>
    </Modal>
  );
}
