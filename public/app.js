(() => {
  'use strict';

  const THEME_STORAGE_KEY = 'mh_theme';
  const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
  const YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;

  const VIEW_META = {
    dashboard: {
      title: 'Home',
      subtitle: 'Create & share across formats with your community.',
      route: '/',
      seoTitle: 'MediaHub Pro — Creator Publishing & Social Platform',
      seoDescription: 'MediaHub Pro is a modern creator publishing and social media studio for sharing posts, blogs, photos, videos, voice recordings, and YouTube embeds.',
    },
    articles: {
      title: 'Articles',
      subtitle: 'Curated long-form blogs, essays, and editorial stories.',
      route: '/articles',
      seoTitle: 'Articles — MediaHub Pro',
      seoDescription: 'Read curated long-form articles and editorial stories on MediaHub Pro.',
    },
    blog: {
      title: 'Blog',
      subtitle: 'Latest blog posts and community dispatches.',
      route: '/blog',
      seoTitle: 'Blog — MediaHub Pro',
      seoDescription: 'Explore creator blog posts and dispatches on MediaHub Pro.',
    },
    photos: {
      title: 'Photos',
      subtitle: 'Visual essays and photography from the community.',
      route: '/photos',
      seoTitle: 'Photo Gallery — MediaHub Pro',
      seoDescription: 'Browse photography and visual stories published on MediaHub Pro.',
    },
    videos: {
      title: 'Videos',
      subtitle: 'Original video uploads and curated YouTube commentary.',
      route: '/videos',
      seoTitle: 'Videos — MediaHub Pro',
      seoDescription: 'Watch creator videos and YouTube embeds on MediaHub Pro.',
    },
    audio: {
      title: 'Audio',
      subtitle: 'Podcasts, voice notes, and sound recordings.',
      route: '/audio',
      seoTitle: 'Audio & Podcasts — MediaHub Pro',
      seoDescription: 'Listen to podcasts and voice recordings on MediaHub Pro.',
    },
    explore: {
      title: 'Explore',
      subtitle: 'Trending public posts ranked by community appreciation.',
      route: '/explore',
      seoTitle: 'Explore — MediaHub Pro',
      seoDescription: 'Discover trending public posts ranked by community appreciation.',
    },
    search: {
      title: 'Search',
      subtitle: 'Find articles, media, tags, and creators across MediaHub Pro.',
      route: '/search',
      seoTitle: 'Search — MediaHub Pro',
      seoDescription: 'Search posts, articles, categories, tags, and creators on MediaHub Pro.',
    },
    mine: {
      title: 'My Posts',
      subtitle: 'Manage your published posts, private items, and drafts.',
      route: '/my-posts',
      seoTitle: 'My Posts — MediaHub Pro',
      seoDescription: 'Manage your published posts, private posts, and drafts.',
    },
    bookmarks: {
      title: 'Bookmarks',
      subtitle: 'Posts you have saved for quick reference.',
      route: '/bookmarks',
      seoTitle: 'Bookmarks — MediaHub Pro',
      seoDescription: 'View your saved bookmarks on MediaHub Pro.',
    },
    notifications: {
      title: 'Notifications',
      subtitle: 'Activity on your posts and community interactions.',
      route: '/notifications',
      seoTitle: 'Notifications — MediaHub Pro',
      seoDescription: 'Stay updated on likes and comments on your posts.',
    },
    settings: {
      title: 'Settings',
      subtitle: 'Manage your profile, password, and appearance.',
      route: '/settings',
      seoTitle: 'Settings — MediaHub Pro',
      seoDescription: 'Manage your MediaHub Pro profile, password, and theme.',
    },
    admin: {
      title: 'Admin Console',
      subtitle: 'Platform overview, moderation reports, and user management.',
      route: '/admin',
      seoTitle: 'Admin Console — MediaHub Pro',
      seoDescription: 'MediaHub Pro moderation and administration console.',
    },
    about: {
      title: 'About MediaHub Pro',
      subtitle: 'Editorial mission, platform craft, and publishing architecture.',
      route: '/about',
      seoTitle: 'About — MediaHub Pro',
      seoDescription: 'Learn about MediaHub Pro editorial mission, platform craft, and architecture.',
    },
    contact: {
      title: 'Contact',
      subtitle: 'Reach out to our editorial and engineering team.',
      route: '/contact',
      seoTitle: 'Contact — MediaHub Pro',
      seoDescription: 'Contact the MediaHub Pro team with questions, pitches, or feedback.',
    },
    privacy: {
      title: 'Privacy Policy',
      subtitle: 'How we handle your account data, media, and draft privacy.',
      route: '/privacy',
      seoTitle: 'Privacy Policy — MediaHub Pro',
      seoDescription: 'Read the MediaHub Pro privacy policy.',
    },
    terms: {
      title: 'Terms of Service',
      subtitle: 'Creator ownership and community publishing guidelines.',
      route: '/terms',
      seoTitle: 'Terms of Service — MediaHub Pro',
      seoDescription: 'Read the MediaHub Pro terms of service.',
    },
    post: {
      title: 'Article',
      subtitle: 'Focused reading view and related stories.',
      route: '/post',
      seoTitle: 'Post — MediaHub Pro',
      seoDescription: 'Read this post on MediaHub Pro.',
    },
    notfound: {
      title: '404 — Not Found',
      subtitle: 'The requested page could not be found.',
      route: '/404',
      seoTitle: 'Page Not Found — MediaHub Pro',
      seoDescription: 'The requested page could not be found on MediaHub Pro.',
    },
  };

  const ROUTE_TO_VIEW = {
    '/': 'dashboard',
    '/articles': 'articles',
    '/blog': 'blog',
    '/photos': 'photos',
    '/videos': 'videos',
    '/audio': 'audio',
    '/explore': 'explore',
    '/search': 'search',
    '/my-posts': 'mine',
    '/bookmarks': 'bookmarks',
    '/notifications': 'notifications',
    '/settings': 'settings',
    '/admin': 'admin',
    '/about': 'about',
    '/contact': 'contact',
    '/privacy': 'privacy',
    '/terms': 'terms',
  };

  const FEED_VIEWS = new Set([
    'dashboard', 'articles', 'blog', 'photos', 'videos', 'audio', 'explore', 'search', 'mine', 'bookmarks',
  ]);

  const state = {
    theme: 'dark',
    user: null,
    view: 'dashboard',
    mode: 'message',
    filter: '',
    search: '',
    posts: [],
    notifications: [],
    unreadCount: 0,
    files: {
      photo: null,
      video: null,
      audio: null,
    },
    objectUrls: {
      photo: null,
      video: null,
      audio: null,
    },
    youtube: {
      url: '',
      video_id: '',
      title: '',
      author: '',
      thumbnail: '',
      embed_url: '',
    },
    recorder: {
      instance: null,
      stream: null,
      chunks: [],
      timerId: null,
      seconds: 0,
    },
    reportTargetPostId: null,
    singlePostId: null,
    isSubmitting: false,
    deepLinkHandled: false,
  };

  // --- DOM References ---
  const el = {
    canonicalLink: document.getElementById('canonical-link'),
    metaDescription: document.querySelector('meta[name="description"]'),
    sidebarThemeBtn: document.getElementById('sidebar-theme-btn'),
    mobileThemeBtn: document.getElementById('mobile-theme-btn'),
    mobileAuthBtn: document.getElementById('mobile-auth-btn'),
    mobileMenuToggle: document.getElementById('mobile-menu-toggle'),
    mobileDrawer: document.getElementById('mobile-drawer'),
    mobileDrawerAdmin: document.getElementById('mobile-drawer-admin'),
    mobileDrawerLinks: document.querySelectorAll('.mobile-drawer-link'),
    navItems: document.querySelectorAll('.nav-item'),
    mobileNavBtns: document.querySelectorAll('.mobile-nav-btn'),
    navAdminBtn: document.getElementById('nav-admin-btn'),
    navNotifBadge: document.getElementById('nav-notif-badge'),

    accountSignedOut: document.getElementById('account-signed-out'),
    accountSignedIn: document.getElementById('account-signed-in'),
    openAuthBtn: document.getElementById('open-auth-btn'),
    signoutBtn: document.getElementById('signout-btn'),
    accountAvatar: document.getElementById('account-avatar'),
    accountDisplayName: document.getElementById('account-display-name'),
    accountRoleBadge: document.getElementById('account-role-badge'),
    accountUsername: document.getElementById('account-username'),

    viewTitle: document.getElementById('view-title'),
    viewSubtitle: document.getElementById('view-subtitle'),
    viewHeaderActions: document.getElementById('view-header-actions'),
    homeHero: document.getElementById('home-hero'),

    composerSection: document.getElementById('composer-section'),
    composerGuestBanner: document.getElementById('composer-guest-banner'),
    composerSigninBtn: document.getElementById('composer-signin-btn'),
    composerForm: document.getElementById('composer-form'),
    composerVisibility: document.getElementById('composer-visibility'),
    composerCategory: document.getElementById('composer-category'),
    composerStatus: document.getElementById('composer-status'),
    composerTags: document.getElementById('composer-tags'),
    composerDescription: document.getElementById('composer-description'),
    composerAltTextGroup: document.getElementById('composer-alt-text-group'),
    composerAltText: document.getElementById('composer-alt-text'),
    composerError: document.getElementById('composer-error'),
    postSubmitBtn: document.getElementById('post-submit-btn'),
    modeTabs: document.querySelectorAll('.mode-tab'),
    modePanels: document.querySelectorAll('.mode-panel'),

    messageInput: document.getElementById('message-input'),
    blogTitleInput: document.getElementById('blog-title-input'),
    blogContentInput: document.getElementById('blog-content-input'),

    photoDropzone: document.getElementById('photo-dropzone'),
    photoFileInput: document.getElementById('photo-file-input'),
    photoPreviewWrap: document.getElementById('photo-preview-wrap'),
    photoPreview: document.getElementById('photo-preview'),
    photoClearBtn: document.getElementById('photo-clear-btn'),
    photoCaptionInput: document.getElementById('photo-caption-input'),

    videoDropzone: document.getElementById('video-dropzone'),
    videoFileInput: document.getElementById('video-file-input'),
    videoPreviewWrap: document.getElementById('video-preview-wrap'),
    videoPreview: document.getElementById('video-preview'),
    videoClearBtn: document.getElementById('video-clear-btn'),
    videoCaptionInput: document.getElementById('video-caption-input'),

    audioPickBtn: document.getElementById('audio-pick-btn'),
    audioFileInput: document.getElementById('audio-file-input'),
    audioRecordBtn: document.getElementById('audio-record-btn'),
    audioRecordDot: document.getElementById('audio-record-dot'),
    audioRecordLabel: document.getElementById('audio-record-label'),
    audioRecordingStatus: document.getElementById('audio-recording-status'),
    audioRecordingTimer: document.getElementById('audio-recording-timer'),
    audioPreviewWrap: document.getElementById('audio-preview-wrap'),
    audioPreview: document.getElementById('audio-preview'),
    audioFileName: document.getElementById('audio-file-name'),
    audioClearBtn: document.getElementById('audio-clear-btn'),
    audioCaptionInput: document.getElementById('audio-caption-input'),

    youtubeUrlInput: document.getElementById('youtube-url-input'),
    youtubeStatus: document.getElementById('youtube-status'),
    youtubePreviewCard: document.getElementById('youtube-preview-card'),
    ytPreviewThumb: document.getElementById('yt-preview-thumb'),
    ytPreviewTitle: document.getElementById('yt-preview-title'),
    ytPreviewChannel: document.getElementById('yt-preview-channel'),
    ytPreviewIframe: document.getElementById('yt-preview-iframe'),
    youtubeCaptionInput: document.getElementById('youtube-caption-input'),

    feedControls: document.getElementById('feed-controls'),
    feedSearchInput: document.getElementById('feed-search-input'),
    filterPillsWrap: document.querySelector('.filter-pills'),
    filterPills: document.querySelectorAll('.filter-pill'),
    feedSection: document.getElementById('feed-section'),
    feedList: document.getElementById('feed-list'),
    feedEmpty: document.getElementById('feed-empty'),
    feedEmptyDesc: document.getElementById('feed-empty-desc'),

    singlePostSection: document.getElementById('single-post-section'),
    singlePostContainer: document.getElementById('single-post-container'),
    relatedArticlesSection: document.getElementById('related-articles-section'),
    relatedPostsList: document.getElementById('related-posts-list'),

    aboutSection: document.getElementById('about-section'),
    contactSection: document.getElementById('contact-section'),
    contactForm: document.getElementById('contact-form'),
    contactName: document.getElementById('contact-name'),
    contactEmail: document.getElementById('contact-email'),
    contactSubject: document.getElementById('contact-subject'),
    contactMessage: document.getElementById('contact-message'),
    contactStatus: document.getElementById('contact-status'),
    contactSubmitBtn: document.getElementById('contact-submit-btn'),
    privacySection: document.getElementById('privacy-section'),
    termsSection: document.getElementById('terms-section'),
    notFoundSection: document.getElementById('not-found-section'),

    notificationsSection: document.getElementById('notifications-section'),
    notificationsList: document.getElementById('notifications-list'),
    notificationsEmpty: document.getElementById('notifications-empty'),

    settingsSection: document.getElementById('settings-section'),
    settingsAuthGate: document.getElementById('settings-auth-gate'),
    settingsSigninBtn: document.getElementById('settings-signin-btn'),
    settingsForms: document.getElementById('settings-forms'),
    profileForm: document.getElementById('profile-form'),
    profileDisplayName: document.getElementById('profile-display-name'),
    profileBio: document.getElementById('profile-bio'),
    profileAvatarColor: document.getElementById('profile-avatar-color'),
    profileColorHex: document.getElementById('profile-color-hex'),
    profileStatus: document.getElementById('profile-status'),
    passwordForm: document.getElementById('password-form'),
    currentPassword: document.getElementById('current-password'),
    newPassword: document.getElementById('new-password'),
    passwordStatus: document.getElementById('password-status'),
    themeChoiceBtns: document.querySelectorAll('.theme-choice-btn'),

    adminSection: document.getElementById('admin-section'),
    adminOverviewCards: document.getElementById('admin-overview-cards'),
    adminRefreshBtn: document.getElementById('admin-refresh-btn'),
    adminReportsTbody: document.getElementById('admin-reports-tbody'),
    adminReportsEmpty: document.getElementById('admin-reports-empty'),
    adminUsersTbody: document.getElementById('admin-users-tbody'),

    statsTotalBadge: document.getElementById('stats-total-badge'),
    statEls: {
      message: document.getElementById('stat-message'),
      blog: document.getElementById('stat-blog'),
      photo: document.getElementById('stat-photo'),
      video: document.getElementById('stat-video'),
      audio: document.getElementById('stat-audio'),
      youtube: document.getElementById('stat-youtube'),
    },

    authModal: document.getElementById('auth-modal'),
    authModalClose: document.getElementById('auth-modal-close'),
    authTabs: document.querySelectorAll('.auth-tab'),
    loginForm: document.getElementById('login-form'),
    loginIdentifier: document.getElementById('login-identifier'),
    loginPassword: document.getElementById('login-password'),
    loginError: document.getElementById('login-error'),
    registerForm: document.getElementById('register-form'),
    regUsername: document.getElementById('reg-username'),
    regDisplayName: document.getElementById('reg-display-name'),
    regEmail: document.getElementById('reg-email'),
    regPassword: document.getElementById('reg-password'),
    registerError: document.getElementById('register-error'),

    reportModal: document.getElementById('report-modal'),
    reportModalClose: document.getElementById('report-modal-close'),
    reportCancelBtn: document.getElementById('report-cancel-btn'),
    reportForm: document.getElementById('report-form'),
    reportReason: document.getElementById('report-reason'),
    reportError: document.getElementById('report-error'),

    toastContainer: document.getElementById('toast-container'),
  };

  // --- Utilities ---

  function sanitizeHexColor(color) {
    return HEX_COLOR_RE.test(String(color || '')) ? color : '#6366f1';
  }

  function sanitizeMediaUrl(url) {
    const raw = String(url || '').trim();
    if (raw.startsWith('/uploads/')) return raw;
    if (raw.startsWith('blob:')) return raw;
    return '';
  }

  function sanitizeYoutubeId(id) {
    const raw = String(id || '').trim();
    return YT_ID_RE.test(raw) ? raw : '';
  }

  function formatTimestamp(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  function formatSeconds(sec) {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  }

  function showToast(message, kind = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast${kind === 'error' ? ' is-error' : kind === 'success' ? ' is-success' : ''}`;
    toast.textContent = message;
    el.toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 3600);
  }

  async function apiFetch(url, options = {}) {
    const opts = {
      credentials: 'same-origin',
      ...options,
    };
    const res = await fetch(url, opts);
    let data = {};
    try {
      data = await res.json();
    } catch {
      data = {};
    }
    if (!res.ok) {
      const err = new Error(data.error || `Request failed (${res.status})`);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  function createSvgIcon(paths, size = 16) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', String(size));
    svg.setAttribute('height', String(size));
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    for (const d of paths) {
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      p.setAttribute('d', d);
      svg.appendChild(p);
    }
    return svg;
  }

  // --- Theme System ---

  function renderThemeIcons() {
    const sunPaths = [
      'M12 1v2', 'M12 21v2', 'M4.22 4.22l1.42 1.42', 'M18.36 18.36l1.42 1.42',
      'M1 12h2', 'M21 12h2', 'M4.22 19.78l1.42-1.42', 'M18.36 5.64l1.42-1.42',
      'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z',
    ];
    const moonPaths = ['M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z'];
    const slots = document.querySelectorAll('.theme-icon-slot');
    for (const slot of slots) {
      slot.replaceChildren(createSvgIcon(state.theme === 'dark' ? sunPaths : moonPaths, 17));
    }
  }

  function applyTheme(theme) {
    state.theme = theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', state.theme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, state.theme);
    } catch {
      // Ignore storage errors
    }
    renderThemeIcons();
    for (const btn of el.themeChoiceBtns) {
      btn.classList.toggle('active', btn.dataset.setTheme === state.theme);
    }
  }

  function initTheme() {
    let saved = 'dark';
    try {
      saved = localStorage.getItem(THEME_STORAGE_KEY) || 'dark';
    } catch {
      saved = 'dark';
    }
    applyTheme(saved);
  }

  function toggleTheme() {
    applyTheme(state.theme === 'dark' ? 'light' : 'dark');
  }

  // --- Auth UI ---

  function updateAuthUI() {
    const user = state.user;
    if (user) {
      el.accountSignedOut.classList.add('hidden');
      el.accountSignedIn.classList.remove('hidden');
      el.accountDisplayName.textContent = user.display_name || user.username;
      el.accountUsername.textContent = `@${user.username}`;
      el.accountAvatar.textContent = (user.display_name || user.username || 'U').slice(0, 1).toUpperCase();
      el.accountAvatar.style.backgroundColor = sanitizeHexColor(user.avatar_color);
      el.accountRoleBadge.classList.toggle('hidden', user.role !== 'admin');
      el.accountRoleBadge.textContent = user.role;
      el.navAdminBtn.classList.toggle('hidden', user.role !== 'admin');
      if (el.mobileDrawerAdmin) {
        el.mobileDrawerAdmin.classList.toggle('hidden', user.role !== 'admin');
      }

      el.mobileAuthBtn.textContent = `@${user.username}`;
      el.composerGuestBanner.classList.add('hidden');
      el.composerForm.classList.remove('hidden');

      el.settingsAuthGate.classList.add('hidden');
      el.settingsForms.classList.remove('hidden');
      el.profileDisplayName.value = user.display_name || '';
      el.profileBio.value = user.bio || '';
      const color = sanitizeHexColor(user.avatar_color);
      el.profileAvatarColor.value = color;
      el.profileColorHex.textContent = color;
    } else {
      el.accountSignedOut.classList.remove('hidden');
      el.accountSignedIn.classList.add('hidden');
      el.navAdminBtn.classList.add('hidden');
      if (el.mobileDrawerAdmin) {
        el.mobileDrawerAdmin.classList.add('hidden');
      }
      el.mobileAuthBtn.textContent = 'Sign In';

      el.composerGuestBanner.classList.remove('hidden');
      el.composerForm.classList.add('hidden');

      el.settingsAuthGate.classList.remove('hidden');
      el.settingsForms.classList.add('hidden');

      state.unreadCount = 0;
      updateNotifBadge();
      if (state.view === 'admin') {
        navigateTo('/', { replace: true });
      }
    }
  }

  function openAuthModal(tab = 'login') {
    el.loginError.textContent = '';
    el.registerError.textContent = '';
    setAuthTab(tab);
    el.authModal.classList.remove('hidden');
    if (tab === 'login') {
      el.loginIdentifier.focus();
    } else {
      el.regUsername.focus();
    }
  }

  function closeAuthModal() {
    el.authModal.classList.add('hidden');
  }

  function setAuthTab(tab) {
    const isLogin = tab === 'login';
    for (const btn of el.authTabs) {
      const active = btn.dataset.authTab === tab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    }
    el.loginForm.classList.toggle('hidden', !isLogin);
    el.registerForm.classList.toggle('hidden', isLogin);
  }

  async function loadCurrentUser() {
    try {
      const data = await apiFetch('/api/auth/me');
      state.user = data.user || null;
    } catch {
      state.user = null;
    }
    updateAuthUI();
    if (state.user) {
      loadNotifications(true);
    }
  }

  async function handleLogin(e) {
    e.preventDefault();
    el.loginError.textContent = '';
    const identifier = el.loginIdentifier.value.trim();
    const password = el.loginPassword.value;
    if (!identifier || !password) {
      el.loginError.textContent = 'Please enter your email/username and password.';
      return;
    }
    try {
      const data = await apiFetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password }),
      });
      state.user = data.user;
      el.loginForm.reset();
      closeAuthModal();
      updateAuthUI();
      showToast(`Welcome back, ${state.user.display_name}!`, 'success');
      refreshActiveView();
      loadNotifications(true);
    } catch (err) {
      el.loginError.textContent = err.message;
    }
  }

  async function handleRegister(e) {
    e.preventDefault();
    el.registerError.textContent = '';
    const username = el.regUsername.value.trim();
    const display_name = el.regDisplayName.value.trim();
    const email = el.regEmail.value.trim();
    const password = el.regPassword.value;
    try {
      const data = await apiFetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, display_name, email, password }),
      });
      state.user = data.user;
      el.registerForm.reset();
      closeAuthModal();
      updateAuthUI();
      showToast('Account created! Welcome to MediaHub Pro.', 'success');
      refreshActiveView();
    } catch (err) {
      el.registerError.textContent = err.message;
    }
  }

  async function handleSignOut() {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore
    }
    state.user = null;
    updateAuthUI();
    showToast('Signed out.');
    refreshActiveView();
  }

  // --- Navigation, SEO & Routing ---

  function updateSEO({ title, description, path }) {
    if (title) {
      document.title = title;
    }
    if (el.metaDescription && description) {
      el.metaDescription.setAttribute('content', description);
    }
    if (el.canonicalLink) {
      const cleanPath = path || '/';
      el.canonicalLink.setAttribute('href', `${window.location.origin}${cleanPath}`);
    }
  }

  function closeMobileDrawer() {
    if (!el.mobileDrawer || !el.mobileMenuToggle) return;
    el.mobileDrawer.classList.add('hidden');
    el.mobileMenuToggle.setAttribute('aria-expanded', 'false');
  }

  function toggleMobileDrawer() {
    if (!el.mobileDrawer || !el.mobileMenuToggle) return;
    const isHidden = el.mobileDrawer.classList.toggle('hidden');
    el.mobileMenuToggle.setAttribute('aria-expanded', String(!isHidden));
  }

  function resolveRoute(rawPath) {
    const url = new URL(rawPath || '/', window.location.origin);
    let pathname = url.pathname;
    if (pathname.length > 1 && pathname.endsWith('/')) {
      pathname = pathname.slice(0, -1);
    }
    const postMatch = pathname.match(/^\/post\/(\d+)$/);
    if (postMatch) {
      return { view: 'post', postId: Number(postMatch[1]), path: pathname };
    }
    const mapped = ROUTE_TO_VIEW[pathname];
    if (mapped) {
      return { view: mapped, postId: null, path: pathname, query: url.searchParams };
    }
    return { view: 'notfound', postId: null, path: pathname };
  }

  function navigateTo(path, { replace = false } = {}) {
    closeMobileDrawer();
    const current = window.location.pathname + window.location.search;
    if (current !== path) {
      if (replace) {
        window.history.replaceState({}, '', path);
      } else {
        window.history.pushState({}, '', path);
      }
    }
    applyRoute(path);
  }

  function applyRoute(rawPath) {
    const resolved = resolveRoute(rawPath);
    if (resolved.view === 'search' && resolved.query) {
      const q = resolved.query.get('q') || '';
      if (q && el.feedSearchInput) {
        state.search = q;
        el.feedSearchInput.value = q;
      }
    }
    switchView(resolved.view, { routePath: resolved.path, postId: resolved.postId });
  }

  function switchView(viewName, { routePath = null, postId = null } = {}) {
    if (viewName === 'admin' && state.user?.role !== 'admin') {
      viewName = 'dashboard';
      routePath = '/';
    }
    state.view = viewName;
    state.singlePostId = postId;

    for (const btn of el.navItems) {
      const active = btn.dataset.view === viewName;
      btn.classList.toggle('active', active);
      if (active) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    }
    for (const btn of el.mobileNavBtns) {
      btn.classList.toggle('active', btn.dataset.view === viewName);
    }
    const currentRoute = routePath || (VIEW_META[viewName] && VIEW_META[viewName].route) || '/';
    for (const link of el.mobileDrawerLinks) {
      link.classList.toggle('active', link.getAttribute('data-route') === currentRoute);
    }

    const meta = VIEW_META[viewName] || VIEW_META.dashboard;
    el.viewTitle.textContent = meta.title;
    el.viewSubtitle.textContent = meta.subtitle;
    el.viewHeaderActions.replaceChildren();

    updateSEO({
      title: meta.seoTitle,
      description: meta.seoDescription,
      path: currentRoute,
    });

    const isFeedView = FEED_VIEWS.has(viewName);
    const showFilterPills = ['dashboard', 'explore', 'mine', 'bookmarks', 'search'].includes(viewName);

    if (el.homeHero) el.homeHero.classList.toggle('hidden', viewName !== 'dashboard');
    el.composerSection.classList.toggle('hidden', viewName !== 'dashboard');
    el.feedControls.classList.toggle('hidden', !isFeedView);
    if (el.filterPillsWrap) el.filterPillsWrap.classList.toggle('hidden', !showFilterPills);
    el.feedSection.classList.toggle('hidden', !isFeedView);
    el.feedList.classList.toggle('is-gallery', viewName === 'photos');

    if (el.singlePostSection) el.singlePostSection.classList.toggle('hidden', viewName !== 'post');
    if (el.aboutSection) el.aboutSection.classList.toggle('hidden', viewName !== 'about');
    if (el.contactSection) el.contactSection.classList.toggle('hidden', viewName !== 'contact');
    if (el.privacySection) el.privacySection.classList.toggle('hidden', viewName !== 'privacy');
    if (el.termsSection) el.termsSection.classList.toggle('hidden', viewName !== 'terms');
    if (el.notFoundSection) el.notFoundSection.classList.toggle('hidden', viewName !== 'notfound');

    el.notificationsSection.classList.toggle('hidden', viewName !== 'notifications');
    el.settingsSection.classList.toggle('hidden', viewName !== 'settings');
    el.adminSection.classList.toggle('hidden', viewName !== 'admin');

    if (viewName === 'notifications') {
      const markBtn = document.createElement('button');
      markBtn.type = 'button';
      markBtn.className = 'btn btn-secondary btn-sm';
      markBtn.textContent = 'Mark all read';
      markBtn.addEventListener('click', handleMarkNotificationsRead);
      el.viewHeaderActions.appendChild(markBtn);
    } else if (viewName === 'search' && el.feedSearchInput) {
      el.feedSearchInput.focus();
    }

    refreshActiveView();
  }

  function refreshActiveView() {
    if (FEED_VIEWS.has(state.view)) {
      loadPosts();
    } else if (state.view === 'post' && state.singlePostId) {
      loadSinglePost(state.singlePostId);
    } else if (state.view === 'notifications') {
      loadNotifications(false);
    } else if (state.view === 'admin') {
      loadAdminConsole();
    }
  }

  // --- Composer & Media Handling ---

  function setComposerMode(mode) {
    state.mode = mode;
    el.composerError.textContent = '';
    for (const tab of el.modeTabs) {
      const active = tab.dataset.mode === mode;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', String(active));
    }
    for (const panel of el.modePanels) {
      panel.classList.toggle('active', panel.dataset.panel === mode);
    }
    if (el.composerAltTextGroup) {
      const showAlt = ['photo', 'video', 'youtube'].includes(mode);
      el.composerAltTextGroup.classList.toggle('hidden', !showAlt);
    }
  }

  function clearFileSelection(kind) {
    state.files[kind] = null;
    if (state.objectUrls[kind]) {
      URL.revokeObjectURL(state.objectUrls[kind]);
      state.objectUrls[kind] = null;
    }
    if (kind === 'photo') {
      el.photoFileInput.value = '';
      el.photoPreview.removeAttribute('src');
      el.photoPreviewWrap.classList.add('hidden');
      el.photoDropzone.classList.remove('hidden');
    } else if (kind === 'video') {
      el.videoFileInput.value = '';
      el.videoPreview.removeAttribute('src');
      el.videoPreviewWrap.classList.add('hidden');
      el.videoDropzone.classList.remove('hidden');
    } else if (kind === 'audio') {
      el.audioFileInput.value = '';
      el.audioPreview.removeAttribute('src');
      el.audioFileName.textContent = '';
      el.audioPreviewWrap.classList.add('hidden');
    }
  }

  function handleSelectedFile(kind, file) {
    if (!file) return;
    clearFileSelection(kind);
    state.files[kind] = file;
    const objUrl = URL.createObjectURL(file);
    state.objectUrls[kind] = objUrl;

    if (kind === 'photo') {
      el.photoPreview.src = objUrl;
      el.photoPreviewWrap.classList.remove('hidden');
      el.photoDropzone.classList.add('hidden');
    } else if (kind === 'video') {
      el.videoPreview.src = objUrl;
      el.videoPreviewWrap.classList.remove('hidden');
      el.videoDropzone.classList.add('hidden');
    } else if (kind === 'audio') {
      el.audioPreview.src = objUrl;
      el.audioFileName.textContent = file.name || 'Recorded audio';
      el.audioPreviewWrap.classList.remove('hidden');
    }
  }

  function setupDropzone(dropzone, fileInput, kind) {
    dropzone.addEventListener('click', () => fileInput.click());
    dropzone.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        fileInput.click();
      }
    });
    dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropzone.classList.add('drag-over');
    });
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('drag-over'));
    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('drag-over');
      const file = e.dataTransfer?.files?.[0];
      if (file) handleSelectedFile(kind, file);
    });
    fileInput.addEventListener('change', () => {
      const file = fileInput.files?.[0];
      if (file) handleSelectedFile(kind, file);
    });
  }

  async function toggleMicRecording() {
    if (state.recorder.instance && state.recorder.instance.state === 'recording') {
      state.recorder.instance.stop();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      showToast('Microphone recording is not supported in this browser.', 'error');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      state.recorder.stream = stream;
      state.recorder.instance = recorder;
      state.recorder.chunks = [];
      state.recorder.seconds = 0;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) state.recorder.chunks.push(ev.data);
      };
      recorder.onstop = () => {
        clearInterval(state.recorder.timerId);
        state.recorder.timerId = null;
        el.audioRecordDot.classList.add('hidden');
        el.audioRecordingStatus.classList.add('hidden');
        el.audioRecordLabel.textContent = 'Record Mic';
        for (const track of stream.getTracks()) track.stop();

        const blob = new Blob(state.recorder.chunks, { type: recorder.mimeType || 'audio/webm' });
        const file = new File([blob], `voice-note-${Date.now()}.webm`, { type: blob.type });
        handleSelectedFile('audio', file);
      };

      recorder.start();
      el.audioRecordDot.classList.remove('hidden');
      el.audioRecordingStatus.classList.remove('hidden');
      el.audioRecordLabel.textContent = 'Stop Recording';
      el.audioRecordingTimer.textContent = '00:00';
      state.recorder.timerId = setInterval(() => {
        state.recorder.seconds += 1;
        el.audioRecordingTimer.textContent = formatSeconds(state.recorder.seconds);
      }, 1000);
    } catch {
      showToast('Microphone access was denied or unavailable.', 'error');
    }
  }

  let ytDebounceId = null;
  function handleYoutubeUrlInput() {
    const rawUrl = el.youtubeUrlInput.value.trim();
    clearTimeout(ytDebounceId);
    if (!rawUrl) {
      state.youtube = { url: '', video_id: '', title: '', author: '', thumbnail: '', embed_url: '' };
      el.youtubeStatus.textContent = '';
      el.youtubePreviewCard.classList.add('hidden');
      el.ytPreviewIframe.removeAttribute('src');
      return;
    }
    el.youtubeStatus.textContent = 'Fetching YouTube video details...';
    ytDebounceId = setTimeout(async () => {
      try {
        const info = await apiFetch(`/api/youtube-info?url=${encodeURIComponent(rawUrl)}`);
        const vid = sanitizeYoutubeId(info.video_id);
        if (!vid) throw new Error('Invalid YouTube video ID');
        state.youtube = {
          url: rawUrl,
          video_id: vid,
          title: info.title || '',
          author: info.author || '',
          thumbnail: `https://img.youtube.com/vi/${vid}/hqdefault.jpg`,
          embed_url: `https://www.youtube.com/embed/${vid}`,
        };
        el.youtubeStatus.textContent = '';
        el.ytPreviewThumb.src = state.youtube.thumbnail;
        el.ytPreviewTitle.textContent = state.youtube.title;
        el.ytPreviewChannel.textContent = state.youtube.author;
        el.ytPreviewIframe.src = state.youtube.embed_url;
        el.youtubePreviewCard.classList.remove('hidden');
      } catch (err) {
        state.youtube = { url: '', video_id: '', title: '', author: '', thumbnail: '', embed_url: '' };
        el.youtubeStatus.textContent = err.message;
        el.youtubePreviewCard.classList.add('hidden');
        el.ytPreviewIframe.removeAttribute('src');
      }
    }, 350);
  }

  async function uploadMediaFile(file) {
    const res = await fetch('/api/upload', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'X-Filename': file.name || 'upload.bin',
        'Content-Type': file.type || 'application/octet-stream',
      },
      body: file,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Upload failed');
    }
    return data.url;
  }

  async function handlePublishPost(e) {
    e.preventDefault();
    if (!state.user) {
      openAuthModal('login');
      return;
    }
    if (state.isSubmitting) return;

    el.composerError.textContent = '';
    const mode = state.mode;
    const visibility = el.composerVisibility.value === 'private' ? 'private' : 'public';
    const category = el.composerCategory ? el.composerCategory.value : 'General';
    const status = el.composerStatus && el.composerStatus.value === 'draft' ? 'draft' : 'published';
    const tags = el.composerTags ? el.composerTags.value.trim() : '';
    const description = el.composerDescription ? el.composerDescription.value.trim() : '';
    const altText = el.composerAltText && ['photo', 'video', 'youtube'].includes(mode) ? el.composerAltText.value.trim() : '';
    const payload = {
      type: mode,
      visibility,
      category,
      status,
      tags,
      description,
      alt_text: altText,
      title: '',
      content: '',
      media_url: '',
    };

    try {
      state.isSubmitting = true;
      el.postSubmitBtn.disabled = true;
      el.postSubmitBtn.textContent = 'Publishing...';

      if (mode === 'message') {
        payload.content = el.messageInput.value.trim();
        if (!payload.content) throw new Error('Please enter a message before publishing.');
      } else if (mode === 'blog') {
        payload.title = el.blogTitleInput.value.trim();
        payload.content = el.blogContentInput.value.trim();
        if (!payload.title || !payload.content) throw new Error('Blog title and content are required.');
      } else if (mode === 'photo' || mode === 'video' || mode === 'audio') {
        const file = state.files[mode];
        if (!file) throw new Error(`Please select a ${mode} file first.`);
        payload.media_url = await uploadMediaFile(file);
        if (mode === 'photo') payload.content = el.photoCaptionInput.value.trim();
        if (mode === 'video') payload.content = el.videoCaptionInput.value.trim();
        if (mode === 'audio') payload.content = el.audioCaptionInput.value.trim();
      } else if (mode === 'youtube') {
        const rawUrl = el.youtubeUrlInput.value.trim();
        if (!rawUrl && !state.youtube.video_id) throw new Error('Please enter a valid YouTube URL.');
        payload.youtube_url = rawUrl;
        payload.youtube_id = state.youtube.video_id;
        payload.youtube_title = state.youtube.title;
        payload.youtube_author = state.youtube.author;
        payload.youtube_thumb = state.youtube.thumbnail;
        payload.content = el.youtubeCaptionInput.value.trim();
      }

      await apiFetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      // Reset inputs for current mode
      el.messageInput.value = '';
      el.blogTitleInput.value = '';
      el.blogContentInput.value = '';
      el.photoCaptionInput.value = '';
      el.videoCaptionInput.value = '';
      el.audioCaptionInput.value = '';
      el.youtubeUrlInput.value = '';
      el.youtubeCaptionInput.value = '';
      el.youtubeStatus.textContent = '';
      el.youtubePreviewCard.classList.add('hidden');
      el.ytPreviewIframe.removeAttribute('src');
      state.youtube = { url: '', video_id: '', title: '', author: '', thumbnail: '', embed_url: '' };
      if (el.composerCategory) el.composerCategory.value = 'General';
      if (el.composerStatus) el.composerStatus.value = 'published';
      if (el.composerTags) el.composerTags.value = '';
      if (el.composerDescription) el.composerDescription.value = '';
      if (el.composerAltText) el.composerAltText.value = '';
      clearFileSelection('photo');
      clearFileSelection('video');
      clearFileSelection('audio');

      showToast(status === 'draft' ? 'Draft saved! View it in My Posts.' : 'Post published!', 'success');
      await loadPosts();
    } catch (err) {
      el.composerError.textContent = err.message;
    } finally {
      state.isSubmitting = false;
      el.postSubmitBtn.disabled = false;
      el.postSubmitBtn.textContent = 'Publish Post';
    }
  }

  // --- Posts Feed & Interactions ---

  function updateSidebarStats(posts) {
    const counts = { message: 0, blog: 0, photo: 0, video: 0, audio: 0, youtube: 0 };
    for (const p of posts) {
      if (Object.prototype.hasOwnProperty.call(counts, p.type)) {
        counts[p.type] += 1;
      }
    }
    el.statsTotalBadge.textContent = `${posts.length} ${posts.length === 1 ? 'post' : 'posts'}`;
    for (const [k, node] of Object.entries(el.statEls)) {
      if (node) node.textContent = String(counts[k] || 0);
    }
  }

  async function loadPosts() {
    const params = new URLSearchParams();
    let apiView = state.view;
    let apiType = state.filter;

    if (state.view === 'articles' || state.view === 'blog') {
      apiView = 'dashboard';
      apiType = 'blog';
    } else if (state.view === 'photos') {
      apiView = 'dashboard';
      apiType = 'photo';
    } else if (state.view === 'audio') {
      apiView = 'dashboard';
      apiType = 'audio';
    } else if (state.view === 'videos') {
      apiView = 'dashboard';
      apiType = '';
    } else if (state.view === 'search') {
      apiView = 'dashboard';
    }

    params.set('view', apiView);
    if (apiType) params.set('type', apiType);
    if (state.search) params.set('q', state.search);

    try {
      const data = await apiFetch(`/api/posts?${params.toString()}`);
      let posts = Array.isArray(data.posts) ? data.posts : [];
      if (state.view === 'videos') {
        posts = posts.filter((p) => p.type === 'video' || p.type === 'youtube');
      }
      state.posts = posts;
      renderPosts();
      updateSidebarStats(state.posts);
      handleDeepLinkScroll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function loadSinglePost(postId) {
    if (!el.singlePostContainer) return;
    el.singlePostContainer.replaceChildren();
    if (el.relatedPostsList) el.relatedPostsList.replaceChildren();
    if (el.relatedArticlesSection) el.relatedArticlesSection.classList.add('hidden');

    try {
      const data = await apiFetch(`/api/posts/${postId}`);
      const post = data.post;
      if (!post) throw new Error('Post not found');

      el.singlePostContainer.appendChild(buildPostCard(post));

      const seoTitle = post.title || post.youtube_title || `Post #${post.id}`;
      const seoDesc = post.description || (post.content ? post.content.slice(0, 155) : VIEW_META.post.seoDescription);
      el.viewTitle.textContent = seoTitle;
      el.viewSubtitle.textContent = `Published by ${post.author_display_name || post.author_username || 'Creator'} • ${formatTimestamp(post.created_at)}`;
      updateSEO({
        title: `${seoTitle} — MediaHub Pro`,
        description: seoDesc,
        path: `/post/${post.id}`,
      });

      const related = Array.isArray(data.related) ? data.related : [];
      if (related.length && el.relatedArticlesSection && el.relatedPostsList) {
        el.relatedArticlesSection.classList.remove('hidden');
        const frag = document.createDocumentFragment();
        for (const r of related) {
          const item = document.createElement('a');
          item.className = 'related-item';
          item.href = `/post/${r.id}`;
          item.setAttribute('data-route', `/post/${r.id}`);

          const meta = document.createElement('div');
          meta.className = 'related-item-meta';
          meta.textContent = `${r.category || 'General'} • ${r.type}`;

          const title = document.createElement('div');
          title.className = 'related-item-title';
          title.textContent = r.title || r.youtube_title || `Post #${r.id}`;

          item.append(meta, title);
          frag.appendChild(item);
        }
        el.relatedPostsList.appendChild(frag);
      }
    } catch {
      switchView('notfound', { routePath: `/post/${postId}` });
    }
  }

  function handleDeepLinkScroll() {
    if (state.deepLinkHandled) return;
    const match = window.location.pathname.match(/^\/post\/(\d+)$/);
    if (!match) {
      state.deepLinkHandled = true;
      return;
    }
    const targetCard = document.getElementById(`post-${match[1]}`);
    if (targetCard) {
      state.deepLinkHandled = true;
      targetCard.classList.add('is-highlighted');
      targetCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  function buildPostCard(post) {
    const card = document.createElement('article');
    card.className = 'card post-card';
    card.id = `post-${post.id}`;

    // Header
    const header = document.createElement('div');
    header.className = 'post-header';

    const authorWrap = document.createElement('div');
    authorWrap.className = 'post-author-wrap';

    const avatar = document.createElement('div');
    avatar.className = 'avatar';
    const displayName = post.author_display_name || post.author_username || 'Creator';
    avatar.textContent = displayName.slice(0, 1).toUpperCase();
    avatar.style.backgroundColor = sanitizeHexColor(post.author_avatar_color);
    avatar.setAttribute('aria-hidden', 'true');

    const authorMeta = document.createElement('div');
    authorMeta.className = 'post-author-meta';

    const authorLine = document.createElement('div');
    authorLine.className = 'post-author-line';

    const authorName = document.createElement('span');
    authorName.className = 'post-author-name';
    authorName.textContent = displayName;

    const authorHandle = document.createElement('span');
    authorHandle.className = 'post-author-handle';
    authorHandle.textContent = post.author_username ? `@${post.author_username}` : '';

    authorLine.append(authorName, authorHandle);

    const timeEl = document.createElement('div');
    timeEl.className = 'post-time';
    timeEl.textContent = formatTimestamp(post.created_at);

    authorMeta.append(authorLine, timeEl);
    authorWrap.append(avatar, authorMeta);

    const badges = document.createElement('div');
    badges.className = 'post-badges';

    const typeBadge = document.createElement('span');
    typeBadge.className = 'badge badge-type';
    typeBadge.textContent = post.type;
    badges.appendChild(typeBadge);

    if (post.category) {
      const catBadge = document.createElement('span');
      catBadge.className = 'badge badge-category';
      catBadge.textContent = post.category;
      badges.appendChild(catBadge);
    }

    if (post.status === 'draft') {
      const draftBadge = document.createElement('span');
      draftBadge.className = 'badge badge-draft';
      draftBadge.textContent = 'Draft';
      badges.appendChild(draftBadge);
    }

    if (post.visibility === 'private') {
      const privBadge = document.createElement('span');
      privBadge.className = 'badge badge-private';
      privBadge.textContent = 'Private';
      badges.appendChild(privBadge);
    }
    if (post.is_hidden) {
      const hiddenBadge = document.createElement('span');
      hiddenBadge.className = 'badge badge-hidden';
      hiddenBadge.textContent = 'Hidden';
      badges.appendChild(hiddenBadge);
    }

    header.append(authorWrap, badges);
    card.appendChild(header);

    // Content by type
    if (post.title) {
      const titleEl = document.createElement('h2');
      titleEl.className = 'post-title';
      const titleLink = document.createElement('a');
      titleLink.className = 'post-title-link';
      titleLink.href = `/post/${post.id}`;
      titleLink.setAttribute('data-route', `/post/${post.id}`);
      titleLink.textContent = post.title;
      titleEl.appendChild(titleLink);
      card.appendChild(titleEl);
    }

    if (post.description) {
      const summaryEl = document.createElement('p');
      summaryEl.className = 'post-summary';
      summaryEl.textContent = post.description;
      card.appendChild(summaryEl);
    }

    if (post.content) {
      const bodyEl = document.createElement('p');
      bodyEl.className = 'post-body';
      bodyEl.textContent = post.content;
      card.appendChild(bodyEl);
    }

    if (post.tags) {
      const tagItems = String(post.tags)
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      if (tagItems.length) {
        const tagsWrap = document.createElement('div');
        tagsWrap.className = 'post-tags';
        for (const t of tagItems) {
          const pill = document.createElement('span');
          pill.className = 'post-tag-pill';
          pill.textContent = `#${t}`;
          tagsWrap.appendChild(pill);
        }
        card.appendChild(tagsWrap);
      }
    }

    const safeMediaUrl = sanitizeMediaUrl(post.media_url);
    if (post.type === 'photo' && safeMediaUrl) {
      const img = document.createElement('img');
      img.className = 'post-media-img';
      img.src = safeMediaUrl;
      img.alt = post.alt_text || post.title || 'MediaHub image';
      img.loading = 'lazy';
      card.appendChild(img);
    } else if (post.type === 'video' && safeMediaUrl) {
      const video = document.createElement('video');
      video.className = 'post-media-video';
      video.src = safeMediaUrl;
      video.controls = true;
      video.preload = 'metadata';
      card.appendChild(video);
    } else if (post.type === 'audio' && safeMediaUrl) {
      const audio = document.createElement('audio');
      audio.className = 'post-media-audio';
      audio.src = safeMediaUrl;
      audio.controls = true;
      card.appendChild(audio);
    } else if (post.type === 'youtube') {
      const ytId = sanitizeYoutubeId(post.youtube_id);
      if (ytId) {
        const ytMeta = document.createElement('div');
        ytMeta.className = 'post-yt-meta';
        if (post.youtube_title) {
          const ytTitle = document.createElement('p');
          ytTitle.className = 'post-yt-title';
          ytTitle.textContent = post.youtube_title;
          ytMeta.appendChild(ytTitle);
        }
        if (post.youtube_author) {
          const ytAuthor = document.createElement('p');
          ytAuthor.className = 'post-yt-author';
          ytAuthor.textContent = post.youtube_author;
          ytMeta.appendChild(ytAuthor);
        }
        card.appendChild(ytMeta);

        const iframeWrap = document.createElement('div');
        iframeWrap.className = 'yt-iframe-wrap';
        const iframe = document.createElement('iframe');
        iframe.src = `https://www.youtube.com/embed/${ytId}`;
        iframe.title = post.youtube_title || 'YouTube video';
        iframe.loading = 'lazy';
        iframe.allowFullscreen = true;
        iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
        iframeWrap.appendChild(iframe);
        card.appendChild(iframeWrap);
      }
    }

    // Actions Bar
    const actions = document.createElement('div');
    actions.className = 'post-actions';

    const leftActions = document.createElement('div');
    leftActions.className = 'post-actions-left';

    const likeBtn = document.createElement('button');
    likeBtn.type = 'button';
    likeBtn.className = `action-btn is-liked${post.liked_by_me ? ' is-active' : ''}`;
    likeBtn.setAttribute('aria-pressed', String(Boolean(post.liked_by_me)));
    likeBtn.append(
      createSvgIcon(['M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z'], 15),
    );
    const likeCountSpan = document.createElement('span');
    likeCountSpan.textContent = String(post.likes_count || 0);
    likeBtn.appendChild(likeCountSpan);

    const commentBtn = document.createElement('button');
    commentBtn.type = 'button';
    commentBtn.className = 'action-btn';
    commentBtn.setAttribute('aria-expanded', 'false');
    commentBtn.append(
      createSvgIcon(['M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z'], 15),
    );
    const commentCountSpan = document.createElement('span');
    commentCountSpan.textContent = String(post.comments_count || 0);
    commentBtn.appendChild(commentCountSpan);

    const bookmarkBtn = document.createElement('button');
    bookmarkBtn.type = 'button';
    bookmarkBtn.className = `action-btn${post.bookmarked_by_me ? ' is-active' : ''}`;
    bookmarkBtn.setAttribute('aria-pressed', String(Boolean(post.bookmarked_by_me)));
    bookmarkBtn.append(
      createSvgIcon(['M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z'], 15),
    );
    const bookmarkLabel = document.createElement('span');
    bookmarkLabel.textContent = post.bookmarked_by_me ? 'Saved' : 'Save';
    bookmarkBtn.appendChild(bookmarkLabel);

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'action-btn';
    copyBtn.textContent = 'Copy Link';

    leftActions.append(likeBtn, commentBtn, bookmarkBtn, copyBtn);

    const rightActions = document.createElement('div');
    rightActions.className = 'post-actions-right';

    const isOwner = Boolean(state.user && post.user_id === state.user.id);
    const isAdmin = Boolean(state.user && state.user.role === 'admin');

    if (isOwner) {
      if (state.view === 'mine') {
        const statusBtn = document.createElement('button');
        statusBtn.type = 'button';
        statusBtn.className = 'action-btn';
        statusBtn.textContent = post.status === 'draft' ? 'Publish Draft' : 'Move to Draft';
        statusBtn.addEventListener('click', () => handleToggleStatus(post, statusBtn, badges));
        rightActions.appendChild(statusBtn);
      }
      const visBtn = document.createElement('button');
      visBtn.type = 'button';
      visBtn.className = 'action-btn';
      visBtn.textContent = post.visibility === 'private' ? 'Make Public' : 'Make Private';
      visBtn.addEventListener('click', () => handleToggleVisibility(post, visBtn, badges));
      rightActions.appendChild(visBtn);
    }

    if (state.user && !isOwner) {
      const reportBtn = document.createElement('button');
      reportBtn.type = 'button';
      reportBtn.className = 'action-btn';
      reportBtn.textContent = 'Report';
      reportBtn.addEventListener('click', () => openReportModal(post.id));
      rightActions.appendChild(reportBtn);
    }

    if (isOwner || isAdmin) {
      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'action-btn is-danger';
      deleteBtn.textContent = 'Delete';
      deleteBtn.addEventListener('click', () => handleDeletePost(post.id, card));
      rightActions.appendChild(deleteBtn);
    }

    actions.append(leftActions, rightActions);
    card.appendChild(actions);

    // Comments Drawer
    const commentsDrawer = document.createElement('div');
    commentsDrawer.className = 'comments-drawer hidden';
    const commentsList = document.createElement('div');
    commentsList.className = 'comments-list';
    commentsDrawer.appendChild(commentsList);

    const commentForm = document.createElement('form');
    commentForm.className = 'comment-form';
    const commentInput = document.createElement('input');
    commentInput.type = 'text';
    commentInput.className = 'input';
    commentInput.placeholder = state.user ? 'Write a comment...' : 'Sign in to comment...';
    commentInput.maxLength = 1000;
    commentInput.disabled = !state.user;
    const commentSubmit = document.createElement('button');
    commentSubmit.type = 'submit';
    commentSubmit.className = 'btn btn-primary btn-sm';
    commentSubmit.textContent = 'Reply';
    commentSubmit.disabled = !state.user;
    commentForm.append(commentInput, commentSubmit);
    commentsDrawer.appendChild(commentForm);
    card.appendChild(commentsDrawer);

    // Action Listeners
    likeBtn.addEventListener('click', async () => {
      if (!state.user) return openAuthModal('login');
      try {
        const res = await apiFetch(`/api/posts/${post.id}/like`, { method: 'POST' });
        post.liked_by_me = res.liked;
        post.likes_count = res.likes_count;
        likeBtn.classList.toggle('is-active', res.liked);
        likeBtn.setAttribute('aria-pressed', String(res.liked));
        likeCountSpan.textContent = String(res.likes_count);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    bookmarkBtn.addEventListener('click', async () => {
      if (!state.user) return openAuthModal('login');
      try {
        const res = await apiFetch(`/api/posts/${post.id}/bookmark`, { method: 'POST' });
        post.bookmarked_by_me = res.bookmarked;
        bookmarkBtn.classList.toggle('is-active', res.bookmarked);
        bookmarkBtn.setAttribute('aria-pressed', String(res.bookmarked));
        bookmarkLabel.textContent = res.bookmarked ? 'Saved' : 'Save';
        if (state.view === 'bookmarks' && !res.bookmarked) {
          card.remove();
          if (!el.feedList.children.length) el.feedEmpty.classList.remove('hidden');
        }
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    copyBtn.addEventListener('click', async () => {
      const shareUrl = `${window.location.origin}/post/${post.id}`;
      try {
        await navigator.clipboard.writeText(shareUrl);
        showToast('Post link copied to clipboard.', 'success');
      } catch {
        showToast(shareUrl);
      }
    });

    let commentsLoaded = false;
    commentBtn.addEventListener('click', async () => {
      const isHidden = commentsDrawer.classList.toggle('hidden');
      commentBtn.setAttribute('aria-expanded', String(!isHidden));
      if (!isHidden && !commentsLoaded) {
        commentsLoaded = true;
        await fetchAndRenderComments(post.id, commentsList);
      }
    });

    commentForm.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (!state.user) return openAuthModal('login');
      const text = commentInput.value.trim();
      if (!text) return;
      try {
        commentSubmit.disabled = true;
        const res = await apiFetch(`/api/posts/${post.id}/comments`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ content: text }),
        });
        commentInput.value = '';
        commentCountSpan.textContent = String(res.comments_count);
        appendCommentItem(commentsList, res.comment);
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        commentSubmit.disabled = false;
      }
    });

    return card;
  }

  function appendCommentItem(container, c) {
    const emptyHint = container.querySelector('.field-hint');
    if (emptyHint) emptyHint.remove();
    const item = document.createElement('div');
    item.className = 'comment-item';

    const avatar = document.createElement('div');
    avatar.className = 'avatar avatar-sm';
    const name = c.display_name || c.username || 'User';
    avatar.textContent = name.slice(0, 1).toUpperCase();
    avatar.style.backgroundColor = sanitizeHexColor(c.avatar_color);
    avatar.setAttribute('aria-hidden', 'true');

    const wrap = document.createElement('div');
    wrap.className = 'comment-body-wrap';

    const meta = document.createElement('div');
    meta.className = 'comment-meta';
    const author = document.createElement('span');
    author.className = 'comment-author';
    author.textContent = name;
    const handle = document.createElement('span');
    handle.className = 'comment-handle';
    handle.textContent = `@${c.username}`;
    const time = document.createElement('span');
    time.className = 'comment-time';
    time.textContent = formatTimestamp(c.created_at);
    meta.append(author, handle, time);

    const text = document.createElement('p');
    text.className = 'comment-text';
    text.textContent = c.content;

    wrap.append(meta, text);
    item.append(avatar, wrap);
    container.appendChild(item);
  }

  async function fetchAndRenderComments(postId, container) {
    try {
      const data = await apiFetch(`/api/posts/${postId}/comments`);
      container.replaceChildren();
      const comments = Array.isArray(data.comments) ? data.comments : [];
      if (!comments.length) {
        const empty = document.createElement('p');
        empty.className = 'field-hint';
        empty.textContent = 'No comments yet. Start the conversation!';
        container.appendChild(empty);
        return;
      }
      for (const c of comments) {
        appendCommentItem(container, c);
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function handleToggleStatus(post, btn, badgesContainer) {
    const nextStatus = post.status === 'draft' ? 'published' : 'draft';
    try {
      const res = await apiFetch(`/api/posts/${post.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      post.status = res.status;
      btn.textContent = post.status === 'draft' ? 'Publish Draft' : 'Move to Draft';
      const existingDraft = badgesContainer.querySelector('.badge-draft');
      if (post.status === 'draft' && !existingDraft) {
        const b = document.createElement('span');
        b.className = 'badge badge-draft';
        b.textContent = 'Draft';
        badgesContainer.appendChild(b);
      } else if (post.status === 'published' && existingDraft) {
        existingDraft.remove();
      }
      showToast(post.status === 'published' ? 'Draft published!' : 'Moved to drafts.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function handleToggleVisibility(post, btn, badgesContainer) {
    const nextVis = post.visibility === 'private' ? 'public' : 'private';
    try {
      const res = await apiFetch(`/api/posts/${post.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visibility: nextVis }),
      });
      post.visibility = res.visibility;
      btn.textContent = post.visibility === 'private' ? 'Make Public' : 'Make Private';
      const existingPriv = badgesContainer.querySelector('.badge-private');
      if (post.visibility === 'private' && !existingPriv) {
        const b = document.createElement('span');
        b.className = 'badge badge-private';
        b.textContent = 'Private';
        badgesContainer.appendChild(b);
      } else if (post.visibility === 'public' && existingPriv) {
        existingPriv.remove();
      }
      showToast(`Post is now ${post.visibility}.`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function handleDeletePost(postId, cardEl) {
    try {
      await apiFetch(`/api/posts/${postId}`, { method: 'DELETE' });
      cardEl.remove();
      state.posts = state.posts.filter((p) => p.id !== postId);
      updateSidebarStats(state.posts);
      if (!state.posts.length) el.feedEmpty.classList.remove('hidden');
      showToast('Post deleted.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function renderPosts() {
    el.feedList.replaceChildren();
    if (!state.posts.length) {
      el.feedEmpty.classList.remove('hidden');
      if ((state.view === 'mine' || state.view === 'bookmarks') && !state.user) {
        el.feedEmptyDesc.textContent = 'Sign in to view your posts and saved bookmarks.';
      } else {
        el.feedEmptyDesc.textContent = 'No posts match this view or filter yet.';
      }
      return;
    }
    el.feedEmpty.classList.add('hidden');
    const frag = document.createDocumentFragment();
    for (const post of state.posts) {
      frag.appendChild(buildPostCard(post));
    }
    el.feedList.appendChild(frag);
  }

  // --- Report Modal ---

  function openReportModal(postId) {
    if (!state.user) return openAuthModal('login');
    state.reportTargetPostId = postId;
    el.reportReason.value = '';
    el.reportError.textContent = '';
    el.reportModal.classList.remove('hidden');
    el.reportReason.focus();
  }

  function closeReportModal() {
    el.reportModal.classList.add('hidden');
    state.reportTargetPostId = null;
  }

  async function handleSubmitReport(e) {
    e.preventDefault();
    const reason = el.reportReason.value.trim();
    if (!reason) {
      el.reportError.textContent = 'Please provide a reason.';
      return;
    }
    try {
      await apiFetch(`/api/posts/${state.reportTargetPostId}/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason }),
      });
      closeReportModal();
      showToast('Report submitted for moderation.', 'success');
    } catch (err) {
      el.reportError.textContent = err.message;
    }
  }

  // --- Notifications ---

  function updateNotifBadge() {
    const count = state.unreadCount || 0;
    el.navNotifBadge.textContent = count > 99 ? '99+' : String(count);
    el.navNotifBadge.classList.toggle('hidden', count <= 0);
  }

  async function loadNotifications(quiet = false) {
    if (!state.user) {
      state.notifications = [];
      state.unreadCount = 0;
      updateNotifBadge();
      if (!quiet) renderNotifications();
      return;
    }
    try {
      const data = await apiFetch('/api/notifications');
      state.notifications = Array.isArray(data.notifications) ? data.notifications : [];
      state.unreadCount = Number(data.unread_count || 0);
      updateNotifBadge();
      if (!quiet) renderNotifications();
    } catch (err) {
      if (!quiet) showToast(err.message, 'error');
    }
  }

  function renderNotifications() {
    el.notificationsList.replaceChildren();
    if (!state.user) {
      el.notificationsList.classList.add('hidden');
      el.notificationsEmpty.classList.remove('hidden');
      return;
    }
    if (!state.notifications.length) {
      el.notificationsList.classList.add('hidden');
      el.notificationsEmpty.classList.remove('hidden');
      return;
    }
    el.notificationsList.classList.remove('hidden');
    el.notificationsEmpty.classList.add('hidden');
    const frag = document.createDocumentFragment();
    for (const n of state.notifications) {
      const row = document.createElement('div');
      row.className = `notif-item${n.is_read ? '' : ' is-unread'}`;
      const msg = document.createElement('p');
      msg.className = 'notif-msg';
      msg.textContent = n.message;
      const time = document.createElement('span');
      time.className = 'notif-time';
      time.textContent = formatTimestamp(n.created_at);
      row.append(msg, time);
      frag.appendChild(row);
    }
    el.notificationsList.appendChild(frag);
  }

  async function handleMarkNotificationsRead() {
    if (!state.user) return openAuthModal('login');
    try {
      await apiFetch('/api/notifications/read', { method: 'POST' });
      state.unreadCount = 0;
      state.notifications = state.notifications.map((n) => ({ ...n, is_read: true }));
      updateNotifBadge();
      renderNotifications();
      showToast('All notifications marked as read.', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // --- Settings ---

  async function handleProfileSubmit(e) {
    e.preventDefault();
    el.profileStatus.textContent = '';
    el.profileStatus.classList.remove('is-error');
    try {
      const data = await apiFetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          display_name: el.profileDisplayName.value.trim(),
          bio: el.profileBio.value.trim(),
          avatar_color: el.profileAvatarColor.value,
        }),
      });
      state.user = data.user;
      updateAuthUI();
      el.profileStatus.textContent = 'Profile saved.';
      showToast('Profile updated.', 'success');
    } catch (err) {
      el.profileStatus.textContent = err.message;
      el.profileStatus.classList.add('is-error');
    }
  }

  async function handlePasswordSubmit(e) {
    e.preventDefault();
    el.passwordStatus.textContent = '';
    el.passwordStatus.classList.remove('is-error');
    try {
      await apiFetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          current_password: el.currentPassword.value,
          new_password: el.newPassword.value,
        }),
      });
      el.passwordForm.reset();
      el.passwordStatus.textContent = 'Password updated.';
      showToast('Password updated successfully.', 'success');
    } catch (err) {
      el.passwordStatus.textContent = err.message;
      el.passwordStatus.classList.add('is-error');
    }
  }

  // --- Admin Console ---

  async function loadAdminConsole() {
    if (state.user?.role !== 'admin') return;
    try {
      const [overviewRes, reportsRes, usersRes] = await Promise.all([
        apiFetch('/api/admin/overview'),
        apiFetch('/api/admin/reports'),
        apiFetch('/api/admin/users'),
      ]);
      renderAdminOverview(overviewRes.stats || {});
      renderAdminReports(reportsRes.reports || []);
      renderAdminUsers(usersRes.users || []);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function renderAdminOverview(stats) {
    const items = [
      { label: 'Users', value: stats.users_count ?? 0 },
      { label: 'Posts', value: stats.posts_count ?? 0 },
      { label: 'Hidden Posts', value: stats.hidden_posts_count ?? 0 },
      { label: 'Open Reports', value: stats.open_reports_count ?? 0 },
      { label: 'Comments', value: stats.comments_count ?? 0 },
      { label: 'Storage (MB)', value: stats.storage_mb ?? 0 },
    ];
    const frag = document.createDocumentFragment();
    for (const item of items) {
      const card = document.createElement('div');
      card.className = 'stat-kpi-card';
      const label = document.createElement('div');
      label.className = 'stat-kpi-label';
      label.textContent = item.label;
      const val = document.createElement('div');
      val.className = 'stat-kpi-val';
      val.textContent = String(item.value);
      card.append(label, val);
      frag.appendChild(card);
    }
    el.adminOverviewCards.replaceChildren(frag);
  }

  function renderAdminReports(reports) {
    el.adminReportsTbody.replaceChildren();
    el.adminReportsEmpty.classList.toggle('hidden', reports.length > 0);
    const frag = document.createDocumentFragment();
    for (const r of reports) {
      const tr = document.createElement('tr');

      const tdPost = document.createElement('td');
      const summary = r.post_title || r.post_content || `${r.post_type} #${r.post_id}`;
      tdPost.textContent = summary.length > 60 ? `${summary.slice(0, 60)}...` : summary;

      const tdReporter = document.createElement('td');
      tdReporter.textContent = `@${r.reporter_username}`;

      const tdReason = document.createElement('td');
      tdReason.textContent = r.reason;

      const tdStatus = document.createElement('td');
      const statusBadge = document.createElement('span');
      statusBadge.className = 'badge';
      statusBadge.textContent = r.status;
      tdStatus.appendChild(statusBadge);

      const tdActions = document.createElement('td');
      const actionsWrap = document.createElement('div');
      actionsWrap.className = 'table-actions';

      const hideBtn = document.createElement('button');
      hideBtn.type = 'button';
      hideBtn.className = 'btn btn-xs btn-secondary';
      hideBtn.textContent = 'Hide Post';
      hideBtn.addEventListener('click', () => resolveReport(r.id, 'hide_post'));

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-xs btn-danger';
      delBtn.textContent = 'Delete Post';
      delBtn.addEventListener('click', () => resolveReport(r.id, 'delete_post'));

      const dismissBtn = document.createElement('button');
      dismissBtn.type = 'button';
      dismissBtn.className = 'btn btn-xs btn-ghost';
      dismissBtn.textContent = 'Dismiss';
      dismissBtn.addEventListener('click', () => resolveReport(r.id, 'dismiss'));

      actionsWrap.append(hideBtn, delBtn, dismissBtn);
      tdActions.appendChild(actionsWrap);

      tr.append(tdPost, tdReporter, tdReason, tdStatus, tdActions);
      frag.appendChild(tr);
    }
    el.adminReportsTbody.appendChild(frag);
  }

  async function resolveReport(reportId, action) {
    try {
      await apiFetch(`/api/admin/reports/${reportId}/resolve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      showToast('Moderation action applied.', 'success');
      loadAdminConsole();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function renderAdminUsers(users) {
    el.adminUsersTbody.replaceChildren();
    const frag = document.createDocumentFragment();
    for (const u of users) {
      const tr = document.createElement('tr');

      const tdUser = document.createElement('td');
      tdUser.textContent = `${u.display_name} (@${u.username})`;

      const tdEmail = document.createElement('td');
      tdEmail.textContent = u.email || '';

      const tdRole = document.createElement('td');
      tdRole.textContent = u.role;

      const tdStatus = document.createElement('td');
      const badge = document.createElement('span');
      badge.className = `badge${u.is_banned ? ' badge-hidden' : ''}`;
      badge.textContent = u.is_banned ? 'Suspended' : 'Active';
      tdStatus.appendChild(badge);

      const tdAction = document.createElement('td');
      if (state.user && u.id !== state.user.id) {
        const banBtn = document.createElement('button');
        banBtn.type = 'button';
        banBtn.className = `btn btn-xs ${u.is_banned ? 'btn-secondary' : 'btn-danger'}`;
        banBtn.textContent = u.is_banned ? 'Unban' : 'Suspend';
        banBtn.addEventListener('click', async () => {
          try {
            const res = await apiFetch(`/api/admin/users/${u.id}/toggle-ban`, { method: 'POST' });
            showToast(res.is_banned ? 'User suspended.' : 'User unbanned.', 'success');
            loadAdminConsole();
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
        tdAction.appendChild(banBtn);
      } else {
        tdAction.textContent = 'You';
      }

      tr.append(tdUser, tdEmail, tdRole, tdStatus, tdAction);
      frag.appendChild(tr);
    }
    el.adminUsersTbody.appendChild(frag);
  }

  // --- Contact Form ---

  async function handleContactSubmit(e) {
    e.preventDefault();
    if (!el.contactForm) return;
    el.contactStatus.textContent = '';
    el.contactStatus.classList.remove('is-error');

    const name = el.contactName.value.trim();
    const email = el.contactEmail.value.trim();
    const subject = el.contactSubject.value.trim();
    const message = el.contactMessage.value.trim();

    if (!name || !email || !subject || !message) {
      el.contactStatus.textContent = 'Please fill in all fields.';
      el.contactStatus.classList.add('is-error');
      return;
    }

    try {
      el.contactSubmitBtn.disabled = true;
      el.contactSubmitBtn.textContent = 'Sending...';
      const res = await apiFetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, subject, message }),
      });
      el.contactForm.reset();
      el.contactStatus.textContent = res.message || 'Thank you — your message has been received.';
      showToast('Message sent!', 'success');
    } catch (err) {
      el.contactStatus.textContent = err.message;
      el.contactStatus.classList.add('is-error');
    } finally {
      el.contactSubmitBtn.disabled = false;
      el.contactSubmitBtn.textContent = 'Send Message';
    }
  }

  // --- Event Binding & Init ---

  function bindEvents() {
    el.sidebarThemeBtn.addEventListener('click', toggleTheme);
    el.mobileThemeBtn.addEventListener('click', toggleTheme);
    for (const btn of el.themeChoiceBtns) {
      btn.addEventListener('click', () => applyTheme(btn.dataset.setTheme));
    }

    if (el.mobileMenuToggle) {
      el.mobileMenuToggle.addEventListener('click', toggleMobileDrawer);
    }

    for (const btn of el.navItems) {
      btn.addEventListener('click', () => {
        const route = btn.dataset.route || (VIEW_META[btn.dataset.view] && VIEW_META[btn.dataset.view].route) || '/';
        navigateTo(route);
      });
    }
    for (const btn of el.mobileNavBtns) {
      btn.addEventListener('click', () => {
        const route = (VIEW_META[btn.dataset.view] && VIEW_META[btn.dataset.view].route) || '/';
        navigateTo(route);
      });
    }

    document.addEventListener('click', (e) => {
      const routeLink = e.target.closest('a[data-route]');
      if (!routeLink) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      navigateTo(routeLink.getAttribute('data-route') || routeLink.getAttribute('href') || '/');
    });

    window.addEventListener('popstate', () => {
      applyRoute(window.location.pathname + window.location.search);
    });

    el.openAuthBtn.addEventListener('click', () => openAuthModal('login'));
    el.composerSigninBtn.addEventListener('click', () => openAuthModal('login'));
    el.settingsSigninBtn.addEventListener('click', () => openAuthModal('login'));
    el.mobileAuthBtn.addEventListener('click', () => {
      if (state.user) navigateTo('/settings');
      else openAuthModal('login');
    });
    el.signoutBtn.addEventListener('click', handleSignOut);

    el.authModalClose.addEventListener('click', closeAuthModal);
    el.authModal.addEventListener('click', (e) => {
      if (e.target === el.authModal) closeAuthModal();
    });
    for (const tab of el.authTabs) {
      tab.addEventListener('click', () => setAuthTab(tab.dataset.authTab));
    }
    el.loginForm.addEventListener('submit', handleLogin);
    el.registerForm.addEventListener('submit', handleRegister);

    el.reportModalClose.addEventListener('click', closeReportModal);
    el.reportCancelBtn.addEventListener('click', closeReportModal);
    el.reportModal.addEventListener('click', (e) => {
      if (e.target === el.reportModal) closeReportModal();
    });
    el.reportForm.addEventListener('submit', handleSubmitReport);

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!el.authModal.classList.contains('hidden')) closeAuthModal();
        if (!el.reportModal.classList.contains('hidden')) closeReportModal();
        closeMobileDrawer();
      }
    });

    for (const tab of el.modeTabs) {
      tab.addEventListener('click', () => setComposerMode(tab.dataset.mode));
    }
    setupDropzone(el.photoDropzone, el.photoFileInput, 'photo');
    setupDropzone(el.videoDropzone, el.videoFileInput, 'video');
    el.photoClearBtn.addEventListener('click', () => clearFileSelection('photo'));
    el.videoClearBtn.addEventListener('click', () => clearFileSelection('video'));
    el.audioPickBtn.addEventListener('click', () => el.audioFileInput.click());
    el.audioFileInput.addEventListener('change', () => {
      const f = el.audioFileInput.files?.[0];
      if (f) handleSelectedFile('audio', f);
    });
    el.audioRecordBtn.addEventListener('click', toggleMicRecording);
    el.audioClearBtn.addEventListener('click', () => clearFileSelection('audio'));
    el.youtubeUrlInput.addEventListener('input', handleYoutubeUrlInput);
    el.composerForm.addEventListener('submit', handlePublishPost);

    for (const pill of el.filterPills) {
      pill.addEventListener('click', () => {
        state.filter = pill.dataset.filter || '';
        for (const p of el.filterPills) p.classList.toggle('active', p === pill);
        loadPosts();
      });
    }

    let searchTimer = null;
    el.feedSearchInput.addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        state.search = el.feedSearchInput.value.trim();
        loadPosts();
      }, 250);
    });

    el.profileAvatarColor.addEventListener('input', () => {
      el.profileColorHex.textContent = el.profileAvatarColor.value;
    });
    el.profileForm.addEventListener('submit', handleProfileSubmit);
    el.passwordForm.addEventListener('submit', handlePasswordSubmit);
    el.adminRefreshBtn.addEventListener('click', loadAdminConsole);
    if (el.contactForm) {
      el.contactForm.addEventListener('submit', handleContactSubmit);
    }
  }

  async function init() {
    initTheme();
    bindEvents();
    await loadCurrentUser();
    applyRoute(window.location.pathname + window.location.search);
  }

  init();
})();
