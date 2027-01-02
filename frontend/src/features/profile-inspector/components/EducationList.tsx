import { GraduationCap } from 'lucide-react';
import type { FullProfile } from '../../../lib/models';

export function EducationList({ data }: { data: FullProfile }) {
  return (
    <>
      {!!data.education?.length && (
        <section>
          <h3>
            <GraduationCap size={18} aria-hidden="true" />
            Education
          </h3>
          {data.education.map((edu) => (
            <div key={[edu.schoolName, edu.startDate, edu.endDate].join('/')} className="school">
              <div className="period">
                <h4>{edu.schoolName}</h4>
                <span>{[edu.startDate, edu.endDate].filter(Boolean).join(' – ')}</span>
              </div>
              <div>{[edu.degrees?.join(', '), edu.majors?.join(', ')].filter(Boolean).join(' in ')}</div>
              {edu.gpa && <p>GPA {edu.gpa}</p>}
              {edu.summary && <p>{edu.summary}</p>}
            </div>
          ))}
        </section>
      )}
      {!!data.languages?.length && (
        <section>
          <h3>Languages</h3>
          <p>{data.languages.join(', ')}</p>
        </section>
      )}
      {!!data.certifications?.length && (
        <section>
          <h3>Certifications</h3>
          <p>{data.certifications.join(', ')}</p>
        </section>
      )}
    </>
  );
}
