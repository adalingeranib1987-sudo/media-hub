/**
 * XSS-safe DOM component builders and formatting helpers for MediaHub Pro.
 */

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;

export function sanitizeHexColor(color) {
  return HEX_COLOR_RE.test(String(color || '')) ? color : '#6366f1';
}

export function sanitizeUrl(url) {
  const raw = String(url || '').trim();
  if (!raw) return '';
  if (raw.startsWith('/') && !raw.startsWith('//')) return raw;
  if (raw.startsWith('blob:')) return raw;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
  } catch {
    return '';
  }
  return '';
}

export function sanitizeMediaUrl(url) {
  const raw = String(url || '').trim();
  if (raw.startsWith('/uploads/')) return raw;
  if (raw.startsWith('blob:')) return raw;
  return '';
}

export function sanitizeYoutubeId(id) {
  const raw = String(id || '').trim();
  return YT_ID_RE.test(raw) ? raw : '';
}

export function formatTimestamp(iso) {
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

export function createSvgIcon(paths, size = 16) {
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

export function createTypeBadge(label, variant = 'type') {
  const badge = document.createElement('span');
  badge.className = variant ? `badge badge-${variant}` : 'badge';
  badge.textContent = String(label || '');
  return badge;
}

export function createEmptyState(title, description, actionEl = null) {
  const wrap = document.createElement('div');
  wrap.className = 'card empty-state';

  const heading = document.createElement('h2');
  heading.className = 'empty-title';
  heading.textContent = String(title || '');

  const desc = document.createElement('p');
  desc.className = 'empty-desc';
  desc.textContent = String(description || '');

  wrap.append(heading, desc);
  if (actionEl) {
    wrap.appendChild(actionEl);
  }
  return wrap;
}

export function createRelatedCard(post) {
  const id = Number(post.id);
  const item = document.createElement('a');
  item.className = 'related-item';
  item.href = `/post/${id}`;
  item.setAttribute('data-route', `/post/${id}`);

  const meta = document.createElement('div');
  meta.className = 'related-item-meta';
  meta.textContent = `${post.category || 'General'} \u2022 ${post.type || 'post'}`;

  const title = document.createElement('div');
  title.className = 'related-item-title';
  title.textContent = post.title || post.youtube_title || `Post #${id}`;

  item.append(meta, title);
  return item;
}

export function createCommentItem(c) {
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
  handle.textContent = `@${c.username || 'user'}`;

  const time = document.createElement('span');
  time.className = 'comment-time';
  time.textContent = formatTimestamp(c.created_at);

  meta.append(author, handle, time);

  const text = document.createElement('p');
  text.className = 'comment-text';
  text.textContent = c.content || '';

  wrap.append(meta, text);
  item.append(avatar, wrap);
  return item;
}

export function createYouTubePreviewCard(info = {}) {
  const card = document.createElement('div');
  card.className = 'yt-preview-card';

  const vid = sanitizeYoutubeId(info.video_id);
  const thumbUrl = sanitizeUrl(
    info.thumbnail || (vid ? `https://img.youtube.com/vi/${vid}/hqdefault.jpg` : ''),
  );

  const meta = document.createElement('div');
  meta.className = 'yt-preview-meta';

  if (thumbUrl) {
    const thumb = document.createElement('img');
    thumb.className = 'yt-preview-thumb';
    thumb.src = thumbUrl;
    thumb.alt = info.title ? `${info.title} thumbnail` : 'YouTube thumbnail';
    meta.appendChild(thumb);
  }

  const textWrap = document.createElement('div');
  const titleEl = document.createElement('p');
  titleEl.className = 'yt-preview-title';
  titleEl.textContent = info.title || '';

  const channelEl = document.createElement('p');
  channelEl.className = 'yt-preview-channel';
  channelEl.textContent = info.author || '';

  textWrap.append(titleEl, channelEl);
  meta.appendChild(textWrap);
  card.appendChild(meta);

  if (vid) {
    const iframeWrap = document.createElement('div');
    iframeWrap.className = 'yt-iframe-wrap';

    const iframe = document.createElement('iframe');
    iframe.src = `https://www.youtube.com/embed/${vid}`;
    iframe.title = info.title || 'YouTube video preview';
    iframe.allowFullscreen = true;
    iframe.loading = 'lazy';
    iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');

    iframeWrap.appendChild(iframe);
    card.appendChild(iframeWrap);
  }

  return card;
}

export function createPostCard(post, options = {}) {
  const {
    currentUser = null,
    view = 'dashboard',
    onLike,
    onBookmark,
    onCopyLink,
    onToggleComments,
    onSubmitComment,
    onToggleStatus,
    onToggleVisibility,
    onEdit,
    onReport,
    onDelete,
  } = options;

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
  badges.appendChild(createTypeBadge(post.type, 'type'));

  if (post.category) {
    badges.appendChild(createTypeBadge(post.category, 'category'));
  }
  if (post.status === 'draft') {
    badges.appendChild(createTypeBadge('Draft', 'draft'));
  }
  if (post.visibility === 'private') {
    badges.appendChild(createTypeBadge('Private', 'private'));
  }
  if (post.is_hidden) {
    badges.appendChild(createTypeBadge('Hidden', 'hidden'));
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

  const isOwner = Boolean(currentUser && post.user_id === currentUser.id);
  const isAdmin = Boolean(currentUser && currentUser.role === 'admin');

  if (isOwner) {
    if (view === 'mine') {
      const statusBtn = document.createElement('button');
      statusBtn.type = 'button';
      statusBtn.className = 'action-btn';
      statusBtn.textContent = post.status === 'draft' ? 'Publish Draft' : 'Move to Draft';
      if (onToggleStatus) {
        statusBtn.addEventListener('click', () => onToggleStatus(post, statusBtn, badges));
      }
      rightActions.appendChild(statusBtn);
    }
    const visBtn = document.createElement('button');
    visBtn.type = 'button';
    visBtn.className = 'action-btn';
    visBtn.textContent = post.visibility === 'private' ? 'Make Public' : 'Make Private';
    if (onToggleVisibility) {
      visBtn.addEventListener('click', () => onToggleVisibility(post, visBtn, badges));
    }
    rightActions.appendChild(visBtn);
  }

  if (currentUser && !isOwner) {
    const reportBtn = document.createElement('button');
    reportBtn.type = 'button';
    reportBtn.className = 'action-btn';
    reportBtn.textContent = 'Report';
    if (onReport) {
      reportBtn.addEventListener('click', () => onReport(post.id));
    }
    rightActions.appendChild(reportBtn);
  }

  if (isAdmin && onEdit) {
    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'action-btn';
    editBtn.textContent = 'Edit';
    editBtn.addEventListener('click', () => onEdit(post));
    rightActions.appendChild(editBtn);
  }

  if (isOwner || isAdmin) {
    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'action-btn is-danger';
    deleteBtn.textContent = 'Delete';
    if (onDelete) {
      deleteBtn.addEventListener('click', () => onDelete(post.id, card));
    }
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
  commentInput.placeholder = currentUser ? 'Write a comment...' : 'Sign in to comment...';
  commentInput.maxLength = 1000;
  commentInput.disabled = !currentUser;

  const commentSubmit = document.createElement('button');
  commentSubmit.type = 'submit';
  commentSubmit.className = 'btn btn-primary btn-sm';
  commentSubmit.textContent = 'Reply';
  commentSubmit.disabled = !currentUser;

  commentForm.append(commentInput, commentSubmit);
  commentsDrawer.appendChild(commentForm);
  card.appendChild(commentsDrawer);

  // Action Listeners
  if (onLike) {
    likeBtn.addEventListener('click', () => onLike(post, likeBtn, likeCountSpan));
  }
  if (onBookmark) {
    bookmarkBtn.addEventListener('click', () => onBookmark(post, bookmarkBtn, bookmarkLabel, card));
  }
  if (onCopyLink) {
    copyBtn.addEventListener('click', () => onCopyLink(post));
  }

  let commentsLoaded = false;
  commentBtn.addEventListener('click', async () => {
    const isHidden = commentsDrawer.classList.toggle('hidden');
    commentBtn.setAttribute('aria-expanded', String(!isHidden));
    if (!isHidden && !commentsLoaded && onToggleComments) {
      commentsLoaded = true;
      await onToggleComments(post.id, commentsList);
    }
  });

  commentForm.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (onSubmitComment) {
      await onSubmitComment(post.id, commentInput, commentSubmit, commentCountSpan, commentsList);
    }
  });

  return card;
}
