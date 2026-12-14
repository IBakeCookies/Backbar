/** The origin every absolute address is built on: the production address when set, so a preview never claims to be canonical. */
export const getSiteOrigin = (siteUrl: string | undefined, requestOrigin: string) =>
	(siteUrl || requestOrigin).replace(/\/$/, '');
