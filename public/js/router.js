/**
 * Client-side routing table, path normalization, and dynamic SEO / JSON-LD updates.
 */

export const ROUTES = {
  dashboard: {
    title: 'Home',
    subtitle: 'Create & share across formats with your community.',
    route: '/',
    seoTitle: 'MediaHub Pro \u2014 Creator Publishing & Social Platform',
    seoDescription:
      'MediaHub Pro is a modern creator publishing and social media studio for sharing posts, blogs, photos, videos, voice recordings, and YouTube embeds.',
  },
  updates: {
    title: 'Updates',
    subtitle: 'Latest announcements, releases, and site news.',
    route: '/updates',
    seoTitle: 'Updates \u2014 MediaHub Pro',
    seoDescription: 'Read the latest announcements and updates on MediaHub Pro.',
  },
  articles: {
    title: 'Articles',
    subtitle: 'Curated long-form blogs, essays, and editorial stories.',
    route: '/articles',
    seoTitle: 'Articles \u2014 MediaHub Pro',
    seoDescription: 'Read curated long-form articles and editorial stories on MediaHub Pro.',
  },
  blog: {
    title: 'Blog',
    subtitle: 'Latest blog posts and community dispatches.',
    route: '/blog',
    seoTitle: 'Blog \u2014 MediaHub Pro',
    seoDescription: 'Explore creator blog posts and dispatches on MediaHub Pro.',
  },
  photos: {
    title: 'Photos',
    subtitle: 'Visual essays and photography from the community.',
    route: '/photos',
    seoTitle: 'Photo Gallery \u2014 MediaHub Pro',
    seoDescription: 'Browse photography and visual stories published on MediaHub Pro.',
  },
  videos: {
    title: 'Videos',
    subtitle: 'Original video uploads and curated YouTube commentary.',
    route: '/videos',
    seoTitle: 'Videos \u2014 MediaHub Pro',
    seoDescription: 'Watch creator videos and YouTube embeds on MediaHub Pro.',
  },
  audio: {
    title: 'Audio',
    subtitle: 'Podcasts, voice notes, and sound recordings.',
    route: '/audio',
    seoTitle: 'Audio & Podcasts \u2014 MediaHub Pro',
    seoDescription: 'Listen to podcasts and voice recordings on MediaHub Pro.',
  },
  explore: {
    title: 'Explore',
    subtitle: 'Trending public posts ranked by community appreciation.',
    route: '/explore',
    seoTitle: 'Explore \u2014 MediaHub Pro',
    seoDescription: 'Discover trending public posts ranked by community appreciation.',
  },
  search: {
    title: 'Search',
    subtitle: 'Find articles, media, tags, and creators across MediaHub Pro.',
    route: '/search',
    seoTitle: 'Search \u2014 MediaHub Pro',
    seoDescription: 'Search posts, articles, categories, tags, and creators on MediaHub Pro.',
  },
  mine: {
    title: 'My Posts',
    subtitle: 'Manage your published posts, private items, and drafts.',
    route: '/my-posts',
    seoTitle: 'My Posts \u2014 MediaHub Pro',
    seoDescription: 'Manage your published posts, private posts, and drafts.',
  },
  bookmarks: {
    title: 'Bookmarks',
    subtitle: 'Posts you have saved for quick reference.',
    route: '/bookmarks',
    seoTitle: 'Bookmarks \u2014 MediaHub Pro',
    seoDescription: 'View your saved bookmarks on MediaHub Pro.',
  },
  notifications: {
    title: 'Notifications',
    subtitle: 'Activity on your posts and community interactions.',
    route: '/notifications',
    seoTitle: 'Notifications \u2014 MediaHub Pro',
    seoDescription: 'Stay updated on likes and comments on your posts.',
  },
  settings: {
    title: 'Settings',
    subtitle: 'Manage your profile, password, and appearance.',
    route: '/settings',
    seoTitle: 'Settings \u2014 MediaHub Pro',
    seoDescription: 'Manage your MediaHub Pro profile, password, and theme.',
  },
  admin: {
    title: 'Admin Console',
    subtitle: 'Platform overview, moderation reports, and user management.',
    route: '/admin',
    seoTitle: 'Admin Console \u2014 MediaHub Pro',
    seoDescription: 'MediaHub Pro moderation and administration console.',
  },
  about: {
    title: 'About MediaHub Pro',
    subtitle: 'Editorial mission, platform craft, and publishing architecture.',
    route: '/about',
    seoTitle: 'About \u2014 MediaHub Pro',
    seoDescription: 'Learn about MediaHub Pro editorial mission, platform craft, and architecture.',
  },
  contact: {
    title: 'Contact',
    subtitle: 'Reach out to our editorial and engineering team.',
    route: '/contact',
    seoTitle: 'Contact \u2014 MediaHub Pro',
    seoDescription: 'Contact the MediaHub Pro team with questions, pitches, or feedback.',
  },
  privacy: {
    title: 'Privacy Policy',
    subtitle: 'How we handle your account data, media, and draft privacy.',
    route: '/privacy',
    seoTitle: 'Privacy Policy \u2014 MediaHub Pro',
    seoDescription: 'Read the MediaHub Pro privacy policy.',
  },
  terms: {
    title: 'Terms of Service',
    subtitle: 'Creator ownership and community publishing guidelines.',
    route: '/terms',
    seoTitle: 'Terms of Service \u2014 MediaHub Pro',
    seoDescription: 'Read the MediaHub Pro terms of service.',
  },
  post: {
    title: 'Article',
    subtitle: 'Focused reading view and related stories.',
    route: '/post',
    seoTitle: 'Post \u2014 MediaHub Pro',
    seoDescription: 'Read this post on MediaHub Pro.',
  },
  notfound: {
    title: '404 \u2014 Not Found',
    subtitle: 'The requested page could not be found.',
    route: '/404',
    seoTitle: 'Page Not Found \u2014 MediaHub Pro',
    seoDescription: 'The requested page could not be found on MediaHub Pro.',
  },
};

export const ROUTE_TO_VIEW = Object.fromEntries(
  Object.entries(ROUTES)
    .filter(([view]) => view !== 'post' && view !== 'notfound')
    .map(([view, meta]) => [meta.route, view]),
);

export const FEED_VIEWS = new Set([
  'dashboard',
  'articles',
  'blog',
  'photos',
  'videos',
  'audio',
  'explore',
  'search',
  'mine',
  'bookmarks',
]);

export function normalizePath(pathname) {
  let path = String(pathname || '/').trim();
  if (!path.startsWith('/')) {
    path = `/${path}`;
  }
  if (path.length > 1 && path.endsWith('/')) {
    path = path.slice(0, -1);
  }
  return path || '/';
}

export function resolveRoute(rawPath) {
  const url = new URL(rawPath || '/', window.location.origin);
  const pathname = normalizePath(url.pathname);
  const postMatch = pathname.match(/^\/post\/(\d+)$/);
  if (postMatch) {
    return { view: 'post', postId: Number(postMatch[1]), path: pathname, query: url.searchParams };
  }
  if (pathname === '/owner-login') {
    return { view: 'dashboard', postId: null, path: '/', query: url.searchParams, openOwnerLogin: true };
  }
  const mapped = ROUTE_TO_VIEW[pathname];
  if (mapped) {
    return { view: mapped, postId: null, path: pathname, query: url.searchParams };
  }
  return { view: 'notfound', postId: null, path: pathname, query: url.searchParams };
}

export function updateSEO(meta = {}) {
  const { title, description, path, schemaType, author, datePublished } = meta;
  if (title) {
    document.title = title;
  }

  const metaDescription = document.querySelector('meta[name="description"]');
  if (metaDescription && description) {
    metaDescription.setAttribute('content', description);
  }

  const cleanPath = normalizePath(path || '/');
  const fullUrl = `${window.location.origin}${cleanPath}`;

  const canonicalLink = document.getElementById('canonical-link');
  if (canonicalLink) {
    canonicalLink.setAttribute('href', fullUrl);
  }

  const jsonLdEl = document.getElementById('jsonld-schema');
  if (jsonLdEl) {
    const schema =
      schemaType === 'Article'
        ? {
            '@context': 'https://schema.org',
            '@type': 'Article',
            headline: title || 'MediaHub Pro',
            description: description || '',
            url: fullUrl,
            ...(author ? { author: { '@type': 'Person', name: author } } : {}),
            ...(datePublished ? { datePublished } : {}),
          }
        : {
            '@context': 'https://schema.org',
            '@type': 'WebSite',
            name: 'MediaHub Pro',
            url: fullUrl,
            description:
              description ||
              'MediaHub Pro is a modern creator publishing and social media studio for sharing posts, blogs, photos, videos, voice recordings, and YouTube embeds.',
            potentialAction: {
              '@type': 'SearchAction',
              target: `${window.location.origin}/search?q={search_term_string}`,
              'query-input': 'required name=search_term_string',
            },
          };
    jsonLdEl.textContent = JSON.stringify(schema);
  }
}
