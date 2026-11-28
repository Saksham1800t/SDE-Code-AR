import { BRAND_NAME, HOME_DESCRIPTION, SITE_ORIGIN } from '../config/constants'
import { QUESTIONS } from './content'

/** What search engines are told about the front page, in schema.org's terms. */
export function structuredData() {
  const home = `${SITE_ORIGIN}/`
  const organization = { '@id': `${home}#organization` }
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        ...organization,
        name: BRAND_NAME,
        url: home,
        logo: `${SITE_ORIGIN}/icon.png`,
      },
      { '@type': 'WebSite', name: BRAND_NAME, url: home, publisher: organization },
      {
        '@type': 'Service',
        name: BRAND_NAME,
        description: HOME_DESCRIPTION,
        serviceType: 'Augmented reality website viewing',
        provider: organization,
      },
      {
        '@type': 'FAQPage',
        mainEntity: QUESTIONS.map(([question, answer]) => ({
          '@type': 'Question',
          name: question,
          acceptedAnswer: { '@type': 'Answer', text: answer },
        })),
      },
    ],
  }
}
