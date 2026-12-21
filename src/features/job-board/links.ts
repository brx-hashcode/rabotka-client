/** The board's addresses: English, the company's careers slug and the offer's reference. */
export const boardOfferPath = (slug: string, reference: string) =>
  `/job-board/${encodeURIComponent(slug)}/${encodeURIComponent(reference)}`;

/** The same offer on the business's own careers page: the canonical address. */
export const careersOfferUrl = (slug: string, reference: string) =>
  `https://business.rabotka.work/careers/${encodeURIComponent(slug)}/${encodeURIComponent(reference)}`;
