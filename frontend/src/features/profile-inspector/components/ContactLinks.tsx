import { ExternalLink, Mail } from 'lucide-react';
import type { FullProfile } from '../../../lib/models';

export function ContactLinks({ data }: { data: FullProfile }) {
  const email = data.primaryEmail;
  const links = [{ network: 'LinkedIn', url: data.linkedinUrl }, ...(data.socialProfiles ?? [])].filter(
    (link, i, all) =>
      link.url && /^https?:\/\//i.test(link.url) && all.findIndex((other) => other.url === link.url) === i,
  );
  if (!links.length && !email) return null;
  return (
    <section>
      <h3>Contact &amp; Social Profiles</h3>
      <div className="contacts">
        {email && (
          <a href={'mailto:' + encodeURIComponent(email).replace('%40', '@')}>
            <Mail size={15} aria-hidden="true" />
            {email}
          </a>
        )}
        {links.map((link) => (
          <a target="_blank" rel="noopener noreferrer" key={link.url} href={link.url}>
            {link.network || 'Website'}
            <ExternalLink size={14} aria-hidden="true" />
          </a>
        ))}
      </div>
    </section>
  );
}
