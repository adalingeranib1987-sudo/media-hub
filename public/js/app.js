/**
 * Main MediaHub Pro frontend application module.
 */
import { apiFetch, uploadFileWithProgress } from './api.js';
import { initTheme, applyTheme, toggleTheme } from './theme.js';
import {
  ROUTES,
  FEED_VIEWS,
  resolveRoute,
  updateSEO,
} from './router.js';
import {
  sanitizeHexColor,
  sanitizeUrl,
  sanitizeYoutubeId,
  formatTimestamp,
  createTypeBadge,
  createRelatedCard,
  createCommentItem,
  createPostCard,
  createYouTubePreviewCard,
} from './components.js';

const state = {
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
  editTargetPost: null,
  singlePostId: null,
  isSubmitting: false,
  deepLinkHandled: false,
};

// --- DOM References ---
const el = {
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
  adminOnlyEls: document.querySelectorAll('[data-admin-only="true"]'),
  navNotifBadge: document.getElementById('nav-notif-badge'),

  sidebarAccountCard: document.getElementById('sidebar-account-card'),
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
  updatesSection: document.getElementById('updates-section'),
  updatesList: document.getElementById('updates-list'),
  updatesEmpty: document.getElementById('updates-empty'),
  contactSection: document.getElementById('contact-section'),
  contactDirectCard: document.getElementById('contact-direct-card'),
  contactDirectOptions: document.getElementById('contact-direct-options'),
  contactForm: document.getElementById('contact-form'),
  contactHoneypot: document.getElementById('contact-honeypot'),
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
  adminAnnForm: document.getElementById('admin-announcement-form'),
  adminAnnTitle: document.getElementById('admin-ann-title'),
  adminAnnBadge: document.getElementById('admin-ann-badge'),
  adminAnnBody: document.getElementById('admin-ann-body'),
  adminAnnError: document.getElementById('admin-ann-error'),
  adminAnnSubmitBtn: document.getElementById('admin-ann-submit-btn'),
  adminAnnouncementsList: document.getElementById('admin-announcements-list'),
  adminAnnouncementsEmpty: document.getElementById('admin-announcements-empty'),
  adminContactsList: document.getElementById('admin-contacts-list'),
  adminContactsEmpty: document.getElementById('admin-contacts-empty'),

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
  loginForm: document.getElementById('login-form'),
  loginIdentifier: document.getElementById('login-identifier'),
  loginPassword: document.getElementById('login-password'),
  loginError: document.getElementById('login-error'),

  editPostModal: document.getElementById('edit-post-modal'),
  editPostModalClose: document.getElementById('edit-post-modal-close'),
  editPostCancelBtn: document.getElementById('edit-post-cancel-btn'),
  editPostForm: document.getElementById('edit-post-form'),
  editPostTitle: document.getElementById('edit-post-title'),
  editPostDescription: document.getElementById('edit-post-description'),
  editPostCategory: document.getElementById('edit-post-category'),
  editPostTags: document.getElementById('edit-post-tags'),
  editPostStatus: document.getElementById('edit-post-status'),
  editPostVisibility: document.getElementById('edit-post-visibility'),
  editPostContent: document.getElementById('edit-post-content'),
  editPostError: document.getElementById('edit-post-error'),
  editPostSubmitBtn: document.getElementById('edit-post-submit-btn'),

  reportModal: document.getElementById('report-modal'),
  reportModalClose: document.getElementById('report-modal-close'),
  reportCancelBtn: document.getElementById('report-cancel-btn'),
  reportForm: document.getElementById('report-form'),
  reportReason: document.getElementById('report-reason'),
  reportError: document.getElementById('report-error'),

  toastContainer: document.getElementById('toast-container'),
};

// --- Utilities ---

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

// --- Editorial Content Loading ---

function renderEditorialHero(hero) {
  if (!hero || !el.homeHero) return;
  const kicker = el.homeHero.querySelector('.hero-kicker');
  const headline = el.homeHero.querySelector('.hero-headline');
  const desc = el.homeHero.querySelector('.hero-desc');
  if (kicker && hero.eyebrow) kicker.textContent = hero.eyebrow;
  if (headline && hero.title) headline.textContent = hero.title;
  if (desc && hero.subtitle) desc.textContent = hero.subtitle;
}

function renderAboutSection(about) {
  if (!about || !el.aboutSection) return;
  const article = el.aboutSection.querySelector('.prose-card');
  if (!article) return;

  const nodes = [];
  if (about.mission) {
    const h2 = document.createElement('h2');
    h2.className = 'card-title';
    h2.textContent = about.mission.title || 'Our Editorial Mission';
    const p = document.createElement('p');
    p.textContent = about.mission.body || '';
    nodes.push(h2, p);
  }
  if (about.craft) {
    const h3 = document.createElement('h3');
    h3.textContent = about.craft.title || 'Platform Craft & Architecture';
    const p = document.createElement('p');
    p.textContent = about.craft.body || '';
    nodes.push(h3, p);
  }
  if (Array.isArray(about.highlights) && about.highlights.length) {
    const ul = document.createElement('ul');
    ul.className = 'prose-list';
    for (const item of about.highlights) {
      const li = document.createElement('li');
      const strong = document.createElement('strong');
      strong.textContent = `${item.label || ''} `;
      li.append(strong, document.createTextNode(item.text || ''));
      ul.appendChild(li);
    }
    nodes.push(ul);
  }
  if (nodes.length) {
    article.replaceChildren(...nodes);
  }
}

function renderPolicySection(sectionEl, data, fallbackTitle) {
  if (!data || !sectionEl) return;
  const article = sectionEl.querySelector('.prose-card');
  if (!article) return;

  const nodes = [];
  const h2 = document.createElement('h2');
  h2.className = 'card-title';
  h2.textContent = data.title || fallbackTitle;
  nodes.push(h2);

  if (data.intro) {
    const introP = document.createElement('p');
    introP.textContent = data.intro;
    nodes.push(introP);
  }

  if (Array.isArray(data.sections)) {
    for (const sec of data.sections) {
      if (sec.heading) {
        const h3 = document.createElement('h3');
        h3.textContent = sec.heading;
        nodes.push(h3);
      }
      if (sec.body) {
        const p = document.createElement('p');
        p.textContent = sec.body;
        nodes.push(p);
      }
    }
  }

  article.replaceChildren(...nodes);
}

async function loadEditorialContent() {
  try {
    const data = await apiFetch('/public/content/editorial.json');
    renderEditorialHero(data.hero);
    renderAboutSection(data.about);
    renderPolicySection(el.privacySection, data.privacy, 'Privacy Policy');
    renderPolicySection(el.termsSection, data.terms, 'Terms of Service');
  } catch {
    // Keep static HTML fallback content if editorial.json fails to load
  }
}

// --- Auth UI ---

const ADMIN_ONLY_VIEWS = new Set(['admin', 'mine', 'notifications', 'settings']);

function updateAuthUI() {
  const user = state.user;
  const isAdmin = Boolean(user && user.role === 'admin');

  for (const node of el.adminOnlyEls) {
    node.classList.toggle('hidden', !isAdmin);
  }

  if (user) {
    if (el.sidebarAccountCard) el.sidebarAccountCard.classList.remove('hidden');
    if (el.mobileAuthBtn) el.mobileAuthBtn.classList.remove('hidden');
    el.accountSignedOut.classList.add('hidden');
    el.accountSignedIn.classList.remove('hidden');
    el.accountDisplayName.textContent = user.display_name || user.username;
    el.accountUsername.textContent = `@${user.username}`;
    el.accountAvatar.textContent = (user.display_name || user.username || 'U').slice(0, 1).toUpperCase();
    el.accountAvatar.style.backgroundColor = sanitizeHexColor(user.avatar_color);
    el.accountRoleBadge.classList.toggle('hidden', !isAdmin);
    el.accountRoleBadge.textContent = user.role;

    el.mobileAuthBtn.textContent = `@${user.username}`;
    if (el.composerGuestBanner) el.composerGuestBanner.classList.add('hidden');
    el.composerForm.classList.toggle('hidden', !isAdmin);
    el.composerSection.classList.toggle('hidden', !isAdmin || state.view !== 'dashboard');

    el.settingsAuthGate.classList.add('hidden');
    el.settingsForms.classList.remove('hidden');
    el.profileDisplayName.value = user.display_name || '';
    el.profileBio.value = user.bio || '';
    const color = sanitizeHexColor(user.avatar_color);
    el.profileAvatarColor.value = color;
    el.profileColorHex.textContent = color;
  } else {
    if (el.sidebarAccountCard) el.sidebarAccountCard.classList.add('hidden');
    if (el.mobileAuthBtn) el.mobileAuthBtn.classList.add('hidden');
    el.accountSignedOut.classList.remove('hidden');
    el.accountSignedIn.classList.add('hidden');
    el.mobileAuthBtn.textContent = 'Sign In';

    el.composerSection.classList.add('hidden');
    el.composerForm.classList.add('hidden');

    el.settingsAuthGate.classList.remove('hidden');
    el.settingsForms.classList.add('hidden');

    state.unreadCount = 0;
    updateNotifBadge();
  }

  if (!isAdmin && ADMIN_ONLY_VIEWS.has(state.view)) {
    navigateTo('/', { replace: true });
  }
}

function openAuthModal() {
  el.loginError.textContent = '';
  el.authModal.classList.remove('hidden');
  el.loginIdentifier.focus();
}

function closeAuthModal() {
  el.authModal.classList.add('hidden');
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
  if (resolved.openOwnerLogin && !state.user) {
    openAuthModal();
  }
}

function switchView(viewName, { routePath = null, postId = null } = {}) {
  const isAdmin = state.user?.role === 'admin';
  if (ADMIN_ONLY_VIEWS.has(viewName) && !isAdmin) {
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
  const currentRoute = routePath || (ROUTES[viewName] && ROUTES[viewName].route) || '/';
  for (const link of el.mobileDrawerLinks) {
    link.classList.toggle('active', link.getAttribute('data-route') === currentRoute);
  }

  const meta = ROUTES[viewName] || ROUTES.dashboard;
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
  el.composerSection.classList.toggle('hidden', viewName !== 'dashboard' || state.user?.role !== 'admin');
  el.feedControls.classList.toggle('hidden', !isFeedView);
  if (el.filterPillsWrap) el.filterPillsWrap.classList.toggle('hidden', !showFilterPills);
  el.feedSection.classList.toggle('hidden', !isFeedView);
  el.feedList.classList.toggle('is-gallery', viewName === 'photos');

  if (el.singlePostSection) el.singlePostSection.classList.toggle('hidden', viewName !== 'post');
  if (el.updatesSection) el.updatesSection.classList.toggle('hidden', viewName !== 'updates');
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
  } else if (state.view === 'updates') {
    loadUpdates();
  } else if (state.view === 'post' && state.singlePostId) {
    loadSinglePost(state.singlePostId);
  } else if (state.view === 'notifications') {
    loadNotifications(false);
  } else if (state.view === 'admin') {
    loadAdminConsole();
  }
}

async function loadUpdates() {
  if (!el.updatesList || !el.updatesEmpty) return;
  try {
    const data = await apiFetch('/api/announcements');
    const items = Array.isArray(data.announcements) ? data.announcements : [];
    el.updatesList.replaceChildren();
    if (!items.length) {
      el.updatesList.classList.add('hidden');
      el.updatesEmpty.classList.remove('hidden');
      return;
    }
    el.updatesList.classList.remove('hidden');
    el.updatesEmpty.classList.add('hidden');
    const frag = document.createDocumentFragment();
    for (const ann of items) {
      const card = document.createElement('article');
      card.className = 'card update-card';

      const head = document.createElement('div');
      head.className = 'update-card-header';
      head.appendChild(createTypeBadge(ann.badge || 'Update', 'type'));
      const time = document.createElement('span');
      time.className = 'post-time';
      time.textContent = formatTimestamp(ann.created_at);
      head.appendChild(time);

      const title = document.createElement('h2');
      title.className = 'update-card-title';
      title.textContent = ann.title || '';

      const body = document.createElement('p');
      body.className = 'update-card-body';
      body.textContent = ann.body || '';

      card.append(head, title, body);
      frag.appendChild(card);
    }
    el.updatesList.appendChild(frag);
  } catch (err) {
    showToast(err.message, 'error');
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
function resetYoutubePreview() {
  state.youtube = { url: '', video_id: '', title: '', author: '', thumbnail: '', embed_url: '' };
  el.youtubePreviewCard.classList.add('hidden');
  el.youtubePreviewCard.replaceChildren();
}

function handleYoutubeUrlInput() {
  const rawUrl = el.youtubeUrlInput.value.trim();
  clearTimeout(ytDebounceId);
  if (!rawUrl) {
    el.youtubeStatus.textContent = '';
    resetYoutubePreview();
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
      const previewCard = createYouTubePreviewCard(state.youtube);
      el.youtubePreviewCard.replaceChildren(...previewCard.childNodes);
      el.youtubePreviewCard.classList.remove('hidden');
    } catch (err) {
      resetYoutubePreview();
      el.youtubeStatus.textContent = err.message;
    }
  }, 350);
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
  const altText =
    el.composerAltText && ['photo', 'video', 'youtube'].includes(mode)
      ? el.composerAltText.value.trim()
      : '';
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
      payload.media_url = await uploadFileWithProgress(file, (percent) => {
        el.postSubmitBtn.textContent = `Uploading ${percent}%...`;
      });
      el.postSubmitBtn.textContent = 'Publishing...';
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

    el.messageInput.value = '';
    el.blogTitleInput.value = '';
    el.blogContentInput.value = '';
    el.photoCaptionInput.value = '';
    el.videoCaptionInput.value = '';
    el.audioCaptionInput.value = '';
    el.youtubeUrlInput.value = '';
    el.youtubeCaptionInput.value = '';
    el.youtubeStatus.textContent = '';
    resetYoutubePreview();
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

function buildCardForState(post) {
  return createPostCard(post, {
    currentUser: state.user,
    view: state.view,
    onLike: async (targetPost, likeBtn, likeCountSpan) => {
      if (!state.user) return openAuthModal('login');
      try {
        const res = await apiFetch(`/api/posts/${targetPost.id}/like`, { method: 'POST' });
        targetPost.liked_by_me = res.liked;
        targetPost.likes_count = res.likes_count;
        likeBtn.classList.toggle('is-active', res.liked);
        likeBtn.setAttribute('aria-pressed', String(res.liked));
        likeCountSpan.textContent = String(res.likes_count);
      } catch (err) {
        showToast(err.message, 'error');
      }
    },
    onBookmark: async (targetPost, bookmarkBtn, bookmarkLabel, card) => {
      if (!state.user) return openAuthModal('login');
      try {
        const res = await apiFetch(`/api/posts/${targetPost.id}/bookmark`, { method: 'POST' });
        targetPost.bookmarked_by_me = res.bookmarked;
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
    },
    onCopyLink: async (targetPost) => {
      const shareUrl = `${window.location.origin}/post/${targetPost.id}`;
      try {
        await navigator.clipboard.writeText(shareUrl);
        showToast('Post link copied to clipboard.', 'success');
      } catch {
        showToast(shareUrl);
      }
    },
    onToggleComments: fetchAndRenderComments,
    onSubmitComment: async (postId, commentInput, commentSubmit, commentCountSpan, commentsList) => {
      if (!state.user) return openAuthModal('login');
      const text = commentInput.value.trim();
      if (!text) return;
      try {
        commentSubmit.disabled = true;
        const res = await apiFetch(`/api/posts/${postId}/comments`, {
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
    },
    onToggleStatus: handleToggleStatus,
    onToggleVisibility: handleToggleVisibility,
    onEdit: openEditPostModal,
    onReport: openReportModal,
    onDelete: handleDeletePost,
  });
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

    el.singlePostContainer.appendChild(buildCardForState(post));

    const seoTitle = post.title || post.youtube_title || `Post #${post.id}`;
    const seoDesc = post.description || (post.content ? post.content.slice(0, 155) : ROUTES.post.seoDescription);
    const authorName = post.author_display_name || post.author_username || 'Creator';
    el.viewTitle.textContent = seoTitle;
    el.viewSubtitle.textContent = `Published by ${authorName} \u2022 ${formatTimestamp(post.created_at)}`;
    updateSEO({
      title: `${seoTitle} \u2014 MediaHub Pro`,
      description: seoDesc,
      path: `/post/${post.id}`,
      schemaType: 'Article',
      author: authorName,
      datePublished: post.created_at,
    });

    const related = Array.isArray(data.related) ? data.related : [];
    if (related.length && el.relatedArticlesSection && el.relatedPostsList) {
      el.relatedArticlesSection.classList.remove('hidden');
      const frag = document.createDocumentFragment();
      for (const r of related) {
        frag.appendChild(createRelatedCard(r));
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

function appendCommentItem(container, c) {
  const emptyHint = container.querySelector('.field-hint');
  if (emptyHint) emptyHint.remove();
  container.appendChild(createCommentItem(c));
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
      badgesContainer.appendChild(createTypeBadge('Draft', 'draft'));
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
      badgesContainer.appendChild(createTypeBadge('Private', 'private'));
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
    frag.appendChild(buildCardForState(post));
  }
  el.feedList.appendChild(frag);
}

// --- Edit Post Modal ---

function openEditPostModal(post) {
  if (state.user?.role !== 'admin') return;
  state.editTargetPost = post;
  el.editPostTitle.value = post.title || '';
  el.editPostDescription.value = post.description || '';
  el.editPostCategory.value = post.category || 'General';
  el.editPostTags.value = post.tags || '';
  el.editPostStatus.value = post.status === 'draft' ? 'draft' : 'published';
  el.editPostVisibility.value = post.visibility === 'private' ? 'private' : 'public';
  el.editPostContent.value = post.content || '';
  el.editPostError.textContent = '';
  el.editPostModal.classList.remove('hidden');
  el.editPostTitle.focus();
}

function closeEditPostModal() {
  el.editPostModal.classList.add('hidden');
  state.editTargetPost = null;
}

async function handleEditPostSubmit(e) {
  e.preventDefault();
  if (!state.editTargetPost) return;
  el.editPostError.textContent = '';
  const postId = state.editTargetPost.id;
  const payload = {
    title: el.editPostTitle.value.trim(),
    description: el.editPostDescription.value.trim(),
    category: el.editPostCategory.value || 'General',
    tags: el.editPostTags.value.trim(),
    content: el.editPostContent.value.trim(),
    status: el.editPostStatus.value === 'draft' ? 'draft' : 'published',
    visibility: el.editPostVisibility.value === 'private' ? 'private' : 'public',
  };
  try {
    el.editPostSubmitBtn.disabled = true;
    el.editPostSubmitBtn.textContent = 'Saving...';
    await apiFetch(`/api/posts/${postId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    closeEditPostModal();
    showToast('Post updated.', 'success');
    refreshActiveView();
  } catch (err) {
    el.editPostError.textContent = err.message;
  } finally {
    el.editPostSubmitBtn.disabled = false;
    el.editPostSubmitBtn.textContent = 'Save Changes';
  }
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
  if (!state.user || !state.notifications.length) {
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
    const [overviewRes, reportsRes, usersRes, annRes, contactsRes] = await Promise.all([
      apiFetch('/api/admin/overview'),
      apiFetch('/api/admin/reports'),
      apiFetch('/api/admin/users'),
      apiFetch('/api/admin/announcements'),
      apiFetch('/api/admin/contacts'),
    ]);
    renderAdminOverview(overviewRes.stats || {});
    renderAdminReports(reportsRes.reports || []);
    renderAdminUsers(usersRes.users || []);
    renderAdminAnnouncements(annRes.announcements || []);
    renderAdminContacts(contactsRes.contacts || []);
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
    tdStatus.appendChild(createTypeBadge(r.status, ''));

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
    tdStatus.appendChild(
      createTypeBadge(u.is_banned ? 'Suspended' : 'Active', u.is_banned ? 'hidden' : ''),
    );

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

function renderAdminAnnouncements(announcements) {
  if (!el.adminAnnouncementsList || !el.adminAnnouncementsEmpty) return;
  el.adminAnnouncementsList.replaceChildren();
  el.adminAnnouncementsEmpty.classList.toggle('hidden', announcements.length > 0);
  const frag = document.createDocumentFragment();
  for (const ann of announcements) {
    const item = document.createElement('div');
    item.className = 'admin-list-item';

    const info = document.createElement('div');
    info.className = 'admin-list-info';

    const meta = document.createElement('div');
    meta.className = 'admin-list-meta';
    meta.appendChild(createTypeBadge(ann.badge || 'Update', 'type'));
    meta.appendChild(createTypeBadge(ann.is_active ? 'Active' : 'Inactive', ann.is_active ? '' : 'hidden'));
    const time = document.createElement('span');
    time.className = 'post-time';
    time.textContent = formatTimestamp(ann.created_at);
    meta.appendChild(time);

    const title = document.createElement('strong');
    title.className = 'admin-list-title';
    title.textContent = ann.title || '';

    const body = document.createElement('p');
    body.className = 'admin-list-body';
    body.textContent = ann.body || '';

    info.append(meta, title, body);

    const actions = document.createElement('div');
    actions.className = 'table-actions';

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'btn btn-xs btn-secondary';
    toggleBtn.textContent = ann.is_active ? 'Deactivate' : 'Activate';
    toggleBtn.addEventListener('click', async () => {
      try {
        await apiFetch(`/api/admin/announcements/${ann.id}`, { method: 'PATCH' });
        showToast('Announcement updated.', 'success');
        loadAdminConsole();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn-xs btn-danger';
    delBtn.textContent = 'Delete';
    delBtn.addEventListener('click', async () => {
      try {
        await apiFetch(`/api/admin/announcements/${ann.id}`, { method: 'DELETE' });
        showToast('Announcement deleted.', 'success');
        loadAdminConsole();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    actions.append(toggleBtn, delBtn);
    item.append(info, actions);
    frag.appendChild(item);
  }
  el.adminAnnouncementsList.appendChild(frag);
}

async function handleCreateAnnouncement(e) {
  e.preventDefault();
  if (!el.adminAnnForm) return;
  el.adminAnnError.textContent = '';
  const title = el.adminAnnTitle.value.trim();
  const badge = el.adminAnnBadge.value.trim() || 'Update';
  const body = el.adminAnnBody.value.trim();
  if (!title || !body) {
    el.adminAnnError.textContent = 'Title and message are required.';
    return;
  }
  try {
    el.adminAnnSubmitBtn.disabled = true;
    el.adminAnnSubmitBtn.textContent = 'Publishing...';
    await apiFetch('/api/admin/announcements', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, badge, body }),
    });
    el.adminAnnForm.reset();
    el.adminAnnBadge.value = 'Update';
    showToast('Announcement published!', 'success');
    loadAdminConsole();
  } catch (err) {
    el.adminAnnError.textContent = err.message;
  } finally {
    el.adminAnnSubmitBtn.disabled = false;
    el.adminAnnSubmitBtn.textContent = 'Publish Announcement';
  }
}

function renderAdminContacts(contacts) {
  if (!el.adminContactsList || !el.adminContactsEmpty) return;
  el.adminContactsList.replaceChildren();
  el.adminContactsEmpty.classList.toggle('hidden', contacts.length > 0);
  const frag = document.createDocumentFragment();
  for (const c of contacts) {
    const item = document.createElement('div');
    item.className = 'admin-list-item';

    const info = document.createElement('div');
    info.className = 'admin-list-info';

    const meta = document.createElement('div');
    meta.className = 'admin-list-meta';
    const sender = document.createElement('strong');
    sender.textContent = `${c.name || 'Visitor'} (${c.email || ''})`;
    const time = document.createElement('span');
    time.className = 'post-time';
    time.textContent = formatTimestamp(c.created_at);
    meta.append(sender, time);

    const subject = document.createElement('div');
    subject.className = 'admin-list-title';
    subject.textContent = c.subject || '';

    const message = document.createElement('p');
    message.className = 'admin-list-body';
    message.textContent = c.message || '';

    info.append(meta, subject, message);

    const actions = document.createElement('div');
    actions.className = 'table-actions';

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn-xs btn-danger';
    delBtn.textContent = 'Delete';
    delBtn.addEventListener('click', async () => {
      try {
        await apiFetch(`/api/admin/contacts/${c.id}`, { method: 'DELETE' });
        showToast('Contact message deleted.', 'success');
        loadAdminConsole();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    actions.appendChild(delBtn);
    item.append(info, actions);
    frag.appendChild(item);
  }
  el.adminContactsList.appendChild(frag);
}

// --- Site Config & Contact Form ---

async function loadSiteConfig() {
  if (!el.contactDirectOptions || !el.contactDirectCard) return;
  try {
    const cfg = await apiFetch('/api/site-config');
    el.contactDirectOptions.replaceChildren();

    const email = String(cfg.public_email || '').trim();
    const waUrl = sanitizeUrl(cfg.whatsapp_url || '');

    if (email) {
      const emailLink = document.createElement('a');
      emailLink.className = 'btn btn-secondary btn-sm';
      emailLink.href = `mailto:${email}`;
      emailLink.textContent = `Email: ${email}`;
      el.contactDirectOptions.appendChild(emailLink);
    }

    if (waUrl) {
      const waLink = document.createElement('a');
      waLink.className = 'btn btn-primary btn-sm';
      waLink.href = waUrl;
      waLink.target = '_blank';
      waLink.rel = 'noopener noreferrer';
      waLink.textContent = 'Chat on WhatsApp';
      el.contactDirectOptions.appendChild(waLink);
    }

    el.contactDirectCard.classList.toggle('hidden', el.contactDirectOptions.children.length === 0);
  } catch {
    // Non-critical if site-config fails
  }
}

async function handleContactSubmit(e) {
  e.preventDefault();
  if (!el.contactForm) return;
  el.contactStatus.textContent = '';
  el.contactStatus.classList.remove('is-error');

  const name = el.contactName.value.trim();
  const email = el.contactEmail.value.trim();
  const subject = el.contactSubject.value.trim();
  const message = el.contactMessage.value.trim();
  const website = el.contactHoneypot ? el.contactHoneypot.value : '';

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
      body: JSON.stringify({ name, email, subject, message, website }),
    });
    el.contactForm.reset();
    el.contactStatus.textContent = res.message || 'Thank you \u2014 your message has been received.';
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
      const route = btn.dataset.route || (ROUTES[btn.dataset.view] && ROUTES[btn.dataset.view].route) || '/';
      navigateTo(route);
    });
  }
  for (const btn of el.mobileNavBtns) {
    btn.addEventListener('click', () => {
      const route = (ROUTES[btn.dataset.view] && ROUTES[btn.dataset.view].route) || '/';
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

  el.openAuthBtn.addEventListener('click', openAuthModal);
  if (el.composerSigninBtn) el.composerSigninBtn.addEventListener('click', openAuthModal);
  if (el.settingsSigninBtn) el.settingsSigninBtn.addEventListener('click', openAuthModal);
  el.mobileAuthBtn.addEventListener('click', () => {
    if (state.user) navigateTo('/settings');
    else openAuthModal();
  });
  el.signoutBtn.addEventListener('click', handleSignOut);

  el.authModalClose.addEventListener('click', closeAuthModal);
  el.authModal.addEventListener('click', (e) => {
    if (e.target === el.authModal) closeAuthModal();
  });
  el.loginForm.addEventListener('submit', handleLogin);

  if (el.editPostModalClose) el.editPostModalClose.addEventListener('click', closeEditPostModal);
  if (el.editPostCancelBtn) el.editPostCancelBtn.addEventListener('click', closeEditPostModal);
  if (el.editPostModal) {
    el.editPostModal.addEventListener('click', (e) => {
      if (e.target === el.editPostModal) closeEditPostModal();
    });
  }
  if (el.editPostForm) el.editPostForm.addEventListener('submit', handleEditPostSubmit);

  el.reportModalClose.addEventListener('click', closeReportModal);
  el.reportCancelBtn.addEventListener('click', closeReportModal);
  el.reportModal.addEventListener('click', (e) => {
    if (e.target === el.reportModal) closeReportModal();
  });
  el.reportForm.addEventListener('submit', handleSubmitReport);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!el.authModal.classList.contains('hidden')) closeAuthModal();
      if (el.editPostModal && !el.editPostModal.classList.contains('hidden')) closeEditPostModal();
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
  if (el.adminAnnForm) {
    el.adminAnnForm.addEventListener('submit', handleCreateAnnouncement);
  }
  if (el.contactForm) {
    el.contactForm.addEventListener('submit', handleContactSubmit);
  }
}

async function init() {
  initTheme();
  bindEvents();
  await Promise.all([loadEditorialContent(), loadSiteConfig(), loadCurrentUser()]);
  await applyRoute(window.location.pathname + window.location.search);
  if (!FEED_VIEWS.has(state.view)) {
    try {
      const data = await apiFetch('/api/posts?view=dashboard');
      updateSidebarStats(data.posts || []);
    } catch {
      // Non-critical stats refresh
    }
  }
}

init();
