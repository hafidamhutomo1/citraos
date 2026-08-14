export interface SiteConfig {
    name: string;
    tagline: string;
    description: string;
    url: string;
}

export const siteConfig: SiteConfig = {
    name: 'CitraOS',
    tagline: 'One Platform. Every School Activity.',
    description: 'Enterprise School Management Platform modern untuk institusi pendidikan.',
    url: process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
};